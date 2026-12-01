# White-box QA: PR 241, issue 221 AC04 part 2, review round 9

- Role: White-box QA (fresh, independent execution, first judgment for round 9)
- Repository: /home/user/oborskyivitalii, branch work/issue-221-drift
- Candidate: HEAD 57a2e1e609804b23b4b76dba2a9492b2e19a999f; delta reviewed 0e051b10b3b2cb220340d8186d73db807066e809..57a2e1e6
- Prompts: agents/reviewers/white-box-qa.md, agents/reviewers/README.md (read at HEAD)
- Environment: node v22.23.5, Linux. Temporary mutations only. Every mutated file was restored with `git checkout --`. At the end `git status --short` and `git diff --stat` were both empty and HEAD was unchanged.
- Raw logs: /tmp/r9/wb/*.log. Mutation driver: /tmp/r9/wb/mut.py

## Verdict: ACCEPT (no blocking findings)

The new tests pin the changed behaviour. 16 of 18 mutations were killed. The two that survived are low-severity gaps (WB9-1, WB9-2). Neither is a defect in the candidate, and neither blocks AC04.

## Source examined

- tools/staging/admission.cjs: `controller()` is now async and calls `flow.controllerInHistory` (the controller must be in main history: compare `<sha>...main` returns ahead or identical). It used to call the strict `flow.controller`, which required the exact main tip. Both callers, `beginMergeAdmission` and `publishMergeAdmission`, await it.
- tools/staging/review-flow.cjs: `latestRecovery` now returns `{finished, error}` in two cases instead of asserting: a failed mirror-recovery, or an expired or missing recovery artifact. `findRecovery` keeps the candidate with the strictly newest `finished` across the two writers (`workflow`, `mainWorkflow`, in that order) and raises only that candidate's error.
- Workflow callers: site-color-review.yml lines 306, 731, 980, 1024 and 1163, and site-main-restage.yml line 582. They are consistent with the new signatures and all of them await.

## Baseline (unmutated HEAD)

| Command | Result |
| --- | --- |
| node --test tests/prototype-admission.test.cjs | exit 0, 15/15 pass |
| node --test tests/review-flow.test.cjs | exit 0, 22/22 pass |
| node --test tests/main-restage.test.cjs tests/content-baseline.test.cjs | exit 0, 82/82 pass, 22 s |
| node --test --test-name-pattern=WB4-3 tests/main-restage.test.cjs | exit 0, about 3.4 s |

## Mutation results (risk to check matrix)

| ID | Fault injected | Test run | Outcome | Test that killed it |
| --- | --- | --- | --- | --- |
| M1 | begin uses the strict controller (exact main tip); publish unchanged | prototype-admission | KILLED | 'merge admission accepts a controller that main has moved past, not one off main' |
| M2 | publish uses the strict controller; begin unchanged | prototype-admission | KILLED | same |
| M3 | both revert to strict `flow.controller` | prototype-admission | KILLED | same |
| M4 | history mode with no main-history compare (any controller accepted) | prototype-admission | KILLED | same (the diverged and behind cases must reject) |
| M15 | `inMainHistory` accepts behind (`status !== 'diverged'`) | review-flow + admission | KILLED | same (behind case) |
| M5 | expired artifact asserted eagerly again in `latestRecovery` | review-flow + admission | KILLED | 'recovery: an obsolete writer ...' |
| M6 | failed mirror-recovery asserted eagerly again | review-flow + admission | KILLED | same |
| M7 | `>=` instead of `>` in newest-first selection | review-flow + admission | **SURVIVED** | none (WB9-1) |
| M8 | first writer wins (no comparison) | review-flow + admission | KILLED | 'recovery: an obsolete writer ...' |
| M9 | last writer wins (no comparison) | review-flow + admission | KILLED | same |
| M10 | oldest wins (`<`) | review-flow + admission | KILLED | same |
| M11 | `findRecovery` ignores the error and returns undefined | review-flow + admission | KILLED | the new test and 'recovery uses only actual successful main promotions ...' |
| M12 | an errored run is skipped (`continue`), so an older run of the same writer is used | review-flow + admission | KILLED | both of the tests above |
| M13 | an errored candidate gets `finished: 0` (cannot win) | review-flow + admission | KILLED | 'recovery: an obsolete writer ...' |
| M16 | output-digest `build` ignores `--timeout-seconds` | WB4-3 | KILLED (32 s) | WB4-3: reason was 'artifact.cjs failed: Publisher dependencies are missing ...' |
| M18 | `--timeout-seconds` read as minutes | WB4-3 | KILLED (33 s) | WB4-3 (reason and durationMs) |
| M17 | the limit applies to the npm step only; artifact.cjs keeps its 3 min default | WB4-3 | **SURVIVED** | none (WB9-2) |

## WB4-3 determinism

- The stand-in `npm` is `#!/bin/sh\nexec sleep 30`. Because of `exec`, the 1 s spawnSync limit kills the sleep itself, so no grandchild holds the pipes open. The test has no dependency on the npm cache, the network or Python: the run times out at the npm step, before the media toolchain or artifact.cjs is reached.
- Runs with a bare python3.12 first on PATH (`/tmp/py312bin/python3 -> /usr/bin/python3.12`): 3 of 3 pass (3.4 to 3.6 s).
- Runs with an empty `npm_config_cache` and a bogus `SITE_MEDIA_PYTHON=/nonexistent`, plus the bare python3.12: 2 of 2 pass.
- Runs of 4 parallel copies (load): 4 of 4 pass.
- The exact-reason assertion (`'npm timed out after 1000 ms'`) and `durationMs < 30000` together tell the limit firing apart from npm finishing normally. M16 and M18 show this.
- The test removes its own worktree. No new `git worktree` entries were left. The pre-existing /tmp worktrees are not from this run.

## Findings

### WB9-1 (Low): the tie between the two recovery writers is not pinned
- Evidence: M7 (`candidate.finished >= best.finished`) survives all of review-flow and prototype-admission.
- Mechanism: when both writers' newest promotions have equal `completed_at` (GitHub gives second precision), or both lack `completed_at` (both 0), `>` keeps the PR staging writer (it comes first in `recoveryWorkflows`), while `>=` picks the main restage. If one of the tied candidates carries an error, the mutation decides whether staging is blocked.
- Likelihood: low. Both promote jobs share the `author-cloudflare-staging-alias` concurrency group, so promotions run one after another. A same-second finish is unlikely but possible, and the missing-timestamp fallback makes it more likely.
- AC impact: AC04 recovery selection is deterministic but the tie rule is undocumented and unpinned. Not blocking.
- Treatment (optional): add one tie case to the new review-flow test that asserts the intended winner, or document the tie rule next to `findRecovery`.

### WB9-2 (Low): after the stand-in change, WB4-3 no longer reaches the artifact build step
- Evidence: M17 (artifact.cjs run without `timeout`) survives WB4-3. The stand-in npm always uses up the limit, so the second `run()` call in `buildAt` is never reached.
- Mechanism: the limit reaches artifact.cjs only because both `run()` calls share the same `timeout` variable in buildAt (tools/quality/output-digest.cjs, around lines 92-99). This is source inspection, not a dynamic check.
- AC impact: 'the --timeout-seconds limit bounds the build' is pinned dynamically for the npm step only. The trade-off is acceptable: the earlier version of the test was flaky in CI. Not blocking.
- Treatment (optional): a second deterministic case where the stand-in npm exits 0 at once. This needs a way to make the artifact build slow without a real toolchain, which is not easy because artifact.cjs runs through `process.execPath`. Otherwise record it as a known limit.

### Informational (outside the delta, no action for this PR)
- The output-digest `build` command never removes the mkdtemp `output-digest-*` directory it creates (buildAt removes only its contents). 645 empty directories were in /tmp on this machine. This was there before the delta.
- When a mirror-recovery succeeds, `latestRecovery` skips (`continue`s) past that run to an older one. This was there before the delta and was not re-assessed.

## Examined risks with no findings
- Admission begin and publish both go through main-history admission: each one alone is pinned (M1, M2). The compare base is exactly `<controller>...main`, checked through `bases` deepEqual, and no candidate head is compared.
- Rejection when the controller is off main (diverged or behind) at both begin and publish, with no check-run writes (`api.writes.length === 0`).
- Lazy error raising: the error comes only from the newest candidate. Eager raising (M5, M6), skipping errored runs (M12), demoting errored runs (M13), ignoring errors (M11) and every selection-order change except the tie (M8, M9, M10) are all killed.
- WB4-3 is stable regardless of the npm cache, the Python interpreter, SITE_MEDIA_PYTHON and parallel load.

## Gaps and limits
- No GitHub Actions run was executed. Workflow integration was checked by source inspection of the call sites only.
- Mutation testing was manual and bounded (18 hand-written mutants). It is not a coverage measurement.
