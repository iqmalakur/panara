import assert from "node:assert/strict";
import { calculateScore, getTotalArrows } from "./score";

const practice = {
  targetScores: [1, 2, 3, 4, 5, 6],
  userScores: [[6, 3], [3, 0]],
  arrowCount: 2,
  endCount: 2,
};

assert.deepEqual(calculateScore(practice), {
  maxScore: 24,
  totalScore: 12,
  percentage: 50,
  isPassed: true,
});
assert.deepEqual(calculateScore({ ...practice, targetScores: [1, 3, 5, 10] }), {
  maxScore: 40,
  totalScore: 12,
  percentage: 30,
  isPassed: false,
});
assert.deepEqual(calculateScore({ ...practice, userScores: [[0, 0], [0, 0]] }), {
  maxScore: 24,
  totalScore: 0,
  percentage: 0,
  isPassed: false,
});
assert.deepEqual(calculateScore({ ...practice, targetScores: [] }), {
  maxScore: 0,
  totalScore: 12,
  percentage: 0,
  isPassed: false,
});
assert.deepEqual(calculateScore({ ...practice, endCount: 0, userScores: [] }), {
  maxScore: 0,
  totalScore: 0,
  percentage: 0,
  isPassed: false,
});
assert.equal(calculateScore({ ...practice, userScores: [[6, 3], [2, 0]] }).isPassed, false);
assert.equal(calculateScore(practice, 51).isPassed, false);
assert.equal(calculateScore(practice, 40).isPassed, true);

const atThreshold = {
  targetScores: [100, 29],
  userScores: [[29]],
  arrowCount: 1,
  endCount: 1,
  minimumPassedScore: 29,
};

assert.equal(calculateScore(atThreshold).isPassed, true);
assert.equal(calculateScore({ ...atThreshold, minimumPassedScore: 30 }).isPassed, false);

const fixedPoints = {
  ...practice,
  endCount: 5,
  arrowCount: 4,
  passThreshold: { type: "points" as const, value: 50 },
};

assert.deepEqual(calculateScore({ ...fixedPoints, userScores: [[50]] }), {
  maxScore: 120,
  totalScore: 50,
  percentage: 50 / 120 * 100,
  isPassed: true,
});
assert.equal(calculateScore({ ...fixedPoints, userScores: [[49]] }).isPassed, false);

const openPractice = {
  mode: "practice" as const,
  endCount: 2,
  targetScores: [10, 5],
  userScores: [[10, 5], [5, 0, 5]],
};

assert.equal(getTotalArrows(openPractice), 5);
assert.deepEqual(calculateScore(openPractice), {
  maxScore: 50,
  totalScore: 25,
  percentage: 50,
  isPassed: null,
});

console.log("calculateScore: all checks passed");
