import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

// Allow Node's native TS runner to resolve extensionless relative TS imports used by Next.js bundler
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (err) {
      if (specifier.startsWith(".") && !path.extname(specifier)) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw err;
    }
  },
});

const { DEFAULT_TREND_WEIGHTS, TREND_DOMAINS } = await import(
  "../src/lib/trend-radar/domains.ts"
);
const { calculateWeightedTotal, computeLocalSimilarityWarning } = await import(
  "../src/lib/trend-radar/scoring.ts"
);
const { runTrendRadarScan } = await import(
  "../src/lib/trend-radar/sources.ts"
);

test("8 domains and default weights 25/20/15/15/15/10 sum to 100", () => {
  assert.equal(TREND_DOMAINS.length, 8);
  const ids = TREND_DOMAINS.map((d) => d.id);
  for (const expected of [
    "information-systems",
    "ai-ml",
    "data-science",
    "iot-edge",
    "digital-health",
    "defensive-security",
    "digital-forensics",
    "it-governance",
  ]) {
    assert.ok(ids.includes(expected), `missing domain ${expected}`);
  }
  const sum = Object.values(DEFAULT_TREND_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.equal(sum, 100);
  assert.deepEqual(DEFAULT_TREND_WEIGHTS, {
    novelty: 25,
    fieldRelevance: 20,
    dataAvailability: 15,
    experimentalFeasibility: 15,
    publicationPotential: 15,
    timeCost: 10,
  });
});

test("weighted total matches formula", () => {
  const total = calculateWeightedTotal({
    novelty: 80,
    fieldRelevance: 80,
    dataAvailability: 80,
    experimentalFeasibility: 80,
    publicationPotential: 80,
    timeCost: 80,
  });
  assert.equal(total, 80);
});

test("local similarity warning detects high overlap vs unrelated topic", () => {
  const portfolio = [
    {
      id: "p1",
      type: "manuscript",
      title: "Forensic Attribution of Autonomous AI Agent Attacks Using Web and Network Log Correlation",
      keywords: ["forensic", "attribution", "log correlation"],
    },
  ];

  const high = computeLocalSimilarityWarning(
    "Forensic Attribution of Autonomous AI Agent Attacks Using Web Log Correlation",
    portfolio
  );
  assert.equal(high.level, "high");
  assert.ok(high.overlapScore >= 55);
  assert.equal(high.matchedType, "manuscript");

  const unrelated = computeLocalSimilarityWarning(
    "DuckDB columnar parquet compression benchmark for clinical FHIR interoperability",
    portfolio
  );
  assert.equal(unrelated.level, "none");
  assert.equal(unrelated.matchedTitle, null);
});

test("scan selects unrelated emerging topics, never leaks private portfolio externally, and separates popularity from gap", async () => {
  const outboundUrls = [];
  const SECRET_TITLE = "CONFIDENTIAL_PRIVATE_MANUSCRIPT_XYZ987";
  const portfolio = [
    {
      id: "m1",
      type: "manuscript",
      title: SECRET_TITLE,
      keywords: ["SECRET_KEYWORD_QWERTY"],
    },
  ];

  const mockFetch = async (url) => {
    const u = String(url);
    outboundUrls.push(u);

    if (u.startsWith("https://api.github.com/search/repositories")) {
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 101,
              full_name: "acme/policy-as-code-audit",
              name: "policy-as-code-audit",
              description: "Automated NIST AI RMF compliance as code engine for IT governance",
              html_url: "https://github.com/acme/policy-as-code-audit",
              stargazers_count: 420,
              forks_count: 38,
              created_at: "2026-12-05T00:00:00Z",
              topics: ["ai-governance", "compliance", "benchmark"],
              language: "Python",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    if (u.startsWith("https://hn.algolia.com/api/v1/search_by_date")) {
      return new Response(
        JSON.stringify({
          hits: [
            {
              objectID: "42001",
              title: "Show HN: Open-source eBPF runtime detector for container supply chain attacks",
              url: "https://example.org/ebpf-detector",
              points: 185,
              num_comments: 64,
              created_at: "2026-12-10T10:00:00Z",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    if (u.startsWith("https://api.openalex.org/works")) {
      return new Response(
        JSON.stringify({
          meta: { count: 3 },
          results: [
            {
              id: "https://openalex.org/W1",
              title: "Empirical Study of Compliance Automation in Enterprise IT",
              publication_date: "2026-08-12",
              cited_by_count: 4,
              primary_location: {
                source: { display_name: "Information Systems Management" },
                landing_page_url: "https://example.org/paper1",
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }

    if (u.startsWith("https://export.arxiv.org/api/query")) {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <feed xmlns:opensearch="http://a9.com/-/spec/opensearch/1.1/">
        <opensearch:totalResults>2</opensearch:totalResults>
        <entry>
          <id>http://arxiv.org/abs/2612.00001v1</id>
          <published>2026-12-02T00:00:00Z</published>
          <title>Runtime Telemetry Benchmarks for Containerized Services</title>
        </entry>
      </feed>`;
      return new Response(xml, { status: 200, headers: { "content-type": "application/xml" } });
    }

    return new Response("not found", { status: 404 });
  };

  const result = await runTrendRadarScan({
    domainIds: ["it-governance", "defensive-security"],
    windowDays: 30,
    limit: 10,
    portfolio,
    fetchImpl: mockFetch,
  });

  for (const u of outboundUrls) {
    assert.ok(!u.includes(SECRET_TITLE), `Leaked secret title to ${u}`);
    assert.ok(!u.includes("SECRET_KEYWORD_QWERTY"), `Leaked secret keyword to ${u}`);
  }

  assert.equal(result.scheduleActive, false);
  assert.ok(result.opportunities.length >= 2);
  for (const opp of result.opportunities) {
    assert.equal(opp.similarityWarning.level, "none");
    assert.ok(opp.popularityVsGap.popularitySummary.length > 10);
    assert.ok(opp.popularityVsGap.researchGapHypothesis.length > 10);
    assert.ok(opp.researchQuestion.length > 10);
    assert.ok(opp.proposedMethod.length > 10);
    assert.ok(opp.dataRequirements.length > 10);
    assert.ok(opp.baselines.length >= 2);
    assert.ok(opp.feasibility.time && opp.feasibility.cost && opp.feasibility.compute);
    assert.ok(opp.publicationPotential.length > 10);
    assert.ok(opp.totalScore > 0 && opp.totalScore <= 100);
  }
});

test("scan does not fabricate opportunities when external sources are unavailable", async () => {
  const failingFetch = async () => new Response("down", { status: 503 });
  const result = await runTrendRadarScan({
    domainIds: ["ai-ml"],
    portfolio: [],
    fetchImpl: failingFetch,
  });
  assert.equal(result.opportunities.length, 0);
  assert.equal(result.sources.github.status, "unavailable");
  assert.equal(result.sources.hackerNews.status, "unavailable");
});

// End-to-end backlog & auth integration test against built local server
const root = path.resolve(import.meta.dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "researchos-trend-test-"));
const PASSWORD = crypto.randomBytes(16).toString("hex");
const PORT = 3989;
const BASE = `http://localhost:${PORT}`;
const store = { blobs: new Map() };

let blobServer;
let nextProc;

before(async () => {
  blobServer = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const url = new URL(req.url, "http://mock");
    if (req.method === "GET") {
      const blob = store.blobs.get(url.pathname);
      if (!blob) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { etag: `W/${blob.etag}` });
      return res.end(blob.data);
    }
    const pathname = "/" + url.searchParams.get("pathname");
    const etag = `"${crypto.randomUUID()}"`;
    store.blobs.set(pathname, { data: Buffer.concat(chunks), etag });
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(
      JSON.stringify({
        url: "https://x.private.blob.vercel-storage.com" + pathname,
        downloadUrl: "",
        pathname,
        contentType: "",
        contentDisposition: "",
        etag,
      })
    );
  });

  await new Promise((resolve) => blobServer.listen(0, "127.0.0.1", resolve));
  const blobPort = blobServer.address().port;

  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(PASSWORD, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const pwHash = `scrypt:${salt.toString("base64url")}:${hash.toString("base64url")}`;

  nextProc = spawn("pnpm", ["exec", "next", "start", "-p", String(PORT)], {
    cwd: root,
    env: {
      ...process.env,
      VERCEL: "1",
      TMPDIR: tmp,
      BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_test_token",
      VERCEL_BLOB_API_URL: `http://127.0.0.1:${blobPort}`,
      NODE_OPTIONS: `--import ${path.join(root, "tests/blob-fetch-mock.mjs")}`,
      OWNER_PASSWORD_HASH: pwHash,
      AUTH_SECRET: crypto.randomBytes(32).toString("hex"),
    },
    stdio: "pipe",
  });

  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/login`);
      if (r.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
});

after(async () => {
  nextProc?.kill("SIGTERM");
  await new Promise((resolve) => blobServer?.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("trend-radar backlog is owner-protected and saving an idea does NOT auto-create a project", async () => {
  // 1. Anonymous rejected
  const anonGet = await fetch(`${BASE}/api/trend-radar/backlog`);
  assert.equal(anonGet.status, 401);
  const anonScan = await fetch(`${BASE}/api/trend-radar/scan`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE },
    body: JSON.stringify({ domains: ["ai-ml"] }),
  });
  assert.equal(anonScan.status, 401);

  // 2. Owner login
  const login = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE, referer: `${BASE}/login` },
    body: JSON.stringify({ password: PASSWORD }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];

  // 3. Save idea to backlog
  const saveRes = await fetch(`${BASE}/api/trend-radar/backlog`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE, cookie },
    body: JSON.stringify({
      opportunity_key: "gh-it-governance-101",
      domain_id: "it-governance",
      domain_label: "Tata Kelola TI",
      title: "policy-as-code-audit: Automated NIST AI RMF compliance engine",
      source_name: "GitHub",
      source_url: "https://github.com/acme/policy-as-code-audit",
      published_at: "2026-12-05",
      total_score: 84,
      notes: "Kandidat kajian tata kelola AI",
      opportunity: { researchQuestion: "Bagaimana efektivitas policy-as-code untuk audit AI?" },
    }),
  });
  assert.equal(saveRes.status, 201);
  const saved = await saveRes.json();
  assert.equal(saved.item.domain_id, "it-governance");
  assert.equal(saved.item.status, "Saved");

  // 4. Verify NO project was auto-created
  const projRes = await fetch(`${BASE}/api/projects`, { headers: { cookie } });
  assert.equal(projRes.status, 200);
  const projJson = await projRes.json();
  assert.equal(projJson.projects.length, 0);

  // 5. List, shortlist, and delete backlog item
  const listRes = await fetch(`${BASE}/api/trend-radar/backlog`, { headers: { cookie } });
  const listJson = await listRes.json();
  assert.equal(listJson.items.length, 1);

  const patchRes = await fetch(`${BASE}/api/trend-radar/backlog/${saved.item.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: BASE, cookie },
    body: JSON.stringify({ status: "Shortlisted" }),
  });
  assert.equal(patchRes.status, 200);

  const delRes = await fetch(`${BASE}/api/trend-radar/backlog/${saved.item.id}`, {
    method: "DELETE",
    headers: { origin: BASE, cookie },
  });
  assert.equal(delRes.status, 200);
});
