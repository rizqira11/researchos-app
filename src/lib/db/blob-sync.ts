import fs from "node:fs";
import { get, put } from "@vercel/blob";
import { assertValidUserId, getCurrentUserId } from "../auth/user-context";
import { getDb, getDbFilePath, resetDb } from "./sqlite";

const BLOB_PREFIX =
  process.env.RESEARCHOS_USER_BLOB_PREFIX?.trim() || "researchos-saas/users";

interface UserSyncState {
  loaded: boolean;
  etag: string | null;
  savedChanges: number;
  refreshing: Promise<void> | null;
  writers: number;
  writeQueue: Promise<unknown>;
}

const syncStates = new Map<string, UserSyncState>();

function getState(userId: string): UserSyncState {
  let state = syncStates.get(userId);
  if (!state) {
    state = {
      loaded: false,
      etag: null,
      savedChanges: 0,
      refreshing: null,
      writers: 0,
      writeQueue: Promise.resolve(),
    };
    syncStates.set(userId, state);
  }
  return state;
}

function blobKeyForUser(userId: string): string {
  return `${BLOB_PREFIX}/${assertValidUserId(userId)}/workspace.sqlite`;
}

export function isBlobPersistenceEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function changeCount(): number {
  const row = getDb().prepare("SELECT total_changes() AS n").get();
  return Number(row?.n ?? 0);
}

async function pullSnapshot(userId: string, state: UserSyncState): Promise<void> {
  const result = await get(blobKeyForUser(userId), {
    access: "private",
    useCache: false,
    ifNoneMatch: state.loaded && state.etag ? state.etag : undefined,
    abortSignal: AbortSignal.timeout(10_000),
  });
  if (result?.statusCode === 304) return;

  if (result) {
    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    if (data.subarray(0, 15).toString() !== "SQLite format 3") {
      throw new Error("The stored snapshot is not a SQLite database");
    }
    const dbPath = getDbFilePath(userId);
    fs.writeFileSync(`${dbPath}.download`, data);
    resetDb(userId);
    for (const suffix of ["-journal", "-wal", "-shm"]) {
      fs.rmSync(dbPath + suffix, { force: true });
    }
    fs.renameSync(`${dbPath}.download`, dbPath);
    state.etag = result.blob.etag.replace(/^W\//, "");
  } else if (state.etag) {
    throw new Error("The stored snapshot disappeared");
  }
  state.savedChanges = changeCount();
  state.loaded = true;
}

async function refresh(userId: string, state: UserSyncState): Promise<void> {
  if (!isBlobPersistenceEnabled()) return;
  state.refreshing ??= pullSnapshot(userId, state).finally(() => {
    state.refreshing = null;
  });
  return state.refreshing;
}

async function pushSnapshot(userId: string, state: UserSyncState): Promise<void> {
  if (!isBlobPersistenceEnabled()) return;
  const changes = changeCount();
  if (changes === state.savedChanges && state.etag) return;
  try {
    const dbPath = getDbFilePath(userId);
    const saved = await put(blobKeyForUser(userId), fs.readFileSync(dbPath), {
      access: "private",
      addRandomSuffix: false,
      contentType: "application/octet-stream",
      abortSignal: AbortSignal.timeout(15_000),
      ...(state.etag
        ? { ifMatch: state.etag, allowOverwrite: true }
        : { allowOverwrite: false }),
    });
    state.etag = saved.etag;
    state.savedChanges = changes;
  } catch (error) {
    state.loaded = false;
    throw error;
  }
}

export async function readWorkspace<T>(run: () => Promise<T>): Promise<T> {
  const userId = assertValidUserId(getCurrentUserId());
  const state = getState(userId);
  if (state.writers === 0 || !state.loaded) await refresh(userId, state);
  return run();
}

export async function writeWorkspace<T>(run: () => Promise<T>): Promise<T> {
  const userId = assertValidUserId(getCurrentUserId());
  const state = getState(userId);
  state.writers += 1;
  const turn = state.writeQueue.then(async () => {
    await refresh(userId, state);
    const result = await run();
    await pushSnapshot(userId, state);
    return result;
  });
  state.writeQueue = turn.catch(() => {});
  try {
    return await turn;
  } finally {
    state.writers -= 1;
  }
}
