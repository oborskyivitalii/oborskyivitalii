# PR 241 code review, round 7 (delta)

- Repository: oborskyivitalii/oborskyivitalii, branch work/issue-221-drift
- Candidate head: a02912c198969adddaceb3124fb9c6f7057e5d44; merge-base 26afbf031b8a7dc401669429b29adce33c96612a
- Delta reviewed: 05fe4446..a02912c1. The only source change is fix commit 3bed3a39. It touches tools/staging/main-restage.cjs, .github/workflows/site-main-restage.yml, guides/SITE-STAGING.md, .github/acceptance/issue-221.json and tests/main-restage.test.cjs. The other commits are review records and RI regeneration.
- Prompts (Git blobs at head): agents/reviewers/README.md 68796daa, agents/reviewers/code-review.md 2363340a, guides/CODE-STYLE.md 84296fe5
- Prior report: review/issue-221/ac04b-round6/code.md at 05fe79fe. I used it only for finding IDs.
- Reviewer: fresh nonauthor Code Reviewer. I read no peer output from round 7.

## Verdict

**Accept. There are no blockers and no major or minor findings. Two nits.**

- **M6-1 (lint) is resolved.** ESLint, run with Basic's config and flags over every JavaScript file the PR changes, reports 0 messages: no errors and no complexity warnings.
- **m6-1 (the walk overclaims) is resolved.** The walk now stops at any owner-trust record.
- **m6-2 (silent timeout) is resolved.** A cancelled decide now comments while M is still main, and the guide's superseded row documents this.
- **The `evaluate` split keeps the decisions the same.** It produces the same action and trust in every case. The reason text differs in one case (n7-1).
- **The dispatch path now skips the superseded check.** This is safe (n7-2).

## Checks run (detached worktree /tmp/r7-wt at a02912c1, removed afterwards)

The GIT_CONFIG_* and GIT_ASKPASS variables were unset for every run. The toolchain node_modules were symlinked into the worktree from the main clone. Without them, the main-restage static test 14 fails with MODULE_NOT_FOUND for `yaml`, which is an artifact of the worktree.

- **tests/main-restage.test.cjs:** 61/61 pass.
- **Other suites:** tests/staging.test.cjs 19/19, tests/content-baseline.test.cjs 15/15, tests/review-flow.test.cjs 21/21, tests/test_issue221_acceptance.py 8/8.
- **ESLint:** `tools/quality/toolchain/node_modules/.bin/eslint --config tools/quality/eslint.config.cjs --no-ignore --no-inline-config <16 files> --format json` reports 0 messages. The 16 files are every JS file that differs between 26afbf03 and a02912c1 (tests/{content-baseline,main-restage,review-flow,staging}.test.cjs, tools/quality/{artifact,content-baseline,content-gate,delivery-admission,delivery-git,output-digest}.cjs, tools/release/{actions,staging-policy}.cjs, tools/staging/{admission,lock,main-restage,review-flow}.cjs). Both conditions that make the scanner lint stage fail are therefore clear: any error, and any unexcepted complexity warning.
- **Prettier** (tools/quality/prettier.config.json) on main-restage.cjs and its test: clean.
- **Equivalence check:**
  - the round 6 test file (05fe4446) run against the new source: 57/57 pass;
  - the new test file run against the old source: only the three new round 6 tests fail (58, 59, 60), as expected.
- **Mutations of the new code against the full suite.** All 13 are killed:

| Mutant | Failing tests |
| --- | --- |
| walk stops only at restaged owner records (the old rule) | 1 |
| remove the catch in clearsViolation | 1 |
| remove the try/catch around the dispatch note (evaluationContext + walk) | 1 |
| put supersededBy back on the dispatch path | 1 |
| notify always true | 1 |
| notify always false | 1 |
| drop `outcome.notify===true` from the workflow | 1 |
| swap hint precedence (record hint before head hint) | 1 |
| dispatch always gets trust owner-merge | 2 |
| walk ignores a violation record | 1 |
| rangeInputs counts any owner-trust basis as a clearing point | 1 |
| staged-head expiry hint becomes null | 1 |
| skip supersededBy on the non-dispatch path | 1 |

- **Probe for hint precedence**, old source against new: staged-head evidence expires and the carry chain cannot be followed (see n7-1).
- **Not done:**
  - no live Actions run;
  - no actionlint;
  - no full `tools/quality/local.cjs`.

## Behaviour of the split versus 05fe4446

Checked line by line (tools/staging/main-restage.cjs:514-700):

- **evaluationContext.** It builds the same record index, the same `authentic` memo, `main` and `ownerTrust`. `sha(merge.main)` still runs first in `evaluate` (:664).
- **supersededBy (:544).** It runs the same tip walk. It returns null when it reaches M or when the tip is M, and it returns the first authentic newer record. Its result maps to the same `superseded by <sha>` decision.
- **rangeInputs.** It builds the same trust entries (M takes ownerTrust, others take mergeTrust) and the same `cleared` set (restaged plus owner-merge only). It interleaves the calls instead of making two passes, which changes only which lookup errors first. Both orders fail closed, because decide is a red "decision failed".
- **stagedHeadInput.** The preconditions are the same: usable, stagedHead, twoParent, compareEqual === true. A null merge-base or range gives no hint. Evidence that does not outlive the margin gives the "expires" hint, and success gives the same staged object.
- **carriedInput.** The rules are the same: the nearest authentic record; a chain that cannot be followed stops the walk with its hint; a null range becomes `[{sha: M, trust: null}]`; equality depends on the digest only.
- **Hint precedence.** decide uses `hint` only when there is no other cause. That happens only when `carried` is null.
  - Old: `head hint || 'no record'`, but the chain-failure text overwrote both.
  - New: `head hint || record hint`.
  - The two differ in exactly one case (n7-1). In that case the reason text changes and the action and trust do not.
  - The old code also set the hint to 'no record...' even when a record was found. That value was dead, because carried then always sets a cause or records.
- **Clearing-note condition.** Unchanged: restage, owner-merge trust, not the inherited reason, and the walk returns true.

## Round 6 corrections verified

- **M6-1:**
  - the regex now uses `{2}`/`{4}` quantifiers (tests/main-restage.test.cjs:2037);
  - `evaluate` is below the cognitive-complexity limit;
  - no lint exception was added; ESLint reports 0 messages.
- **m6-1:**
  - `clearsViolation` (:560-574) returns false at any authentic record with `trust === 'owner-merge'` (:566), whatever its basis, and true at a violation record or a violation merge;
  - a new test covers V <- S (staged-head owner record) <- M (drift) and expects no note; the mutant with the old rule is killed;
  - the guide (SITE-STAGING.md:757-760) and the AC04 text now say "newest owner-trust record (restaged, staged-head or carried)" and "a lookup error means no note";
  - this agrees with the model: a staged-head owner record covers history before its merge-base, and a carried owner record bottoms out in a restaged or staged-head owner record (rangeTrust gives owner-merge only from an owner-merge source with a clean range);
  - this also removes most of the walk's REST cost: it now stops at the nearest owner record, and under D-1 that is usually the parent's record.
- **m6-2:**
  - outcome() at :827-838 sets `notify: !mainMoved` on a cancelled decide;
  - status-close comments when `outcome.notify===true` (site-main-restage.yml:841);
  - after main moved, the text no longer suggests a dispatch, which would be refused;
  - the guide's superseded row (:745) documents both cases, and the AC text says "a cancelled decision is neutral and comments while its commit is still main";
  - `notify` is set only in this branch: a superseded decision from evaluate has no `notify`, so the quiet supersession is unchanged;
  - tested, with the wiring checked as text, and the mutants are killed.
- **n6-1:**
  - the "every lookup fails" test now uses no records and a throwing PR lookup, and also a throwing record index plus getBranch; the catch mutants are killed;
  - the AC text now lists the specific lookups ("range, merge-base, trust, chain or record").
- **n6-2:**
  - the strip of the clearing note from the cause is asserted (`text.split(clearsNote).length === 1`);
  - a dispatch of a violation M with an earlier violation behind it is tested (trust violation, no note).
- **n6-3:** the unresolved reason now ends "restaged instead of recording".
- **n6-4:** unchanged. It errs red and is harmless.

## Findings

### Nits

**n7-1. The split changes hint precedence in one case, which changes the reason text only.**

- Location: tools/staging/main-restage.cjs:695 (`hint: fromHead.hint || fromRecord.hint`).
- Case: H's staged-head evidence expires within the margin and the nearest record's chain also cannot be followed.
- Probe:
  - 05fe4446 gives "the record chain of cccccccccccc cannot be followed (bound or staging evidence lifetime)";
  - a02912c1 gives "the staged head evidence expires within the margin".
- Impact: both decisions are restage with trust owner-merge, and both reasons are true causes. There is no safety or eligibility effect. The task said the split should keep behaviour the same, so this is noted for completeness.
- Treatment: none required. Optionally pin the chosen precedence with a test, or prefer the record hint when it is a chain failure.

**n7-2. An owner dispatch no longer runs the superseded check.**

- Location: tools/staging/main-restage.cjs:668-682. `force` returns before `supersededBy`. In the old code, the record index and the tip walk ran before the dispatch return.
- Mechanism:
  - resolve still refuses a dispatch unless main is the target (review-flow.cjs `mainController`), so the gap is only the window between resolve and decide;
  - if a newer main gets an attested record in that window, the dispatch now builds and runs the staging checks instead of ending superseded at decide;
  - publish (:437), deploy-lock (:501) and promote (:541) refuse through `mainCurrent`, none of them is in RESTAGE_GATES, and no record job runs without promotion;
  - the result is therefore the neutral "main moved" supersession: no record, no deploy, nothing red;
  - the cost is one wasted restage build in a rare race. This is the intended consequence of "a dispatch builds no lookup it can fail on" (commit message), but neither the guide nor the AC says that a dispatch skips the newer-record check.
- Treatment: optional. Add a clause to the guide's restage/superseded rows, or none at all.

### Observation (not a finding)

When the decide concurrency group cancels an older queued decide for a still-current M, the run now also comments "cancelled ... dispatch if no other run follows". A newer run for the same commit then decides, perhaps quietly. This adds a little noise and may prompt a harmless extra dispatch. The guide documents it, and it is the trade-off the m6-2 treatment chose.

## Whole-PR safety properties (rechecked)

- **Production never publishes beyond an attested owner-trust record.** staging-policy.cjs, `acceptedFromRecord`, the reader job tables and production eligibility are untouched by the delta. The delta changes only decision gathering (with the same decisions), dispatch ordering, disclosure text and status comments. Holds.
- **No fail-open path.**
  - The new dispatch catch covers only the clearing note, and the dispatch always restages through the full job table with M's own trust: a violation M stays `violation`, which is tested and its mutant killed.
  - On the non-dispatch path, every lookup in recordIndex, supersededBy, rangeInputs, stagedHeadInput and carriedInput still throws and fails decide red.
  - `clearsViolation` can only add text.
  - Holds.
- **No green record that production refuses.** The writer and reader tables and the staged-head predicate are unchanged. The new tests pin every row of the job table for writer and production, including skipped rows, plus the run id, attempt and triggering actor. Holds.
- **No real failure shown neutral.** Holds, except for the documented cancellations: a cancelled decide is neutral, comments while M is current and is now in the guide; a cancelled-before-start decide stays red (n6-4).
- **No violation laundered silently.**
  - The clearing note now appears only when no owner-trust record lies between M and the violation.
  - An inherited violation always shows the clearance sentence through `inheritedReason`, independent of the walk.
  - A violation merge is always loud.
  - Holds. The walk is best-effort and bounded to 50 commits, as documented.

## Limits

- No live GitHub Actions run.
- I did not observe that a timeout reports `cancelled`, nor the behaviour of the decide concurrency queue.
- No actionlint run.
- The full Basic (`tools/quality/local.cjs`) was not run. The lint conclusion rests on ESLint with the scanner's config and flags reporting 0 messages.
- Review supplies no owner or release approval.
