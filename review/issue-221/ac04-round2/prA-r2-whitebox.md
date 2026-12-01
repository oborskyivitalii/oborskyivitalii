# PR 239 (issue 221 AC04 part 1): White-box QA, round 2

- Candidate: `work/issue-221-iteration3` at `9d2d4dee`. Scope: `git diff b9554b0a..HEAD` (23 files).
- Round 1 input: `review/issue-221/2026-12-01-ac04-review-rounds.md` (F1/F2, Code 3/4, Requirements 1–3).
- Method: a scratch worktree `/tmp/wbqa2` at HEAD, with the two toolchain `node_modules` symlinked. Each mutation was applied to a clean tree, followed by `node --test tests/staging.test.cjs`, `node --test tests/auto-stage.test.cjs`, `python3 -m unittest test_issue221_acceptance.Issue221AcceptanceTests.test_retired_workflows` and `python3 -m unittest test_browser_archives` (from `tests/`, with the GIT_CONFIG_*/GIT_ASKPASS variables unset). The tree was reset after each one. The worktree was removed afterwards. Nothing was committed, pushed or posted.
- Baseline at HEAD: staging 19/19 pass, auto-stage 20/20 pass, test_retired_workflows OK, test_browser_archives OK.

## Risk → mutation → observed result

"S" = staging.test.cjs, "A" = auto-stage.test.cjs, "P" = test_retired_workflows, "B" = test_browser_archives. Killed = at least one of them fails.

| # | Risk | Mutation | S | A | P | B | Result |
|---|---|---|---|---|---|---|---|
| 1 | Second alias writer, space spelling (round 1 F1) | `--branch staging` step added to site-checks.yml | fail | pass | fail | pass | killed |
| 2 | Double-quoted spelling | `--branch="staging"` in site-checks.yml | fail | pass | fail | pass | killed |
| 3 | Single-quoted spelling | `--branch='staging'` in site-checks.yml | fail | pass | fail | pass | killed |
| 4 | Literal spelling (regression) | `--branch=staging` in site-checks.yml | fail | pass | fail | pass | killed |
| 5 | `.yaml` blind spot (round 1 F2) | new `zz-new.yaml` with `--branch staging` | fail | pass | fail | pass | killed |
| 6 | `.yaml`, double quotes | new `zz-new.yaml` with `--branch="staging"` | fail | pass | fail | pass | killed |
| 7 | `.yaml`, single quotes | new `zz-new.yaml` with `--branch='staging'` | fail | pass | fail | pass | killed |
| 8 | Third alias deploy in the one allowed file | unlocked `--branch=staging` step added to site-color-review.yml | fail | pass | pass | pass | killed (S only) |
| 9 | Third deploy with its own lock | lock step plus `--branch=staging` step added to site-color-review.yml | fail | pass | pass | pass | killed (S only; the count must be exactly 2) |
| 10 | Lock confirmation removed | promotion lock step deleted | fail | fail | pass | pass | killed |
| 11 | Lock confirmation lost by name | rollback lock step renamed | fail | pass | pass | pass | killed (S only) |
| 12 | Lock after deploy | promotion lock moved after its deploy | fail | fail | pass | pass | killed |
| 13 | Lock is only a name (round 1 F3) | promotion lock body replaced by `run: echo ok` | pass | fail | pass | pass | killed (A) |
| 14 | Same for rollback | rollback lock body replaced by `run: echo ok` | pass | fail | pass | pass | killed (A) |
| 15 | Lock state carried across jobs | new job header inserted between the lock and the deploy | pass | fail | pass | pass | killed (A; S's step splitter would count it as locked) |
| 16 | Retired writer restored | site-staging.yml restored from 967c06ba | fail | fail | fail | fail | killed |
| 17 | Retired probe restored | site-gtk-native-probe.yml restored from 967c06ba | fail | pass | fail | fail | killed |
| 18 | Retired probe restored | site-navigation-probe.yml restored from 3c532d2f | fail | pass | fail | fail | killed |
| 19 | Record lacks the last-run link (Requirements 1–3) | gtk-native run link replaced by `—` | pass | pass | fail | pass | killed |
| 20 | Record row missing | gtk-target row deleted | pass | pass | fail | pass | killed |
| 21 | Test-profile row dropped (D-5) | cause-fix-probe row removed | pass | pass | fail | pass | killed (the registry validator also rejects it) |
| 22 | Test-profile row duplicated | first row appended again | pass | pass | fail | pass | killed |
| 23 | Row without a profile | `profiles: []` | pass | pass | fail | pass | killed |
| 24 | Row still lists a retired workflow as an input | site-staging.yml added to the inputs of a row | pass | pass | fail | pass | killed |
| 25 | Test file without a row | new `tests/zz-new.test.cjs` | pass | pass | fail | pass | killed (the registry validator also rejects it) |
| 26 | Same for Python | new `tests/test_zz_new.py` | pass | pass | fail | pass | killed |
| 27 | Count frozen (must pass) | new test file plus its own row | pass | pass | pass | pass | correctly accepted |
| 28 | False positive (must pass) | `--branch=staging-preview` | pass | pass | pass | pass | correctly accepted |
| 29 | False positive (must pass) | `--branch staging-preview` | pass | pass | pass | pass | correctly accepted |
| 30 | Folded multi-line command | `>-` scalar, `--branch` and `staging` on separate lines | fail | pass | fail | pass | killed |
| 31 | Beyond the brief: expression indirection | `--branch=${{ 'staging' }}` | pass | pass | pass | pass | survived (see F2) |
| 32 | Beyond the brief: env indirection | `--branch=$B` with `env: B: staging` | pass | pass | pass | pass | survived (see F2) |
| 33 | Beyond the brief: case | `--branch=Staging` / `--branch=STAGING` | pass | pass | pass | pass | survived (see F2) |
| 34 | Beyond the brief: alias only in a comment | `--branch=pr-1 # never --branch=staging` | fail | pass | fail | pass | flagged (conservative false positive, acceptable) |

## CI routing probe (beyond the brief)

The pr-targeted selection was called directly as `require('tools/quality/source-tests.cjs').select(root,'pr',{changedPaths})` at HEAD:

| Changed path in a future PR | staging.test.cjs selected | auto-stage.test.cjs selected |
|---|---|---|
| `.github/workflows/site-production.yml` | no | no |
| `.github/workflows/site-release-candidate.yml` | no | no |
| `.github/workflows/site-cause-probe.yml` | no | no |
| `.github/workflows/zz-new.yaml` (new file) | no | no |
| `.github/workflows/site-color-review.yml` | no | yes |
| `review/issue-221/retired-workflows.md` | no | no |
| `tools/quality/test-profiles.json` | yes | yes |

`test_issue221_acceptance.py` is a task snapshot (`issue-policy`). It runs only through Issue acceptance evidence for PRs that reference issue 221, and `tools/run_repository_tests.py` skips it.

## Verdict

**Pass with one medium finding.** Every round 1 gap the brief named is closed:

- the space and quote spellings in `.yml` and `.yaml` files are caught;
- a third deploy in site-color-review.yml is caught;
- a removed or misplaced lock confirmation is caught;
- a restored retired workflow is caught;
- a missing last-run link or record row is caught;
- a dropped, duplicated or empty test-profile row is caught;
- a new test file without a row is caught.

The two must-pass controls pass: a new test file that has a row, and `staging-preview`. The four suites pass at HEAD, so nothing regressed.

The one gap is routing, not detection. The enduring guard runs in PR CI only when some other change selects it.

## Findings

1. **F1, medium: the one-writer guard is not routed to the files that can break it.**
   - The single-writer and lock-count oracle lives only in `tests/staging.test.cjs`. That is the only enduring test that kills mutations 8, 9 and 11; auto-stage misses them.
   - Its registry inputs are `tools/staging/**` and a few tools files, with no workflow path. In a future non-221 PR that changes only a workflow, pr-targeted does not select it. That includes adding `--branch staging` to site-production.yml, adding a new `.yaml`, or adding a third deploy or renaming a lock in site-color-review.yml.
   - The Python twin does not run on such PRs either.
   - The violation would be caught only later, by the staging/production profiles (all permanent JavaScript), or by chance when a shared input such as site-checks.yml or test-profiles.json changes.
   - Fix: add `.github/workflows/**` to the `tests/staging.test.cjs` row inputs in `tools/quality/test-profiles.json`. Alternatively, move both guard functions and the single-writer test into `tests/auto-stage.test.cjs` and give that row `.github/workflows/**`. Then add a selection assertion: a change to `.github/workflows/<new>.yaml` selects the guard.

2. **F2, low: the alias regex is literal, so indirection and case variants get through (mutations 31–33).**
   - `${{ 'staging' }}`, an env or shell variable that holds `staging`, and `--branch=Staging` all go unflagged.
   - Cloudflare documents that Pages branch aliases are lowercased and that non-alphanumeric characters become hyphens. If so, `--branch=Staging` writes the same `staging.` alias. This was not verified live here.
   - Fix (cheap part): add the `i` flag to both regexes and add a `Staging` case to the negative-case test.
   - For indirection, either accept and record it as a known limit in SITE-STAGING / the test comment, or add a secondary check. One such check: any `pages deploy` whose `--branch` value is not a literal must be in the reviewed allow-list. Today that is the site-color-review `needs.target.outputs.branch` preview deploy, which can only be `pr-N` or `candidate-staging-<sha>` (`tools/staging/review-flow.cjs:122`).

3. **F3, info: the two guards are partly redundant.**
   - The new Python D-5 check (rows equal to the files) duplicates the existing `validateRegistry` inventory check, which also rejects mutations 21, 25 and 26 and runs on every source-test run. That is harmless, and the Python version adds the empty-profile and retired-input checks.
   - The step splitter in staging.test.cjs does not reset `held` at job boundaries (mutation 15). auto-stage.test.cjs covers that through its job-block assertions.
   - Comment-only mentions are flagged (mutation 34), which is conservative and fine.
   - No action needed beyond keeping auto-stage's lock-content assertions. Optionally reset `held` on a `\n {2}\S` job header.

## Limits

- No hosted runs. The routing conclusion comes from calling `select('pr', …)` locally, not from observed Actions selection.
- Cloudflare alias normalization (F2) comes from documented behavior and was not tested against a live project.
- Only the four named suites were run. The full permanent JavaScript suite, RI and CI map checks, and the BROWSER-ARCHIVES guide counts were not re-run or mutated. The retired-workflows restore recipe was not executed end to end.
- Not mutation-tested: the guide and JSON edits (`issue-221.json`, `agent-context.json`, `repository-paths.json`, `ri-ci-map.json`, `format-parity-controls.json`, `workflow-guide-evidence.json`).
