# PR 239 (issue 221 AC04 part 1): Code Reviewer, round 3

- Candidate: `work/issue-221-iteration3` head `c794fb5296a56900af99669a985657f54b218119`
- Full scope: `b9554b0a..c794fb52` (23 files, +390/-1322). Focus: round 2 corrections `9d2d4dee..c794fb52` (fc3cc923, 2b6fce54, c794fb52).
- Prompt: `agents/reviewers/code-review.md`. I also read CONTRIBUTING.md "Independent quality agents", AGENTS.md, guides/CODE-STYLE.md and the dispositions in `review/issue-221/2026-12-01-ac04-review-rounds.md`.
- Isolation: fresh nonauthor run. I read no peer round 3 verdicts. I read the round 1 and 2 dispositions only as the list of claims to check.

## Verdict

**Accept.** No blockers. Two low findings and one nit, none of them blocking. All round 2 code dispositions I checked hold against the actual source.

## Checks run

| Check | Result |
| --- | --- |
| `node --test tests/staging.test.cjs` | 19/19 pass |
| `node --test tests/quality.test.cjs` | 22/22 pass |
| `node --test tests/test-profile-selection.test.cjs` | 46/48. The 2 failures are the two "source timing diagnoses only selected file wrappers..." tests, which fail at base in this container. No other failure. |
| `pytest tests/test_issue221_acceptance.py` | 6/6 pass |
| `node tools/dev/cli.cjs check` | exit 0 (RI fresh, layout pass, local profile pass, workflow `{"uploads":106,"unique":true,"idConsumption":true}`) |
| `python3 tools/check_ri_ci.py guide-review --base-sha b9554b0a… --head-sha c794fb52…` | exit 0, `decision: reviewed-updated`, receipt `review/issue-221/workflow-guide-evidence.json`, scope_sha256 `adf71ab9…5b08` |
| Mutation: drop `.github/workflows/**` and `tools/quality/source-tests.cjs` from the `tests/staging.test.cjs` row (scratch worktree) | `select(…, 'pr', {changedPaths:[…]})` no longer includes `tests/staging.test.cjs` for `site-production.yml` or `new.yaml`, so the new selector assertion would fail. The assertion is not vacuous. |
| Scratch probe of `stagingDeploys` against edge YAML shapes | see L1 |

Environment note: running pytest from the repo root creates `.pytest_cache/`. Git ignores it, but the RI path catalog does not, so a later `check` fails with "RI unavailable: Path catalog coverage mismatch". I removed the cache that my own run created and reran `check`, which passed. This predates the PR and does not come from it. It is worth knowing when reproducing.

## Round 2 corrections reviewed

1. **site-checks.yml outputs restored** (Exploratory r2-1). The `checks` job again declares `artifact_id`, `artifact_upload_digest`, `public_digest`, `gate_artifact_id` and `gate_upload_digest`, mapped to step ids `public`, `identity` and `gate`, which exist (lines 221/224/239). Across the whole PR, site-checks.yml differs from base only by the removed `staging:` job and the dispatch input description. The outputs are byte-identical to base. `tools/quality/workflow-artifacts.cjs` is unchanged and its `gate_artifact_id: ${{ steps.gate.outputs.artifact-id }}` assertion passes (`check` exit 0). With the `staging` job gone, nothing in site-checks.yml reads these outputs. Only the workflow-artifacts guard does. This is the correct conservative reversal of round 1 Code 5. Retiring the outputs together with that guard belongs to a later change.

2. **STAGING_ALIAS `/i`** (node and Python). This is correct: Cloudflare Pages lowercases branch aliases, so `--branch=Staging` writes the same alias. The node test adds a `--branch=Staging` positive. The `(?![\w-])` lookahead still rejects `staging-preview`. The comment states the limit (dynamic `--branch` values are not matched) and names where the preview branch is constrained (`tools/staging/review-flow.cjs`). Acceptable.

3. **`stagingDeploys` per-job reset.** I traced the logic against real YAML. Splitting on `\n {6}- ` puts each job header in the *last step chunk of the previous job*, after that step's body. The loop order is: set `held` if the chunk is a lock step, count a deploy, then clear `held` if the chunk contains `\n  name:\n`. That handles each case correctly:
   - A lock that is the last step of job A, followed by job B: `held` is set, then cleared in the same chunk, so a deploy in job B counts as unlocked. The new negative case pins this, and my probe confirms it.
   - A deploy that is the last step of job A: it is counted before the reset, using A's own state. Correct.
   - The preamble chunk (`on:` keys, `jobs:\n  first:`) matches the header regex harmlessly, since `held` is already false.
   - Step bodies and `run: |` blocks sit at 8 or more spaces, so they cannot match the exactly-2-space header pattern. Job-level list items at 6 spaces (for example `needs:\n      - a`) create extra chunks but no wrong state.
   - Real `site-color-review.yml` gives `{locked: 2, unlocked: 0}`: promote at line 1033 after the lock at 1017, rollback at 1059 after 1042. The rollback lock step starts `- id:` with `name:` on the next line, and the `(?:^|\n)\s*name:` pattern handles that.
   See L1 for header shapes that the regex does not recognise.

4. **Selector assertion and test-profiles row.** The row adds `.github/workflows/**` and `tools/quality/source-tests.cjs`, the module the test now `require`s. Five other rows already use `.github/workflows/**` (lines 516, 861, 911, 959, 1168), so registry validation accepts the pattern: `quality.test.cjs` and `test-profile-selection.test.cjs` pass. Breadth is bounded. On a workflow-only PR it adds exactly one module, `tests/staging.test.cjs`: `site-production.yml` goes from 9 to 10 modules, `new.yaml` from 5 to 6. `site-checks.yml` already selects 78. That cost is proportionate to a single-writer guard. The test checks both `.yml` and `.yaml` changes, and the mutation above shows the assertion depends on the row.

5. **`test_retired_workflows`** now also asserts that no `.yaml` copy of any retired name exists, and uses `re.I` for the alias. The node test checks both extensions too. Correct.

6. **Prose.** In retired-workflows.md, the D-5/D-6 wording and the `diagnostic`/`pr`/`pr-targeted` description match the registry. Restore step 3 names exactly the two rows that listed these files at base: `tests/auto-stage.test.cjs` at base line 1841 (site-staging only) and `tests/test_browser_archives.py` at base lines 2992–3002. Step 4 names exactly the two format-parity entries this PR removes. The BROWSER-ARCHIVES GTK wording fix is consistent with the GTK probes being retired.

## Findings

### L1 (low, nonblocking): job-header reset recognises only plain `  name:` lines
`tests/staging.test.cjs` `stagingDeploys`, line `if (/\n {2}[\w-]+:\n/.test(step)) held = false;`.
- **Mechanism.** The reset needs a bare, unquoted, uncommented header with an LF ending. My probe with a lock as the last step of job A, then a deploy in job B, returned `{locked: 1, unlocked: 0}`, a false "locked", for three header shapes: `  other: # c`, `  "other":` and CRLF line endings. A separate gap: if job B is a reusable-workflow job (`uses:` plus `with: args: --branch=staging`, with no step list), B's text lands in the same chunk as A's final lock step. The deploy check runs before the reset, so it counts as locked.
- **Impact.** None today. The single-writer assertion (`stagingWriters(files) == ['site-color-review.yml']`) independently fails on any new writer file, and site-color-review uses plain headers. The gap only weakens the "each deploy after its own lock" oracle inside site-color-review if that file were later reshaped this way.
- **Affected AC.** AC04 (single locked staging writer).
- **Treatment (optional).** Split each chunk at the first header match and evaluate the parts in order. Or widen the pattern to something like `/\r?\n {2}(?:"[^"]+"|'[^']+'|[\w-]+):[ \t]*(?:#[^\n]*)?\r?\n/`, and add one commented-header negative case.

### L2 (low, nonblocking): restored site-checks outputs have no workflow consumer
`.github/workflows/site-checks.yml` lines 70–75. The five outputs exist only so that `tools/quality/workflow-artifacts.cjs` can assert `gate_artifact_id`. No job reads them now that `staging:` is gone. Keeping them is the right call for this PR, because removing them broke `check` in round 1. A short comment in the workflow or the guard saying they are retained for the artifact-identity contract would stop a future cleanup from repeating the round 1 break. Alternatively, record this next to the Code 6 follow-up on issue 221.

### N1 (nit): the Python alias check never exercises the new `re.I`
`tests/test_issue221_acceptance.py` adds `re.I`, but its positive samples are only `--branch staging` and `--branch="staging"`. The node suite covers `--branch=Staging`, so coverage exists. Adding the same sample to the Python list would only make that suite stand on its own.

## Not found / risks examined
- The selector change does not cause registry or validation conflicts, and it adds no fallback to a full run.
- No new writer of the staging alias. No retired workflow name in any surviving workflow (both suites assert this).
- The guide-review receipt matches the actual base..head scope.
- CODE-STYLE CS05/CS08: the new test logic is readable and commented, and the negative cases are proportionate.

## Limits
- I ran no hosted CI or GitHub API checks for the PR. I did not check the PR body or the issue 221 comments (Requirements scope).
- I did not run the full source-test profiles. I ran only the three node suites named, the Python acceptance file and `check`.
- The two "source timing" failures were accepted as known-at-base on the caller's statement. I did not rerun them at base myself.
