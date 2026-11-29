# Issue 221 iteration 2 — proposed AC02 implementation plan (author's proposal, a review subject)

Base: main `349cc1503b64a92ff3e60706d50b3ec34443ea18` (PR 222 merged: AC01, AC03, AC06 subset).
Scope of this iteration: AC02 only, plus the AC06 guide subset for AC02. AC04 (strict off, merge-base
binding, restage, probes, profile rows) and AC05 (automatic production) stay later iterations.

## Observed facts on main (for the reviewer to verify)

- Staging today starts only from an owner `/stage` comment or an owner `workflow_dispatch` of
  `.github/workflows/site-color-review.yml` (`review-flow.cjs` `controller()` / `stageComment()`).
- The `pull_request` run of the same workflow has a job named `Staging admission`
  (`verifyPR`/`verifyRepositoryPR`). It fails while staging has not run, and is refreshed only by a
  PR `edited` event. On PR 222 that forced a PR-description edit after staging and a second
  Change admission dispatch.
- The Change admission issuer (`tools/quality/delivery-admission.cjs`) requires, per `routes`, the
  latest `pull_request` run of `site-color-review.yml` with job `Staging admission`, and for staged
  routes also verifies the staging run itself (`latestStage`, `stageJobs`).
- Change admission's own run creates an Actions-app check named `Staging admission`
  (`beginChangeAdmission` / `finishChangeAdmission` in `tools/staging/admission.cjs`), and the staging
  run creates one in `begin-admission`/`merge-admission`. The ruleset requires `Staging admission`
  (app 15368) and `Change admission` (app 5453173).

## Proposal

1. Auto trigger. Add `workflow_run: workflows: [Site basic checks], types: [completed]` to
   `site-color-review.yml`. It is treated as a staging request only when: conclusion `success`,
   triggering event `pull_request`, head repository equals the repository, exactly one open PR whose
   head SHA equals `workflow_run.head_sha`, PR author is the owner, PR is not Draft, base is main,
   and the AC01 selection at the exact head is not the repository-only route. Controller runs from
   main (`context.ref`), candidate build stays in the existing secretless jobs. `/stage` and owner
   dispatch remain as retries.
2. Admission. Drop the `pull_request` `Staging admission` job from the issuer's `routes`; staged
   routes are verified only through the main-owned staging run (`latestStage`), which now also
   accepts the `workflow_run` event. Rename the `pull_request` job so it no longer produces a
   `Staging admission` context (it becomes a non-required observation). The required
   `Staging admission` context is still produced by Change admission's own check and by the staging
   run's merge-admission check, so no ruleset edit is needed in this iteration; removing it from the
   ruleset stays in AC04.
3. Concurrency. Keep the current global `site-pr-staging` group for the whole staging run (one
   staging deployment at a time, never cancelled in progress). A newer pending run replaces an
   older pending one; to restore it, the staging run's final always-run job re-dispatches each open
   owner PR whose latest auto staging run concluded `cancelled` before any deploy job started, whose
   head is unchanged and which has no failed or in-progress attempt on that head. (Deviation from
   the AC text, which asks for per-PR build concurrency and a global deploy-only group: proposed to
   defer that split, because the existing run binds build, publish and regression in one attempt
   identity that admission authenticates.)
4. Change admission concurrency/trigger accepts a staging run started by `workflow_run` or by the
   bot re-dispatch (triggering actor is then not the owner); the issuer still binds PR head, base,
   attempt and the controller SHA.
5. Tests: auto-trigger accepted; non-owner author; fork; Draft; head moved before deploy (lease);
   repository-only route not staged; forged `Staging admission` check from a branch workflow does
   not satisfy Change admission; re-dispatch of a cancelled-pending run; no re-dispatch for a failed
   or in-progress head; static policy that `staging`-environment jobs run only from default-branch
   events and that no secret-holding job checks out or executes head code.
6. Guides: SITE-STAGING, SITE-CHECK-PROFILES and REPOSITORY-WORKFLOW describe automatic staging.

## Questions for review

- Is item 3's deferral of the per-PR build / global deploy split acceptable against AC02's text, or
  must it land now?
- Is skipping auto staging only for the repository-only route enough, given that the output
  comparison (AC01) runs later in Change admission and may waive staging for other routes?
- Is keeping the `Staging admission` required context (produced by admission runs) safe until AC04?
- The owner-side gate "limit the `staging` environment branch policy to main" is an owner setting;
  is it a precondition for merging this iteration or for the AC02 tick only?
