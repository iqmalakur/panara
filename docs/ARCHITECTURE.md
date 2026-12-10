# Panara architecture

Panara uses the Next.js App Router to serve pages, metadata, and static assets. Scoring, preferences, history, and poster export run in the browser. Practice data is stored on the device. See the [PRD](PRD.md) for product behavior and the [design guide](DESIGN.md) for UI changes.

## Page map

Match the UI label or feature to the route or screen state and open the files in the last column first.

| Screen or task | Route or state | Start here |
| --- | --- | --- |
| **Latihan** setup, mode, distance, counts, and target preset | `/`, before a session starts | [Route](../src/app/page.tsx), [Setup](../src/components/scoring/Setup.tsx), [SetupTargetPicker](../src/components/scoring/SetupTargetPicker.tsx) |
| Active end, **Papan Target**, **Skor Cepat**, and **Panahmu** | `/`, during a session | [Main](../src/components/scoring/Main.tsx) owns the screen. Start with [End](../src/components/scoring/End.tsx) for the controls and [useScoringSession](../src/components/scoring/useScoringSession.ts) for draft, progression, or finish behavior. |
| Finished result and end details | `/`, after saving, and `/history?id=<id>` | [PracticeDetails](../src/components/PracticeDetails.tsx) is shared. [Main](../src/components/scoring/Main.tsx) and [HistoryDetail](../src/components/history/HistoryDetail.tsx) own their respective screens. |
| **Riwayat** list, empty state, and delete | `/history` | [Route](../src/app/history/page.tsx), [HistoryList](../src/components/history/HistoryList.tsx) |
| **Riwayat** detail, **Catatan**, and **Kelola hasil** | `/history?id=<id>` | [HistoryDetail](../src/components/history/HistoryDetail.tsx), [HistorySessionTabs](../src/components/history/HistorySessionTabs.tsx), [HistoryThreshold](../src/components/history/HistoryThreshold.tsx), [HistoryCoachDecision](../src/components/history/HistoryCoachDecision.tsx) |
| **Pengaturan** and its three tabs | `/setting?tab=scoring`, `/setting?tab=tampilan`, or `/setting?tab=target`. The default is Scoring. | [Route](../src/app/setting/page.tsx), [SettingsTabs](../src/components/settings/SettingsTabs.tsx), [ScoringSettings](../src/components/settings/ScoringSettings.tsx), [DisplaySettings](../src/components/settings/DisplaySettings.tsx), [TargetSettings](../src/components/settings/TargetSettings.tsx) |
| **Bagikan Hasil**, photo, preview, and PNG | `/share?id=<id>` | [Route](../src/app/share/page.tsx), [SharePractice](../src/components/share/SharePractice.tsx), [ShareEditor](../src/components/share/ShareEditor.tsx), [poster drawing](../src/components/share/practice-poster.ts) |
| **Editor Panah** | `/arrow-editor`. The old `/arrow-preview` route redirects here. | [Route](../src/app/arrow-editor/page.tsx), [ArrowEditor](../src/components/arrow-editor/ArrowEditor.tsx), [ArrowPreview](../src/components/arrow-editor/ArrowPreview.tsx) |
| Public product overview | `/landing` | [Route](../src/app/landing/page.tsx), [landing styles](../src/app/landing/landing.module.css) |
| App shell, tabs, theme, and navigation during scoring | Shared layout | [Root layout](../src/app/layout.tsx), [Header](../src/components/layout/Header.tsx), [Navbar](../src/components/layout/Navbar.tsx), [ScoringNavigation](../src/components/layout/ScoringNavigation.tsx), [useScoringBack](../src/components/scoring/useScoringBack.ts), [ThemeToggle](../src/components/ThemeToggle.tsx) |

## Code boundaries

- `src/app/` defines route entry points, the shared layout, metadata, and service worker registration. Browser APIs, state, and event handlers belong in client components or their hooks. Read the installed Next.js guides as directed in [AGENTS.md](../AGENTS.md) before changing route conventions.
- `src/components/` organizes UI by feature. [StoredPractice](../src/components/StoredPractice.tsx) reads a saved session for History and Share. The scoring and history screens share result display and note UI.
- `src/types/` defines target and session shapes. `src/lib/` holds validation, scoring, target geometry, browser persistence, and arrow rendering support. Reuse [score.ts](../src/lib/score.ts) for score totals and [history-result.ts](../src/lib/history-result.ts) for the effective History result.

## Session and score data

1. [useScoringSession](../src/components/scoring/useScoringSession.ts) creates a `TargetSession` from setup. The draft stores `sessionId`, `currentEnd`, `targetSnapshot`, `ends`, and the session configuration, including a threshold for Scoring. [target-session.ts](../src/lib/target-session.ts) owns session creation, validation, advancement, and score projection.
2. [target-session.ts types](../src/types/target-session.ts) distinguish `empty` slots, positioned `hit` and `miss` entries, and older `legacy` scores without positions. A miss is recorded and contributes zero. [target-geometry.ts](../src/lib/target-geometry.ts) classifies board coordinates. [quick-score.ts](../src/lib/quick-score.ts) records illustrative coordinates with `positionSource: "quick"`.
3. Finishing saves the session as a `Practice` through [db.ts](../src/lib/db.ts). Current records pair the saved target and arrow entries with the `targetScores` and `userScores` projections. The database validates that the projections agree with the saved entries. Treat the snapshots as session data. Settings or preset changes apply to later sessions.
4. Older history records can contain only score arrays. The legacy draft restore path keeps positive scores without positions and treats zeros as unfilled slots requiring review. Use the existing compatibility and validation helpers when changing these shapes. [scoring-storage.ts](../src/lib/scoring-storage.ts) · [target-session.ts](../src/lib/target-session.ts)

## Browser persistence

See the [data model](DATA_MODEL.md) for field-level schemas, setting values, database indexes, and compatibility rules.

| Store | Data | Entry point |
| --- | --- | --- |
| `localStorage` | `setup` preferences and one active `endSession` draft shared across same-origin tabs | [scoring-storage.ts](../src/lib/scoring-storage.ts) |
| `localStorage` | `targetSettings`, saved presets under `targetPreset:<id>`, and `scoringPassThreshold` | [target-settings.ts](../src/lib/target-settings.ts), [target-presets.ts](../src/lib/target-presets.ts), [scoring-settings.ts](../src/lib/scoring-settings.ts) |
| `localStorage` | `theme`, `showArrowModels`, and `panara:arrow-style` | [ThemeToggle](../src/components/ThemeToggle.tsx), [arrow-display-settings.ts](../src/lib/arrow-display-settings.ts), [arrow-style-storage.ts](../src/lib/arrow-style-storage.ts) |
| IndexedDB through Dexie | `ArcherScoreDB` v4, with `practices`, `completedSessions`, `thresholdCorrections`, and `coachDecisions` | [db.ts](../src/lib/db.ts) |

- A completed practice and its completion receipt are written in one transaction keyed by the session ID for deduplication. Clear the draft only after the write succeeds. A receipt remains after History deletion, so a stale draft cannot recreate a deleted practice.
- Invalid drafts are retained for explicit discard. A failed draft write keeps current scores in memory and offers a retry. A failed History operation surfaces a recoverable error where possible.
- Threshold corrections and coach decisions are revisioned records. History resolves the effective result from those records and the saved Scoring session. The write transaction checks expected revisions to catch stale edits across tabs. Correcting a threshold revokes an active coach pass in the same transaction. [db.ts](../src/lib/db.ts) · [history-result.ts](../src/lib/history-result.ts)

## Offline and rendering

[sw-register.tsx](../src/app/sw-register.tsx) registers the production service worker outside `/landing` and prepares `/`, `/history`, and `/share` with their assets. [sw.js](../public/sw.js) tries the network first. Offline navigations can load the cached page by pathname, while the browser reads a query-selected result from IndexedDB. [offline.html](../public/offline.html) provides recovery when a page is unavailable. [manifest.ts](../src/app/manifest.ts) defines installation metadata.

The board is rendered in the DOM. Three.js supplies optional arrow visuals for scoring, History, the editor, and poster export. Preserve the marker fallback and the saved arrow coordinates when changing a renderer. The global model and style preferences affect display across those surfaces. [TargetBoard](../src/components/scoring/TargetBoard.tsx) · [arrow-model.ts](../src/lib/arrow-model.ts) · [poster-arrow-layer.ts](../src/components/share/poster-arrow-layer.ts)

## Where to verify changes

| Area | Existing checks |
| --- | --- |
| Score and target rules | Unit tests next to [score.ts](../src/lib/score.ts), [target-session.ts](../src/lib/target-session.ts), [target-geometry.ts](../src/lib/target-geometry.ts), and [quick-score.ts](../src/lib/quick-score.ts) |
| Session behavior and touch | [target-scoring](../tests/e2e/target-scoring.spec.ts), [quick-scoring](../tests/e2e/quick-scoring.spec.ts), [practice-mode](../tests/e2e/practice-mode.spec.ts), [target-device](../tests/e2e/target-device.spec.ts), [navigation](../tests/e2e/navigation.spec.ts), [dialogs](../tests/e2e/dialogs.spec.ts) |
| Storage and history changes | [drafts](../tests/e2e/drafts.spec.ts), [persistence](../tests/e2e/persistence.spec.ts), [threshold-corrections](../tests/e2e/threshold-corrections.spec.ts), [coach-decisions](../tests/e2e/coach-decisions.spec.ts) |
| Settings, arrow display, and offline export | [target-settings](../tests/e2e/target-settings.spec.ts), [petung-arrow](../tests/e2e/petung-arrow.spec.ts), [offline-history](../tests/e2e/offline-history.spec.ts), [practice-share](../tests/e2e/practice-share.spec.ts) |

Commands and production-server requirements are in the [README](../README.md#checks).
