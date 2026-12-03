# Cut, Strength and Rock Smash

December 2, 2026. Working tree on `dev`, baseline `d7ae5d1`. Preserves the prior
interaction, Fly and Surf work; no commit, push or Windows package is included.

## Implemented behavior

Facing a native obstacle and using E / Space, map click/tap or Interact offers
Cut, Rock Smash or Strength. Cut and Rock Smash remove the object; Strength
pushes one tile per confirmed interaction. No party Pokémon, learned move, item
or badge is required. Pushes reject invalid terrain, occupied/reserved tiles and
stale target positions. Reset boulders restores that area's original positions
without resetting removed trees/rocks; a covered trainer returns to the trailhead.

The exporter finds 22 usable native object events across 11 imported areas.
Examples: Cut in Viridian City, Rock Smash in Rusturf Tunnel, Strength in Slowpoke
Well B1F. Cut works in supported Classic/Smooth areas. Current rock/boulder
locations are Classic caves. Forest borders, ordinary rocks and static Gen II
Cut tiles remain terrain. This does not import hole/switch puzzles, trainer
battles, HM progression or a walking-push activation mode.

Edits persist in the existing Safari save as optional version-1 `fieldObstacles`,
with per-map revision hashes. Removal/push commands validate current position,
facing, map and expected object location inside the canonical reducer. They do
not consume steps/Repels, run SQL or modify captures/party/PC. Corrupt/stale edits
are isolated and backed up without discarding the expedition or SQL draft.
Legacy players inside a newly introduced object relocate safely. Arrival and
reset avoid object/player overlap; reset relocation advances snapshot generation.

## Assets and architecture

`build_field_obstacles.py` uses the existing pinned source/cache pipeline and
exports native Emerald tree/rock/boulder sprites, with native FireRed/Emerald
object positions and the Crystal Strength boulder from
[Slowpoke Well](https://github.com/pret/pokecrystal/blob/9ce4c4e5068ffdf56e23ca3d8dc9178b2465d482/maps/SlowpokeWellB1F.asm).
Only imported walkable coordinates are included. Out-of-slice or unusable source
events do not become obstacles. Starts, exits, incoming arrivals and rendered
NPC positions are reserved. Generator, layout, recipe, reservation and asset
hashes are checked at build time. Text decoding is explicitly UTF-8; text/source
hashes normalize LF, including the preceding travel asset checks.

`obstacles.ts` owns catalog lookup, bounded placement/mask caches and additive
save validation. `obstacle-model.ts` applies commands. Classic uses derived
collision rows; Smooth uses derived terrain blockers. Neither changes base
layouts or shared cached assets. Rendering uses native removal frames and short
boulder movement, with view-owned transient history and reduced-motion support.

## Structural self-review

Applied the local engineering/review/verification adapters; the shared toolkit
is not installed, so no full upstream rubric execution is claimed. Reviewed the
actual diff for asset provenance, collision/mode consistency, persistence,
input/modal ownership, stale commands/snapshots, cache bounds and feature imports.
Scoped fixes included:

- Block native objects in both renderers while keeping immutable floor layouts.
- Validate object identity/position again at confirmation; duplicate clears and
  stale pushes cannot change unrelated objects.
- Preserve the expedition/draft when edits are malformed or revisions change.
- Relocate legacy/returning/reset players if an obstacle would cover them.
- Use a snapshot generation change for reset relocation and reload Smooth's
  player on a same-map generation change.
- Clear held Classic walking on focused controls so confirming an action cannot
  restart a previously held key.
- Match fractional Smooth interaction reach to the existing nearby-action range.
- Decode recipes as UTF-8 and hash canonical text; validate recipe/trainer
  reservation dependencies as well as image outputs.

No remaining supported in-scope findings from this local self-review. Collection
authority, SQLite worker/reset, capture outbox and renderer sandbox are unchanged.

## Verification

Used bundled Node 24, Python 3.12/Pillow and installed Chrome. Playwright owned
strict-port 4175 previews and isolated profiles; no live user profile was used.

- Final `npm.cmd run build --prefix web`: exit 0. TypeScript, architecture/runtime
  cycles and all bundled asset checks pass. Offline cache: 1,580 assets,
  `ae3e5d7ba93c7be6`. Existing large-chunk advisory remains.
- Ran the final field exporter twice: exit 0; identical output manifest hashes.
  Native travel PNG output and runtime bundle/cache identity are unchanged by
  canonical text-hash normalization.
- Initial focused engine/browser obstacle run: 10 passed. After review, broad
  scope covered engine Safari/Kanto/Hoenn/Johto/Sinnoh/obstacles/overworld/water/Fly
  and browser obstacles/movement/overworld/interactions/Fly/Kanto/Hoenn/Johto.
  `test-results/obstacles-regressions`: 113/115 passed. Two tests still assumed
  obstacle-free maps: Hoenn's route test now performs and verifies real Rock
  Smash actions, and the Johto patch test uses live obstacle collision.
- Final command: `npm.cmd exec -- playwright test tests/engine/obstacles.spec.ts tests/engine/hoenn.spec.ts tests/engine/johto.spec.ts tests/browser/obstacles.spec.ts tests/browser/fly-travel.spec.ts --output=test-results/obstacles-final`.
  Exit 0, 29 passed. Reused 86 unchanged passing checks: 115 distinct cases pass.
- Strengthened the Rock Smash visual check to wait for the removal animation's
  final opacity, then reran that case: exit 0, 1 passed. Final screenshot is in
  `test-results/obstacles-visual-final/`.

Coverage includes Cut collision/removal in Classic and Smooth, offline reload,
adjacent rocks, Strength wall/stale-command rejection, safe reset on both tablet
orientations, no writes on Cancel, no action costs/captures/party changes, held-key
release, fractional positions and corrupted/legacy saves. Existing Fly/Surf,
movement/ice, regional travel and canonical SQL captures remain covered.

Visually inspected the native boulder and Rock Smash scenes. Screenshots and
earlier failure traces remain under the output directories. Runners exited and
their owned preview servers stopped. No physical iPad, packaged Electron or
Windows installer verification is claimed.
