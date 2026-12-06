# Johto adventure expansion

December 4, 2026. Updates the existing Crystal region alongside Kanto and Hoenn.

## Structural review

The shared upstream toolkit is unavailable. Repository engineering, structural
review and verification adapters and their documented fallback were applied;
no upstream rubric certification is claimed.

- Johto has 146 native locations; original seventeen IDs and curated grass pools
  remain. Native blocks, palettes, roof groups, collision quadrants, cardinal
  connections and positive-index warps are decoded from pinned Crystal source.
  The build rejects disconnected maps and verifies per-map art/layout hashes.
- New pools aggregate the seven daytime slots (30/30/20/10/5/4/1) and local Surf
  slots (60/30/10). Existing curated day/night pools remain. Database and runtime
  use the same recipes; story gifts expose every starter choice.
- Water retains its collision and requires explicit Surf. Ice/falls, waterfalls,
  Whirlpool and switch scripts are adapted for SQL exploration. The underground
  doors use native open blocks. Radio Tower header flags are parsed; its base
  area theme is retained. Mahogany's shop selector resolves to Rocket Hideout.
  These adaptations do not claim original timing puzzles or an NPC battle engine.
- Johto-specific access gates, objectives and eight badges replace Kanto fallback.
  The Rising Badge follows Clair's challenge and the Dragon Shrine study. Thirty
  main milestones progress from Elm to Lance; eight optional studies follow.
  The red Gyarados is a fixed shiny story reward. Beast sightings are authored
  research encounters rather than a roaming simulation. Johto remains Classic.
- Optional johtoStarterId preserves adventure version 1 and old fields. Stable
  safari:johto-v1:* reward IDs keep prior regional IDs unchanged. Existing receipt
  reconciliation/outbox/atomic PC commit paths remain authoritative. The starter
  joins only with room in the party; the Champion freezes its own party record.
  Wrong SQL, travel, reload and restored drafts never award captures by themselves.
- Dataset revision 3 refreshes the encounter research catalog: 526 locations and
  1,305 encounter rows. Saved practice data is retained until explicit reset/update.
  Ownership, collection schema/store versions, Safari saves and music/animation
  settings retain their established contracts.
- Source/destination map validation, direct-travel gates and SQL target pinning
  use the expanded region recipes. Route 34 keeps its original road spawn after
  Surf makes its isolated southern island reachable. Native field objects remain.
- All assets remain bundled. The region now has 27 local themes; no runtime
  network fallback or privileged Electron API is added. Architecture checks pass.

## Verification

The main quest and all optional destinations were reached by actual domain
walking with Surf, portal checks, story access and the ordinary field resolver.
All 38 authored assignments grade correctly, reject generic species lookups,
and restore their active/caught saves. All three Elm partners restore and retain
Kanto progress; geography covers all 146 maps and native arrivals.

Production browser journeys completed all 30 main rewards at desktop 1440×1000,
iPad 820×1180 and 1180×820. They check starter choices inside the game window,
wrong SQL, unfinished-draft reload, one receipt per milestone, full-party starter
handling, shiny Gyarados, all eight badges, walking into the Hall of Fame and an
offline reload preserving the Champion party. Screenshots of Elm, Whitney,
Radio Tower and the Hall of Fame were inspected. Evidence:
web/test-results/johto-regression.

The completed production build passes TypeScript, architecture/runtime cycles
across 151 source files, asset/provenance checks and offline generation: 2,348
assets, cache revision b8f3721c528796fa. Existing chunk-size advisory retained.
The catalog expansion is byte-identical on regeneration. Three ETL unit checks
pass; script and module imports of the ETL are both supported.

The broad run passed 189/194 browser/engine checks, including the full Kanto,
Hoenn and Johto walking quests and all three production Johto screen sizes.
Four legacy browser checks needed explicit Free Roam fixtures, and the old
Route 29 exit expectation needed its newly included Route 46 gate. The first
11-check follow-up passed, including every Johto recording decoded/seeked offline,
the Safari browser journey, native exit markers and finite 931-species coverage.
Evidence: web/test-results/johto-followup.

The final geography pass added both Dark Cave entrances, with side-specific
progress gates and the existing local theme. The final 23-check run passed 22,
covering both iPad region maps, all 146 locations/38 studies, the full walking
quest, the exact 1,305-row research view and Safari deck/sightings parity. Its
multi-region offline navigation returned ERR_FAILED once; an isolated follow-up
passed in 23.4 seconds. Its time budget now allows three flights plus offline
installation. No offline implementation change was made. Evidence and the
original failure trace remain at web/test-results/johto-final and
web/test-results/johto-offline-followup. Across these runs, all 196 distinct
browser/engine checks have passing evidence; unchanged evidence is reused.

Refreshing Safari's missing-region metadata now prioritizes 668 ordinary species
without a regional entry. Habitat assignments/IDs do not change; saved exact
rosters remain valid until normal explicit/daily renewal. Parity with the bundled
encounter table is tested, along with full finite-deck coverage.

Screenshots of final desktop/tablet gameplay and both iPad region maps were
inspected. Whitespace checks pass. Tests used an owned production preview and
isolated contexts; port 4175 is closed afterward. No packaged Electron claim,
commit or publication is made.
