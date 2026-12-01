# PR 239 / issue 221 AC04 part 1: White-box QA, round 3

- Role: White-box QA, a different agent from the author. Prompt: `agents/reviewers/white-box-qa.md`. Contract: CONTRIBUTING.md "Independent quality agents".
- Candidate: branch `work/issue-221-iteration3`, head `c794fb5296a56900af99669a985657f54b218119`.
- Scope: the round 2 corrections, `git diff 9d2d4dee..HEAD`. Behaviour changes are in `.github/workflows/site-checks.yml`, `tests/staging.test.cjs`, `tests/test_issue221_acceptance.py` and `tools/quality/test-profiles.json`. The rest is records and RI files. Dispositions were checked against `review/issue-221/2026-12-01-ac04-review-rounds.md`, round 2.
- Isolation: no author conversation and no peer round 3 verdicts. All mutations ran in a scratch worktree, `/tmp/wbqa3`, at HEAD. It is removed now, and the main checkout is unchanged. No node_modules was needed. GIT_CONFIG_COUNT, GIT_CONFIG_KEY_0..2, GIT_CONFIG_VALUE_0..2 and GIT_ASKPASS were unset before every check.

## Baseline (HEAD, unchanged)

| Check | Result |
| --- | --- |
| `node -e "require('./tools/quality/workflow-artifacts.cjs').check(process.cwd())"` | exit 0 |
| `node --test tests/staging.test.cjs` | 19/19 pass |
| `node --test tests/auto-stage.test.cjs` | 20/20 pass |
| `python3 -m unittest test_issue221_acceptance.Issue221AcceptanceTests.test_retired_workflows` (run from tests/) | OK |

## Mutation table

Every mutation started from a clean HEAD tree and was reset with `git checkout -- . && git clean -fd` afterwards. "staging" means the `node --test tests/staging.test.cjs` result. "py" means `test_retired_workflows`.

| # | Mutation | Expected | Observed | Result |
| --- | --- | --- | --- | --- |
| M1 | Delete the `gate_artifact_id:` line from site-checks.yml `checks.outputs` | `workflow-artifacts check` fails | exit 1 (AssertionError on the `gate_artifact_id` regex) | killed |
| M1b | Delete only `gate_upload_digest:` | (not required) | check exit 0 | survives (see F1) |
| M1c | Delete the whole restored `outputs:` block | check fails | exit 1 | killed |
| M2 | Append `npx wrangler pages deploy out --branch=STAGING` to site-production.yml | both guards fail | staging: "one writer" test fails. py: `['site-color-review.yml','site-production.yml'] != ['site-color-review.yml']` | killed (both) |
| M2b | New `.github/workflows/new.yaml` with `--branch "Staging"` | both guards fail | staging fails. py lists `new.yaml` | killed (both) |
| M2c | Legitimate: `--branch=staging-preview` in site-production.yml | both pass | staging 19/19. py OK | passes as it should |
| M2d | Legitimate: `--branch=STAGING-preview` | both pass | staging pass. py OK | passes as it should |
| M2e | Unchanged HEAD | all pass | staging 19/19, py OK, check exit 0 | passes as it should |
| M3 | site-color-review.yml: a new job `lockjob` whose last step is "Confirm this attempt holds the staging alias lock before promotion", then a job `deployjob` (needs lockjob) whose step runs `pages deploy p --branch=staging` | counted as unlocked, so the test fails | staging fails with `unlocked: 1` vs expected `0` | killed |
| M3-ctl | M3, with the job-header reset line also removed from `stagingDeploys` | the unit negative case fails | tests 18 (unit negative "earlier job does not cover a later job") and 19 fail. Test 19 fails only because the exact `{locked: 2}` count no longer matches (`locked: 3`). | the reset is guarded by unit test 18 |
| M3b | Like M3, but the second job header carries a comment (`  deployjob: # promote`) | ideally counted as unlocked | staging fails, but only through the exact count (`locked: 3`). The reset regex `\n {2}[\w-]+:\n` does not see a header with a comment. | killed by the count, not by the reset (see F2) |
| M3c | Lock and staging deploy in the same new job (a correct pairing) | fails: the exact count allows only promote and rollback | fails, `locked: 3` vs `2` | strict, as designed |
| M4 | Restore `.github/workflows/site-staging.yaml` with the content from b9554b0a | both suites fail | staging: "site-staging.yml is retired". py: `True is not false : site-staging.yml` | killed (both) |
| M4b | Empty `site-gtk-target-probe.yaml` | both suites fail | staging and py both fail on the retired name | killed (both) |
| M4c | M4b, with the node `.yaml` loop reverted to `['.yml']` | node misses it (control) | staging pass | shows the new loop is what catches it |
| M4d | M4b, with the Python `.yaml` assertion deleted | py misses it (control) | py OK | shows the new assertion is what catches it |
| M5 | Remove `.github/workflows/**` from the `tests/staging.test.cjs` row in test-profiles.json | the selector assertion fails | staging fails, message `'.github/workflows/site-production.yml'` | killed |
| M5b | Narrow that input to `.github/workflows/*.yml` | the `.yaml` case fails | staging fails, message `'.github/workflows/new.yaml'` | killed |
| M5c | Remove the new `tools/quality/source-tests.cjs` input from that row | (not required) | staging pass. A change to source-tests.cjs still selects staging.test.cjs through another rule (78 modules selected). | survives, no impact |

Required mutations: 5 of 5 killed, and every "both guards" case failed in both suites. Legitimate cases (unchanged HEAD, `--branch=staging-preview`, `--branch=STAGING-preview`) pass.

## Other checks

- The restored site-checks `outputs:` block is byte-identical to base `b9554b0a`: `git diff b9554b0a..HEAD -- site-checks.yml` shows only the dispatch description and the removed `staging:` job.
- Round 2 F2 deferral comment: `tools/staging/review-flow.cjs:122` sets the branch to `'pr-' + number` or `'candidate-staging-' + sha`, and `tests/review-flow.test.cjs:98,134` pin the candidate form. The comment's claim holds. The dynamic `--branch=${{ needs.target.outputs.branch }}` at site-color-review.yml:729 is correctly out of the regex's scope.
- Selector: for both `.github/workflows/site-production.yml` and `new.yaml`, `select(root,'pr',{changedPaths})` includes `tests/staging.test.cjs` (and `staging-trust.test.cjs`) through the platform lane. `test_issue221_acceptance.py` is an `issue-policy` task snapshot and is not selected for workflow-only PRs. That is expected: the durable guard is the node test.

## Verdict

**Pass.** All round 2 corrections are covered by tests that detect the intended faults (gate output, case-insensitive alias, cross-job lock reset, `.yaml` retired names, workflow-path selection). Each new assertion was shown to be what catches its fault (M3-ctl, M4c, M4d, M5, M5b). Legitimate inputs are not rejected. No blocking findings.

## Findings

- **F1 (low, informational).** Only `gate_artifact_id` among the five restored `checks.outputs` is asserted. `artifact_id`, `artifact_upload_digest`, `public_digest` and `gate_upload_digest` have no consumer since the `staging:` job was removed, and no check covers them (M1b survives). Impact: none today. The round 1/2 problem was the local `check` breaking, and that is guarded by M1/M1c. Treatment: none required. Optionally, a later cleanup could remove the dead outputs together with the `workflow-artifacts.cjs` regex, as one change.
- **F2 (low).** The job-header reset in `stagingDeploys` matches only `\n  <name>:\n`. A header with a trailing comment, `{}` or CRLF line endings does not reset `held` (M3b). The real-file test still catches such a deploy, because it asserts the exact `{locked: 2, unlocked: 0}`: any extra deploy changes the count. The function's unit semantics are narrower than its comment says. Treatment: optional, for example `/\n {2}[\w-]+:\s*(?:#.*)?\r?\n/`. No AC impact.
- **F3 (low, informational).** The new `tools/quality/source-tests.cjs` input on the staging row has no effect on selection (M5c): source-tests.cjs changes already select this module. It is harmless and documents the dependency.

## Limits

- Hosted CI was not observed. The selector was exercised only through `select(...,'pr',{changedPaths})`, not through `--ci-profile` against a real diff.
- The lock-step detection is still by step name (round 1 F3/F4 accepted). Lock content is covered by auto-stage.test.cjs, which passed 20/20 at HEAD and was not mutated in this round.
- Steps indented differently from 6 spaces are not split into separate chunks by `stagingDeploys`. This only matters for site-color-review.yml, which uses 6 spaces throughout. It is a pre-existing structure and was not mutated.
- Coverage was not measured. The evidence is the mutation results above, plus reading the source.
