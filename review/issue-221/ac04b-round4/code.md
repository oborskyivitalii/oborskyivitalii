# PR 241 code review, round 4

- Role: Code Reviewer (independent, not the author).
- Repository: oborskyivitalii/oborskyivitalii, branch work/issue-221-drift.
- Base: 6dbe29db084d729a61a049a8d5bd0e65e0514383. Head: 257cc8b16f34e2c5911a8ef81f59a4ef890c9007. I reviewed the whole diff (34 files) and looked closely at b78c37a8.
- Prompts followed: agents/reviewers/README.md, agents/reviewers/code-review.md, guides/CODE-STYLE.md.
- Isolation: I did not read peer round-4 outputs. I read the round 1-3 disposition record (review/issue-221/2026-12-01-ac04b-review-rounds.md) only to avoid re-raising findings that were already accepted.

## Verdict

**Pass with one major finding. No blocking findings.** Production does not publish anything beyond what an attested record proves. I found no fail-open path. The format() expression is correct. One writer/reader mismatch lets a run report "eligible" for a record that production will always refuse. Carries then spread that refusal to later merges.

## Checks run

- Targeted suites, all passing at head:
  - tests/main-restage.test.cjs: 40/40
  - tests/staging.test.cjs: 19/19
  - tests/review-flow.test.cjs: 21/21
  - tests/content-baseline.test.cjs: 15/15
  - tests/release-controller.test.cjs: 33/33
- YAML: parsed site-main-restage.yml with PyYAML. Checked the RESTAGE_GATES scalar and run-name.
- format() check: I ran a small emulation of GitHub's format() brace escaping on the RESTAGE_GATES string, with success, failure, skipped, cancelled and empty results. The output is valid JSON with the five keys. `{{` and `}}` give literal braces, and `{4}"}}` closes correctly. Hyphenated `needs.staging-source-shard.result` is valid dot notation.
- Direct calls to `decide`, `outcome` and `statusText` for the cases below.
- Not done: actionlint (not installed), any live GitHub run, any fixture run of the content-baseline record path.

## Findings

### Major

**M-1. The restage writer records a run that production's restage job table refuses. Carries then spread the refusal.**
- Where: tools/staging/main-restage.cjs:407-422 (restageJobs includes `output`); .github/workflows/site-main-restage.yml:151 (decide runs `always()`, whatever `output` returned); site-main-restage.yml:775-777 (record job accepts a missing secretless manifest); tools/release/staging-policy.cjs:189-195 (authenticateRecord requires every restageJobs entry to be `success`); main-restage.cjs:622-640 (chainFollows checks only evidence lifetime, not the job table).
- Mechanism:
  1. The `output` job fails at job level. Examples: setup-node, setup-python or pip fails, the fetch fails, or the 26-minute job limit is reached (600 s + 780 s of guarded commands plus setup).
  2. decide still runs with `output={status:'failed'}` and chooses restage.
  3. The restage promotes, and the record job writes an attested `restaged` owner-trust record (`RESTAGE_MANIFEST` is empty, so the equality check is skipped).
  4. status-close reports success ("restaged and is eligible").
  5. Production's `requireJobs(... restageJobs ...)` then throws `unexpected staging job disposition: output`.
  6. Each later equal-output merge carries from this record, because chainFollows → evidenceLasts sees the artifacts present and unexpired. Production refuses every one of those carried mains too, until a drift restage or an owner dispatch.
- Why it matters: this fails closed. But the Main staging check misreports, and production stays blocked across merges with no red signal. The guide (SITE-STAGING.md: "and, when it finished, the secretless build of M") documents the writer's tolerance, so the reader contradicts the documented contract.
- Difference from accepted C2-5 (partial re-run): C2-5 does not spread through carries, because evidenceLasts misses the attempt-N artifact names. This case does spread.
- Fix (either is fine): drop `output` from restageJobs (production re-proves plain(M) == record == staged generation anyway), or make the record job / chainFollows apply the same job table production applies. Add an evaluate- or authenticateRecord-level test with `output: failure`.

### Minor

**m-1. A cancelled or timed-out gate job, or a failed decide, is reported neutral when main moved.**
- Where: main-restage.cjs:723-733; site-main-restage.yml:827.
- `failedGates` counts only `failure`. A job that hits `timeout-minutes` reports `cancelled` in `needs.*.result`, so a timed-out candidate, build or shard becomes "superseded" (neutral) if main moved. Confirmed by calling `outcome` with build `cancelled` and mainMoved true.
- `decide` is not in RESTAGE_GATES, so a real evaluate error (API or code fault) also turns neutral once main moves.
- Safety is unaffected: no record is written. Visibility of a real failure is lost.
- Fix: count `cancelled` as a failure for gate jobs, at least when the run itself was not cancelled. Add decide to the gates.

**m-2. A direct push in the range is absorbed into an owner-trust record, labelled "drift".**
- Where: main-restage.cjs:136, 158-193.
- `rangeTrust` returns null for a commit with no single merged PR. decide then falls through to `{action:'restage', reason:'drift', trust:'owner-merge'}`. Confirmed by calling it directly.
- After the restage, M's owner-trust record makes the pushed changes production-eligible, the same way the inherited-violation exception clears a violation. But the status says "Cause: drift." and gives no AC03 or direct-push note.
- The acceptance text says "a direct push in the range fails closed". It does for the record path, but the restage then clears it without saying so.
- Fix: give it its own reason (for example "direct push in range; the restage clears it"), and bring it under the open owner decision F-1 or exclude it from clearing.

**m-3. decide accepts PR staging evidence that production may reject.**
- Where: site-main-restage.yml:200-205; main-restage.cjs:570-591; staging-policy.cjs:174-178.
- decide uses `admission.stagingEvidence` only. That checks run.actor, run success, promote and merge-admission. Production also applies `prStagingJobs` (smoke and stage-evidence `skipped`) and `triggering_actor === owner`.
- A staged-head record can therefore be written that production refuses, and carries spread it (same mechanism as M-1). Unlikely for owner staging.
- Fix: apply the same predicate (`requireJobs` with prStagingJobs, plus triggering_actor) in evaluate before choosing staged-head.

**m-4. Queued decide runs for one main can be cancelled.**
- Where: site-main-restage.yml:161-163.
- With `cancel-in-progress: false`, GitHub still cancels an earlier *pending* job in the same group when another is queued. A workflow_run plus two quick dispatches for one main can cancel a decide. That run then shows red "the decision did not finish", or neutral if main moved.
- Benign for safety. The comment "serialized" overstates it.

### Nits

- n-1: main-restage.cjs:695-699. A failed *record* decision (no restage involved) says "Main X restage failed: the record job failed". "Restage" is wrong for the record path.
- n-2: main-restage.cjs:745. When promote itself ran and failed, the reason is "the restage did not reach promotion (failure)". It also does not name a failed publish or deploy-lock.
- n-3: site-main-restage.yml:531-539. The step "Re-check under the lock that no newer record exists" checks for a record of the *same* main, without attestation, and only warns. The name promises a supersession check it does not perform.
- n-4: actions.cjs:157-163 and content-baseline.cjs:560-567. `requireTrust:false` is reachable in name only. An owner-merged PR's M record is always owner-trust by construction: decide never returns `record` with violation trust, and inherited taint restages as owner-merge. Harmless, but the comment implies violation records can be reused as baselines.
- n-5: review-flow.cjs:505-560. latestRecovery now includes in-progress runs but still picks the first run in creation order with a successful promote, not the latest promote within one workflow. Mostly pre-existing. The `prior` stable-revision check fails closed.
- n-6 (CS05): the new inline github-script blocks (decide, resolve, record) keep the hand-minified one-line style. This was accepted earlier as n-4; it is still debt.

## Round 3 corrections (b78c37a8) verified

- `outcome()` named gates: correct and matches the documented intent. The format() escaping is right (see the check above). publish, deploy-lock and promote are correctly left out. See m-1 for `cancelled` and `decide`.
- statusText: the restage, inherited (`inheritedReason`) and mainMoved branches are present and their text is correct. See n-1.
- Staged-head evidence lifetime: evaluate calls evidenceLasts on the PR staging run's `names(run, attempt)` before staged-head, otherwise M falls to carried or restage. PR staging artifact retention (30 days) and names match staging-policy.names.
- publicInputs: hard-codes `{requireTrust:false}`. deepEqual binds it, so the candidate manifest cannot choose it.
- output-digest build `--timeout-seconds`: validated as 1-9999 s. Restage passes 540 inside `timeout 600`; production passes 420 inside its 8-minute step. Default unchanged.

## Risks examined with no defect found

- **Production scope.** validateRecordPath needs:
  - an owner-trust record;
  - source == M == record.main;
  - record.tree == manifest tree;
  - three equal plain manifests (record, production plain build of M, staged generation);
  - the restage job table, or the PR staging job table plus triggering_actor;
  - every chain link authenticated by its attestation (run/attempt invocation, event, ref and build config) and carrying the same digest.

  The digest from the untrusted secretless `output` job is always re-proved by production before use.
- **Owner-merge violations.**
  - verifyMerge checks owner merge *before* the typed fallbacks, so a violation release PR never reaches the record path.
  - A violation M restages with violation trust and is never production-eligible.
  - A carry keeps source taint through rangeTrust.
  - Only a restaged owner-trust record clears taint.
  - The inherited-violation clearing is the documented open owner decision F-1. I do not re-rank it, but it remains an acceptance dependency. m-2 is an unlabelled case of the same clearing.
- **Fail-open.** The typed fallbacks are limited to MERGED_TREE_DIFFERS and MERGED_HEAD_UNSTAGED. Unverifiable record candidates are ignored. API errors in decide fail the job. The criss-cross merge-base fails closed in decide, color-review, site-checks and content-baseline.
- **Deadlock.**
  - deploy-lock gives up when main moves (stillWanted) or after 60 minutes.
  - Carries stop at the chain bound or when root evidence is short-lived, then restage.
  - The remaining stuck states (M-1, m-3) all clear with an owner dispatch on current main.
- **Secrets boundary.** Candidate code runs only in output, candidate, shards and build (read token). Jobs with signing or write rights check out `github.sha`. The record job re-hashes promoted bytes itself.
- **Artifact names.** The restage run reuses the PR staging names. The duplicate `site-prepublication-staging` upload is avoided because the reusable workflow skips it when `prepublication_artifact_id` is set.

## Limits

No live workflow execution, no actionlint, and no fixture for the content-baseline record path (recorded as wiring only). GitHub's `cancelled` result for timed-out jobs is from platform knowledge, not observed here. I made no commits and no GitHub writes, and created no scratch worktree.
