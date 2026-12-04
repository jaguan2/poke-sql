# Encounter research and assisted play

December 4, 2026. Extends the same checkout and preserves the earlier Kanto/Hoenn
changes. No commit, publication or packaged Electron test is included.

## Structural review

The shared upstream toolkit is unavailable; the repository adapters and documented
fallback were used. This records local structural review, not upstream rubric
certification.

- Data authority: the ETL and runtime consume the same committed route, water,
  Honey Tree and authored reward recipes. SQL exposes only implemented encounters.
  Every catalog row, method, chance and reward is checked against the bundled
  SQLite view, including all starter choices. Opening task locations/species now
  derive from the shared opening metadata. National Pokédex rows remain separate.
- Research uses a fresh query-only connection to bundled original bytes in the
  existing worker. No snapshot/export, ownership or exercise-completion path is
  invoked. The existing timeout, Stop and recovery lifecycle is retained. Schema
  revision 2 offers an explicit update to older workspaces without replacing them.
- Pin actions validate actual species/location IDs and deduplicate methods. They
  only save a navigation target. Directed exits, story access, Surf, obstacle
  states and visited-only flight rules continue to govern travel. Main quest UI
  remains independent. Reverse routing retains at most two indexes so an
  unreachable target and the main quest cannot repeatedly evict each other.
- Assisted is an additive play setting, independent of movement and Adventure.
  Only an explicit Catch invokes canonical SQL. The existing original grader,
  atomic capture/placement/XP transaction, stable reward IDs and outbox recovery
  remain authoritative. A synchronous in-flight guard prevents duplicate submits.
  Manual drafts are retained; loading examples/reloading never executes SQL.
- Optional capture provenance distinguishes assisted wins in PC details. The
  saved catch summary recovers that provenance from the committed receipt rather
  than deriving it from the current toggle. Collection schema 2/store version 1,
  existing captures, party enrollment and separate Champion records are retained.
- New research and map components live in Safari; database coordination/editor
  composition stay in app. SQL tools sit outside the game; commands stay inside.
  Research editor width was increased after desktop screenshot inspection.
- Review fixes consume a map-to-editor request once, preserving subsequent draft
  edits across encounter transitions. A reached target suppresses outgoing quest
  directions until cleared, while the main objective remains visible. Completed
  starter gifts distinguish the chosen partner from unavailable alternatives.
  Malformed additive style fields fall back to manual SQL without losing saves.

No remaining supported structural finding is known in this scope.

## Verification

`npm.cmd run build` passes: TypeScript, architecture boundaries/runtime cycles
across 145 source files, asset/provenance validation, Vite and offline generation.
The final cache has 2,202 assets at revision `6259d8c542770f44`. The existing Vite
large-chunk advisory remains. The rebuilt database has 397 locations and 958
encounter records; foreign-key/integrity checks pass. All eight Python tests,
changed Python compilation and Git whitespace checks pass.

The broad production regression passed **244/244** in 10.8 minutes. Scope: all
engine tests plus Adventure, encounter commands, flights, old database updates,
full Kanto/Hoenn browser journeys, all four native region maps, PC ownership,
research/assisted play and the tutorial. Both full adventures pass on desktop and
both iPad sizes, including offline Hall restoration and existing recovery paths.
Evidence: `web/test-results/research-assisted-regression`.

After the review fixes, the fresh-build follow-up passed **10/10** in 43.4 seconds:

- Every runtime encounter/reward agrees exactly with SQL; every task's canonical
  query grades, including all starter alternatives. Pins validate actual IDs and
  respect story gates. Invalid target/style fields preserve the rest of the save.
- Real wild land and Surf catches execute canonical SQL, preserve unsent manual
  drafts, retain level/assisted provenance and remain deduplicated after reload.
- Desktop and both iPad flows cover map search/highlights, SQL-to-map pins,
  read-only write rejection, draft persistence, explicit assisted Catch and
  offline research. Desktop also covers Stop/recovery, assisted progress through
  Brock with 400 party XP, no practice-exercise completion, and clearing an
  arrived target to restore quest directions. Tablet cases exercise return from
  a catch without reloading to prove map requests cannot overwrite later drafts.
- A workspace snapshot without encounter tables retains its edits while research
  queries the original data; explicit reset remains the only dataset replacement.

Final evidence: `web/test-results/research-assisted-final`. Screenshots of the
research workspace and assisted rewards were inspected at desktop/iPad sizes;
horizontal overflow checks pass. There are 246 distinct verified engine/browser
checks across the broad run and final follow-up. Tests use isolated profiles and
their own preview server; no user profile or packaged Electron app was tested.
