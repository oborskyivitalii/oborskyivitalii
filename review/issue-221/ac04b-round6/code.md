# PR 241 code review, round 6 (delta)

- Repository: oborskyivitalii/oborskyivitalii, branch work/issue-221-drift
- Candidate head: 05fe444644f9f76f4d5fc7680a159538e47ed46e; merge-base 26afbf031b8a7dc401669429b29adce33c96612a
- Delta reviewed: 09e5688a..05fe4446 (fix commit 20d29bf6; the rest is review records and RI regeneration)
- Prompts (Git blobs at head): agents/reviewers/README.md 68796daa, agents/reviewers/code-review.md 2363340a, guides/CODE-STYLE.md 84296fe5
- Prior report read: review/issue-221/ac04b-round5/code.md at 46ae8720 (my own round 5 findings, used for finding IDs only)
- Reviewer: fresh nonauthor Code Reviewer. I read no peer outputs from round 6.

## Verdict

**Changes required. One major finding (CI/lint gate, not safety), two minor, four nits.**

The round 5 fixes are correct in behaviour. The dispatch restages before any range, merge-base or chain lookup. A carried range that git cannot list now goes unresolved and restages, and never records. The clearing note is text only and is caught on error. The "decision failed" wording is right. The whole-PR safety properties still hold (see below).

The delta does two things wrong:

1. It breaks Basic's ESLint stage. This is a new lint error, on top of an existing complexity warning that has no exception.
2. The new clearing walk overclaims. It reports "this restage cleared an earlier owner-merge violation" even when a staged-head or carried owner-trust record had already cleared that violation.

## Checks run

- Targeted suites ran in a detached worktree /tmp/r6-wt at 05fe4446, with the GIT_CONFIG_* and GIT_ASKPASS variables unset. The worktree has been removed.
  - tests/main-restage.test.cjs: 57/57 pass.
  - tests/staging.test.cjs: 19/19 pass.
  - tests/content-baseline.test.cjs: 15/15 pass.
  - tests/review-flow.test.cjs: 21/21 pass.
  - tests/test_issue221_acceptance.py: 7/8 pass in the worktree. The one failure (`test_automatic_change_admission`, delivery-admission "protected workflow guide admission") comes from the worktree, which lacks `tools/publishing/toolchain/node_modules`. The same test passes in the main clone at the same HEAD. An earlier pytest run also failed `test_retired_workflows`, but only because my scratch probe file had no test-profile row. That was my contamination, and I removed the file.
- Prettier with tools/quality/prettier.config.json on both changed JS files: clean.
- ESLint with tools/quality/eslint.config.cjs, `--no-ignore --no-inline-config` (the same flags as scanners.cjs), on every JS file the PR changes. Results are in M6-1. On the same file set at the merge-base: clean.
- `format.inventory()` confirms that both tools/staging/main-restage.cjs and tests/main-restage.test.cjs are in the ESLint inventory.
- Mutations on main-restage.cjs at 05fe4446, against the full main-restage suite:

| Mutant | Failing tests | Result |
| --- | --- | --- |
| remove the clearsViolation catch | 0 | survived |
| stop the walk at any owner-trust record | 0 | survived (compatible with the fix in m6-1) |
| drop the `!== inheritedReason` guard | 2 | killed |
| restore `range !== null &&` in carried.equal | 1 | killed |
| drop the note on the dispatch path | 1 | killed |
| drop `decision.trust === 'owner-merge'` | 0 | survived (equivalent to the owner gate inside clearsViolation) |
| drop the owner gate inside clearsViolation | 0 | survived |
| drop the mergeTrust step of the walk | 1 | killed |
| disable the decide-cancelled branch | 1 | killed |
| do not strip clearsNote from Cause | 0 | survived |
| move the dispatch return back after decide | 2 | killed |

- Probe test (scratch only) for the history L (restaged owner) <- V (violation, auto-merge) <- P (owner merge, staged-head owner record) <- M (owner merge, drift). Output:
  - decision reason: `drift: output differs from the record of 555555555555; this restage clears an earlier owner-merge violation`
  - status text: "...This restage cleared an earlier owner-merge violation in main history: the changes of that violation are now part of an owner-staged main and eligible for production."
- Read-only GitHub queries of the check runs for 05fe4446, 20d29bf6 and 09e5688a. Change admission is blocked as "Draft-deferred", so Basic has not run on this PR.
- Not done:
  - no live workflow run;
  - no actionlint;
  - no observation of whether a decide timeout reports `cancelled` (that is platform knowledge).

## Findings

### Major

**M6-1. Basic's ESLint stage fails at this head.**

- Location:
  - tests/main-restage.test.cjs:2037 (added in 20d29bf6);
  - tools/staging/main-restage.cjs:521 (`evaluate`);
  - gate code in tools/quality/scanners.cjs:304-325 and 348-373, and tools/quality/exceptions.json (`"complexity": []`).
- Evidence:
  - `2037:32 error Spaces are hard to count. Use {2} no-regex-spaces`, on `/\n  status-close:\n    needs:\s*\[([^\]]*)\]/`;
  - `521:16 warning ... Cognitive Complexity from 49 to the 25 allowed sonarjs/cognitive-complexity`. It was 47 at 09e5688a, so the warning predates this delta but was never cleared.
- Mechanism:
  - `lintSourceCoverage` throws "ESLint source correctness findings" on any error.
  - Any severity-1 message also trips its `message.severity !== 1` guard only if it is not 1. It is 1, so it passes there, but then `reviewComplexity` throws "Lint blocked: New or duplicated complexity debt", because the exception list is empty.
  - Either one alone fails the scanner lint stage when Basic runs after the draft is lifted.
- Affected: CS05/CS09 (source lint coverage), and the PR's required Basic check. It does not affect any AC04 safety property.
- Treatment:
  - Write the regex with `{2}` / `{4}` quantifiers, or build it from a string.
  - Reduce `evaluate` below 25 by extracting cohesive helpers. Good candidates are the superseded walk, `clearsViolation`, the staged-head gathering and the carried gathering. Do not add a lint exception; CS05 forbids blanket disables, and the exceptions file is deliberately empty.
  - Run `node tools/quality/local.cjs` (or the scanner lint stage) before the next review.

### Minor

**m6-1. The clearing note overclaims when an older violation was already cleared by a staged-head or carried owner-trust record. The walk also runs long.**

- Location: tools/staging/main-restage.cjs:559-574 (`clearsViolation`); guides/SITE-STAGING.md:758-759 ("walking ... back to the newest restaged owner record").
- Mechanism: the walk stops only at `basis === 'restaged' && trust === 'owner-merge'`. The model treats any attested owner-trust record as a clearing point:
  - a staged-head record has source trust `owner-merge`, so violations older than its merge-base are cleared;
  - a carried owner-trust record bottoms out in one of the two clearing kinds;
  - the guide itself says production resumes at a staged-head record from a PR branched after the violation.
  So for a later owner restage (drift, push, failed build or dispatch), the walk passes the staged-head or carried owner records, reaches the old violation, and posts on the PR and the owning issue that this restage made the violation's changes eligible. They were already eligible. See the probe output above.
- Cost: staged-head and carried records are the common case under D-1, so the walk usually runs to the last drift restage or to the 50-commit bound. Each step costs 1 getCommit plus mergeTrust (listPullRequestsAssociatedWithCommit, pulls.get, timeline pages), which is roughly 200 REST calls per owner restage. That is a noticeable share of the GITHUB_TOKEN hourly budget. A rate-limit error is swallowed here, but the budget it spends is shared with the run's later jobs.
- Affected: AC03/AC04 visible status ("says so in its status"). The error is in the safe direction (it overclaims, it never launders), so it is not a safety finding.
- Treatment:
  - Stop the walk at any authentic record with `trust === 'owner-merge'` (return false), and keep `trust === 'violation'` as true. The "stop at any owner-trust record" mutant passes all 57 existing tests, so the change is compatible with them.
  - Add the probe above as a regression test.
  - Change the guide/AC text to "the newest owner-trust record".

**m6-2. A decide timeout is now neutral and quiet, whether or not main moved. The guide does not say so.**

- Location: tools/staging/main-restage.cjs:797-807; guides/SITE-STAGING.md:745 (superseded row) and 767-770 ("A record or supersession is quiet").
- Mechanism:
  - `!action && gates.decide === 'cancelled'` maps to `superseded`/neutral, and status-close does not comment on a superseded outcome (except for a violation merge).
  - The text admits "or it timed out". Per round 5 n5-3, a job that hits its `timeout-minutes` (20 here) reports `cancelled`.
  - A hung attestation verify or API call therefore leaves M with no record and no comment, and only the display-only check summary mentions it.
  - The round 5 acceptance (n5-3) covered gates after main moved. This case needs no main movement.
  - The guide's superseded row still reads only "a newer main commit already has a record, or main moved before the restage finished".
- Affected: the property "no real failure shown neutral (except documented cancellations)". The timeout case is documented only in the check text, not in the owning guide, and it is silent.
- Treatment, any one of:
  - document it in the guide's superseded row and in RESIDUAL/DRIFT-RUN;
  - make this outcome loud (comment, still neutral) when no other run for the commit follows;
  - distinguish a timeout from a group cancellation through the jobs API.

### Nits

- **n6-1.** tests/main-restage.test.cjs:1935-1955 ("every lookup fails"). The walk stops at L's restaged owner record before any mergeTrust call, so the throwing `listPullRequestsAssociatedWithCommit` is never reached and the "remove catch" mutant survives. Use an L without a restaged record, or a violation-free unrecorded first parent, so that the catch is exercised.
  - The AC04 text "an owner dispatch restages even when every lookup fails" is broader than the code. `recordIndex`, `getBranch`, the tip walk and the workflow's `commitInfo(M)` still run first, and a failure there fails decide (red "decision failed"). That is fail-closed and acceptable, but the claim should say "every range, merge-base, chain and trust lookup".
- **n6-2.** Untested composition (surviving mutants):
  - stripping clearsNote from "Cause:" is not asserted (the regex `/Cause: drift: output differs/` still matches without the strip);
  - the owner gate inside `clearsViolation` and the `decision.trust === 'owner-merge'` guard each mask the other, and no test dispatches a violation M with an earlier violation behind it.
- **n6-3.** main-restage.cjs:150-151. `unresolvedReason` now ends "restaged instead of carrying". It is also the cause when the staged-head range is unresolved and nothing was carried. "restaged instead of recording" would fit both.
- **n6-4.** main-restage.cjs:797 vs 827. A run cancelled before decide starts gives decide `skipped` (because of `!cancelled()`), which shows red as "decision failed: the decision did not finish". A decide cancelled while in progress shows neutral. The two are inconsistent, but the inconsistency errs on the red side, so it is harmless.

## Round 5 corrections verified

- **m5-1 / R5-M1 (dispatch could fail on a lookup).** At main-restage.cjs:579-584, `force` returns before `trustEntries`, `cleared`, merge-base, `firstParentRange`, `evidenceLasts` and `chainFollows`. The dispatch keeps `ownerTrust`, so a violation M stays `violation` and its record is not production-eligible. The early return lies after the superseded walk, which remains a fail-closed lookup (see n6-1).
- **M5-1 / E5-1 (silent clearing).** Every owner-trust restage now gets the note (lines 669-677), and the inherited reason is not doubled (killed mutant). The note only ever changes text: `decision.action` and `trust` are untouched, and errors return false. Accuracy is covered in m6-1.
- **R5-m1 / R5-m2 (carried null range).** Lines 647-657: `equal` now depends only on the digest. A null range becomes `[{sha: M, trust: null}]`, `rangeTrust` returns null and the cause is `unresolvedReason`, so M restages. No path records with a null range, because `rangeTrust` returns null before any owner-merge result. Test killed.
- **n5-1 ("decision failed").** Lines 773-779: an empty `step` reads "decision failed". Tested.
- **E5-3 (cancelled decide).** The behaviour is correct for the group-cancellation case. Visibility is covered in m6-2.
- **statusText composition.** The cause is shown without the note, followed by the clearance sentence. An inherited-only reason shows no cause line, as before. Dispatch plus the note reads "Cause: owner dispatch retry." followed by the clearance sentence. Correct.
- **Docs.** The guide, the plan and the RESIDUAL list the chain-bound restage and the refused identical-tree staging, which match the code. The guide's walk description inherits m6-1, and the superseded row is incomplete (m6-2).

## Whole-PR properties (rechecked against the delta)

- **Production never publishes beyond an attested owner-trust record.** staging-policy.cjs and `acceptedFromRecord`/`productionEligible` are unchanged in the delta. The delta changes only decision reasons, the dispatch ordering, the carried-null case (which now restages) and status mapping. Holds.
- **No fail-open path.**
  - `clearsViolation` cannot produce a record or an eligibility.
  - A dispatch always restages through the full job table and the record job; a violation M stays non-eligible.
  - A carried null range restages.
  - Holds.
- **No green record that production refuses.** No change to the writer or reader job tables, to `restageJobs` (now pinned by test), or to the staged-head predicate. Holds.
- **No real failure shown neutral.** Holds except for the documented cancellations, plus the decide-timeout case in m6-2, which is disclosed only in the check text and is quiet.
- **No violation laundered silently.** Holds. Every owner-trust restage over an uncleared violation within 50 first-parent commits carries the note, including restages behind an unresolved commit and dispatches. Beyond 50 commits the restage still clears the violation with no note, which matches the documented bound. The remaining defect overclaims rather than underclaims (m6-1).

## Limits

- No live GitHub Actions run. I did not observe that a timeout reports `cancelled`, nor how the job-level concurrency queue behaves.
- No actionlint run.
- The full Basic (`tools/quality/local.cjs`) was not run. The lint conclusion in M6-1 comes from running ESLint with the scanner's config and flags, the inventory check, and reading the scanner's throw conditions.
- Review supplies no owner or release approval.
