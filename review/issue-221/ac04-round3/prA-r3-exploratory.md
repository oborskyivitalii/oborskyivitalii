# PR 239 round 3: Exploratory / Interaction QA

- Candidate: `work/issue-221-iteration3` head `c794fb5296a56900af99669a985657f54b218119`. PR base `b9554b0a`. Round 2 corrections are `9d2d4dee..c794fb52`.
- Role: Exploratory / Interaction QA. Read-only: no commits, pushes, comments, dispatches or settings changes.
- Date: 2026-12-01, observed 09:05 to 09:09 UTC.

## Charter

Look at the PR the way the owner would on an iPad in the GitHub UI:
1. Does live CI on the head run, and does Development environment now pass?
2. Did round 2 fix the round 2 Exploratory findings (E1 broken check, E3 incomplete restore recipe, E4 GTK wording)?
3. Does the restore recipe in `review/issue-221/retired-workflows.md` match what the PR removed?
4. Is issue comment 7306174166 correct and clear?

## Actions

- Read the "Independent quality agents" section of CONTRIBUTING.md, AGENTS.md, the round dispositions, and `git diff 9d2d4dee..HEAD`.
- Polled check runs, Actions runs and the combined commit status for c794fb52 at 09:05 and again at 09:09 (after a 90 s wait). Read the PR's `mergeable` and `mergeable_state`.
- Downloaded the log of the failed Development environment job 142507926332 (run 46608675115, head 9d2d4dee).
- Ran a trial merge of c794fb52 with `origin/main` (39172c8f) in a scratch clone (/tmp/mt).
- In the scratch clone at c794fb52 (toolchains symlinked, host Node 22.23.5 instead of the container's Node 24.19.0), ran the same `check` steps the workflow runs: `format.cjs --check`, RI `verify`, `check_repository_layout.py verify`, `node tools/quality/local.cjs`. Also ran `workflow-artifacts.cjs` `check()` directly in the worktree.
- Compared the recipe against `git diff b9554b0a..HEAD` (stat, JSON files, tests, guides).
- Fetched the issue comment and recounted test-profile rows, lines and blobs at 938184e4, b9554b0a, HEAD and origin/main.

## Observations

### Live CI on c794fb52: nothing ran, because the PR has a merge conflict

- Check runs: `total_count 0`. Actions runs for that head SHA: 0. Combined status: `pending`, 0 contexts. This was still true at 09:09, about 5 minutes after the push (PR `updated_at` 09:04:13). The intermediate commits fc3cc923 and 2b6fce54 also have 0 runs.
- The PR shows `mergeable: false` and `mergeable_state: dirty`. `main` moved to 39172c8f (PR 234 merged at 08:54:49) after the PR's base b9554b0a.
- GitHub does not start `pull_request` workflows while the PR cannot be merged. Development environment, Site preview, Delivery routing observation and the Draft-skipped workflows all use that trigger, so none of them started.
- The trial merge conflicts in two generated files: `.github/repository-intelligence/agent-context.json` and `.github/ri-ci-map.json`. Main changed `repository-paths.json` and other inputs, so the reviewed-source digests clash. To fix it, rebase onto main and regenerate RI and the RI/CI map. `workflow-guide-evidence.json` is bound to the merge base, so it needs rebinding again too.
- What the owner sees on the iPad: the Draft PR has no checks at all on its latest commit, and a "This branch has conflicts that must be resolved" banner. The round 2 disposition "the Development environment run is now checked before review" could not be met: there is no run to check.
- The only workflow activity triggered by this round: posting the issue comment started "Site staging PR #221" (issue_comment, run 46612878159). It was skipped, which is harmless.

### Cause of the previous Development environment failure (9d2d4dee), and the fix

- Job 142507926332 failed in `node tools/quality/local.cjs` with: `The input did not match the regular expression /gate_artifact_id: \$\{\{ steps\.gate\.outputs\.artifact-id \}\}/`. That check is `tools/quality/workflow-artifacts.cjs:55`. Round 1 had removed the `checks` job outputs from `site-checks.yml`.
- Round 2 (fc3cc923) puts back the five outputs (`artifact_id`, `artifact_upload_digest`, `public_digest`, `gate_artifact_id`, `gate_upload_digest`).
- Locally at c794fb52: `workflow-artifacts check()` passes. format check exit 0. RI "context is fresh". Layout check `pass: true`. `local.cjs` exit 0 (`"profile":"local","pass":true`, focused tests 18/18).
- So the cause is fixed in source, as far as a non-container run can show. The first local run of `local.cjs` stopped because the publisher dependencies were missing; that was a gap in my environment, and it passed once I linked them. No hosted run confirms the fix yet.

### Other round 2 changes (light check)

- E4: BROWSER-ARCHIVES now says "Cold and performance jobs". Correct, because the GTK jobs are gone.
- Staging guard: `.github/workflows/**` and `tools/quality/source-tests.cjs` were added to the `tests/staging.test.cjs` row. The test checks that a change to a `.yml` or a new `.yaml` workflow selects the guard. The alias regex is now case-insensitive in both suites. The lock reset at a job header has a negative case. `.yaml` copies of the retired names are checked in both suites. All are consistent with the dispositions.

### Restore recipe against the actual removal

Checked against `git diff b9554b0a..HEAD`:

| Removed in the PR | Covered by the recipe? |
| --- | --- |
| 6 workflow files | Yes: restore from the last-version commit (967c06ba / 3c532d2f, links present) |
| Retired lists in `test_issue221_acceptance.py` and `staging.test.cjs` | Yes (step 1) |
| `CONSUMERS` entries in `test_browser_archives.py` and the BROWSER-ARCHIVES table and counts (27/12 → 17/6) | Yes (step 2) |
| `repository-paths.json` entries (6), `ri-ci-map.json`, `agent-context.json` | Yes (step 3, refresh). agent-context comes from the RI build and is not named, which is acceptable |
| test-profiles: `site-staging.yml` in the `tests/auto-stage.test.cjs` row; 7 names in the `tests/test_browser_archives.py` row | Yes (step 3), and the rows are named exactly |
| format-parity entries for browser-gate and cause-fix | Yes (step 4) |
| `site-cause-fix-probe` native-profile special assertion and the negative wiring cases (which used `site-navigation-probe`) in `test_browser_archives.py` | Not listed. Covered only by "the diff ... is the reverse recipe" |
| `site-checks.yml` `staging:` caller job, and the `workflow_dispatch` input description | Not listed. Step 5 says site-staging must not come back as a second writer, so leaving it out is defensible. But `auto-stage.test.cjs` now asserts that `site-staging.yml` does not exist and that site-checks does not name it. The recipe does not list that file's assertions in step 1 |

The recipe is correct and much more complete than in round 2. Two small gaps remain (finding F3).

### Issue comment 7306174166

- Counts verified: test-profiles.json has 137 rows and 3,186 lines (blob d09739d3) at 938184e4, and 137 rows and 3,181 lines (blob 76c62fd7) at c794fb52. The diff confirms no row was dropped and that only inputs naming deleted files were removed, plus the two additions to the staging row. Correct.
- Follow-up claim: no workflow at head references `tools/staging/state.cjs` or `tools/staging/hosted.cjs`. Consistent with the claim.
- Clarity: 938184e4 (merge of PR 233) is not the PR base b9554b0a. The blob is the same at both (and at current main 39172c8f), so the numbers hold. But the owner may wonder why that commit and not the PR base. The comment also pins "PR head c794fb52". The PR has to be rebased to clear the conflict, so that SHA will go stale and the comment will need a refreshed head. The dispositions say the counts are "posted on issue 221 at the final head", and c794fb52 cannot be the final head.
- Reading it as the owner: it is short, in plain language, and the follow-up is clearly separated. Good.

## Verdict

Changes required, for delivery rather than source content. Round 2 fixes the cause of the Development environment failure in source, and the local check passes. But the head has a merge conflict with main, so no CI exists on c794fb52 and the required "Development environment must pass" check cannot be observed. Basic, Navigation and Acceptance remain deferred while the PR is Draft.

## Findings

- F1 (high, delivery): PR 239 conflicts with main (39172c8f) in `.github/repository-intelligence/agent-context.json` and `.github/ri-ci-map.json`, so no `pull_request` workflow ran on c794fb52 (0 check runs, 0 Actions runs). Treatment: rebase onto main, regenerate RI and the RI/CI map, rebind `workflow-guide-evidence.json`, push, then confirm that Development environment passes on the new head before review.
- F2 (medium, process): round 2 disposition E2 ("the Development environment run is now checked before review") was not met. Review was requested on a head with no run. Treatment: record that this was not observed, and gate the next round on a real run.
- F3 (low): the restore recipe does not list the `auto-stage.test.cjs` absence assertions (for site-staging), the `site-checks.yml` caller job (for site-staging), or the cause-fix native-profile assertion and negative wiring cases in `test_browser_archives.py`. The final "reverse diff" sentence covers them. Treatment: optionally add one line naming them.
- F4 (low): the issue comment uses 938184e4 as the "before" commit instead of the PR base b9554b0a (same blob), and pins a head that the required rebase will make stale. Treatment: after the rebase, update the counts to the final head and say that the before blob equals the PR base.

## Limits

- No hosted CI existed to inspect. The local check ran outside the dev container, on Node 22.23.5 with symlinked toolchains, so it is not the container's Node 24 environment.
- The GitHub UI was not viewed directly. Mergeability and checks come from the REST API.
- Basic, Navigation and Acceptance are deferred by Draft state and were not assessed.
- No review of the full PR beyond the round 2 diff, the recipe and the comment.
