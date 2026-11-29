# White-box QA, round 2: issue 221 AC02 (PR 229)

Role: White-box QA, correction round 2, nonauthor. Verdict: **acceptable with minor findings**. No blocker or major defect remains. Round 1's major findings W2-01, W2-03, W2-04 and W2-07 are resolved, and their key mutants are now killed. W2-02 is fixed in the code, but its regression guard is weak (WB3-01). Three minor test-strength defects remain: WB3-01 to WB3-03. I recommend fixing them before merge, but none of them blocks.

## Identities and scope

- Head `4f9aa46da20b3d8b3f3735706142c84d25b172ee` (fix `dbdf27b9`), base `349cc1503b64a92ff3e60706d50b3ec34443ea18`. Round 2 delta `git diff c74a41e2..4f9aa46d`: 15 files, +467/−65.
- Prompts at head:
  - `agents/reviewers/README.md` sha256 `725c8432…a0a8`
  - `agents/reviewers/white-box-qa.md` sha256 `832762ea…596f`
  - These are unchanged from round 1.
- Inputs:
  - Packet `/tmp/iter2/packet-r2.md`, sha256 `6f7b3ccb…6578`.
  - Plan `/tmp/iter2/plan-ac02-v3.md`, sha256 `bb2e79c5…21b2`.
  - Round 1 White-box report `/tmp/review-out/iter2/whitebox.md` (sha256 `bc9f03e9…f44a`), a prior input that the packet named.
  - The author's round record `review/issue-221/2026-11-29-ac02-review-rounds.md` at head. I treated it as a claim to check, not as an oracle.
- I did not read the peer files already in `/tmp/review-out/iter2/round2/` (code.md, exploratory.md, requirements.md).
- Scratch: clone `/tmp/wb3` at head, plus four copies `/tmp/wb3m1`–`/tmp/wb3m4` for parallel mutation runs. Every copy has a clean `git status` after the runs. The repository at `/home/user/oborskyivitalii` was not modified. Nothing was written to GitHub.
- Harness: `/tmp/wbmut3/mut.py`, which is round 1's `mut.py` with the root and file taken as arguments. Mutants: `/tmp/wbmut3/all.json` holds the 61 from round 1 plus 11 new ones in `muts3.json`. Raw results: `/tmp/wbmut3/run-g{1..4}.log`, merged in `all.log`. Baseline logs: `/tmp/wbmut3/base-*.log`.
- Not observed: the automatic `workflow_run` route cannot run on hosted CI before merge, so there was no hosted automatic run, lock tag use or Change admission concurrency.

## Executed tests (unmodified head)

Node v22.23.5 (CI uses 24.19.0). The `GIT_CONFIG_*` and `GIT_ASKPASS` variables were unset. I ran `npm ci --ignore-scripts` in both toolchains.

| Suite | Result |
| --- | --- |
| tests/auto-stage.test.cjs | 15/15 pass |
| tests/prototype-admission.test.cjs | 14/14 pass |
| tests/delivery-admission.test.cjs | 23/23 pass |
| tests/review-flow.test.cjs | 21/21 pass |
| tests/release-controller.test.cjs | 33/33 pass |
| tests/content-delivery.test.cjs | 11/11 pass |
| tests/content-baseline.test.cjs | 14/14 pass |
| `pytest -q tests/test_issue221_acceptance.py` | 5 passed |

## Mutation re-run

- I applied 72 mutants (61 from round 1, 11 new), each one alone, and ran the same suite sets as round 1.
- Totals: 45 killed, 27 survived.
- Round 1 mutants: 40 of 61 are now killed (round 1: 20).
- New mutants: 5 of 11 are killed.

### Per round 1 finding

| Finding | Mutants | Now | Status |
| --- | --- | --- | --- |
| W2-01 declined run cancels admission | N01 (new: drop the `workflow_run` per-run group clause); W19 (run-name number) | N01 killed by static test #13. W19 survives, but it no longer matters for the group. | **Resolved.** The group expression puts automatic runs into `automatic-staging-<run_id>` before any title clause. Declined and cancelled automatic runs therefore cannot cancel the PR's group. `targets()` still rejects them (D02 is killed). |
| W2-02 missing comparison waives staging | W09, W10, N03 (new: pass `null` to `selection` while still calling `comparisonFor`), N04 (new: `comparisonFor` returns null) | N04 killed. **W09, W10 and N03 survive.** | **Fixed in code, guard weak (WB3-01).** |
| W2-03 lock CAS / lost race | L01, L02, L05, L07, L09, L10, L11 | L01 killed (race test #3). L05 killed, but only by a hang. L09 and L10 killed. **L02, L07 and L11 survive.** | **Resolved for the lost race**, which was the major part. The rest is minor (WB3-04). |
| W2-04 target-log binding negatives | S01–S07, S10, N16 (new: attempt not compared) | S01, S02, S03, S04, S06 and S10 killed by test #15. **S05 (several binding lines), S07 (failed target job) and N16 survive.** | **Resolved for the forgery cases** (other PR, head, run, title, `pull_request` event). Two of round 1's proposed negatives were not added (WB3-04). |
| W2-05 consumer attempt rule | D01, D02, D03 | D01 and D02 killed. D03 (ambiguity assert) survives. | **Resolved.** |
| W2-06 workflow `if:` / lock wiring | W01–W08, W11, W13, W15, W16, W18, W20 | W01, W02, W03, W04, W06, W11 and W18 killed. **W05, W07, W08, W13, W15, W16 and W20 survive.** | **Partly resolved. W16 and W07 survive despite tests that claim to cover them (WB3-02, WB3-03).** |
| W2-07 R31-9 guard | W17 | Killed. | **Resolved.** |
| W2-08 eligibility gaps | A01, A02, A08, R01 | All survive. | Accepted as a residual by the author. The reasoning holds: these conditions are defence in depth, and Change admission stays the gate. |
| W2-09 string allow-list | D05, R02, P01, D04, S08 | R02, P01, D04 and S08 killed. D05 survives. | Accepted as a residual. Recovery behaviour is deferred to the AUTO-RUN human gate. |

### New mutants for the round 2 code

| ID | Mutation | Result |
| --- | --- | --- |
| N01 | Drop the automatic-run group clause in change-admission.yml | killed |
| N03 | `target` passes `null` to `selection` (the round 1 defect comes back) | **survived** |
| N04 | `comparisonFor` returns a parsed `null` | killed |
| N06 | Lock `read` retries reduced to 1 | survived |
| N07 | The consecutive-failure counter is never reset | survived |
| N08 | Any failure ends the wait | killed |
| N09 | `gitAuth` does not mask the encoded value | killed |
| N10 | The workflow acquire passes no mask callback (`gitAuth(LOCK_TOKEN)`) | survived |
| N11 | The status comment drops the "lock not taken" branch | survived |
| N15 | Failures never end the wait | killed (slowly, through a 60 s real deadline) |
| N16 | The binding attempt is not compared | survived |

## Findings

### WB3-01: Minor (High confidence). The W2-02 regression guard does not check that the comparison reaches `selection`
- Evidence:
  - The static test (`tests/auto-stage.test.cjs`, "guards around the lock…") only checks two things: the string `comparisonFor(process.env.REVIEW_COMPARISON` is present in the `target` job, and `JSON.parse(process.env.REVIEW_COMPARISON` is absent.
  - Mutant N03 keeps the `comparisonFor` call but passes `null` to `selection`. It survives the whole suite. That mutant is exactly the round 1 defect: a `null` comparison falls back to `routedRepository`, which can waive staging.
  - W09 also survives: a `catch` that sets `{stagingInapplicable:true}`.
- What holds today: the code at head is correct. `site-color-review.yml:229-232` passes the `comparisonFor` result, and a fetch or merge-base exception leaves `plan` null, which `needsStaging` treats as stage. So this is a missing guard, not a live defect.
- Protected invariant: R3-6, "any comparison error stages".
- AC impact: AC02.
- Treatment:
  - Assert the data flow itself, for example `/selection\(process\.cwd\(\),base,pr\.head\.sha,comparison\)/` together with the `const comparison=…comparisonFor(` assignment.
  - Assert that the `catch` does not assign `plan`.

### WB3-02: Minor (High confidence). The lock job timeout assertion matches 700
- Evidence: the test asserts `assert.match(take, /timeout-minutes: 70/)`. The regex is unanchored, so mutant W16 (`timeout-minutes: 700`) survives.
- Why it matters: the round record lists "lock job timeout" as statically tested. R3/D-B bounds the lock wait at 60 minutes inside a 70-minute job, so that a waiting run cannot hold the per-PR queue far longer.
- AC impact: AC02 (D-B liveness).
- Treatment: anchor the pattern, `/\n {4}timeout-minutes: 70\n/`.

### WB3-03: Minor (Medium confidence). The pre-deploy holder check can be disabled without a test failing
- Evidence: the test only checks the order of the text in `promote`: the step name, then `lock.assertHeld`, then `- id: deploy`. Mutant W07 adds `if: false` to the "Confirm this attempt holds the staging alias lock before promotion" step, and it survives.
- Contrast: the rollback path is guarded, because the test asserts `steps.rollback-lock.outcome == 'success'` on the rollback step (W06 is killed).
- Why it matters: the round record lists "the holder checks before deploy and rollback" as statically tested. Without the pre-deploy check, a run that lost the lock (stolen as stale after a long smoke or full stage) would deploy over another PR's staging.
- AC impact: AC02 (D-B serialization).
- Treatment:
  - Assert that the pre-deploy step has no `if:`, or an `if:` that cannot be false while `deploy` runs.
  - Alternatively, give it an `id` and gate `deploy` on its outcome, as the rollback path does.

### WB3-04: Minor / Info. Remaining unguarded branches, listed for the record
- Lock (`tools/staging/lock.cjs`):
  - L02: release uses `--force`, so a steal that races the release is overwritten.
  - L07: no re-read after the push.
  - L11: `headCurrent` ignores a closed PR.
  - N06: the read retry count is untested.
  - N07: the failure counter is not checked for reset. With the reset removed, three transient errors spread across a long wait end it.
  - L05 is killed only by a test hang. With the mutation, the "after two hours" acquire loops forever because its clock is frozen. CI would surface this as a job timeout, not as an assertion failure. A finite `deadlineMs` with an advancing clock would turn it into a failing assertion.
- Evidence binding (`tools/staging/admission.cjs`):
  - S05: more than one binding line.
  - S07: a failed or duplicated target job.
  - N16: the attempt is not compared.
  - Round 1 proposed all three, and none was added.
- Workflow:
  - N10: the workflow call sites could drop `core.setSecret`. The `gitAuth` unit test only proves the helper masks when it is given a callback.
  - N11: the new "lock not taken" status message is untested.
  - Also unguarded: W05, W08, W13, W15 and W20.
- Message accuracy (source analysis): the "lock not taken (the head moved or another deploy held it)" status also appears when `deploy-lock` fails for other reasons, such as three consecutive git or API errors, a lost race or a runner failure. That makes it slightly misleading, but harmless. The "post /stage to retry" advice remains correct.
- AC impact: AC02. None of these is a live defect found by execution.

## New code examined, no defect found
- Change admission group:
  - `github.event.workflow_run.event == 'workflow_run'` is true only for automatic staging runs. The four triggering workflows run on `pull_request`, and `/stage` runs on `issue_comment`.
  - A `workflow_dispatch` event has no `workflow_run` payload, so it falls through to the existing clauses.
  - Accepted automatic runs now admit in their own group. They no longer supersede a concurrent PR-group admission, but they run long after it, and `latestStage` selects the newest attempt either way. I found no harmful interleaving by source analysis. Hosted behaviour was not observed.
- `comparisonFor`:
  - Undefined, empty, `null` and malformed input all give a `failed` report (test #6).
  - An object that is not a valid report makes `output-digest.validate` throw inside the `try`, which leaves `plan` null, so the head stages.
  - A git failure before the comparison also stages.
- Lock:
  - The lost-race test passes on the unmodified head and kills `--force` (L01).
  - A recent unreadable holder is waited out and taken over after 2 h (plan 3.1).
  - A transient error is absorbed, and three consecutive errors propagate (N08 and N15 killed).
  - `runCompleted` returns true for 404 and for a completed run, false for an in-progress run, and rethrows a 500.
  - The encoded basic-auth value is masked through the callback.
- The attempt rule is now exercised in both consumers. D01 and D02 are killed: a newer declined automatic run is ignored, and a started-then-failed one supersedes.
- The acceptance policy adds the AUTO-RUN and AUTO-RESIDUAL human gates. The Python acceptance test passes.

## Limits
- No hosted run of the automatic route, of the lock tag, or of Change admission concurrency.
- Node 22, not 24.19.0.
- As in round 1, pages-delivery and publication-records were not run for each mutant.
- The four mutation copies ran in parallel. Three hang-type kills (L05, L08, L12) hit the 180 s auto-stage timeout. On the unmodified head the same suite passed in normal time.
- The proposed tests above were not written or executed.
