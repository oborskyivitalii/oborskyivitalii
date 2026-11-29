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

## Revision 3 — changes for Q2-01 … Q2-14 (these override revision 2 where they differ)

- R3-1 Deploy lock (Q2-01, Q2-02, Q2-14). A real mutual-exclusion lock on the staging alias:
  - Primitive: the tag `refs/tags/staging-alias-lock`, pointing at an annotated tag object whose
    message is the holder `run_id/attempt`. Acquire = `git push` creating the tag (atomic on the
    server; fails if it exists). Steal a stale lock = `git push --force-with-lease=refs/tags/staging-alias-lock:<observed object>`
    after the holder run is verified completed (compare-and-swap; a concurrent steal loses).
    Release = lease-guarded delete by the holder. Tag rulesets: none exist (only branch rulesets).
  - Jobs: new `deploy-lock` job (needs full; trusted main checkout only, no candidate code, no
    environment, no secrets, `contents: write` only) polls up to 60 min (job timeout 70) and
    acquires. `promote` (staging environment, secrets, no write token) needs `deploy-lock`, then runs
    its recovery/`prior` checks, the head/main lease and the alias write (so no secret is held while
    waiting and the checks are fresh). New `deploy-unlock` job (`if: always()`, needs
    deploy-lock + promote, same limited permissions) releases only if it still holds the lock.
    The global `author-cloudflare-staging-alias` concurrency group is kept as well, as defence in
    depth for `site-staging.yml`; `site-staging.yml` gains the same lock/unlock jobs around its alias write.
  - Timeout: a run that cannot acquire within 60 min fails visibly, no deploy.
- R3-2 Recovery allow-lists (Q2-03). `findRecovery` (`review-flow.cjs:448-452`),
  `tools/pages/controller.cjs:18,80`, `tools/pages/migration.cjs:93`, `tools/release/staging-policy.cjs`
  and `tools/release/controller.cjs` accept a `workflow_run` staging run under the same binding as
  `/stage` runs (main controller, owner triggering actor, target binding log, promote success).
  A full grep for `issue_comment` / `workflow_dispatch` allow-lists over tools/ and .github/ is part
  of the change, with each site listed in the PR.
- R3-3 One title (Q2-04). All staging runs keep `Site staging PR #N`; for `workflow_run` the number is
  `github.event.workflow_run.pull_requests[0].number`. Automatic runs are told apart by `event`.
- R3-4 Attempt rule (Q2-05). For `workflow_run` runs only: a run counts as an attempt once its
  `begin-admission` job has started (status in_progress or completed, conclusion not skipped).
  Runs with no jobs, a failed or in-progress `target`, or `begin-admission` skipped/absent are
  ignored by every consumer (`latestStage`, `targets()`, `stageIdentity`, `stagingEvidence`,
  `findRecovery`, Change admission group). `/stage` and dispatch runs keep today's rule.
- R3-5 One attempt per head (Q2-06). `target` declines a `workflow_run` run if the head has any
  earlier attempt from any route (`/stage`, dispatch or automatic; accepted, failed or in progress).
  After a failure only an owner `/stage` retries.
- R3-6 Comparison errors (Q2-07, Q2-12). The in-workflow `output` job is read-only (`contents: read`,
  no environment, no secrets, no cache) and can only waive: any failure, timeout or missing result
  means stage. Change admission never consumes it and decides on its own comparison. If they
  disagree (staging waived here but required by Change admission), Change admission blocks with
  "staging required: post /stage" — a recorded residual, expected only on comparison errors because
  both use the same main controller, merge-base and deterministic build.
- R3-7 Per-PR queue (Q2-09 wording). Workflow-level group for `workflow_run` runs is
  `site-auto-stage-<PR number>`, cancel-in-progress false (a newer pending run for the same PR may
  replace an older pending one; that older one is for the same PR and is redundant or stale).
- R3-8 Status comment (Q2-08). Declined runs never write the site-review comment.
- R3-9 Actor (Q2-11). `workflow_run` runs require `github.event.workflow_run.triggering_actor.login`
  equal to the owner AND the PR author equal to the owner.
- R3-10 Path filter (Q2-13) is hygiene, not a control; `requireAdmission` remains the gate.
- R3-11 Issue amendment (Q2-09). Before implementation, a dated scope comment on issue 221 records
  D-A and D-B and the AC02 clarification; the AC02 body text and `.github/acceptance/issue-221.json`
  are amended in the implementation PR.
- R3-12 Tests added (Q2-10): lock acquire/contend/steal-stale/lost-race/timeout/release-only-own;
  site-staging.yml uses the lock; recovery after an automatic promotion; one-title mapping in the
  Change admission group; attempt rule for jobless, target-failed and in-progress runs; failed head
  not restaged automatically; comparison failure → stage; declined run writes no comment.

## Revision 3.1 — changes for Q3-01 … Q3-10 (override earlier text where they differ)

- R31-1 Lock ownership on re-runs (Q3-01). The holder identity is `run_id/run_attempt`. `promote` reads
  the remote tag (`git ls-remote` + tag object) and asserts it names its own run id and attempt
  before its first alias write and again immediately before each deploy or rollback write; a
  "re-run failed jobs" attempt therefore re-acquires in a fresh `deploy-lock` attempt or fails.
  `deploy-lock` is never reused across attempts: it asserts `GITHUB_RUN_ATTEMPT` equals the attempt it writes.
- R31-2 Per-PR queue (Q3-02). Every `workflow_run` run re-evaluates eligibility against the PR's
  *current* head (not the triggering run's head): it proceeds for the current head if all three
  exact-head workflows succeeded and the current head has no attempt, otherwise declines. So a late
  old-head completion that replaces a pending run still stages the current head. Group key falls
  back to `run_id` when the event carries no PR number.
- R31-3 Head recheck in the lock wait (Q3-03). `deploy-lock` re-checks the PR head and main each poll
  and exits (no lock) when the head moved.
- R31-4 Permissions (Q3-05). Lock jobs: `contents: write`, `actions: read`, `pull-requests: read`;
  `persist-credentials: false` on every checkout and the push uses an explicit token header only in
  that step; separate checkout paths for main and candidate in the `output` job (Q2-12); no caches
  anywhere (static check), with the latent cache residual named.
- R31-5 Steal and release (Q3-06). Single form `git push --force-with-lease=refs/tags/staging-alias-lock:<expected>`
  where `<expected>` is empty for acquire and the observed object for a steal. A holder is stale
  only if its exact run attempt is completed; a malformed holder message is treated as stale only
  if the tag object is older than 2 h, otherwise wait. After a push with a lost acknowledgement the
  job re-reads the tag and treats "names me" as acquired. Release re-reads the remote holder and
  deletes with a lease only if it names this run attempt.
- R31-6 Write-token job guards (Q3-07). Lock jobs run only on default-branch events, check out only
  main, consume no candidate outputs or artifacts (static check). Residual named: the lock is
  cooperative; any token with `contents: write` (a branch workflow or the owner's token) can delete
  the tag.
- R31-7 Feasibility (Q3-04). The tag points at a blob containing the holder line (no tree, so no
  workflow-file push rule applies). The first postmerge use is an explicit observation in the PR.
- R31-8 Attempt rule (Q3-09). A `workflow_run` run counts as an attempt as soon as its
  `begin-admission` job exists with a non-skipped status (queued included).
- R31-9 `site-staging.yml` (Q2-14, Q3-10). Not locked; instead a static check asserts its staging path
  stays off while `SITE_PR_STAGING_ENABLED` is the active route (the legacy path's removal is AC04
  probe cleanup). The global `author-cloudflare-staging-alias` group stays on both writers.
- R31-10 Issue record (Q2-09). A second dated issue comment records: only `/stage` retries a failed
  head; the 60-minute lock timeout and that the lock has no strict queue order; the
  comparison-disagreement residual; the `strict` limit for a main advance.
