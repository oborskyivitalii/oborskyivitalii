Iteration 1 findings and their claimed dispositions in commits 051f9344..ea724283 (verify each, do not trust):
- W01/F01/E01 oracle list not closed: protectedOutputInputs.oracle now tools/quality/** minus repositoryQualityTools allowlist, plus hosted-row tests/ inputs; route rows 1 and 3 override the technical route in delivery-observation selection().
- E02 staging edition inputs: site/effects/**, tools/site/effects.cjs protected (controller group).
- C02 Python suite skipped for equal-output PRs: site-checks.yml runs run_repository_tests.py and scanners on pull_request or technical_repository.
- C01/W02/F02 owner-merge trust: tools/staging/admission.cjs verifyOwnerMerge (merged_by owner, no auto_merge_enabled timeline event) called in verifyMerge; AGENTS.md and CONTRIBUTING.md rules.
- C03/E05/F08 digests in inapplicable reasons: outputReason gives both digests and row.
- C04 issuer on cancelled: !cancelled().
- C05 stale workflow head: targets() requires pr.head.sha == workflow_run.head_sha for pull_request events.
- C06 newer controller attempts skipped: latestStage blocks attempts whose controller is outside merge-base..main.
- C07/W06/E04 timeout: inner build timeout 3 min, outer `timeout 780`, exit 124 and other failures written to GITHUB_STEP_SUMMARY; route stays full.
- E03 unreadable failure: output-digest failure() extracts first *Error line.
- W05 equal reports with failed sides: validate requires both sides built.
- W03 no admission after staging: change-admission triggers on Site PR preview and staging completion; targets() parses "Site staging PR #N" from main-owned issue_comment/workflow_dispatch runs.
- W04 comparison into collect: new assertions in tests/delivery-admission.test.cjs real-Git test.
- W07 deletion/rename/row-1 precedence/submodule: new tests in tests/delivery-observation.test.cjs.
- F04/F13 overclaims: AC04 checks now [], AC03/AC06 scopes rewritten.
- Guides: REPOSITORY-WORKFLOW.md, SITE-STAGING.md, SITE-CHECK-PROFILES.md no longer describe reviewed_sha / manual dispatch.
Open by design (later iterations, not in this PR's current scope): AC02 automatic staging, AC04 strict-off restage and probe cleanup, AC05 production, F03 (strict must stay on until restage lands), F05/C08 real-build reproducibility test.
