# Code review: issue 221, iteration 5 (PR #222), correction pass

- Role: Code / changed-artifact reviewer. This is a fresh, read-only, nonauthor pass. I made no change to the checkout and no commit, push, GitHub comment or merge.
- Candidate: `b8d197843296d3497d73e9786bfcaa5b9ae281a9` (branch `work/issue-221-simplify-delivery`). The working tree is clean.
- Narrow delta: `5503e527..b8d19784` (8 commits, 21 files), read in the context of the full PR from base `2fee1a33`.
- Prompts: `agents/reviewers/code-review.md`, `agents/reviewers/README.md`, `AGENTS.md`.
- Inputs: the round 4 reports in `/tmp/review-out/iter4/*.md` and the author's record `review/issue-221/2026-11-28-review-rounds.md` ("Dispositions of round 4 findings"). I treated the record's claims as subjects to verify.
- Checks run:
  - `node --test tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs tests/prototype-admission.test.cjs`: **103/103 pass**.
  - `node --test tests/quality-sources.test.cjs` with `GIT_CONFIG_*` and `GIT_ASKPASS` unset: **44/44 pass**.
  - `python3 -m unittest tests.test_issue221_acceptance`: 4/4 pass.
  - PyYAML parse of `change-admission.yml`. The `concurrency` value parses and the group is the full expression, ending in `|| github.run_id }}`.
  - `collectGuideChecksumFields` against the real checkout. All six records on main (183, 187, 199, 211, 213, 219) are proved, 2 ids each, in about 2.6 s. I also found each record's last first-parent merge.
  - `protectedOutputPath` probes for the guide-example paths.
  - Read-only `gh api` calls for the change-admission runs and the head's check runs. There is no failed `push` run after `5503e527`. The two invalid-YAML failures (46176415591, 46179487769) are at `e7c0b243` and `5503e527` only.
  - `guide-scope` and `guide-review` (results below).

## Verdict

**Changes required, minor only: no blocker or Major.**

- The concurrency fix (E4-01, C4-01) is correct.
- The blocked-route fix (C4-02) works for the main cases.
- The new merged-record checksum proof is **not abusable** to admit a real secret. Its weakness is maintainability: it is brittle against future checker changes.
- One guide example row (REPOSITORY-WORKFLOW.md:225) now overcorrects and is inaccurate.

## New findings

| ID | Severity | File:line | Problem | Fix |
| --- | --- | --- | --- | --- |
| C5-01 | Minor | `tools/quality/generated-checksums.cjs:709-750` (merged-record loop), `:656-685` (`proveGuideRecord`) | **The proof for merged records depends on the current checker reproducing every historical scope.** For each record on main, the scan reruns the *worktree's* `tools/check_ri_ci.py guide-review` and its Markdown parser over that record's old range `base_sha..tested`. It requires the same `scope_sha256` and that every listed section is still a heading. `guide_scope` hashes the result of `control()` (CONTROL_FILES, patterns, DERIVED, catalog owner rules) and the parser's headings. A later change to either of these changes the recomputed digest or the heading set for some old range. That record's fields then silently lose proof. From issue 221 on, records are meant to have no ledger rows, so every following PR then fails detect-secrets ("untriaged secret candidates") until rows are added, and the code comment says those rows "would themselves need a new record". The failure is closed (no secret is admitted), but the cause is distant from the change. The cost is one python and one node spawn per merged record per scan, and it grows linearly (6 records, about 2.6 s today, 15 s timeout each). Today all six records prove (verified), so the existing ledger rows for 183/187/199/211/213/219 are now redundant. That is harmless, because the scanner does not reject unused rows. | Choose one: (a) prove merged records from facts that do not depend on the checker version. The blob must equal the second parent's blob of a two-parent first-parent merge into protected main (which protected admission already validated), `base_sha` must be a commit and an ancestor of the first parent, and `scope_sha256` must be 64 hex characters at its field span. (b) Keep the recomputation, but on failure report which record and why, and document the coupling in `check_ri_ci.py` beside `CONTROL_FILES`. (c) Keep writing ledger rows as a fallback. Add a test that changes `control()` in a fixture and asserts a clear diagnostic. |
| C5-02 | Minor (doc) | `guides/SITE-RELEASE-GATES.md:238-241` | The secrets owner still says "The current workflow-guide receipt admits only the exact base/scope fields after the maintained guide checker recomputes the committed scope against the actual main ancestor". Since `344ef1c1`, *merged* records are also admitted, verified at the second parent of the merge that last changed them. This is not in the guide-scope path set, so the guide record does not catch it. | Add: "Records already merged into main stay proved while their bytes equal the tested head of the two-parent merge that last changed them; the checker recomputes their scope at that head." |
| C5-03 | Minor (guide) | `guides/REPOSITORY-WORKFLOW.md:225` | The "This guide and its enforcement" row now says "A Change admission workflow change is always an unknown-path row, so the full route applies". Read as the example's route, this is false for a PR that changes only this guide and/or `tools/check_ri_ci.py`. Both give `protectedOutputPath = null` (probed), and neither is a workflow, so with equal output the result is **row 5, repository, staging waived**. The previous wording was too broad the other way (C4 :223). | "When the PR changes the Change admission workflow it is an unknown-path row and the full route applies (current-head checks and owner staging); a change only to this guide or its checker with equal public output takes the repository route. Change admission follows automatically …" |
| C5-04 | Nit | `tools/quality/delivery-admission-issuer.cjs:162-166, 189-201` | (a) "PR head moved after selection" is thrown in `publish`, not in `collect`, so it carries no `error.route`. The retained record therefore has no `output`, and the summary says "no route decision was recorded", although `result.output` exists. (b) The blocked record keeps `lane: result?.lane \|\| 'unclassified'`, and the check summary says "Lane: unclassified", even when the route is known. A controller failure, which is not an `AdmissionBlocked`, also records no decision. REPOSITORY-WORKFLOW.md:243 "also when admission is blocked" therefore slightly overclaims. | In the catch, use `error.route \|\| (result && {output: result.output, stagingInapplicable: result.stagingInapplicable})`. Carry the lane in the route as well. |
| C5-05 | Nit (test) | `tests/delivery-admission.test.cjs:1007-1021` | The test checks `error.route` from `collect` and `stagingDecision(error.route)`. No test runs `publish` with a collect that throws a route-bearing block. Reverting issuer :199 (`...(refused && error.route ? error.route : {})`) would keep every test green (grep: no retained-record `output` assertion for a thrown block). The record's "Tested" for C4-02 covers only the collect half. | Add a `publish` test whose snapshot throws `AdmissionBlocked` with `route`. Assert that the retained record has `output.row` and that `stagingDecision(retained)` matches `/^Site staging: required/`. |
| C5-06 | Nit | `tools/quality/output-digest.cjs:156-163` | `plain()` now removes `[ ] < > !`, backticks and line separators. A bare `https://…` in candidate stderr is still autolinked in the GitHub job summary. Link imitation is mostly closed; a clickable URL remains. | Defuse `://` (for example, replace it with `: //`), or state that bare URLs remain. |
| C5-07 | Nit | `tools/quality/generated-checksums.cjs:741-745` (and `:657`, the python spawn) | `git merge-base --is-ancestor` and the checker run with the inherited environment. The neighbouring `publicationGit` strips `GIT_DIR`, `GIT_CONFIG*`, alternates and replace objects. This is inconsistent within one proof. It is not exploitable by a PR. | Use `publicationGit(projectRoot, ['merge-base','--is-ancestor',…], {missing:true})`, or pass `env: gitEnvironment()`. |
| C5-08 | Nit (guide) | `guides/SITE-CHECK-PROFILES.md:795`; `guides/SITE-STAGING.md:661` | (a) Row 3 "keeps staging and cancels the technical route". Like row 2, it cancels *any* repository route (`delivery-observation.cjs:209-211`: `repositoryOnly` is false for rows 1-3). Only row 2's wording was fixed. (b) "(opened, synchronize, ready and edited)" leaves out `reopened`. The job runs on every PR event except `labeled` (`site-color-review.yml:4,35`). | (a) "… cancels any repository route". (b) "(every PR event except labeled)". |
| C5-09 | Nit (test) | `tests/quality-sources.test.cjs:980-1014` | The new test checks out `2fee1a33` unconditionally. In a shallow clone or a checkout without that commit it fails instead of skipping. `delivery-observation.test.cjs` skips its PR 220 replay in the same situation. Its negative case covers only a direct (non-merge) edit. An evil merge whose tree differs from the second parent, and a `base_sha` that is not an ancestor, are untested. | Skip when `2fee1a33^2` is missing. Add an evil-merge fixture (record blob not equal to `tested:file`). |

## Focus 1: concurrency group (`change-admission.yml:31`)

- **Parse.** PyYAML gives `concurrency.group` as the whole quoted string, with no truncation at ` #`. The new static test checks every workflow for unquoted ` #` inside `${{`, and checks that the three filter terms are inside the parsed group. GitHub shows no invalid-workflow `push` run after `5503e527`.
- **Semantics.** `&&` binds tighter than `||`, and both return operand values. Missing properties of a null `workflow_run` evaluate to null.
  - PR-event runs (any of the 4 workflows, same repository): `pull_requests[0]` is truthy, so the group is `change-admission-Site staging PR #N`. One group per PR.
  - Owner staging run (`/stage` comment or dispatch on main, conclusion not `skipped`): all six terms are true, so the group is `display_title`, which is `Site staging PR #N` from the run-name. It equals the PR group.
  - Change-admission dispatch retry: `workflow_run` is null, so the first two clauses are falsy and the group is `format('Site staging PR #{0}', inputs.pr_number)`. Same group.
  - Bot or contributor comment (wrong `triggering_actor`), any skipped run (including the owner's non-`/stage` comments, which are skipped because every job has an `if`), a `pull_request` run without `pull_requests[0]` (fork), or anything else: `inputs.pr_number` is null outside dispatch, so the group is `github.run_id`. Its own group.
  - **Correct. C4-01 is fixed.**
- **Residuals.**
  - A cancelled owner staging run (for example, a pending `/stage` replaced in the shared `site-pr-staging` group) still keys on the PR. Its admission then restarts, because `targets()` accepts it. This is a restart, not a failed aggregate.
  - A bot `labeled` or `edited` PR event also restarts admission through the PR clause. `targets()` re-accepts the same head. This is pre-existing (C2-05).
  - C4-08(b), a foreign-base `pull_requests[0]`, is still not handled. It is unreachable.

## Focus 2: merged guide-record checksum proof (`generated-checksums.cjs:687-752`)

- **Secret admission: not abusable.**
  - Admission is keyed by (file, `Hex High Entropy String`, hashed value, line), and the file bytes are re-hashed at verification (`verifiedGeneratedChecksumFinding`).
  - `approvedValues` approves a hex value only if *every* occurrence in the file lies on a proved span.
  - The only proved spans are `scope_sha256`, which must equal a SHA-256 recomputed over Git objects (preimage-resistant, so a chosen secret cannot equal it), and `base_sha`.
  - `base_sha` must be 40 hex characters and a real `commit` object (`guide_scope` checks `cat-file -t`), must be an ancestor of the merge's first parent, and must pass `guide-review`.
  - So a secret elsewhere in the record, a secret equal to those values elsewhere, or a secret in another file is never admitted.
  - A PR that changes a merged record moves it into `files` (diff `ancestor..HEAD`), which removes it from the merged path.
  - A record changed on main by a non-merge commit (`merge.length !== 3`), or by an evil merge (blob not equal to `tested:file`), is rejected.
  - A dirty tracked tree gives no proof.
  - The candidate's own checker runs (cwd is the worktree), so a malicious PR could forge `guide-review` output. That was already true for the PR's own record path, and the candidate controls `scanners.cjs` anyway. The values for merged records come from main's bytes.
- **Merge-parent logic: sound.**
  - `log --first-parent -1 <ancestor> -- file` returns the last first-parent commit whose diff against its first parent touches the file, that is, the merge that delivered the current blob. Parent 2 is the delivered head.
  - The record must be byte-equal at that head, and `guide-review(base_sha, tested)` requires it to be the single changed receipt in that range, with the then-correct scope.
  - Squash merges, rebase merges and octopus merges fail closed.
- **Weakness:** C5-01 (checker-version coupling and linear cost). There is no security defect.

## Focus 3: blocked-snapshot route

- `collect()` now wraps `collectRoute`, records `output` and `stagingInapplicable` immediately after `selection()`, and attaches a copy to any `AdmissionBlocked` thrown afterwards. That covers missing staging (`latestStage`), pending or failed PR checks (`selectedRun`), a newer controller, a moved head and lost readiness.
- The issuer spreads the copy into the retained blocked record after the fixed fields, so it cannot override `state` or `authority`. The workflow writes the summary for refused results, because `publish` returns `failed` instead of throwing.
- Blocks before selection (closed PR, assertion failures) correctly have no decision.
- `stagingDecision` now prints digests only when both are strings. Row 2 separates "differs" from "could not be compared". Row 3 appends "and N more".
- The gaps are C5-04 and C5-05.

## Verification of the round 4 dispositions (code area)

| ID | Author claim | Verified | Evidence |
| --- | --- | --- | --- |
| E4-01 | Group quoted; test | **Fixed** | PyYAML parse; static test; no new invalid-workflow push runs. |
| C4-01 / W4-01 / E4-02 | Comments cannot cancel | **Fixed** | Semantics above. |
| C4-02 / W4-03 / E4-03 | Decision shown while blocked; tested | **Fixed for thrown collect blocks. "Tested" is partial** | C5-04 covers the publish-thrown head move and the lane. C5-05 covers the issuer half, which is untested. |
| C4-03 / E4-06 / F4-04 | REPOSITORY-WORKFLOW examples | **Fixed at :221; overcorrected at :225** | Probes: `delivery-routing.cjs`, `.github/ri-ci-map.json` and `tools/publishing/toolchain/package-lock.json` give null (repository). `tools/quality/toolchain/package-lock.json` gives oracle, which is implicitly excluded by "locks whose effect the compared build sees". See C5-03 for :225. |
| C4-04 | Record | **Fixed** | The record names `06289f6e` and `a6cd1246` as pinned report commits. No dangling link to the deleted `iteration3-corrections.md`. |
| C4-05 | Null digests | **Fixed** | `delivery-admission.cjs:632-635, 647-650`. |
| C4-06 | Shared reason, Markdown | **Fixed** | One "Reason (both sides)" line. Bare URLs remain (C5-06). |
| C4-07 | Stale comments | **Fixed** | `delivery-observation.cjs:203-208`; `site-staging-merge.yml:41` matches the identity job (`plan = {stagingInapplicable:false}` for a merge without two parents). |
| C4-08 | Accepted, "directly" | **Acceptable** | Residual (b) is unreachable. |
| W4-02 | Missing-report test catches a revert | **Fixed** | `tests/delivery-admission.test.cjs:1003-1009`: the technical head with `'missing'` gives row 2 and 4 evidence entries. |
| W4-04 | Fixed member list | **Fixed** | `tests/delivery-observation.test.cjs:1098-1132`. |

## Workflow-guide review at `b8d19784`

Command: `python3 tools/check_ri_ci.py guide-scope --base-sha 2fee1a3377c5f6c2afabb999c4749d5ce9946ac9 --head-sha b8d197843296d3497d73e9786bfcaa5b9ae281a9`

- `decision: review-required`, `parser_required: true`
- `scope_sha256: 2e78c345328768831c26711466b11e300938903e08efa64ddd2253a21706d622`
- **23 paths**:
  - `.github/repository-paths.json`
  - `.github/ri-ci-map.json`
  - `.github/workflows/change-admission.yml`
  - `.github/workflows/issue-acceptance.yml`
  - `.github/workflows/site-checks.yml`
  - `.github/workflows/site-color-review.yml`
  - `.github/workflows/site-staging-merge.yml`
  - `AGENTS.md`
  - `CONTRIBUTING.md`
  - `guides/SITE-CHECK-PROFILES.md`
  - `guides/SITE-STAGING.md`
  - `tests/delivery-admission.test.cjs`
  - `tests/prototype-admission.test.cjs`
  - `tests/quality-sources.test.cjs`
  - `tests/test_issue221_acceptance.py`
  - `tools/quality/delivery-admission-issuer.cjs`
  - `tools/quality/delivery-admission.cjs`
  - `tools/quality/delivery-observation.cjs`
  - `tools/quality/delivery-routing.cjs`
  - `tools/quality/generated-checksums.cjs`
  - `tools/quality/output-digest.cjs`
  - `tools/quality/test-profiles.json`
  - `tools/staging/admission.cjs`

`guide-review` exits 1 because no `review/issue-221/workflow-guide-evidence.json` exists yet. This is expected.

If the record commit changes any covered control path (for example, ledger or RI catalog control entries), the scope changes and this verdict no longer applies. Recompute the scope after the record commit.

**Affected sections (exact headings):**
- `Keeping this guide current`
- `Delivery routes and controls`

**Disposition:** `updated`. Both sections differ visibly from the base.

**Behaviour check.**

- `Keeping this guide current` (:114-156) is accurate. It describes the merge-base recomputation in protected admission (`collect` calls `workflowGuideReview(root, base, head)`), the in-tree binding with no dispatch input or PR-body edit, and the owner's manual merge as the trust decision. The new checksum proof for merged records is a secrets-scan detail owned by SITE-RELEASE-GATES (C5-02), not this section.
- `Delivery routes and controls` (:197-279) is accurate, with two exceptions:
  - :225 (C5-03, Minor).
  - :242-243 "also when admission is blocked" holds for blocks after selection, but not for the head move detected in `publish` or for controller failures (C5-04, Nit).
- Verified correct in this section:
  - The automatic triggers and the retry-only dispatch (:231-234).
  - The output table and route rows (:234-241).
  - The output summary contents (:241-242).
  - The diagram split for row 4 (:202-204).
  - :221, where the paths named as taking the repository route with equal output were probed.
  - Strict until AC04, postmerge tree identity, owner merge and the TRUST residual (:247-255).

**SITE-STAGING.md: accurate**, apart from one Nit.
- :161-171 (comment runs get their own group and cannot cancel an admission; staged source is bound through the receipt) is verified.
- :190 (row 3 keeps staging on the selected route; edition is now listed) is verified.
- :189 TRUST sentence and :270-276 (activation step marked historical) are fine.
- :661 omits `reopened` (C5-08b, Nit).

**SITE-CHECK-PROFILES.md: accurate**, apart from one Nit.
- :787-800 is verified, including row 2 "cancels any repository route, technical or not" and the no-comparison callers.
- :795 row 3 "cancels the technical route" understates the effect, which cancels any repository route (C5-08a, Nit).

**Guide verdict.**
- Scope: `2e78c345328768831c26711466b11e300938903e08efa64ddd2253a21706d622`, 23 paths.
- Sections: `Keeping this guide current`, `Delivery routes and controls`.
- Disposition: `updated`.
- Accurate: **no, one remaining inaccuracy**. REPOSITORY-WORKFLOW.md:225 implies that a change to the guide or its checker takes the full route. With equal output, it takes row 5 (repository, staging waived); only a Change admission workflow change takes the full route.
- Nits: REPOSITORY-WORKFLOW.md:242-243, SITE-CHECK-PROFILES.md:795, SITE-STAGING.md:661.
- Everything else in the two sections, SITE-STAGING.md and SITE-CHECK-PROFILES.md describes the actual behaviour.
- After :225 is fixed (and the nits are optionally fixed), the verdict would be accurate: **yes**. A change to :225 changes the guide bytes and therefore `scope_sha256`. Recompute it.

## Limits

- I observed no hosted `workflow_run` execution of the new group. The workflow becomes active only on main.
- GitHub expression semantics come from the documented operator rules, not from a live run.
- I did not run the full `local.cjs` or the detect-secrets scan.
- The probes used module functions with empty `sources`, so hosted-row registry effects were not exercised for those paths.
- This review supplies no owner, merge or release approval.
