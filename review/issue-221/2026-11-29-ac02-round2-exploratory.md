# Exploratory / Interaction QA, round 2: issue 221 AC02 (automatic staging), PR 229 at 4f9aa46d

**Verdict: changes required (minor).** There is no High finding. The round 1 blocker E2-01 is resolved. Two Medium findings remain, both about the owner's messages. There are also six Low findings and one Info.

## Identity and inputs

**Candidate:**
- Head: `4f9aa46da20b3d8b3f3735706142c84d25b172ee`. The fix commit is `dbdf27b9`.
- Base: `349cc1503b64a92ff3e60706d50b3ec34443ea18`.
- Round 2 delta: `c74a41e2..4f9aa46d`.
- PR 229 is a Draft.

**Prompt and packet hashes (SHA-256):**
- Common contract `agents/reviewers/README.md`: 725c8432…a0e8.
- Role prompt `exploratory-interaction-qa.md`: 280feac9…295a. Both are unchanged since round 1.
- Packet `/tmp/iter2/packet-r2.md`: 6f7b3ccb…6578.

**Sources read:**
- Workflows at the head: `site-color-review.yml` (auto, target, begin-admission, deploy-lock, promote, status-comment) and `change-admission.yml`.
- `tools/staging/{auto-stage,lock,admission,review-flow}.cjs` and `tools/quality/delivery-admission.cjs`.
- The relevant sections of `guides/SITE-STAGING.md`.
- `.github/acceptance/issue-221.json`, including the new AUTO-RUN and AUTO-RESIDUAL gates.
- The round record `review/issue-221/2026-11-29-ac02-review-rounds.md`.
- The issue 221 AC02 text and the 2026-11-29 comments, including the 3.1 limits. The PR 229 body, read with REST GET.
- My own round 1 report, `/tmp/review-out/iter2/exploratory.md`, which the packet supplied as a prior input.

I did not read other round 1 or round 2 reviewer outputs. `round2/requirements.md` was present in the output folder and I left it unopened.

## Charter and bounds

The charter was to rewalk, as the owner sees it, the journeys that round 1 found broken or left open:
- the waived (equal-output) route;
- the body edit after staging;
- a new head pushed mid-staging (D-A);
- a staging failure and its retry;
- the lock: wait, timeout, unreadable holder, transient errors;
- re-runs;
- two PRs.

The new question for this round was concurrency between automatic staging and Change admission under the new admission group. For each journey I checked which message the owner gets on the PR checks list, in the status comment and in the run summary.

Method:
- Code reading.
- A hand translation of the new concurrency expression.
- Fixtures against the real modules in a scratch clone `/tmp/qa3` at `4f9aa46d`. The scripts are in `/tmp/qa3scr/`:
  - `groups.cjs`, sha256 7abfa414…244c
  - `lockqa.cjs`, sha256 dcfee8d2…4e9b
  - `msgs.cjs`, sha256 69975695…d5b8
- The lock run against a local bare remote.

Bound: one session; no GitHub writes.

Limit: `workflow_run` uses the definition on main, and PR 229 is a Draft, so **no automatic run, lock use or Change admission after staging was observed on hosted CI**. The only hosted observations are:
- the runs on `4f9aa46d`: the three PR workflows are skipped because the PR is a Draft, and the preview succeeded;
- confirmation that PR pushes run with `actor` and `triggering_actor` set to the owner, so the auto route's owner-trigger condition would hold.

## Actions: expected vs observed

| # | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | `node --test` auto-stage, delivery-admission, prototype-admission, release-controller (toolchains installed with `npm ci --ignore-scripts`) | pass | 85/85 pass |
| 2 | `groups.cjs`: Change admission group per trigger at the head | declined, cancelled or eligible automatic completions never share the PR group | PR workflow, preview, `/stage` and dispatch → `change-admission-Site staging PR #230`. Eligible, declined, cancelled-pending and main-push automatic runs → `change-admission-automatic-staging-<run_id>`. **E2-01 is resolved.** |
| 3 | Reading `targets()` and `latestStage()` together with the new groups | a declined run's admission is a no-op; an accepted run's admission re-evaluates the current head | As expected: `automaticAttempt(jobs)` fails for a skipped or absent `begin-admission`, and `configuration` ends with a notice. There is no expected-head check for staging sources, so a superseded-head attempt evaluates the current head. |
| 4 | Concurrency walk: last PR completion; body edit during or after staging; push mid-staging with S2 pending behind S1; owner dispatch during the staging-completion admission | no lasting wrong verdict | The staging run's begin-admission `Staging admission` check, or the later admission's check, is always created after the competing red one, so the final green comes from the newest check. No lasting wrong verdict was found. One timing-dependent case is under Info. |
| 5 | `msgs.cjs`: `completeJobs` messages for a staging run that is running, failed in regression, or failed on the lock | route-aware next action | running → "Wait for the selected checks; admission runs again when they complete." Regression failure **and** lock timeout → "required workflow failed / Repair the selected checks and push; admission runs again when they complete." (E3-01) |
| 6 | `lockqa.cjs` 1: unreadable recent holder, 60 min fake clock | waited out, then a timeout with a message | 180 polls, then `{acquired:false, reason:'timed out'}`. The workflow message names "another staging deploy" (E3-06). |
| 7 | `lockqa.cjs` 2: annotated-tag holder (round 1 E2-08) | not stolen while it is recent (the R31-5 rule; the round record says this is "covered by the two-hour rule") | **Acquired at once**: `readOnce` still returns `time: 0` for a non-commit object (E3-05) |
| 8 | `lockqa.cjs` 3: one transient error from `stillWanted` (pulls.get returns 502) | the wait continues (the fix commit says "transient poll errors do not end the wait") | The wait ends on the first error: `stillWanted()` sits outside the try (E3-07) |
| 9 | `lockqa.cjs` 4: `isStale` returns 502 twice, then the holder is complete | acquired | Acquired |
| 10 | `lockqa.cjs` 5: masking in `gitAuth` | the basic value is masked | The base64 value is passed to the mask callback |
| 11 | Status-comment branches read with the new `deploy-lock` need | each outcome names its next step | Lock not taken → correct, and it names `/stage` (E2-03 partly fixed). Regression failure, "Build/deployment failed", merge-admission failure, the repository-only line and the preview line are unchanged (E3-01, E3-02, E3-04). |

## Round 1 findings: status

| ID | Round 1 | Status at 4f9aa46d |
| --- | --- | --- |
| E2-01 | High: a declined automatic completion cancels Change admission | **Resolved** (actions 2–4; static test "an automatic staging completion can never cancel a real Change admission"). The equal-output route and the body edit after staging now keep the PR-workflow admission. |
| E2-02 | Medium: wrong manual instructions | **Partly resolved.** Admission texts now say "admission runs again", and the lock head-moved text is right. Still open: failed staging says "push" (E3-01); the other head-moved paths (E3-02); the disagreement text (E3-03); the repository-only line (E3-04). |
| E2-03 | Medium: the status comment misreports the lock and never names `/stage` | **Partly resolved.** The lock branch is added, and the promote failure names `/stage`. A regression failure, the most common failure, still gives no next step (E3-01). |
| E2-04 | Low: waived head invisible on the PR; an old Staging row stays | Open. The author accepts it as a residual, but it is not in AUTO-RESIDUAL (E3-08). |
| E2-05 | Low: re-run buttons | Guide updated ("a re-run of an automatic run declines"). The hidden effect is not documented (E3-08). |
| E2-06 | Low: noise | Open, accepted residual. Main-push runs still create "Site staging PR #" runs plus a Change admission run (action 2, last row). |
| E2-07 | Low/Info: shared stable alias | Open, accepted residual |
| E2-08 | Low: a non-commit lock object is stolen at once | **Not resolved**, and the disposition is factually wrong (E3-05) |

## Findings

### E3-01 — Medium — For a failed staging run, Change admission says "push", never `/stage`, and the status comment gives no next step

**Source:**
- `tools/quality/delivery-admission.cjs`: `completeJobs()` → `completed(run,'required workflow')`. Its next action is the generic "Repair the selected checks and push; admission runs again when they complete."
- `site-color-review.yml` `status-comment`: the regression-failure branch says "Bounded staging regression failed or is incomplete; staging was not promoted."

**Mechanism:**
- Any failed staging attempt fails `completed(run)` before any per-job message. This covers a regression flake, a lock timeout and a promote failure. So the required Change admission check always says "required workflow failed … Repair the selected checks and push". It does not name staging or `/stage`.
- For a lock timeout and a promote failure, the status comment says "Post /stage to retry" at the same time. The two places the owner reads give contradictory instructions.
- For a regression failure, the status comment names no next step at all.
- Automatic staging never retries a head. The owner who follows "push" must invent a commit, and an empty commit is outside any documented flow.

**Affected:** AC02 ("`/stage` and dispatch remain only as retries"; the owner can find the retry). This is the remainder of E2-02 and E2-03.

**Treatment:**
- When the failed run is a staging run, use a staging-specific next action: "Staging failed for this head; post /stage to retry (or push a fix). Admission runs again when staging completes."
- Add " Post /stage to retry." to the regression-failure, build/deploy-failure and merge-admission-failure status lines.
- Add a message test per outcome.

### E3-02 — Medium — A new head pushed mid-staging (D-A) still produces "start a fresh run" or "Build/deployment failed" outside the lock path

**Source:**
- `tools/staging/review-flow.cjs:91` `lease()` → "PR head moved; start a fresh run".
- This lease is called in `target` (line 225), `begin-admission`, `publish` (line 721) and `promote` (line 1014).
- Status comment: "Build/deployment failed; no accepted update." (publish lease), or "…promotion failed. Check recovery evidence. Post /stage to retry." (promote lease).

**Mechanism:**
- The fix changed only the `deploy-lock` text to "the new head stages on its own".
- When the head moves before or during `publish`, the superseded run ends red with "start a fresh run". The PR comment's Staging row then reads "Build/deployment failed".
- When the head moves after the lock is taken, the comment says "promotion failed … Check recovery evidence. Post /stage to retry". Nothing was deployed, and the new head stages by itself.
- Pushing during staging is a normal journey. Each such push sends a failure notification, and the PR shows a wrong instruction until the new head's run writes its row.

The round record says "a head that moved says the new head stages on its own". That is true only for the lock path.

**Affected:** AC02 new-head rule (D-A), and E2-02.

**Treatment:**
- Give `lease()` a D-A-aware message for the automatic route ("PR head moved; this run stops and the new head stages on its own").
- Add a status-comment branch for a moved head, for example by checking `headCurrent` before choosing the line.
- Optionally end the superseded run neutral instead of red.

### E3-03 — Low — The disagreement case (staging waived, Change admission requires staging) tells the owner staging "starts automatically"

**Source:** `latestStage()` / `stageReceipt()` → "Staging required: it starts automatically for an owner Ready PR; if that attempt failed, post /stage. Admission runs again when staging completes."

**Mechanism:**
- When the staging-side comparison waived staging, no attempt exists and none will start.
- The 3.1 limits comment of 2026-11-29 promised the exact text "staging required: post /stage". The PR body also says `/stage` is needed in this case.
- The owner reads "starts automatically … if that attempt failed" and waits. Nothing tells them that the automatic run was waived. The waived run also writes no PR comment (E2-04).

**Treatment:** when no attempt exists for the head, say "Staging required and no staging attempt exists for this head (automatic staging waived it or did not start): post /stage."

### E3-04 — Low — The repository-only status line still tells the owner to dispatch Change admission

**Source:** `status-comment` → "Repository-only: … Complete source/RI/owning checks, then dispatch Change admission for this PR."

**Mechanism:** Change admission starts automatically on PR workflow completion, so a manual dispatch is no longer needed. The preview line, "Staging regression has not run.", also gives no hint that staging follows automatically. Both lines are unchanged from round 1 (E2-02).

**Treatment:** use "Change admission runs automatically when the checks finish", and on preview "staging starts automatically when the three checks are green".

### E3-05 — Low — E2-08 is not fixed: an annotated tag at `staging-alias-lock` is taken over immediately

**Source:** `tools/staging/lock.cjs` `readOnce()`: `if (type !== 'commit') return { object, holder: null, time: 0 }`.

**Mechanism:** `clock() - 0 > staleUnreadableMs`, so the object counts as stale and is stolen on the first poll (action 7). The round record says "E2-08 is covered by the two-hour rule above". That does not match the code.

**Affected:** plan R31-5 (a malformed holder is stale only once older than two hours). The impact is small because the lock is cooperative, but the record misstates the behaviour.

**Treatment:**
- Peel the tag (`%(taggerdate)` or `cat-file tag`), or treat a non-commit object as recent and unreadable.
- Add a lock test with an annotated tag.
- Correct the disposition.

### E3-06 — Low — A recent unreadable holder now costs the owner an hour and a misleading message, and the remedy is not shown

**Source:** the `tryOnce` change (recent unreadable holder → wait), and the `deploy-lock` message "another staging deploy held the alias for 60 minutes. Post /stage to retry."

**Mechanism:**
- Round 1 failed fast with "the owner may delete tag staging-alias-lock".
- The run now waits 60 minutes (180 polls) and blames "another staging deploy".
- A `/stage` waits another 60 minutes until the two-hour mark. The only quick remedy, deleting the tag, appears only in the guide.

**Treatment:** carry the timeout cause in the result (`reason: 'unreadable holder'`). The message should then say "the lock tag is not a staging lock (holder unreadable); delete tag staging-alias-lock or wait until <time>".

### E3-07 — Low — A transient API error in the head re-check ends the lock wait

**Source:** `acquire()` calls `await stillWanted()` outside the new try/catch. In the workflow, `stillWanted` is `headCurrent` → `pulls.get`.

**Mechanism:** one 5xx response during a wait of up to 60 minutes fails `deploy-lock` (action 8). The status comment then says the lock "was not taken (the head moved or another deploy held it)". The fix commit and the guide say transient poll errors do not end the wait.

**Treatment:**
- Count `stillWanted` errors with the same `maxFailures`.
- Add a test.

### E3-08 — Low/Info — Owner-experience residuals are recorded as "accepted" by the author, but AUTO-RESIDUAL does not list them; the effect of a re-run on a successful run is undocumented

**Source:**
- The round record accepts E2-04 to E2-07 as residuals.
- AUTO-RESIDUAL (`.github/acceptance/issue-221.json`) lists only three items: candidate code without a per-run decision, the waiver-only comparison, and the old-head queue hold.
- In `latestStage()`, an automatic run whose latest attempt's `begin-admission` was skipped is dropped entirely.

**Mechanism:**
- The author cannot accept residuals on the owner's behalf.
- The guide says only "a re-run of an automatic run declines". **Re-run all jobs** on a *successful* automatic run is the obvious button on an iPad. It silently removes that green attempt from admission. The next admission event (for example a body edit) then reports "missing genuine owner staging execution", and the head needs a `/stage`.

**Treatment:**
- Add the owner-visible residuals to AUTO-RESIDUAL, or to the PR's residual list for the owner: waived head not shown on the PR; re-run withdraws the attempt; Actions noise; shared stable alias.
- Add one guide sentence: "Re-running an automatic run, even a green one, withdraws its result; use /stage."

### Info — A declining automatic run that is still in progress may count as an attempt (not observed)

`automaticAttempt()` treats a `begin-admission` job that is listed but not yet completed as an attempt.

If GitHub lists downstream jobs as queued while `auto` is still running, a run that is about to decline could be counted. An example is the run started by a PR-body edit after a green staging. A PR-workflow admission that evaluates during that window would then report red ("required workflow is running"). The declining run's own admission is a no-op, so nothing would re-evaluate.

Under normal runner latency, `auto` (seconds) finishes long before the admission reaches `latestStage` (more than 80 s, after the output build). I did not observe GitHub's job-listing behaviour for pending `needs` jobs.

Proposal: count an automatic run as an attempt only once `target` completed successfully with `mode == staging`, or once `begin-admission` has started.

## Journeys examined without new findings

- Equal-output route: the PR-workflow admission is no longer cancelled.
- Body edit after a green staging: the declined run's admission is a no-op.
- Cancelled-pending automatic runs.
- Main-push automatic runs: admission is a no-op (noise only).
- Superseded-head attempt admission: it evaluates the current head, and the newer staging run's check supersedes it.
- An eligible staging admission running in parallel with a PR-group admission or an owner dispatch: creation order keeps the correct final check.
- Lock:
  - wait, timeout and stale steal;
  - transient `isStale` errors;
  - basic auth masking;
  - the lock-not-taken status branch;
  - `deploy-lock` added to the required staging jobs and to the status-comment needs.

## Proposed regressions (not executed)

| Case | Proposed home |
| --- | --- |
| E3-01: next action for a failed staging run (regression, lock, promote) names `/stage` | `tests/delivery-admission.test.cjs` (Source profile) |
| E3-02: a moved head in target, publish or promote gives a D-A message and status line | `tests/auto-stage.test.cjs` static plus a `review-flow` unit test (Source) |
| E3-03: a head with no attempt and staging required gives the "post /stage" text | delivery-admission tests (Source) |
| E3-05: an annotated-tag holder is treated as recent and unreadable | `tests/auto-stage.test.cjs` lock tests (Source) |
| E3-06 and E3-07: timeout reason for an unreadable holder; a `stillWanted` 5xx does not end the wait | lock tests (Source) |
| Real hosted automatic run: a declined run that does not cancel admission, a lock use, a mid-run push, a failed regression retried with `/stage` | AUTO-RUN human gate (manual/deferred, after merge) |
