# Overworld interaction controls

December 2, 2026. Working-tree implementation on `dev`, baseline `d7ae5d1`.

## Result and scope

E / Space, map left-click/tap and a visible Interact button share the facing
interaction in Classic and Smooth. Existing native sign events supply coordinates;
rendered trainers share one coordinate catalog with dialogue lookup. Sign text
uses area descriptions/authored tips, not original script execution. Classic adds
facing Ranger, Honey Tree and trailhead handling. Smooth offers Surf/Cancel at
validated shores and direct dismount toward land, without ownership/move checks.
Classic offers a Smooth-mode switch where supported. Existing F, Surf / Land,
Automatic Surf, encounter buttons and Classic swipes remain available.

No new artwork, external runtime requests, save schema, ownership commands, Fly
animation, trainer battle system or Windows package is included. Native sign
coverage is limited to the 23 existing Kanto/Hoenn exports; other regions retain
their existing trainers and Classic trailhead interactions.

## Structural self-review

Applied the local engineering/review/verification adapters. The pinned shared
toolkit is not installed in the available skill directories; no full upstream
rubric execution is claimed. Reviewed the actual diff for input ownership,
modal lifecycle, navigation, asynchronous assets, feature boundaries and local
persistence. Fixed these issues during implementation:

- Close the native dialogue before restoring map focus; inert background controls
  cannot receive focus while the modal remains open.
- Ignore queued native close events after reopening a dialogue, including the
  development StrictMode cleanup/replay sequence. Finalization is idempotent.
- Prefer the facing shoreline to nearby wildlife when choosing a general action.
  Explicit Pokémon buttons still target their selected entity.
- Validate Surf again after closing the confirmation through the shared pause/menu
  gate and existing physics. No special modal-selector bypass remains.
- Preserve held walking across area crossings; cached terrain is matched by map
  ID rather than remounting the Classic map controller on every crossing.

No remaining supported in-scope findings from this local self-review. SQL grading,
capture transactions and worker/Electron security boundaries are unchanged.

## Verification

Used bundled Node 24 and installed Chrome. Playwright owned its strict-port 4175
production preview and isolated contexts; no live user profile was used.

- `npm.cmd run build`: exit 0. TypeScript, architecture/runtime cycles, asset
  checks and generated offline cache pass. Final cache: 1,570 assets,
  `b66fecfb2a39cfec`. Existing large-chunk advisory remains.
- `npm.cmd exec -- playwright test tests/engine/field-interactions.spec.ts tests/engine/overworld.spec.ts tests/engine/overworld-water.spec.ts tests/browser/field-interactions.spec.ts tests/browser/overworld.spec.ts tests/browser/safari-movement.spec.ts tests/browser/regional-exploration.spec.ts --output=test-results/field-interactions-final`:
  exit 0, 48 passed. Covers desktop/tablet controls, signs/trainers, shoreline
  confirmation, collisions, held movement, touch cancellation, connected travel,
  canonical SQL captures and offline restore/travel.
- After the final modal lifecycle/gating edits,
  `npm.cmd exec -- playwright test tests/engine/field-interactions.spec.ts tests/browser/field-interactions.spec.ts --output=test-results/field-interactions-dialogue-final`:
  exit 0, 12 passed, including the new close/reopen lifecycle regression.
  Reused unchanged movement/engine/travel evidence above: 49 distinct checks.
- Visually inspected the desktop sign dialogue and landscape-tablet Surf controls.
  Screenshots remain under the two test-results directories. The regional tests
  also refreshed gallery files; restored those unrelated tracked gallery images,
  retaining the equivalent screenshots in test-results.

An initial sandboxed test run could not connect to localhost and was stopped.
An initial traced run passed eight checks but one trace stream was truncated;
both tablet orientations subsequently passed in the final runs above. Test
runners exited and their owned preview servers were stopped. No physical iPad
or packaged Electron verification is claimed.
