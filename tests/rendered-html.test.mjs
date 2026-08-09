import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("renders the grey area flight game shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<title>grey area flight — a game by jake<\/title>/i);
  assert.match(html, /fly between/);
  assert.match(html, /enter the grey area/);
  assert.match(html, /#vim ft jake/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});

test("ships the complete three.js game loop and removes starter preview", async () => {
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(source, /from "three"/);
  assert.match(source, /createGate/);
  assert.match(source, /endGame/);
  assert.match(source, /grey-flight-best/);
  assert.match(source, /lambda-url\.eu-west-1\.on\.aws/);
  assert.match(source, /placeholder="anonymous"/);
  assert.match(source, /keydown/);
  assert.match(source, /onPointerDown/);
  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
});
