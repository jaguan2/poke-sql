# Repository quality review — December 14, 2026

Baseline: clean `dev` at `3578175`. This review includes the resulting tracked
and new source/test/documentation files. Changes are local; no commit, push,
installer rebuild or publication was performed.

## Audit scope and disposition

Reviewed source entry points and dependencies across `web/src`, desktop code,
build/asset scripts, tests, package configuration, navigation and current docs.
Used reference searches including tests, scripts, documentation and configuration;
followed dynamic JSON imports, the Worker URL, HTML entry point and Electron
packaging/protocol entry points. A candidate scan is not proof that every unused
export is absent. Assets and historical save compatibility were not deleted on
the basis of import counts.

| Concern | Finding and action |
| --- | --- |
| Duplicate functions/components and repeated rules | Five isolated SQL paths repeated database lifetime/read-only setup. Consolidated their ownership. Unified SQL length and statement limits; made the history limit local and named. Existing capture animation reuse remains. |
| Dead code, unused exports/routes | Removed the unreferenced `battleLocation` export after a repository-wide name search. Runtime modules have inbound source references apart from the HTML application entry. Navigation is typed and rendered from its catalog. Saved queries remain intentionally accessible for existing local data even though new query naming/saving controls were removed. |
| Unused dependencies | None substantiated. Checked direct runtime imports, test imports, Vite configuration, TypeScript declarations, npm CLIs and Electron packaging/update use. In particular, `js-yaml` is used by release checks/tests. No manifest or lockfile change. |
| Naming and module size | Naming follows component/hook/domain roles. No cosmetic rename sweep. Largest handwritten runtime TS module is the 421-line sample catalog; workspace orchestration is now 410 lines. The 549-line DB builder contains a substantial schema definition. Splitting data/DDL solely to lower line counts would add indirection. |
| Nested/fragile logic and weak typing | Extracted the nested Safari receipt/Hall of Fame construction into explicitly typed functions. Replaced unchecked caught-error casts with visible fallback messages, including string rejections. Strict TypeScript and unused-local checks remain enabled. |
| Prop drilling and unnecessary abstractions | App composition passes typed props and editor/content slots. No demonstrated benefit from a global context or generalized drag engine: box swaps and party reordering have different transaction semantics. Kept these owners separate. |
| Hardcoded configuration and repeated business rules | SQL limits now have one shared owner, used by execution, editor guards and persisted-save validation. Chapter reconciliation indexes committed reward IDs once instead of repeatedly scanning captures for every task. Existing canonical XP, level and reward-ID rules are reused. |
| Error handling and temporary compatibility | Preserved storage-failure notices, retry outboxes, backups and retired-region migration. These protect existing saves and are not dead workarounds. The SQL worker still returns schema after partial practice failure. |
| Outdated documentation | Corrected Architecture's claim that XP/evolution/party rewards are absent; reconciled the work queue's committed Q1–Q3 status; documented the new module owners. Historical delivery notes remain historical. |

## Independently verified stages

1. **Isolated SQL ownership.** `app/database/isolated-query.ts` owns fresh
   original-data connections and closes them in one `finally`. Battle/park
   projections are created before query-only mode. Challenge reference SQL still
   has an independent connection, now allocated only after the submitted answer
   succeeds. The workspace worker retains mutable SQL, checkpointing, snapshots,
   cancellation and reply metadata. Build, two new engine checks and twelve
   research/daily/battle browser cases pass.
2. **Durable rewards and chapter reconciliation.** `app/safari-rewards.ts` builds
   capture receipts without nested conditional spreads in the controller. It
   preserves recipients, trained Hall of Fame snapshots, reward IDs, assistance,
   location, attempts and legacy Brock progress. Reconciliation changes from
   repeated task-by-capture scans to one capture index plus task lookups. This is
   an algorithmic reduction, not a measured startup/FPS improvement. Build and
   related engine/browser checks pass, including all three champion rewards,
   regional starters, Brock victory reconciliation and idempotent XP retries.
3. **SQL boundaries and failure messages.** Shared limits preserve the existing
   100,000-character, 50-statement and 2,000-row policies. Unknown exceptions
   cannot silently become an undefined UI/worker error message. Build, all engine
   tests and core editor/workspace browser checks pass. A new browser test proves
   the exact length boundary, oversized rejection and subsequent recovery.
4. **Independent map downloads.** Tilemap and terrain requests/body reads run
   concurrently. The same AbortSignal, asset validation, decoded-asset cache and
   retry/eviction policy remain. A browser gate reproduced the previous waterfall;
   after the change, terrain arrives while the tile response is held, the map
   renders and keyboard walking works. Desktop and both iPad-size movement/save
   checks and relevant cache lifecycle checks pass. No numerical latency/FPS
   improvement is claimed.

## Structural self-review

Reviewed the actual diff, new files and surrounding callers against the project
rubric. No remaining blocker identified in the implemented scope. The new owners
remove repeated lifecycles/nested orchestration; they do not introduce a plugin
framework, generic state machine or cross-layer dependency. Query contexts still
capture their original round/encounter; PC rewards still use the existing atomic
transaction/outbox. Practice reset, Stop and reload never replay catch SQL.
No database/store revision, reward ID, party/highlight limit, sprite fallback,
Electron privilege or offline-cache rule changed. The gallery remains 18 images.

## Verification and evidence

Evidence is under `web/test-results/review-2026-12-14/` (ignored):

| Evidence | Outcome |
| --- | --- |
| `stage-1-engine.log`, `stage-1-tests.log` | 2 isolated-query checks; 12 research/daily/battle browser cases pass. |
| `stage-2-build.log`, `stage-2-tests.log`, `stage-2-recheck.log`, `reward-final.log` | Build passes; 17 initial passes plus four corrected fixture cases. Final five reward checks pass, including the later Brock assertion. |
| `stage-3-build.log`, `stage-3-tests.log`, `stage-3-recheck.log` | Build passes; 217 passes plus the corrected SQL-limit selector's passing rerun cover all 218 selected cases. Includes the entire engine suite. |
| `map-loading-before.log` | Expected failure: metadata is not requested while the tile response is held. |
| `stage-4-build.log`, `stage-4-tests.log`, `map-loading-after.log` | Final build passes. Seven movement/cache checks pass; the new map test passes after correcting its three-decimal coordinate expectation. |
| `desktop-tests.log` | Both Windows field-notes/tracking catch-and-restart cases pass against Electron using the current production frontend and disposable profiles. |

There are **240 distinct passing cases** across those scopes and the targeted
reruns, not 240 in a single invocation. Initial new-fixture mistakes used invalid
reward IDs, an exact-text selector that missed the alert's prefix, and an integer
coordinate expectation instead of the existing three-decimal format; production
behavior was not changed to accommodate them. The first quiet stage-1 invocation
was interrupted and rerun with a scoped output directory, keeping subsequent
test evidence separate from Playwright's output cleanup. `git diff --check` passes.

Tests use installed Chrome and source Electron. The existing downloadable
installer, updater delivery, every public screenshot and physical iPad hardware
were not revalidated. No live trainer profile was used.

## Remaining technical debt and risks

- **P2 — Startup payload:** the final main JS is 2,531,609 bytes, close to the
  2.53 MB baseline; Vite's existing large-chunk warning remains. Measure regional
  data loading and tablet parsing before changing synchronous catalog contracts.
  This cleanup does not reduce the complete offline download.
- **P2 — Collection scale:** `features/pc/persistence.ts:36` reads all captures
  and validates the entire collection for each command. Only changed records are
  written. Benchmark large collections before introducing indexed partial reads
  that must preserve unique placements, cross-tab safety and atomic rewards.
- **P3 — Workspace responsibilities:** `app/use-workspace.ts` still coordinates
  navigation, several query modes and reconciliation. Future modes should have
  explicit owners; a broad hook rewrite now would create lifecycle risk without
  a demonstrated behavior/performance gain.
- Raw asset catalogs, regional source parsers and historical migration branches
  were traced but not exhaustively rewritten or proven free of every duplicate.
  Build/asset checks validate committed artifacts; external source regeneration
  and a full installer/update release exercise remain separate work.
