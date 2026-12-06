# PokéSQL 🔴⚪

Practice real SQL with 1,025 Pokémon from Generations I–IX. Explore types,
stats, evolutions, Mega and regional forms, abilities, and the type-effectiveness chart in a web app
or a Windows desktop application. No account, cloud database, or backend.

**Explore** starts in Adventure mode with Professor Oak’s introduction, walking
practice, a choice of Bulbasaur, Charmander or Squirtle, and a guided SQL catch.
Tutorial progress saves between visits, and the tips can be skipped. Follow Kanto
from Pallet Town through all eight badges, the Elite Four, Champion and Hall of Fame.
Research earns field abilities and XP for your active party; supported level evolutions are
available in PC Boxes. Choose Free Roam for unrestricted exploration.

New journeys include a **Kanto story sample**: Oak → Route 1 rival → Viridian
researcher → forest ranger → Brock inside Pewter Gym. Walk the connected routes
and follow the quest directions. Rival and Brock use your owned Kanto party in
turn-based SQL battles: choose attacks, switch Pokémon or use a Potion. Inspect
`battle_moves`, then return one legal `action` from `battle_actions`. Assisted
commands run the same SQL. Victory trains your party and Brock awards the Boulder
Badge; opponents stay with their Trainers. Existing saves can choose **Play Kanto
story sample** in Explore without losing captures or completed milestones.

This is a battle sample, with simplified damage and damaging level-up moves.
Later Gyms, story events and other regions still use SQL research milestones.
Battles resume after reload; errors, inspection queries and Stop spend no turn.

Use **Region map → Find Pokémon** to browse catch locations, encounter methods,
base chances, discoveries and story restrictions. Pin a destination for walking
directions. **Find a Pokémon** beside the game runs read-only SQL against
`encounter_locations`; results containing `location_id` and `pokemon_id` can be
pinned. Research reveals locations without awarding captures.

**Play style → Assisted** lets Catch run the encounter's SQL for you. Show SQL
explains the command; PC records label assisted catches. Switch back to Write SQL
at any time. Both settings share Adventure/Free Roam, party, badges and ownership;
assisted actions do not complete practice exercises.

**Safari Zone** has its own navigation entry and saved expedition. Choose your
first partner with Oak to enter. Six habitats open per expedition, drawn from
nine existing environments, with familiar residents and rotating visitors from
all nine generations. The ordinary visitor catalog covers 931 species, including
668 without a regional encounter location. Habitat decks advance when you choose
Start new expedition or a new UTC day. The six-area layout also shuffles;
reloading on the same day keeps the lineup. Active encounters wait until you
finish or leave before the daily refresh. Legendary/Mythical Pokémon retain their existing special visits and story
research rules.

The Safari lodge's park map connects the habitat visits. Research the actual
saved lineup with `safari_sightings` beside the game and pin a result to its
habitat. SQL and Assisted catches share your PC collection. Regional positions,
active encounters and unfinished queries remain parked independently. Safari
has unlimited exploration and retries. Today’s sightings show silhouettes for
unknown Pokémon, with caught species revealed; expand the preview for all six habitats. Rebuild its visitor metadata with
`py scripts/build_safari_catalog.py` after rebuilding the Pokédex database.

Your current quest stays above the game. Directions identify the next reachable
exit, and research walkthroughs help with the SQL beside it. The Route 2 Cut
clearing and four postgame Legendary research tasks are optional. Brock unlocks return flights in Kanto; Misty unlocks Surf
and journeys to the other regions.

Browse the [18-view screenshot gallery](docs/screenshots/README.md) for all eight
Poké Ball themes, SQL practice, Adventure battles, the rotating Safari Zone,
regional maps, catches, PC Boxes, Trainer ID and tablet layouts.

Designed primarily for desktop/laptop browsers and iPads in portrait or landscape.
Touch screens get larger editor text and controls. A narrow-screen fallback is
available, but phones are not the main SQL-writing experience.

![PokéSQL workspace](docs/screenshots/sql-workspace.png)

## Start the web app

Use Node.js 22.12 or newer (Node 24 recommended).

```powershell
cd web
npm install
npm run dev
```

Open http://localhost:5173. If PowerShell blocks `npm.ps1`, use `npm.cmd`
in place of `npm` in these commands.

## Windows application

Download the small `PokeSQL-<version>-setup.exe` from
[GitHub Releases](https://github.com/jaguan2/poke-sql/releases). It installs the
full application for your Windows user and creates a shortcut. First setup needs
internet access, or the matching `.nsis.7z` payload beside the installer. Once
installed, open the application from its shortcut; it works offline.

Installed builds check for stable releases in the background. A verified update
installs when you close PokéSQL normally, without restarting it or interrupting a
query. Failed/offline update checks leave the current version usable. SQL drafts,
saved queries, database edits, Pokédex and Safari progress remain in the existing
Windows user profile. Existing portable users can run the installer once to opt
into updates; portable builds continue to use manual replacement.

For development and local builds:

```powershell
cd web
npm install
npm run desktop          # build and open the desktop app
npm run desktop:build    # build web installer + payload + offline portable EXE
```

The Windows x64 build produces:

- `web/release/nsis-web/PokeSQL-0.2.7-setup.exe` — small web installer.
- `web/release/nsis-web/poke-sql-web-0.2.7-x64.nsis.7z` — full application payload.
- `web/release/nsis-web/latest.yml` — version and checksums for the updater.
- `web/release/PokeSQL-0.2.7-portable.exe` — full application for offline first launch.

The full application uses Electron and includes the database, SQLite engine,
music and all sprites. The portable build works offline from its first launch. Building requires
internet access to download npm dependencies and Windows packaging tools;
the finished app does not. Builds are unsigned; no signing certificate is
configured. The portable EXE still saves its workspace in the Windows user
profile, so moving the EXE does not move your saved work.

Generated EXEs and installer payloads are ignored by Git. The repository-root
`PokeSQL.exe`, when copied there for convenience, is the small installer; keep
its matching payload beside it for local setup before that release is published.
Builds are distributed as release downloads instead of committed binaries.
See [releasing and testing updates](docs/RELEASING.md).

## Practice tools

- **Explore Kanto:** walk through 155 connected FireRed locations, including
  all main towns and Routes 1–25, Gym interiors, S.S. Anne, Rock Tunnel,
  Pokémon Tower, Rocket Hideout, Silph Co., the Safari Zone, Pokémon Mansion,
  Seafoam Islands, the Power Plant, Victory Road, the League and Cerulean Cave.
  Adventure has 26 main SQL milestones, eight badges and five optional tasks.
  Earn the Champion record and enter the Hall of Fame to view your saved winning
  party. Articuno, Zapdos, Moltres and Mewtwo have optional postgame research.
  Native doors, ladders and one-way ledges connect the maps. Classic supports
  Surf with Lapras; Smooth supports outdoor maps and Interact enters native
  interiors in Classic. Hold WASD/arrows to walk, or use touch controls.
  Visiting maps never grants a catch: only correct SQL commits ownership, XP
  and quest progress. Positions, unfinished queries and rewards save locally
  and work offline. Free Roam removes story gates. The nine original Safari
  habitats and their scheduled visitors remain available.
- **Explore Hoenn:** after the Cascade Badge, choose **Region map → Hoenn →
  Start Hoenn journey**. Meet Birch in Littleroot and choose Treecko, Torchic
  or Mudkip through an in-game SQL catch. Follow 32 main milestones through
  all eight badges, the Aqua/Magma story, Champion Wallace and a separate
  Hoenn Hall of Fame. The catalog has 209 connected Emerald locations,
  including Routes 101–134, ocean/underwater areas, Gyms and major dungeons.
  Classic supports Surf; marked passages adapt Dive, the cable car, tides
  and ferries. Use real Rock Smash and Strength actions in the caves.
  Eight optional Legendary studies and a Frontier research task open after
  Champion. Both regions retain their starter choices, badges and winning-party
  records while sharing the same trainer, PC collection and party training.
- **Explore Johto:** 146 connected native Crystal locations cover New Bark Town,
  all eight Gyms, the Rocket hideout/Radio Tower, Ice Path, Dragon’s Den,
  Tohjo Falls, the League and Hall of Fame. Meet Elm and choose Chikorita,
  Cyndaquil or Totodile inside the game window. Thirty main SQL milestones
  advance the chapter; eight optional studies cover Unown, Tyrogue, the three
  Legendary beasts, Lugia, Ho-Oh and Red at Mt. Silver. The Lake of Rage study
  awards the red Gyarados. Starters, badges and Champion party records are
  separate from Kanto and Hoenn; ownership and training remain shared.
  Region map travel respects the quest gates. Classic Surf connects the sea
  routes and islands. Existing curated grass pools stay intact; new pools use
  Crystal’s daytime slots and local Surf tables. Native ice, waterfall,
  Whirlpool and switch scripts are adapted for SQL exploration rather than
  reproduced as timing puzzles or separate HM systems. Johto uses Classic
  movement; conventional NPC battles and the Crystal Kanto sequel are not built.
- **Explore Sinnoh:** start in Twinleaf Town and walk through 16 connected
  locations, including Lake Verity, Valley Windworks, Eterna Forest, Mount
  Coronet and Lake Acuity. Choose **Region map → Sinnoh** to drop into an area
  or resume your saved position. Habitat-based encounter tables include Starly,
  Shinx, Drifloon and the three Sinnoh starters. Catches use the same SQL tasks,
  Pokédex and PC Boxes as the other regions.
  Slick ice at Lake Acuity and in Frostveil Tundra carries the trainer forward
  until they reach firm ground or an obstacle.
  On Route 204, at Valley Windworks and in Eterna Forest, walk beside a
  golden Honey Tree and check it for an immediate encounter. The trees share
  their own catch pool, with a rare chance to find Munchlax.
- **Unova Pokémon:** all 156 Generation V species remain in SQL, the National
  Pokédex and mystery encounters, with their local sprites and existing PC
  catches. Unova exploration and its map assets are currently removed.
  Expeditions saved there return to Pallet Town, retaining catches, step counts,
  Bag effects and SQL drafts. The original expedition, including any unfinished
  encounter, is archived in the Safari save's `retiredUnova` field. Existing
  Unova visits/bookmarks are removed from live travel navigation.
- **Sound effects:** enable short encounter and catch cues while exploring any
  supported region or habitat. Rebuild the original notification tones with
  `py scripts/build_safari_sounds.py`.
- **Bag and game menus:** the framed navigation groups Explore, Pokédex, PC Boxes,
  Bag, Trainer ID and Options. The Bag has Items and Key Items pockets, local
  PokéAPI item icons and a description window. The Bag window and menu icon use
  the original FireRed backpack frame, bundled locally. Repel, Super Repel and
  Max Repel supplies are **unlimited for now**. Each use suppresses new wild
  encounters, including shaking grass and caves, for 100/200/250 successful
  walking steps. Walls, menus, SQL and direct map travel do not spend steps;
  walking through an exit does. An active Repel cannot stack; use another when
  it wears off. At ten Safari catches, unlock a reusable Shiny Charm and activate
  it to double future shiny chances from 1/64 to 1/32. These are PokéSQL learning
  rewards and odds, adapted from the games. Items cannot be used mid-encounter.
  Effects save with the expedition; SQL database reset does not touch them.
  Old saves, including depleted supplies, keep their encounter, draft and effects.
- **Safari Zone:** explore nine habitats: Verdant Forest, Willow Wetlands,
  Amber Ridge, Sunlit Meadow, Azure Coast, Mirage Dunes, Moonstone Caverns,
  Frostveil Tundra, and Ember Foothills. Use **Choose from 9 habitats** to travel.
  Hold arrow keys/WASD while exploring, or swipe and hold the map on a
  touchscreen. Walking continues across exits; neighboring map art preloads
  locally. A brief controls popup appears when you first explore.
  **Trainer-card icon → Your trainer model** offers eight models: Red, Leaf, Brendan and
  May in Emerald and Ruby/Sapphire outfits, Wally, and Steven. Each has matching
  portraits, walking and battle sprites. Your choice saves on this device and also appears
  in daily/random mystery encounters. Keyboard walking works after clicking
  around the Safari; typing, Profiles, Settings and the habitat picker pause it.
  All areas stay open, with a featured area rotating
  daily at 00:00 UTC. Each has its own layout and habitat-appropriate species.
  Routes now scroll with the trainer through winding trails, tree clusters,
  ledges, bridges, ponds, flower borders and beach landmarks. Open **Route map**
  for an overview showing you, the trailhead and the next shaking patch.
  Location and weather follow the [Wild Area's design](https://swordshield.pokemon.com/en-us/gameplay/wild-area/):
  daily local conditions favor certain encounters. Marked species have twice
  their usual encounter weight; no species is weather-locked.
  The **Encounter table** shows the actual next-roll chances, including weather
  and the last caught species being skipped until you catch something different. Walking encounters draw
  from that same weighted table.
  **Special events** lists active and upcoming Legendary and Mythical visitors,
  their habitats, UTC start/end times, and exact encounter odds. A rotating
  Legendary visits Friday–Sunday with a **1%** chance per encounter in its
  habitat. A rotating Mythical visits on days **1–7 of each month** with a
  **0.25%** chance. These visitors enter the encounter table during their event
  window. Weather and shaking patches preserve their advertised odds. An
  encounter already in progress can still be caught after the event ends,
  including after an offline reload. Daily mystery date assignments continue
  using their published schedule.
  Walk through tall grass, sand, snow, or cave patches for a chance encounter, or investigate the sparkling,
  shaking patch for a guaranteed encounter; it moves to fresh grass after each
  successful catch. Grass kicks up around your trainer before a split-screen
  wipe and opposing trainer/Pokémon slide-ins reveal a short SQL catch assignment.
  Encounter and catch screens preserve the Game Boy Advance's **240×160 (3:2)**
  proportions. Encounters fill Safari's available width, with the SQL notebook
  or caught Pokémon's entry beside the battle on wide screens; narrower screens
  stack both panels at full width. The layout also responds to the navigation
  rail being expanded or collapsed. The frame follows
  [Nintendo's GBA display specifications](https://www.nintendo.com/en-gb/Support/Legacy-system/Technical-data-619479.html).
  The field guide marks registered species and tracks each habitat's collection.
  A small Poké Ball beside a Pokémon's name means it's already in your Pokédex.
  Saved encounters resume without replaying their entrance. Assignments progress
  through filtering, selecting stats, joining types, and surveying abilities,
  then cycle. Correct results register a catch in your Pokédex and achievements.
  Your trainer winds up and pitches your selected theme's ball toward the Pokémon,
  using the game's throwing poses. It captures the Pokémon in a flash,
  then lands and shakes before the Pokédex entry appears. Reduced motion skips
  the sequence. Reloading during the throw preserves the catch without replaying it.
  The entry reveals the caught Pokémon's sprite, category,
  types, height, weight, generation, and English game description. Keep exploring
  or open your collection afterward. Entries remain available offline and after
  reloading a caught encounter, including older saves.
  Incorrect queries and leaving an encounter add nothing. Settings → Safari
  encounters offers **unlimited attempts** (the default), **5 incorrect answers**,
  or **8 incorrect answers** before a Pokémon flees. Remaining chances and warning
  dialogue make the limit clear. Hints, SQL errors, stopped queries and timeouts
  keep your chances; a correct answer on the final chance still catches.
  Changes apply to the next encounter. Fled encounters offer a solution review,
  stay fled after reload, and remain available in the encounter pool. There is
  no daily catch limit. Your expedition, current encounter, and draft save locally without
  executing SQL on reload. Safari works offline, supports reduced motion, and
  always grades against the original database.

  Map tiles and grass/dust effects use archived
  [Pokémon Emerald assets](https://github.com/pret/pokeemerald/tree/9103e529c2fbdd7add4a1ff3350c6c1f92112c42/data/tilesets).
  Red's walking/back sprites, battle platforms, window frames and pixel lettering
  use [FireRed/LeafGreen assets](https://github.com/pret/pokefirered/tree/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/graphics).
  Grass encounters use the original FireRed background and palette; a native
  dialogue window and compact Dex/status plate follow the supplied game references.
  Pokémon keep their native proportions, with transparent margins removed at display time
  so their feet sit on the platform. The plate shows the name, a random level
  from 5–50, and catch status. Levels stay fixed for an encounter through guesses
  and reloads; they are cosmetic and leave SQL grading unchanged.
  Route sections use Emerald's original layouts and metatiles, adapted to the
  Safari walking game. Existing clearing saves retain their catches, active
  assignments and SQL drafts; the trainer moves to the new route's trailhead.
  Credits and source paths are in
  `web/public/safari/CREDITS.txt`. To regenerate the bundled artwork, install
  `pillow` and `fonttools[woff]`
  and run `py scripts/build_safari_assets.py` from the repository root. Builds
  check map/collision pairs, asset hashes and sprite geometry; runtime needs no Python or downloads.

- **Mobile workspace:** one page scroll with Run and Stop in a sticky header.
  **Tools & schema** expands the query browser, which folds away after a choice.
  Mystery guesses become cards with all five clues visible; wide SQL results
  retain horizontal scrolling. Long SQL scripts scroll inside the editor.
- **SQL guide:** an expandable SQLite reference below the schema browser, from
  SELECT and filtering through joins, grouping, NULLs, CTEs, and window functions.
  **Load example** fills the current editor without running SQL or checking an
  answer. Open **Schema & guide** from the sidebar to browse the reference.
- **PC Boxes:** each successful Safari catch or solved mystery round adds an
  individual Pokémon to a 30-slot box. Start with 64 boxes (1,920 slots); more
  boxes are created automatically when needed. Repeat catches are separate
  individuals. Rename boxes, change backgrounds, choose a catch destination,
  search, nickname, favorite, and move or swap Pokémon between boxes. Drag with
  a mouse, pen or finger to any slot; hover a box arrow to change boxes while
  holding a Pokémon. Select a Pokémon and use Move for keyboard controls. Capture
  details retain the encounter level, ball, location, date and successful SQL.
  Filter by favorites, shiny Pokémon, duplicate species or active party; sort
  by box/slot, name, highest recorded level or newest capture.
  New encounters roll levels 5–10 on a trainer's first day. Both ends of the
  range rise by one for each full day since the Trainer ID was issued, up to
  levels 45–50. The Pokémon keeps the level it had when the encounter began.
  Older progress imports one Pokémon per recorded species; unavailable levels,
  balls and historical duplicate catches are not invented. Collection data lives
  in its own IndexedDB database and survives practice database edits and Reset DB.
- **My Pokédex:** the full 1,025-species National Dex starts with silhouettes.
  Seeing a Pokémon in a Safari encounter reveals its name and sprite; running
  away keeps the sighting without awarding a capture. Owned status comes from
  PC Boxes. Filter by region of introduction, Seen/Unseen/Owned, name or Dex
  number. Solved mystery rounds reveal their species; an unsolved daily target
  stays hidden from the Pokédex. Caught entries retain types, measurements,
  registration date, best solve and discovery sources. Sightings and ownership
  stay separate from SQL practice and survive reloads and Reset DB.
  Existing caught-species saves are imported, with malformed records backed up
  before recovery and unknown imported capture fields preserved.
- **Achievements:** open **My Pokédex → Achievements** for overall, generation,
  and type collections, such as **12 / 151 Gen 1** or **5 / 81 Fire types**.
  Generation milestones unlock at 10, 25, 50, 100, and full completion; type
  milestones start at 5. Goals beyond a collection's size are omitted. Counts
  use unique discovered species, with dual types progressing both collections.
  Existing discoveries count automatically, and progress works offline. Goal
  totals come from the original bundled database, independent of practice edits.
- **Who’s That Pokémon?** A daily hidden species and a SQL guessing notebook.
  A Safari-style 3:2 battle scene shows the trainer facing the Pokémon's full-color
  sprite. Its encounter level appears beside its hidden name, shown as `???`.
  A correct SQL guess reveals the name and plays the trainer's pitching pose,
  themed Poké Ball throw, absorption and ball-shake sequence used in Safari.
  Daily and random rounds both use this encounter view, and their levels persist
  with saved progress. Restored wins show the settled catch without replaying
  the animation; reduced motion skips straight to that state.
  Everyone using the same app version gets the same Pokémon for a UTC date;
  the next challenge becomes available at **00:00 UTC**. The fixed shuffled
  schedule visits all 1,025 species before repeating, so no calendar year has
  duplicate answers and the same date changes the following year. An open
  round stays on its date after midnight; **Open today's challenge** switches
  to the new puzzle. Daily challenges cannot be rerolled.
  Return one row with an `id` or `name` column to make a guess. Green tiles
  mean exact traits; yellow means a type matches the other slot; arrows point
  toward the hidden Pokémon's generation, height, or weight. Queries with
  multiple rows or no identifiable Pokémon remain research and do not use guesses.
  Matching every trait does not guarantee the same species: identify the exact
  Pokémon to win. There is no guess limit; the latest 30 guesses, total count,
  current target, and SQL draft save locally without replay on reload.
  Queries use fresh read-only copies of the original database, keeping practice
  edits separate. **Random practice** keeps its own round and draft;
  **New Pokémon** starts another random round. Both modes work offline, using
  the device's UTC clock for the daily schedule. Only the latest opened daily
  round is retained; past-day puzzle archives are not included.
  **Daily progress** shows your current streak, best streak and total daily wins.
  Earn streak milestones at 3, 7, 14 and 30 consecutive UTC puzzle dates. Each
  date counts once; random practice does not count. Missing a day resets only
  the current streak. Finishing an older saved round credits its original date.
  Progress comes from saved daily rewards and known legacy completion dates;
  older journal entries without puzzle dates cannot reconstruct a full history.
- **Game music:** 23 FireRed/LeafGreen themes cover all 155 Kanto locations
  and 37 Ruby/Sapphire/Emerald recordings cover Hoenn.
  Twenty-seven Gold/Silver/Crystal themes cover Johto's 146 maps. **Follow
  area music** is enabled initially: Viridian Forest plays its own theme;
  towns, routes, forest gates and Mt. Moon use their original shared themes.
  Press Play once in the music player; the **♫ Music** link on the map opens its
  controls. Area changes keep playback, pause, mute and volume; moving between
  locations with the same theme does not restart it. Area themes repeat.
  Selecting a track switches to the manual playlist and pauses playback.
  Playback, volume, track selection, and repeat controls sit below the results.
  Tracks advance in playlist order and return to the first track. Selecting a
  track pauses playback. Track choice, area following, volume, mute and repeat save locally;
  reopening the app always starts paused. Music works offline after the web
  app finishes caching, and immediately in desktop builds.
- **Trainer ID:** use the trainer-card icon in the header to name your trainer,
  choose among eight character models, and see your Pokédex entries, Safari
  catches, completed SQL challenges and discovered types on a game-inspired card.
  Its five-digit local ID and issue date stay the same when you rename your
  trainer or change models. Eight SQL badges mark challenge-completion milestones.
  Boy/girl style filters help browse models. Existing choices and collections carry over.
  Feature up to six caught Pokémon from PC Boxes, reorder the lineup, or replace
  selections. Nicknames and individual encounter levels appear on the profile.
- **Settings:** use the gear icon to choose Poké,
  Great, Ultra, Master, Heal, Dive, Dusk, or Luxury Ball colors. Your choice
  saves on this device and works offline. Ultra, Dusk, and Luxury offer dark
  panels; the other themes keep the softer light panels.
- **SQL autocomplete:** enable or disable suggestions in Settings. When enabled,
  the editor suggests table and column names, SQL keywords, and phrases such as
  `LEFT JOIN`, `GROUP BY`, and `ORDER BY`. Use the arrow keys and Enter to accept
  a suggestion, Escape to dismiss, or Ctrl+Space to open the list. The setting
  saves on this device; accepting a suggestion does not execute SQL.
- **SQL editor:** SQLite syntax highlighting, schema autocomplete and multiple
  statements. Run query sits below the editor alongside Undo and Redo for text
  edits. Ctrl+Enter / Cmd+Enter runs SQL; Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z undo and
  redo edits. These controls also work in mystery rounds and Safari encounters.
- **Workspace menu:** sectioned, icon-led navigation opens dedicated pages for
  practice, discoveries and your saved work. The panel button beside the logo
  collapses desktop navigation to a compact icon rail and hides it on phones.
  The choice saves on this device; your SQL draft and current results stay intact.
- **Get started:** a browsable page of 25 specific prompts, including Charizard's Pokédex card,
  Pikachu and Eevee, a Kanto starter comparison, Eevee's evolutions, and
  Dragonite's family tree, alongside broader Pokédex queries. Each has a SQL hint and
  worked answers, with alternative approaches for many problems. New examples
  cover Mega counts, regional variants, evolution stages, capture rates, and
  Charizard's default and Mega stats. Topic tiles, search, difficulty labels and
  saved-draft filters help you pick a question. Selecting a prompt, revealing
  an answer, or loading it into the editor never runs SQL automatically.
- **Challenges:** a dedicated page of fifteen exercises with topic/search filters,
  difficulty labels, hints, result checking and saved completion progress. Filter
  by completed exercises or saved drafts. Answers use a fresh copy of the original Pokédex.
  Reveal **Hint** for a SQL fragment or **Answer** for worked solutions.
  **Use this answer** loads the chosen approach; **Run query** grades it.
  New Pokémon-focused tasks include Charizard's profile and dual-type weaknesses,
  Pikachu's speed club, Lucario's full ability list, Kanto's Mega roster,
  baby evolution stages, and Mega Charizard's changing types.
- **Saved work:** separate editor drafts for free practice and each challenge,
  previously saved queries, and the last 30 distinct query runs. History and Saved open
  their own pages. Schema & guide combines the database browser and SQL reference;
  examples return to the editor you were using, including an active Safari catch.
- **Database saves:** completed changes persist locally in IndexedDB. Reset DB
  restores and saves the original database, keeping your SQL and progress.
  Older saved databases stay intact after an app update. A notice offers
  **Reset DB and load update** to load new fields and forms; this explicitly
  replaces practice database edits while keeping drafts, saved queries,
  challenge progress, and your personal Pokédex. Challenges and mysteries
  always use the latest bundled original data.
- **Responsive execution:** SQL runs in a Web Worker. Stop interrupts a query;
  an eight-second timeout also catches expensive queries. Recovery restores the
  last completed snapshot, discarding unsaved changes from the interrupted run.
- **Results:** Pokémon sprites, type badges, explicit NULLs, and empty-result
  column headers. Up to 2,000 rows are fetched per statement, with pagination
  displaying 500 at a time.

SQL transactions work across runs. An open transaction is not saved until
COMMIT. Temporary objects and attached databases stay in the live session;
automatic saves pause until you drop the temporary objects and detach the
databases. Notices explain when saving is paused or unavailable.

Autosave preserves supported connection PRAGMAs, but sql.js reopens the
connection when exporting a snapshot. Read `last_insert_rowid()`, `changes()`,
or `total_changes()` in the same SQL script as the modifications they describe;
these connection counters reset between saved runs.

Work is local to the current browser profile and site address (or desktop
profile); web and desktop saves are separate. Clearing site data removes
saved work. Use one tab per workspace: simultaneous tabs do not merge edits.

## Production web build and offline access

```powershell
cd web
npm run build
npm run preview
```

Deploy the contents of `web/dist/` to a static HTTPS host. Relative asset
paths support deployment in a subdirectory. Opening `index.html` directly
with `file://` is not supported; use the preview server or desktop EXE.

On the first online visit, the production app caches its complete bundle,
database, and all sprites. Wait for **Available offline** before disconnecting.
Offline caching needs HTTPS or localhost and sufficient browser storage;
development mode does not install a service worker. When an update is ready,
close all PokéSQL tabs and reopen the site.

## Data and assets

Kanto vendors 155 selected maps from the pinned
[FireRed reconstruction](https://github.com/pret/pokefirered/tree/ce6406d8c2eaf46d543c8a2606de0c3cb1951982/data/maps).
Run `py scripts/build_kanto_catalog.py`, then
`py scripts/build_region_assets.py kanto` to regenerate recipes, art, collision
and native connections. Pillow is required. New encounter pools retain FireRed
slot weights, filtered to ordinary Generation I species; the opening pools are
curated for practice. Water uses local native pools where supplied.

Outside the Kanto opening battle sample, the SQL adventure replaces conventional battles and event scripts. Rocket
conveyors are walkable; Mansion switch passages and League thresholds are
opened during import, with quest milestones controlling access. Surf, Strength
and Cut are real field interactions, but forced currents, ice puzzles, HM
acquisition, Game Corner games and every original NPC script are not recreated.
Nonincluded houses remain closed; Sevii Islands are outside this catalog.
Rebuild layered outdoors with `py scripts/export_world_maps.py all`, then the
region overviews, route trainers and field obstacles using their build scripts.
`py scripts/build_kanto_music.py --ffmpeg <path>` adds missing pinned FireRed
recordings. The app uses bundled assets exclusively at runtime.
Every available Kanto species has a local normal and shiny sprite from
[PokeAPI/sprites](https://github.com/PokeAPI/sprites).

Hoenn includes 209 selected maps from the pinned
[Emerald reconstruction](https://github.com/pret/pokeemerald/tree/9103e529c2fbdd7add4a1ff3350c6c1f92112c42/data/maps).
Run `py scripts/build_hoenn_catalog.py` followed by
`py scripts/build_region_assets.py hoenn`, then the shared world, overview,
trainer and obstacle generators. The original fourteen IDs and curated land
pools remain stable. Surf uses local native pools. New ordinary pools retain native Emerald slot weights and
Generation I–III species; Legendary rewards require their authored SQL task.
Rusturf Tunnel still contains only Whismur.

Marked passages replace script-driven Dive, cable-car and ferry transport.
Both Shoal Cave tide layouts remain accessible. Sky Pillar uses the native
story-ready layouts and an explicit drop into 3F's central chamber; fly back to
visited Sootopolis after the summit task. Terra/Marine cave research uses fixed
entrances on Routes 114/129. Frontier grounds provide a SQL study; original
battle facilities, bike timing, weather relocation, minigames and event-ticket
systems are not recreated. Build missing Hoenn music with
`py scripts/build_hoenn_music.py --ffmpeg <path>`; its manifest records native
song IDs and original GSF selector provenance alongside source/output hashes.


Johto's 146 native maps come from the pinned
[Crystal disassembly](https://github.com/pret/pokecrystal/tree/9ce4c4e5068ffdf56e23ca3d8dc9178b2465d482).
Expand the catalog with `py scripts/build_johto_catalog.py`, then run
`py scripts/build_region_assets.py johto` (Pillow required). The Crystal
adapter decodes native block maps, tiles, palette maps, per-town roofs and
16-pixel collision quadrants, then feeds the same connected-map validation
and asset manifest as Kanto/Hoenn. Recipes live in `johto-routes.json`.
All Johto species use bundled normal sprites; shiny rolls use the existing bundled-shiny availability check.

Sinnoh uses authored PokéSQL field layouts with native Gen III terrain/building artwork and an original Platinum town map; the field maps use the app's bundled terrain
tiles, trainer sprites and area music. Edit `scripts/sinnoh_routes.json` and run
`py scripts/build_region_assets.py sinnoh` (Pillow required) to rebuild the art,
collision maps, capture pools, decorative trainers and asset manifests. The
generator reuses cached pinned source archives after its first download.

Safari offers 72 regular species plus nine Legendary and six Mythical event
visitors across nine habitats (87 distinct species and 90 habitat slots,
including species shared by habitats). Route graphics and field effects come
from the [Pokémon Emerald archive](https://github.com/pret/pokeemerald); Red's trainer
sprites, battle graphics and lettering come from the
[FireRed/LeafGreen archive](https://github.com/pret/pokefirered).
Trainer PNGs are unchanged, with native transparency. Battle palettes and frames
are adapted for the Safari and mystery encounter interfaces. See the
[Safari asset credits](web/public/safari/CREDITS.txt). Assets ship locally and
their hashes are checked by the build.

`pokemon` and the beginner-friendly `pokedex` view still contain exactly one
row per species (1,025). Both expose `has_mega_evolution`, `mega_form_count`,
`has_regional_form`, `evolution_stage`, and `can_evolve`. The view also exposes
`capture_rate`, `color`, `habitat`, `is_baby`, `genus`, `base_happiness`,
`base_experience`, and `evolves_from_id` alongside its original columns.

`pokemon_forms` holds 1,579 linked form records with names, stats, dimensions,
Mega/regional flags, and introduction information. Join its `species_id` to
`pokemon.id`; form IDs and `source_pokemon_id` identify different source records.
Use `pokemon_form_types` and `pokemon_form_abilities` for form-specific joins.
`pokemon.generation_id` means species debut; `introduced_generation_id` and
`introduced_version_group` describe the form's introduction. Stats and abilities
are inherited from the source Pokémon variety; types include source form overrides.
Only the 18 canonical types are linked; the historical unknown Arceus form has
no canonical type link. Species sprites remain the bundled default sprites.

Evolution stages start at 1 and include baby species. `can_evolve` follows
species links, including regional-only branches; it does not promise that every
form can evolve in every game. Mega transformations do not add an evolution
stage. Regional flags include named Alolan, Galarian, Hisuian, and Paldean forms,
excluding region-themed costumes such as Pikachu's Alola cap. `capture_rate`
is a catch-rate parameter, not a percentage. Missing habitats remain NULL.
Form metadata comes from [PokéAPI's form data](https://pokeapi.co/docs/v2/#pokemon-forms).

Kanto game recordings come from the pinned FireRed pack in
[MusicReplacementMod](https://github.com/AlucardTheFirstHunter/MusicReplacementMod/tree/3eb70b83bcc6eed72eb79c8e2f2620c38e78ce8b/SFXMusicReplacementMod/assets/music/firered).
`kanto-tracks.json` records source and output SHA-256 hashes. Regenerate the
local 128 kbps MP3s with `py scripts/vendor_region_music.py kanto --refresh`, using
FFmpeg 9.0.2 (`--ffmpeg PATH`) or `imageio-ffmpeg`. These seven tracks add about 14 MB. Area assignments are
generated directly from the pinned FireRed map music IDs, and every Kanto map
must resolve exactly one theme before a production build can pass.

Hoenn's 37 area themes use shared Ruby/Sapphire/Emerald soundtrack recordings
from [Zophar's Sapphire archive](https://www.zophar.net/music/gameboy-advance-gsf/pokemon-sapphire)
and [Emerald archive](https://www.zophar.net/music/gameboy-advance-gsf/pokemon-emerald).
`hoenn-tracks.json` pins source URLs, original GSF selector provenance and
source/output hashes. Build missing tracks with
`py scripts/build_hoenn_music.py --ffmpeg <path>`. The local 128 kbps recordings
total about 65 MB. Native Emerald music IDs select themes; Route 118 follows its
native east/west split, and Cave of Origin stays quiet.

Johto's 27 area themes use shared Gold/Silver/Crystal recordings from
[Zophar's Gold archive](https://www.zophar.net/music/gameboy-gbs/pokemon-gold),
selected by native Crystal map music IDs. `johto-tracks.json` pins source URLs
and both hashes. Add missing native themes with `py scripts/build_johto_music.py --ffmpeg <path>`;
rebuild pinned recordings with `py scripts/vendor_region_music.py johto --refresh`;
the same 128 kbps MP3 conversion keeps playback local and offline.

Pokémon sprites come from the [PokeAPI sprites collection](https://github.com/PokeAPI/sprites).
The theme picker's eight ball icons and the Bag's Repel, Super Repel, Max Repel
and Shiny Charm icons also come from that repository's
[`sprites/items/` folder](https://github.com/PokeAPI/sprites/tree/master/sprites/items)
and are bundled locally. Theme palettes are our interpretations of the ball
designs shown in the [official Pokémon Trainer Guide](https://diamondpearl.pokemon.com/en-us/trainersguide/fundamentals/battling/).
We bundle the default front-facing PNGs from its
[`sprites/pokemon/` folder](https://github.com/PokeAPI/sprites/tree/master/sprites/pokemon),
one per species, in `web/public/sprites/`. Both the web and desktop apps load
these local copies, including offline; they do not fetch images from PokéAPI
at runtime.

The upstream collection also offers back, female, and shiny variants,
Dream World SVGs, official artwork PNGs, and animated Showdown GIFs. Those
additional sets are not bundled in PokéSQL. The Showdown battle animations
are credited upstream to the [Smogon community](https://www.smogon.com/).

The SQLite database and 1,025 local sprites ship with the repository. Python
is only required to rebuild the dataset:

```powershell
py scripts/build_db.py --refresh
py scripts/build_pokedex_entries.py --refresh
cd web
npm run sprites          # download any missing sprites for the rebuilt DB
```

The sprite downloader validates PNG headers, retries failures, and uses atomic
file replacement. `npm run sprites -- --refresh` re-downloads existing sprites.
Every production build verifies that all database species have a local sprite.
It also verifies the bundled Pokédex descriptions cover every species and match
the database's categories. `scripts/build_pokedex_entries.py` reads the existing
database without modifying it, uses cached PokéAPI species flavor text and version
names, chooses the English entry with the highest available version ID, and
normalizes the game's line and page breaks. Game versions are shown on each entry.

## Code organization

The frontend separates app composition (`web/src/app/`), feature-owned models,
components and styles (`web/src/features/`), and reusable SQL, storage, Pokémon
and UI code (`web/src/shared/`). Engine, browser and desktop tests have separate
directories. The build checks dependency boundaries and runtime import cycles.

See the [architecture guide](docs/ARCHITECTURE.md) for ownership rules and how to
add a feature, and the [test guide](web/tests/README.md) for focused checks.

The 104 included outdoor Kanto and Hoenn towns, routes and forests use layered
Canvas terrain from native Generation III map data. Adjacent layered assets
preload through a bounded decoded-asset cache. Rebuild both outdoor regions with
`python scripts/export_world_maps.py all` from the repository root. See
[World maps](docs/WORLD_MAPS.md) for the format, source provenance and outdoor-only
  scope; Classic renders the included Kanto interiors. Explore → Movement → Smooth overworld enables
  continuous walking/running, Surf and visible Pokémon in those outdoor maps.
  See [Overworld exploration](docs/OVERWORLD_EXPLORATION.md) for controls,
  architecture and the prototype's limits.

PC Boxes also has a collapsible **Active party** panel with two columns and three
rows for a full party. Select an owned Pokémon
and choose **Add to party**. Drag a Pokémon onto another party member to change
its position, or use the arrow buttons. The first member is the leader. This is
separate from the Trainer ID showcase. Party membership survives
box moves and offline reloads. Training, followers and evolution remain planned;
see [Gameplay foundation](docs/GAMEPLAY_FOUNDATION.md) for the assessment,
architecture choices, save migration, research and implementation order.

## Verification

```powershell
cd web
npm run build
npm test                 # builds fresh, then database + Chrome browser tests
npm run test:desktop     # hidden Electron smoke test
```

Browser tests use an installed Google Chrome. The suite checks persistence,
reset, isolated grading, explicit transactions, temporary tables, cancellation,
timeouts, offline reload, sprites, unusual table names, and responsive layout.
To test a packaged build, set `POKESQL_EXECUTABLE` to the absolute path of
`web/release/win-unpacked/PokeSQL.exe` before running `npm run test:desktop`.

## Agent skills

Project-local engineering, strict structural review and verification skills
are available for explicit use. See [the skill guide](docs/AGENT_SKILLS.md)
for names, example prompts, sources and verification recipes.

See [CLAUDE.md](CLAUDE.md) for development guidance and [NOTES.md](NOTES.md)
for architecture decisions and remaining ideas.

Data from [PokeAPI](https://pokeapi.co/), its
[CSV dumps](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv), and
[sprites repository](https://github.com/PokeAPI/sprites).
Pokémon and Pokémon character names are trademarks of Nintendo. This is an
unofficial educational fan project, not affiliated with or endorsed by
Nintendo, Game Freak, or Creatures.

Native region overviews use the original FireRed (Kanto), Crystal (Johto) and
Emerald (Hoenn) town-map tiles, palettes and location coordinates. Rebuild with
`py scripts/build_region_overviews.py`; pinned sources and credits are in
[Safari credits](web/public/safari/CREDITS.txt). Markers open the implemented
locations, and the Area list also includes gates and cave floors.

The encounter's appearance message changes into **Catch / Run** in the same
battle dialogue window. Choose **Catch** to open SQL, then **Run query** or
**Ctrl+Enter** to attempt the catch. **Back** closes SQL while keeping the draft;
**Run** leaves the encounter. Tracking exercises also offer **Preview SQL** without
using a chance. Correct catches play the trainer pitch and ball animation.

New named encounters start with `SELECT * FROM pokedex` followed by
`WHERE name = `. Complete the filter with a single-quoted name, such as
`'Caterpie';`, to catch that Pokémon. The displayed SQL task is an optional
alternative. Tracking and ranger-survey encounters keep their exercise starters.

To update an existing Windows download, close the app and run the new root
`PokeSQL.exe` beside its matching `poke-sql-web-0.2.7-x64.nsis.7z` payload. It
upgrades the installed application while keeping your profile, PC and saved SQL.
Automatic delivery requires publishing a higher-version release; source edits
and rebuilding the same version do not update installed copies. See
[Windows updates](docs/RELEASING.md).

Regional maps also include decorative Youngsters, Lasses, Bug Catchers and Hikers
at 268 original object-event positions across Kanto, Hoenn and Johto. These NPCs
use pinned FireRed sprites; they do not start battles or change walking paths.
Rebuild them with `py scripts/build_route_trainers.py`.

Game-facing artwork and remaining authored assets are listed in
[the asset inventory](docs/NATIVE_ASSETS.md). Rebuild the original-game UI,
PC wallpapers, badges and Platinum town map with `py scripts/build_game_ui.py`.
