import assert from "node:assert/strict";
import { test } from "node:test";
import { hasIllustratedPosition, quickScoreArrow } from "./quick-score";
import { validEntry } from "./target-session";
import { createTarget } from "./target-settings";
import type { ArrowEntry } from "../types/target-session";

test("illustrated scores map to distinct valid points inside the chosen ring", () => {
  const target = createTarget([6, 6, 1]);
  const entries: ArrowEntry[] = [];
  const ring = target.rings[1];

  for (let index = 0; index < 32; index++) {
    const id = `arrow-${index}`;
    const entry = quickScoreArrow(target, entries, id, ring.id);

    assert.ok(entry?.status === "hit");
    assert.equal(entry.ringId, ring.id);
    assert.equal(entry.score, 6);
    assert.ok(hasIllustratedPosition(entry));
    assert.ok(validEntry(entry, target));
    entries.push(entry);
  }

  const points = entries.flatMap((entry) => "x" in entry ? [`${entry.x},${entry.y}`] : []);
  assert.equal(new Set(points).size, 32);
  assert.equal(quickScoreArrow(target, entries, "new", "unknown-ring"), undefined);
});

test("illustrated misses fit a board with no padding and remain distinct from empty slots", () => {
  const target = { ...createTarget(), box: { halfWidth: 1, halfHeight: 1 } };
  const first = quickScoreArrow(target, [], "first", null);
  assert.ok(first?.status === "miss");

  const second = quickScoreArrow(target, [first], "second", null);

  assert.ok(second?.status === "miss");
  assert.notEqual(first.x, second.x);
  assert.ok(validEntry(second, target));
  assert.equal(validEntry({ id: "empty", status: "empty", positionSource: "quick" }, target), false);
});
