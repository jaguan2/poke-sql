# Project memory

## Trainer combat

Hybrid is the default whenever a play style is absent. Catching still uses SQL. Trainer battles run the selected command’s SQL automatically. Write SQL fills the editor for manual execution. Assisted also automates catching. Both automated paths keep the manual battle draft and expose the last command. These options apply to Adventure and Safari Zone.

Kanto Adventure includes the Route 1 rival, all eight Gym Leaders, Rocket battles, Victory Road, the Elite Four and a starter-dependent Champion. From Misty onward a win opens local SQL research, which grants the existing story reward. Brock still grants his badge directly. Completed milestones and in-progress research remain valid. Older research-only saves can select **Play Kanto story**.

Quest markers plan through unlocked field obstacles and name the required action on the current path. Players still clear trees and rocks or push boulders themselves. The Hybrid browser journey starts after Misty and uses isolated location checkpoints between objectives. The full Kanto engine test walks the connecting paths. Battle balance checks use automatic moves, story XP and party evolution across all three starters.

Talk to a route trainer or choose the next local challenger below the map. Each trainer awards 40 party XP once. Ordinary wild encounters offer Fight, Catch and Run. Fight keeps the encounter, shiny, level and catch draft intact. The first win per wild species awards 50 party XP. Catch still uses the selected play style.

 Every third action warns of a heavy strike. Guard blocks that strike, cuts normal hits by 75% and boosts the next successful hit by 50%. No repeated Guard while focused. Priority precedes Speed. Potions restore 20 HP and cure status. Switching clears focus and temporary stages. Poison and burn cause damage each turn. Burn also reduces Attack and paralysis halves Speed. A new battle restores HP and PP.

In PC Boxes, expand **Battle moves** for automatic level-up selection or equip up to four learned moves. Custom choices survive training and evolution. The move list includes inherited attacks and supported status moves. New choices apply on the next battle.

## Regional parties and battle levels

Open PC Boxes → Active party to save or load one lineup per region. Travelling keeps the current party. Level sync defaults on in each region and can be disabled independently. It limits new battles to the regional badge cap through the League. Sinnoh uses the wild opponent’s level plus three while it has no badge chapter. Adventure wild battles use the destination region’s starter after Oak, Elm or Birch. Sinnoh only needs an active party. Hoenn and Sinnoh have no authored trainer teams yet.

## Johto trainers and encounters

After choosing Elm’s partner, challenge the 89 mapped trainers directly or use the next local battle below the map. Routes 28, 39, 41 and 42 have five additional challengers through this control. Silver appears in Cherrygrove City, Azalea Town, Burned Tower, Goldenrod Underground and Victory Road before the next research task. His partner counters Elm’s starter and evolves over the journey. Champions can return to New Bark Town for a repeatable match with first-win XP only. Previously completed research stays complete. All eight Gym Leaders, Will, Koga, Bruno, Karen and Lance require a battle win followed by a SQL study of their distinct team species. Clair’s study unlocks the Dragon’s Den visit for the Rising Badge. Each League room heals the party for its own battle. The final study records the Hall of Fame. Completed tasks remain valid without retroactive battle receipts.

Johto wild Pokémon have area-specific level ranges in Adventure, visible on the region map. The existing species pools and SQL research chances are unchanged. Catch assignments advance from filters to types after Falkner and abilities after Morty. Sudowoodo and the shiny Lake of Rage Gyarados also offer Fight before the usual catch task.

## Individual values and Collection SQL

Open PC Boxes, select a Pokémon and expand Appraise. Highest IVs sorts the collection by the six-stat total. Each stat ranges from 0 to 31. Zero, one, two and three stars begin at 0%, 50%, 65% and 80% of 186. A total of 186 is perfect. Combat uses each individual stat with level and species base stats. The star rating is a summary.

Regular rolls use 0–31. Starter rewards have a minimum of 20 per stat and Safari Zone habitat catches have a minimum of 5. Daily catches have at least two perfect stats. Legendary, Mythical, Gym and Champion captures have at least three. Bonuses use the strongest applicable guarantee. Older journal-only records may lack encounter details and use the information retained at import.

Open **Collection SQL** in PC Boxes or Free practice. The workspace has its own draft and allows a single read-only SELECT or WITH statement. For example, compare duplicates by current species.

```sql
SELECT pokemon_id, name, COUNT(*) AS owned, MAX(iv_percentage) AS best
FROM my_pokemon
GROUP BY pokemon_id, name
HAVING COUNT(*) > 1
ORDER BY best DESC;
```

## Hosted Mystery Gifts

Migration 004 stores campaigns, account targets and durable receipts separately from trainer saves.
Migration 005 adds revision checks and a claim history index. Scheduled edits lock the gift and preserve its code.
The admin dashboard creates timed deliveries and hashed codes. Claim transactions lock the campaign
before checking capacity. Players finish pending deliveries through the existing idempotent PC command,
even after retirement. Keep public signed gifts available independently. See [gift operations](MYSTERY_GIFTS.md).

## Audio settings

Master volume scales both music and effects. Store each channel before master
scaling so muting preserves the mix. Music uses the existing player preference.
The Sound effects switch is shared with Explore and remains off by default.
Bag opening, encounters, catches and the Eon Flute use the effects channel.
The Bag zipper is a locally generated noise effect bundled with the offline core.

## Optional hosting

[Local hosting](HOSTING.md) adds a Fastify and PostgreSQL account service.
Hosted HTML injects a trainer UUID to scope browser storage. Standalone
builds retain their original keys and offline service worker. Hosted mode syncs progress, PC
and completed SQLite checkpoints through revisioned account saves. Hosted
gift campaigns and redemption codes are still future work.

## Admin dashboard

Hosted admins see the trainer directory at /account. The server checks roles
for every report and returns only display fields from synced saves. The UI
uses the game’s map, challenge and badge catalogs. The last-map key tracks
Adventure or Safari Zone independently of the resume view.

## Gift Box

[Mystery Gift operations](MYSTERY_GIFTS.md) covers the signed GitHub feed,
local generator and publishing commands. The Gift Box checks on entry and
manual refresh. The PC transaction stores claim history, gifted Pokémon and
training items, separate from SQL discoveries. Gift claims travel with the save.
The bundled Trainer ID title still uses the [title catalog](../web/src/features/profiles/gifts.ts)
and localStorage. Keep previously claimed titles available.

## December 15, 2026 — architecture stages in progress

Implemented protected Adventure/Park loading with explicit invalid/unsupported
states, raw-save download and immutable backups before explicit replacement.
SQL now limits each materialized cell to 1 MiB and total run results to 4 MiB,
including column/row overhead, with a supported 64 MiB SQLite heap ceiling.
Allocation failures retire the worker; the next explicit command initializes
from its last completed checkpoint without replaying SQL. This bounds SQLite
allocations and result materialization, not the entire browser process heap.

Offline installation now generates a roughly 7.85 MB core plus optional regional
and music packs from the output tree. Hash-identical responses are reused;
completion markers expose only finished packs; failed replacements preserve the
previous installation. Legacy complete caches retain their regional/music files.
Town-map previews and credits stay in core. Settings offers downloads, storage
estimates and a persistence request. Expanded worked answers use the main scroll
area to avoid clipping inside an animated nested scroll pane.

GameControllers/GameScreen now load on game entry. A per-app external-store
channel exposes initialized/reconciled game state; SQL typing does not rerender
the memoized controller host. Legacy receipt validation is independent of map
geometry. Battle/Safari worker graders load by action; ordinary first challenges
do not import them. The initial app/static graph measures about 367 KB versus
1.78 MB before this stage. Maps still load together after game entry; per-region
geometry is pending. No new dependencies, shell replacement or engine migration.

Verification: first-stage build + 214 engine/targeted checks + 33 game/PC checks;
offline failure/update/migration/audio tests; resumed build + targeted regression
checks and 19 WebKit cases. Final safety checks also passed 15 browser cases and
three source Electron cases. The app update interrupted the 627-case broad run;
that interrupted run is not passing evidence. Latest stage evidence is under
`web/test-results/architecture-resume-2026-12-15/`. Normal Playwright output now
uses `test-results/browser-engine` so it cannot clear separate review evidence.
Trainer backup/import and transactional persistence migration remain next,
followed by world runtime/content compilation. See WORK_QUEUE.md. The existing
0.2.8 installer has not been rebuilt with these new architecture changes.

## December 15, 2026 — Windows installer 0.2.8

Rebuilt the current dev working tree, including the cleanup and measured startup
changes, as version 0.2.8. Root `PokeSQL.exe` is the 672,603-byte web installer;
keep `poke-sql-web-0.2.8-x64.nsis.7z` (315,618,002 bytes) beside it for local setup.
Both root copies match the validated release artifacts by SHA-256. The previous
root payload was removed after verifying its archived 0.2.7 copy; old versioned
release artifacts remain. The offline portable build is 299,231,805 bytes under
`web/release/`. Build provenance/hashes are in `web/release/local-build.json`.

Production build, release SHA-512/metadata checks, 8 updater unit tests and 12
packaged desktop checks pass. A real 0.2.7→0.2.8 disposable-profile upgrade keeps
SQL snapshots/drafts, captures, unknown capture fields and profile highlights.
Offline/tampered/full-download updater cases pass; differential transfer was
skipped because no differential fixture was supplied. No updates were applied,
no live profile used and no release published. Evidence is retained under
`web/test-results/installer-2026-12-15/`. The upgrade test now reads the configured
version instead of hardcoding 0.2.7. No commit, push or tag was created.

## December 14, 2026 — measured startup optimization

Preserved the preceding cleanup and reduced combined initial JS (main/shared,
editor and SQL bootstrap) from 3.85 MB to 2.27 MB, about 41%. Main/static code is
1.78 MB; worker/static code is 45.7 KB. Editor loading overlaps database startup;
other screen UI and game grading load on demand. The worker compiles SQLite
while original data and the saved snapshot load. Offline registration follows
database readiness; every deferred asset remains in the complete generated cache.

Shared helpers live outside bootstrap chunks, preventing a WebKit worker
re-import from reinstalling its message handler. Native deferred JS imports
avoid WebKit's persistent failed-modulepreload cache; CSS is still awaited.
Regression budgets include static dependencies and reject bootstrap backedges.
Offline first-use verification stops the actual origin, avoiding WebKit's broken
offline-emulation path. Existing snapshot, reward, draft and legacy save rules
remain; no SQL is replayed by loading/reload/retry.

Five alternating runs per version at tablet size, 4× CPU and 8 Mbps show median
first paint 928→640 ms and editor readiness 2,851→2,524 ms. Encoded startup JS
falls about 35.5%. Main-thread script CPU did not improve; these are host proxy
timings, not physical iPad claims. Build, 313 distinct engine/Chrome cases across
runs/rechecks, 19 WebKit cases and two source-Electron catches pass. Readiness
fixtures now await map focus and legacy habitat checks explicitly use Free Roam.
Synchronous regional catalogs remain the main initial-code cost. See
[startup review and evidence](REVIEWS/2026-12-14-startup.md).
No installer rebuild, commit, push or publication was performed.

## December 14, 2026 — repository quality cleanup

Reviewed clean `dev` at `3578175` and implemented four verified stages.
`app/database/isolated-query.ts` now owns fresh original-data game/research
connections and their cleanup; mutable workspace checkpoints remain in the worker.
`app/safari-rewards.ts` owns durable receipt construction and indexed committed
chapter reconciliation, preserving regional starters, legacy Brock rewards and
trained Hall of Fame snapshots. SQL length/statement limits have one shared owner;
unknown caught values produce visible fallback errors. Removed the unreferenced
`battleLocation` export; all dependencies retain traced uses.

Walking maps download tilemap and terrain concurrently with the existing abort,
validation and cache contracts. A held-response browser check demonstrates the
removed waterfall and subsequent keyboard walking. Build and 240 distinct
engine/browser/source-Electron cases pass across staged runs and targeted fixture
rechecks. The main JS remains about 2.53 MB; full-collection read/validation and
broader workspace orchestration remain follow-ups. Architecture/queue status is
reconciled. See [audit, structural review and evidence](REVIEWS/2026-12-14-repository-cleanup.md).
No installer rebuild, commit, push or publication was performed.

## December 10, 2026 — confirmed flow and readiness fixes

The user chose confirmed fixes first; larger Q4–Q8 features stay in
[WORK_QUEUE.md](WORK_QUEUE.md). Sinnoh now explicitly presents exploration without
borrowing Kanto objectives, tasks, badges or directions. Saved Adventure choice,
regional bookmarks and owned Pokémon are preserved; the relevant chapter resumes
on return. Route 1 acknowledges the rival encounter. Escape closes rival/Brock
dialogue and returns keyboard focus to the map.

Battle saves retain the manual draft separately from optional `lastAssistedSql`.
Assisted actions use the existing grader/turn path without overwriting manual
work; both texts survive reload. Single-cell name/type research returns neutral
results. Invalid commands, SQL errors, Stop, saved drafts and reward retries keep
the existing no-extra-turn/no-replay behavior.

Offline readiness requires an activated worker controlling the page. Uncontrolled
activation, waiting updates and failed installs have truthful separate statuses;
a failed update retains the usable old version. Lifecycle listeners are cleaned
up on disposal. The generated worker/cache rules and desktop protocol are unchanged.

Production build, all 197 engine checks and 38 distinct related browser cases
have passing evidence. Final verification is recorded in [the scoped review](REVIEWS/2026-12-10-confirmed-fixes.md).
An initial intermittent offline-update reload failure is retained as a watch item;
subsequent passing checks do not establish its cause. Two older Sinnoh atlas
fixtures now explicitly select Free Roam instead of assuming the old default.
No dataset/schema upgrade, commit, push, release or public gallery change was made.

## December 10, 2026 — memory reconciliation and application scan

The current prioritized queue is [WORK_QUEUE.md](WORK_QUEUE.md). Start with
regional Adventure coherence (Sinnoh's Kanto-quest fallback, Route 1 arrival text,
rival dialogue Escape), preservation of manual battle SQL when using Assisted,
valid inspection-query feedback and truthful offline readiness. Follow with local
trainer backups, the next Brock-to-Misty battle slice, a scoped Sinnoh chapter,
measured startup/tablet improvements and verified Windows release preparation.

The working tree was clean at scan start. The Johto/battle/gallery work is
committed in 05de623 and the shorter README in 1cb468c; earlier "no commit made"
entries are historical. XP, supported evolution, party management, Safari rotation
and the three research chapters are implemented despite older foundation notes.
The existing approved battle sample is complete; later battles remain future work.

Fresh production build passes. Six targeted diagnostic probes reproduce the
queue's current issues, with evidence under web/test-results/app-scan-2026-12-10.
These are observations of defects, not passing acceptance tests for fixes.
Application code and user profiles were unchanged; only review/queue documentation
was added. No commit, push, release or scheduled automation was performed.

## December 6, 2026 — curated 18-image gallery

The public gallery is reduced from 57 PNGs to 18 fresh production-browser views,
covering all eight themes and distinct gameplay, SQL, map, collection/profile and
tablet screens. Keep at most 20. The dedicated capture recipe lists the approved
files; ordinary browser tests write only test-results evidence and cannot grow
the public gallery. The gallery index and root README are current. Functional
sprites/maps remain application assets, outside the promotional screenshot count.

The refresh exposed a false React-node override hiding Safari's normal SQL and
research sidebar. SafariZone now falls back for false as well as null. Build,
all gallery cases and Safari browser flows at desktop and both tablet sizes pass.
See [scope and evidence](REVIEWS/2026-12-06-gallery-refresh.md). No commit made.

## December 6, 2026 — cohesive Kanto opening and SQL battle sample

New Adventure sessions opt into optional `openingStory: 1`; legacy saves keep
existing exercises until explicitly selecting Play Kanto story sample. The sample
preserves ownership and completed research. Oak introduces the Route 1 rival,
Viridian researcher, forest ranger and Brock inside the actual Pewter Gym.
Route access and walking directions account for the rival and Gym interior;
unvisited fast travel stays blocked through this opening. Free Roam stays explicit.

`features/battle` owns a deterministic turn reducer, compact offline Kanto move
catalog and read-only action projection. Manual SQL returns any legal action;
Assisted uses the same worker path. HP, speed, type effectiveness, switching,
fainting and two battle-local Potions are supported. Fresh battles heal the party.
Research, failed SQL, cancellation and reload never execute a combat turn.
Gameplay controls stay in the game window; SQL editor/results stay beside it.
The play style can change during battle. Later Gyms/regions remain research tasks.

Battle state/draft uses `pokesql:trainer-battle`. A won battle persists before its
PC reward commit and acts as the retry outbox. Optional PC `trainerVictories`
records rival/Brock stage IDs and party recipients in the existing atomic metadata
transaction; experience deduplicates by stage. No opponent capture is created.
Committed rewards reconcile story/badges and interrupted battle saves. Legacy
Brock captures remain owned and do not receive duplicate badge training. Domain
collection schema 2 and IndexedDB version 1 stay unchanged.

The build-time `scripts/build_battle_sample.py` derives 151 species and 146
FireRed damaging level-up moves from cached PokeAPI CSVs plus the bundled
Pokédex stats/types/chart. Raw learnset CSVs stay out of runtime and SQLite;
`battle-data.json` includes source hashes. Latest four eligible attacks and parent
learnsets are used. This sample has no PP, status moves, critical hits or abilities;
it uses current Pokédex stats/types and simplified, always-hit damage. Rival is
level 4; Brock has Geodude 8 and Onix 9. Rival XP (300), existing field research
and two Potions let all three Oak partners finish without mandatory wild grinding.

Verification: production build, all 190 engine checks and desktop/tablet battle
flows pass; artifact regeneration is byte-identical and all 324 matchup units
match SQLite. Broader unchanged browser evidence is reused. See
[review and verification](REVIEWS/2026-12-06-kanto-battle-sample.md) for scope and
retained evidence. Offline cache: 2,348 assets, b10b4793d99ab98f. No commit or
packaged desktop build was performed for this sample.

## December 4, 2026 — full Johto adventure

Johto now has 146 connected native Crystal locations, 30 main SQL milestones,
eight badges, the Elite Four, Lance and its own Hall of Fame. Professor Elm
chooses among Chikorita, Cyndaquil and Totodile inside the game window. Eight
optional studies cover Unown, Tyrogue, Raikou, Entei, Suicune, Lugia, Ho-Oh and
Red at Mt. Silver. The Lake of Rage story reward is a guaranteed shiny Gyarados.
Fixed beast sightings are authored research rewards, not a roaming simulation.

The chapter opens through the existing post-Cascade regional travel. Version-1
adventure metadata adds optional johtoStarterId; stable safari:johto-v1:* receipts
preserve Kanto/Hoenn IDs. PC receipts reconcile progress, deduplicate captures,
train the active party and record a separate immutable Champion party snapshot.
Elm's partner joins only if the party has room. Collection/store versions stay
unchanged. Manual and Assisted catches share the original read-only grader.

Catalog import retains the seventeen original IDs and curated land pools. New
land pools use Crystal's daytime slots; water uses local native Surf tables.
Map art, collisions, gates/warps and overview anchors come from pinned Crystal
source. Classic Surf now reaches Johto's islands; Johto remains Classic-only.
Ice, falls, waterfalls, Whirlpool and underground switch timing are adapted for
SQL exploration. The switch room uses the source's open-door blocks, and Radio
Tower music-header flags are parsed. Native Strength objects remain available.
Route 34 retains its original road trailhead rather than its new Surf island.

There are 27 local Johto themes (87 overall), with native song IDs and source,
selector and output provenance. Dataset revision 3 exposes the expanded regional
catalog through explicit update/reset; saved practice edits/drafts remain intact.
All encounter methods and authored rewards match the read-only SQL catalog.
The separate rotating Safari save, settings and shiny balance remain intact.
Safari visitor priorities now reflect the expanded regional catalog (668 ordinary
species still lack a regional entry); saved rosters retain their exact IDs.
Verification and local review: [Johto expansion](REVIEWS/2026-12-04-full-johto.md).


## December 4, 2026 — gameplay animation and music settings

Settings now has saved switches for skipping encounter introductions, skipping
catch animations and enabling background music. Text already renders in full;
skipping introductions removes the rustling/entry wait and opens Catch/Run.
A one-time Skip introduction button is inside the game window. These settings
apply to Adventure and the separate Safari park controller; Mystery also honors
the catch-animation preference. OS reduced motion continues to take precedence.

The master music switch immediately pauses playback, removes the media source,
and disables playlist controls across all areas. Re-enabling requires Play and
retains track, volume, repeat and area-following preferences. Sound effects keep
their existing separate in-game control. Strict boolean validation uses existing
defaults for malformed saves; failed storage still applies changes this session.
Skipping visuals never executes SQL or bypasses grading/PC capture persistence.


## December 4, 2026 — shiny rates, daily Safari layouts and silhouettes

Wild shiny odds are now 1/64, with an unlocked active Charm doubling them to
1/32. This changes future eligible wild rolls in both exploration modes; existing
encounters, owned shiny flags and fixed story rewards remain as saved. Item copy,
Bag displays and guide odds use the same balance values.

Optional `ParkExpedition.day` stores the UTC date. New saves receive today's date;
undated saves adopt it without replacing the roster. A later UTC day advances one
expedition when idle, including after an active encounter is finished/left. SQL
work in progress also defers daily renewal. Same-day reloads and backwards clock
changes do not redraw a roster. Explicit New expedition remains available.

Habitat selection still advances the finite visitor decks before arranging the
six areas, preserving full ordinary-species coverage. The selected areas are then
shuffled deterministically by seed/counter for a changing park layout. Existing
field images and their matching collision geometry stay paired.

The game window shows the current habitat's available species as silhouettes;
historically caught species show their normal sprite/name. A collapsible preview
shows all six habitats and unique species count. These previews use the same
encounter tables and active special-visitor windows as SQL sightings, excluding
unavailable event-only entries. Opening the full preview pauses field input.

Verification/local review: [daily Safari tweaks](REVIEWS/2026-12-04-safari-daily.md).

## December 4, 2026 — separate rotating Safari Zone

Safari Zone is a separate nav destination (`park`); Explore retains the regional
journey. It opens from a committed Oak starter receipt, without requiring Misty.
Both game controllers use the existing Safari engine but persist independently:
`pokesql:safari` for the regional/legacy expedition and `pokesql:park` for the new
park. Each retains its position, encounter, draft, items, catches and last catch.
Ownership, active party, provenance and the atomic PC/outbox authority stay shared.
Committed-capture recovery checks both controllers, even when one is hidden.
Play style is shared; hidden game controllers never execute SQL automatically.

The HGSS-inspired lodge uses a six-area park map and existing Emerald-derived
habitat artwork. Six of nine habitats open per expedition; visits use explicit
park-map transport rather than new continuous native borders. The lodge is
collapsible so the walking field stays visible; opening it pauses movement.
Sightings research comes first in the park sidebar; encounter chances collapse
below it. Ordinary visits have no entry fee, step limit or attempt limit. The
Eon Flute cannot leave the park; returning to Explore resumes the regional save.

`build_safari_catalog.py` derives 931 ordinary species from the bundled SQLite
database. Type/habitat metadata assigns a park environment; these are authored
PokéSQL habitats, not claims about original-game encounter locations. 706 species
have no regional encounter record and sort first within seeded habitat decks.
Every habitat keeps three saved residents and up to eight saved visitors. A
crypto-generated seed plus expedition counter advances finite decks, avoiding
calendar waits or reload rerolls. All 931 are covered in the tested rotation.
Legendary/Mythical species never enter ordinary decks; existing regional research
and timed special visitors remain. The lodge lists selected habitats' special
visits; an active encounter survives its event window ending.

`SafariSession.park` is additive version-1 metadata containing seed, counter and
exact resident/visitor IDs for the six areas. Pool lookup overlays that session
without mutating regional or legacy zone definitions. New expeditions and area
changes reject active encounters; park travel stays within its saved six areas.
Unreadable park data is backed up separately before starting a new expedition.
The collection schema/store versions and bundled database revision remain unchanged.

The dedicated research request materializes a temporary `safari_sightings` view
from the validated saved expedition in a fresh original database, then enables
query_only. Rows expose habitat, species, generation, rarity, base chance and pin
IDs, including active special visitors. The existing worker timeout/Stop applies.
Nothing is exported into the practice database. A separate `park-research` draft
persists as text; changing expedition clears old results without rerunning SQL.

Verification/local review: [Safari Zone](REVIEWS/2026-12-04-safari-park.md).

## December 4, 2026 — encounter research, map targets and assisted play

Region map now searches the Pokémon available across the 397 included regional
maps, highlights matching locations, and lists pools/methods, base chances,
Seen/Caught status, research rewards, field obstacles and connections. One saved
species/location target provides walking-exit guidance without changing the main
quest or bypassing travel/story gates. Targets can also be pinned from SQL results
with valid `location_id`/`pokemon_id` columns. Invalid additive target/style fields
are discarded without losing the expedition or its draft.

Bundled schema revision 2 adds `locations`, `encounters` and the beginner-friendly
`encounter_locations` view (958 records). The ETL and runtime read the same route,
water, Honey Tree and authored reward recipes; a parity test checks every row.
Original opening reward metadata and water defaults now live in shared JSON.
Coverage is the four implemented regional catalogs, including their native Safari
maps; the nine separate Safari habitats/seasonal visitors are outside this view.
Base chance is an ordinary pool fraction before weather/last-catch effects;
gift/research rows use NULL chance plus task_id. Unimplemented fishing/time systems
are not advertised. Older practice snapshots remain intact pending explicit reset.

The separate research editor runs read-only SQL against the original bundled
database in the existing worker, not the mutable practice connection. It uses
the existing timeout/Stop lifecycle, persists only draft text, and awards nothing.
Pins validate returned IDs against real locations rather than trusting SQL labels.

Optional `playStyle` selects Write SQL (default) or Assisted independently of
Adventure/Free Roam. Catch is an explicit action in the game window; Assisted
executes that assignment's canonical SQL using the normal grader, capture/outbox,
XP and committed-receipt recovery path. Captures retain SQL and optional assisted
provenance; PC details label them. The collection store/schema are unchanged.
Manual drafts survive style changes. Assisted wins earn ordinary game progress
without marking practice exercises complete. No background catch or reload replay.

Verification and local structural review: [research and assisted play](REVIEWS/2026-12-04-research-assisted.md).

## December 4, 2026 — full main Hoenn adventure

Hoenn now contains 209 selected native Emerald locations, 32 main SQL milestones,
eight badges, Emerald's Elite Four/Champion Wallace and a separate Hall of Fame.
Nine optional studies cover Rayquaza, Groudon, Kyogre, the three Regis,
Latias/Latios and Frontier research. Frontier grounds are included; its original
battle facilities are not simulated. Kanto's full adventure remains available.

After the Cascade Badge, Region map → Hoenn starts at Littleroot. Birch offers
Treecko, Torchic or Mudkip inside the game window. Main story metadata lives in
`hoenn-story.json` and includes Wally, Devon goods, Steven, Captain Stern,
Weather Institute/Devon Scope, both hideouts, Space Center, Seafloor Cavern,
Cave of Origin, Sky Pillar, Juan and the League. The main path is verified using
real Cut/Smash/Strength actions, Surf and a return flight from Sky Pillar to
visited Sootopolis. It awards 5,100 party XP before optional/ordinary catches.

The same version-1 adventure state gains optional `hoennStarterId` and prefixed
Hoenn task kinds in its completed list. Stable receipts use `safari:hoenn-v1:*`;
Kanto IDs stay unchanged. Both chapters use the existing PC transaction, outbox,
XP authority and committed-capture reconciliation. A new starter enrolls only
when the party has space. Each regional Champion receipt freezes its own
winning party. Neither later progression nor evolution rewrites either record.
Locked old regional bookmarks resume at the allowed start without deleting the
stored bookmark. Quest/badge/progress UI selects the chapter from the map.

Classic Surf now includes Hoenn water. Explicit marked passages adapt native
Dive, cable-car, ferry and tide scripts; Classic steps onto the marker, while
Smooth uses Interact. Underwater/interiors use Classic. Sky Pillar uses Emerald's
story-ready layouts and an explicit native cracked-tile drop into 3F's central
chamber. Its return leg uses Fly. Terra/Marine caves have fixed entrances on
Routes 114/129. Lilycove Harbor serves Southern Island; Slateport Harbor serves
the Frontier. Forced currents, bike timing, tide clocks, dynamic cave weather,
event-ticket systems and conventional battles are outside this SQL progression.

Generators now cover shared indoor Emerald artwork, off-map scripted warp
placeholders, native Dive connections and fixed transport. Outdoor exports keep
scripted Dive links separate from cardinal walking edges. Existing fourteen
map IDs and curated land pools remain intact; Surf uses local native pools.
The combined catalog has 104 layered outdoor maps,
211 usable field obstacles in 56 areas and 209 decorative NPC positions.
Hoenn has 37 local recordings, 70 total. Song IDs are matched to original GSF
selectors, with source/selector/output provenance in the manifest. Music lookup
is regional (both games use MUS_GYM), Route 118 follows its native x=24 split,
and Cave of Origin's MUS_NONE preserves a quiet area and prior playback intent.
Authored Sinnoh areas retain their existing soundtrack fallback.

Verification and local structural review are recorded in
[the Hoenn review](REVIEWS/2026-12-04-full-hoenn.md). The upstream shared toolkit
is unavailable; the repository adapters and documented fallback are used.

## December 4, 2026 — Kanto foundation before the Hoenn expansion

Supersedes the Cerulean endpoint in the historical sections below. Kanto now has
155 connected native FireRed locations, 26 main SQL milestones, all eight
badges, the Elite Four, Champion and Hall of Fame. Five optional tasks cover the
Route 2 clearing and postgame Articuno/Zapdos/Moltres/Mewtwo research. Oak,
Brock, Misty and their stable receipt IDs remain compatible. Other regions and
Surf/Strength/Smash still open after Misty under the existing PokéSQL rules.

The later story is authored once in `features/safari/kanto-story.json`: Bill →
S.S. Anne → Surge → Rock Tunnel → Erika → Hideout → Tower → Koga → Safari →
Silph → Sabrina → Mansion → Blaine → Giovanni → Victory Road → League. Task
metadata derives dialogue, SQL assignments, canonical rewards and access gates.
Only correctly graded SQL commits rewards, XP and the progress projection.
Worked examples load a draft only. Optional conversations stay closed until asked.

`build_kanto_catalog.py` retains the original fifteen recipes and selects main
Kanto routes, Gyms, dungeons and League rooms from pinned FireRed data. Native
warp/edge geometry is retained. Shared tileset artwork is resolved through the
native headers. Rocket conveyors become ordinary floor; Mansion switch passages
and scripted League thresholds import open. Milestones replace the original
scripts. This does not recreate forced currents, hole/ice puzzles, conventional
battles, every house/NPC/minigame, or Sevii. New ordinary encounter pools retain
native relative slot weights after filtering to Generation I; optional
Legendaries are SQL rewards, never ordinary rolls.

Classic Surf uses native water tiles/portals, Lapras art, local encounter pools,
step/Repel accounting and saved riding position. Classic/Smooth switches retain
Kanto water coordinates. Hoenn keeps its existing Smooth Surf handoff where its
Classic geometry has no water tiles. Smooth now covers 55 Kanto/Hoenn outdoor
maps; Interact enters included native doors in Classic. Unsupported interiors
cannot enable Smooth. Existing obstacle revisions survive when dimensions and
object geometry are identical. The generated catalog has 111 usable obstacles
in 35 areas and 141 decorative NPC positions. Kanto has 23 local music themes;
all regions total 42. No runtime network fallback was added.

The Champion receipt contains frozen winning-party profiles, levels after the
500 XP reward and shiny flags, in the same outbox/atomic capture transaction.
Hall of Fame reads that committed snapshot, including empty parties. Subsequent
training, evolution or party changes cannot rewrite it. Collection and Safari
save versions stay unchanged. Random encounter rolls still cap at 50; persisted
authored rewards validate through 100. Main progression totals 4,500 party XP
before optional tasks or ordinary catches. The route guide uses one reverse
reachability index per objective/obstacle state rather than a full search every
step; ledges and warps remain directed.

Production build passes with 141 source files checked and 1,832 offline assets
(cache `0dd0a95142d6deca`). Verification covers 166 passing engine tests, 84
distinct affected browser checks and five Python checks. Browser evidence includes
six-member Hall records on both iPad orientations, desktop Legendary catches,
later evolution preserving the winning snapshot, offline restore and pixel
comparisons of every outdoor map. Evidence lives in `kanto-complete-final/`,
`kanto-complete-followup/` and `kanto-complete-last-check/` under test-results.

Verification and local structural review are recorded in
[the full Kanto review](REVIEWS/2026-12-04-full-kanto.md). The shared upstream
agent-toolkit skills are not installed in this environment; the local adapters
and repository fallback rules were used.

## Kanto chapter flow refinement (historical)

The main journey now runs Oak → Viridian → forest survey → Brock → Mt. Moon
B2F evolution study → Misty in Cerulean. The two new rewards use appended
`moon`/`cerulean` activity kinds and stable `safari:kanto-v1:*` receipt IDs.
Mt. Moon teaches a self LEFT JOIN with a real NULL endpoint; Misty's team
survey combines JOIN, GROUP BY and COUNT, including Starmie's second type.
Clefairy and Starmie rewards use the existing isolated grading, capture outbox,
IndexedDB transaction, XP and committed-progress reconciliation. No storage
version or independent badge/ownership authority was added.

The forest survey still grants Cut. Brock opens Route 3/Mt. Moon and return
flights to visited Kanto places. Mt. Moon research opens Cerulean. The Cascade
Badge grants Surf, Rock Smash, Strength, Safari habitats and other regions.
These are PokéSQL progression rules. The current map chapter ends at Cerulean.
The optional Route 2 sighting neither replaces the main quest nor opens its
dialogue automatically when Cut first makes it available. Main progress is
six milestones; optional research is listed separately.

Directions inside the game name the next reachable exit, with the exact doorway
group highlighted in Classic. Tile-based routing respects current gates,
obstacles, ledges and disconnected cave/Route 4 passages. Both movement modes
share the direction text. Objectives change to local instructions on arrival;
returning from an encounter restores the quest to view. Research dialogue and
earned-reward summaries explain the next step and unlocked actions. Optional
SQL walkthroughs remain outside the game and only load editor text on request.
Ordinary catches stay on filters until the forest survey, then use type JOINs;
ability JOINs begin after the Cascade Badge.

Production build passes with 138 source files checked, 1,580 offline assets
and cache revision `84869ec146a43e67`. The broad engine/travel/Kanto/tutorial
run passed all 200 checks. After the dialogue/scroll review fixes, all 40
adventure, tutorial, recovery and encounter-layout browser checks passed.
The final location-specific objective and NULL/second-type grading recheck
passed all ten cases; its screenshots live in `kanto-flow-context/`.
Evidence is retained in `web/test-results/kanto-flow-verified/` and
`kanto-flow-final/`, including full chapter completion and offline reload on
desktop and both tablet orientations. The first focused run caught Starmie
missing from the existing allowed reward species list; that guard was fixed.

Local structural review covered one reward authority, stable IDs, frozen XP
recipients, saved drafts, route reachability, all travel/Surf/field gates,
optional dialogue becoming available while mounted, and quest return scrolling.
The upstream toolkit is unavailable in both documented install locations;
repository-local rules were applied. Tests use isolated Chrome and emulated
tablets. No physical iPad or packaged Electron rebuild is claimed.

## Adventure default and first-time tutorial

Fresh Explore sessions now start in Adventure mode in Pallet Town. The opening
sequence replaces the old controls popup: Oak's welcome, three real walking
steps, in-game starter selection, then a SELECT/FROM/WHERE guide beside the
game for the first SQL catch. The example button only fills the editor. SQL
grading and the existing committed capture/reward path still earn the starter.
The quest stays above the game. Keyboard, Classic swipe-and-hold and Smooth
movement advance the same saved tutorial progress. Reload restores the stage
and SQL draft without running it. Completed introductions do not replay.
Skipping hides the tips without granting catches or adventure milestones.
Free Roam is an explicit saved choice; valid expeditions resume their mode.
The application's initial SQL workspace navigation remains unchanged.

Production build passes with 137 source files checked and 1,580 offline assets
(`9c476ac36c2f2fc5`). Across focused runs, 157 engine and 25 relevant browser
cases passed, reusing valid evidence for unchanged behavior. The final tutorial
run passes all nine checks, including desktop keyboard, Smooth movement,
portrait/landscape tablet swipes and starter taps, skipping, incorrect SQL,
offline draft reload and exactly one earned starter. Screenshots/traces remain
under `web/test-results/tutorial/`, `tutorial-final/` and `tutorial-verified/`.
Earlier test investigations and the passing continuous swipe check are retained
in `tutorial-touch-*`; rapid separate synthetic gestures suppressed Chrome's
next tap, while the taught swipe-and-hold path passes. The initial Smooth test
attempted to walk north into a house and now uses the open eastward path.

Local structural review checked persisted stage validation, input/focus gates,
domain-owned movement progress, committed-reward reconciliation, and the
gameplay/SQL boundary. An abandoned starter encounter now points back to partner
selection in its objective. The upstream toolkit remains unavailable; local
project instructions were applied. Browser evidence uses isolated Chrome and
emulated tablets; no physical iPad or packaged Electron rebuild is claimed.

## Game window layout follow-up

The quest remains at the top during exploration and SQL catches. Its objective
card has no gameplay buttons. Oak's starter choices and the other research
conversations now appear over the map in a bounded game dialogue, with Escape,
Back to exploring, and an in-map Talk action for reopening. Both Classic and
Smooth pause movement through the shared interaction gate while it is open.
Dialogue buttons keep native keyboard/touch behavior and focus returns to the
world when dismissed. Game controls, travel menus, town services and caught
summaries share the game window; SQL assignments, hints, editor and results sit
outside it. Reward, catch, draft and storage contracts are unchanged.

The production build passes with 1,580 offline assets (`395830e266f0fca9`).
All 42 game-window browser checks passed; after moving the flee recovery action
inside the frame, all 16 adventure/recovery checks passed again. Reusing the 32
unaffected passes gives 48 distinct passing browser cases. Evidence is retained
in `web/test-results/game-window/` and `game-window-final/`, including desktop
and portrait/landscape tablet starter screenshots. Native keyboard selection,
Escape/reopening, paused walking in Classic/Smooth, separate SQL editing,
encounter layout at eight widths, sound, offline reload and failed-query
recovery were checked. Structural review preserved the shared input pause gate
and the mounted sound-cue lifecycle across exploration/encounter transitions.
No storage or grading changes, packaged Electron build or physical iPad test
are included in this layout follow-up.

## December 3, 2026 — Kanto adventure working tree

The opening adventure was initially opt-in from Explore → Visit Professor Oak;
the tutorial/default follow-up above supersedes that entry behavior. Choose
Bulbasaur, Charmander or Squirtle and solve its SQL task. Viridian research,
the forest survey, Brock's challenge and a Cut-gated Route 2 sighting form the
initial journey. Ordinary Adventure tasks have required result shapes and
unlimited retries; existing Free Roam grading and saves are preserved.

Version-1 activity details travel with capture outbox receipts and freeze party
recipients. Capture, slot allocation, XP and starter party enrollment use the
existing IndexedDB transaction/reward deduplication. Canonical committed task
receipts reconcile the session's optional adventure projection. Training keeps
capture history separate from current species/level, with optional PC evolution
using bundled unconditional level-up data. Collection domain/store versions stay
2/1; no new game-state database or ownership authority is introduced.

Regional/coastal Surf pools replace the shared pool for new regional water
encounters. Legacy active water catches still restore. Exploration controls are
more compact and the decorative encounter HP bar is removed. See the current
implementation section of [gameplay foundation](GAMEPLAY_FOUNDATION.md).

Verification: production build passes with 1,580 offline assets
(`6afc0e3009dfcb6b`). The final timestamp/history recheck passes all 161 engine
and adventure-browser checks. The preceding broad run passed 190 checks, and
all nine layout/evolution evidence checks passed. Together with 31 unchanged
passing field-interaction, flight, Kanto and party browser cases, this is 229
distinct passing checks with valid evidence reused. An earlier Charmander case
failed at page navigation with Chrome's machine-sleep network error; its final
rerun passes. Evidence lives under `web/test-results/adventure-browser/`,
`adventure-final/`, `adventure-layout/` and `adventure-history-final/`.

Structural review checked reward identity/atomicity, frozen XP recipients,
canonical progress recovery, saved draft isolation, historical capture metadata,
current-species UI consistency and travel gates in both movement modes. Fixed
the post-badge new-region entry path, preserved old shared-water encounters and
Free Roam's existing pending-catch behavior, and gave evolution discoveries
their own timestamps. The shared upstream toolkit was unavailable in both
documented install locations; local project rules were applied.

A 1,001-capture IndexedDB evolution/UI command completed successfully; its
single-sample round-trip measurement is retained in the history-final test's
`collection-command-latency.json`. This is not a transaction-only benchmark or
a performance guarantee. Chrome desktop and emulated tablets were checked;
no physical iPad, packaged Electron rebuild or installer update is claimed.

The dated entries below retain their original baseline and verification scope.

Updated December 2, 2026 on `dev`, baseline `d7ae5d1`, with overworld interaction
controls, Eon Flute/Surf and Cut/Strength/Rock Smash currently uncommitted. Daily
progress and the engineering cleanup are now committed in the baseline.
Historical verification and artifact dates below
remain scoped to their recorded builds; refresh this context after changes.

## Recent commits and their actual state

| Commit | Result |
| --- | --- |
| `d7ae5d1` | Commits daily progress, modular loading improvements and loading-failure recovery. |
| `63ee221` | Party drag previews are portaled outside animated panels so pointer alignment remains correct. |
| `420e007` | Merges the newer town/keyboard/native-art commits from `origin/dev` while preserving the local party layout and drag work. |
| `b1d7920` | Pointer drag reorders the active party using source/target instance IDs, with transient preview, destination highlight and cancellation. The existing transaction validates the final placement; no ownership or box movement occurs. |
| `c86691a` | Active party uses a fixed two-column, three-row layout for six members, including desktop and tablet sizes. |
| `507071e` | Native UI artwork, improved keyboard controls and redesigned authored Sinnoh towns/routes. This content is committed, not just a pending working-tree update. |
| `2ee0da0` | Soft interaction treatment: activation pulses, stable shared Run/Stop controls, native details expansion, blurred icon crossfades, staged page content, Bag heading focus and personalization focus restoration. Reduced motion is respected. These changes are committed now. |
| `d240322` | Active party, domain collection schema version 2, additive migration with backup, party commands, cached collection lookups, filters/search and bounded result rendering. |
| `23b17ca` | Opt-in continuous Canvas overworld movement, Surf, connected outdoor maps and visible Pokémon that enter the existing SQL catch flow. |
| `bd1ddf3` | Revised world rendering/export pipeline; read the current manifests rather than assuming every region has the same native data pipeline. |
| `24616c3` | Historical Unova WIP. Its map implementation has subsequently been retired; do not infer current support from this commit title. |
| `9f4f06b` | Authored Sinnoh region, supported Classic terrain mechanics, encounters and regional art/credits. |
| `d588a36` | Native FireRed Bag artwork and unlimited reusable Repel supplies; durations still apply. |
| `c452e38` | Earlier map/catch integration and initial Bag/Charm foundation. |

## Current gameplay surface

- Classic exploration: Kanto 15, Hoenn 14, Johto 17 and Sinnoh 16 locations,
  plus nine Safari habitats. Region-map outdoor travel now uses Eon Flute flight;
  gate/cave destinations retain direct travel.
- Smooth exploration: optional, 23 exported outdoor Kanto/Hoenn maps. Classic
  remains the default and fallback. Johto, Sinnoh, caves/gates and Safari
  habitats are outside this Smooth slice. Interiors remain unimplemented.
- Unova geography/art is retired. Its 156 species, sprites and owned Pokémon
  remain. `retired-unova.ts` archives affected expeditions and returns retired
  visits/bookmarks to supported locations; it does not delete the collection.
- Sinnoh walking layouts are authored with native Gen III terrain/building crops,
  not extracted DS field maps. Its town map uses original Platinum art and native
  location anchors from the committed native-asset update.
- Smooth movement/Surf uses `features/safari/world/` pure physics/terrain/wild
  modules with a Canvas runtime. Surf is immediately available; it is not
  gated by the active party. Walking alone does not start Smooth encounters:
  choose a nearby visible Pokémon, then solve the existing SQL catch task.
- Correct SQL guarantees Smooth capture, with unlimited retries. Existing
  encounter phases, receipts, journal and PC ownership remain authoritative.
- Repel/Super Repel/Max Repel supplies are unlimited, lasting 100/200/250
  successful walking steps; active Repels cannot stack. Shiny Charm unlocks
  after ten Safari catches and changes supported shiny odds from 1/128 to 1/64.
- Bundled species sprites: 1,025 normal and 295 shiny variants. Alternate-form
  SQL metadata does not imply complete alternate-form/directional sprite art.

## Field obstacles — December 2 working tree

Cut, Rock Smash and Strength use the existing E / Space, map click/tap and
Interact action with a confirmation. No party/move/item requirement. The catalog
exports 22 native object events in 11 Kanto/Hoenn/Johto locations. Cut works in
supported Classic/Smooth maps. Rock Smash in Rusturf Tunnel and Strength in
Slowpoke Well B1F currently use Classic. Ordinary terrain and static Gen II Cut
tiles remain unchanged; there are no imported hole/switch puzzle scripts.

Strength pushes one tile per confirmed interaction; it is not a walk-to-push
activation mode. Collision prevents pushes into invalid terrain, occupied or
reserved tiles. Reset boulders restores that area's boulders and relocates the
trainer to the trailhead if necessary to avoid overlap. Cut/smash/move state saves
in optional version-1 `fieldObstacles` inside the existing expedition. It stays
separate from SQL/PC ownership and survives travel/offline reload. Actions do not
consume steps/Repels or award catches. Invalid/stale edits reset independently
with the original data retained in `fieldObstaclesBackup`; older players inside
new obstacles relocate without losing their catch/draft.

Rendering and physics share immutable collision masks. Source maps, world atlases
and cache entries are untouched. `build_field_obstacles.py` reproduces the native
sprites/catalog; checks include layout, recipe, trainer reservation and generator
hashes. UTF-8 decoding and LF-normalized text hashes cover Windows checkouts.

Final production build passes with 1,580 offline assets (`ae3e5d7ba93c7be6`).
The 115-check broad run passed 113; the two old obstacle-free assumptions were
updated to execute real Rock Smash on the Hoenn journey and use the live Johto
collision mask for reachable patches. Final targeted run: all 29 passed. Reused
86 unchanged passing cases: 115 distinct passing checks. Evidence is retained in
`web/test-results/obstacles-regressions/` and `web/test-results/obstacles-final/`.
No packaged Electron/physical iPad or installer update is claimed. See
[field obstacle review](REVIEWS/2026-12-02-field-obstacles.md).

## Eon Flute and Surf — earlier December 2 working tree

Bag → Key Items → Eon Flute → Use opens the existing region map. Choose Latios
or Latias and Fly to an implemented outdoor destination, including unvisited
areas. Region-map shortcuts and outdoor Continue bookmarks share the flight
controller. The reusable flute is always available; it does not alter Bag effects,
ownership or party slots. Gate/cave destinations keep direct Travel buttons;
adjacent walking exits are unchanged. Unsupported Smooth destinations use Classic.

Flight preloads/validates assets before departure. Call, pickup, takeoff/fade,
arrival, dismount and fly-away phases remain transient; the canonical arrival
action commits once at the fade. Cancel before pickup, Skip animation afterward,
and short reduced-motion fades are supported. Reload before the commit retains
the origin; reload afterward retains the settled destination. Fly consumes no
steps or Repel duration. The optional original flute cue respects Sound effects.

Smooth movement now prompts when walking toward valid water. Cancel clears held
input; a fresh input is required to prompt again. Automatic Surf skips confirmation.
Walking ashore dismounts automatically. Boarding/dismount uses a 0.48-second hop
(0.1 with reduced motion), an animated Lapras atlas, wakes and a fading departure.
Surf still requires the exported Smooth terrain; Classic offers switching where
supported. No owned Pokémon or learned move is required.

`scripts/build_travel_assets.py` vendors native Emerald intro flight frames and
derives the compact Lapras atlas from native front/back/icon poses. It is an
adaptation, not an original directional overworld sheet. All trainer avatars
reuse existing art. `travel-assets.json` records source/output/generator hashes;
credits and audio ship offline. The item icon uses the existing sprite vendor.

Production build passes with 1,576 offline assets (`3ecbe20d50fd5c0f`). The broad
109-check run passed 106 checks; three native-map checks had stale pre-Platinum
Sinnoh expectations, now corrected. After structural review, the final 46-check
run passes, including all native region maps and a new Surf departure/seam case.
Together with 64 unchanged passing checks, this is 110 distinct checks. Two
successive asset builds produce identical manifests/hashes. Retained evidence:
`web/test-results/eon-flute-regressions/` and `web/test-results/eon-flute-final/`.
These are production Chrome and emulated tablet checks, not physical iPad or
packaged Electron verification. The existing Windows installer is unchanged.
See [flight/Surf review](REVIEWS/2026-12-02-eon-flute.md).

## Overworld interaction foundation — earlier December 2 increment

Classic and Smooth share E / Space, left-click or tap on the map, and a visible
Interact button. Signs and route trainers use the facing tile; Smooth retains
nearby Pokémon interaction. Native sign coordinates are read from the existing
23 Kanto/Hoenn world exports. Signs display area descriptions or authored tips,
and trainers provide guidance without trainer battles. Classic also handles
the trailhead flag, nearby Ranger and facing Honey Trees. Native sign targets
for other regions remain unavailable.

Smooth interaction at a valid shoreline opens a Surf/Cancel confirmation;
interaction toward land dismounts. Party ownership/moves are never required.
F, Surf / Land and optional Automatic Surf retain their existing behavior.
Classic offers switching to Smooth at supported shores. This earlier increment
did not include flight; the subsequent Eon Flute/Surf work is described above.

Dialogues clear held input, pause world actions and close before restoring map
focus. Queued native close events from an earlier opening are ignored after
reopening, including React StrictMode effect replay. Native button/input keyboard
behavior and Classic swipe cancellation remain intact.

Production build and a 48-check engine/browser regression run passed. After the
final dialogue lifecycle/gating review, all 12 focused interaction checks passed
again (49 distinct checks with unchanged regression evidence reused). Screenshots
are retained in `web/test-results/field-interactions-final/` and
`web/test-results/field-interactions-dialogue-final/`. This is Chrome desktop and
emulated tablet evidence, not physical iPad or packaged Electron verification.
See [review and verification](REVIEWS/2026-12-02-field-interactions.md).

## Ownership and persistence decisions to preserve

- `pokesql-collection-v1` remains IndexedDB database version **1**. The collection
  domain metadata has **schemaVersion 2**; these are different version systems.
- Ordered `partyIds` contains at most six owned instance IDs; the first is the
  leader. This is separate from `featuredIds`, the six-member Trainer ID showcase.
  Party members retain canonical box placements. Ownership is instance-based.
- Drag a party portrait/name onto another member to move into that position;
  intervening members shift. Arrow controls remain available. Preview gestures
  never save; `party-place` resolves source/target IDs inside the canonical
  collection transaction. Escape, outside drops, blur, pointer cancellation,
  panel closure and changed/busy party state cancel safely.
- New collections start with 64 thirty-slot boxes; more are available and added
  automatically as necessary. Capture reward IDs and unique slot placements
  deduplicate/commit within one write transaction; the capture outbox bridges
  journal/game saves. Never replay SQL to retry a PC save.
- Domain migration and requested command share a transaction. Old metadata and
  unknown capture fields survive; unsupported future schema versions are
  rejected without overwriting data. Preserve migration/legacy backups.
- Commands read canonical current state inside their transaction, so stale tabs
  cannot exceed party limits. BroadcastChannel refreshes other tabs.
- PC UI indexes by instance, box/slot and species. It renders 30 active slots or
  an initial 60 search results, growing by 60. This is bounded rendering, not
  full collection virtualization or indexed/paged persistence.
- Every collection command still reads and validates the full collection. A real
  IndexedDB transaction-latency benchmark is the next scaling gate, not a claim
  that the persistence layer is already incremental.
- Safari continuous snapshots use an additive `exploration` field with a
  generation token to reject stale saves. SQL practice/reset remains separate
  from ownership, party, profile highlights and exploration progress.
- App/game state stays local; production assets are bundled/generated offline.
  Keep the SQL worker and Electron sandbox contracts in AGENTS.md intact.

## Party drag integration evidence

The merged build passes TypeScript, architecture, asset checks and offline cache
generation (1,569 files, including 19 native UI assets). All 33 selected party,
PC and Sinnoh engine/browser checks pass in `web/test-results/party-drag-final/`.
They cover mouse/touch drag in both tablet orientations, leader/order changes,
no writes during preview, cancellation, offline restore, ownership/box/showcase
preservation and the existing keyboard/touch controls. Three additional native-art
offline checks passed in `web/test-results/party-drag-integrated/`; their unchanged
asset coverage was reused after the preview-only fix.

The preview renders through a body portal because the newer panel-entry
animations otherwise change the containing block for fixed-position children.
Its viewport position is checked against the drop destination and the final
preview was visually inspected. Existing overworld review findings below remain
outside this party-only implementation; no XP/evolution or Windows release is
claimed by this change.

## Not implemented by the foundation commits

Party metadata is not a battle/XP/evolution system. XP, earned levels, move
learning, evolution transactions, followers, activity rewards, Gyms, trading and
breeding remain design proposals. Recorded encounter level is capture history,
not an earned progression level. `GAMEPLAY_FOUNDATION.md` describes staged future
work as well as the shipped foundation; distinguish them before implementing.

## Historical review and follow-up status

The [2026-11-28 review](REVIEWS/2026-11-28-dev.md) reproduced the following
issues. Their fixes are now present in the restored regional-exploration working
tree; the original observations below describe the earlier baseline:

1. Smooth world hotkeys intercept Space on focused buttons.
2. A world encounter can start while Region map is open.
3. Crossing a six-tile spawn-cell boundary replaces all nearby entities in view.

With input gating and in-session entity continuity restored, measure real
collection write latency before adding atomic progression/item/evolution work.
Keep the existing pure physics/renderer/transaction boundaries and ship small
SQL-learning increments rather than treating all roadmap systems as implemented.

Original review evidence: production build and 39 focused engine/browser tests
passed. Three separate production-browser probes reproduced the issues above;
they are observations of defects, not passing acceptance tests for those behaviors.
No Windows installer/release or physical iPad verification was performed in this
review. Runtime code was left unchanged; the review and memory are documentation.

## Deeper references

- [Architecture](ARCHITECTURE.md)
- [Overworld scope and contracts](OVERWORLD_EXPLORATION.md)
- [Gameplay foundation and roadmap](GAMEPLAY_FOUNDATION.md)
- [World-map provenance](WORLD_MAPS.md)
- [Historical design rationale](../NOTES.md)

## Native-asset changes committed in `507071e`

These changes import original FireRed/Platinum menu,
window, PC wallpaper, Trainer Card, badge and town-map artwork. It restores native
battle palettes and replaces Sinnoh's ordinary hand-drawn buildings/painted terrain
with native Gen III crops. See [asset inventory](NATIVE_ASSETS.md) for source pins,
rebuild commands and the remaining authored DS-specific props. This work is not a
new gameplay/progression implementation or a published Windows update.

Production build, offline desktop/tablet artwork, profile focus, reduced-motion
staging and PC party/drag behavior were checked. Both asset generation paths
reproduce the same files. Refreshed screenshots live in docs/screenshots. See
[implementation review](REVIEWS/2026-11-28-native-assets.md) for evidence and limits.


## Walking-map changes committed in `507071e`

The subsequent walking-layout pass redesigns six Sinnoh towns with native-size
buildings and connected narrow paths. Routes 201–204 and Eterna Forest are larger,
with bends, separate grass clearings and optional branches. All remain authored
Classic maps, not extracted DS geography. Revisions advance so existing saves
return to a safe trailhead without losing progress. Kanto/Hoenn/Johto geometry,
encounter pools, music, SQL and collection ownership are unchanged. See the
walking-layout section of WORLD_MAPS.md and refreshed Sinnoh gallery photos.


## Other-region exploration follow-up in the dev working tree

Originally developed on 507071e; restored onto 63ee221 on November 30.
The preceding artwork and Sinnoh pass is committed.
Native Kanto/Hoenn/Johto geography is retained. Classic maps have numbered exit
markers, named destination directories, and nearby crossing labels. Smooth
Kanto/Hoenn fixes focused-control shortcuts, a shared menu/action pause gate,
and nearby Pokémon identity across spawn cells. Map/mode changes still replace
local populations. The three issues in REVIEWS/2026-11-28-dev.md have scoped fixes
and regression coverage in this working tree. Johto remains Classic.


## Local installer rebuilt — November 28, 2026

The root PokeSQL.exe and matching 0.2.7 payload were refreshed from dev plus the
regional exploration working tree. Build/release checks, 8 updater unit tests
and 11 packaged desktop checks pass; root copies match release hashes. Installer
and payload must stay together for manual local installation. This rebuild keeps
version 0.2.7 and was not published as an automatic update. See RELEASING.md.


## Stash restoration — November 30, 2026

Restored all 17 paths from GitHub Desktop stash 90e6885 onto 63ee221. Only this
memory document required reconciliation; the newer party/drag notes and all
regional and installer notes were preserved. Runtime files applied without a
conflict. The stash was retained at restoration, then dropped on December 1
after confirming that its work was committed in a2a4fa6. No publication was
performed. The November 28 installer still predates the newer party commits;
restoring source does not update that binary.


The combined restored/pulled source passes the production build and all 58
selected engine/browser checks, including newer party dragging alongside the
restored exploration, catches and offline travel. See
[restoration review](REVIEWS/2026-11-30-stash-restoration.md) and retained evidence
under web/test-results/stash-restore-2026-11-30. No installer was rebuilt.


## Daily progress — December 1 working tree

Daily challenge progress shows current streak, best streak and unique daily wins,
with earned milestones at 3, 7, 14 and 30 consecutive UTC puzzle dates. An unfinished
today preserves yesterday's streak; missing an entire day resets only current.
Best/total/milestones remain. A late saved-round win credits the original puzzle
date. Random/Safari/practice queries give no daily credit.

There is no new progress save or migration: app/capture-rewards.ts extracts dated
committed daily reward IDs and known legacy completion IDs; mystery/progress.ts
derives stats. Duplicate dates (including versions/tabs) count once. Existing
recorded daily wins backfill automatically; aggregated old journal entries without
exact puzzle dates cannot be reconstructed. Pending captures count after the
existing PC retry/commit path succeeds. SQL reset does not modify ownership.

Production build and focused engine/browser checks cover UTC boundaries, leap/year
rollovers, old-round credit, random exclusion, cross-tab/reload/offline behavior,
missed days and all milestone levels. Existing PC persistence checks pass. See
[review](REVIEWS/2026-12-01-daily-progress.md) and the new gallery detail captures.
No installer rebuild or publication was performed for this feature.


## Engineering cleanup — December 1 working tree

use-trainer-preferences.ts now owns preference validation/state/save errors/theme
effects; use-workspace.ts retains cross-feature orchestration. Safari navigation
mechanics and hotspot search moved to map-navigation.ts, while zones.ts retains
catalog/encounter ownership and compatible public exports. One cached last-position
search per zone/layout avoids duplicate walking/render searches; empty-grass maps
skip it. Ledge/ice directionality, replaced layouts and mutable result coordinates
have explicit coverage.

Pokédex descriptions now load through shared/pokemon/pokedex-entry.ts on first
catch-entry use. Main JS is 1,080,516 bytes versus 1,295,913 before deferral (16.6%
smaller). The 217,484-byte description chunk remains in the offline cache. This
changes initial JS parsing/evaluation, not total offline asset size. The entry
shows saved capture details during loading or failure; reload can recover the
text without re-executing SQL or awarding another capture.

Retained benchmark evidence shows identical selections and roughly 2.6–3.1× faster
hotspot calls across sampled routes/caves/ice; this is a local paired-call
microbenchmark, not a physical-device FPS claim. Full engine and focused browser
checks plus two production-frontend Electron catch/restart checks pass. See
[cleanup review](REVIEWS/2026-12-01-cleanup.md). The pre-existing uncommitted daily
progress feature remains intact. No installer rebuild or publication was done.
