# Issue 221 iteration 2: Requirements & Acceptance delta of the AC02 plan, revision 2

Role: independent Requirements & Acceptance Reviewer. I am not the author of the plan or of the preflight report. Phase: narrow delta, before implementation.

**Verdict: changes required. Implementation may not start yet.** Revision 2 resolves most P2 findings. It introduces two blockers (Q2-01 and Q2-03) and six majors.

## Inspected identities and limits

- **Base:** main `349cc1503b64a92ff3e60706d50b3ec34443ea18`. The local checkout HEAD is this commit.
- **Candidate:** `/tmp/iter2/plan-ac02-v2.md`, sha256 `2338610573285b7a29bd319ab292ce235c9e9caa865c22319bc9a4083e74d1f6`.
- **Prior inputs:**
  - `/tmp/iter2/plan-ac02.md`, sha256 `4df5052c…`.
  - `/tmp/review-out/iter2/requirements-preflight.md`, sha256 `f1ca50e5…`. I used it as facts plus a prior reviewer's conclusions, and re-checked the claims I depend on against the code.
- **Contract:** `agents/reviewers/README.md` (blob `68796daa`, sha256 `725c8432…`). **Role prompt:** `agents/reviewers/requirements-acceptance.md` (blob `3e6330fc`, sha256 `010e22ec…`).
- **Owner and ACs:** I read issue 221's body and comments live on 2026-11-29 with `gh api` GET. Policy: `.github/acceptance/issue-221.json`, sha256 `207b60e8…`.
- **Owner decisions:** I treated D-A and D-B as accepted owner scope amendments, as instructed. They are recorded only on project-thread decision cards. Issue 221 has no comment after 2026-11-29 13:20 UTC, and AC02's body text is unchanged (see Q2-09).
- **Code read at the base:**
  - `.github/workflows/site-color-review.yml`, `change-admission.yml` and `site-checks.yml`;
  - `.github/workflows/site-staging.yml`, which I read in addition because it also writes the staging alias;
  - `tools/staging/review-flow.cjs`, `tools/staging/admission.cjs`, `tools/quality/delivery-admission.cjs` and `tools/quality/delivery-observation.cjs`;
  - `tools/release/staging-policy.cjs`, `tools/release/controller.cjs` and `tools/pages/{controller,migration}.cjs`, read only for event and actor allow-lists.
- **Not observed:**
  - I ran no workflows and no tests.
  - I did not read environment settings.
  - These GitHub platform semantics are taken from documentation knowledge and marked as assumptions:
    - a concurrency group keeps one running and one pending run, and cancels the older pending run;
    - expressions have no string replace;
    - the runtime token can write the cache.
- I received no author conversation and read no peer output.

## P2 findings: disposition by revision 2

| ID | Disposition | Evidence |
| --- | --- | --- |
| P2-01 | **Resolved by owner decision D-A; the plan does not match its recorded wording** | D-A amends "New head" to "a new head's run queues per PR; the old run cannot deploy" (plan:9-11). Plan item 4 uses a group per head SHA, `site-auto-stage-<head_sha>` (plan:41-42). Runs for different heads of the same PR therefore run concurrently, with no per-PR queue. Functionally acceptable, because the old run is stopped at `publish` and `promote` (`site-color-review.yml:592-601`, `:837-847`). But the decision text and the design differ (Q2-09). |
| P2-02 | **Partly resolved** | The comparison-based selection is adopted, and the AC02 clarification is drafted (plan:26-32). Open: a failed, timed-out or missing comparison skips staging instead of requiring it, and the two independent comparisons can disagree (Q2-07). Sequencing is also unclear: `target` runs before `output`, yet the plan says "target's eligibility result plus output decide". |
| P2-03 | **Partly resolved** | Item 6 lists the sites that P2-03 named. Missed sites: `review-flow.cjs:450-452` `findRecovery` (Q2-03); `tools/pages/controller.cjs:18,80` and `tools/pages/migration.cjs:93` (Q2-03); the per-PR key in the Change admission concurrency group, which cannot be normalized for a second title (Q2-04); and the `status-comment` job (Q2-08). |
| P2-04 | **Resolved** | The trigger covers all three workflows and requires the latest exact-head runs of all three to have succeeded (plan:18-25). The `edited` rerun and the completion orders are tested (plan:61-62). The per-head group makes the three runs serial, under the one-running/one-pending assumption. |
| P2-05 | **Resolved as a recorded known limit** | Plan item 5. Under today's `strict` rule (live ruleset, see the preflight), a main advance already forces a branch update, which creates a new head and a new auto run. This is not an AC04 pre-emption. AC04 must carry the restart when it removes `strict`, so add the item to AC04's known sites. |
| P2-06 | **Resolved by owner decision D-B** | No bot re-dispatch and no bot actor is accepted (plan:12-14, :55). The provenance and loop problems therefore disappear. The deploy serialization that replaces them is defective (Q2-01, Q2-02). The N5 "no loop on a failing head" intent survives without the re-dispatch, and it is not met (Q2-06). |
| P2-07 | **Partly resolved** | The distinct title and the rule "begin-admission did not skip" address the declined runs. The rule is undefined for runs that have no `begin-admission` job (Q2-05), and the title breaks the Change admission group (Q2-04). Declined runs still post a status comment (Q2-08). The fixtures for a re-run after green and for a Draft-to-Ready toggle are listed. |
| P2-08 | **Resolved in design** | Item 7 makes `stagingEvidence` reuse the `latestStage` binding. The forged-check test covers postmerge `verifyMerge` (plan:65-66). Note: `latestStage` accepts controllers in merge-base..`context.sha` (`delivery-admission.cjs:506-515`), so postmerge reuse must state which `context.sha` applies (the merge commit) and its controller range. `tools/release/staging-policy.cjs:51-54` consumes the result for production. |
| P2-09 | **Partly resolved** | The test list and the `AUTOSTAGE`/ENV-STAGING policy entries are added (plan:61-73). Tests for the new mechanisms are missing (Q2-10). |
| P2-10 | **Resolved, with two notes** | The path filter, `env` passing, the static checks and the residual are all named (plan:20-25, :68-70, :79-80). Notes are in Q2-12 and Q2-13. |
| P2-11 | **Resolved** | The PR-event job is renamed to `Preview admission observation`, the dead `routes[3]` is removed (`delivery-admission.cjs:19`), and the recovery producer is stated in the guide (plan:58-60). |
| P2-12 | **Resolved** | Plan item 10 lists the guide lines, AGENTS `:80`, a fresh guide record and the R19 counts. |
| P2-13 | **Resolved** | Plan item 11: bootstrap by owner `/stage`, a later observed run, and the three-level chain. |
| P2-14 | **Still holds** | No `strict` change, probe change, production change or agent merge/approve action is introduced. |

## New findings

### Q2-01: blocker (AC02 "New head"/deploy serialization, D-B). The lease rule is a priority order, not mutual exclusion

**Evidence**

- Plan:44-46: before the first alias write, `promote` waits "until no other `site-color-review` run has an in-progress `promote` job with a lower run id".
- Today exclusion comes from the job group `author-cloudflare-staging-alias` (`site-color-review.yml:771-773`), which the plan removes.

**Failure mechanism**

1. *A lower id never waits for a higher id.*
   - Run 101 (PR B) reaches `promote` first. It sees no lower-id promote, so it deploys.
   - Run 100 (PR A) has slower tests and reaches `promote` while 101 is deploying. It checks only lower ids, finds none, and also deploys.
   - Both write the `staging` alias (`:864`). Each takes its recovery from `findRecovery` and its `prior` check (`:795-830`) from the same served revision. A rollback by one can restore a package that the other has just replaced.
   - This breaks "a started deploy or rollback always completes" and D-B's "deploy serialized".
2. *Queued jobs are invisible.* A lower-id `promote` that is `queued` or `waiting` (no runner yet, or an environment gate) is not "in progress". A higher id proceeds, and the lower one then starts and also proceeds.
3. *API lag.* Job and step status in the REST API lags by seconds. Two near-simultaneous checks can both pass.
4. *Run-id order is not arrival order.* A re-run attempt keeps its old, low id.

**Treatment**

- Specify a real mutex, and test it.
- Option (a): an atomic primitive.
  - Example: create a lease ref or tag through the API; creation fails if it exists, and it is released in an `always()` step, with a stale-holder rule.
  - This needs a scoped write token in a controller-only job.
- Option (b): a two-phase poll protocol.
  - "Holding" means the lease step completed and the job is not completed.
  - Wait while any other run holds the lease, or while a lower-id run is waiting or queued.
  - After acquiring, re-check once and back off on a conflict.
  - Count `queued`, `waiting` and `in_progress` promote jobs, including re-run attempts.
- Add fixtures:
  - lower-id arrival while a higher id holds the lease;
  - a queued lower id;
  - simultaneous acquisition;
  - a holder crash or timeout.

### Q2-02: major (AC02 deploy liveness and safety). The lease wait's budget, placement and environment

**Evidence**

- The plan waits up to 30 minutes (plan:45). `promote` has `timeout-minutes: 15` (`site-color-review.yml:770`), so the job is killed before the bounded wait can "fail visibly".
- "Before the first alias write" would place the wait after `findRecovery`, the recovery download and the `prior` verification (`:795-830`).
  - After waiting for another PR's promotion, those values are stale.
  - The current stable revision no longer equals the retained recovery, so `prior` passed against the pre-wait state.
  - If deploy then fails, the rollback restores an older package than the one served, and the "Recheck PR and protected main" step (`:837-847`) does not catch it.
- While waiting, the job holds `environment: staging` (`:774`): the provider secret is loaded, a deployment record shows in progress, and a runner is occupied.

**Treatment**

- Make the lease the first step of `promote`, before any recovery or `prior` evaluation. Alternatively, place it in a preceding secretless lease job, and keep only a non-blocking re-verification in `promote`.
- Set `timeout-minutes` to at least the wait plus the deploy and rollback budget.
- State the timeout outcome: a failed attempt with no automatic retry. Name it as an AC02 residual, since a manual `/stage` is then needed under contention.
- Test the timeout.

### Q2-03: blocker (AC02 liveness, AC05 dependency). Recovery and production consumers still accept only dispatch or comment staging runs

**Evidence**

- `findRecovery` (`review-flow.cjs:448-452`) skips every run whose event is not `workflow_dispatch` or `issue_comment`.
- After the first automatic promotion, the served stable revision belongs to a `workflow_run` run. Every later `promote`, automatic or `/stage`, then finds an older recovery record.
- `prior` (`review-flow.cjs:545-553`) then fails with "stable differs from retained CI recovery". If it did not, a rollback would restore that older package.
- Plan item 6 does not list this site. Other site-color-review run consumers with the same allow-list:
  - `tools/pages/controller.cjs:18` (`stagingRun`, exported);
  - `tools/pages/controller.cjs:80-81` (`firstFailedPublication`, triggering actor owner);
  - `tools/pages/migration.cjs:67-77` and `:93`.

**Treatment**

- Add `findRecovery` and the Pages and production consumers to item 6, with the same "began admission" predicate as Q2-05.
- Add a fixture: promotion N+1 after an automatic promotion N.
- Add a static test that fails when any consumer of `flow.workflow` runs keeps a dispatch/comment-only allow-list.

### Q2-04: major (AC02 admission, AC03). The second title `Site auto staging PR #N` breaks the per-PR Change admission group

**Evidence**

- The group at `change-admission.yml:31` is `Site staging PR #<n>`, built with `format` for PR-workflow completions and for retries, and taken from `display_title` for main-owned staging runs. A run on main carries no `pull_requests`, so the title is its only key.
- GitHub expressions have no string replace (assumption), so "accept both titles" (plan:37-38) cannot map `Site auto staging PR #N` to the same key.
- The result is two groups for one PR. The issuer for the staging completion and the issuer for a PR-workflow completion run concurrently, `cancel-in-progress: true` no longer orders them (`:32`), and the one that finishes last can leave an older verdict on the head.
- The same title is also matched at `delivery-admission.cjs:289` (`latestStage`) and `:684` (`targets`).

**Treatment**

- Keep the single title `Site staging PR #N` for every main-owned staging run, including `workflow_run` runs.
- Distinguish automatic runs by `event == 'workflow_run'` and by the "began admission" predicate, not by title.
- Add a test that asserts one group key per PR across all four triggers.

### Q2-05: major (AC02 admission, P2-07). "begin-admission did not skip" is undefined for runs without that job

**Evidence**

- Plan:38-40: a run counts as an attempt "only if `begin-admission` did not skip".
- Several kinds of run have no `begin-admission` job, or no conclusion for it yet:
  - a pending run cancelled by `site-auto-stage-<head_sha>` (plan:42), which has no jobs at all;
  - a run whose `target` failed (for example "main controller moved" at `review-flow.cjs:73`, or an API error);
  - a run that is still in progress before `begin-admission`.
- `latestStage` returns the first such run it meets, through "an unresolved same-PR attempt blocks old green" (`delivery-admission.cjs:357-361`). It skips only completed all-skipped `issue_comment` runs (`:318-327`).
- Example: a Site basic checks re-run and an Issue acceptance `edited` rerun arrive together after an accepted staging. That produces run 4 (declined) and run 5 (pending, then cancelled by run 6, which is declined). Run 5 has no jobs and is newer than the accepted run, so it revokes the green result.
- The cancelled run also triggers Change admission, because its conclusion is not `skipped` (`change-admission.yml:46`).

**Treatment**

- Define the predicate positively and use it identically in `latestStage`, `stagingEvidence`, `targets`, `stageIdentity`, `findRecovery` and the target duplicate check. Proposed rule: a `workflow_run` staging run is an attempt if and only if its `begin-admission` job exists and is not skipped. Every other `workflow_run` run is ignored.
- Keep today's conservative rule for dispatch and comment runs.
- Add fixtures for a jobless cancelled run, a target failure and an in-progress pre-admission run.

### Q2-06: major (AC02 trigger "exactly once per head", N5). Failed heads are re-staged by any later completion, and `/stage` attempts must count

**Evidence**

- Plan:35-36 declines a duplicate only for a head that "already has an accepted or in-progress attempt".
- Several events can later satisfy the predicate on the same head: a Site basic checks re-run, every PR-body `edited` (`issue-acceptance.yml:4`) and a Ready/Draft toggle.
- After a failed attempt (a failed promote, a lease timeout, a failed full regression), each such event starts a new 15–45 minute staging run with a Cloudflare deploy and possibly a rollback.
- AC02's dropped re-dispatch bullet carried the N5 rule ("heads with a failed or in-progress attempt are excluded, so a failing promote does not loop"). D-B removed the mechanism, not the intent.
- `/stage` runs live in a different group (`site-pr-staging`). The duplicate check must see them too.

**Treatment**

- Decline when any attempt that began admission (per Q2-05) exists for this PR and head, from any trigger and with any outcome.
- Make `/stage` the only retry after a failure. If the owner wants edits to retry, record that as a decision.
- Test: a failed promote followed by a PR-body edit does not re-stage.

### Q2-07: major (AC02 with AC01 rows 1–3, P2-02). Comparison failure and disagreement under-stage

**Evidence**

- If the new `output` job fails, times out or is cancelled, a `begin-admission` that `needs` it is skipped. The run is then "declined" and ignored (plan:35-40).
- AC01 makes a failed or missing comparison row 2, so staging is required. Change admission records a failed report (`change-admission.yml:129-135`, and `stagingDecision` in `delivery-admission.cjs` row 2). It would then block on staging that never starts, which needs a manual `/stage` and breaks "no manual trigger".
- The staging workflow's comparison and Change admission's comparison are independent builds. If the first says equal and the second fails or differs (nondeterminism, the 780 s timeout), the same block results.

**Treatment**

- Mirror `change-admission.yml:129-135`: no finished comparison means a failed report, and a failed report means staging. The skip decision must be `always()`-evaluated in a step after `output`. Either `target` cannot decide (it runs before `output`), or define a decide step inside `begin-admission`.
- Log the comparison digests in the declined run.
- State that the issuer never consumes the staging workflow's comparison, which keeps the trust of AC01 unchanged.
- Add a test for comparison mismatch or failure.

### Q2-08: minor (AC02 observability). Declined runs overwrite the PR's staging status comment

**Evidence**

- `status-comment` runs `if: always() && needs.target.result == 'success'` (`site-color-review.yml:970`).
- It writes `values[REVIEW_MODE]` into the single marker comment (`review-flow.cjs:584-601`).
- A declined run with a successful `target` would replace the accepted staging entry with "Deployment is disabled…" and an empty URL (`:977`).

**Treatment.** Gate `status-comment` on the Q2-05 predicate, and test that the comment is not overwritten.

### Q2-09: major (decision fidelity, AC text). D-A wording and the design differ, and the amendments are not in issue 221

**Evidence**

- D-A: "a new head's run queues per PR" (plan:11). The design uses a per-head group (plan:42).
- Issue 221's AC02 still contains the cancelled per-PR group and the re-dispatch bullet (issue body AC02 "New head" and "Re-dispatch").
- The policy (`issue-221.json` AC02) has `checks: []`.
- The decisions exist only on project-thread cards.

**Treatment**

- Pick one behaviour: per-head concurrency, or a true per-PR queue.
- Record a dated amendment in issue 221 covering:
  - the "New head" bullet;
  - the deleted "Re-dispatch" bullet;
  - the replacement no-loop rule from Q2-06;
  - the route clarification from P2-02;
  - the `strict` known limit from P2-05;
  - the lease-timeout residual from Q2-02.
- Do this before implementation. Otherwise the AC02 tick is assessed against the wrong text.

### Q2-10: minor (AC02 test oracle). Tests are missing for the new mechanisms

Plan item 9 does not cover:

- the lease interleavings and the timeout (Q2-01, Q2-02);
- promotion after an automatic promotion (Q2-03);
- one Change admission group key per PR (Q2-04);
- the jobless, cancelled and target-failed auto runs (Q2-05);
- a failed head with no automatic re-stage (Q2-06);
- comparison failure or disagreement leading to staging (Q2-07);
- no status-comment overwrite (Q2-08).

Bind each to `AUTOSTAGE`.

### Q2-11: minor (AC02 admission consistency). The actor rule "triggering_actor/PR author" is ambiguous

**Evidence**

- Plan:52-53.
- These consumers require `triggering_actor == owner`:
  - `delivery-admission.cjs:307`;
  - `change-admission.yml:47`;
  - `tools/release/staging-policy.cjs:54`;
  - `tools/pages/migration.cjs:72`.
- If `target` accepts a run where the PR author is the owner but the triggering actor is not (for example a re-run or a bot push), the run stages but is never admitted.

**Treatment.** Require both the PR author and `workflow_run.triggering_actor` to be the owner, everywhere. Test the mismatch.

### Q2-12: info (secrecy and trust of the in-workflow `output` job)

The design is acceptable under these conditions, which the plan should state as obligations:

- **Token.**
  - Set job-level `permissions: contents: read`. This overrides the workflow-level `actions: read` and `pull-requests: read` (`site-color-review.yml:14-17`).
  - No `environment:` and no `secrets.*`.
  - Check out the controller and the candidate into separate paths, as `change-admission.yml:96-108` does.
  - `persist-credentials: false`, and no cache.
- **Trust.** Candidate code in that job can write `$GITHUB_OUTPUT`, so the comparison is untrusted, as `change-admission.yml:86-88` already states. It may only cause a skip, which the issuer independently re-decides. It must never be consumed as admission evidence.
- **Residual.** In a `workflow_run`, candidate code reaching the runtime token can write cache entries in the default-branch scope (assumption). Add this to the item 11 residual, and extend the static "no caches" check to any default-branch job that restores a cache.
- **Cost.** Each automatic staging adds up to about 13 minutes of base and head builds, and Change admission repeats the comparison on each of its four triggers.

### Q2-13: info. The path filter is not authentication

`workflow_run.path` (plan:20-21) still matches when a candidate branch edits `site-checks.yml` in place. The trigger is advisory, and the gates remain `requireAdmission` (`admission.cjs:27-52`), staging and the issuer. This is pre-existing. State it so the filter is not cited as a control.

### Q2-14: minor (AC02 deploy exclusion). A second writer of the staging alias

**Evidence.** `site-staging.yml` also deploys `--branch=staging`. It uses the groups `site-pr-staging` and `author-cloudflare-staging-alias` (`:31-33`, `:174-176`, `:238`, `:262`). It is reachable from `site-checks.yml:247-261` when `SITE_PR_STAGING_ENABLED != 'true'`.

**Failure.** Removing the group from `promote`, and scanning only `site-color-review` runs, removes the mutual exclusion with this writer.

**Treatment.** Either:

- include it in the lease;
- assert the variable and leave its removal to AC04 probe cleanup;
- or keep both writers in one mechanism.

## Focus questions

- **Lease wait in `promote`:** not sound as specified.
  - It is a priority order without mutual exclusion (Q2-01).
  - Its budget exceeds the job timeout (Q2-02).
  - It runs after the recovery and `prior` evaluation, which then become stale (Q2-02).
  - It holds `staging` and its secret while waiting. That is tolerable only with controller-only code, but better avoided (Q2-02).
- **Title and the "begin-admission did not skip" rule:** the second title cannot be normalized in the Change admission group (Q2-04). The rule is undefined for jobless, cancelled and target-failed runs (Q2-05). Consumers missing from the list: `findRecovery`, the Pages/production consumers and `status-comment` (Q2-03, Q2-08).
- **Output comparison job:** acceptable secrecy and trust under the Q2-12 obligations. It fails in the wrong direction on errors (Q2-07).
- **Exactly once per head:** not yet. The serialization makes duplicate suppression possible, but failed attempts are re-staged (Q2-06), cancelled pending runs can revoke (Q2-05), and comparison failure suppresses staging (Q2-07).

## Trace matrix (AC02 as amended by D-A and D-B)

| Obligation | Plan | Check or gate | Status |
| --- | --- | --- | --- |
| Automatic start for an owner same-repo Ready PR after the three workflows | 1 | AUTOSTAGE (orders, `edited`, fork, Draft, author) | Planned; actor rule Q2-11 |
| Only when the AC01 selection with comparison requires staging | 2 | equal/different/protected tests | Planned; failure direction Q2-07 |
| Exactly one attempt per head; no loop on failure | 3, 4 | none for a failed head | Defect: Q2-05, Q2-06 |
| Stale head cannot deploy (D-A) | 4 | stale before/during deploy | Planned; D-A wording Q2-09 |
| Deploy serialized by lease; deploy and rollback complete (D-B) | 4 | two PRs interleaving | **Blocker** Q2-01; Q2-02, Q2-14 |
| Issuer verifies the staging run; no-op runs do not revoke | 3, 6, 7 | end-to-end, forged check | Partial: Q2-04, Q2-05 |
| Recovery and production consumers accept automatic runs | — | none | **Blocker** Q2-03 |
| Secretless candidate build; static default-branch checks | 2, 9 | static policy | Planned; Q2-12 obligations |
| Guides; `/stage` only as retry; PR-event job renamed | 8, 10 | guide record, R19 counts | Planned |
| Four roles; observed run; ENV-STAGING | 9, 11 | REVIEW, CI-RUN, CONTROL, ENV-STAGING | Gate (later PR) |
| Amended AC text recorded | — | issue 221 body, policy | Open Q2-09 |

## Unresolved items and next gate

- **Blockers:** Q2-01 (real deploy mutex) and Q2-03 (consumer allow-lists, `findRecovery` first).
- **Majors:** Q2-02, Q2-04, Q2-05, Q2-06, Q2-07 and Q2-09. Q2-09 needs the owner-visible AC02 amendment text, including whether a PR-body edit may retry a failed head.
- **Minors and info:** Q2-08, Q2-10, Q2-11 and Q2-14 to fold in; Q2-12 and Q2-13 to state.
- **Implementation may not start.** Independent read-only preparation may continue, such as the consumer inventory and test fixtures for Q2-05.
- **Next gate:** plan revision 3, followed by a fresh, narrow Requirements delta limited to Q2-01 … Q2-14.
