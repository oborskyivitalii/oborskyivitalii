# Issue 221 iteration 2 — AC02 plan, revision 2 (author's proposal, a review subject)

Base: main `349cc1503b64a92ff3e60706d50b3ec34443ea18`. Scope: AC02 and its AC06 guide subset.
Revision 1 and the requirements preflight report (findings P2-01 … P2-14) are inputs:
`/tmp/iter2/plan-ac02.md`, `/tmp/review-out/iter2/requirements-preflight.md`.

## Owner decisions (recorded 2026-11-29 13:43 UTC on decision cards in the project thread; both chose option A)

- D-A (P2-01): a stale head's run is not cancelled; it may finish build and tests but every deploy
  step re-checks the lease and stops. AC02's "per-PR group so a new head cancels them" is amended to
  "a new head's run queues per PR; the old run cannot deploy".
- D-B (P2-06): no bot re-dispatch. The deploy job (`promote`) serializes by a lease wait instead of
  a global GitHub concurrency group, so no pending deploy is cancelled. AC02's re-dispatch rule is
  dropped.

## Design

1. Trigger (P2-04, P2-10). `site-color-review.yml` gains
   `workflow_run: workflows: [Site basic checks, Local navigation checks, Issue acceptance evidence], types: [completed]`.
   `target` accepts a `workflow_run` event only if: the triggering run's `path` is one of
   `.github/workflows/{site-checks,navigation,issue-acceptance}.yml`, `event == pull_request`, head
   repository is this repository, conclusion success; exactly one open PR with that head SHA; PR
   author is the owner; PR not Draft; base `main`; and the latest exact-head runs of all three
   workflows are completed successes (so the last completion starts staging). Event fields go
   through `env`, never into `script:`/`run:` text.
2. Staging need (P2-02). A new secretless job `output` in the staging workflow (controller at main,
   no secrets, read-only token) runs `output-digest.cjs compare` for merge-base and head, as
   Change admission does. `target`'s eligibility result plus `output` decide via the same
   `selection(..., comparison)` that the issuer uses: auto staging proceeds only if staging is not
   inapplicable (rows 1–3). `/stage` and owner dispatch keep today's behaviour (always stage).
   Dated AC02 clarification: "starts automatically when the AC01 selection with comparison leaves
   staging required".
3. Declined runs (P2-07). `workflow_run` runs are titled `Site auto staging PR #N`, with N from
   `workflow_run.pull_requests[0].number` (a run without exactly one PR is declined in `target`).
   Every declined run (ineligible, duplicate for a head that already has an accepted or
   in-progress attempt, or staging inapplicable) ends with `begin-admission` skipped and a
   `change-stage-target-skip` log line. `latestStage`, `targets()`, `stageIdentity`, `stagingEvidence`
   and the Change admission concurrency accept both titles but count a run as an attempt only if
   `begin-admission` did not skip; a completed run with `begin-admission` skipped is ignored, so a
   no-op run never revokes an earlier green result.
4. Concurrency (D-A, P2-03 item 2). Workflow-level group for `workflow_run` runs:
   `site-auto-stage-<head_sha>` (dedupes the three completions per head, cancel-in-progress false).
   `/stage`/dispatch keep `site-pr-staging`. `promote` drops the global
   `author-cloudflare-staging-alias` group and gains a lease step: before the first alias write it
   waits (bounded, 30 min) until no other `site-color-review` run has an in-progress `promote` job
   with a lower run id, then re-checks the PR head and main; on timeout it fails visibly.
5. Controller moved (P2-05). Under the current `strict` rule a main advance makes the PR stale
   anyway and the owner updates the branch, which creates a new head and a new auto run. So a
   "main controller moved" failure needs no restart in this iteration; AC04 replaces it. Recorded
   as a known limit, not an AC04 pre-emption.
6. Event and actor allow-lists (P2-03): `run-name`, workflow `concurrency`, `target.if`,
   `review-flow.controller()`, `admission.cjs` owner-actor checks (`:58`, `:296`, `:304`) accept
   `workflow_run` with `triggering_actor`/PR author equal to the owner instead of `actor`;
   `promote.if`; `stagingEvidence`; `latestStage`; `targets()`; `stageIdentity`;
   `change-admission.yml` filters. No bot actor is accepted anywhere (no re-dispatch).
7. `stagingEvidence` binding (P2-08): reuse the `latestStage` binding (title/target-log PR, source,
   base, run, attempt and the receipt) instead of trusting the newest `Staging admission` check.
8. PR-event job (P2-11): rename the `pull_request` job to `Preview admission observation`; remove the
   dead `routes[3]`; SITE-STAGING states that the recovery producer of `Staging admission` is the
   staging run's merge-admission (owner `/stage`).
9. Tests (P2-09): auto trigger accepted; each completion order of the three workflows; `edited`
   rerun of issue acceptance; non-owner author; fork; Draft; Draft-to-Ready toggle; re-run of Site
   basic checks after green staging (no revocation); equal output not staged; protected / different
   output staged; stale head before and during deploy; two PRs interleaving at the lease; failing
   promote not retried; main advancing while pending (fails, documented); forged `Staging admission`
   check for Change admission and for postmerge `verifyMerge`; end-to-end fixture
   target → begin-admission → promote → merge-admission → receipt → issuer → `verifyMerge`;
   static policy (staging-environment jobs only from default-branch events including the dynamic
   `environment:` at publish; no event fields interpolated into scripts; no artifacts from
   `workflow_run.id`; no caches in candidate-executing jobs). Acceptance policy: AC02 check
   `AUTOSTAGE` in `test_issue221_acceptance`, gates REVIEW, CI-RUN, CONTROL, ENV-STAGING (owner
   limits the `staging` environment branch policy to main and confirms it has no required reviewer
   or wait timer).
10. Guides (P2-12): SITE-STAGING (`:391`, `:402-413`, `:540`, `:556-561`, `:663-668`),
    SITE-CHECK-PROFILES, REPOSITORY-WORKFLOW, AGENTS `:80`: automatic staging is the normal route,
    `/stage` a retry. Fresh guide record; R19 owner-step counts before/after.
11. Bootstrap (P2-13): this PR is staged once by owner `/stage`; the observed automatic run is a
    later PR. The chain Site checks → staging → Change admission is at the three-level limit.
    Residual (P2-10): candidate code runs in main-context jobs without provider secrets, now
    without a per-run owner decision; named in the PR.
