# Issue 221 iteration 2: Requirements & Acceptance preflight of the AC02 plan

Role: independent Requirements & Acceptance Reviewer (nonauthor). Phase: preflight, before implementation.
Verdict: **changes required**. Two blockers and seven majors. Details below.

## Inspected identities and limits

- Base: main `349cc1503b64a92ff3e60706d50b3ec34443ea18`. The checkout `work/issue-221-iteration2` equals origin/main, with a clean tree.
- Candidate: `/tmp/iter2/plan-ac02.md`, sha256 `4df5052c29e2243865093aa9f434f7195712e0ea93ce8a057a247af68ea51397`.
- Contract: `agents/reviewers/README.md` (blob `68796daa`, sha256 `725c8432…`). Role prompt: `agents/reviewers/requirements-acceptance.md` (blob `3e6330fc`, sha256 `010e22ec…`).
- Owner and ACs: issue 221 body and its comments, read live on 2026-11-29 through `gh api` GET. Comments include the 2026-11-28 AC05 decision, TRUST, and the PR 222 merge note. Acceptance policy: `.github/acceptance/issue-221.json` (sha256 `207b60e8…`).
- Ruleset, read live: `protect-main` requires `checks`, `Local navigation and RI freshness`, `Staging admission` (15368), `Change admission` (5453173) and `Owning issue deterministic acceptance mapping`. `strict` is true. Allowed merge methods are merge, squash and rebase.
- Not observed:
  - Environment settings for `staging`, `preview` and `change-admission`: the proxy returned 403 on `/environments`.
  - GitHub runtime behaviour: no workflows were run and no tests were executed.
  - The PR 222 timeline claim (a PR-body edit followed by a second dispatch): not checked against the timeline.
- Statements about GitHub platform semantics come from GitHub documentation knowledge and were not observed live. They are marked as assumptions: chain depth, `GITHUB_TOKEN` dispatch, pending-run cancellation, and job-level `concurrency` with `needs`.
- No author conversation was supplied. I did not read any peer output.

## Verification of the plan's "observed facts"

| Plan fact | Result | Evidence |
| --- | --- | --- |
| Staging starts only from an owner `/stage` or a dispatch | Confirmed | `site-color-review.yml:79-89` (`target.if`); `review-flow.cjs:65-74` `controller()` |
| The `pull_request` job `Staging admission` fails until staging runs and is refreshed only by `edited` | **Partly stale** | The job is named `Staging admission` for every non-labeled, non-Draft PR event, not only `edited` (`site-color-review.yml:34-35`). At main it first accepts an exact-head App admission (`admission.cjs:355-385` `verifyRepositoryPR`). SITE-STAGING says no PR-body edit is needed since issue 221 (`guides/SITE-STAGING.md:657-660`). |
| The issuer requires the `pull_request` `Staging admission` job per `routes` | **Incorrect at main** | `delivery-admission.cjs:502-506` uses `routes.slice(0, 3)`. The fourth entry (`delivery-admission.cjs:19`) is already dead for admission. Staged routes are verified through `latestStage` (`:507-523`). |
| Change admission and the staging run each create an Actions check named `Staging admission` | Confirmed | `admission.cjs:70-92` and `:117-148` (staging run); `admission.cjs:402-454` (Change admission, `external_id` `change-admission/...`) |
| The ruleset requires `Staging admission` (15368) and `Change admission` (5453173) | Confirmed | live ruleset 24568553 |

Plan item 2 ("drop the pull_request job from routes") is therefore already true in effect. What remains is renaming or removing the job, plus a cleanup of the dead `routes[3]`.

## Findings

### P2-01: blocker (AC02 "New head"). The deferred per-PR / global-deploy concurrency split rests on an incorrect rationale and needs an owner decision

- **Evidence**
  - AC02 requires per-PR build/test concurrency, so that a new head cancels the old run, and a global group for the deploy job only.
  - Plan item 3 keeps the workflow-level global group `site-pr-staging` (`site-color-review.yml:18-28`) for the whole run. Its reason is that "the existing run binds build, publish and regression in one attempt identity".
  - That reason does not hold. Job-level `concurrency` keeps one run and one attempt. The same workflow already uses it: `promote` has a job-level group `author-cloudflare-staging-alias` with `cancel-in-progress: false` (`site-color-review.yml:771-773`).
  - `latestStage`/`completeJobs` authenticate one run attempt (`delivery-admission.cjs:110-130`, `:516-524`). Job-level groups do not change that.
- **Failure mechanism if deferred**
  - A new head does not cancel the old head's 15-minute run. The old run holds the global slot and fails only at the lease (`site-color-review.yml:593-601`, `:851-855`).
  - Every PR's full run serializes behind every other PR's.
  - The re-dispatch rule has to handle whole cancelled runs rather than pending deploys.
- **Treatment.** Either:
  - (a) implement the split now:
    - remove the workflow-level global group for staging events;
    - give the build and regression jobs (`candidate`, `build`, `staging-source-shard`, `full`) a job-level group keyed on `needs.target.outputs.number` with `cancel-in-progress: true` (assumption: `needs` is allowed in job-level concurrency);
    - keep `promote`, and decide whether `publish` belongs there, in the global group with `cancel-in-progress: false`;
  - or (b) obtain a dated owner decision in issue 221 that amends AC02's "New head" bullet and moves the split to a named later AC, with the consequences above stated.
- **Without either, AC02 cannot be ticked.**

### P2-02: blocker (AC02 trigger, AC01 intent). The auto-trigger skip rule ignores the AC01 output comparison, and AC02's wording conflicts with intent point 1

- **Evidence**
  - The plan skips only "the repository-only route" from `selection()` at the exact head.
  - In `site-color-review.yml:127-136` that call passes no comparison. Without one, `selection()` uses the older selector (`delivery-observation.cjs:206-212`). In that selector `tools/`, `tests/` and `.github/workflows/` are control and take the website route (issue body, review findings).
  - The comparison runs only in Change admission (`change-admission.yml:121-139`) and postmerge.
- **Failure, both ways**
  - *Over-staging.* Equal-output, unprotected changes (AC01 rows 4 and 5, for example a tools-only PR like PR 222) are staged automatically anyway. That costs about 15 minutes, a Cloudflare deploy and a promotion that replaces the stable staging alias. Intent point 1 ("staging only when the built output differs") and the maintainer's original complaint are exactly about this.
  - *Under-staging.* The older technical route can call a path repository-only while the comparison routes it to rows 1–3: unknown path, different output, or protected input. The comment at `delivery-observation.cjs:203-207` says these rows "keep staging even where the older technical route would skip it". Change admission then demands staging that never started, which breaks "no manual trigger".
  - AC02's text, "on the website or content route", literally also covers row 4, where obligations are `inapplicable`. That contradicts AC01 and intent point 1.
- **Treatment**
  - Decide auto staging from the same comparison-based selection that the issuer uses: `stagingInapplicable` false means stage.
  - Practical route: a secretless base+head output comparison job inside the staging workflow before `begin-admission`, reusing `output-digest.cjs compare` with the controller checked out from main.
  - Triggering staging from the completed Change admission is not viable. Site basic checks → Change admission → staging → Change admission is four `workflow_run` levels, over GitHub's three-level limit (assumption).
  - Record a dated AC02 clarification: "starts automatically when the AC01 selection with comparison leaves staging required (rows 1–3)". It narrows AC02 toward the stated intent, so it should be visible to the owner.

### P2-03: major (AC02 liveness, AC03 merge identity). Event and actor allow-lists the plan does not enumerate

Adding `workflow_run` (and the bot re-dispatch) touches at least these hard-coded gates. Missing any one of them makes auto staging fail closed or turns it into a silent no-op:

1. `run-name` (`site-color-review.yml:2`): the PR number comes from `pull_request` / `issue` / `inputs` only. A `workflow_run` run gets the title `Site staging PR #`. `latestStage` matches on `display_title` (`delivery-admission.cjs:289`), and so do `targets()` (`:697`) and the Change admission concurrency group (`change-admission.yml:32`).
2. Workflow `concurrency` (`site-color-review.yml:18-27`): `workflow_run` falls into `site-ignored-comment-<run_id>`, so there is no serialization at all. The expression also cannot see author or Draft state. If it is widened naively, ineligible events (a Draft PR, or a re-run) join the global group and cancel legitimate pending runs.
3. `target.if` (`site-color-review.yml:79-89`).
4. `review-flow.cjs:66-69` `controller()` allows only `workflow_dispatch` and `issue_comment`.
5. `admission.cjs:58` asserts `context.actor === owner`, which fails for a bot re-dispatch. `admission.cjs:296` and `:304` do the same in `verifyPR`.
6. `promote.if` (`site-color-review.yml:765`) allows only `workflow_dispatch` and `issue_comment`. A `workflow_run` run skips `promote`, so `merge-admission` fails.
7. `stagingEvidence` (`admission.cjs:176-177`): actor must be the owner and the event must be dispatch or comment. It is used by `verifyMerge` in `site-staging-merge.yml:97`, so AC03's postmerge identity would fail for every auto-staged PR.
8. `latestStage` (`delivery-admission.cjs:286-288`, `:307`), named in the plan.
9. `targets()` (`delivery-admission.cjs:690-695`), and `change-admission.yml:32` and `:41-46` (`triggering_actor == owner`).
10. `stageIdentity` (`delivery-admission.cjs:711-712`), used by `change-admission-receipt`.

- **Treatment.** List every site in the plan. Add one end-to-end fixture: a `workflow_run` run, and separately a re-dispatched run, passes target → begin-admission → promote → merge-admission → receipt → Change admission → postmerge `verifyMerge`.

### P2-04: major (AC02 liveness). The trigger fires on Site basic checks alone, but begin-admission needs all three source workflows to have completed

- **Evidence**
  - `begin-admission` calls `requireAdmission` (`site-color-review.yml:185`). It asserts completed and successful runs at the exact head for `site-checks.yml`, `navigation.yml` and `issue-acceptance.yml` (`admission.cjs:4-8`, `:27-52`), and it does not wait. `waitForAdmission` is used only in `verifyPR` and `verifyRepositoryPR`.
  - Navigation and Issue acceptance run in parallel with Site basic checks.
  - Issue acceptance also reruns on every PR `edited` event (`issue-acceptance.yml:4`).
- **Failure.** If Site basic checks finishes first, or a PR-body edit restarts acceptance, the auto run fails at `begin-admission`. The plan's own re-dispatch exclusion ("failed attempt on that head") then stops automatic recovery, so a manual `/stage` is needed. That violates AC02.
- **Treatment.** Trigger on `workflow_run` of all three workflows and start only when all three latest exact-head runs have succeeded, so the last completion starts staging. Deduplicate with a per-head group. Alternatively, use a bounded wait whose expiry ends as a non-failure "deferred" that the next completion restarts. Add fixtures for each completion order and for an `edited` rerun.

### P2-05: major (AC02 liveness, relation to AC04). A main advance while a run is pending fails the run, and nothing restarts it

- **Evidence**
  - `review-flow.cjs:73` asserts `main.commit.sha === context.sha`.
  - It is called at `target`, `begin-admission`, `publish` (`site-color-review.yml:601`) and `promote`.
  - A run that waits in the global group while another PR merges starts, or continues, with a stale `context.sha` and fails ("main controller moved; start a fresh run").
- **Failure.** This is common under serialization. The failed attempt is excluded from re-dispatch, so a manual retry is needed.
- **Treatment.**
  - Classify "controller moved before any deploy job started" as restartable, so it is re-dispatched once per new main SHA.
  - Alternatively, relax the in-run check to the AC04 merge-base..main rule. That is AC04 scope, so if it lands here, record it as an AC04 pre-emption.
  - Add a fixture: main advances while pending.

### P2-06: major (AC02 re-dispatch, AC02 admission trust). Bot re-dispatch has no provenance binding, and the loop and stop rules are incomplete

- **Evidence**
  - Plan item 4 lets Change admission accept staging runs "whose triggering actor is not the owner". The only binding is PR head, base, attempt and controller.
  - Any `GITHUB_TOKEN` with `actions: write` can dispatch `site-color-review.yml` at main as `github-actions[bot]`. That includes a candidate-defined `pull_request` workflow on a same-repository branch, because the `permissions:` key can raise the token's scope.
  - Today such a run fails at `admission.cjs:58`. After the plan it would be accepted.
  - The concrete harm is limited: the run uses the main controller for a real head. Still, an unbound bot run can:
    - cancel legitimate pending runs, through the global pending-replacement;
    - become the "latest" attempt that blocks an older green result (`delivery-admission.cjs:360-361`);
    - stage at times the owner did not choose.
- **Gaps in the stop rule**
  - (i) An owner's manual cancel of a running auto run "before any deploy job started" matches the plan's re-dispatch rule. The rule would override the owner and could loop with repeated cancels. AC02 says "cancelled while waiting for deploy".
  - (ii) The plan re-dispatches only when the "latest **auto** staging run" was cancelled. A re-dispatched (bot, `workflow_dispatch`) run that is itself cancelled while pending would never be restored, so that PR starves.
  - (iii) GitHub creates `workflow_dispatch` runs from `GITHUB_TOKEN`. Whether the completion of such a run then delivers `workflow_run` to Change admission is unverified, and the next step depends on it. If it does not, admission after a re-dispatch needs a manual dispatch.
- **Treatment**
  - The re-dispatch carries a provenance input (originating run id and cancelled run id). Every consumer of a bot-actor run verifies it:
    - the originating run is a main-owned `site-color-review.yml` run;
    - the cancelled run is for the same PR and head;
    - it was cancelled with no started jobs, which is the signature of a concurrency-cancelled pending run, as opposed to a manual cancel of a started run.
  - Reject bot runs without that provenance.
  - Include re-dispatched runs in the restore rule. Bound it to one re-dispatch per (PR, head, cancelled run).
  - Observe (iii) once on a real run, or have the final job also dispatch Change admission.
  - Also consider an alternative that needs an AC amendment: make the global deploy job wait on a lease instead of a GitHub concurrency group. No pending cancellation happens, so no re-dispatch is needed.

### P2-07: major (AC02 admission, AC03). Ineligible or no-op auto runs become the "latest attempt" and revoke valid admission

- **Evidence.** `latestStage` returns the newest run titled for the PR. It skips only completed `issue_comment` runs whose jobs were all skipped (`delivery-admission.cjs:318-327`). Any other run whose target did not succeed is returned, and `completeJobs` then blocks it (`:360-361`, `:524`).
- **Failure.** Once `run-name` carries the PR number (P2-03 item 1), every `workflow_run` event for that PR creates a run titled `Site staging PR #N`. That happens even when `target` later declines the run: Site basic checks re-run on the same head, a Draft toggle followed by `ready_for_review`, or an equal-output skip under P2-02. Its completion triggers Change admission (`change-admission.yml:5-12`), which turns a previously green PR red and may restage for nothing.
- **Treatment**
  - Give declined `workflow_run` runs a distinct run-name or outcome that `latestStage` treats as inapplicable, for example a completed run whose `target` logs a `change-stage-target-skip` line.
  - Do not auto-stage a head that already has an accepted staging result from an acceptable controller.
  - Add fixtures: a re-run of Site basic checks after a green staging result, and a Draft-to-Ready toggle.

### P2-08: major (AC02 forged-check test, AC03 merge identity, AC05 dependency). `stagingEvidence` is steerable by a candidate-created check, and the plan widens it

- **Evidence.** `stagingEvidence` (`admission.cjs:150-197`) picks the **newest** `Staging admission` check on the head that has app 15368 and an `external_id` of the form `R/A`. It then verifies only that run R is a successful main staging run with `promote` and `merge-admission` green. It never binds R to this PR or head. `latestStage` does that binding through the title, the target log and the receipt.
- **Exploit.** A candidate `pull_request` workflow (Actions app 15368, `checks: write`) can post that check pointing at any other PR's successful staging run. `verifyMerge` (`site-staging-merge.yml:97`) then records `accepted-staging-merge`.
- **Impact today.** Change admission is not affected, because it uses `latestStage`. But AC05 consumes postmerge identity ("merge tree equals the accepted staging candidate").
- The plan's forged-check test covers only Change admission. It must also widen `stagingEvidence` to `workflow_run` and bot events (P2-03 item 7).
- **Treatment.** Bind `stagingEvidence` like `latestStage`: run-name PR number, target-log binding (`pr`, `source`, `base`, `run`, `attempt`) and the receipt. Better, reuse `latestStage`. Extend the forged-check test to postmerge identity. If the owner prefers to defer, record that as a dated AC03 or AC05 scope note. Do not widen the accepted events while the function remains unbound.

### P2-09: major (AC02 test oracle). The test list misses cases that AC02 names, and the acceptance policy is not updated

- The tests AC02 requires that are missing from plan item 5:
  - "a stale head **during** deploy";
  - "two PRs (including the re-dispatch)", as an explicit two-PR interleaving;
  - "a failing promote that is not re-dispatched". The plan has a generic "failed head", but promote failure after deploy is the case that matters.
- Cases added by the findings above:
  - completion orders of the three workflows (P2-04);
  - main advancing while a run is pending (P2-05);
  - an owner's manual cancel that is not re-dispatched, and a re-dispatched run cancelled again (P2-06);
  - a no-op run that does not revoke admission (P2-07);
  - equal output not staged, and protected or different output staged without manual action (P2-02);
  - the end-to-end event fixture (P2-03).
- `.github/acceptance/issue-221.json` has AC02 `checks: []` and the `automated_scope` "Not implemented". The plan names no check id, no unittest, and no change to the `automated_scope`.
- **Treatment.** Add a named check, for example `AUTOSTAGE` mapped to a `test_issue221_acceptance` method, and the static policy test. Keep `REVIEW`, `CI-RUN` and `CONTROL`. Add a gate for the owner's `staging` environment policy (see Q4).

### P2-10: minor (AC02 security hygiene). Workflow_run input handling and static policy scope

- Filter by `workflow_run.path == '.github/workflows/site-checks.yml'` (and the workflow id), not only by name. A candidate branch can add a workflow named "Site basic checks". The `success` of the triggering run is only advisory; `requireAdmission` stays the gate.
- Static check:
  - no `${{ github.event.workflow_run.* }}` or PR-title or branch fields interpolated into `run:` or `script:` (pass them through `env`);
  - no artifacts downloaded from `github.event.workflow_run.id` (R04);
  - no `actions/cache` or setup-node `cache` in candidate-executing jobs. A `workflow_run` runs in the default-branch cache scope. None is used today (verified by grep).
- The static "`staging` jobs only from default-branch events" check must handle the dynamic `environment:` expression at `site-color-review.yml:562`. That job also runs on `pull_request` in preview mode.
- Pre-existing and unchanged: candidate local actions (`./.github/actions/*` in `site-release-checks.yml:408-612`) and candidate code run in main-context jobs. They get `ACTIONS_RUNTIME_TOKEN` and a read-only `GITHUB_TOKEN`, without the provider secret. The auto-trigger removes the owner's per-run decision over that execution. Name this residual in the PR, alongside the accepted preview residual.

### P2-11: minor (AC02 required-check behaviour). Renaming the PR-event job removes the documented recovery path

- `verifyRepositoryPR` falls back to `verifyPR`: the "full-route-recovery" path documented at `guides/SITE-STAGING.md:307-310` and `:662-671`. That fallback is the only `pull_request`-produced `Staging admission`.
- Renaming the job is allowed by AC02 and is safe for merge gating. `Change admission` (5453173) cannot be forged and stays required. The issuer does not consume `Staging admission` (`delivery-admission.cjs:502-506`). Change admission and the staging run both post the context.
- But the recovery procedure ("maintainer restores the old requirement set") loses its producer.
- **Treatment.** State in SITE-STAGING the new recovery: an owner `/stage` produces `Staging admission` through the staging run's merge-admission. Remove the dead `routes[3]` entry at `delivery-admission.cjs:19`. Correct the stale guide statement at `SITE-STAGING.md:663-668`.

### P2-12: minor (AC06 subset). Guide and record scope is incomplete

- These describe agent-posted `/stage` as the normal route and must become "retry only":
  - `guides/SITE-STAGING.md:391`, `:402-413`, `:540`, `:556-561`;
  - `AGENTS.md:80`.
- A REPOSITORY-WORKFLOW change needs a fresh workflow-guide record bound to its guide-scope digest (AC03 guide review). Record the R19 owner-step count before and after.

### P2-13: info (AC02 gate). Bootstrap and observation

- The implementing PR cannot auto-stage itself, because `workflow_run` definitions come from the default branch. Under R21 it takes the current `/stage` route once.
- The AC02 "one observed automatic run on a real PR" and CI-RUN must be a later PR. Say this in the plan and in the PR.
- The chain is Site basic checks (`pull_request`) → staging (`workflow_run`, level 2) → Change admission (`workflow_run`, level 3). It is at GitHub's limit. No further `workflow_run` consumer may hang off Change admission. AC05 must start its own chain, from the `pull_request` closed event, as `site-staging-merge` does.

### P2-14: info. Scope boundaries respected

- The plan does not touch `strict`, the merge-base rebinding, probes or profile rows (AC04), or production (AC05).
- It keeps `Staging admission` in the ruleset until AC04, consistent with the RULESET gate.
- The P2-05 option (b) would pre-empt AC04 if chosen and must then be recorded.
- Agents still never merge, enable auto-merge or approve deployments. The plan adds no such action.

## Answers to the plan's questions

1. **Deferring the per-PR build / global deploy split?** Not acceptable as an unrecorded deviation (P2-01). The given rationale is incorrect, because job-level concurrency keeps one run attempt and is already used by `promote`. Implement the split now, or obtain a dated owner decision that amends AC02.
2. **Skip auto staging only for the repository-only route?** No (P2-02). That selection has no comparison, so it both over-stages (rows 4 and 5) and can under-stage (rows 1–3 that the older technical route skips). Use the comparison-based `stagingInapplicable` from a secretless comparison inside the staging workflow. Record the AC02 wording clarification.
3. **Is keeping the required `Staging admission` safe until AC04?** Safe for **integrity**:
   - The context is forgeable by candidate workflows, but `Change admission` (5453173) is required and cannot be forged.
   - The issuer never consumes the `Staging admission` check.
   - Both trusted producers post it on the head.

   Not yet safe for **liveness or postmerge**, because of three gaps:
   - no-op auto runs revoke green results (P2-07);
   - the staging run's `begin-admission` posts an in-progress `Staging admission` on heads where staging is waived, if P2-02 is not fixed;
   - `stagingEvidence` is steerable (P2-08).

   Fix those, and keep a test that Change admission success always leaves a final `Staging admission` success on the exact head.
4. **The owner's `staging` environment branch policy limited to main: a precondition for merge or for the AC02 tick?** It is listed as an AC02 gate, so at minimum it is needed for the tick.
   - The auto-trigger itself does not widen secret exposure. It runs from main, and the candidate-YAML risk exists today through `pull_request`.
   - But AC02's security argument (N3) rests on it, and the static check only covers main's own YAML.
   - Recommendation: the owner sets and records the policy before merge. Also confirm that `staging` has no required reviewer or wait timer; either would stall auto runs, and I could not read it (403).
   - If the owner merges first, record an explicit acceptance, and treat the setting as a hard precondition of the first observed automatic run (CI-RUN).

## Trace matrix (AC02 obligation → plan → check or owner gate → status)

| AC02 obligation | Plan item | Proposed check / gate | Status |
| --- | --- | --- | --- |
| Owner, same-repo, Ready, non-Draft, after site-checks success on exact head | 1 | unit (owner, fork, Draft) | Partial: P2-03, P2-04, P2-07 |
| Only on routes needing staging (with AC01) | 1 (repository-only skip) | none | Defect: P2-02 |
| Default-branch definition; controller at main; secretless candidate build | 1 | static policy | Planned; P2-10 additions |
| Deployable bytes only from that job's artifact (R04) | implicit | none named | Add static check (P2-10) |
| Per-PR build group; global deploy-only group; lease before deploy; deploy completes | 3 (deviation) | lease test only | Blocker: P2-01; P2-05 |
| Re-dispatch only cancelled-pending; no loop on failure | 3 | 2 tests | Partial: P2-06 |
| Issuer verifies the staging run (path, event, controller, head, base, attempt) | 2, 4 | forged-check test | Partial: P2-03, P2-08 |
| PR-event `Staging admission` job renamed or removed; Change admission carries the verdict | 2 | none | Planned; P2-11 |
| `/stage` and dispatch only as retries | 1 | none | Planned; guides P2-12 |
| Four roles; one observed auto run; owner `staging` env policy; static default-branch check | — | REVIEW, CI-RUN, CONTROL; policy JSON not updated | P2-09, P2-13, Q4 |
| AC01 / AC03 not broken | — | — | Risk: P2-02 (AC01 intent); P2-03 item 7 and P2-08 (AC03 postmerge) |

## Unresolved owner decisions and next gate

- The owner decides P2-01: implement the split now, or amend AC02.
- A dated clarification of AC02's route wording (P2-02).
- The `staging` environment policy timing (Q4), and the residual in P2-10 (candidate code in main-context jobs without the per-run owner decision).
- Optional: the deferral of the `stagingEvidence` binding (P2-08), if not done here.
- Next gate: revise the plan for P2-01 to P2-09, then a fresh, narrow Requirements delta before implementation.
