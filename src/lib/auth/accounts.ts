import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { get, put } from "@vercel/blob";

const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_BYTES = 32;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ACCOUNT_BLOB_PREFIX =
  process.env.RESEARCHOS_ACCOUNT_PREFIX?.trim() || "researchos-saas/auth/by-email";

export interface UserAccount {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  createdAt: string;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

function emailHash(normalizedEmail: string): string {
  return crypto.createHash("sha256").update(normalizedEmail).digest("hex");
}

function useBlobAccounts(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function localAccountPath(hash: string): string {
  const baseDir =
    process.env.VERCEL === "1"
      ? path.join(os.tmpdir(), "researchos-data", "accounts")
      : path.join(process.cwd(), ".data", "accounts");
  fs.mkdirSync(baseDir, { recursive: true });
  return path.join(baseDir, `${hash}.json`);
}

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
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

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password, salt);
  return `scrypt:${salt.toString("base64url")}:${derived.toString("base64url")}`;
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  if (!passwordHash.startsWith("scrypt:")) return false;
  const [, salt, expected] = passwordHash.split(":");
  if (!salt || !expected) return false;
  const actual = await scryptAsync(password, Buffer.from(salt, "base64url"));
  const expectedBuf = Buffer.from(expected, "base64url");
  return actual.length === expectedBuf.length && crypto.timingSafeEqual(actual, expectedBuf);
}

export async function findAccountByEmail(email: string): Promise<UserAccount | null> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return null;
  const hash = emailHash(normalized);

  if (useBlobAccounts()) {
    const result = await get(`${ACCOUNT_BLOB_PREFIX}/${hash}.json`, {
      access: "private",
      useCache: false,
      abortSignal: AbortSignal.timeout(10_000),
    });
    if (!result || result.statusCode === 304) return null;
    const text = await new Response(result.stream).text();
    return JSON.parse(text) as UserAccount;
  }

  const filePath = localAccountPath(hash);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as UserAccount;
}

export class AccountExistsError extends Error {
  constructor() {
    super("Account already exists");
    this.name = "AccountExistsError";
  }
}

export async function createAccount(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<UserAccount> {
  const normalized = normalizeEmail(input.email);
  if (!isValidEmail(normalized)) {
    throw new Error("Invalid email address");
  }
  const existing = await findAccountByEmail(normalized);
  if (existing) {
    throw new AccountExistsError();
  }

  const account: UserAccount = {
    id: crypto.randomUUID(),
    email: normalized,
    fullName: input.fullName.trim(),
    passwordHash: await hashPassword(input.password),
    createdAt: new Date().toISOString(),
  };

  const hash = emailHash(normalized);
  const serialized = JSON.stringify(account);

  if (useBlobAccounts()) {
    try {
      await put(`${ACCOUNT_BLOB_PREFIX}/${hash}.json`, serialized, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "application/json",
        abortSignal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/already exists|precondition|conflict/i.test(msg)) {
        throw new AccountExistsError();
      }
      throw err;
    }
    return account;
  }

  const filePath = localAccountPath(hash);
  try {
    fs.writeFileSync(filePath, serialized, { encoding: "utf8", flag: "wx" });
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "EEXIST") {
      throw new AccountExistsError();
    }
    throw err;
  }
  return account;
}
