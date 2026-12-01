# Project memory

Updated November 30, 2026 on `dev`, baseline `63ee221`. The regional exploration
work stashed by GitHub Desktop before the pull has been restored as uncommitted
changes alongside the newer party layout/drag commits. The original stash is
retained as a backup. This is repository-backed context; refresh it after changes.

## Recent commits and their actual state

| Commit | Result |
| --- | --- |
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
  plus nine Safari habitats. Region/area selection permits direct travel.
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
conflict. The stash remains available; no commit, stash drop or publication was
performed. The November 28 installer still predates the newer party commits;
restoring source does not update that binary.


The combined restored/pulled source passes the production build and all 58
selected engine/browser checks, including newer party dragging alongside the
restored exploration, catches and offline travel. See
[restoration review](REVIEWS/2026-11-30-stash-restoration.md) and retained evidence
under web/test-results/stash-restore-2026-11-30. No installer was rebuilt.
