# PR 239 (issue 221 AC04 part 1) - Code Reviewer, round 2

- Candidate: work/issue-221-iteration3 head 9d2d4dee068b8ac89b5a3cfb470482d0f7ec5226, base main b9554b0ae928606c40b761280577b1651f787a12
- Scope: `git diff b9554b0a..HEAD` (23 files), focus `git diff 58a60225~1..HEAD` (round 1 fixes)
- Prompt: agents/reviewers/code-review.md; CONTRIBUTING "Independent quality agents"; AGENTS.md; guides/CODE-STYLE.md
- Read-only review; this file is the only write.

## Verdict

**Accept.** No blocking or medium findings. The round 1 fixes I reviewed are correct and tested. Five low/info items are listed below, all optional. One evidence item stays open by design: the guide record's `reviewer_execution` still says "pending" and has to be filled in after this round.

## Checks I ran (HEAD, with GIT_CONFIG_* and GIT_ASKPASS unset)

| Check | Result |
| --- | --- |
| `node --test tests/staging.test.cjs tests/auto-stage.test.cjs` | 39/39 pass |
| `python3 -m unittest tests.test_issue221_acceptance tests.test_browser_archives` (includes RETIRE) | 18/18 OK |
| test_ri_ci / test_root_layout / test_repository_test_selection / test_repository_intelligence | 28 / 15 / 6 / 42 OK |
| navigation node set (test-profile-selection, staging-gate, staging-regression, quality-sources) | 122 pass, 2 fail: "source timing ..." (the known base-identical container failure) |
| `tools/check_ri_ci.py verify` | pass, digest 9bd8cb91... |
| `tools/repository_intelligence.py ... verify` | "context is fresh" |
| `check_ri_ci.py refresh` on a `git archive HEAD` copy in /tmp | `.github/ri-ci-map.json` is JSON-equal to the committed file (the only difference is whitespace/format) |
| `check_ri_ci.py guide-review --base-sha b9554b0a... --head-sha 9d2d4dee...` | decision `reviewed-updated`, scope_sha256 3693860b... matches review/issue-221/workflow-guide-evidence.json |
| `issue_acceptance.py validate --policy .github/acceptance/issue-221.json` | valid, policy sha 51c00d0a... (matches the RI/CI map input) |
| `format.cjs --check` | pass |

## Verified non-findings (the areas I was asked to check)

- **site-checks.yml outputs removal.** Nothing consumed these outputs.
  - site-checks.yml has only the `pull_request` and `workflow_dispatch` triggers. It has no `workflow_call`, so no caller can read job outputs.
  - Its only jobs are `source_shards` and `checks`, and no remaining job has `needs: checks`.
  - site-release-checks.yml:68-74 and 155-156 declare outputs with the same names, but they come from its own `build` job.
  - site-color-review.yml:511, 688 and 962 read its own `build`/`full` jobs.
  - The step ids `identity`, `public` and `gate` are still used inside the job (site-checks.yml:215-233). No test or tool greps for the removed outputs.
- **Last-version links.** Each linked SHA (967c06ba, and 3c532d2f for navigation-probe) holds the file, and the file is byte-identical to its copy at base b9554b0a. Each SHA is also the file's last commit before base.
- **D-5 oracle in test_retired_workflows.**
  - All 137 rows are top-level `tests/` paths.
  - The top level of `tests/` holds only `*.test.cjs` and `test_*.py` files, plus `fixtures/` and `__pycache__`, so the non-recursive glob is correct.
  - `sorted(rows) == files` catches a dropped row, an extra row and a renamed row. The `len(set)` assertion is redundant but harmless.
- **Policy text vs test.** Each claim in the AC04 `automated_scope` has a matching assertion: absence, a row per file, the blob link, a run link for probes only, no retired name in any `*.y*ml`, the single writer, the 137-row claim via the oracle, and non-empty profiles.
- **Substring false positives.** The new `assertNotIn(name, text)` and the node `RegExp(old)` match nothing today. In particular, `site-staging.yml` is not a substring of `site-staging-merge.yml`. `git grep` over `.github/workflows` returns no retired names.
- **STAGING_ALIAS and the negative-case test.**
  - With the old `/--branch=staging\b/`, the new test would fail on `--branch staging` and on `--branch=staging-preview`.
  - With `held = false` removed, the "lock+deploy+deploy" case would fail.
  - With the lock check removed, the "deploy only" case would fail.
  - Real file: site-color-review.yml:1017→1033 (promotion) and 1042→1059 (rollback) are each in the `promote` job.

## Findings

1. **Low: retired-name checks miss a `.yaml` reintroduction and could false-positive on a superset name.**
   - Evidence: tests/test_issue221_acceptance.py:115 and 129, tests/staging.test.cjs:969-975. Existence is checked only for the `.yml` names. The name check is a plain substring.
   - Impact today: none.
   - Gap: a restored `site-staging.yaml`, or a `uses: ./.github/workflows/site-staging.yaml`, would pass both suites.
   - False-positive risk: a future file name such as `x-site-staging.yml` would fail the tests. That failure is fail-closed.
   - Fix (optional): check `stem + ".y*ml"` for existence, and match `(?<![\w.-])site-staging\.ya?ml` instead of a substring.

2. **Low: stagingDeploys carries `held` across job boundaries.**
   - Evidence: tests/staging.test.cjs:923-935. The text is split on `\n {6}- ` only.
   - Gap: a lock confirmation at the end of job A, followed by a staging deploy as the first step of a later job B, counts as `locked`. The actual file is correct today.
   - Relation to round 1: White-box F3/F4 accepted matching the lock step by name. This is a separate, narrower gap.
   - Fix (optional): reset `held` when a chunk contains a job header (`/\n {2}[\w-]+:\n/`), or run the count per `jobBlock`. Add one negative case for it.

3. **Info: the alias guard is lexical, and dynamic branches are covered elsewhere.**
   - Evidence: site-color-review.yml:729 deploys with `--branch=${{ needs.target.outputs.branch }}`.
   - Coverage: tools/staging/review-flow.cjs:122 makes that value `pr-N` or `candidate-staging-<sha>`, never `staging`, and tests/review-flow.test.cjs:30, 98 and 134 assert it.
   - "In any --branch spelling" in AC04 is accurate for literal spellings.
   - Possible improvement: a one-line comment next to `STAGING_ALIAS` pointing to that coverage would make the dependency visible.

4. **Info: stale AC02 residual wording.**
   - Evidence: .github/acceptance/issue-221.json:138 (the AC02 residuals gate) still says "the legacy site-staging.yml writer is not locked and must stay off until AC04".
   - Effect: that residual is now resolved. If the owner later accepts the residual list as written, it describes a hazard that no longer exists.
   - Fix (optional): add "(retired in AC04 part 1, PR 239)".

5. **Info: secrets baseline keeps entries for a deleted file.**
   - Evidence: tools/quality/secrets-baseline.json:3993 and 4529 reference `.github/workflows/site-cause-fix-probe.yml`.
   - Effect: none. The baseline already carries 65 other entries for paths that no longer exist (docs snapshots), and the scanner tolerates this. No action is needed in this PR.

6. **Open evidence item, expected.** review/issue-221/workflow-guide-evidence.json has `"reviewer_execution": "pending: round 2 ..."`. It must be filled in with this round's execution before the guide record counts as reviewed (round 1 Code 1 disposition). The scope paths and sha already match the current guide-review output.

Minor CODE-STYLE note, no action: the regex and the retired list are duplicated between the Python and node suites. retired-workflows.md "Restoring" step 1 names both copies, so the duplication is documented.

## Limits

- No live GitHub state checked: CI runs, the Actions tab, run-link targets and ruleset.
- Run links were checked only for format, not opened.
- The full source shard suite, scanners and the R2 checkpoint tests were not run. They are known to fail identically at base in this container.
- I did not compare RI agent-context.json byte-for-byte against a rebuild. I relied on `repository_intelligence.py verify` reporting "fresh".
- I read round 1 dispositions only as the task scope. Peer round 2 verdicts were not consulted.
