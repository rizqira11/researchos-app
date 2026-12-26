import fs from "node:fs";
import { get, put } from "@vercel/blob";
import { getDb, getDbFilePath, resetDb } from "./sqlite";

// A preview deployment sets its own key, so that tests never touch real data.
const BLOB_KEY =
  process.env.RESEARCHOS_SNAPSHOT_KEY?.trim() || "researchos/researchos.sqlite";

let loaded = false;
let etag: string | null = null;
let savedChanges = 0;
let refreshing: Promise<void> | null = null;
let writers = 0;
let writeQueue: Promise<unknown> = Promise.resolve();

export function isBlobPersistenceEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function changeCount(): number {
  const row = getDb().prepare("SELECT total_changes() AS n").get();
  return Number(row?.n ?? 0);
}

async function pullSnapshot(): Promise<void> {
  const result = await get(BLOB_KEY, {
    access: "private",
    // The CDN copy can be an older snapshot.
    useCache: false,
    ifNoneMatch: loaded && etag ? etag : undefined,
    abortSignal: AbortSignal.timeout(10_000),
  });
  if (result?.statusCode === 304) return;

  if (result) {
    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    if (data.subarray(0, 15).toString() !== "SQLite format 3") {
      throw new Error("The stored snapshot is not a SQLite database");
    }
    const dbPath = getDbFilePath();
    fs.writeFileSync(`${dbPath}.download`, data);
    resetDb();
    for (const suffix of ["-journal", "-wal", "-shm"]) {
      fs.rmSync(dbPath + suffix, { force: true });
    }
    fs.renameSync(`${dbPath}.download`, dbPath);
    // A compressed response has a weak tag (W/"..."), which ifMatch refuses.
    etag = result.blob.etag.replace(/^W\//, "");
  } else if (etag) {
    throw new Error("The stored snapshot disappeared");
  }
  savedChanges = changeCount();
  loaded = true;
}

// A failed load throws: working on an empty database could replace real data.
async function refresh(): Promise<void> {
  if (!isBlobPersistenceEnabled()) return;
  refreshing ??= pullSnapshot().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function pushSnapshot(): Promise<void> {
  if (!isBlobPersistenceEnabled()) return;
  const changes = changeCount();
  if (changes === savedChanges) return;
  try {
    const saved = await put(BLOB_KEY, fs.readFileSync(getDbFilePath()), {
      access: "private",
      addRandomSuffix: false,
      contentType: "application/octet-stream",
      abortSignal: AbortSignal.timeout(15_000),
      // Refuse to replace a snapshot that this instance has not read.
      ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
    });
    etag = saved.etag;
    savedChanges = changes;
  } catch (error) {
    // Drop the unsaved local copy; the next request reads the stored one.
    loaded = false;
    throw error;
  }
}

export async function readWorkspace<T>(run: () => Promise<T>): Promise<T> {
  // During a write, the local copy is current and must not be swapped.
  if (writers === 0 || !loaded) await refresh();
  return run();
}

export async function writeWorkspace<T>(run: () => Promise<T>): Promise<T> {
  writers += 1;
  const turn = writeQueue.then(async () => {
    await refresh();
    const result = await run();
    await pushSnapshot();
    return result;
  });
  writeQueue = turn.catch(() => {});
  try {
    return await turn;
  } finally {
    writers -= 1;
  }
}
