# Exploratory / Interaction QA — issue 221 AC02 (automatic staging), PR 229 at c74a41e2

Verdict: **changes required** (one High, three Medium, four Low/Info findings).

This file replaced an older result at the same path, for PR 222 (2026-11-28). That file is kept unchanged as `exploratory.pr222-2026-11-28.md`, sha256 5ddb1c40…a853.

## Identity and inputs

- Candidate: `c74a41e27f34519f871a9d5b800e734167989dee` (implementation `fbff629b`); base `349cc1503b64a92ff3e60706d50b3ec34443ea18`; PR 229 (Draft), diff `349cc150..c74a41e2`.
- Prompts (SHA-256): common `agents/reviewers/README.md` 725c8432…a0e8, role `exploratory-interaction-qa.md` 280feac9…295a, packet `/tmp/iter2/packet.md` b074bfd7…7621.
- Sources inspected: `.github/workflows/site-color-review.yml` and `change-admission.yml` at head, `tools/staging/{auto-stage,lock,admission,review-flow}.cjs`, `tools/quality/delivery-admission.cjs`, `guides/SITE-STAGING.md` diff, issue 221 AC02 body and the two 2026-11-29 AC02 comments (D-A, D-B, 3.1 limits), plan revisions 3 and 3.1, live ruleset `protect-main` (read-only GET).
- I did not read other reviewers' outputs.

## Charter and bounds

The charter was to walk the owner's view (iPad: PR checks list, PR status comment, Actions list and notifications) through these journeys:
- push or new commit;
- three PR workflows completing in turn;
- Draft→Ready;
- PR-body edit;
- staging failure and retry;
- equal-output (waived) route;
- two PRs at once;
- re-runs;
- Change admission following staging.

Method:
- Reading the workflows, including hand-translating the concurrency expressions.
- Running modules with fixtures in a scratch clone `/tmp/qa2` at c74a41e2. The scripts are in `/tmp/qa2scr/` (`lockqa.cjs`, `elig.cjs`, `groups.cjs`).
- Exercising `lock.cjs` against a local bare remote.

Bound: one session; no GitHub writes; no hosted run of the automatic route.

Limit: `workflow_run` always uses the definition on main. PR 229 is also a Draft. So the automatic route **cannot run on hosted CI before merge**, and nothing in this report is a hosted observation of it. Hosted observations are limited to:
- the check runs on c74a41e2 (preview run only);
- recent Change admission job timings (used for the race estimate).

## Actions and expected vs observed

| # | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | `node --test tests/auto-stage.test.cjs` | pass | 8/8 pass |
| 2 | delivery-admission, prototype-admission, release-controller tests | pass | 44/78 pass. The failures are environmental: the publisher toolchain `node_modules` is absent ("Publisher dependencies are missing"), and 1 guide-review test needs the parser. Not diagnosed further. |
| 3 | `lockqa.cjs`: lock against a bare remote (15 cases) | exclusive; idempotent re-acquire; waits and times out; stops on head move; steal only when stale; release only own; unreadable recent holder fails | All as expected, with one exception: an annotated-tag holder is stolen immediately (E2-08). A 60-min wait at a 20 s poll made 180 polls. A simultaneous race gave exactly one winner. Re-run attempt 2 fails `assertHeld` with "post /stage to retry". |
| 4 | `elig.cjs`: `auto-stage.eligibility` fixtures | see rows | Ready + green → eligible. Partial completions → decline "admission still running". Draft (skipped) → decline. Body edit after staging → decline "head already has a staging attempt; post /stage to retry". A Change-admission-issued `Staging admission` check (`external_id` `change-admission/…`) does not count as an attempt. A bot-triggered source → decline. Main push → decline. |
| 5 | `elig.cjs`: `delivery-admission.targets()` for runs declined at `auto`, declined at `target` (waived), and cancelled while pending | no admission | All three throw "declined automatic staging run", so the Change admission run does nothing |
| 6 | `groups.cjs`: Change admission concurrency group per trigger | a declined run must not cancel a real admission | Declined and cancelled automatic runs get the **same** group `change-admission-Site staging PR #230` as the PR-workflow-triggered and eligible-staging-triggered admissions (E2-01) |
| 7 | Hosted check runs on c74a41e2 | preview only | Preview run lists new skipped jobs `auto`, `Public output comparison`, `deploy-lock`, `deploy-unlock`; `Change admission` and `Staging admission` are failure (Draft) |

## Owner journey as designed (staging-required route)

1. Push. The preview, Basic, navigation and acceptance runs start.
2. Each of the three PR workflows completes. Each completion starts one "Site staging PR #N" run (per-PR group, one pending slot) and one Change admission run.
3. The earlier completions decline in the `auto` job. Those runs are green and appear only in Actions.
4. The last completion is eligible. Its `auto-output` job takes about 70 s. Then `target` and `begin-admission` run, and begin-admission puts an in-progress **Staging admission** check on the PR head. This is the first PR-visible sign of staging.
5. Meanwhile the Change admission run started by that same completion reports a red **Change admission**, with "… then dispatch this PR again" (E2-02).
6. The staging run builds, runs the regression, waits for the lock, promotes, and sets Staging admission green. It also updates the comment.
7. Its completion starts Change admission. When Change admission completes, both checks are green.

The design follows D-A and D-B. The problems below lie in what happens around this path.

## Findings

### E2-01 — High — Declined or cancelled automatic staging runs cancel the real Change admission; in the equal-output route admission never issues

**Source:**
- `.github/workflows/change-admission.yml`, concurrency group: falls back to `workflow_run.display_title` for any not-skipped, owner, main-owned staging run; `cancel-in-progress: true`.
- `site-color-review.yml`: the declined paths of `auto` and `target` finish with conclusion success.

**Mechanism:**
- Every completion of a non-attempt automatic run enters the PR's Change admission group and cancels the in-progress admission. This covers runs declined at `auto`, runs declined at `target` because the output is waived, and pending runs that GitHub cancelled.
- The run that replaces the cancelled admission then does nothing: `targets()` throws "declined automatic staging run" (actions 5–6).
- The base workflow already gives other non-attempts ("bot or chatter comments") their own group for exactly this reason. Declined automatic runs are a new kind of non-attempt and do not get one.

**Equal-output / repository-only route** (the AC01/AC02 simplification):
- Site basic checks is the last completion (about 12 min on PR 218). That completion starts Change admission C3 and staging S3 at the same moment.
- C3 path: configuration about 12 s → output about 70 s → issuer about 45 s. That is about 2.5 min, from hosted runs 46273718918, 46272879413 and 46274781534.
- S3 path: `auto` → `auto-output` (the same build) → `target` declines. That is about 2 min.
- So S3's completion lands while C3 is in the issuer and cancels it.
- The always() step `finishChangeAdmission(passed=false)` then sets the required **Staging admission** to "Change admission blocked". No later event re-admits the PR.

**PR-body edit:** acceptance re-runs. Its Change admission is cancelled about 1 min later by the auto run that declines with "already has an attempt".

**Owner experience:** red Change admission and Staging admission checks with no automatic recovery. The only way out is a manual dispatch of "Change admission preparation". The guide tells the owner the opposite ("Admission follows automatically after these checks").

**Affected:** AC02 ("No /stage, dispatch or PR-body edit is needed"; "Change admission automatic") and the intent of AC01's waived route.

**Treatment:**
- Make non-attempt automatic staging completions unable to cancel. For example, put a staging completion whose `workflow_run.event == 'workflow_run'` in a non-cancelling group (`run_id`), or in a group with `cancel-in-progress: false`, and let `targets()` drop the declined ones. Alternatively, stop the declined path from producing a completion event that admission listens to.
- Add a static test: no non-attempt automatic staging completion may share a cancel-in-progress group with an admission started by a PR workflow.

### E2-02 — Medium — During normal automatic flow the owner is told to perform manual steps that are unnecessary or wrong

Messages the owner sees (source → text → reality):
- **Change admission check, during every staging run (about 30+ min):** `delivery-admission.cjs` `completed()` / `latestStage()` → "Wait for the selected checks, then dispatch this PR again" / "Complete owner staging for this exact PR, then dispatch it again". In reality admission reruns automatically when staging completes.
- **Change admission check, after staging failed:** "Repair or complete the selected checks, then dispatch this PR again". The real retry is `/stage`, because auto never retries.
- **Lock job error, PR head moved:** `deploy-lock` → "No staging deploy: head moved. Post /stage to retry." The new head stages automatically.
- **Publish error, PR head moved:** `review-flow.cjs` `lease()` → "PR head moved; start a fresh run". Same situation: the new head stages automatically.
- **Auto summary on body edit after a successful staging:** auto decline → "head already has a staging attempt; post /stage to retry". Nothing needs a retry.
- **Waived-vs-required disagreement:** the issue comment of 2026-11-29 (3.1 limits) promises the message "staging required: post /stage". That text is not implemented anywhere (`grep`); the owner gets "missing genuine owner staging execution … dispatch it again".
- **Preview comment:** "Minimal hosted smoke passed. Staging regression has not run." It gives no hint that staging starts automatically. The repository-only line says "dispatch Change admission for this PR" (pre-existing text, now contrary to AC02).

**Affected:** AC02 (owner needs no manual trigger) and owner clarity.

**Treatment:**
- Route-aware next actions: "staging is running; admission reruns automatically" / "post /stage to retry this head" / "superseded by head X; nothing to do".
- Implement the promised disagreement text.

### E2-03 — Medium — The PR status comment misreports lock outcomes and never names the only retry

**Source:** the `status-comment` job's needs omit `deploy-lock`.

**Mechanism:**
- When the lock times out (60 min) or the holder is unreadable, `promote` is skipped. The comment then falls through to "Bounded staging regression passed, but promotion failed. Check recovery evidence." Promotion was never attempted, and there is no recovery to check.
- No failure line names `/stage`. Examples: "Bounded staging regression failed or is incomplete; staging was not promoted.", and the lock or promotion lines.
- Automatic staging never retries a head (3.1 limit). Unless the owner remembers the guide, this is a dead end on the PR.

**Affected:** AC02 (only `/stage` retries; the owner must be able to find it).

**Treatment:**
- Add `deploy-lock` to the needs and give it its own status lines ("waited 60 min for the staging lock; not deployed").
- Append "Post `/stage` to retry this head" to every failed automatic outcome.

### E2-04 — Low — The waived route is invisible on the PR, and an older head's staging row stays

When staging is waived, by design (R3-8) the declined run writes no comment. The comment state is keyed by mode, so the **Staging** entry from an earlier head remains, with its old source and possibly "passed" plus a "Verified staging" link. The waiver itself is recorded only in an Actions summary and, if E2-01 does not cancel it, in Change admission's summary.

**Treatment:** let the target-declined (waived) path update the Staging row: "waived: built output equals merge-base (digests …)". Runs declined at `auto` stay silent.

### E2-05 — Low — GitHub's re-run buttons on an automatic run misbehave

- **"Re-run all jobs":**
  - Attempt 2's `auto` finds attempt 1's own `Staging admission` check, declines, and goes green as a no-op.
  - `latestStage` reads only the latest attempt and then skips the run (no begin-admission), so a successful attempt 1 stops counting. The next admission reports "missing genuine owner staging execution".
  - `stagingEvidence` (after merge) also skips it: `run.run_attempt !== attempt` from the `external_id` `N/1`.
- **"Re-run failed jobs":** after a promote failure it fails on the lock assertion. This one is documented in the guide.

On an iPad these buttons are the obvious recovery.

**Treatment:**
- In the guide and in the failure text: "do not re-run automatic staging; post `/stage`".
- Optionally, decline a re-run attempt of an automatic run explicitly in `target` with that message.

### E2-06 — Low — Noise

- Per head, two or three "Site staging PR #N" runs appear in Actions. Most of them are green no-ops, and some are cancelled while pending.
- Every push to main (the navigation workflow) creates a "Site staging PR #" run with an empty number, plus a Change admission run.
- The PR checks list of every preview now adds skipped `auto`, `Public output comparison`, `deploy-lock` and `deploy-unlock` (observed on c74a41e2). The name `Public output comparison` duplicates Change admission's job.
- Under D-A, superseded-head runs end red ("PR head moved"), so each superseded head sends the owner a failure notification.

**Treatment:**
- Restrict the `workflow_run` source to `pull_request` events in the `if` and run-name.
- Give the automatic-only jobs distinct names or conditions so they do not list on preview runs.
- Optionally end a superseded run neutral instead of red.

### E2-07 — Low/Info — Two PRs share one stable alias with no notice

The lock serializes deploys correctly: in simulation the waiter acquires after the holder completes, and the race has one winner. But after PR B promotes, PR A's comment still says "Verified staging" and links the stable alias, which now serves B.

**Treatment:** label the stable link "latest staging (may since serve another PR)" and point to "Exact tested candidate" as the PR's own bytes.

### E2-08 — Low — A non-commit lock object is stolen immediately

**Source:** `lock.cjs` `read()` returns `time: 0` for a non-commit object.

**Mechanism:** an annotated tag at `staging-alias-lock` counts as older than 2 h and is taken over at once (lockqa case 14). R31-5 says a malformed holder is stale only if older than 2 h. The impact is small because the lock is cooperative.

**Treatment:** read the tagger date, or treat a non-commit object as unreadable-recent.

### Info

- `workflow_run` chaining reaches PR workflow → staging → Change admission, three levels. My understanding is that this is GitHub's documented chaining limit, so there is no headroom for a further `workflow_run` consumer.
- The first real automatic run can only be observed after merge. AC02 already lists this as a human or dependency gate.

## Journeys examined without new findings

- Draft run: declined.
- Draft→Ready: `ready_for_review` triggers all three source workflows.
- Partial completions: declined.
- One attempt per head across all routes.
- A late completion from an old head stages the current head.
- Comparison error leads to staging.
- Lock acquire, wait, timeout, head-moved, steal-stale, release-own-only and race.
- Lock assertion before promote and before rollback.
- The `Staging admission` check from Change admission is not counted as a staging attempt.
- Bot-triggered or fork sources: declined.

## Proposed regressions (not executed)

| Case | Proposed home |
| --- | --- |
| E2-01: Change admission group for a declined, waived or cancelled automatic staging completion never equals a cancelling PR admission group | static workflow test in `tests/auto-stage.test.cjs` (Source profile) |
| E2-02 / E2-03: status-comment and next-action text per automatic outcome (running, failed, lock timeout, superseded, waived) | `tests/auto-stage.test.cjs` / `review-flow` tests (Source profile) |
| E2-05: a re-run attempt of an automatic run is declined with a `/stage` message, and `latestStage` treatment of attempt 1 is pinned | delivery-admission tests (Source profile) |
| E2-08: annotated-tag holder is treated as unreadable-recent | lock test |
| Real hosted automatic run: two PRs, a new head mid-run, equal-output PR | postmerge observation (AC02 human gate, manual/deferred owner) |
