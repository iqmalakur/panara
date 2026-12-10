# Panara data model

Panara stores preferences and one active draft per browser origin in `localStorage`. Finished sessions and result revisions are records in the `ArcherScoreDB` IndexedDB database. The database is at Dexie schema version **4**. Each versioned payload has its own independent version field. [Architecture](ARCHITECTURE.md#browser-persistence) · [Database schema](../src/lib/db.ts)

## Browser settings

JSON values below are serialized to strings for `localStorage`. The theme and arrow model toggle use plain strings.

| Key | Stored value | Default or scope |
| --- | --- | --- |
| `setup` | `SetupDraft` JSON | Reusable defaults for the next session. The loader resets the name field. |
| `endSession` | `TargetSession` JSON | The active draft, shared by tabs on the same origin. |
| `targetSettings` | `TargetConfig` JSON | Active target for new sessions. Defaults to the built-in six-ring target for a fresh browser. |
| `targetPreset:<id>` | `TargetConfig` JSON | One saved preset per key. The ID comes from the key and the preset name from the value. Built-in presets are defined in code. |
| `scoringPassThreshold` | `PassThreshold` JSON | Defaults to `{ "type": "percentage", "value": 50 }`. The reader also accepts a legacy JSON number as a percentage. |
| `theme` | `"light"` or `"dark"` | With no stored selection, use the system color preference. |
| `showArrowModels` | `"true"` or `"false"` | The string `"false"` selects dots. Arrow models are enabled by default. |
| `panara:arrow-style` | `ArrowStyle` JSON | Global arrow appearance. Missing or invalid values fall back to Petung. |

[Draft and setup storage](../src/lib/scoring-storage.ts) · [Target settings](../src/lib/target-settings.ts) · [Preset storage](../src/lib/target-presets.ts) · [Scoring settings](../src/lib/scoring-settings.ts) · [Theme](../src/components/ThemeToggle.tsx) · [Arrow display](../src/lib/arrow-display-settings.ts) · [Arrow style storage](../src/lib/arrow-style-storage.ts)

### SetupDraft

| Fields | Type and meaning |
| --- | --- |
| `schemaVersion` | Literal `2`. |
| `title`, `distance` | A string and an integer distance in meters from 1 to 150. |
| `endCount`, `arrowCount` | Integers from 1 to 20 and 1 to 12 respectively. Both fields are present in setup preferences. |
| `mode`, `inputMethod` | Optional `"scoring"` or `"practice"`, and optional `"board"` or `"quick"`. Omitted values use Scoring and board input. |

[Session types](../src/types/target-session.ts) · [Setup validation](../src/lib/target-session.ts)

### TargetConfig

| Fields | Type and meaning |
| --- | --- |
| `schemaVersion`, `name` | Literal `1` and a string of up to 60 characters. A saved preset requires a nonblank name. |
| `rings` | Array of 1–10 objects with `id: string`, `score: number`, and `color: string`. IDs are unique and nonempty. Scores are positive safe integers up to `MAX_RING_SCORE`. Colors use `#RRGGBB`. |
| `box` | Object with `halfWidth: number` and `halfHeight: number`. Values are finite and at least 1. The board aspect ratio must be finite. |

Rings run from the center outward. Coordinates are centered at `(0, 0)`, with `x` increasing rightward and `y` downward. The outer scoring radius is 1. A point inside the box and beyond the scoring radius is a miss. [Target type](../src/types/target.ts) · [Target validation](../src/lib/target-settings.ts) · [Geometry](../src/lib/target-geometry.ts)

### PassThreshold and ArrowStyle

- `PassThreshold` is an object with `type: "percentage" | "points"` and `value: number`. The value is a nonnegative safe integer. Percentages are capped at 100. A fixed-point threshold for a session must fit its maximum possible score. [Scoring settings](../src/lib/scoring-settings.ts) · [Session validation](../src/lib/target-session.ts)
- `ArrowStyle` has `version: 1`, `shaft` (`bamboo`, `cedar`, `aluminum`, or `carbon`), `fletching` (`feather`, `parabolic`, or `high`), `nock` (`slit` or `plastic`), and `point` (`cone` or `bullet`). The string fields `shaftColor`, `indexColor`, `fletchingColor`, `nockColor`, and `pointColor` must come from their corresponding palettes. [Arrow style schema and palettes](../src/lib/arrow-style.ts)

## Active draft

`TargetSession` has `schemaVersion: 2`, `isStarted: true`, a stable `sessionId`, `title`, `distance`, optional `inputMethod`, and a `targetSnapshot` of type `TargetConfig`. It stores `currentEnd` as a **one-based** end number and `ends` as an `ArrowEntry[][]`. `endCount` equals `ends.length`. Every end contains at least one slot.

| Mode | Fields and constraints |
| --- | --- |
| Scoring | `mode` can be omitted or `"scoring"`. `endCount` is 1–20 and each end has exactly `arrowCount` slots, with `arrowCount` in 1–12. New sessions capture `passThreshold`. Earlier records can use `minimumPassedScore` as a percentage fallback. |
| Practice | `mode: "practice"`. End lengths can differ. This shape omits `arrowCount`, `passThreshold`, and `minimumPassedScore`. |

New session IDs are UUIDs. Converted legacy drafts can use a stable `legacy-` ID. The snapshot and threshold preserve the session configuration when the browser defaults change. [Session types](../src/types/target-session.ts) · [Session validation and conversion](../src/lib/target-session.ts) · [Legacy identity](../src/lib/practice-session.ts)

### ArrowEntry

Each arrow entry has an `id: string` that is unique within the session.

| `status` | Additional fields | Meaning |
| --- | --- | --- |
| `"empty"` | None | Unfilled slot. Prevents the end from being complete. |
| `"hit"` | Numeric `x`, `y`, and `score`, string `ringId`, optional `positionSource` | Position and score must match the recorded ring on the snapshot. |
| `"miss"` | Numeric `x` and `y`, optional `positionSource` | Recorded shot worth zero. Zero is derived during score projection. |
| `"legacy"` | Numeric `score` | Recovered score without spatial coordinates. |

`positionSource: "quick"` identifies illustrative coordinates generated by Quick Score. Board positions omit this field. [Arrow entry types](../src/types/target-session.ts) · [Entry validation](../src/lib/target-session.ts) · [Quick Score](../src/lib/quick-score.ts)

## Saved practice

A current `Practice` row in `practices` stores the following fields.

| Fields | Type and meaning |
| --- | --- |
| `id`, `sessionId`, `createdAt` | Auto-incremented numeric history ID, stable draft ID, and an IndexedDB `Date` set when the session is saved. Detail and share URLs use the numeric ID. |
| `schemaVersion`, `title`, `distance` | Literal `2`, session title, and integer distance in meters. |
| `endCount`, mode fields | Use the same Scoring and Practice conventions as the draft. New Scoring records include `arrowCount` and `passThreshold`. Practice stores `mode: "practice"` and derives the shot count from the saved rows. |
| `targetSnapshot`, `ends` | `TargetConfig` and `ArrowEntry[][]`. Saved ends are complete. |
| `targetScores`, `userScores` | Numeric ring scores in snapshot order and numeric scores grouped by end. These projections must agree with the saved target and entries. The score total is calculated from `userScores`. |
| Note fields | Optional session and end notes described below. |

The finishing flow writes session data and score projections. Draft-only fields such as `currentEnd`, `isStarted`, and `inputMethod` are omitted from the finished record. Quick Score provenance remains on each positioned arrow. A legacy `Practice` can contain score arrays without `schemaVersion`, `targetSnapshot`, or `ends`. Other optional fields on older records include `title`, `distance`, `sessionId`, and `totalScore`. [Practice schema and validation](../src/lib/db.ts) · [Finish flow](../src/components/scoring/useScoringSession.ts) · [Score calculation](../src/lib/score.ts)

### Notes

| Field | Stored shape |
| --- | --- |
| `endNoteSections` | Optional map from **zero-based** end index to an object with optional string fields `stance`, `aim`, `release`, `khatra`, and `additional`. This can appear on drafts and finished sessions. Map keys are strings in JSON. |
| `practiceNoteSections` | Optional object on a finished session with optional string fields `self` and `coach`. |
| `endNotes`, `note` | Older optional fields. Each `endNotes` array entry is read as that end's `additional` note when its structured entry is absent. The session's `note` string is read as `self` when structured session notes are absent. |

[Note types and compatibility helpers](../src/lib/notes.ts)

## IndexedDB tables and relationships

| Table | Added in | Primary key and secondary indexes | Record |
| --- | --- | --- | --- |
| `practices` | v1 | Auto-incremented `id`. Indexes on `createdAt`, `distance`, and `title`. | `Practice` |
| `completedSessions` | v2 | `sessionId: string`. | `sessionId` and `practiceId: number`. |
| `thresholdCorrections` | v3 | Compound `[practiceId+revision]`. Index on `practiceId`. | Numeric `practiceId` and `revision`, `previous` and `next` thresholds, `reason: string`, and `createdAt: Date`. |
| `coachDecisions` | v4 | Compound `[practiceId+revision]`. Index on `practiceId`. | Numeric `practiceId`, `revision`, and `thresholdRevision`, `threshold: PassThreshold`, `type: "granted" \| "revoked"`, `reason: string`, and `createdAt: Date`. |

- A practice and its completion receipt are created together. Deletion removes the practice and its result revisions. The receipt can outlive its practice and prevents a stale draft from recreating it.
- Threshold and coach revisions are separate sequences per practice. The latest correction supplies the effective threshold. An active coach pass belongs to the current threshold revision. `PracticeHistory` joins corrections and decisions at read time.
- A legacy draft can store `userScores` and an optional embedded `setup` with `endCount`, `arrowCount`, and `targetScores`. Restore uses the embedded setup when present or the older setup preferences otherwise. Positive scores become `legacy` entries and zeros become `empty` slots. Older saved history keeps its numerical scores.

[Dexie schema and transactions](../src/lib/db.ts) · [Effective history result](../src/lib/history-result.ts) · [Legacy draft validation](../src/lib/practice-validation.ts) · [Draft conversion](../src/lib/target-session.ts)
