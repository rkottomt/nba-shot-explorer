// M1/M2: timeout and abort behavior of getJSON, against a tiny local server.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { getJSON, isAbort, isTimeout } from "../../static/js/api.js";

let server;
before(async () => {
  server = http.createServer((req, res) => {
    if (req.url.startsWith("/ok")) { res.setHeader("Content-Type", "application/json"); res.end('{"hello":"world"}'); }
    else if (req.url.startsWith("/err")) { res.statusCode = 404; res.end('{"error":"no player with id 9"}'); }
    else if (req.url.startsWith("/html")) { res.statusCode = 502; res.end("<html>Bad gateway</html>"); }
    // /slow never answers (until the server closes)
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  globalThis.location = { origin: `http://127.0.0.1:${server.address().port}` };
});
after(() => server.closeAllConnections() || server.close());

test("returns parsed JSON", async () => {
  assert.deepEqual(await getJSON("/ok"), { hello: "world" });
});

test("API error message comes through", async () => {
  await assert.rejects(getJSON("/err"), /no player with id 9/);
});

test("non-JSON error page (e.g. proxy while waking) → HTTP status", async () => {
  await assert.rejects(getJSON("/html"), /HTTP 502/);
});

test("M2: a request that never answers times out as TimeoutError", async () => {
  const err = await getJSON("/slow", {}, { timeoutMs: 150 }).catch((e) => e);
  assert.ok(isTimeout(err), `expected TimeoutError, got ${err?.name}`);
  assert.ok(!isAbort(err));
});

test("M1: cancelling via AbortController rejects as AbortError (not a timeout)", async () => {
  const controller = new AbortController();
  const pending = getJSON("/slow", {}, { signal: controller.signal, timeoutMs: 5000 });
  controller.abort();
  const err = await pending.catch((e) => e);
  assert.ok(isAbort(err), `expected AbortError, got ${err?.name}`);
  assert.ok(!isTimeout(err));
});
