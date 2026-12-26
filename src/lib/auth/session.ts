import crypto from "node:crypto";

export const SESSION_TTL_SECONDS = 12 * 60 * 60;
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production"
    ? "__Host-researchos_session"
    : "researchos_session";

const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_BYTES = 32;

interface AuthConfig {
  secret: string;
  passwordHash: string;
}

function readConfig(): AuthConfig | null {
  const secret = process.env.AUTH_SECRET?.trim() || "";
  const passwordHash = process.env.OWNER_PASSWORD_HASH?.trim() || "";
  if (secret.length < 32 || !passwordHash.startsWith("scrypt:")) return null;
  return { secret, passwordHash };
}

export function isAuthConfigured(): boolean {
  return readConfig() !== null;
}

/**
 * Public demo mode is strictly opt-in and only activates when no owner login
 * credentials are configured, so self-hosted installs stay locked by default.
 */
export function isPublicDemoMode(): boolean {
  return process.env.RESEARCHOS_DEMO_MODE === "true" && !isAuthConfigured();
}

function scrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_BYTES,
      SCRYPT_PARAMS,
      (error, key) => (error ? reject(error) : resolve(key))
    );
  });
}

function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function verifyOwnerPassword(password: string): Promise<boolean> {
  const config = readConfig();
  if (!config) return false;
  const [, salt, expected] = config.passwordHash.split(":");
  if (!salt || !expected) return false;
  const actual = await scrypt(password, Buffer.from(salt, "base64url"));
  return safeEqual(actual, Buffer.from(expected, "base64url"));
}

// The password hash is part of the key, so a new password ends every old session.
function sign(payload: string, config: AuthConfig): Buffer {
  return crypto
    .createHmac("sha256", `${config.secret}\n${config.passwordHash}`)
    .update(payload)
    .digest();
}

export function createSessionToken(): string {
  const config = readConfig();
  if (!config) throw new Error("Owner login is not configured");
  const payload = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
      jti: crypto.randomUUID(),
    })
  ).toString("base64url");
  return `${payload}.${sign(payload, config).toString("base64url")}`;
}

export function isValidSessionToken(token: string | undefined): boolean {
  const config = readConfig();
  if (!config || !token) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return false;
  if (!safeEqual(Buffer.from(signature, "base64url"), sign(payload, config))) {
    return false;
  }
  const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
    exp: number;
  };
  return exp > Date.now() / 1000;
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

// SameSite=Lax is the main CSRF guard; this also refuses cross-origin writes.
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}
