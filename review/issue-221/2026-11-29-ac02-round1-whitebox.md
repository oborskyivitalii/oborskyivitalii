# White-box QA — issue 221 iteration 2, AC02 (PR 229)

Role: White-box QA, first judgment, nonauthor. Verdict: **changes required**.

## Identities and scope

- Candidate: `c74a41e27f34519f871a9d5b800e734167989dee` (impl `fbff629b`), base `349cc1503b64a92ff3e60706d50b3ec34443ea18`; diff `git diff 349cc150..c74a41e2` (22 files, +1155/−113).
- Prompts: `agents/reviewers/white-box-qa.md` sha256 `832762ea…596f`, `agents/reviewers/README.md` sha256 `725c8432…a0a8`. Packet `/tmp/iter2/packet.md` sha256 `b074bfd7…7621`; plan `/tmp/iter2/plan-ac02-v3.md` sha256 `bb2e79c5…21eb21` (Revision 3 and 3.1 are the basis).
- Scratch clones: `/tmp/wb2` (head, used for the mutation runs, restored clean afterwards, `git status` empty), `/tmp/wb2base` (base), `/tmp/wb2race` (head, race probe). The repository at `/home/user/oborskyivitalii` was not modified. Nothing was written to GitHub.
- Harness and raw logs: `/tmp/wbmut/mut.py`, `/tmp/wbmut/gen.py`, `/tmp/wbmut/gen2.py`, mutation definitions `/tmp/wbmut/muts.json` and `/tmp/wbmut/muts2.json`, results `/tmp/wbmut/run1.log` and `/tmp/wbmut/run2.log`, race probe `/tmp/wbmut/race.cjs`.
- A file named `whitebox.md` dated 2026-11-28 18:20 was already in this directory. I did not read it. I renamed it to `whitebox.prior-2026-11-28T18-20.md` so that it is kept unchanged. I did not read the peer outputs in this directory.
- Read-only GitHub observation: PR 229 is a Draft at `c74a41e2`. Its Site basic checks, navigation and issue acceptance runs were `skipped`, and Site preview PR #229 passed. The `workflow_run` route only runs from main, so I observed no hosted automatic run, lock use or Change admission interaction.

## Executed tests (unmodified head)

Environment: Node v22.23.5 (CI pins 24.19.0), Python 3. The `GIT_CONFIG_*`/`GIT_ASKPASS` variables were unset. I ran `npm ci --ignore-scripts` in `tools/publishing/toolchain` and `tools/quality/toolchain`.

| Command | Result |
| --- | --- |
| `node --test tests/auto-stage.test.cjs` | 8/8 pass |
| `node --test tests/prototype-admission.test.cjs` | 14/14 pass |
| `node --test tests/release-controller.test.cjs` | 33/33 fail before toolchain install ("Publisher dependencies are missing"), 33/33 pass after it (132 s) |
| `node --test tests/delivery-admission.test.cjs` | run alone before the toolchain install: 22/23, #23 "protected workflow guide admission…" failed; base `349cc150` fails the same way under the same conditions, so it predates this change; after the install it passed inside the combined run |
| Combined: auto-stage, prototype-admission, release-controller, delivery-admission, review-flow, pages-delivery, delivery-observation, publication-records, content-delivery, content-baseline | 237/237 pass (4 min 22 s) |
| `python3 -m pytest -q tests/test_issue221_acceptance.py` | 5 passed (48 s) |

## Obligation → test map (R3-12, R31, AC02 text)

| Obligation | Test in the diff | Assessment |
| --- | --- | --- |
| Lock acquire / contend / timeout / release-only-own / re-run attempt does not hold | auto-stage #1, #2 | Covered. The acquire, contend, release and attempt checks kill their mutants (L03, L04, L13, L08, L12). |
| Lock steal-stale | #1 (`isStale` stub) | Partly covered: the CAS lease is never exercised (L01 and L02 survive) |
| Lock **lost race** | none | **Missing** (W2-03) |
| Unreadable holder >2 h is stale | none (only the recent case) | Missing (L05 survives) |
| `runCompleted`, `headCurrent`, `gitAuth`, `holderOf` | none | Untested (L09, L10, L11 survive) |
| site-staging.yml off while `SITE_PR_STAGING_ENABLED` (R31-9) | `doesNotMatch(legacy, /workflow_run:/)` | Weak: the guard in `site-checks.yml` can be removed (W17 survives) |
| Recovery after an automatic promotion | static regex on allow-lists only | No behavioural test. Some allow-list mutants are killed by the regex (R02, P01, D04, S08), but D05 survives because the same string appears more than once in the file |
| One-title mapping in Change admission group | none new | Missing; run-name mutant W19 survives; see W2-01 |
| Attempt rule: jobless, target-failed, in-progress | `automaticAttempt` unit (#6) | Only the helper is tested. Removing it from `latestStage` (D01) or from `targets()` (D02) survives |
| Failed head not restaged automatically | #4 (`earlierAttempt`) | Covered (A09 and A03–A05 are killed) |
| Comparison failure → stage | `needsStaging(null)` unit only | The workflow path is untested (W09, W10 survive) and it is defective (W2-02) |
| Declined run writes no comment | none | Missing (W03 survives) |
| Eligibility conditions | #3 | Mostly covered; base-repo check (A01) and check-name filter (A02) survive |
| Forged `Staging admission` check does not lead to Change admission (AC02 text, P2-08 target-log binding) | fixtures updated only to pass | **Missing** (W2-04): S01–S07 and S10 survive, including removing the binding completely (S06) |
| Static: no secret or write token for candidate code; event fields only through env; no cache | #7 | Partly covered. W12 and W14 are killed; the per-job `if:` and persist-credentials changes (W01–W08, W11, W13, W15, W16, W18, W20) survive |
| Stale head before and during deploy, two PRs | lease/lock helpers | Not tested through the workflow; `headCurrent` is untested and target's `flow.lease` removal (W11) survives |

## Mutation results

61 mutants, each applied to `/tmp/wb2` and run against the relevant suites (`SUITES` in `mut.py`). Workflow mutants ran auto-stage, review-flow, content-delivery, content-baseline and the issue 221 Python test; pages-delivery and publication-records were not rerun per mutant because of their run time. **20 killed, 41 survived.**

Killed: A03, A04, A05, A06, A07, A09, A10, L03, L04, L06, L08 (hang/timeout), L12 (hang/timeout), L13, S09, W12, W14, and four that only a static string regex catches: D04, S08, R02, P01.

Survived, with the mutation applied:

- auto-stage.cjs: A01 drops the `pr.base.repo` check; A02 drops the `item.name` filter in `earlierAttempt`; A08 changes `=== true` to a truthy test (near-equivalent).
- lock.cjs:
  - L01: acquire and steal use `--force` instead of `--force-with-lease` (the CAS).
  - L02: release uses `--force`.
  - L05: an old unreadable holder is never stale.
  - L07: no re-read after the push (lost acknowledgement).
  - L09: `runCompleted` treats 404 as not stale.
  - L10: `runCompleted` is always stale.
  - L11: `headCurrent` ignores a closed PR.
- delivery-admission.cjs: D01 removes the attempt rule from `latestStage`; D02 removes it from `targets()`; D03 removes the ambiguity assert; D05 makes `stageIdentity` reject `workflow_run`.
- admission.cjs `stagingEvidence`/`targetBinding`:
  - S01: the binding run and attempt are not compared.
  - S02: the binding PR is not compared.
  - S03: the binding source is not compared.
  - S04: `display_title` is not checked.
  - S05: several binding lines are accepted.
  - S06: the target-log binding is removed completely.
  - S07: the target job's conclusion is not checked.
  - S10: an unbound run throws instead of being skipped.
- review-flow.cjs: R01 removes the owner `triggering_actor` assert in `controller()`.
- Workflows:
  - W01: `deploy-unlock` loses `always()`.
  - W02: `deploy-lock` ignores `mode == staging`.
  - W03: a declined run writes the status comment.
  - W04: `target` ignores `eligible`.
  - W05: the `auto` job runs on every event.
  - W06: rollback runs without the lock check.
  - W07: the pre-deploy `assertHeld` step is disabled.
  - W08: the auto group is shared with `site-pr-staging`.
  - W09: a comparison error waives staging.
  - W10: staging is never waived.
  - W11: the target head lease is removed.
  - W13: `auto-output` runs with `if: always()`.
  - W15: the lock holder is bound to the triggering head.
  - W16: the lock job timeout is 700 minutes.
  - W17: the `SITE_PR_STAGING_ENABLED` guard on the legacy staging path is removed.
  - W18: the lock checkout persists credentials.
  - W19: run-name loses the automatic PR number.
  - W20: `begin-admission` runs for declined runs.

## Findings

### W2-01 — Major (High): declined automatic runs cancel in-flight Change admission for the same PR
- Evidence: `.github/workflows/change-admission.yml` is unchanged in this diff. It runs on every completed `Site PR preview and staging` run. Its group is keyed by `display_title` when the run is main-owned, not from `pull_request`, owner-triggered and `conclusion != 'skipped'`, and it sets `cancel-in-progress: true`.
- How a declined run gets there: each of the three PR workflow completions now starts an automatic staging run. Most of these decline. A declined run has a successful `auto` job, so its conclusion is `success`, not `skipped`, and its title is `Site staging PR #N`. It therefore lands in the group `change-admission-Site staging PR #N`. That is the same group the PR-workflow completion uses (`format('Site staging PR #{0}', pull_requests[0].number)`), so the declined run cancels the Change admission already running there.
- What the replacement run does: it calls `targets()`, which asserts `automaticAttempt(jobs)` ('declined automatic staging run'). The assert throws, the run logs a notice and admits nothing. A cancelled issuer can also leave its in-progress `Staging admission` check open.
- Most exposed case: a PR whose output is unchanged. Its final automatic run declines in `target` after the ~15-minute `auto-output` build, at about the time the parallel Change admission reaches its issuer, so the Change admission can be cancelled and nothing is admitted. Pending runs that GitHub replaces in `site-auto-stage-N` (conclusion `cancelled`) have the same effect.
- The plan rules this out: R3-4 says runs that are not attempts are ignored by the "Change admission group", and R3-12 requires a test for this. No test exists (W19 survives; `test_issue221_acceptance` only checks the old group terms).
- Source analysis, not a hosted observation.
- AC impact: AC02 (and AC03 liveness).
- Treatment:
  - Exclude runs that are not attempts from the trusted-title clause of the group. For example, key the trusted title on a run conclusion other than `success`/`skipped` for declined runs, give declined runs a different title, or give runs that end without `begin-admission` their own `run_id` group.
  - Add a test of the group expression for declined and cancelled automatic runs.

### W2-02 — Major (High): a missing comparison waives staging (R3-6 violated)
- Evidence: in `target` (site-color-review.yml) the code is `JSON.parse(process.env.REVIEW_COMPARISON||'null')` followed by `selection(root, base, head, comparison)`. In `selection` (`tools/quality/delivery-observation.cjs:210-212`), a `null` comparison falls back to `routedRepository`, the older technical route, and that route can set `stagingInapplicable: true`.
- What the fallback covers: in `auto-output`, the `failed` report is written only when the `compare` command fails. It does not cover a checkout, setup-node, pip or `merge-base` failure, a job timeout or runner loss. `target` still runs because of `always() && !cancelled()`.
- Measured with real history in `/tmp/wb2race`: for `3b7ba82c` and `397f2764` (parent → commit), `selection(...,null).stagingInapplicable` is `true` and `selection(...,failedReport)` is `false`. So a missing comparison waives staging where a failed one stages.
- Tests: `needsStaging` only treats a missing *plan* as "stage". Mutants W09 and W10 survive.
- Change admission remains the gate, so this is not a trust bypass. It does produce the "staging required: post /stage" residual outside comparison errors, and it contradicts the guide's "any comparison error stages".
- AC impact: AC02.
- Treatment:
  - In `target`, stage when `needs.auto-output.result != 'success'` or when the comparison output is empty or invalid; or pass the `failed` report.
  - Add a workflow-level static or unit test.

### W2-03 — Major (Medium): the lock's compare-and-swap is never exercised (no lost-race test)
- Evidence: L01 (`--force` instead of `--force-with-lease` on acquire and steal) and L02 (unleased release) survive. R3-12 lists "lost-race".
- Probe `/tmp/wbmut/race.cjs`: run 1 holds a stale lock; B's stale check triggers C, which steals first; then B pushes with the old lease.
  - Head: C holds, B gets `{acquired:false}`. Correct.
  - L01 mutant: C returned `acquired:true`, then B overwrote it and also got `acquired:true`. Both believed they held the lock.
- L07 (no re-read after the push) also survives.
- AC impact: AC02 (D-B serialization).
- Treatment: add the race probe, or an equivalent, as a test. Add cases for the old unreadable holder (L05) and for `runCompleted` 404/in-progress (L09, L10).

### W2-04 — Major (Medium): the target-log binding in `stagingEvidence` has no negative test
- Evidence: S01, S02, S03, S06 and S10 survive. With S06 the binding is removed completely and the whole suite still passes. The fixtures in prototype-admission and release-controller were only extended so that the positive path passes.
- AC02's test list requires "a forged `Staging admission` check from a branch workflow that does not lead to Change admission". P2-08 says a candidate-created check naming another PR's run is skipped. Neither is tested: there is no case where a newer forged check names another PR's green run, or names a run whose log binds another source, attempt or run.
- AC impact: AC02 (and AC03 trust).
- Treatment: add negative cases to `stagedPRFixture`:
  - a forged newer check naming PR M's run;
  - a binding with the wrong source, attempt or run;
  - two binding lines;
  - a failed target job;
  - the skip-then-older-bound-run order, asserting the newest *bound* run decides.

### W2-05 — Minor: consumer-level attempt rule untested
- Evidence: D01 (`latestStage`) and D02 (`targets()`) survive. R3-4 requires every consumer to ignore runs that are not attempts, and R3-12 asks for jobless, target-failed and in-progress cases. Only the `automaticAttempt` helper is unit-tested.
- AC impact: AC02.
- Treatment: add `latestStage` and `targets()` cases with a declined automatic run that is newer than a green `/stage` run.

### W2-06 — Minor: workflow `if:` conditions and lock-step wiring are largely unguarded
- Evidence: W01–W08, W11, W13, W15, W16 and W18 survive. This includes:
  - the declined-comment rule (W03; R3-8 lists this as a test);
  - `deploy-unlock` `always()` (W01, which would leak the lock after a failed promote);
  - the pre-deploy and pre-rollback `assertHeld` steps (W07, W06);
  - `target`'s eligibility gate (W04) and head lease (W11);
  - persist-credentials on the lock checkouts (W18; R31-4 asks for it on every checkout);
  - the 60-minute lock timeout and 70-minute job timeout (W16).
- The static policy test (#7) checks permissions and secrets only.
- AC impact: AC02.
- Treatment: extend the static test with per-job `if:` and step assertions for these invariants.

### W2-07 — Minor: R31-9 static check does not test what it claims
- Evidence: `assert.doesNotMatch(site-staging.yml, /workflow_run:/)` is trivially true for a `workflow_call` workflow. Removing `vars.SITE_PR_STAGING_ENABLED != 'true'` from the `staging` job in `site-checks.yml` (W17) survives.
- AC impact: AC02 (R31-9).
- Treatment: assert the guard in the caller in `site-checks.yml`.

### W2-08 — Minor: eligibility and attempt gaps
- A01: no test for `base.repo` being a different repository.
- A02: no test for the name filter in `earlierAttempt`.
- R01: no test for the owner `triggering_actor` assert in `controller()` (the R3-9 actor rule).
- Also by source analysis: `earlierAttempt` is evaluated only in `auto`, so an owner `/stage` started during the ~15-minute `auto-output` window, which runs in a different concurrency group, is not seen. `target` does not recheck it. That allows two attempts on one head; the lock still serializes them. Low risk; add a recheck in `target` or record it as a residual.
- AC impact: AC02.

### W2-09 — Info: the static allow-list test is string-based
- R02, P01, D04 and S08 are killed only by a regex that requires the literal triple to appear. D05 survives because the triple appears several times in `delivery-admission.cjs`.
- There is no behavioural test for recovery after an automatic promotion (`findRecovery`, `stagingRun` and `firstFailedPublication` with `event: 'workflow_run'`), which R3-12 lists.

## Examined, no finding
- Lock basics on a real bare remote all behave as intended: exclusivity, idempotent re-acquire, holder-only release, re-run attempt not holding, head-moved exit, timeout and the unreadable recent holder (L03, L04, L06, L08, L12, L13 killed).
- Lost-race behaviour on the unmodified head is correct (race probe).
- The eligibility decline paths for event, conclusion, actor, fork, Draft, closed PR, non-owner author, a missing PR and any red check are tested.
- `earlierAttempt` excludes Change admission's own `change-admission/...` external id and foreign apps.
- The automatic route gives no `contents: write` token or secret to any job other than the two lock jobs, and those check out only `github.sha` (W12 and W14 killed).

## Limits
- No hosted run of the `workflow_run` route, the lock tag on GitHub, or Change admission concurrency was observed. W2-01 is source analysis of the GitHub concurrency semantics.
- The tests ran on Node 22 rather than the CI's 24.19.0.
- pages-delivery and publication-records were not rerun per workflow mutant.
- Proposed tests above were not executed, apart from the race probe.
