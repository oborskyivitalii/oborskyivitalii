# PR 239 (issue 221 AC04 part 1): Requirements & Acceptance review, round 3

Role: Requirements & Acceptance Reviewer. I am not the author and wrote none of the implementation, tests or records under review.
Candidate: branch `work/issue-221-iteration3`, head `c794fb5296a56900af99669a985657f54b218119`. PR 239 is a draft at that head, with base `b9554b0a`.
Scope: `git diff b9554b0a..HEAD` (8 commits, 23 files). I focused on the round 2 corrections in `git diff 9d2d4dee..HEAD` (10 files).
Sources:
- issue 221: the body (AC04, amended by D-1..D-7) and all comments, especially 7304245448 (decisions) and 7306174166 (D-5 counts and the follow-up);
- CONTRIBUTING "Independent quality agents" and AGENTS.md;
- the round record `review/issue-221/2026-12-01-ac04-review-rounds.md`;
- the round 2 reports at `fc3cc923`;
- live GitHub REST: PR 239, ruleset 24568553, the main branch, and compare.

## Verdict

**Accept, with two medium record/integration items to settle before Ready.** No change to code, tests or policy is needed for correctness.

- Every round 2 disposition I could check is true at `c794fb52`.
- The AC04 policy text matches what RETIRE and BROWSER-ARCHIVES check, apart from one wording overclaim (finding 3).
- The D-5 counts in issue comment 7306174166 are correct at that exact SHA.
- New: PR 239 now conflicts with main (`mergeable_state: dirty`). The rebase or merge it needs will change the head and scoped bytes. A history-rewriting rebase would also orphan the commits that hold the pinned round 1 and round 2 reports.

## Findings

1. **Medium: PR 239 conflicts with main again. Resolving it invalidates the bindings recorded at `c794fb52` and can break the pinned report links.**
   - Evidence:
     - `gh api .../pulls/239` returns `mergeable_state: "dirty"`. Main is at `39172c8f`, 19 commits past `b9554b0a`.
     - `git merge-tree --write-tree HEAD FETCH_HEAD` reports content conflicts in `.github/repository-intelligence/agent-context.json` and `.github/ri-ci-map.json`. `ri-ci-map.json` is one of the 14 guide-scope paths in `workflow-guide-evidence.json`, so `scope_sha256` `adf71ab9…` will change.
     - The round record pins round 1 at `58a60225` and round 2 at `fc3cc923`. Commits `86f0becb` and `2b6fce54` deleted those reports from the tree. After a history-rewriting rebase, neither commit is reachable from any branch or from `refs/pull/239/head`, so the links rely on GitHub keeping unreachable objects. CONTRIBUTING requires that each role's first output stays intact, with a commit-pinned link.
     - The repository allows squash merges, which has the same effect at merge time.
   - Impact:
     - The issue comment's "PR head `c794fb52`" will no longer be the head.
     - The guide record must be rebound.
     - Under agents/reviewers/README.md "Corrections and evidence reuse", an affected rebase needs fresh coverage for every role whose scoped bytes change.
   - Fix:
     - Integrate main with a merge commit, or make sure the pinned commits stay reachable (for example, keep the report files in the final tree, or reference them through a non-rewritten ref).
     - Then rebind the guide record, rerun `check_ri_ci.py guide-review` and RI `verify`, and re-post or extend the counts note against the new head.
     - Merge-only or squash policy is the owner's decision. Record whichever is chosen.

2. **Medium (record accuracy): the round 2 disposition "after counts posted on issue 221 at the final head" is true only for `c794fb52`, which will not be the final head.**
   - Evidence:
     - Comment 7306174166 records 137 rows and 3,181 lines at `c794fb52`, blob `76c62fd7`. I verified both, along with the "before" values: 137 rows, 3,186 lines, blob `d09739d3` at `938184e4`, identical at `b9554b0a`. Both files end in a newline, so `wc -l` gives the true line count.
     - Round 3 will add at least the round record and the `reviewer_execution` fill, and finding 1 forces an integration with main. Main does not touch `test-profiles.json`, so the blob and counts will probably survive.
   - Fix: change the disposition to "posted at `c794fb52` (blob `76c62fd7`)". After the final head exists, confirm in the issue that the blob is unchanged at that exact SHA. The issue requires counts "at exact SHAs".

3. **Low: the AC04 `automated_scope` says "in any --branch spelling", but the oracle matches only literal spellings.**
   - Evidence:
     - `.github/acceptance/issue-221.json` AC04 says "site-color-review.yml is the only workflow that deploys to the staging alias in any --branch spelling".
     - RETIRE (`test_retired_workflows`) uses `--branch(?:=|\s+)["']?staging(?![\w-])` with `re.I`. A value supplied through an expression or variable, such as `--branch=${{ env.X }}`, is not matched.
     - The new comment in tests/staging.test.cjs states this limit and names where the dynamic value is constrained (review-flow.cjs). The policy does not say it.
   - Fix: say "in any literal --branch spelling (dynamic values are constrained by review-flow.cjs tests)". Optionally, add the uppercase and single-quote cases to the Python self-checks, as the node test already does.

4. **Low: the round 1 disposition "Code 1 (guide record pending reviewer): filled after round 2" is now false.**
   - Evidence: `workflow-guide-evidence.json` still says `"reviewer_execution": "pending: round 3 …"`. The round 2 line correctly says "filled after round 3".
   - Fix: change the round 1 line to "carried to round 2, then round 3", or note the later disposition.
   - The REVIEW gate holds until the record names a completed execution. `check_ri_ci.py` accepts "pending", so no tool will catch it.

5. **Informational: the follow-up for the unused state.cjs/hosted.cjs CLI modes has no acceptance home.**
   - Comment 7306174166 records it as "a later cleanup PR under this issue". That resolves round 2 Requirements 3 as asked.
   - No AC in issue 221 covers removing dead code. AC06 covers guides, registries and CS01/CS05.
   - Fix (optional): name AC06 or a follow-up issue as the owner when that PR is planned, so closure of issue 221 cannot overlook it.

## Round 2 dispositions: independent recheck

| R2 item | Claimed | Observed at c794fb52 | Status |
| --- | --- | --- | --- |
| Exploratory 1 (outputs broke `check`) | outputs restored; `check` passes | The site-checks `checks` job outputs are byte-identical to the base (no diff in that region against b9554b0a). `workflow-artifacts.cjs:55` needs `gate_artifact_id`. I ran `node tools/dev/cli.cjs check`: rc 0, "pass": true | true |
| Exploratory 2 (pushed on failing check) | process change | not verifiable from sources; hosted CI is skipped on the draft (no check-runs on c794fb52) | not checked (limit) |
| Requirements 1 | PR body rewritten; counts posted at final head | Counts posted and correct at c794fb52 (finding 2 on "final"). PR body not assessed, as instructed | partly true |
| Requirements 2 (D-5/D-6 wording, `pr-targeted`) | corrected | The new text cites D-6 for keeping the tools and D-5 for keeping the rows. It says the rows run in the `diagnostic` source profile and, as `pr-targeted` rows, in `pr` when their inputs change. Matches `source-tests.cjs` `select`/`selectPRTargets` and the rows (cause-fix, gtk-native, gtk-target and the browser-gate rows carry `['diagnostic','pr-targeted']`) | true |
| Requirements 3 (Code 6 deferral) | recorded on issue 221 | comment 7306174166, "Follow-up" paragraph | true (finding 5) |
| Requirements 4 / Code 6 (reviewer pending) | filled after round 3 | still pending, as planned | open gate |
| White-box F1 (guard selection) | row gains `.github/workflows/**` and `source-tests.cjs`; test asserts it | Present. `select('pr', {changedPaths:['.github/workflows/new.yaml']})` includes staging.test.cjs. I checked whether this suppresses the conservative fallback for unknown workflow files: it does not, because five other rows already had `.github/workflows/**` at the base (fallback list empty at base and head) | true |
| White-box F2 (case, dynamic) | `/i`; comment | Both the node and Python regexes are case-insensitive; the node test covers `--branch=Staging` | true (finding 3 for the policy wording) |
| Code 1 (`.yaml` retired names) | both suites | the node test loops over `.yml`/`.yaml`; Python asserts the `.yaml` file is absent | true |
| Code 2 / White-box F3 (lock across jobs) | per-job reset and negative case | `/\n {2}[\w-]+:\n/` resets `held`; the negative case gives `{locked:0, unlocked:1}` | true |
| Code 3 | comment | present | true |
| Code 4, Code 5 / Requirements 5 | no change | The AC02 residual text and the secrets baseline still name the retired files. The text is history dated before AC04, and the baseline is frozen | acceptable |
| Exploratory 3 (restore recipe) | exact rows and format-parity entries | At b9554b0a the retired names appear as inputs only in the `tests/auto-stage.test.cjs` row (site-staging) and the `tests/test_browser_archives.py` row (all six), and as format-parity entries for browser-gate and cause-fix. Matches recipe steps 3 and 4 | true |
| Exploratory 4 (GTK wording) | corrected | "Cold and performance jobs" | true |
| Guide record rationale | output-drop sentence removed | removed; the remaining rationale matches the diff | true |

## Policy and oracle traceability (AC04 part 1)

| Policy claim | Oracle | Result |
| --- | --- | --- |
| Six retired files are absent (.yml and .yaml), each with a record row and a last-version link, and a last-run link for each probe | `test_retired_workflows` | pass |
| No workflow names a retired file | substring check over `*.y*ml` (`site-staging-merge.yml` does not contain `site-staging.yml`) | pass |
| Only site-color-review writes the staging alias | regex writer list == `['site-color-review.yml']` | pass (literal only, finding 3) |
| Every test file keeps exactly one row with a non-empty profile list; no row names a retired input | sorted rows == tests/*.test.cjs + tests/test_*.py, no duplicates, non-empty profiles | pass. The 137 test paths are an identical set at b9554b0a and HEAD (hash of the sorted paths matches). As round 2 noted, a test file deleted together with its row would also pass; that is acceptable under D-5 |
| Remaining browser consumers | BROWSER-ARCHIVES | pass |
| Rest of AC04 (strict off, drift restage, D-1/2/4/7) | RULESET, DRIFT-RUN, REVIEW gates | correctly not claimed. The issue checkbox stays unchecked, and the issue table says "pending" |
| SITE-STAGING current required contexts and strict | live ruleset 24568553 | matches: checks, Local navigation and RI freshness, Owning issue deterministic acceptance mapping (15368); Change admission (5453173); strict true |

## Commands run

- `python3 -m unittest tests.test_issue221_acceptance tests.test_browser_archives`: 18 OK.
- `node --test tests/staging.test.cjs tests/auto-stage.test.cjs`: 39 out of 39 pass.
- `issue_acceptance.py validate --policy .github/acceptance/issue-221.json`: ok (sha256 `51c00d0a…`).
- `check_ri_ci.py verify`: pass, digest `0d84cf23…`.
- `check_ri_ci.py guide-review` at b9554b0a..c794fb52: `reviewed-updated`, scope `adf71ab9…` and 14 paths, matching the record.
- `node tools/dev/cli.cjs check`: rc 0.
- Counts: JSON `tests` length and `wc -l` at 938184e4, b9554b0a and HEAD; blob ids by `git rev-parse`.
- Selection: `source-tests.cjs select('pr', …)` at base (a temporary worktree, since removed) and at head, for workflow paths.
- `git merge-tree` against fetched main (conflict probe only; nothing was written to the branch).

## Limits

- Hosted CI does not run on the draft. No hosted result and no observed staging route exist for c794fb52.
- The PR body is not assessed, as instructed. Exploratory 2's process claim is not verifiable from sources.
- I did not run the full node suite, ESLint, the formatter or mutation tests.
- Isolation: I was launched by the author's orchestrator with a supplied packet. I cannot verify `fork_turns="none"` myself; the launcher must record it.
- Side effects: a `git fetch` of main updated FETCH_HEAD, and a temporary worktree was created and removed. No commits, pushes or GitHub writes were made.
