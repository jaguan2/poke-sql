# Main Hoenn expansion

December 4, 2026. Continues the Kanto work in the same checkout on `dev`.
HEAD was `9755aac` during verification; earlier Kanto evidence remains retained.
No deployment, published release or packaged Electron test is included.

## Scope

209 native Emerald locations, 32 main SQL tasks, all eight badges, the Aqua/Magma
story, Emerald's League and Champion Wallace, and a regional Hall of Fame.
Birch's three partners are chosen in the game window. Nine optional studies
cover eight Legendaries and Frontier research. The same trainer, PC and active
party serve both regions, with separate starter choices, badge/quest lists and
immutable Champion party records. The quest remains above gameplay; SQL tools
remain beside it. Correct isolated SQL grading is the only capture authority.

Original script systems are adapted deliberately: marked Dive/cable-car/ferry
and tide passages; native story-ready Sky Pillar layouts and a cracked-floor
drop; return Fly to visited Sootopolis; fixed Terra/Marine cave research sites.
Real Smash and Strength actions still solve the main cave passages. Original
battle facilities, bike timing, forced currents, tide clocks, dynamic cave
weather, event-ticket systems and conventional battles are not recreated.

## Structural review

The upstream toolkit is unavailable. This is a local structural review of the
implementation using the repository adapters/fallback, not an upstream rubric
certification. The earlier Kanto review is reused for unchanged contracts.

Reviewed/fixed these touched areas:

- Regional task registries retain every old Kanto reward ID. Hoenn kinds and
  `hoennStarterId` are additive to existing state; collection schema 2 and
  IndexedDB version 1 remain unchanged. No second ownership/badge database.
- All three Birch choices validate and restore, rather than accepting only the
  default Treecko. Canonical assignment SQL uses the actual selected partner.
- The existing atomic capture/placement/XP transaction and recovery outbox own
  rewards. Both Champion kinds freeze ordered party profiles/levels after XP,
  with first-commit deduplication. A full party is retained on starter rewards.
- Walking, native doors, direct travel and saved snapshots check story access.
  Old bookmarks for newly locked locations resume at their allowed start while
  retaining the stored bookmark. Stale native-door snapshots are rejected.
- Runtime access uses one merged recipe index, avoiding a catalog object copy
  on every movement/graph edge. Routing remains one cached reverse index per
  objective/obstacle state. Movable boulders permit a navigation hint; individual
  pushes still validate through the field model and reset remains available.
- The test-only local field search validates actual pushes/clear actions and
  accounts for rocks behind boulders. Main progress never writes removed
  boulders into a save to skip puzzles. Geometry-only masks are separate.
- Native imports handle underwater terrain, shared indoor graphics aliases and
  off-map scripted warps. Marked transport arrives on its marker, so a return
  marker cannot block a narrow approach. Sky Pillar variants come from native
  layouts; the explicit drop uses native coordinates. No arbitrary floor carve.
- Outdoor metadata separates cardinal walking connections from native Dive
  scripts. Both source links and explicit transport markers remain recorded.
  All 104 exports pass the runtime terrain parser as well as tilemap validation;
  a real Smooth Surf interaction enters Classic underwater and restores offline.
- Music IDs are scoped by soundtrack region; Route 118's sentinel resolves at
  x=24 and MUS_NONE keeps silence/playback intent. Authored Sinnoh areas retain
  the prior soundtrack fallback. Original GSF selectors map native song IDs to
  recordings; committed manifests include source and selector hashes.
- Underwater encounters use the water battle environment. Worked examples only
  fill drafts. Reload never executes saved SQL. SQL worker snapshot/cancellation,
  original query-only grading and Electron security boundaries are retained.

No remaining supported structural finding is known within this scope.

## Verification

The final `npm.cmd run build` passes: TypeScript, architecture boundaries/cycles
across 142 source files, assets/provenance, 209 Hoenn maps, 155 Kanto maps,
104 outdoor exports, 56 obstacle areas and 70 recordings. The production offline
cache contains 2,202 assets at revision `ce19c526e6f1e022`. Vite retains its
existing advisory about large chunks. Python world-map tests pass (5), changed
generators compile, and Git whitespace validation passes.

249 distinct engine/browser checks are verified across the broad regression and
scoped follow-ups. The initial run passed 242/248; its six failures were fixed
and rechecked. Follow-up also exposed the old 8 MiB canvas assertion: native
80×80 sea routes require 12.5 MiB for two RGBA surfaces. Hoenn's limit is now
16 MiB, Kanto retains 8 MiB, and every outdoor map passes pixel comparison,
dimensions and the two-mounted-canvas check. Decoded assets retain their separate
bounded cache; this estimate is not a measurement of total browser memory.

Evidence scopes:

- `hoenn-complete-regression`: all engine tests plus full Hoenn/Kanto,
  Adventure, legacy Hoenn, field interactions, music, native region maps,
  outdoor rendering, overworld and tutorial browser checks. Full 32-task Hoenn
  services and offline Hall restoration pass at 1440×1000, 820×1180 and 1180×820.
  Desktop completes all nine optional studies offline. Full six-member parties
  retain their members when Birch's reward commits; Kanto's Hall stays separate.
- `hoenn-final-followup`: 16 passing checks for the affected desktop/iPad quests,
  all three Birch choices, legacy water-encounter restoration, expanded exits,
  all 104 terrain exports and all six Hoenn engine checks. The added Smooth
  Dive/offline restoration check passes. The remaining canvas-limit assertion
  is resolved in the next run.
- `hoenn-outdoors-final`: the complete 62-map Hoenn pixel/allocation check passes
  after the documented limit correction (1/1).

All 41 authored Hoenn queries grade; generic full-entry alternatives fail. Engine
checks walk the actual 32-task route with real Cut/Smash/Strength actions, Surf
and return Fly; browser service checks reposition only their disposable saves.
Screenshots of Birch and both party sizes in the Hall were inspected on
desktop and both iPad layouts. Tests use isolated profiles; retained screenshots
and failure traces live under `web/test-results/`. Owned preview processes stopped
on completion; port 4175 has no listener. No packaged Electron claim is made.
