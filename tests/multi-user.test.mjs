import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import test from "node:test";

const ROOT = process.cwd();
const AUTH_SECRET = crypto.randomBytes(32).toString("base64url");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

async function waitForServer(baseUrl) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${baseUrl}/login`, { redirect: "manual" });
      if (res.status === 200) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server did not become ready in time");
}

function extractCookie(res) {
  const raw = res.headers.get("set-cookie");
  if (!raw) return "";
  return raw.split(";")[0];
}

test("multi-user registration, login, and strict workspace isolation", async () => {
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const tempWork = fs.mkdtempSync(path.join(os.tmpdir(), "ros-saas-test-"));
  const dataBackup = path.join(ROOT, ".data");
  const hadData = fs.existsSync(dataBackup);
  const backupMoved = path.join(tempWork, "orig-data");
  if (hadData) fs.renameSync(dataBackup, backupMoved);

  const proc = spawn(
    path.join(ROOT, "node_modules", ".bin", "next"),
    ["start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: "production",
        AUTH_SECRET,
        BLOB_READ_WRITE_TOKEN: "",
        VERCEL: "",
      },
      stdio: "pipe",
    }
  );

  try {
    await waitForServer(baseUrl);

    // 1. Anonymous user is blocked from API and redirected from /
    const anonHome = await fetch(`${baseUrl}/`, { redirect: "manual" });
    assert.equal(anonHome.status, 307);
    assert.equal(new URL(anonHome.headers.get("location"), baseUrl).pathname, "/login");

    const anonApi = await fetch(`${baseUrl}/api/projects`);
    assert.equal(anonApi.status, 401);

    // 2. Register User A
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseUrl },
      body: JSON.stringify({
        fullName: "Dr. Alice",
        email: "alice@example.edu",
        password: "AliceStrongPassword1!",
      }),
    });
    assert.equal(regA.status, 201);
    const cookieA = extractCookie(regA);
    assert.ok(cookieA.includes("researchos_session="));

    // 3. Duplicate email is rejected
    const dupA = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseUrl },
      body: JSON.stringify({
        fullName: "Fake Alice",
        email: "ALICE@example.edu",
        password: "AnotherPassword123!",
      }),
    });
    assert.equal(dupA.status, 409);

    // 4. User A creates a private project
    const createProjA = await fetch(`${baseUrl}/api/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
        Cookie: cookieA,
      },
      body: JSON.stringify({
        title: "Alice Confidential PPG Study",
        domain: "Biomedical",
        status: "Idea",
        priority: "High",
      }),
    });
    assert.equal(createProjA.status, 201);

    const listA = await fetch(`${baseUrl}/api/projects`, {
      headers: { Cookie: cookieA },
    });
    const jsonA = await listA.json();
    assert.equal(jsonA.projects.length, 1);
    assert.equal(jsonA.projects[0].title, "Alice Confidential PPG Study");

    // 5. Register User B and verify ZERO data leakage from User A
    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseUrl },
      body: JSON.stringify({
        fullName: "Dr. Bob",
        email: "bob@example.edu",
        password: "BobStrongPassword2!",
      }),
    });
    assert.equal(regB.status, 201);
    const cookieB = extractCookie(regB);

    const listB = await fetch(`${baseUrl}/api/projects`, {
      headers: { Cookie: cookieB },
    });
    const jsonB = await listB.json();
    assert.equal(jsonB.projects.length, 0);

    // 6. Wrong password fails, correct login restores Alice's workspace
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseUrl },
      body: JSON.stringify({
        email: "alice@example.edu",
        password: "WrongPassword!",
      }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseUrl },
      body: JSON.stringify({
        email: "alice@example.edu",
        password: "AliceStrongPassword1!",
      }),
    });
    assert.equal(goodLogin.status, 200);
    const cookieA2 = extractCookie(goodLogin);
    const listA2 = await fetch(`${baseUrl}/api/projects`, {
      headers: { Cookie: cookieA2 },
    });
    const jsonA2 = await listA2.json();
    assert.equal(jsonA2.projects.length, 1);
    assert.equal(jsonA2.projects[0].title, "Alice Confidential PPG Study");
  } finally {
    proc.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 300));
    fs.rmSync(dataBackup, { recursive: true, force: true });
    if (hadData) fs.renameSync(backupMoved, dataBackup);
    fs.rmSync(tempWork, { recursive: true, force: true });
  }
});
