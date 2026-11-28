# Code review: issue 221, iteration 4 (PR #222), correction pass

- Role: Code / changed-artifact reviewer. This is a fresh, read-only, nonauthor pass. I made no change to the checkout and no commit, push, GitHub comment or merge.
- Candidate: `5503e5276292b9c86ea3bc34114e4b709e26f769` (branch `work/issue-221-simplify-delivery`).
- Correction delta: `e7c0b243..5503e527`. This is two commits (`06289f6e`, `5503e527`) touching 17 files. I read it in the context of the full PR diff from base `2fee1a33`.
- Prompts: `agents/reviewers/code-review.md`, `agents/reviewers/README.md`, `AGENTS.md`.
- Inputs: the iteration-3 reports in `/tmp/review-out/iter3/*.md` (prior findings with their stable IDs) and the author record `review/issue-221/2026-11-28-iteration3-corrections.md`. I treated the record's claims as subjects to verify, not as findings.
- Checks run:
  - `node --test tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs tests/prototype-admission.test.cjs`: **103/103 pass**.
  - `python3 -m unittest tests.test_issue221_acceptance`: 3/3 pass.
  - `python3 tools/check_ri_ci.py verify`: exit 0.
  - `guide-scope` and `guide-review` (results below).
  - Read-only `gh api repos/.../actions/runs?event=issue_comment`.
  - Scratch-clone probes in `/tmp/probe4`, deleted afterwards. These ran `selection()` with a forged `equal` report and with `failedReport`, and walked the require closure of the edition entry points.

## Verdict

**Changes required: one Major, no blocker.**

- Most of the iteration-3 dispositions hold: C3-01, the fork half of C3-02, the admission-start half of C3-03, E3-03, W3-06 and W3-07.
- The concurrency group still lets every comment-created staging run cancel an in-progress owner admission. This covers bot comments and the owner's own non-`/stage` comments. The cancelled run's `always()` aggregate step then posts a failed required `Staging admission`.
- Live data show that such comments are routine on this repository.

## New findings

| ID | Severity | File:line | Problem | Fix |
| --- | --- | --- | --- | --- |
| C4-01 | **Major** | `.github/workflows/change-admission.yml:29-30` (concurrency group); `:263-266` (aggregate step `if: always()`) | **C3-03 is only half fixed, and the new comment at :27-28 states an invariant that the code does not hold.** The staging branch of the group key is `path == site-color-review.yml && head_branch == 'main' && head_repository.full_name == github.repository`, and it then uses `display_title`. It does not check `triggering_actor` or `conclusion`. Concurrency is evaluated when the run is queued, before any job `if`. So a staging run created by a comment, with conclusion `skipped`, still lands in `change-admission-Site staging PR #N`, and `cancel-in-progress: true` cancels the owner admission in progress. The new run then skips `configuration`, because the `if` at :43-45 now filters the actor and conclusion, so nothing replaces the cancelled run. The cancelled issuer's "Complete only this request's required aggregate" step (`always() && begin.check_id != ''`) completes the aggregate as non-success. Live evidence from `actions/runs?event=issue_comment`: on 2026-11-28 alone, `Site staging PR #223` was created by `chatgpt-codex-connector[bot]` three times and by the owner four times (all `skipped`). `#221` and `#219` were created by `linear-code[bot]` (`skipped`). All run on `main` in this repository, so all match the staging branch. Review bots comment soon after a push, which is exactly while admission is building both sides (up to 13 min). Nothing re-triggers admission afterwards, so the owner must dispatch a retry. This affects AC03: admission is automatic and needs no owner action. The record's "C3-02 Fixed: anything else falls back to the dispatch PR number or run_id" and "C3-03 Fixed" both overclaim. | Add the same terms to the staging branch of the key: `... && github.event.workflow_run.event != 'pull_request' && github.event.workflow_run.conclusion != 'skipped' && github.event.workflow_run.triggering_actor.login == github.repository_owner) && github.event.workflow_run.display_title`. Non-owner and skipped runs then fall through to `github.run_id`. Extend `test_issue221_acceptance.py` to assert that both terms appear inside the `group:` line, not only in the job `if`. |
| C4-02 | Minor | `tools/quality/delivery-admission-issuer.cjs:189-201` (blocked `retain`); `tools/quality/delivery-admission.cjs:617-638`; `.github/workflows/change-admission.yml:212-215` | **E3-01 is partly fixed.** `stagingDecision` reads the retained snapshot. When `collect` *throws* `AdmissionBlocked`, `publish` retains `{state:'blocked', lane, error, ...}` without `output` or `stagingInapplicable`, so the summary prints "Site staging: no route decision was recorded." Cases that throw: missing owner staging (`latestStage`, :366), pending or failed PR checks (`selectedRun`), a newer-controller block, and a moved head. The first of these is the most common state of a staging-required PR before `/stage`, which is exactly when the owner needs to see "required (row N, why)". Only draft and guide blockers return a result that carries the decision. The test covers only `{state:'blocked'}` and asserts the fallback text. It does not test that a thrown block keeps the decision. | Compute the selection before the first throw and attach it, either as `AdmissionBlocked.selection` or as a `result` reference passed to the catch. Then retain `output` and `stagingInapplicable` in the blocked record. Test `publish` on a missing-staging collect and expect `/^Site staging: required \(route row/`. |
| C4-03 | Minor (guide) | `guides/REPOSITORY-WORKFLOW.md:219` | The new sentence "a test-selection policy file under `tools/quality/` is a protected oracle input" and the kept sentence "A change to test-selection policy … or a lock takes the full route" are both false with a comparison present. `repositoryQualityTools` (`delivery-routing.cjs:914-924`) exempts `tools/quality/delivery-*.cjs`, `output-digest.cjs` and `test-profiles.json` (rows that are not hosted) from the oracle. Probe with a forged equal report: `tools/quality/delivery-routing.cjs`, `tools/quality/test-profiles.json` (local row), `tools/publishing/toolchain/package-lock.json`, `tools/dev/agents/package-lock.json` and `.github/ri-ci-map.json` all give **row 5, repository, staging waived**. Only `tools/quality/**` oracle files (for example `control-lock.cjs`) give row 3, and the Change admission workflow gives row 1. | Reword: "With equal public output, routing/admission tools, local test rows and repository locks take the repository route; hosted test rows, quality-oracle files and the quality toolchain lock keep staging; a Change admission workflow change is an unknown-path row and keeps staging." Alternatively, protect those paths if the policy intends it. |
| C4-04 | Minor (record) | `review/issue-221/2026-11-28-iteration3-corrections.md:3-4, 14, 40` | The record contradicts itself and the tree. :3-4 says "reports in this folder: `2026-11-28-iteration3-{code,…}.md`", but `5503e527` deleted them and :6 says they are not committed. :14 says "F2-01 closed by `workflow-guide-evidence.json`", but no such file exists at this head (`git log --all` finds none) and `guide-review` exits 1. F3-02 says "Fixed with … the committed reports". The deletion also removes the committed first outputs from the PR tree. They survive only in branch history (`06289f6e`), which a merge commit keeps. | Fix the three statements: reports in branch history at `06289f6e`; F2-01 pending, record to be added after this review. Name the commit that retains the first outputs. |
| C4-05 | Nit | `tools/quality/delivery-admission.cjs:620-622`; `delivery-routing.cjs:1000` | With a failed or missing report, `outputRoute` sets `digests = {base: null, head: null}`, which is a truthy object. `stagingDecision` therefore prints "Merge-base null, PR head null." (probe output). The `missing` test does not catch this. | Append digests only when both are strings, or only when the side is `built`. |
| C4-06 | Nit | `tools/quality/output-digest.cjs:155-160, 189-191` | (a) A `failedReport` gives both sides the same reason. Only the first is printed, labelled "Merge-base reason: selection timed out", which misattributes an outer timeout or a controller failure to the merge-base side. (b) `plain` strips only backticks and newlines. Candidate stderr such as `[details](https://…)` or `![p](https://…)` still renders as a live link or remote image in the owner's summary (probed). `stagingDecision` also writes candidate-chosen path names unescaped. | (a) When both reasons are equal, print one "Reason (both sides)" line. (b) Escape `[]()!<>*_` or wrap the reason in a fenced block after stripping fences. |
| C4-07 | Nit | `tools/quality/delivery-observation.cjs:203-206`; `.github/workflows/site-staging-merge.yml:41` | The comments are stale. "Without a comparison (no report reached the issuer) the existing route is kept": the issuer now passes `'missing'`, which becomes a failed report. Postmerge, the notice "the existing route is kept" for a merge that does not have two parents now leads to `stagingInapplicable: false`, not to the old route. | Update both comments. |
| C4-08 | Nit | `tests/delivery-observation.test.cjs:1085-1097`; `.github/workflows/change-admission.yml:29` | (a) The closure test checks only the *direct* requires of the three entry files, and the record says this accurately. A transitive helper used only by edition paths would not be caught; today `social-image.cjs` uses `tools/site/html.cjs` `escapeAttribute`, which the build shares, so this is residual only. (b) The second half of C3-02 remains: a `pull_requests[0]` entry from a foreign base repo still keys on its number. This is not reachable by contributors today. | (a) Walk the closure minus the build closure, or document the limit. (b) Gate the first branch on `pull_requests[0].base.repo.id == github.repository_id`. |

## Focus checks on the delta

- **Concurrency expression semantics.** `&&` binds tighter than `||`. The key evaluates as `(PR0 && fmt(PR0.number)) || ((path && branch && repo) && display_title) || (inputs.pr_number && fmt(inputs.pr_number)) || run_id`. `pull_requests[0]` on an empty array is `null`, which is falsy. In `workflow_run` events `inputs.pr_number` is null.
  - Owner PR workflow: `Site staging PR #N`. Correct.
  - Fork PR (`pull_requests: []`, `head_repository` is the fork): falls to `run_id`. **Correct: the fork half of C3-02 is fixed.**
  - Owner `/stage` or dispatch staging run: `display_title`. Correct.
  - Workflow dispatch: `fmt(pr_number)`. Correct.
  - A comment-created run, whether skipped or by a non-owner: shares the owner key. **Defect C4-01.**
- **Configuration trigger filter and `targets()`.** `conclusion != 'skipped'` and `triggering_actor.login == github.repository_owner` are added only on the staging branch (`change-admission.yml:43-45`). `targets()` asserts the same with `owner = 'oborskyivitalii'`, after the path/branch/event check (`delivery-admission.cjs:673-677`). It runs again in `begin`, `evaluate` and `finalize`, so it is consistent. Tests cover a bot actor and a skipped run.
  - Note that an owner comment with all jobs skipped is `skipped` in live data, so it is filtered. A `success` comment run with all jobs skipped would start an admission, which is harmless.
  - **Correct, apart from the concurrency gap in C4-01.**
- **`failed` / `summary` CLI and the shell blocks** (`change-admission.yml:117-130`, `site-staging-merge.yml:44-56`):
  - Both run under the default `bash -e` (`site-staging-merge` has no `defaults`; `change-admission` has none either). `cmd || status=$?` and `[ "$status" = 124 ] || reason=…` are `||` lists, so `-e` does not abort on them.
  - All expansions are quoted. `--reason` carries spaces safely.
  - If `failed` itself errors (for example an empty `$base`), the step fails and the output is empty. If `compare` exits 0 but the report is unreadable, the `$(...)` inside `echo` does not trip `-e`, so `comparison=` is empty.
  - In both cases the issuer sees `'missing'` and the identity job sees `failedReport`, so staging is required. **This fails closed. E3-03 is fixed.**
  - The CLI argument parser rejects unknown flags and missing values. A test executes both CLI forms.
- **`'missing'` in `collect()`** (`delivery-admission.cjs:439-446`). The value is converted to `failedReport(base, pr.head.sha, …)` with the same merge-base that `validate` checks. The result is row 2 with staging required, and it is tested (row 2, `stagingInapplicable: false`, 4 evidence entries).
  - In `finalize`, a moved head makes validation fail ("head differs"), which is correct.
  - Postmerge, the identity job uses `failedReport(parents[1], head)`, which matches the first-parent comparison. This is consistent.
  - Residual (already recorded as REPRO): postmerge recomputes the comparison instead of reading the admitted decision. A non-reproducible build therefore makes a merge whose staging was legitimately waived fail the postmerge check. It fails closed.
- **`stagingDecision()`.** Rows 1, 2, 3, 4 and 5 and the fallback wording are correct. The gaps are C4-02 and C4-05.
- **Edition protections** (`delivery-routing.cjs:906-908`). `analytics.cjs`, `social-image.cjs` and `snapshot.cjs` are protected. My probe of the full transitive closure confirms that every direct require of `tools/staging/edition.cjs`, `tools/release/edition.cjs` and `tools/release/edition-archive.cjs` is protected. **C3-01 is fixed.** The residual is C4-08(a).

## Verification of the claimed dispositions (code and exploratory areas)

| ID | Claim | Verified | Evidence |
| --- | --- | --- | --- |
| C3-01 / W3-01 | Edition modules protected, closure test | **Fixed** | Routing :906-908; test :1085-1097; transitive probe. |
| C3-02 / W3-08 | Run name trusted only for main-owned staging runs | **Fixed for forks; invariant overclaimed** | Non-owner and skipped main runs still share the group (C4-01). The foreign `pull_requests[0]` case is open (C4-08b). |
| C3-03 | Bot comments start no admission | **Partly fixed** | Start is filtered. Cancellation of an in-progress admission remains (C4-01). |
| C3-04 | Partly (collect missing-PR-event job) | **Accepted as partial** | No full sequence test; deferred to CI-RUN. |
| C3-05 / W3-10 | One line, 300 characters, no code marks, labelled | **Mostly fixed** | Bounded and labelled. Side misattribution and link/image injection remain (C4-06). The "different" wording ("staging is required") is acceptable. |
| C3-06 | `routes[3]` kept | **Acceptable** | It is documented as not evidence (`routes.slice(0, 3)`). |
| C3-07 / E2-08 | Withdrawn, open for AC04 | **Acceptable as an open item** | The probe confirms that `tools/publishing/web-media.py` and the publishing toolchain lock give row 5 with staging waived. Keep it open. |
| E3-01 / E2-03 | Issuer summary states the decision | **Partly fixed** | Only for returned snapshots (C4-02). The postmerge heading names an equal-output waiver (`site-staging-merge.yml:91`). Verified. |
| E3-02 | Bounded reasons | **Fixed** | `plain()` limits text to 300 characters. Labels: see C4-06(a). |
| E3-03 / W3-03 / F3-04 | Failed report on any nonzero exit; absent comparison is `missing` | **Fixed** | Shell blocks and the issuer both verified (see above). |
| E3-04 / F3-08 | Guide examples and diagram | **Partly fixed** | The Change admission row-1 statement is now correct. The test-selection policy and lock claims are false (C4-03). |
| E3-05 | Waived record always has a report | **Fixed** | The issuer always passes a report. |
| W3-02 | Rows 1/3 override technical | **Fixed** | Hosted row stays on row 3 (test :982-989). |
| W3-06 | CLI tested | **Fixed** | `failed` and `summary` executed (test :1207-1231). |
| W3-07 | Static assertions | **Fixed, but not semantic** | The assertions are substring checks. None asserts the actor/conclusion terms inside the group key, which is how C4-01 passed. |

## Workflow-guide review (whole PR)

Command: `python3 tools/check_ri_ci.py guide-scope --base-sha 2fee1a3377c5f6c2afabb999c4749d5ce9946ac9 --head-sha 5503e5276292b9c86ea3bc34114e4b709e26f769`

- `decision: review-required`, `parser_required: true`
- `scope_sha256: cdc176bb60388b73094033b8d20b0ed95bec8ba0dd21517068c1fcf7bb6864b3`
- `paths` (20 entries):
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
  - `tests/test_issue221_acceptance.py`
  - `tools/quality/delivery-admission.cjs`
  - `tools/quality/delivery-observation.cjs`
  - `tools/quality/delivery-routing.cjs`
  - `tools/quality/output-digest.cjs`
  - `tools/quality/test-profiles.json`
  - `tools/staging/admission.cjs`

`guide-review` exits 1: there is no `review/issue-221/workflow-guide-evidence.json` yet.

**Affected REPOSITORY-WORKFLOW sections:** `Keeping this guide current` and `Delivery routes and controls`.

**Disposition: `updated`.**

**Rationale.** This PR replaces the owner-dispatched, `reviewed_sha`-bound admission with automatic `workflow_run` admission from protected main, bound to the merge-base of main and the PR head. It adds a secretless public-output comparison that waives staging only for equal output with no unknown or protected input. It makes the owner's manual merge, checked postmerge, the control trust decision, and it binds the guide record in-tree, with no dispatch input or PR-body edit.

- `Keeping this guide current` correctly documents the merge-base recomputation and the in-tree record binding (:117-146).
- `Delivery routes and controls` documents the automatic triggers, the retry-only dispatch, the output route table, the strict rule kept until AC04, the controller range, the owner merge and the TRUST residual risk, in prose, the diagram and the examples.

The core control flow is described correctly. The remaining inaccuracies below concern the examples, the summary claim and one SITE-STAGING sentence. They must be corrected, or listed as known, before a record claims that the guide is accurate.

**Accurate: no (not fully).** These inaccuracies remain:

| Guide:line | Section | Inaccuracy | Correction |
| --- | --- | --- | --- |
| REPOSITORY-WORKFLOW.md:219 | Delivery routes and controls | Test-selection policy and locks are said to take the full route and to be oracle inputs. With equal output, `delivery-*.cjs`, `test-profiles.json` (local rows), `.github/ri-ci-map.json` and the publishing and agents locks give row 5 with staging waived (C4-03). "requires review of the exact PR head" is a leftover from `reviewed_sha` (iteration-3 Nit, unfixed). | See C4-03; for the review wording, say "independent review; the owner's manual merge of the admitted head". |
| REPOSITORY-WORKFLOW.md:239-240 | Delivery routes and controls | "Both the output job summary and the admission summary say in one line whether staging was waived or required and why." The output summary deliberately defers on equal output ("Change admission decides"). The admission summary says "no route decision was recorded" for every thrown block, including missing staging (C4-02). | Fix C4-02, then say "the admission summary says …; the output job summary reports the comparison". |
| REPOSITORY-WORKFLOW.md:223 | Delivery routes and controls | "This guide and its enforcement … equal public output with no protected input waives staging". The enforcement set includes `change-admission.yml`, which is always row 1, so a change to it never waives staging (E3-04 remainder). | "… waives staging unless the admission workflow itself changes (unknown-path row)". |
| REPOSITORY-WORKFLOW.md:201-202 | Delivery routes and controls (diagram) | Nit. "Yes" leads to the repository node for all equal output. Row 4 (a `site/` change) keeps its content or full lane with only hosting waived. | Optional: add "(site/ changes keep their lane, hosting waived)". |
| SITE-STAGING.md:166-167 | Trusted change admission, R1 | "so a bot or contributor comment starts nothing". It starts nothing, but it still cancels an in-progress admission (C4-01). Also, :164-165 "whose head equals the completed run's head" holds only for `pull_request` sources (iteration-3 Nit, unfixed). | Fix C4-01, or state the cancellation. Name the head binding per source. |
| SITE-STAGING.md:188 | R2 (issue 221 row) | "Rights, staging, release, effects and test-oracle inputs, hosted test rows and unknown workflows keep the full route". Row 3 keeps the *selected* route, which can be content. Edition inputs are not listed (iteration-3 Nit, unfixed). | "… keep staging on the selected route (full or content)", and add "edition". |
| SITE-STAGING.md:657 | One pre-upload preflight and Cloudflare admission | "The `pull_request: edited` job still exists as a fallback". The job runs on opened, synchronize, reopened, ready_for_review and edited (`site-color-review.yml:4,34-35`). Iteration-3 Nit, unfixed. | "The PR-event `Staging admission` job remains a fallback". |
| SITE-CHECK-PROFILES.md:791-792 | R2 execution selection | Nit. "cancels the technical route": rows 1-3 cancel any repository route, including the proposed-lane repository route (`delivery-observation.cjs:208-210`). | "cancels any repository route". |

These sections are accurate:

- SITE-STAGING.md:282-298 (automatic evaluation, head and readiness binding, strict rule until AC04; fixed since iteration 3).
- SITE-STAGING.md:368-370 (dispatch only as a retry; fixed).
- SITE-STAGING.md:183-187 (R2 rows 1-4).
- SITE-CHECK-PROFILES.md:787-800, apart from the Nit above. This includes the missing-comparison and no-comparison wording and the oracle exception list. That list correctly implies the C4-03 behaviour, which contradicts REPOSITORY-WORKFLOW:219.
- CONTRIBUTING.md:96-102 (TRUST wording).

**Guide verdict.**

- Scope: `cdc176bb60388b73094033b8d20b0ed95bec8ba0dd21517068c1fcf7bb6864b3`, 20 paths.
- Sections: `Keeping this guide current` and `Delivery routes and controls`.
- Disposition: `updated`.
- Accurate: **no**. The core behaviour is described correctly. REPOSITORY-WORKFLOW.md:219, 223 and 239-240, and SITE-STAGING.md:164-167, 188 and 657, remain inaccurate. The substantive ones are :219 and :239-240.

## Limits

- I observed no live `workflow_run` delivery of Change admission (main does not have the trigger yet). C4-01 rests on GitHub's documented rule that concurrency is evaluated before jobs, together with the live issue_comment runs listed above.
- I built no site digest. The routing probes used forged `equal` reports.
- I did not re-review AC02, AC04 or AC05 internals. I did not read iteration-4 peer outputs.
- This review supplies no owner, merge or release approval.
