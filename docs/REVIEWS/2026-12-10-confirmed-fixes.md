# Confirmed flow and offline fixes

December 10, 2026. User selected confirmed fixes Q1–Q3. Backup/restore, Misty,
Sinnoh expansion, profiling and Windows release preparation remain queued.

## Structural review

The shared toolkit is unavailable in both installed skill locations. Applied the
repository engineering, structural review and verification adapters using the
fallback documented in AGENT_SKILLS.md; no upstream rubric certification is claimed.
Reviewed the actual implementation diff and its consumers.

- `adventureChapter` explicitly returns no chapter for Sinnoh. Every consumer
  handles that result: no borrowed objectives, task, route, badge list or Hall of
  Fame. Regional travel still owns bookmarks. The global saved Adventure choice,
  completed milestones and PC ownership are preserved; returning to a supported
  region resumes its chapter. Sinnoh encounters use field notes and allow field
  exploration. No chapter, progression migration or reward IDs were invented.
- Route 1 objective text acknowledges arrival. Rival/Brock prompts use the same
  overlay and map-focus pattern as research dialogue. Escape stops propagation,
  closes the prompt and returns keyboard control; touch can reopen it.
- Battle `draft` remains manual text. Additive optional `lastAssistedSql` is
  bounded/validated and survives the existing save/reducer path. Assisted and
  manual actions still share the worker/grader and one-turn reducer. Research,
  invalid SQL, Stop and reload never take a turn. Existing stale ID/turn guards,
  won-state outbox, atomic victory receipts and ownership checks stay intact.
  The inspected command wraps in its own disclosure beside the manual editor.
- Single-cell research values remain neutral. Legal action strings still work
  with arbitrary aliases. Explicit invalid action results receive feedback;
  query-only execution and multi-statement restrictions remain unchanged.
- Offline status tracks registration, worker activation and page control. An
  activated registration without control asks for reload rather than promising
  offline access. Waiting updates and failed initial downloads have distinct
  states; a failed update leaves the usable active version available. Listener
  cleanup covers controller, registration, individual workers and disposal before
  registration resolves. The desktop protocol keeps its existing local status.
- The generated service worker, cache/version logic, deployment-scoped cleanup,
  collection/store versions, practice snapshots and Electron sandbox are unchanged.
  Worker version/fault/claim injection exists only in the isolated test server.

The offline lifecycle follows the primary API contracts for
[page control](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/controller),
[claiming clients](https://developer.mozilla.org/en-US/docs/Web/API/Clients/claim)
and the [Service Worker specification](https://w3c.github.io/ServiceWorker/).

## Verification

Production build passes TypeScript, architecture/runtime cycles (156 source
files), bundled asset/provenance checks and offline generation: 2,348 assets,
revision `bc76bcfea2a9d4e3`. The existing bundle-size advisory remains.

The first focused run passed all 13 engine checks and 10 of 11 browser cases
under `web/test-results/confirmed-fixes-focused`. The run covers all starter engine paths. Its six battle browser cases include
actual Oak → rival → forest → Brock walking, research,
illegal/destructive SQL, Stop, reload, failed reward save/retry and deduplication.
The three new desktop/tablet cases verify Escape/map focus, neutral scalar
research, preserved manual text and separate Assisted SQL through style changes
and reload. Inspected desktop Sinnoh and tablet battle/editor screenshots.

One waiting-update offline reload initially failed with `net::ERR_FAILED` despite
the old cache being present. Its failure trace is retained. A diagnostic rerun
and three repeats pass under `confirmed-fixes-offline-diagnostic` and
`confirmed-fixes-offline-repeat`; cache snapshots show both complete versions
and the activated controller. This does not establish the initial failure's
cause or claim to fix it. No speculative cache deletion/activation change was
made. Keep this observation for follow-up if it recurs.

Two older Sinnoh atlas tests assumed Free Roam on a fresh profile. Their travel
buttons were correctly locked by the already-existing Adventure default. The
fixtures now explicitly seed Free Roam; dedicated tutorial and adventure-flow
cases retain coverage of new-player defaults and regional story continuity.

The broader command ran all engine tests plus browser `adventure`,
`adventure-flow`, `tutorial`, `safari-park`, `research-assisted`, `sinnoh` and
`offline` cases. It finished with 227 passes (all 197 engine checks and 30 browser
cases) and the two fixture failures described above. Evidence:
`web/test-results/confirmed-fixes-regression`.

After correcting only those test fixtures, the final command passes all nine:

```powershell
npx.cmd playwright test tests/browser/sinnoh.spec.ts tests/browser/offline.spec.ts tests/browser/trainer-battle.spec.ts:169 --reporter=line --output=test-results/confirmed-fixes-final --trace on
```

This rechecks all Sinnoh browser cases, all three offline cases and the three
new battle draft/focus cases against the final production build. Traces and
screenshots are retained in `web/test-results/confirmed-fixes-final`. Inspected
the final tablet editor/Assisted SQL disclosure. Across these runs, all 197
engine checks and 38 distinct relevant browser cases have passing evidence;
unchanged battle walking/reward behavior reuses the first focused run. The
waiting-update reload has six subsequent passes, including the final run;
its first failure remains an unresolved watch item rather than a claimed fix.

Documentation references and `git diff --check` pass. The public gallery remains
18 images, with no changes. Browser contexts/profiles and preview servers are
owned by verification; no live profile or packaged Electron verification is
claimed. No commit, push or release was performed.
