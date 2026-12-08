# Gameplay animation and music preferences

December 4, 2026. Scope: Settings, encounter presentation and background music.

## Structural review

The shared upstream toolkit remains unavailable. The repository adapters and
documented fallback were applied; no upstream rubric certification is claimed.

- Preferences live with existing validated trainer settings, use strict booleans,
  and retain existing defaults for old or malformed saves. Storage failures apply
  the session change and surface the existing Settings save warning.
- Adventure and Safari receive the same preferences through their independent
  controllers. An options object replaces the growing optional positional hook
  arguments without changing the save keys or daily renewal policy.
- The one-time skip action requires the current encounter ID and an introduction
  phase. It only advances presentation to battle. It never changes drafts,
  attempts, rewards or SQL state. Existing phase effects focus Catch afterward.
- Timer cleanup reacts to preference changes. Scoped CSS suppresses transient
  entry/capture visuals while zero-delay timers settle their state. OS reduced
  motion still wins. Field movement and flight behavior are unchanged. Dialogue
  already renders complete text; no unused typewriter preference was introduced.
- Catch skipping remains downstream of successful isolated SQL grading and PC
  commit. Mystery uses the same preference without changing round/reward logic.
- Music off pauses and unloads the media element and clears playback intent.
  Source changes, late play/playing/ended events and area following cannot restart
  disabled music. Re-enabling loads the selected source but requires Play. Track,
  volume, mute, repeat and area-following preferences remain intact. Existing
  quiet-area playback intent is preserved while music is enabled.
- Feature/app boundaries, local assets, offline generation and Electron sandbox
  contracts are retained. No database, ownership schema or migration is needed.

No supported structural finding remains within this scope.

## Verification

Production build passes TypeScript, architecture/runtime-cycle checks across 150
source files, bundled asset checks, Vite and offline generation: 2,202 assets,
revision `1421798b9df00d2d`. Existing chunk-size advisory retained.

Settings screenshots were inspected at desktop 1440×1000 and iPad 820×1180 and
1180×820. The new controls fit without horizontal overflow.

The 36-check browser regression passed 34 checks, covering saved preferences,
invalid/blocked storage, no SQL execution on reload, one-time skips, catch
authority, area/playlist playback, offline audio ranges, default animations,
reduced motion, interrupted catches and editor assistance. Evidence:
`web/test-results/gameplay-settings-regression`.

Two old music test assumptions were corrected: the regional playlist now has
70 entries rather than 26, and short themes such as Evolution (47.20 seconds)
are valid. The catalogue check now seeks within each recording's duration and
allows time proportional to the catalogue size. Native playback, actual seek
progress, offline requests and playlist advancement remain required.

The initial new-test run passed 7/8; a test-clock pause raced the host clock.
Using an explicit clock epoch fixed the test setup; its subsequent regression
passed. Original failure traces and screenshots remain retained.

The focused follow-up passed 3/3: Oak introduction/catch skipping, the separate
Safari park catch controller, legacy music migration, and playback/seek/playlist
advancement across all 70 tracks offline. This completes 37 distinct passing
checks across the two runs. Evidence:
`web/test-results/gameplay-settings-followup`.

Source, test and documentation whitespace checks pass. Verification used an
owned production preview and isolated browser contexts. No packaged Electron
claim is made; the shared renderer was tested in installed Chrome. Earlier
domain/storage evidence is reused for unchanged code. No publication requested.
