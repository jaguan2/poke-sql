# Kanto opening battle sample

December 6, 2026. Scoped to the Oak → rival → forest → Brock opening.

## Structural review

The shared toolkit is unavailable. Applied the repository engineering, structural
review and verification adapters with their documented fallback; no upstream
rubric certification is claimed. Reviewed the new battle subsystem and its actual
integration changes; existing Johto work remains in the outgoing tree.

- Battle rules live in one pure reducer. The UI and worker use its legal action
  projection; SQL chooses an action rather than duplicating combat rules. Manual
  and Assisted commands share the same execution and turn-resolution path.
- Every battle query materializes temporary battle tables in a fresh original
  database, enables query_only and closes it in finally. No practice export,
  attachment or snapshot contains battle objects. Worker cancellation retains
  its existing snapshot/no-replay contract. No SQL runs on reload.
- The controller guards pending work and stale battle ID/turn replies. Errors,
  research and cancellation leave combat unchanged. Action availability accounts
  for HP, fainting, party replacements, Potions and current opponents.
- Saved snapshots validate bounds, roster shape and supported species. Runtime
  ownership is checked after PC load; incompatible party saves are backed up.
  Committed victory metadata restores interrupted presentation state.
- Winning state is saved before PC writes. The existing atomic metadata/capture
  transaction commits the stage receipt and recipient XP together. The stage ID
  deduplicates retries and rematches, including legacy Brock badge training.
  Trainer opponents never enter the capture outbox or ownership journal.
- Story access, next-exit hints and fast travel agree on the rival and actual Gym
  destination. New sessions use the sample; explicit legacy entry preserves prior
  progress. Free Roam, other chapters and the separate Safari expedition remain
  on their existing paths.
- Gameplay dialogue, moves, switches, Potions and style selection are inside the
  game window. Editor, examples and SQL results stay outside. Headings receive
  keyboard focus and HP bars/logs have accessible labels. No new timed animation
  bypasses reduced-motion or music preferences.
- Local JSON contains only the Kanto subset of FireRed level-up attacks. The
  generator records source hashes. No runtime network, privileged renderer API,
  collection schema upgrade or practice dataset revision is introduced.

Review fixes: research now returns a notice without an error; snapshot validation
requires numeric supported species; retry errors stay visible; finished battles
disable SQL submission; play style can change mid-battle. Visual inspection caught
a matchup-unit conversion error (SQLite already stores multipliers); the importer
now preserves them and explicit fourfold/resistance/neutral damage checks cover it. Rechecked the revised
UI/controller against the same persistence and single-turn contracts.

## Verification

Production build: TypeScript, architecture and runtime cycles (156 source files),
asset/provenance checks and generated offline cache (2,348 assets), revision
b10b4793d99ab98f. Existing bundle-size advisory remains.

Focused engine checks pass for all three starters, legal moves, type immunity,
speed, switching, fainting, isolated/read-only SQL, multi-statement rejection,
atomic/idempotent rewards and actual walking through the opening to Pewter Gym.

Final corrected build: all 190 engine checks and three story browser cases pass
in `web/test-results/kanto-battle-final`. The desktop browser walks the actual
Oak → Route 1 → Viridian → forest → Pewter Gym → Route 3 path, including research,
invalid/destructive SQL, Stop, mid-turn reload, both victories, badge reconciliation
and no opponent ownership. Tablet 820×1180 and 1180×820 cases switch play style
through the battle UI and exercise failed atomic rewards, pending-win reload,
retry without SQL and deduplication. Inspected desktop victory and tablet images;
corrected attacks now display meaningful damage and super-effective results.

The preceding broader run retained 42 other passing browser cases for legacy
Kanto exercises, tutorial, party/PC persistence, outbox recovery, touch controls,
assisted catches and encounter research. These unchanged paths reuse evidence
in `web/test-results/kanto-battle-regression`. The existing Trainer ID offline
case first exceeded its five-second caching wait, then raced navigation while
disconnecting. Its test now allows the existing 25-second caching budget and
explicitly waits for service-worker control before disconnecting; the complete
offline reload/lineup case passes in `web/test-results/kanto-pc-offline-recheck`.
No production service-worker changes were made.

The 60 KB move artifact regenerates byte-identically; every one of its 324
matchup multipliers matches SQLite. Whitespace checks pass. Verification owns
and closes its preview/browser contexts; no packaged Electron build is claimed.
