# Code review: issue 221, iteration 6 (PR #222), correction pass

- Role: Code / changed-artifact reviewer, fresh nonauthor read-only pass. No change, commit, push or GitHub write was made in the repository; scratch work used a `git clone --shared` copy at `/tmp/c6`.
- Candidate: `9639975da39399036b719226d1e3f4b70268da85` (`work/issue-221-simplify-delivery`), clean tree. Merge-base with main: `14b73ac095b411bdee281182f84e8cbe9399efa2` (= `origin/main`).
- Reviewed delta: `b8d19784..9639975d` minus the main side of merge `7663edf4` (compared with `git diff 7663edf4^1 7663edf4`; `git show --cc 7663edf4` has no conflict hunks). The branch-only part is `git diff 7663edf4 9639975d` (21 files). `tools/check_ri_ci.py` is byte-identical to `7663edf4` (the round-6 comment was added in `efb6337a` and reverted in `9639975d`); its blob `b1e84510…` matches `source_sha256` in `tools/quality/bandit-policy.json`, which confirms the author's reason for dropping the CONTROL_FILES note.
- Prompts followed: `agents/reviewers/README.md`, `agents/reviewers/code-review.md`, `AGENTS.md`. Input: `/tmp/review-out/iter5/code.md` (C5-01..C5-09).

## Checks run

| Check | Result |
| --- | --- |
| `node --test tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs tests/prototype-admission.test.cjs` | 104/104 pass |
| `node --test tests/quality-sources.test.cjs` (GIT_CONFIG_*/GIT_ASKPASS unset) | 44/44 pass |
| `node --test tests/dev-environment.test.cjs` (main side) | 18/18 pass |
| `python3 -m unittest tests.test_issue221_acceptance` | 4/4 pass |
| `python3 tools/check_ri_ci.py verify` | pass, digest `454d05fb…` |
| `python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json verify` | "context is fresh" |
| `SITE_REPOSITORY_ONLY=true node tools/quality/scanners.cjs security` (reports to /tmp) | exit 0, `repository-security.json` pass true; no "Merged workflow guide record … not proved" line |
| `collectGuideChecksumFields` on the real checkout | all six merged records (183, 187, 199, 211, 213, 219) proved, about 2.4 s; issue-219 now proves at PR 223's merge `14b73ac0^2` |
| Mutation (copy): remove the blob-equality check in the merged-record loop | new evil-merge assertion fails (expected false, actual true): the test catches it |
| Mutation (copy): restore the `b8d19784` issuer | new publish test fails: catches it |
| Mutation (copy): retained `lane` back to `result?.lane` | new publish test fails: catches it |
| Mutation (copy): `route.lane` in `collectRoute` set to undefined | all tests still pass (C6-02) |
| `delivery-observation.selection` with an equal output report, real sources, probe commits on `9639975d` | REPOSITORY-WORKFLOW.md only: row 5 repository; check_ri_ci.py only: row 5; both: row 5; change-admission.yml: row 1 website; `tools/quality/toolchain/requirements.txt` and `package-lock.json`: row 3 selector (staging kept); `tools/publishing/toolchain/package-lock.json`: row 5 |
| `git cat-file -e 06289f6e:review/issue-221/2026-11-28-requirements-{preflight,delta,delta2,delta3,delta4}.md` | all present; `06289f6e` is an ancestor of HEAD, so the pinned links resolve |
| Read-only `gh api …/commits/9639975d/check-runs` | Draft PR: gated jobs skipped, no failures |

## New findings

| ID | Severity | Location | Evidence | Recommendation |
| --- | --- | --- | --- | --- |
| C6-01 | Nit | `tools/quality/delivery-admission-issuer.cjs:224-229` (failed check summary), comment `:190-191` | The retained record now takes `lane` from the route, but the failed check's summary still prints `'. Lane: ' + (result?.lane \|\| 'unclassified')`. For a block thrown by `collect` after selection, `result` is undefined, so the check output says "Lane: unclassified". The job summary then shows "Site staging: required (route row N …)" (from the retained record) and right after it "… Lane: unclassified" (from `result.output.summary`). That is the half of C5-04(b) about the check summary. The comment "or a controller failure" holds only for failures after `snapshot()` returned; `collect` attaches `error.route` only to `AdmissionBlocked` (`delivery-admission.cjs:418`). | Use `route.lane \|\| result?.lane \|\| 'unclassified'` in the summary too, and reword the comment to "a controller failure after the snapshot". |
| C6-02 | Nit (test) | `tests/delivery-admission.test.cjs:807-847`; `tools/quality/delivery-admission.cjs:460-464` | The new test builds `thrown.route` by hand with `lane`, so nothing exercises `route.lane` as `collectRoute` sets it. Mutation: setting `route.lane` to undefined keeps all 104 tests green, and a real collect-thrown block would then be retained as `unclassified`. | Assert `error.route.lane` in the existing collect block test (the one checking `error.route` and `stagingDecision(error.route)`). |
| C6-03 | Nit (test/diagnostic) | `tools/quality/generated-checksums.cjs:729-773` | No test asserts the new stderr diagnostic. C5-01 option (b) asked for a fixture that changes the checker scope and asserts a clear message. The evil-merge and direct-edit fixtures do produce it (visible as `#` lines in node test output), but never assert it. Also, the text "its fields need ledger rows" is slightly misleading for records 183-219, which still have ledger rows (`secrets-reviewed-checksums.json`, `secrets-publication.json`), so a failed proof for them prints the line while the scan still passes. This is harmless. | Capture stderr in the existing fixture and assert the reason for the direct-edit and evil-merge cases. Optionally make the text "unless ledger rows cover them". |
| C6-04 | Nit | `tools/quality/output-digest.cjs:158-165` | `://` → `: //` defuses scheme URLs, but GFM extended autolinks also link `www.example.com` and bare e-mail addresses, so candidate stderr can still produce a clickable link. There is no unit test for `plain()` URL defusing. | Also break `www.` (for example `www .`) and `@`, or state the residual. Add a one-line `plain()` assertion. |

There are no blockers and no Minor-or-higher findings.

Evidence note (not a defect): adding `review/issue-221/workflow-guide-evidence.json` also needs its `.github/repository-paths.json` entry (like 183..219) and an RI/CI identity refresh. Both `repository-paths.json` and `ri-ci-map.json` are covered paths whose blobs feed `scope_sha256` (`check_ri_ci.py:600-627`). The record must therefore carry the scope recomputed at the final head, not `412c6f27…`. See the guide verdict below.

## C5 dispositions

| ID | Disposition claimed | Verdict | Evidence |
| --- | --- | --- | --- |
| C5-01 | (b) stderr diagnostic naming record and reason; no fallback; coupling note kept beside the diagnostic, not in bandit-pinned `check_ri_ci.py` | **Confirmed, with Nit C6-03** | `generated-checksums.cjs:729-773`: all four failure exits (not a two-parent merge, bytes differ, base not ancestor, checker no longer reproduces) name the file and the reason. A comment states the checker coupling. The `check_ri_ci.py` restriction is real (bandit `source_sha256` pin). The fail-closed property is unchanged. The diagnostic itself is untested. |
| C5-02 | SITE-RELEASE-GATES wording | **Confirmed** | `guides/SITE-RELEASE-GATES.md:240-242` matches the code (blob equals `merge^2:file`, scope recomputed at that head). The ancestor condition is left out, which is acceptable at owner-summary level. |
| C5-03 | REPOSITORY-WORKFLOW :225 wording | **Confirmed** | Real `selection()` probes: guide-only, checker-only and both give row 5 repository; a Change admission workflow change gives row 1. |
| C5-08 | SITE-CHECK-PROFILES row 3 / SITE-STAGING event list | **Confirmed** | `delivery-observation.cjs:209-212`: `repositoryOnly` is false for row 3 whatever the technical route, so "cancels any repository route" is right. `site-color-review.yml:5,35`: the job runs on opened/synchronize/reopened/ready_for_review/edited, not labeled (and only non-draft), so "every PR event except labeled" is accurate. |
| C5-04 | Issuer catch keeps route and lane | **Confirmed for the retained record; partial for the check summary** | `issuer.cjs:188-213` keeps route and lane for collect-thrown blocks and for blocks/failures after `snapshot()` returned. The check summary still says "Lane: unclassified" for collect-thrown blocks (C6-01). |
| C5-05 | New publish test | **Confirmed, with Nit C6-02** | The test drives `publish` for both a collect-thrown block and a publish-detected head move. It asserts `output.row`, `lane` and `stagingDecision`. Reverting the issuer, or the lane in the retained record, fails it. `collectRoute`'s own `route.lane` is not covered. |
| C5-06 | `://` defused in `plain()` | **Confirmed for scheme URLs**; residual in C6-04 | `output-digest.cjs:162`. |
| C5-07 | `gitEnvironment()` for `--is-ancestor` and the checker spawn | **Confirmed** | `generated-checksums.cjs:669-675, 762-766`. `gitEnvironment` keeps the process env minus unsafe `GIT_*`, with no lazy fetch and no replace objects, the same as `publicationGit`. |
| C5-09 | Skip plus evil-merge test | **Confirmed** | `quality-sources.test.cjs:981-982` skips without `2fee1a33^2`. The evil-merge fixture (`:1013-1028`) asserts 3 parents and no proof. Removing the blob-equality check fails it. A non-ancestor `base_sha` stays untested (minor, not re-raised). |

The other branch changes are consistent: the requirements reports removed from tree and catalogue with pinned links; acceptance and CONTRIBUTING TRUST/AC05 wording; the lane refactor in `collectRoute`. The merge from main brought no conflict resolution.

## Workflow guide verdict (for `review/issue-221/workflow-guide-evidence.json`)

Command: `python3 tools/check_ri_ci.py guide-scope --base-sha 14b73ac095b411bdee281182f84e8cbe9399efa2 --head-sha 9639975da39399036b719226d1e3f4b70268da85`

- `decision: review-required`, `parser_required: true`
- `scope_sha256: 412c6f272b77798b1b7b5d5fac4fb93eb30822b149e49ab417ba3b67bd1fcc00` (matches the author's value)
- 24 paths: `.github/repository-paths.json`, `.github/ri-ci-map.json`, `.github/workflows/change-admission.yml`, `.github/workflows/issue-acceptance.yml`, `.github/workflows/site-checks.yml`, `.github/workflows/site-color-review.yml`, `.github/workflows/site-staging-merge.yml`, `AGENTS.md`, `CONTRIBUTING.md`, `guides/SITE-CHECK-PROFILES.md`, `guides/SITE-RELEASE-GATES.md`, `guides/SITE-STAGING.md`, `tests/delivery-admission.test.cjs`, `tests/prototype-admission.test.cjs`, `tests/quality-sources.test.cjs`, `tests/test_issue221_acceptance.py`, `tools/quality/delivery-admission-issuer.cjs`, `tools/quality/delivery-admission.cjs`, `tools/quality/delivery-observation.cjs`, `tools/quality/delivery-routing.cjs`, `tools/quality/generated-checksums.cjs`, `tools/quality/output-digest.cjs`, `tools/quality/test-profiles.json`, `tools/staging/admission.cjs`.

**Sections reviewed (exact headings):** `Keeping this guide current` (lines 114-156) and `Delivery routes and controls` (lines 197-279).

**Disposition:** `updated` (checker decision `reviewed-updated`). The guide differs visibly from the merge-base (`git diff 14b73ac0 9639975d -- guides/REPOSITORY-WORKFLOW.md`: 46 insertions, 26 deletions).

**Accurate at `9639975d`: yes.**
- "Keeping this guide current" matches the code: protected Change admission recomputes the scope from the merge-base; the record is bound in-tree, with no dispatch input or PR-body edit; `base_sha`/`scope_sha256`/`paths` must match exactly; the owner's manual merge is the trust decision.
- "Delivery routes and controls" matches the code: diagram, examples table, automatic triggers with dispatch as retry only, output comparison and route rows, staging-decision summary also for blocked admission, strict/postmerge tree identity, and the TRUST residual.
- Two example rows were checked by real `selection()` probes. :221: a hosted-test toolchain lock keeps staging (row 3), the publishing lock takes the repository route. :225: a guide-only or checker-only change takes row 5 repository; a Change admission workflow change takes row 1, full route.
- "also when admission is blocked" holds: the summary step runs for every `AdmissionBlocked` (publish returns `failed`). Blocks after selection now carry the decision; blocks before selection correctly say none was recorded. The only blemish is C6-01's "Lane: unclassified" text in the check summary, which does not falsify the guide sentence.
- The section's TRUST sentence covers the merge only, while CONTRIBUTING/TRUST now also name deployment approval. AC05 is not implemented and CONTRIBUTING owns the rule, so this is not an inaccuracy.

**Rationale (suggested, one paragraph):** The issue 221 changes replace the dispatch/PR-body guide binding with an in-tree record that protected Change admission recomputes against the merge-base of main and the PR head. They add a secretless public-output comparison whose route rows decide whether website staging is waived. They start Change admission automatically from completed PR workflows, with dispatch kept as an owner retry, and they make the owner's manual merge the control trust decision. "Keeping this guide current" now describes the in-tree binding, and "Delivery routes and controls" now describes the output-equality branch, the row semantics, the examples and the trust residual. An independent reviewer checked both sections against the code at `9639975d`, including real route-selection probes for the guide and checker example rows, and found them accurate.

**Validity condition:** The record commit will change covered blobs: the catalogue entry for the record in `repository-paths.json` and the identity refresh in `ri-ci-map.json`. Its `scope_sha256` and `paths` must therefore be recomputed at the final head; `412c6f27…` will not match. This verdict carries over only if the record commit changes no covered path other than that entry and that refresh, and does not change the guide bytes. Any other change to covered source or the guide requires a fresh review.

## Verdict

**Approve with nits. No blockers.** All nine C5 findings are confirmed fixed, with C5-04 partly fixed (check-summary lane, C6-01). New findings C6-01..C6-04 are Nits and can be fixed or accepted. Fixing C6-01/C6-02 changes covered paths (issuer, test), so the guide scope must be recomputed. The guide content verdict above stays valid for such changes, because neither touches the guide sections or the behaviour they describe.

## Limits

- No hosted `workflow_run` execution was observed. The workflow is active only from main.
- The full `local.cjs` was not run. Only the security scan ran, in repository-only mode.
- The route probes used synthetic one-line commits and an equal digest report.
- This review supplies no owner, merge or release approval.
