import { AsyncLocalStorage } from "node:async_hooks";

const USER_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const userStorage = new AsyncLocalStorage<string>();

export function assertValidUserId(userId: string): string {
  if (!USER_ID_RE.test(userId)) {
    throw new Error("Invalid user identifier");
  }
  return userId;
}

export function runWithUserId<T>(userId: string, fn: () => T): T {
  return userStorage.run(assertValidUserId(userId), fn);
}

export function getCurrentUserId(): string {
  return userStorage.getStore() || "default";
}
