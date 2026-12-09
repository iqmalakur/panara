import assert from "node:assert/strict";
import {
  advanceTargetSession, createTargetSession, emptyEnds, finishEndCount, firstIncompleteEnd,
  isValidTargetSession, restoreTargetSession, scoreProjection,
} from "./target-session";
import { classifyPoint } from "./target-geometry";
import { createTarget } from "./target-settings";
import { getSessionId } from "./practice-session";
import type { TargetSession } from "../types/target-session";
import { getEndNote, getPracticeNote, hasNoteText } from "./notes";

async function check() {
  const targetSnapshot = createTarget();
  const session: TargetSession = {
    schemaVersion: 2, sessionId: crypto.randomUUID(), title: "Test", distance: 18,
    endCount: 2, arrowCount: 2, currentEnd: 1, isStarted: true,
    targetSnapshot, ends: emptyEnds({ endCount: 2, arrowCount: 2 }),
  };
  const miss = classifyPoint(targetSnapshot, { x: 1.2, y: 1.1 })!;
  session.ends[0][0] = { ...miss, id: session.ends[0][0].id };

  assert.equal(isValidTargetSession(session), true);
  const fixed = { ...session, passThreshold: { type: "points" as const, value: 24 } };
  assert.ok(isValidTargetSession(fixed));
  assert.deepEqual(scoreProjection(fixed).passThreshold, fixed.passThreshold);
  assert.equal(isValidTargetSession({ ...fixed, passThreshold: { type: "points", value: 25 } }), false);
  assert.equal(isValidTargetSession({ ...fixed, passThreshold: { type: "points", value: -1 } }), false);
  assert.equal(isValidTargetSession({ ...fixed, passThreshold: { type: "percentage", value: 101 } }), false);
  assert.equal(isValidTargetSession({ ...fixed, passThreshold: { type: "unknown", value: 1 } }), false);
  assert.deepEqual(scoreProjection({ ...session, minimumPassedScore: 75 }).passThreshold, {
    type: "percentage", value: 75,
  });
  assert.equal(isValidTargetSession({ ...session, endNotes: ["Fokus pada tarikan"] }), true);
  assert.equal(isValidTargetSession({ ...session, endNotes: [null] }), false);
  assert.equal(isValidTargetSession({ ...session, endNotes: ["a", "b", "c"] }), false);
  assert.equal(isValidTargetSession({ ...session, endNoteSections: { 1: { release: "Rileks" } } }), true);
  assert.equal(isValidTargetSession({ ...session, endNoteSections: { 2: { release: "Rileks" } } }), false);
  assert.equal(isValidTargetSession({ ...session, endNoteSections: { "01": {} } }), false);
  assert.equal(isValidTargetSession({ ...session, endNoteSections: { 0: { coach: "Rileks" } } }), false);
  assert.equal(isValidTargetSession({ ...session, endNoteSections: { 0: { release: 1 } } }), false);
  assert.deepEqual(scoreProjection(session).userScores, [[0, 0], [0, 0]]);
  assert.equal(isValidTargetSession({
    ...session, ends: [[{ id: "1:1", status: "miss" }], []],
  }), false);
  assert.equal(isValidTargetSession({ ...session, schemaVersion: 3 }), false);
  assert.equal(isValidTargetSession({
    ...session, ends: [[session.ends[0][0], session.ends[0][0]], session.ends[1]],
  }), false);

  const setup = { endCount: 1, arrowCount: 2, targetScores: [3, 6] };
  const legacy = { currentEnd: 1, userScores: [[6, 0]], isStarted: true };
  const originalId = await getSessionId(legacy, setup);
  const restored = await restoreTargetSession(legacy, setup);

  assert.equal(restored.session.sessionId, originalId);
  assert.equal(restored.converted, true);
  assert.deepEqual(restored.session.ends, [[
    { id: "1:1", status: "legacy", score: 6 }, { id: "1:2", status: "empty" },
  ]]);
  await assert.rejects(restoreTargetSession({ ...session, ends: [] }));
  await assert.rejects(restoreTargetSession({ ...session, schemaVersion: 3 }));
  const note = "Jaga posisi kaki.\nPeriksa jarak.";
  const withText = await restoreTargetSession({ ...session, endNotes: [note] });
  assert.deepEqual(getEndNote(withText.session, 0), { additional: note });
  console.log("target session: all checks passed");
}

void check();

const largePractice: TargetSession = {
  mode: "practice",
  schemaVersion: 2,
  sessionId: crypto.randomUUID(),
  title: "Long practice",
  distance: 18,
  endCount: 21,
  currentEnd: 21,
  isStarted: true,
  targetSnapshot: createTarget(),
  ends: [
    ...emptyEnds({ endCount: 20, arrowCount: 1 }),
    ...emptyEnds({ endCount: 1, arrowCount: 121 })
      .map((end) => end.map((entry) => ({ ...entry, id: `long-${entry.id}` }))),
  ],
};

assert.equal(isValidTargetSession(largePractice), true);
assert.equal(scoreProjection(largePractice).mode, "practice");
assert.equal(scoreProjection(largePractice).userScores[20].length, 121);
assert.equal(isValidTargetSession({ ...largePractice, arrowCount: 1 }), false);
assert.equal(isValidTargetSession({ ...largePractice, passThreshold: { type: "points", value: 1 } }), false);
assert.equal(isValidTargetSession({ ...largePractice, mode: "unknown" }), false);
assert.equal(isValidTargetSession({ ...largePractice, currentEnd: 22 }), false);
assert.equal(isValidTargetSession({ ...largePractice, endCount: 1, currentEnd: 1, ends: [[]] }), false);

const fresh = createTargetSession({
  schemaVersion: 2, title: "", distance: 8, endCount: 4, arrowCount: 12, mode: "practice",
}, createTarget());

assert.equal(fresh.ends[0].length, 5);
assert.equal(firstIncompleteEnd(fresh.ends, finishEndCount(fresh)), 1);
assert.equal(advanceTargetSession(fresh), null);

const complete = fresh.ends[0].slice(0, 2).map(({ id }) => ({ id, status: "miss" as const, x: 1.2, y: 0 }));
const advanced = advanceTargetSession({ ...fresh, ends: [complete] });
assert.ok(advanced);
assert.equal(advanced.currentEnd, 2);
assert.equal(advanced.ends[1].length, 2);
assert.equal(finishEndCount(advanced), 1);
assert.equal(firstIncompleteEnd(advanced.ends, finishEndCount(advanced)), 0);

const noted = { ...advanced, endNotes: ["", "Periksa posisi kaki"] };
assert.equal(finishEndCount(noted), 2);
assert.equal(firstIncompleteEnd(noted.ends, finishEndCount(noted)), 2);

assert.equal(finishEndCount({ ...advanced, endNoteSections: { 1: { release: "Rileks" } } }), 2);
assert.equal(finishEndCount({ ...advanced, endNoteSections: { 1: { release: "  \n" } } }), 1);
assert.equal(finishEndCount({ ...noted, endNoteSections: { 1: {} } }), 1);
assert.deepEqual(getPracticeNote({ note: "Fokus\nKonsisten" }), { self: "Fokus\nKonsisten" });
assert.equal(hasNoteText(getPracticeNote({ note: "Catatan lama", practiceNoteSections: {} })), false);

const partial = { ...advanced, ends: [complete, [{ ...complete[0], id: "2:1" }, advanced.ends[1][1]]] };
assert.equal(finishEndCount(partial), 2);
assert.equal(firstIncompleteEnd(partial.ends, finishEndCount(partial)), 2);

const revisited = advanceTargetSession({ ...partial, currentEnd: 1, ends: [complete.slice(0, 1), partial.ends[1]] });
assert.ok(revisited);
assert.deepEqual(revisited.ends.map((end) => end.length), [1, 2]);

const repaired = { ...partial, ends: [complete, partial.ends[1].slice(0, 1)] };
assert.equal(firstIncompleteEnd(repaired.ends, finishEndCount(repaired)), 0);
assert.equal(firstIncompleteEnd([fresh.ends[0], repaired.ends[1]], 2), 1);
