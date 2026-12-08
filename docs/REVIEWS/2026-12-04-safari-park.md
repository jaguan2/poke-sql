# Separate Safari Zone

December 4, 2026. First implementation of a six-habitat expedition park, using
existing Emerald-derived fields and an HGSS-inspired area selector. Prior Kanto,
Hoenn and research changes remain in the same checkout. No commit or publication.

## Design scope

Ordinary Safari access opens after Oak's starter. 931 ordinary species across
Generations I–IX are eligible; 706 have no current regional encounter record.
Legendary/Mythical Pokémon retain existing story research and timed visits.
This does not introduce every missing Legendary event, alternate forms, original
bait/rock capture odds or HGSS's block-aging system. Six open habitats use explicit
park-map transport; the underlying field artwork/geometry is reused, not a newly
imported DS map. Exploration and query retries are unlimited.

Inspiration: [HGSS Safari Zone](https://www.serebii.net/heartgoldsoulsilver/safarizone.shtml)
for themed areas, and [Great Marsh](https://bulbapedia.bulbagarden.net/wiki/Great_Marsh)
for sightings of changing visitors. The implemented deck/SQL rules are PokéSQL's.

## Structural review

The shared upstream toolkit is unavailable. Repository adapters and their local
fallback are used; this is not upstream rubric certification.

- Regional and park sessions reuse one parameterized controller/reducer and keep
  separate storage keys. No second ownership store, journal or badge authority.
  Both pending encounters reconcile from committed captures, even off screen.
  Shared play style changes only the input method; no hidden controller runs SQL.
- Saved versioned rosters contain exact IDs, seed and counter. Zone overlays are
  cached by expedition identity without mutating static region/legacy pools.
  The catalog excludes all Legendary/Mythical flags. Finite per-habitat decks
  advance on new expeditions; random per-profile ordering prioritizes absent
  regional species. Reload/date changes do not redraw ordinary visitors.
- Active encounters prevent changing expedition or habitat. Domain travel rejects
  regions and locations outside the saved six; the park cannot enable Adventure
  or leave via the Eon Flute. An invalid target is removed without losing a draft.
  Unreadable park data gets a backup independent of the regional session.
- Sightings are materialized from validated saved IDs in a temporary original
  database, with query_only enabled before user SQL. The connection closes without
  exporting. SQL errors, Stop and queries cannot award discoveries. Result pins
  validate against the current expedition; old results clear on roster changes.
- Existing canonical grading and atomic PC capture/outbox processing serve both
  SQL and Assisted. The expanded species registry supports ordinary visitors;
  identifying a different species in SQL still fails the active catch task.
- The lodge/area selector and catches stay in the game window; the SQL sightings
  editor is beside it. The lodge collapses after area/expedition selection and
  pauses movement when open. No new remote asset or runtime network fallback.

Local review fixes include restricting park targets/travel, keeping the Eon Flute
inside the regional flow, clearing stale sightings results, and moving the editor
above the chance table after desktop/tablet screenshot inspection.

## Verification

Initial focused checks pass 7/7: complete ordinary-species catalog/catch grading,
finite coverage, real walking and pool restoration, exact read-only sightings,
and desktop/both iPad flows through unlocking, an unfinished regional query,
a later-generation catch and offline restoration. Initial evidence:
`web/test-results/safari-park-first`.

Final `npm.cmd run build` passes: TypeScript, architecture/runtime-cycle checks
across 149 source files, all existing map/assets/provenance validation, Vite and
offline generation. The offline cache has 2,202 assets at revision
`a95f1f58cc96167b`. The existing Vite chunk-size advisory remains. All eight Python
tests, new generator compilation and Git whitespace checks pass.

The broad production regression passes **262/262** in 11.7 minutes. Scope: all
engine tests plus the new Safari flow, Adventure, assisted wild/Surf catches,
Bag, flights, old database snapshots, full Kanto/Hoenn adventures, native maps
for all four regions, PC ownership/recovery, research, sidebar and tutorial.
Both full regional adventures pass at desktop and both iPad sizes, including
offline Hall restoration. Existing legacy habitat saves remain supported.

Safari-specific evidence proves:

- All 931 ordinary species exactly match the bundled non-Legendary/non-Mythical
  species IDs and grade through the existing canonical catch task. Advancing
  160 test expeditions covers every ordinary species without calendar waits.
- Real walking rolls a later-generation visitor from the saved roster. Active
  encounters/drafts restore, prevent rerolls, and cannot travel outside the park.
  The SQL sightings rows exactly match saved pools and active special visits;
  writes are rejected in the read-only connection.
- Desktop (1440×1000), iPad portrait (820×1180) and iPad landscape (1180×820) all
  unlock from a real starter reward, pin a SQL sighting, walk into a modern catch,
  switch back to an unfinished regional query, and reload/catch/advance a roster
  offline while preserving both profiles. Horizontal overflow checks pass.
- Desktop additionally catches through Assisted mode with duplicate-submit
  protection, preserves an unsent manual draft, shares PC ownership, returns
  from Bag to the park, and rejects Eon Flute travel out of it.

Final screenshots were inspected on desktop and both iPad orientations; lodge
and research layout fixes were rechecked in the broad run. Evidence remains in
`web/test-results/safari-park-regression`. Tests use isolated profiles and their
own production preview server. The preview stopped on completion; port 4175 has
no listener. No packaged Electron application claim is made.
