# Issue 221 / PR 222, iteration 1: Exploratory / Interaction QA (first result)

Verdict: **changes requested.** The output comparison is deterministic and fast, and it fails closed on build failures. But two realistic deltas waive staging even though they change the hosted oracle or the staging bytes (E01 and E02). The AC01 timeout reporting and the inapplicable records do not match the AC text (E04 and E05).

## Identity and isolation

- Reviewer: fresh nonauthor Exploratory / Interaction QA. I inherited no conversation and read no peer outputs.
- Common contract `agents/reviewers/README.md`: blob 68796daa, sha256 725c8432ec1f2fea…
- Role prompt `agents/reviewers/exploratory-interaction-qa.md`: blob 8b07e0a4, sha256 280feac9d22508fb…
- Owning issue `/tmp/issue-221-v5.md`: sha256 563377c548443b06…
- Diff `/tmp/review-out/iter1.diff`: sha256 ec2f4a8e0469ee5e…
- Candidate `/tmp/rev-head` HEAD = 6b1fd63f5d027da85011b1c93e5dc08cf8f4194d. Base = 2fee1a3377c5f6c2afabb999c4749d5ce9946ac9.
- I ran only read commands in `/tmp/rev-head`. It already had untracked `tools/publishing/toolchain/node_modules` and `tools/quality/toolchain/node_modules` before I started; I did not create them.

## Charter

As an operator, explore whether:
- `output-digest.cjs compare` and `selection(root, base, head, comparison)` pick a sensible route and staging obligations on realistic deltas;
- the reasons and paths shown to an operator are clear;
- failures and timeouts keep the route.

Scope this iteration: AC01 (output comparison and route table), AC03 (automatic admission, the parts that can be exercised), and merge-base binding.

Bound: about 35 tool calls, 24 deltas, and roughly 15 minutes of builds.

## Environment

- Disposable clone `/tmp/review-out/explore/repo` at 6b1fd63f, with full history (1059 commits).
- Node v22.23.5 locally. CI pins 24.19.0.
- `compare` runs `npm ci` itself in each worktree (network was available). I ran `npm ci` in the clone only to diagnose a failure by hand.
- Scripts are in `/tmp/review-out/explore/scripts`:
  - `scen.sh`: a real `compare` followed by `selection`;
  - `fast.sh`: `selection` with a synthetic, well-formed comparison;
  - `sel.cjs`: calls `selection()` and prints the result.
- Raw outputs are in `/tmp/review-out/explore/out/*.json`, plus `*.sel.json` and `*.fast.json`.
- Each scenario is one commit on top of 6b1fd63f, and each is compared against 6b1fd63f.

## Actions: expected vs observed

"real" means an actual `compare` run, with its wall time. "synthetic" means a synthetic equal comparison fed to `selection()`.

| # | Delta | Expected (AC01 table) | Observed | Result |
|---|---|---|---|---|
| A1 | `compare` with short SHAs | clear rejection | status `failed`, exit 0. Stdout shows only `{"status":"failed","base":null,"head":null}`. The reason ("full immutable commit ID required") is only in the `--out` file | pass (fails closed); operator note in E06 |
| A2 | real PR 2fee1a33 → 6b1fd63f | row 1 (unknown workflow) | equal digest 79f9bc38…, 177 files, 31.9 s. Row 1 lists path `.github/workflows/change-admission.yml`. Website route, H required | pass |
| A3 | guide-only (`guides/SITE-STAGING.md`), real, 35 s | row 5, repository, inapplicable with both digests | row 5, repository, waived. H.inapplicable = "Repository-only delta: no website build, hosting or publication." with **no digests**. `analysis.proposedLane` still says `website` | route pass; record in E05 and E06 |
| A4 | `tools/dev/cli.cjs`, real, 36 s | row 5 | row 5, waived (same text as A3) | pass |
| A5 | `site/effects/environment.css` (staging banner CSS), real, 37 s | staging bytes change, so staging should not be waived | digest **equal**, row 4, H waived | **fail (E02)** |
| A6 | trailing whitespace in `site/templates/shared/footer.html`, real, 35 s | either outcome, kept route | head build failed with "Generated-only output is stale: …". Row 2, H required. Reported reason: "…artifact.cjs failed: Node.js v22.23.5" | route pass; diagnostic in E03 |
| A7 | purpose of hosted row `tests/analytics.test.cjs` in `test-profiles.json`, real, 37 s | row 3, required | row 3, paths [test file, registry], H required | pass |
| A8 | append a comment to hosted test `tests/analytics.test.cjs` only, real, 38 s | row 3, required ("changed staging test with identical output") | `output.row` = 3, `waived:false`, reason "A protected output input changed." **But `repositoryOnly:true`, `stagingInapplicable:true`, and H `required:false`** ("Repository-only delta") | **fail (E01)** |
| A9 | `tools/quality/analytics-browser.cjs` (required by the protected `functional.cjs`), real, 37 s | protected hosted gate, so row 3 | row 5, repository, waived. At base code the same delta was not repository-only | **fail (E01)** |
| A10 | syntax error in `tools/site/build.cjs`, real, 21 s | row 2, required | row 2 "Public output failed.", H required. Reason "Node.js v22.23.5" | pass; E03 |
| A11 | `tools/quality/local-browser.cjs` (run in `site-color-review.yml:688`), synthetic | hosted oracle, so row 3 | row 5, waived | **fail (E01)** |
| A12 | `tools/quality/staging-regression.cjs` (required by `staging-gate.cjs`), synthetic | row 3 | row 5, waived | **fail (E01)** |
| A13 | `tools/quality/source-tests.cjs` (used by the hosted content step in `site-color-review.yml:284`), synthetic | row 3 is arguable | row 5, waived | E01 (lower confidence) |
| A14 | add symlink `qa-link`, synthetic | row 1 | row 1, path listed | pass |
| A15 | new top-level `QA-NOTES.txt`, synthetic | row 5 | row 5 | pass |
| A16 | delete `site/README.md`, synthetic | row 4 | row 4, waived | pass |
| A17 | `.github/workflows/site-checks.yml`, synthetic | row 1 | row 1 | pass |
| A18 | new `.github/workflows/qa.yaml`, synthetic | row 1 | row 1 | pass |
| A19 | comment in `tools/site/build.cjs`, synthetic | row 5 (output equal) | row 5 | pass |
| A20 | guide change with a `different` comparison, synthetic | row 2 | row 2, H required | pass |
| A21 | rename a guide; chmod +x on a guide, synthetic | row 5 (mode 100755 allowed) | row 5 | pass |
| A22 | determinism: 6b1fd63f vs itself, twice, real | identical digests | 79f9bc38… both times; 33 s and 35 s | pass |
| A23 | real `different`: main~14 (62e21c75) vs 6b1fd63f | `different` | `different`, 90 vs 177 files, 24 s | pass |
| A24 | `compare(…, timeout=3000)` from the API | failed, route kept | status `failed`, reason "node timed out after 3000 ms" on both sides | pass; reporting in E04 |
| A25 | `delivery-observation.cjs` CLI on A8 | non-authoritative | `{"analysis":"complete","lane":"website",…,"nextAction":"run-current-checks"}`. The CLI has no comparison input and no output-route field | as designed (R13); E06 |

Worktrees were cleaned up after every run. Each CLI run leaves one empty `/tmp/output-digest-*` directory, because `main`'s `mkdtemp` is never removed (cosmetic).

Measured `compare` wall time: 21–38 s locally, including two `npm ci` runs. That is far below the workflow's `timeout 780` and 15-minute limits. The CI duration is not observed.

## Findings

### E01: High. Protected hosted-oracle changes still waive staging

**Evidence:**
- **A8.** `selection()` sets `repositoryOnly = routedRepository || outputRoute.route === 'repository'` (`tools/quality/delivery-observation.cjs`, the `selection` hunk). When the pre-existing technical route (#174/#189) accepts a hosted test file, it overrides row 3. The report then contradicts itself: `output.row: 3, waived: false`, yet every H-* obligation is waived with "Repository-only delta". The same code at base 2fee1a33 also made this delta repository-only, so the new table does not close the gap.
  - The existing fixture `issue 221 route table: a hosted test row protects its registry and test file` (`tests/delivery-observation.test.cjs` around line 944) only asserts `plan.output.row === 3`. It never checks `stagingInapplicable` or H.required, and its synthetic file content may not hit the technical allow-list.
- **A9, A11, A12 and A13.** `protectedOutputInputs.oracle` is a fixed list of 13 files. Several files that hosted gates require or run are missing:
  - `analytics-browser.cjs`, required by the protected `functional.cjs`;
  - `staging-regression.cjs`, required by `staging-gate.cjs`;
  - `local-browser.cjs`, run directly in `site-color-review.yml`;
  - possibly `source-tests.cjs`, `source-test-worker.cjs`, `content-gate.cjs` and `validate.cjs`.

  An edit to any of these routes to row 5 and waives staging. For `analytics-browser.cjs` this is a regression from base behaviour.

**Mechanism:** a staging oracle changes, the output stays identical, and browser staging is skipped. The AC01 fixture "a changed staging test with identical output" does not hold for a realistic edit.

**AC impact:** AC01 rows 3 and 5, and the D03 protected registry. It also affects AC03, because Change admission carries `inapplicable` from this decision.

**Treatment:**
- When `outputRoute.row` is 1–3, never let it end as repository-only or waived: apply rows 1–3 before `routedRepository`.
- Derive the oracle set from the hosted workflows' entry points plus their transitive `require` closure, or from the hosted rows' `inputs`. Otherwise extend the list and add a fixture per member.
- Make the fixtures assert `stagingInapplicable === false` and `H.required === true`.

### E02: Medium. The digest does not cover staging-edition bytes

**Evidence (A5):**
- `tools/staging/edition.cjs:49` injects `site/effects/environment.css` into the deployed staging edition. `artifact.cjs build` does not include it, so the digest is equal.
- `site/effects/**` is not protected, so the change lands on row 4 and staging is waived. The bytes on staging change, but browser staging does not run.
- Production is not affected: `tools/release/edition.cjs` does not use this CSS.

**AC impact:** AC01 calls for a digest of the "staging-mode build". The maintainer's intent is to stage when the published site bytes change.

**Treatment:** either
- protect the inputs that `tools/staging/**` and `tools/release/**` read from `site/` (`environment.css`, `site/retained/manifest.json` is already protected), or
- compute the digest after the staging edition is applied.

Add a fixture.

### E03: Low/Medium. Build-failure reasons are useless to an operator

**Evidence:** A6 and A10 both report `…artifact.cjs failed: Node.js v22.23.5`. `run()` keeps only the last stderr line, which is Node's version footer. The real causes ("Generated-only output is stale: index.html, …" and a SyntaxError) are lost.

**AC impact:** the AC01 job summary should be clear. The route itself is correct (fail closed).

**Treatment:** keep the first `Error:` line, or the last few non-blank lines of stderr, while skipping Node's footer. Put them in the reason, and print the reason on stdout.

### E04: Medium. A timeout is not reported as `selection timed out`

**Evidence:**
- In `change-admission.yml` and `site-staging-merge.yml`, an outer `timeout 780` kill or a non-zero exit only emits `::warning::selection timed out or failed; the existing route is kept`. That is an annotation, not the job summary, and it mixes timeout with failure. The comparison output is then empty, so the issuer's reason is "No output comparison."
- An inner timeout (A24) gives status `failed` and reason "node timed out after … ms". Row 2 shows it only as "Public output failed."
- The inner budget can exceed the outer kill: 6 minutes per step, four steps, so up to 24 minutes against 780 s.

**AC impact:** AC01 Time, D09.

**Treatment:**
- Write `selection timed out` (or `selection failed: <reason>`) to `$GITHUB_STEP_SUMMARY`.
- Separate the timeout status in the report.
- Size the inner timeouts below the outer timeout.

### E05: Low. Inapplicable records do not always carry both digests

**Evidence:**
- Row 5 goes through `repositoryObligations`, which records "Repository-only delta: …" with no digest (A3).
- Row 4 records only the head digest.

**AC impact:** AC01 requires "`inapplicable`, with both digests".

**Treatment:** include both base and head digests, and the row number, in every inapplicable record on rows 4 and 5.

### E06: Low. Operator readability

**Evidence:**
- `analysis.proposedLane` stays `website` (and `control: true`) on repository-only and waived results (A3, A4 and A8). The CLI prints this lane.
- On failure, `compare`'s stdout hides the reason and exits 0 (A1).
- The CLI cannot take a comparison, so an operator cannot preview the issue-221 route locally without scripting `selection()`.

**Treatment:**
- Print the reason on stdout.
- Add an effective-route field (row, route, waived) to the summary.
- Optionally add `--comparison FILE` to the observation CLI.

### E07: Low, by reasoning only (not executed). Postmerge comparison uses the PR head, not the merge commit

**Evidence:** `site-staging-merge.yml` compares first parent vs `pull_request.head.sha`. AC04/D08 says "selection for the merge commit against its first parent".

**Mechanism:** this is conservative in most cases, because a main drift since the merge-base shows as `different`. But the output of the merged tree itself is never built.

**Treatment:** build `$GITHUB_SHA` as the head, or justify the choice in the fixture.

**Merge-base binding, by reasoning:** `change-admission.yml`'s output job and `delivery-admission.collect` both use `merge-base(github.sha, head)` from the same run, and `validate` rejects a comparison whose base or head differ. This is consistent. A behind-main PR scenario was not run live.

## Proposed regressions (not executed; owner: `tests/delivery-observation.test.cjs`, the source profile through SITE-CHECK-PROFILES)

1. Realistic append to a hosted test file, with an equal comparison: `stagingInapplicable === false` and H required (E01).
2. One fixture per transitive hosted-gate dependency (`analytics-browser`, `staging-regression`, `local-browser`): row 3 (E01).
3. `site/effects/environment.css` with equal output: staging required (E02).
4. A failed build's reason contains the real error and not `Node.js v` (E03).
5. Timeout: the report status or summary contains `selection timed out` (E04).
6. Rows 4 and 5: the inapplicable record contains both 64-hex digests (E05).

## Not observed

- Live GitHub Actions runs: the `workflow_run` trigger, the `pull_requests[0]` population, `GITHUB_OUTPUT` size for the comparison JSON, and the 15-minute limit on real runners.
- The App 5453173 issuer, Change admission check publication, rulesets, environments and Cloudflare staging.
- The `merged_by` and auto-merge timeline checks (AC03).
- Node 24.19.0 (I used 22.23.5).

## Limits

- 24 deltas, each a single change on top of 6b1fd63f.
- The synthetic comparisons test only routing; they do not test digest production.
- I did not regenerate retained snapshots. Realistic output-changing site edits need protected `site/retained/**` and lock updates, so they hit row 2 or 3; I did not test that path end to end.
- No browser or UI surface applies.
