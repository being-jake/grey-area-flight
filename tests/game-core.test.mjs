import assert from "node:assert/strict";
import test from "node:test";
import { challengeUrl, cleanHandle, dailyCourse, parseChallenge } from "../app/game-core.js";

test("daily courses are deterministic and change each day", () => {
  assert.deepEqual(dailyCourse("2026-08-09", 8), dailyCourse("2026-08-09", 8));
  assert.notDeepEqual(dailyCourse("2026-08-09", 8), dailyCourse("2026-08-10", 8));
});

test("challenge links round-trip safe public state", () => {
  const url = new URL(challengeUrl("https://example.com", "2026-08-09", 22, "mr. tom 💣"));
  assert.deepEqual(parseChallenge(url.search), { day: "2026-08-09", target: 22, by: "mr. tom" });
});

test("invalid challenges and handles are bounded", () => {
  assert.equal(parseChallenge("?day=nope&target=-1&by=x"), null);
  assert.equal(cleanHandle("<script>really-long-handle-name</script>"), "scriptreally-long-");
});
