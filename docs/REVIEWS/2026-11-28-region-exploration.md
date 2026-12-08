# Kanto / Hoenn / Johto exploration review

Baseline: clean dev at 507071e. Scope: the regional navigation presentation and
Smooth world input/population changes, plus their callers, engine/browser checks
and captures. Applied the complete Thermos rubric and project boundaries.

## Outcome

No remaining structural blockers. Native geography, collision data, encounter
pools, region/save schema, SQL worker and PC transactions are unchanged. The
baseline regional engine checks pass across all three connected journeys.

- The exit presentation helper groups contiguous native portal cells, including
  separate openings to the same destination. Its result is memoized per zone and
  shared by field markers, miniature numbers and the accessible destination list.
  It changes no physical crossing coordinates or movement rules.
- A single input gate owns Smooth pause/menu/locking permission for movement,
  interaction, traversal and pointer commands. Native control activation remains
  native; M intentionally toggles the map. No new mode flags or persistence layer.
- A pure population update retains nearby compatible entities and fills gaps from
  the existing spawn generator. It does not replace identities at grid-cell
  boundaries, add a second spawn algorithm or serialize transient wildlife.

No code file crosses 1,000 lines. Responsibilities remain with the Safari/world
owners; no app/shared dependency boundary is crossed. Duplicate test approach
logic was consolidated into one behavior helper. The three concrete Smooth
issues from 2026-11-28-dev.md have fixes and regression coverage here.

## Corrections during review/verification

Stricter native-control focus handling initially canceled direction-pad holds.
Preventing the pointer's default focus transfer keeps the existing world-focus
contract, while Space/Enter still activate focused buttons. Real pointer movement
and menu-blocked pointer holds are both exercised. Escape also retains its
world pause/resume behavior while a button has focus.

Screenshot inspection found edge numbers clipped by the miniature frame. Their
alignment now points inward at each boundary, keeping the entire number visible.
The route-directory checks retain fresh desktop and tablet evidence.

## Retained evidence

Under web/test-results/region-exploration:

- baseline-build.log / baseline.log: production build and 13 regional engine
  checks pass before implementation.
- build-delivery.log: final typecheck, architecture/assets checks, production
  build and generated offline cache pass.
- verified.log: 55 passes in the 56-check regional, movement and world selection.
  One Johto portrait-tablet travel assertion failed; johto-recheck.log passes the
  same check unchanged. No unrelated product fix was inferred from that transient.
- delivery.log: final route directories/crossings at both viewport sizes, portal
  grouping, visible SQL catch and menu-blocked interaction checks after the marker
  alignment and shared test-helper corrections.
- smooth-final.log: final Smooth engine/browser regression selection passes,
  including focused-button Escape after the final input review.
- smooth.log: initial direction-pad failure retained; the real pointer check
  passes in verified.log after correcting focus ownership.

The production checks cover native map connections/ledges/gates/caves, catches,
PC reward persistence, Surf, continuous camera seams, fractional save recovery,
offline reload, focused-control keyboard activation, open-menu action blocking
and nearby identity retention across spawn boundaries. The retained test-results captures contain route references and tablet evidence;
the curated docs/screenshots gallery now keeps representative application views.

## Limits

Classic wayfinding is shared across regions (and therefore also benefits Sinnoh).
Smooth remains outdoor Kanto/Hoenn only; Johto is not being converted to Smooth.
Wildlife lifetime continuity is within a loaded map and compatible land/water
mode. Leaving a map or restoring the app still rolls its local population. This
is not a native-map art rewrite or physical-iPad performance certification. No
installer/release was built and the changes remain uncommitted on dev.
