# Main Kanto expansion

December 4, 2026. Working tree on `dev`, baseline `fe7e634`. No commit, push,
deployment or packaged Electron build is included.

## Scope and result

155 native FireRed maps connect the main Kanto adventure through eight badges,
the Elite Four, Champion and Hall of Fame. There are 26 main SQL milestones and
five optional tasks, including four postgame Legendaries. Later Gym services
use imported interiors; the existing outdoor Brock/Misty services retain their
placement and stable rewards. SQL research replaces conventional battles.

The gameplay/SQL boundary remains: quest above, choices and Hall party in the
game window, query tools alongside. Later lessons cover HAVING, subqueries,
set operations, CTEs, window ranking and recursive evolution traversal. Loading
an example never executes SQL or grants a reward.

Maps and encounters come from the pinned FireRed reconstruction. Rocket
conveyors are walkable; Mansion switch passages and League thresholds import
open, with story gates in the domain model. Forced currents, hole/ice puzzles,
original event scripts, every house/minigame and Sevii remain outside this
implementation. This is a complete main SQL progression, not full game emulation.

## Structural review

The shared upstream toolkit skills are absent. This is a local structural
self-review using the repository adapters and fallback instructions; no upstream
rubric result is claimed.

Reviewed the actual diff for these touched contracts:

- One reward authority: stable `safari:kanto-v1:*` IDs, the existing PC outbox,
  atomic capture/placement/XP and committed-capture progress reconciliation.
  Hall of Fame is additive receipt metadata, not separate mutable storage.
- Hall records ordered party instance IDs, original winning profiles/shiny flags
  and levels after Champion XP. Retry deduplication retains the first record.
- The async grading callback now depends on the collection it reads so updated
  party training/evolution cannot leave the Champion snapshot stale.
- Domain access checks cover walking, direct travel, Smooth native doors and
  saved snapshots. Native doors validate source warp, proximity and snapshot
  generation; they do not depend on flight eligibility.
- Classic Surf owns actual step/Repel costs, water portals, dismounting and saved
  riding state. Kanto Classic/Smooth switching retains water coordinates.
  The review restored Hoenn's existing Smooth handoff where Classic has no water
  geometry, and hid the Classic Surf control on maps without water.
- Routing caches one reverse tile index per objective/progress/obstacle state.
  Directed ledges, exact native warps and obstacle geometry remain authoritative.
- Data recipes derive later dialogue, grading, rewards and story gates without
  another progression state machine. Optional dialogue remains opt-in.
- Map/music assets are pinned, local and hashed. The build validates recipes,
  geometry, atlas provenance, music and cache generation. Obstacle revision
  retention checks complete object geometry and map dimensions before reuse.
- Worker SQL execution/cancellation, snapshot transactions, original read-only
  grading and Electron sandbox/security contracts are unchanged.

No remaining supported structural finding is known within this scope.

## Verification

- `npm.cmd run build` — exit 0. TypeScript, architecture/cycles (141 source
  files), 155 Kanto maps, 55 outdoor exports, 35 obstacle areas, 42 music tracks
  and all asset provenance checks pass. Generates 1,832 offline assets,
  cache revision `0dd0a95142d6deca`. Vite retains its large-chunk advisory.
- `python scripts/test_world_maps.py` — exit 0, five checks pass. The changed
  Python generators also compile successfully; Git whitespace checks pass.
- 166 engine tests pass in `kanto-complete-followup`, including all 155 map
  spawns/native arrivals, connected land/Surf geography, every authored query,
  rejected generic answers, actual Oak-to-League-to-Hall walking with real Cut
  and Surf, stale/locked native doors, restoration and Champion retry dedup.
- 84 distinct affected browser checks pass across the scoped runs. The first
  `kanto-complete-final` run passed 38 cases before being stopped to correct an
  old unrestricted-travel fixture; `kanto-complete-followup` then passed 211 of
  212 cases (166 engine, 45 browser). Its remaining preload assertion still
  expected Pallet to have only its northern neighbor. Updated it for the new
  Route 21 coast; the focused `kanto-complete-last-check` run exits 0, two pass,
  including that assertion and a repeated landscape Hall screenshot.
- Browser coverage includes all 20 later main services using actual dialogue,
  worked draft loading, SQL worker grading and durable PC commits at 1440×1000,
  820×1180 and 1180×820. Rewards, eight badges and 4,500 main-quest party XP
  persist offline. Tablet Hall records/rendering use six party members.
  Desktop also catches all four optional Legendaries offline and evolves a
  partner after winning without changing the saved Hall record.
- Existing tutorial/first-choice/draft/retry behavior, native map travel in all
  four regions, field actions, party migration/concurrency, music, water saves,
  Smooth boundaries and rendering every Kanto/Hoenn outdoor map also pass.

Browser contexts use isolated storage. Engine movement tests walk actual native
paths; browser service tests reposition only their disposable expedition to
bound runtime, then use actual UI/SQL/PC commits. No user's live profile is used.
Owned preview servers have stopped. Electron packaging was not exercised.

Evidence: `web/test-results/kanto-complete-final/`,
`kanto-complete-followup/` and `kanto-complete-last-check/`. Hall and later-Gym
screenshots were inspected on desktop and both iPad orientations. Earlier
investigation traces remain retained alongside the passing evidence.
