import test from "node:test";
import assert from "node:assert/strict";
import { resolveAvailablePort } from "../vite.config";

test("resolveAvailablePort skips EACCES and EADDRINUSE ports cleanly", async () => {
  const res = await resolveAvailablePort(5173, "127.0.0.1", async (port) => {
    if (port === 5173) return { ok: false, code: "EACCES" };
    if (port === 5174) return { ok: false, code: "EADDRINUSE" };
    return { ok: true, port };
  });
  assert.equal(res.port, 5175);
  assert.deepEqual(res.fallbackFrom, { port: 5173, code: "EACCES" });
});
