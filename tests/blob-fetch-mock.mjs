// Preloaded into the test server: sends private blob reads to the local mock.
// @vercel/blob uses its own undici, so the redirect sits in that dispatcher.
import fs from "node:fs";
import { createRequire } from "node:module";

const blobEntry = createRequire(import.meta.url).resolve("@vercel/blob");
const { Agent, setGlobalDispatcher } = createRequire(fs.realpathSync(blobEntry))("undici");
const mock = process.env.VERCEL_BLOB_API_URL;

setGlobalDispatcher(
  new Agent().compose((dispatch) => (opts, handler) => {
    const isBlob = String(opts.origin).endsWith(".blob.vercel-storage.com");
    return dispatch(isBlob ? { ...opts, origin: mock } : opts, handler);
  })
);
