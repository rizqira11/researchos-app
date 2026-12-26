// Run after `pnpm build`: node --test tests/
// Uses a local blob mock and made-up records. It never reaches Vercel.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "researchos-test-"));
const PASSWORD = crypto.randomBytes(16).toString("hex");
const PORT = 3987;
const BASE = `http://localhost:${PORT}`;
const KEY = "/researchos/researchos.sqlite";
const COOKIE = "__Host-researchos_session";

const store = { blobs: new Map(), down: false, puts: 0 };
const save = (data) => ({ data, etag: `"${crypto.randomUUID()}"` });

const blobServer = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const reply = (status, body, headers = {}) => {
    res.writeHead(status, headers);
    res.end(body);
  };
  const fail = (status, code) =>
    reply(status, JSON.stringify({ error: { code, message: code } }));
  if (store.down) return fail(400, "bad_request");
  const url = new URL(req.url, "http://mock");
  if (req.method === "GET") {
    const blob = store.blobs.get(url.pathname);
    if (!blob) return reply(404);
    if (req.headers["if-none-match"] === blob.etag) return reply(304, null, { etag: blob.etag });
    // Real storage compresses the snapshot and then sends a weak tag.
    return reply(200, blob.data, { etag: `W/${blob.etag}` });
  }
  const pathname = "/" + url.searchParams.get("pathname");
  const current = store.blobs.get(pathname);
  const ifMatch = req.headers["x-if-match"];
  if (ifMatch && ifMatch !== current?.etag) return fail(412, "precondition_failed");
  if (current && req.headers["x-allow-overwrite"] !== "1") return fail(400, "bad_request");
  store.blobs.set(pathname, save(Buffer.concat(chunks)));
  store.puts += 1;
  return reply(
    200,
    JSON.stringify({
      url: "https://x.private.blob.vercel-storage.com" + pathname,
      downloadUrl: "",
      pathname,
      contentType: "",
      contentDisposition: "",
      etag: store.blobs.get(pathname).etag,
    }),
    { "content-type": "application/json" }
  );
});

let server;
let env;

async function startApp() {
  fs.rmSync(path.join(tmp, "researchos-data"), { recursive: true, force: true });
  server = spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    cwd: root,
    env,
    stdio: ["ignore", "ignore", process.env.DEBUG_SERVER ? "inherit" : "ignore"],
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${BASE}/login`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("The server did not start");
}

async function stopApp() {
  const done = new Promise((r) => server.once("exit", r));
  server.kill();
  await done;
}

const call = (url, { cookie, ip, ...init } = {}) =>
  fetch(BASE + url, {
    redirect: "manual",
    ...init,
    headers: {
      ...(cookie && { cookie }),
      ...(ip && { "x-forwarded-for": ip }),
      ...(init.body && { "content-type": "application/json" }),
      ...init.headers,
    },
  });

async function login(password = PASSWORD, ip = "10.0.0.1") {
  const res = await call("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ password }),
    ip,
  });
  return { res, cookie: res.headers.get("set-cookie")?.split(";")[0] };
}

const listTasks = async (cookie) => (await (await call("/api/tasks", { cookie })).json()).tasks;
const addTask = (cookie, title) =>
  call("/api/tasks", { method: "POST", cookie, body: JSON.stringify({ title }) });

before(async () => {
  await new Promise((r) => blobServer.listen(0, r));
  const authFile = path.join(tmp, "auth.env");
  const made = spawnSync("node", ["scripts/owner-password.mjs", authFile], {
    cwd: root,
    input: PASSWORD,
  });
  assert.equal(made.status, 0);
  const auth = Object.fromEntries(
    fs.readFileSync(authFile, "utf8").trim().split("\n").map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    })
  );
  env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TMPDIR: tmp,
    NODE_ENV: "production",
    VERCEL: "1",
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_teststore_secret",
    VERCEL_BLOB_API_URL: `http://localhost:${blobServer.address().port}`,
    VERCEL_BLOB_RETRIES: "0",
    NODE_OPTIONS: `--import ${path.join(root, "tests/blob-fetch-mock.mjs")}`,
    ...auth,
  };
  await startApp();
});

after(async () => {
  await stopApp();
  blobServer.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

// Every route and page on disk, so that a new one is checked too.
const files = fs.readdirSync(path.join(root, "src/app"), { recursive: true });
const urlOf = (f) => "/" + path.dirname(f).replace(/^\.$/, "").replaceAll("[id]", "some-id");

test("every API route refuses anonymous reads and writes", async () => {
  const routes = files.filter((f) => f.endsWith("route.ts")).map(urlOf);
  assert.ok(routes.length > 30);
  for (const url of routes) {
    if (url === "/api/auth/login" || url === "/api/auth/logout") continue;
    for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
      const res = await call(url, { method });
      assert.equal(res.status, 401, `${method} ${url}`);
    }
  }
  assert.equal((await call("/api/settings?export=json")).status, 401);
  assert.equal((await call("/api/manuscripts/file?id=x")).status, 401);
});

test("every data route also checks the session without the proxy", () => {
  for (const f of files.filter((f) => f.endsWith("route.ts") && !f.startsWith("api/auth/"))) {
    const src = fs.readFileSync(path.join(root, "src/app", f), "utf8");
    assert.doesNotMatch(src, /export (async )?function (GET|POST|PUT|PATCH|DELETE)/, f);
    for (const [, value] of src.matchAll(/export const (?:GET|POST|PUT|PATCH|DELETE) = (\w+)/g)) {
      assert.equal(value, "ownerRoute", f);
    }
  }
});

test("every page sends an anonymous visitor to login", async () => {
  for (const url of files.filter((f) => f.endsWith("page.tsx")).map(urlOf)) {
    if (url === "/login") continue;
    for (const headers of [{}, { rsc: "1" }, { "x-middleware-subrequest": "src/proxy:src/proxy" }]) {
      const res = await call(url, { headers });
      assert.equal(res.status, 307, url);
      assert.match(res.headers.get("location"), /\/login/);
    }
  }
});

test("a wrong password and a forged cookie are refused", async () => {
  assert.equal((await login("wrong password", "10.0.0.2")).res.status, 401);
  const { cookie } = await login();
  const [payload, signature] = cookie.slice(COOKIE.length + 1).split(".");
  const longer = Buffer.from(JSON.stringify({ exp: 9999999999 })).toString("base64url");
  for (const bad of [`${longer}.${signature}`, `${payload}.`, payload, "x.y", `${payload}.${signature}.z`]) {
    assert.equal((await call("/api/tasks", { cookie: `${COOKIE}=${bad}` })).status, 401);
  }
});

test("five failures block that address only", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await login("nope", "10.0.0.3")).res.status, 401);
  assert.equal((await login(PASSWORD, "10.0.0.3")).res.status, 429);
  assert.equal((await login(PASSWORD, "10.0.0.4")).res.status, 200);
});

test("the owner signs in, works, and signs out", async () => {
  const { res, cookie } = await login();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(res.headers.get("set-cookie"), /Secure/i);
  assert.match(res.headers.get("set-cookie"), /SameSite=lax/i);
  assert.equal((await call("/", { cookie })).status, 200);
  assert.equal((await call("/api/settings?export=json", { cookie })).status, 200);
  assert.equal((await call("/login", { cookie })).status, 307);

  const crossSite = await call("/api/tasks", {
    method: "POST",
    cookie,
    body: JSON.stringify({ title: "Cross-site" }),
    headers: { origin: "https://evil.example" },
  });
  assert.equal(crossSite.status, 403);

  const out = await call("/api/auth/logout", { method: "POST", cookie });
  assert.match(out.headers.get("set-cookie"), /Max-Age=0/i);
});

test("changes survive a restart, and reads and logins save nothing", async () => {
  const { cookie } = await login();
  assert.equal((await addTask(cookie, "Task one")).status, 201);
  const before = { puts: store.puts, data: store.blobs.get(KEY).data };
  await stopApp();
  await startApp();
  const again = (await login()).cookie;
  for (const url of ["/api/tasks", "/api/overview", "/api/graph", "/api/analytics", "/api/settings"]) {
    assert.equal((await call(url, { cookie: again })).status, 200);
  }
  await call("/api/auth/logout", { method: "POST", cookie: again });
  assert.deepEqual((await listTasks(again)).map((t) => t.title), ["Task one"]);
  assert.equal(store.puts, before.puts);
  assert.ok(store.blobs.get(KEY).data.equals(before.data));
});

test("a failed load never replaces the stored snapshot", async () => {
  const data = store.blobs.get(KEY).data;
  await stopApp();
  await startApp();
  const { cookie } = await login();
  store.down = true;
  assert.equal((await call("/api/tasks", { cookie })).status, 503);
  assert.equal((await addTask(cookie, "Lost task")).status, 503);
  store.down = false;
  assert.ok(store.blobs.get(KEY).data.equals(data));
  assert.equal((await listTasks(cookie)).length, 1);
});

test("a newer snapshot from another server is read, not overwritten", async () => {
  const { cookie } = await login();
  const old = store.blobs.get(KEY);
  await addTask(cookie, "Task two");
  assert.equal((await listTasks(cookie)).length, 2);
  store.blobs.set(KEY, save(old.data));
  assert.equal((await listTasks(cookie)).length, 1);
  store.blobs.set(KEY, save(old.data));
  assert.equal((await addTask(cookie, "Task three")).status, 201);
  assert.equal((await listTasks(cookie)).length, 2);
});

test("parallel writes are all saved", async () => {
  const { cookie } = await login();
  const start = (await listTasks(cookie)).length;
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, i) => addTask(cookie, `Parallel ${i}`))
  );
  assert.ok(results.every((r) => r.status === 201));
  await stopApp();
  await startApp();
  assert.equal((await listTasks((await login()).cookie)).length, start + 8);
});

test("without the login settings, everything stays closed", async () => {
  await stopApp();
  const { AUTH_SECRET, OWNER_PASSWORD_HASH } = env;
  delete env.AUTH_SECRET;
  delete env.OWNER_PASSWORD_HASH;
  await startApp();
  assert.equal((await call("/api/tasks")).status, 401);
  assert.equal((await call("/")).status, 307);
  assert.equal((await login()).res.status, 503);
  Object.assign(env, { AUTH_SECRET, OWNER_PASSWORD_HASH });
});
