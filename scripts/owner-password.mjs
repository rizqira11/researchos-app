// Reads the owner password from stdin and writes the hash to a private file.
// Usage: node scripts/owner-password.mjs <output-file> < <password-file>
import crypto from "node:crypto";
import fs from "node:fs";

const out = process.argv[2];
const password = fs.readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (!out) throw new Error("Give an output file");
if (password.length < 12) {
  console.error("The password needs at least 12 characters.");
  process.exit(1);
}
const salt = crypto.randomBytes(16);
const key = crypto.scryptSync(password.normalize("NFKC"), salt, 32, {
  N: 32768,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
});
fs.writeFileSync(
  out,
  `AUTH_SECRET=${crypto.randomBytes(32).toString("base64url")}\n` +
    `OWNER_PASSWORD_HASH=scrypt:${salt.toString("base64url")}:${key.toString("base64url")}\n`,
  { mode: 0o600 }
);
console.log(`Saved to ${out}`);
