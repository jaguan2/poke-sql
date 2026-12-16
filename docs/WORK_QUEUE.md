# Work queue

## Architecture stages — December 15, 2026

Authorized order: save protection/SQL memory → generated offline packs → deferred
game/content loading → transactional trainer persistence → world runtime/content
projections → measured engine/shell prototypes. Preserve the pre-existing `dev`
working tree; no release publication or engine/shell replacement is implied.

- Save/SQL stage: unsupported/invalid Adventure and Park saves are paused, with
  exact-byte download and backed-up explicit replacement. SQL has cell/run byte
  limits and a SQLite heap ceiling; allocation failures discard the worker and
  restore the last completed checkpoint on the next explicit run. Build, 214
  engine/targeted-browser checks and 33 game/PC/battle checks passed.
- Offline packs: generated 7.8 MB core, optional four regional packs and music,
  verified response reuse, atomic completion markers, legacy full-cache migration,
  Settings controls and storage estimates/persistence request. Failed downloads,
  waiting updates, origin shutdown, all-track playback and exact ranges verified.
- Deferred game runtime: implemented. Adventure,
  Park and battle controllers now mount behind an explicit loading boundary;
  receipt recovery stays available without loading maps. Graders load by action.
  Review found an initial-reconciliation readiness race; fixed and rechecked.
  The app update interrupted the 627-case broad run; do not describe it as passing.
  Resumed verification passed 45/47 targeted cases, then fixed the remaining
  nested-answer scrolling and two-tab setup races; all 30 final Chrome cases
  and 19 WebKit cases passed. Initial app/static JS is approximately 367 KB,
  down from 1.78 MB; this is emitted size, not a physical-iPad timing claim.
  Final safety recheck: 15 browser cases and three source Electron smoke cases
  passed, including memory recovery, raw-save protection and battle/catch saves.
- Next: trainer backup/export/import and incremental transactional trainer-store
  migration. Keep PC physical IndexedDB version 1 and domain collection version 2;
  keep editable practice snapshots separate. Do not migrate irreplaceable state
  without recovery/round-trip and interrupted-commit evidence.
- Then: world input/simulation ownership and a single validated content projection;
  per-region geometry loading remains pending. Phaser, OPFS and Tauri are
  evaluation gates, not predetermined replacements; physical iPad evidence is
  still required for hardware performance claims.

Status reconciled December 14, 2026 against `dev` at `3578175`.
The user selected confirmed fixes first. Q1–Q3 are committed in `3578175`;
Q4–Q8 remain queued. See [review and verification](REVIEWS/2026-12-10-confirmed-fixes.md).
The diagnostic baseline below is the December 10 scan at `1cb468c`.

## Memory reconciliation

The working tree was clean at the start of the scan. Johto, the Kanto opening
battle sample and the 18-image gallery are committed in `05de623`; the shortened
README is committed/pushed in `1cb468c`. Their older memory entries saying
"no commit made" describe their delivery dates, not outstanding Git work.

Party management, activity XP, supported level evolution, Kanto/Hoenn/Johto
research chapters, Safari rotation/silhouettes, Assisted commands, animation/music
settings and the gallery refresh are already implemented. Earlier foundation
notes saying these are absent are historical. Remaining battles and individual
traits are separate from what has shipped.

## Implemented confirmed fixes

### Q1 — Make regional Adventure flow consistent

**Implemented.** Sinnoh has an explicit exploration notice and map action, with
no borrowed Kanto tasks. Regional progress/positions resume on return. Route 1
acknowledges arrival, and Escape closes rival/Brock dialogue and focuses the map.
The following defects were reproduced before the fix:

- After the Cascade Badge, `changeSafariRegion(..., 'sinnoh')` arrives in Twinleaf
  Town with Adventure active. `adventureChapter` resolves it to Kanto, the quest
  says to visit Bill's Sea Cottage, and `adventureRoute` has no route to it.
  The map's generic action can label this "Start Sinnoh journey" even though
  Sinnoh has no authored Adventure chapter.
- On Route 1, the quest still says "Head north from Pallet Town to Route 1"
  instead of acknowledging arrival/the rival encounter.
- Escape does not dismiss the rival dialogue, unlike the existing research NPC
  dialogues. Confirmed in desktop and tablet-landscape browser layouts.

**Verification contract:** Sinnoh clearly presents exploration until its own chapter is
built; quest text and map actions describe the actual mode. Preserve and resume
existing regional progress/positions on return. Route 1 instructions acknowledge
the current location/battle, and dialogue Escape returns focus to the map.

**Files:** [chapter/objectives](../web/src/features/safari/adventure.ts),
[travel](../web/src/features/safari/model.ts),
[region map](../web/src/features/safari/RegionMap.tsx),
[rival dialogue](../web/src/features/battle/TrainerBattle.tsx).

### Q2 — Preserve the SQL learning flow during battles

**Implemented.** The manual battle draft and optional last Assisted SQL are stored
separately, survive reload and remain inspectable. Scalar research is neutral;
explicit invalid actions retain feedback without taking a turn.
The following defects were reproduced before the fix:

- Write an unfinished battle query, switch to Assisted, choose Tackle, then
  switch back to Write SQL: the assisted command has replaced the draft.
  This was reproduced at 1440×1100 and 1180×820. Regional/Safari catch behavior
  already provides a useful model for preserving manual work.
- `SELECT name FROM battle_moves;` correctly returns `Tackle` for a level-5
  Bulbasaur but gets an error asking for an action value. It spends no turn,
  yet marks a legitimate inspection query as a failure.

**Verification contract:** Manual SQL survives Assisted actions and reload; executed
assisted SQL remains inspectable separately. Successful research queries show
results and neutral guidance. Invalid SQL/actions never advance turns; valid
commands, cancellation and pending reward retries retain their existing contracts.

**Files:** [battle controller](../web/src/app/use-trainer-battle.ts),
[battle SQL projection](../web/src/features/battle/sql.ts).

### Q3 — Make offline readiness truthful

**Implemented readiness fix.** Available offline now requires activation and page
control. Install retry, controller changes, waiting/failed updates and offline
SQL/sprites are covered. The generated worker/cache policy is unchanged.
The original observation was:

A deterministic source-level probe reports "Available offline" when a registered
active worker exists but `navigator.serviceWorker.controller` is null. At scan
time, status reporting did not check page control. Earlier PC/Safari browser runs also
recorded first-visit offline reload failures; their tests now wait for control.
This scan does not claim its simulated lifecycle is a new network-failure reproduction.

**Verification contract:** The status reflects a usable offline app, with first install,
controller changes, update waiting, failed installation/retry and offline reload
covered in real browser tests. Keep the old cache usable if an update fails and
retain deployment-scoped cleanup. Desktop's local `pokesql:` behavior stays intact.

**Files:** [offline lifecycle](../web/src/shared/offline.ts),
[generated worker](../web/scripts/build-offline.mjs).

### Offline reload watch item

One initial waiting-update offline reload failed with `net::ERR_FAILED` while the
old cache was present. Diagnostic reruns and subsequent regression checks pass;
the cause is not established. Retain the failure trace in
`web/test-results/confirmed-fixes-focused` and the cache snapshots in
`confirmed-fixes-offline-diagnostic`/`confirmed-fixes-offline-repeat`. If it recurs,
isolate worker activation/cache matching and the navigation before changing cache
policy. Do not count subsequent passes as proof that this intermittent failure
was fixed. See the implementation review for the final evidence and limits.

## Feature work to scope next

### Q4 — Trainer backup/export, then validated restore

Existing roadmap item; no user-facing trainer backup flow exists in Settings.

First export a versioned local backup of owned instances, party/highlights,
Adventure/Safari state, progress, preferences and saved SQL. Treat the editable
practice database separately. Follow with a reviewed restore flow that validates
versions, preserves unknown imported capture fields/legacy backups, never executes
restored SQL and cannot partially erase an existing save. Device sync is a
separate decision; this can remain entirely local.

### Q5 — Extend the battle/story sample from Brock to Misty

The approved sample is complete; further battle conversion is unfinished feature
scope, not a missing implementation of that sample.

Build one connected slice through Route 3/Mt. Moon/Cerulean. Connect objectives,
trainer dialogue and actual Gym entrances; use the owned party for battles.
Teach another useful SQL decision rather than only generating literal commands.
Preserve legacy milestone captures and stable rewards, deduplicate badges/XP,
and keep opponents out of ownership. Verify all starter paths and Assisted mode
before extending the rest of Kanto, then Hoenn/Johto.

### Q6 — Give Sinnoh its own complete chapter

Sinnoh currently has 16 included exploration maps, unlike the fuller Kanto,
Hoenn and Johto catalogs. After Q1 fixes the misleading current flow, scope its
own connected map expansion, starter/story sequence, badges and regional reward
IDs. Keep map/SQL encounter parity and shared PC ownership. This is larger content
work, not a prerequisite for telling players the truth about the current mode.

### Q7 — Profile startup and tablet layout before further expansion

**Initial optimization implemented December 14.** The main entry is 1.78 MB and
the SQL bootstrap is 45.6 KB. Editor/game-screen splitting, on-demand grading and
parallel SQLite/database loading improve the measured startup path. Full game
catalogs still have synchronous controller uses. Chrome/WebKit verification and
controlled tablet-size measurements are recorded in the
[startup review](REVIEWS/2026-12-14-startup.md); physical-device profiling remains.

At the initial scan, the production main bundle was 2,526,737 bytes (544.48 kB gzip); its SQL
worker is 1,320,081 bytes. These are measured build sizes, not a measured user
latency/FPS defect. Profile a representative tablet/desktop first, then defer
costly regional/game catalogs and screens where it helps the editor become usable
sooner. App/controller imports also pull game data, so a superficial component
lazy import may be insufficient. Keep required offline assets cached and avoid
runtime network fallbacks. Include editor space/game commands in the tablet pass.

### Q8 — Prepare a verified Windows release of the current features

Memory records newer source features without a subsequent packaged-desktop proof.
This scan did not inspect current GitHub Release downloads, so it does not assert
that a particular public installer is outdated.

Use [the release guide](RELEASING.md) for versioning, packaging, checksums,
installed/portable smoke checks, saved-profile compatibility and updater tests.
Publishing a release is a separate explicitly authorized step. A source push
alone does not deliver an application update to installed copies.

## Later design decisions

More SQL exercises and a broader move/learnset dataset remain useful teaching
work. Canonical growth curves, richer individual traits, additional evolution
conditions, followers, trading/breeding and cross-device sync are separate feature
decisions. Current training intentionally uses 100 XP per level and the battle
sample has explicit limits. Do not mistake those decisions for corruption bugs
or silently rewrite historical capture data.

## Initial scan evidence and limits

- Fresh production build passed TypeScript, architecture/runtime-cycle and
  bundled-asset checks; 2,348 offline assets, revision `668418b3ef48e345`.
- Six temporary diagnostic probes reproduced the observations above, including
  real isolated desktop and tablet-landscape battle interactions. These probes
  assert the existing defects; passing them is evidence of reproduction, not of
  correct behavior or completed fixes.
- Evidence is retained under `web/test-results/app-scan-2026-12-10/`, with
  `observations.json`, `observations-sinnoh.json` and browser screenshots. No
  live profile, public gallery image or application source was changed.
- This was a targeted scan of progression, battle UI/SQL, offline status, PC
  persistence, preferences, initial bundles and historical roadmap notes; it is
  not an exhaustive security, accessibility or physical-iPad performance audit.
- The shared toolkit is unavailable in this environment. The repository review
  and verification adapters and their documented fallback were used; no upstream
  rubric certification is claimed. Existing unchanged-code verification remains
  in the dated implementation reviews; a fresh full regression suite was not run.
