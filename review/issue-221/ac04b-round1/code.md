# PR B (PR 241) — Code Review, round 1 (independent)

- Role: Code Reviewer (agents/reviewers/code-review.md, README.md contract, guides/CODE-STYLE.md)
- Packet: /tmp/iter3/prB-packet.md
- Repository: oborskyivitalii/oborskyivitalii, branch work/issue-221-drift
- Candidate head: ee93f6067a4b1855821ee3cc9edc9f708dc134f6; base (merge-base): 6dbe29db084d729a61a049a8d5bd0e65e0514383
- Scope: `git diff 6dbe29db..ee93f606` (32 files, +3612/-179). Focus: site-main-restage.yml, main-restage.cjs, staging-policy.cjs record path, artifact.cjs recordGeneration, content-baseline/content-gate, delivery-git mergeBase, review-flow controllerInHistory/mainController/findRecovery, lock.cjs, admission.cjs, and the site-checks / site-color-review / site-release-candidate / site-production / site-staging-merge edits.
- Owner sources read (REST GET only): issue 221 body (AC03, AC04), PR 241 body (known open items). Plan read: review/issue-221/2026-12-01-ac04-drift-plan.md (rev 3 to 3.4).
- Isolation: no author conversation and no peer verdicts were read. Nothing was written to GitHub or to /home/user/oborskyivitalii. Scratch worktrees at /tmp/rv-prb-head (head) and /tmp/rv-prb-base (base) were created for experiments and removed afterwards.

## Verdict

**Changes required.** There are three blocking findings: B1 (owner-merge trust is weaker than AC03 and can be laundered through carries), B2 (a superseded restage is reported as a failure) and B3 (Site basic checks cannot pass for this PR because of a bootstrap gap). I found no forged or unverified record path. The attestation binding (signer identity, run and attempt URI, trigger, ref, build config URI, record main/run/attempt) is sound. Only the record job has `id-token`/`attestations: write`. Candidate code runs only in jobs without secrets or write tokens. The identical-tree path in artifact.cjs, staging-policy.validate/bind and authenticate is unchanged in behavior.

## Checks run

| Command (in /tmp/rv-prb-head, git env vars unset) | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs tests/staging.test.cjs` (toolchain node_modules symlinked) | 33 pass, 0 fail |
| `node --test tests/review-flow.test.cjs` | 21 pass, 0 fail |
| `node --test tests/content-baseline.test.cjs` | 14 pass, 0 fail |
| `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 7 pass, 1 fail. The `test_automatic_change_admission` failure is delivery-admission.test.cjs:1297 "binds the in-tree review record to the merge-base", `Cannot read properties of undefined (reading 'decision')`. This matches the PR body's known open item (guide record rebind). The container uses Node v22 instead of the pinned 24. |
| At base worktree: `node tools/quality/delivery-git.cjs merge-base 6dbe29db… ee93f606…` | exit 0, prints nothing |
| At base: `selection(cwd, '', head)` | throws `full immutable commit ID required` |
| `gh api …/commits/ee93f606/check-runs` | The PR is a draft, so Site basic checks are skipped. Target and admission checks fail, as expected for a draft. |

## Blocking findings

### B1 (Major, blocking): restage owner-merge trust ignores the auto-merge timeline (AC03), so a violation can become an `owner-merge` record and be laundered through carries

- Evidence: tools/staging/main-restage.cjs:45-47
  ```js
  function ownerMerge(pr, owner) {
    return Boolean(pr.merged_by && pr.merged_by.login === owner && !pr.auto_merge);
  }
  ```
  `resolveMerge` (line 70) uses it for M, and `mergeTrust` (line 116) uses it for every range commit. The established oracle is `admission.verifyOwnerMerge` (tools/staging/admission.cjs:231-246). It refuses any PR whose **timeline** has an `auto_*_enabled` event. Issue 221 AC03 states: "`merged_by` must equal the owner, and the PR timeline must have no `auto_merge_enabled` event."
- How it fails: suppose the owner enables auto-merge and then disables it or lets it run. Afterwards `pr.auto_merge` is null, at least in the disable case and possibly also after an executed auto-merge. `merged_by` is the owner. main-restage then classifies the merge as `owner-merge`.
  1. M's own run gives `trust: owner-merge`. If the merge drifted, M is restaged with an owner-trust record. The status/comment does not show the violation (status-close prints a violation only when `trust==='violation'`), which misses AC03's "visible status on the PR and issue".
  2. A later owner-merged N whose output equals M's carries from M's record. `rangeTrust` sees no violation, so N's record gets `trust: owner-merge`. On N's production record path, `verifyMerge(N)` passes the owner check and throws only `treeDiffers`, so `authenticateRecord` → `acceptedFromRecord(requireTrust:true)` accepts it. Plan §5/§1 says "a carry never launders that taint"; this does. The staged-head range check (`trustEntries` → `mergeTrust`) misses the same commit.
  3. Production of M itself is still blocked, because `verifyMerge` runs `verifyOwnerMerge` before the tree check. The two definitions therefore disagree, and the weaker one controls the record chain.
- Tests: tests/main-restage.test.cjs has no test of `ownerMerge`/`mergeTrust` with auto-merge. The only negative case is `merged_by: someone-else` (line 472).
- AC impact: AC03 trust predicate; AC04 D-4 (eligibility carried through an attested record must not launder violations).
- Fix: compute trust with the AC03 predicate. Reuse `verifyOwnerMerge` (timeline) in `resolveMerge` and `mergeTrust`, turning its owner/auto-merge assertion into `violation` the way `identityReport` does. Add tests: auto-merge enabled then disabled, and an executed auto-merge with `auto_merge` null, each in the M, carried-range and staged-head-range positions.

### B2 (Major, blocking): when main moves during a restage, the run ends as a red "restage failed" with PR/issue comments and a retry instruction that cannot be followed, instead of `superseded`

- Evidence:
  - `publish` step "Reject a moved main before deployment" throws (site-main-restage.yml:459-466). `deploy-lock` throws on `reason==='head moved'` (lines 523-526, lock.cjs:176). The promote recheck throws (lines 612-617).
  - status-close (lines 823-827) maps every case where `RESTAGE_ACTION==='restage'` and record is not success to `{action:'failed', reason:'restage '+RESTAGE_PROMOTE}` with `conclusion:'failure'`. It is `loud`, so it comments on the PR and the issue. `statusText` ends with "Retry by dispatching Site main restage with this SHA while it is still main". That retry is impossible: main has already moved, and `mainController` refuses the dispatch.
- Plan §3 step 5 says "main moved past M before deploy → `superseded`, no record". Plan §4 says "otherwise the run ends `superseded` without deploying (D-A)". The code shows `superseded` only when `decide` finds a newer attested record.
- Impact: with strict status checks off, a merge that lands during a running restage (full gate plus a lock wait of up to 60 minutes) is a normal event. Each such merge produces a red `Main staging` check and false failure notices on the PR and issue. It also undermines the meaning of failure/retry under D-7.
- AC impact: AC04 D-2/D-7 status semantics and the plan's outcome mapping.
- Fix: when main moved, record a typed superseded outcome. For example, have the publish/deploy-lock/promote guards set an output, or recheck `mainCurrent` in status-close when the restage did not finish. Report it as `neutral` "superseded by <tip>" without a retry instruction. Add a status-mapping test.

### B3 (Major, blocking merge of this PR; evidence question): Site basic checks `gate` job runs the base's delivery-git.cjs, which has no CLI, so this PR's selection step fails

- Evidence: in .github/workflows/site-checks.yml the second job checks out `github.event.pull_request.base.sha` (lines ~90-94). Its new step then runs `node tools/quality/delivery-git.cjs merge-base "$PR_BASE_SHA" "$SITE_CANDIDATE_SHA"`. At base 6dbe29db the module has no `require.main` block. Measured: exit 0 and empty output, so `SITE_BASE_SHA=""`. The next step calls `selection(cwd, '', head)`, which was measured to throw `full immutable commit ID required`.
- Impact: once the PR leaves draft, `Site basic checks` fails for PR 241 and for any PR whose base predates this change. That blocks the merge if the check is required. The source_shards job checks out the head, so it is unaffected.
- Fix: compute the merge-base in the workflow with `git merge-base --all` (count must be 1) instead of calling the not-yet-merged CLI. Alternatively, fall back when the base lacks the CLI. Either way, fail closed on an empty value (`test -n "$base"`). Question for the author: is `Site basic checks` required under the current ruleset?

## Non-blocking findings

### M1 (Medium): the `output` job's time budget can discard M's manifest. Every restage after an output failure then deploys staging but can never write a record

- Evidence: `output` has `timeout-minutes: 15` (line 107). It runs `timeout 600` (build) and then `timeout 780` (compare: two builds), 23 minutes in all, plus venv/pip setup. Both outputs are written only at the end of the step (lines 143-144), so a job-level timeout loses the already-computed build. `decide` then sees `output.status='failed'` and chooses restage, which matches plan §3.5 (fail-to-stage). The `record` job, however, asserts `staged === RESTAGE_MANIFEST` (line 771). An empty manifest therefore always fails after the staging alias has already been promoted. A plain build failure in the secretless job has the same effect. status-close then reports "restage failed: restage success" (line 827, `'restage '+RESTAGE_PROMOTE`), which is a misleading reason.
- Fix: write `build` to `GITHUB_OUTPUT` before running compare, and make the job timeout cover the inner timeouts (or shorten them). On restage, either bind the record to the candidate job's plain manifest when the output job failed, or skip the restage when the output is missing. Report record failures as such.

### M2 (Medium): `recordIndex` scans every completed run of the workflow on every call (unbounded API use)

- Evidence: main-restage.cjs:242-275 paginates all completed runs (no `created` filter). It then calls `listWorkflowRunArtifacts` for every run and `listJobsForWorkflowRunAttempt` for each matching artifact. One run exists per merge into main and runs are kept long after their 90-day artifacts expire. The function is called by `decide`, by `deploy-lock`, by production `authenticate` (twice: candidate and publish), and by content-baseline selection for each PR it tries.
- Impact: the cost grows linearly with merge history. After a few hundred merges a single decision uses hundreds of requests, and the default GITHUB_TOKEN limit is about 1000 requests per hour per repository. Exhausting it makes the decision fail, which is safe but causes outages.
- Fix: restrict the listing with `created:>=<now-90d>` (the artifact retention), stop walking once enough history is covered, or look up candidates per M (for example, by artifact name with `listArtifactsForRepo?name=`, then bind to the run).

### M3 (Medium): the content-baseline record path (plan M-4/m-4) cannot work in its only caller

- Evidence: `selectAccepted` runs in site-color-review.yml job `candidate` (step `content_baseline`, lines ~368-385). The job's permissions do not include `attestations: read`, and the step has no `GH_TOKEN` env. `verifyAttestation` spawns `gh attestation verify`, which needs `GH_TOKEN`, so every candidate is ignored. `acceptedFromRecord` then throws "no attested main eligibility record", and selection falls back to the platform build. Plan rev 3.4 m-4: "reader steps get `attestations: read` and `GH_TOKEN`".
- In addition, `requireTrust:false` ("reuse accepts violation records") is unreachable: `verifyMerge` runs `verifyOwnerMerge` before the tree check, so a violation never reaches the record fallback.
- Impact: fail-closed, but the M-4 deliverable never takes effect. No test exercises the workflow wiring.
- Fix: add `attestations: read` to that job and `GH_TOKEN: ${{ github.token }}` to the step, or state that M-4 is deferred. Correct the `requireTrust:false` comments.

### m1 (Minor): `cleared` cannot clear anything on the staged-head range; the test fixture is unreachable

- Evidence: `evaluate.cleared` (main-restage.cjs:533-541) adds range commits whose own record is `restaged` with `owner-merge`. `rangeTrust` checks `cleared.has(entry.sha)` only for the **violating** commit (line 126). A violation commit's own restage always records `trust: violation` (decide line 139-144), so a violation commit never gets an owner-trust record of its own. The test at tests/main-restage.test.cjs:129 uses `cleared: new Set([X])` with X a violation, which cannot happen in production.
- Impact: for staged-head range X (violation) → Y (owner merge, restaged) → M (staged-head, equal), M is marked `violation`. This contradicts plan rev 3.3 "a restaged record … clears earlier taint". It fails closed and blocks automatic production unnecessarily (it adds to residual m-8). Carried ranges are unaffected because L is then at least Y.
- Fix: treat any restaged owner-trust record in the range as clearing every violation before it. Replace the fixture with a reachable one.

### m2 (Minor): re-run attempts break run/attempt binding (fail-closed)

- The record names `GITHUB_RUN_ATTEMPT` of the record job. `authenticateRecord` (restage kind) then requires `names(run, record.attempt)` artifacts and `restageJobs` success in that attempt. After "re-run failed jobs" (for example, promote or record re-run in attempt 2), the `site-public-review-<run>-1`/prepublication artifacts keep suffix 1, so production fails. `mainController` checks `context.actor`, not `triggering_actor`, so a re-run by another collaborator passes the dispatch-owner rule. Both cases are fail-closed or low risk, because D-7 retries are by dispatch. Consider refusing `GITHUB_RUN_ATTEMPT != 1` in resolve/record, or documenting it.

### m3 (Minor/nit): comments overstate the byte binding of non-restage records; unused field

- The record job header says it "re-binds the manifests to the staged bytes" (lines 722-723). For `staged-head`/`carried`, `RESTAGE_MANIFEST` comes from the `output` job, which runs M's build in the same runner as the copied controller, and `compareEqual` comes from the same job. These records sign that evidence without rebinding. Production re-proves it with three manifests (artifact.cjs `recordGeneration`, staging-policy `recordBinding`), and the controller is main, which contains M, so this is not an authority bypass. The comment, and output-digest.cjs's "only an attested restage record carries authority", should say so precisely.
- `decision.base` (main-restage.cjs:583) is computed but no longer used (restages build plain per rev 3.4).

## Test adequacy

- `evaluate` is tested only on the staged-head path (tests/main-restage.test.cjs:407). There are no tests for carried selection with a real chain walk, the superseded tip walk, `output` failure → restage, or `mergeTrust` returning null → restage.
- Workflow-level behavior has no static or unit coverage: status-close outcome mapping (B2), the output-to-record manifest dependency (M1), and the reader-step tokens (M3).
- No auto-merge trust tests exist (B1).

## Risks examined without findings

- Signing authority: only `record` has `id-token`/`attestations: write`. The workflow-level permissions are read-only. `full` gets no secrets or extra permissions, and site-release-checks requests none. `publish`/`promote` use the `staging` environment, run controller code only, and have no id-token.
- Attestation binding: cert identity and build config URI are `site-main-restage.yml@refs/heads/main`. The run invocation URI is bound to the run/attempt in the artifact name and the record, the trigger is workflow_run/dispatch, and `--deny-self-hosted-runners` is set. The record job must succeed in that attempt. An artifact forged by candidate jobs (they hold ACTIONS_RUNTIME_TOKEN) cannot pass digest-bound verification with a different `main`. At worst it can deny service through a name collision.
- Carried chain: each link is authenticated by run/attempt and must keep the same manifest. `requireTrust` is enforced in `validateRecordPath`. The fallback is limited to the typed `treeDiffers` error, which is thrown after the owner check.
- Resolve: `sourceRun` checks path/event/head repository. The merge is resolved by API (merged, base main, head match, reachable). Dispatch is owner-only and requires main == target.
- Lock: holder union parsing, the main holder's `stillWanted=mainCurrent`, `assertHeld` before promote and rollback, and unlock gated on lock success.
- findRecovery across both workflows (newest promote completion wins; in-progress runs count once promote succeeded). recoveryState checks the workflow.
- Identical-tree path: `stagedGeneration`, `validate`, `bind` and `authenticate` behave as before when `acceptedRecord`/`derivation` are absent.
- Expressions: job conditions with `always() && !cancelled()` and output gating; per-main job-level concurrency on `decide` (valid `needs` context); no untrusted values interpolated into scripts. SHAs are validated before they are used in wrangler `--branch`/`--commit-hash`.

## Limits

- No live GitHub Actions run of the new workflow was observed. Behavior of `gh attestation verify` JSON fields and of `pr.auto_merge` after an executed auto-merge was not reproduced live. B1 holds regardless, because of the enabled-then-disabled case and the AC03 timeline wording.
- The full node suite was not run, only targeted suites. Container Node is v22.
- This review does not give owner or release approval.
