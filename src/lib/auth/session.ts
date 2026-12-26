import crypto from "node:crypto";

export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-researchos_session"
    : "researchos_session";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  exp: number;
  jti: string;
}

function readSecret(): string | null {
  const secret = process.env.AUTH_SECRET?.trim() || "";
  if (secret.length < 32) return null;
  return secret;
}

export function isAuthConfigured(): boolean {
  return readSecret() !== null;
}

function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sign(payload: string, secret: string): Buffer {
  return crypto.createHmac("sha256", secret).update(payload).digest();
}

export function createSessionToken(user: {
  id: string;
  email: string;
  fullName: string;
}): string {
  const secret = readSecret();
  if (!secret) throw new Error("AUTH_SECRET is not configured");
  const payloadObj: SessionPayload = {
    sub: user.id,
    email: user.email,
    name: user.fullName,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    jti: crypto.randomUUID(),
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  return `${payload}.${sign(payload, secret).toString("base64url")}`;
}

export function getSessionPayload(
  token: string | undefined
): SessionPayload | null {
  const secret = readSecret();
  if (!secret || !token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  if (!safeEqual(Buffer.from(signature, "base64url"), sign(payload, secret))) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    ) as Partial<SessionPayload>;
    if (
      typeof parsed.sub !== "string" ||
      !parsed.sub ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now() / 1000
    ) {
      return null;
    }
    return {
      sub: parsed.sub,
      email: typeof parsed.email === "string" ? parsed.email : "",
      name: typeof parsed.name === "string" ? parsed.name : "",
      exp: parsed.exp,
      jti: typeof parsed.jti === "string" ? parsed.jti : "",
    };
  } catch {
    return null;
  }
}

export function isValidSessionToken(token: string | undefined): boolean {
  return getSessionPayload(token) !== null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}
