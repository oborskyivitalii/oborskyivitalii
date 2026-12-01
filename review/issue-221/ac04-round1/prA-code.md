# Code Review: PR 239 (issue 221 AC04 part 1), iteration 3

- Reviewer role: Code / changed artifact (agents/reviewers/code-review.md), nonauthor, read-only.
- Candidate: HEAD 39d86fc19d86b86beb836c22dada2ab2f4842f34 (branch work/issue-221-iteration3); base 938184e438b1ac00daf209d8d4ccde743a051957. Scope: `git diff 938184e4..HEAD` (2 commits, 22 files, +189/-1315).
- Sources read: CONTRIBUTING.md "Independent quality agents", AGENTS.md, agents/reviewers/code-review.md, guides/CODE-STYLE.md, the full diff, owner decision comment 7304245448 (D-1..D-7) via REST.

## Verdict: accept (no blockers)

The deletions are complete, no remaining job, trigger, path filter or tool loads a removed workflow, the new oracles fail on the regressions they claim to guard (mutation-tested), and the guide record binds. The findings below are low-severity follow-ups plus one evidence item that must be closed before advancement.

## Checks run

| Check | Result |
|---|---|
| `python3 tools/check_ri_ci.py guide-review --base-sha 938184e4... --head-sha 39d86fc1...` | pass, `reviewed-updated`, scope_sha256 afa9e1f6... matches the record |
| `python3 tools/check_ri_ci.py verify` | pass (17 checks, digest edc11722... = map) |
| `python3 tools/check_code_style.py`; unittest test_ri_ci, test_root_layout, test_repository_test_selection, test_repository_intelligence, test_code_style | all pass |
| `python3 -m unittest tests.test_issue221_acceptance tests.test_browser_archives` | 18/18 pass |
| `node --test tests/staging.test.cjs tests/auto-stage.test.cjs tests/delivery-observation.test.cjs` | 106/106 pass |
| `node --test tests/test-profile-selection.test.cjs tests/staging-gate.test.cjs tests/staging-regression.test.cjs tests/quality-sources.test.cjs` | 122 pass, 2 fail (source timing tests 116/117, the known container failures) |
| content-baseline, delivery-admission, phase-checkpoint, control-lock node suites | 51 pass, 4 fail (R2 checkpoint tests, the known container failures) |
| tests.test_issue189_acceptance, tests.test_issue58_acceptance | failures; see finding 8 (none caused by this PR except the expected widening of an already failing frozen-closure test) |
| Retired-workflows record vs Git/API | each "last version" equals `git log -1 938184e4 -- <file>`; each "last run" equals the newest run from `actions/workflows/<file>/runs`; site-staging.yml has 0 own runs, which matches "—" |
| BROWSER-ARCHIVES counts | CONSUMERS now 6 workflows / 17 declarations; base 12 / 27 (10 removed), which matches the guide |

Mutation testing (on a `git archive HEAD` copy in /tmp/mut; the repo was not modified). S = staging.test "one writer", A = auto-stage static policy tests, P = test_retired_workflows:

| Mutation | S | A | P |
|---|---|---|---|
| restore site-staging.yml | fail | fail | fail |
| restore base site-checks.yml (staging job) | fail | fail | fail |
| restore site-navigation-probe.yml | fail | pass | fail |
| rename the promotion lock-confirm step | fail | fail | pass |
| add an unlocked `--branch=staging` deploy step to site-color-review | fail | pass | pass |
| new workflow `uses: ./.github/workflows/site-gtk-native-probe.yml` | pass | pass | fail |
| drop a row from retired-workflows.md | pass | pass | fail |
| new workflow deploying with `--branch staging` (space form) | pass | pass | pass (gap, finding 3) |
| `if: false` on the lock-confirm step | pass | fail | pass |

Each claimed regression is caught by at least one suite, apart from the space-form writer.

## site-checks.yml after removal of the staging job

The remaining jobs are `source_shards` and `checks`. `checks` needs only `source_shards`. No job or other workflow uses `needs.staging`. Top-level permissions are `contents: read`, `actions: read`; the elevated permissions belonged to the deleted job. The `workflow_dispatch` `candidate_sha` input is still used by checkout and `SITE_CANDIDATE_SHA`. Nothing is broken. The only leftover is unused outputs (finding 5).

## Dangling-reference sweep

`git grep` over HEAD (excluding review/ and docs/) for the six file names and their workflow `name:` values found only:
- intended assertions in the new tests;
- the AC policy text;
- the historical AC02 gate description in issue-221.json:134;
- tests/delivery-observation.test.cjs:1111, a fixed routing-pattern member list. It still holds, because delivery-routing.cjs:890 uses the glob `site-staging*.yml`, which also covers site-staging-merge.yml;
- tools/quality/secrets-baseline.json:3993 and :4529, entries for the deleted cause-fix probe. tools/quality/README.md:361 requires this file to stay byte-identical, so these entries are correct.

delivery-routing.cjs selects workflows by pattern (`^\.github/workflows/[^/]+\.ya?ml$`, `site-staging*.yml`, `site-release-*.yml`), so deletion leaves no stale entry. No `workflow_run` trigger, dev-environment path filter, format-parity control or browser-archives.json entry names a removed workflow.

## Findings

1. **Medium (evidence, blocks advancement until closed): the guide record's reviewer execution is a placeholder.** review/issue-221/workflow-guide-evidence.json:25 has `"reviewer_execution": "pending: ... review/issue-221/2026-12-01-ac04-review-rounds.md"`, and that file does not exist at HEAD. check_ri_ci.py:713-714 accepts any non-empty string, so the mechanical binding passes but proves no review. Fix: once this round completes, add the rounds file and replace the placeholder with the actual executions. Do not treat the passing guide-review check as reviewer evidence.

2. **Low (oracle brittleness): the AC test hard-codes the row count 137.** tests/test_issue221_acceptance.py:134 has `assertEqual(len(profiles["tests"]), 137)`. RETIRE is a permanent AC04 check, so any later PR that adds a test-profile row breaks issue 221's acceptance for a reason unrelated to retirement. D-5 asks for counts to be recorded, not frozen. Fix: record before/after counts in the evidence, or compare against the 938184e4 count computed with `git show`. Separately, `assertTrue(row["profiles"])` (line 136) checks only that the list is non-empty. It does not prove that a source profile consumes the row, which is what the AC text at issue-221.json:31 claims. Either soften the claim or check the profile names against the selection owner.

3. **Low (oracle scope): staging-writer detection is a literal match.** tests/staging.test.cjs:937 and tests/test_issue221_acceptance.py:128 recognize a writer only by `--branch=staging\b`. The retired writer used that exact form (base site-staging.yml:238/262), so re-adding it is caught. However, `--branch staging`, a wrangler config branch or a direct Pages API call is not (mutation 8). Fix (optional): also match `--branch[= ]+staging`. In any case, describe the guarantee as "no CLI `--branch=staging` deploy outside site-color-review", not "the only writer".

4. **Low (CODE-STYLE CS08, line 152): the new guards have no in-suite negative cases.** The staging.test "one writer" test and test_retired_workflows assert only the current tree. My external mutations show they can fail, but the suite does not keep that proof. test_browser_archives does this properly with `subTest` mutations. Fix: add two or three in-memory mutations, such as an extra workflow text that references a retired file, or an unlocked deploy step.

5. **Low (dead config): the `checks` job keeps outputs that nothing consumes.** .github/workflows/site-checks.yml:70-75 (`artifact_id`, `artifact_upload_digest`, `public_digest`, `gate_artifact_id`, `gate_upload_digest`) existed only for the deleted staging job. They are harmless, but they suggest a consumer that no longer exists. Fix: remove them, or keep them deliberately with a comment.

6. **Low (orphaned code, follow-up): the retired writer's tooling is now unreachable from any workflow.** The `main()` CLI in tools/staging/state.cjs:512-523 (prepare/register/candidate/begin/verify-stable/verify-rollback-deployment/finish/rollback) and tools/staging/hosted.cjs are no longer invoked by any workflow; only tests import them. `package.cjs verify` was also used only by site-staging.yml. CODE-STYLE line 31 says "update all consumers". Fix: record this as a follow-up in the PR/issue (it is out of PR A's D-3/D-6 scope), or trim the dead CLI modes in PR B.

7. **Low (docs): guides/SITE-STAGING.md:539 still lists "Legacy `SITE_STAGING_ENABLED` | absent or `false`".** No workflow reads that variable any more. Fix: say it is unused since issue 221 and may be deleted. In the same vein, D-5 asks for before/after line counts (base 3,186; HEAD 3,179), but only the row count (137) is recorded (issue-221.json:31). Record 3,179.

8. **Info (pre-existing failure, widened): tests/test_issue189_acceptance.py:274 `test_complete_protected_closure_and_final_capacity`.** This test compares paths deleted since issue 189's base with a frozen selection. It already fails without this PR, because the diff does not touch review/issue-2/r26..r29 PDFs and they are reported as deleted anyway. The PR adds the six workflow paths to the same mismatch. The test runs only in the `issue-policy` profile for issue 189. No action is needed for issue 221, but whoever reconciles issue 189's frozen closure should know about these deletions. The remaining test_issue58 failures are R2 checkpoint and parity failures, consistent with the known container failures. I could not run a clean like-for-like base comparison, because the base copy had no .git.

## Examined risks with no finding

- **AC record.** It maps RETIRE and BROWSER-ARCHIVES to real test IDs, which exist and pass. Gates REVIEW and RULESET are kept. The AC text says merge-drift is not yet implemented.
- **test_browser_archives.** The mutation cases moved from navigation-probe to site-production.yml. Each `before` string is asserted present (line 150), and each mutation still raises. The new install-step mutation inserts a real `playwright/cli.js install` step instead of replacing the probe's run step, so the guard is equivalent.
- **auto-stage.test.cjs:467 and :524-525.** The new assertions fail if the file or job comes back (mutations 1 and 2).
- **staging.test.cjs lock ordering.** `held` resets after each deploy, so a second deploy needs its own confirmation. The count is pinned at 2. The step split `\n {6}- ` matches site-color-review's indentation.
- **Registries.** repository-paths, ri-ci-map, test-profiles, format-parity-controls and agent-context drop the removed paths and stay consistent. The RI verify and freshness suites pass.
- **Guides.** REPOSITORY-WORKFLOW's "Preview and staging" row and BROWSER-ARCHIVES' prose and counts match the tree.

## Limits

- No hosted CI run was observed. Claims about GitHub behaviour (dispatch inputs, required contexts) are static.
- I did not re-verify the SITE-STAGING required-contexts statement against the live ruleset.
- I did not review the Requirements-role question of whether retiring these workflows and recording only row counts fully satisfies D-5/D-6. I noted only the factual gaps.
- Base comparison for the python issue58/issue189 failures is by reasoning, not by a clean base run.
