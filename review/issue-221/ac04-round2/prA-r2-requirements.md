# PR 239 (issue 221 AC04 part 1): Requirements & Acceptance review, round 2

Role: Requirements & Acceptance Reviewer (nonauthor; I wrote none of this implementation or its tests).
Candidate: branch `work/issue-221-iteration3`, head `9d2d4dee068b8ac89b5a3cfb470482d0f7ec5226` (PR 239 head matches; draft).
Scope: `git diff b9554b0a..HEAD` (b9554b0a is the current main tip and the merge-base). 5 commits, 23 files, +330/-1328.
Sources: issue 221 body (AC04) and all comments, especially owner decision comment 7304245448 (D-1..D-7); CONTRIBUTING "Independent quality agents"; AGENTS.md; agents/reviewers/requirements-acceptance.md; the round record review/issue-221/2026-12-01-ac04-review-rounds.md; round 1 reports at 58a60225; live GitHub REST (PR 239, check runs, workflow runs, ruleset 24568553).

## Verdict

**Changes required.** These are record changes only. No code or test change is needed.

The code, tests, policy and guides deliver D-3, D-6 and the D-5 row rule. Six of my eight round 1 findings are resolved as claimed (1, 2, 3, 5, 6, 7). Finding 8 is resolved, but its new wording has a small error (finding 2 below).

One disposition is wrong. The round record says "Requirements 4 (PR body): corrected (changed paths, exact after counts, staging route stated as observed, not predicted)". The live PR body is unchanged. Because of that, D-5's "after" count still has no exact SHA anywhere. The issue requires one: "Row and line counts are recorded before and after at exact SHAs."

## Findings

1. **Medium: the Requirements 4 disposition is false; the PR body was not corrected, and the D-5 after count has no exact SHA.**
   - Evidence: the PR body from `gh api repos/.../pulls/239` (head 9d2d4dee) is identical to /tmp/iter3/prA-body.md (08:08). It still says:
     - "Changed code is tests and JSON only". The diff also removes a job and its outputs from site-checks.yml and edits three guides.
     - "137 after (3,179 lines)", with no SHA.
     - "Website output is unchanged, so automatic staging should not be required". This is a prediction, not an observation.
   - It is also stale after the rebase and the round 1 fixes:
     - base `938184e4`;
     - "only `site-color-review.yml` deploys `--branch=staging`" (the guards now match every `--branch` spelling, and a new negative-case test exists);
     - the AC table's remaining gates "REVIEW, RULESET" leave out DRIFT-RUN;
     - "review record (pending)".
   - The policy scope says "137 rows before and after this part", with no SHA or line count. No issue comment after 7304245448 records the after counts.
   - Implication: the tracked review record claims a correction that was never made, and the D-5 / AC04 record obligation is still open.
   - Fix:
     - Edit the PR body. List the changed paths, including the site-checks.yml job and output removal and the guides. Give the after counts at an exact SHA: test-profiles.json blob `58dc82a5`, 137 rows, 3,179 lines, at the final head. The blob is unchanged from 3538c4bf through 9d2d4dee. Give the base as `b9554b0a`, whose blob `d09739d3` is the same as at 938184e4. Describe the tests as they are now. Add DRIFT-RUN to the remaining gates. State the staging route only once CI on a non-draft head has selected it.
     - Record the after counts at the exact SHA in an issue 221 comment.
     - Correct the "Requirements 4" line in the round record.

2. **Low: retired-workflows.md cites the wrong decision and uses a loose profile name.**
   - Evidence: "The probes' helper scripts and source tests stay in the repository (owner decision D-5): their test rows still run in the `diagnostic` and `pr-targeted` source profiles".
     - D-5 is about test-profile rows. Keeping the helper scripts follows from D-6, which retires workflows, not tools.
     - `pr-targeted` is a row profile tag. It is not one of `source_profiles` (`pr`, `staging`, `production`, `diagnostic`, `content`).
   - Fix: "(D-6 retires only the workflows; D-5 keeps their test rows): their rows keep the `diagnostic` profile and `pr-targeted` selection under the `pr` source profile".

3. **Low: Code 6 is deferred to an AC that does not cover it, and is recorded only inside this PR.**
   - Evidence: the round record says "Code 6 (state.cjs/hosted.cjs CLI modes now unused): deferred to AC06 cleanup; recorded, not changed here". AC06 covers guides, registries, step counts and CS01/CS05. It does not cover removing dead CLI modes. Nothing in issue 221 records the deferral.
   - Fix: either add a dated plan or scope note to issue 221 that names the owner (AC06 or a follow-up issue), or remove the dead modes here.

4. **Informational, carried as a gate: the guide record's `reviewer_execution` is "pending".**
   - `check_ri_ci.py guide-review --base-sha b9554b0a… --head-sha 9d2d4dee…` returns `reviewed-updated` with scope `3693860b…` and the 14 paths. That matches the record.
   - The tool checks only that the key is present (check_ri_ci.py:688-703). It accepts "pending".
   - The record must name the completed round 2 reviewer execution before Ready or merge. The round record already plans this ("Code 1 ... filled after round 2"). Any later byte change to a scoped path requires rebinding the record.

5. **Informational: a stale entry remains in tools/quality/secrets-baseline.json.**
   - Line 3993 still names `.github/workflows/site-cause-fix-probe.yml`.
   - The baseline already holds many entries for paths that no longer exist, for example docs/snapshots, so this is not a new kind of problem. No action needed.

## Round 1 findings: independent recheck

| R1 | Claimed treatment | Observed at 9d2d4dee | Status |
| --- | --- | --- | --- |
| 1 RETIRE overclaims | run-link check; wording narrowed | test_issue221_acceptance.py requires `/actions/runs/\d+)` for each probe. The scope now says "no workflow names a retired file", which a substring-of-path check supports. I grepped every retired display name and found no references | resolved |
| 2 "consumed" only structural | wording narrowed | the scope says "non-empty profile list", and the test asserts exactly that | resolved |
| 3 frozen 137 | rows equal test files, no count assertion | sorted(rows) == tests/*.test.cjs + tests/test_*.py, with no duplicates. 137 appears only as a record | resolved. Note: this proves "every file keeps a row", not "no row dropped relative to the base". Deleting a test file together with its row would still pass. That is acceptable under D-5's intent |
| 4 PR body | "corrected" | unchanged | **not resolved (finding 1)** |
| 5 SITE-STAGING stale text | updated | lines 540, 706-710 and 726-727 updated. Line 290 sits inside the block labelled "historical activation record" | resolved |
| 6 strict not stated | added | "Strict up-to-date stays on until the issue 221 AC04 merge-drift restage lands." The live ruleset has strict true and the 4 contexts as described (15368 ×3, 5453173 ×1) | resolved |
| 7 DRIFT-RUN missing | gate added | gate `DRIFT-RUN` with a description that matches comment 7304245448. RULESET no longer lists Staging admission | resolved |
| 8 helper note | added | note present; wording issue (finding 2) | resolved, with a minor wording fix |

## Traceability matrix

| Intent / decision | Delivered by | Check / gate | Observed |
| --- | --- | --- | --- |
| D-3: remove site-staging.yml and its caller | file deleted; site-checks `staging:` job and its 5 outputs removed; input description reworded | RETIRE; staging.test.cjs (single writer, spelling guards, lock-ordered deploys); auto-stage.test.cjs | pass. Only site-color-review.yml matches the alias regex, with 2 deploys, each after a lock confirmation |
| D-6: retire the 5 probes with linked history; keep cause, writing and control-runner | 5 files deleted; retired-workflows.md | RETIRE | all 6 last-version SHAs equal the last commit before b9554b0a, with identical blobs. Run IDs match the API: cause-fix 37505225237 cancelled, and the last success 37498536525 is correct; site-staging has 0 runs; navigation 42985864745. All 5 were `workflow_dispatch`-only at the base. The kept probes are present |
| D-5: drop no row; record counts | inputs that named deleted files removed | RETIRE (row/file equality, non-empty profiles, no retired input) | 137 rows at b9554b0a/938184e4 (blob d09739d3, 3,186 lines) and at HEAD (blob 58dc82a5, 3,179 lines). **After counts not recorded at an exact SHA (finding 1)** |
| Browser consumers stay accurate | CONSUMERS map; BROWSER-ARCHIVES guide | BROWSER-ARCHIVES | pass; 17 declarations across 6 workflows |
| Guide currency | REPOSITORY-WORKFLOW row; SITE-STAGING; BROWSER-ARCHIVES | guide-review; four roles (REVIEW) | `reviewed-updated` at the exact base and head; reviewer pending (finding 4) |
| Rest of AC04 (strict off, drift restage, D08, D-1/2/4/7) | out of scope (later PR) | RULESET, DRIFT-RUN, REVIEW | correctly not claimed; the AC04 checkbox stays unchecked |

## Commands run (GIT_CONFIG_COUNT, GIT_CONFIG_KEY/VALUE_0..2 and GIT_ASKPASS unset)

- `python3 -m unittest tests.test_issue221_acceptance tests.test_browser_archives tests.test_ri_ci`: 46 tests OK. The two policy selectors (RETIRE, BROWSER-ARCHIVES), run by exact name from tests/: OK.
- `node --test tests/staging.test.cjs`: 19/19 pass. With auto-stage and test-profile-selection added: 85 pass, 2 fail. The 2 failures are the "source timing diagnoses ..." tests, which round 1 already found failing at the base.
- `issue_acceptance.py validate --policy .github/acceptance/issue-221.json`: ok (policy sha256 51c00d0a…).
- `check_ri_ci.py verify`: pass. `guide-scope` and `guide-review` at b9554b0a..9d2d4dee: see finding 4.

## Limits

- Hosted CI on 9d2d4dee is skipped because the PR is a draft. No CI result and no observed staging route exist.
- I did not run the full node suite, ESLint or the formatter. I did not mutation-test the oracles beyond reading them.
- My isolation: author-launched subagent with a supplied packet; I cannot verify `fork_turns="none"` myself, the launcher must record it.
- I changed nothing except this report.
