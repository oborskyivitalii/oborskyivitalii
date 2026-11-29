# Issue 221 iteration 2 — Requirements & Acceptance final review (AC02)

Role: independent nonauthor Requirements & Acceptance Reviewer (agents/reviewers/requirements-acceptance.md), final phase.
Inspected: base `349cc1503b64a92ff3e60706d50b3ec34443ea18`, head `c74a41e27f34519f871a9d5b800e734167989dee` (implementation `fbff629b`; `b1c76739`/`c74a41e2` add and remove pinned reports only). Diff `349cc150..c74a41e2` (22 files).
Sources: packet `/tmp/iter2/packet.md`; issue 221 body and all comments (gh api GET, 2026-11-29), including the 13:53 (D-A, D-B, P2-02 clarification) and 14:02 (implementation limits) comments; plan `/tmp/iter2/plan-ac02-v3.md` (revision 3 and 3.1 override); PR 229 body (gh api GET; Draft, head `c74a41e2`); `.github/acceptance/issue-221.json` at head.
I did not read the prior requirements reports' conclusions or any peer output for this pass.

Checks I ran (scratch clone `/tmp/r2-clone`, git env unset):
- `node --test tests/auto-stage.test.cjs`: 8/8 pass.
- `python3 -m unittest test_issue221_acceptance`: `test_automatic_staging` (AUTOSTAGE) passes. `test_automatic_change_admission` fails here, because the local environment has Node 22 and no `tools/publishing/toolchain/node_modules` (unified). The delivery/prototype/release node suites give the same 36 pass / 34 fail at the base, so the failures come from the environment, not from this change. I could not reproduce the PR's "245/245" claim in this environment, and nothing I saw contradicts it.
- `check_ri_ci.py guide-scope` base→head: `decision: review-required`, scope `7f4b2869…`, 18 paths. `review/issue-221/workflow-guide-evidence.json` was last changed in `5c5074bd` (iteration 1), so no fresh guide record exists for this head.
- Hosted state at `c74a41e2` (Draft): the source workflows ran and were skipped. `Change admission` (App 5453173) is `blocked: Draft-deferred`. `Staging admission` was posted by the issuer as failure (external_id `change-admission/…`). Preview is still in progress. No automatic staging run has been observed. CI evidence for AC02 is therefore absent.

## Verdict: changes required

One blocking finding (R2-01) would undo AC03 automatic admission for the equal-output and repository-route PRs that AC01 waives, which is the main point of the iteration. The acceptance policy also lacks the AC02 "observed automatic run" gate (R2-02), and the PR body leaves out gates and planned items (R2-03, R2-04). Apart from these, the design satisfies AC02 as amended by D-A, D-B and the P2-02 clarification.

## Findings

### R2-01 — Blocking — A declined automatic staging run cancels the in-progress Change admission and then admits nothing (breaks AC03; contradicts plan R3-4)
Evidence:
- `change-admission.yml` is unchanged in this diff. It triggers on every completion of `Site PR preview and staging`, and it has a workflow-level group `change-admission-<Site staging PR #N>` with `cancel-in-progress: true`.
- A run triggered by a PR workflow (W) gets that group through `workflow_run.pull_requests[0]`. A main-branch staging run has an empty `pull_requests`, so its group comes from the second clause (`display_title` `Site staging PR #N`): the same group.
- Its `configuration.if` admits any non-pull_request, non-skipped, owner-triggered staging run, and declined runs conclude `success`.
- `targets()` (`delivery-admission.cjs:704-715`) then throws `declined automatic staging run`, and the job only notices: "nothing to admit".

Mechanism: every PR-workflow completion now produces an automatic staging run. When the last completion's staging run is declined, its completion starts a Change admission that cancels the Change admission still running for the last PR workflow, and the new run issues nothing. The decline can be "staging inapplicable" (equal output, AC01 rows 4/5, after the `auto-output` double build) or any other reason, such as "head already has an attempt". Both runs do a comparable base+head build, so this is a race that the waiver case will often lose. The owner would then have to dispatch `change-admission.yml`, which is the manual step AC03 removes. Plan R3-4 explicitly listed the "Change admission group" among the consumers that must ignore declined runs, and plan §3 requires that "a no-op run never revokes an earlier green result". No test covers the group.
AC impact: AC03 (automatic Change admission) regresses for exactly the PRs AC01 waives. AC02's declined-run rule is not met.
Treatment: keep declined or non-attempt staging-run events from entering the per-PR cancel group. For example, staging-run (`event != pull_request`) triggers could use a non-cancelling or per-run group and decide in `targets()`. Add a static/unit test for the group expression with a declined automatic run.

### R2-02 — Major — The AC02 policy has no gate for the observed automatic staging run and first lock use
Evidence: the AC02 human gate requires "one observed automatic run on a real PR". The AC02 `automated_scope` says "Live automatic runs, the first observed lock use … stay human gates". The gates are REVIEW, CI-RUN, CONTROL and ENV-STAGING. CI-RUN is defined as "three observed automatic output comparisons … and one observed automatic Change admission after merge", which says nothing about an automatic staging run, the `deploy-lock` push with `GITHUB_TOKEN` (plan R31-7 feasibility, untested on GitHub), or D-A/D-B behaviour. ENV-STAGING covers only the environment settings.
AC impact: AC02 could be ticked with none of its required live observation recorded.
Treatment: add a gate (for example AUTOSTAGE-RUN) to `.github/acceptance/issue-221.json` and the PR table. It should cover one automatic staging run on a later real PR with no `/stage`, the first lock acquire/release with the run ID, and ideally one declined equal-output run that does not revoke admission. Also record or point to the owner's explicit acceptance of the preview-secret residual that AC02's gate text requires. CONTROL does not say this.

### R2-03 — Major — The PR body leaves out remaining gates and the planned guide record
Evidence:
- The guide scope is `review-required` (above). Plan item 10 required a fresh guide record and R19 owner-step counts before and after. Neither is in the diff, and the PR body does not mention them as remaining.
- The remaining-gate column omits the observed automatic run (R2-02).
- "Code-style … CS05" and "Local checks: 245/245" are author-local claims with no run links, which is acceptable for a Draft but has to be stated as local.

AC impact: AC06 guide subset and AC03 guide-review binding. Change admission will block on the guide change without a record, and the body does not say so.
Treatment: list "guide record (AC03 guide review) and R19 counts" and the observed-run gate as remaining, or add the record when the head is final.

### R2-04 — Major — Planned tests left out (plan §9, R3-12) and claimed in neither direction
These planned tests are missing from the diff:
- stale head before and during deploy (the promote lease exists, but no AC02 test);
- two PRs interleaving at the lock in workflow form (only lock-library unit tests exist);
- main advancing while pending;
- a forged `Staging admission` check for Change admission and for postmerge `verifyMerge` / `stagingEvidence`. The fixtures were updated with a positive binding only, and there is no negative test that a check naming another PR's run, or a mismatched target log, is skipped;
- the end-to-end fixture target → begin-admission → promote → merge-admission → receipt → issuer → verifyMerge;
- recovery after an automatic promotion (`findRecovery` with `workflow_run`);
- target-level comparison failure leading to staging (only the `needsStaging` unit is tested);
- a declined run writing no comment;
- Draft→Ready toggle, `edited` rerun and re-run of Site basic checks after green staging (no revocation);
- one-title mapping in the Change admission group, whose absence hides R2-01.

The static policy only partly asserts that staging-environment jobs run solely from default-branch events: it checks the `publish` environment expression and `promote`'s ref, but not that `publish` in `staging` mode is unreachable from `pull_request`. The PR body lists the tests that exist and does not claim the missing ones, which is truthful. AC02's own test list (stale head before/during deploy, two PRs, failing promote, forged check) is still only partly covered.
AC impact: AC02's deterministic-test obligation is only partly met.
Treatment: add at least the stale-head, forged/negative `stagingEvidence` binding, Change-admission-group and recovery tests, or record a dated reduction of the AC02 test list.

### R2-05 — Minor — The AC02 body text in issue 221 is not amended
The issue body still says "a new head cancels them", "Re-dispatch …" and tests "including the re-dispatch". D-A and D-B exist only as dated comments. Plan R3-11 and the 13:53 comment said the body text would be amended. The policy `intent` is unchanged, while `automated_scope` was amended.
Treatment: amend the AC02 body text, or add a dated note in the body that points to the decision comments.

### R2-06 — Minor — Implementation deviates from plan 3.1 details (recorded only in code and guide)
- The lock object is a parentless empty-tree commit, not a blob (R31-7). Its feasibility under `GITHUB_TOKEN` is unobserved.
- A recent unreadable holder throws instead of waiting (R31-5). This is documented in SITE-STAGING.
- `stillWanted` re-checks only the PR head, not main (R31-3). `promote` still fails on a moved main.
- The `site-staging.yml` static check only asserts "no `workflow_run:`", not "staging path off while `SITE_PR_STAGING_ENABLED` is active" (R31-9).
- The latent cache residual (R31-4) is not named in the PR.

None of these breaks AC02 by itself, but the PR should list them as deviations.

### R2-07 — Minor — The new rollback precondition can skip a rollback
`rollback` now runs only if `rollback-lock` succeeds. A transient `git ls-remote`/fetch failure after a failed deploy skips the rollback and leaves the alias on the failed deploy. AC02 says "a started deploy or rollback always completes". The plan asked for this check (R31-1), so this is a trade-off to record as a residual, or the step could retry before giving up.

## Examined and found consistent
- **Trigger.** The trigger uses `workflow_run` on the three PR workflows from main. `auto` (API only, read-only) checks: path allow-list, `event == pull_request`, same-repo head, owner `triggering_actor`, success, exactly one PR, open, not Draft, owner author, same-repo, base `main`, current head with no earlier attempt, and `requireAdmission` (all three latest exact-head runs green). This meets AC02 "after site-checks succeeds on the exact head" as clarified (rows 1–3 stage; an equal output declines).
- **Candidate code.** Candidate code runs only in `auto-output` (`contents: read`, no environment or secrets, separate controller/candidate checkouts, `persist-credentials: false`). Its result can only waive, and errors stage (R3-6). Deployable bytes still come from the workflow's own build.
- **D-A.** The per-PR group `site-auto-stage-N` does not cancel in progress. `deploy-lock` exits when the head moves. `promote` keeps the lease and controller checks. Re-evaluating against the current head covers late old-head completions (R31-2).
- **D-B.** A compare-and-swap tag lock with holder `run/attempt`. Only a completed holder can be stolen. Only the holder can release. `promote` asserts the holder before deploy and before rollback. Only `deploy-lock` and `deploy-unlock` hold `contents: write`, and they check out only main (static test). The global alias group is kept. There is no bot re-dispatch.
- **Attempt rule (R31-8).** `automaticAttempt` is applied in `latestStage` and `targets()`. `earlierAttempt` uses Actions-app checks whose external_id has the form `run/attempt`, which excludes the issuer's check. A declined run writes no comment (`declined` output). One title is used (R3-3).
- **Recovery and consumer allow-lists (R3-2).** These were widened in `review-flow`, `admission.cjs`, `delivery-admission.cjs`, and Pages `controller`/`migration`. `tools/release/staging-policy.cjs` inherits `stagingEvidence`, and the release controller's dispatch asserts concern release runs only. The `stagingEvidence` target-log binding addresses P2-08.
- **AC01.** The route table and comparison are unchanged. The `delivery-routing` admission gate now points at `merge-admission`, and the staging workflow was removed from `routes` (as before, `routes.slice(0,3)` was used for evidence).
- **AC03.** The issuer logic is unchanged apart from the allow-lists. R2-01 is the AC03 break.
- **AC04/AC05.** Nothing pre-empts them: `strict`/main binding, the ruleset, the restage, probes and profiles are untouched, and the guide says "While `strict` is on, update from current main". Pages/production consumers accepting `workflow_run` staging runs is a necessary AC02 widening, not AC05 work.
- **PR body.** It is otherwise truthful: Draft, not staged, not deployed; it names the bootstrap (`/stage` once); it names the residuals (candidate code in main context with no per-run owner decision, the cooperative lock, the unlocked legacy writer, the comparison-disagreement `/stage`); and the policy mapping it states matches the JSON.

## Intent/AC → check/gate → observed
| Obligation | Check / gate | Observed at `c74a41e2` |
| --- | --- | --- |
| Auto start for owner Ready same-repo PR after exact-head checks; equal output declines | AUTOSTAGE (auto-stage.test eligibility, needsStaging) | local pass; hosted: not observed |
| Main-only definition; candidate only in a secretless job | AUTOSTAGE static policy | local pass |
| D-A old head never deploys | lock `stillWanted`, promote lease | lock unit only; no AC02 stale-head test (R2-04) |
| D-B serialize, no re-dispatch | lock unit tests | local pass; first real use unobserved, no gate (R2-02) |
| Declined run never revokes or blocks admission | none for the Change admission group | defect R2-01 |
| Staging proof bound to PR/head | updated fixtures (positive only) | negative test missing (R2-04) |
| Observed automatic run on a real PR | none mapped | missing gate (R2-02) |
| Staging env limited to main | ENV-STAGING (owner) | pending |
| Guide subset (AC06) / guide record | REVIEW; guide record | review-required; no record (R2-03) |
| Four roles | REVIEW | this report is one role; the others are pending |

## Unresolved / next gate
Fix R2-01 (with a test) and R2-02. Update the PR body's remaining gates for R2-03 and R2-04, and dispose of R2-05 to R2-07. Then a fresh Requirements delta, the other three roles, CI on a Ready head, the guide record, ENV-STAGING, and one observed automatic run on a later PR.
