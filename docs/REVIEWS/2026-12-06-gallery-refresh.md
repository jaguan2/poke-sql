# Curated screenshot refresh

December 6, 2026. Replaces the 57-image public gallery with 18 current views.

The set covers all eight application themes, SQL workspace/schema, a historical
daily puzzle, Oak's starter choice, a real rival battle turn, Kanto's map, Hoenn
and Johto exploration, rotating Safari habitats/silhouettes, a visitor SQL catch,
location research, PC Boxes, Trainer ID, Pokédex, settings and two tablet views.
Fixed demonstration profiles are isolated from user data. The daily puzzle uses
January 1, 2026. These are browser screenshots, not physical-device photos.

The dedicated capture recipe lists 18 filenames and enforces the 20-image limit.
Normal daily-progress and regional-exploration tests retain their diagnostic
captures only under test-results; their extra public-gallery writes were removed.
The index, root README, testing guide and repository conventions reflect this.
Functional game art, sprites, music and preserved test evidence are untouched.

## Scoped structural review

The shared upstream toolkit is unavailable; applied the repository adapters and
their documented fallback without claiming upstream rubric certification.

Capturing Safari exposed a battle-integration regression: conditional JSX supplied
false for the optional battle SQL slot, and nullish coalescing treated false as
an override. The ordinary park research/catch sidebar was therefore omitted.
SafariZone now falls back on a falsy slot and retains a real battle panel. This
changes rendering only; SQL isolation, capture grading, turn resolution,
transactions, ownership, saves and worker cancellation are unchanged.

Reviewed the actual capture/test/doc diff and this one-line rendering fix. The
capture helper waits for fonts, loaded sprites and native canvas layers; it uses
real application commands for battle/catch results. Screenshot dimensions and
captions describe the actual capture. No rendering assets are fabricated.

## Verification

Production build passes TypeScript, architecture/runtime cycles (156 files),
asset checks and offline generation (2,348 assets; 668418b3ef48e345). Existing
bundle-size advisory remains. All 17 gallery cases passed, producing 18 images;
subsequent framing-only refinements passed their five, two and one selected cases.
Every final image was visually inspected before replacing the public gallery.

Evidence: web/test-results/gallery-refresh/verified, framing, details and
tablet-field. Staged originals remain in gallery-refresh/images.

The existing Safari park browser flow passes at desktop 1440×1000 and tablet
820×1180 / 1180×820, covering sightings research, SQL catches, assisted commands,
independent regional state and offline reload. The initial desktop run hit the
known first-visit offline-control race; its test now explicitly waits for the
service worker to control the page before disconnecting. The desktop recheck
passes; production offline code is unchanged. Retained evidence: safari-regression
and safari-desktop-recheck under gallery-refresh.

All gallery image references and dimensions are checked against the final set;
only the dedicated screenshot project writes public gallery files. The existing
engine evidence is reused because the scoped application fix changes rendering.
No commit, publication or packaged Electron build is performed.
