# PR 241 code review, round 8 (final delta)

- Repository: oborskyivitalii/oborskyivitalii, branch work/issue-221-drift
- Candidate head: d99ab4c12829d70a8b77d52634b9ffa8b045b99e; merge-base 26afbf031b8a7dc401669429b29adce33c96612a
- Delta reviewed: a02912c1..d99ab4c1. The only source change is fix commit b5e4fc2f. It touches:
  - tools/staging/main-restage.cjs: the clearing walk, and the comment in `outcome`;
  - tests/main-restage.test.cjs: 4 new tests and 2 new asserts;
  - .github/workflows/site-main-restage.yml: a comment only;
  - guides/SITE-STAGING.md: one clause;
  - .github/acceptance/issue-221.json: AC04 wording;
  - review/issue-221/2026-12-01-ac04-drift-plan.md: a deviation entry.

  The other commits are review records, the guide-evidence rebind and RI regeneration.
- Prompts (Git blobs at head): agents/reviewers/README.md 68796daa, agents/reviewers/code-review.md 2363340a, guides/CODE-STYLE.md 84296fe5
- Prior report: review/issue-221/ac04b-round7/code.md at 7dd36638. I used it only for finding IDs and the baseline.
- Reviewer: fresh nonauthor Code Reviewer. I read no peer output from round 8.

## Verdict

**Accept. No blockers and no major findings. One minor finding (m8-1) and one nit (n8-1). Neither affects safety.**

- **The fix is correct for the case it targets (F7-1).** A listed owner record that no longer authenticates may have cleared older history. The walk now stops there, so it makes no false clearing claim.
- **m8-1. The stop comes one check too early.** It runs before the entry's own `mergeTrust` check. So when the listed record that does not authenticate belongs to the violation merge itself, the note that the old code printed is lost. Probed (see below).
- **Only disclosure text changes.** The fix can only remove the note. It cannot change an action, a trust value or eligibility.

## Checks run

Detached worktree /tmp/r8-wt at d99ab4c1, removed afterwards. The GIT_CONFIG_* and GIT_ASKPASS variables were unset for every run. I symlinked the quality and publishing toolchain node_modules from the main clone.

Without the publishing node_modules, one acceptance test fails with a TypeError: delivery-admission "protected workflow guide admission binds the in-tree review record...". That test passes in the main clone at the same head and passes in the worktree once the symlink is added. It is a worktree artifact, not a candidate defect.

**Test suites:**
- tests/main-restage.test.cjs: 65/65 pass.
- tests/staging.test.cjs: 19/19.
- tests/content-baseline.test.cjs: 15/15.
- tests/review-flow.test.cjs: 21/21.
- tests/test_issue221_acceptance.py: 8/8.

**ESLint**, with Basic's config and flags: `tools/quality/toolchain/node_modules/.bin/eslint --config tools/quality/eslint.config.cjs --no-ignore --no-inline-config <files> --format json`.
- It ran over all 16 JS files that differ between 26afbf03 and d99ab4c1.
- Result: 0 messages, so no errors and no complexity warnings.

**Prettier** (tools/quality/prettier.config.json):
- Clean: tools/staging/main-restage.cjs, tests/main-restage.test.cjs, .github/workflows/site-main-restage.yml and .github/acceptance/issue-221.json.
- Flagged: guides/SITE-STAGING.md. It was already unformatted at 26afbf03 and at a02912c1. Markdown and guides/ are outside the formatter scope (tools/quality/format-scope.json: roots site/, tools/, tests/, .github/, .devcontainer/; languages js, css, html, py, json, yaml). This is not a gate.

**Equivalence check:**
- The new test file run against the a02912c1 source: only test 63 fails ("clearing walk ... an unauthenticated record stops it"). This is expected, because the other new tests fill gaps against unchanged behaviour.
- The a02912c1 test file run against the new source: 61/61 pass, so there is no regression.

**Mutants of the new line (main-restage.cjs:569)**, run against the full suite:

| Mutant | Result |
| --- | --- |
| remove the stop | killed (test 63) |
| the stop returns true | killed (test 63) |
| stop at an unlisted entry instead | killed (tests 50, 63) |
| move the stop after the `mergeTrust` check | **survives** (see m8-1) |

**Not done:**
- no live Actions run;
- no actionlint;
- no full `tools/quality/local.cjs`.

## Delta inspection

**`clearsViolation` (main-restage.cjs:560-578):**
- `listed && !value` returns false. `authenticateEligibility` swallows the errors of each candidate and returns `choose([])`, which is falsy. So "listed, but not authentic" lands on this line, and an error in the index or candidate lookup still lands in the catch, which also returns false.
- No call or trust check is added before the stop, and the memoised `authentic` is reused. The REST cost is the same or lower.
- The comment states the intent (CS05).

**Tests:**
- WB7-2 tests supersession by a newer record that is listed but does not authenticate.
- WB7-5/F7-1 tests a violation four first-parents back and the stop at an unauthenticated listed P2.
- WB7-3 pins the `loud` condition and the needs of status-close as text.
- WB7-4 tests production reading another PR's staged head through a carry. It also asserts `testedSource` and `stagingTree`.
- The tests restore the stubs they replace (`admission.stagingEvidence` in `finally`).

**Wording:**
- The AC04 dispatch claim now says "range, merge-base, range-trust, chain or record lookup of the decision fails (resolving M itself can still fail it)". This matches the code: `sha(merge.main)` runs before the force return.
- The workflow and outcome comments and the guide's "quiet (except a cancelled decision ...)" match `outcome()` and `loud`.
- The plan's deviation entry for terminal status is accurate.

## Findings

### Minor

**m8-1. The new stop runs before the entry's own merge-trust check, so it drops a correct note that the old code printed.**

- Location: tools/staging/main-restage.cjs:569. The stop comes before `mergeTrust(...) === 'violation'` at :572.
- Mechanism:
  - Take an entry with a listed record that does not authenticate, for example because its staging-evidence lifetime has passed or its attestation is unavailable. If that entry is itself a violation merge V, its own record cannot have cleared its own violation.
  - Any owner-trust restage between V and M would already have stopped the walk earlier.
  - So the old code was right to report that M clears V. The new code returns false first.
- Probe, against the test helpers. History M <- V <- L. V is an auto-merge (violation) PR, and V's record (run 70) is listed but every attestation fails.
  - Bootstrap case, where no record authenticates within the walk:
    - d99ab4c1: "no record to carry (bootstrap, or none within the walk)"
    - a02912c1: "...; this restage clears an earlier owner-merge violation"
  - Carry case, where L authenticates and the range is [V, M]: both heads give "inherited owner-merge violation; the restage clears it" through `inheritedReason`. So the loss is limited to the case where V lies outside the decision's range, mainly bootstrap or no record within the walk.
- Impact:
  - The disclosure is best-effort, as documented.
  - The restage still comments with its cause.
  - V was loud when it merged.
  - Its record is never production-eligible.
  - There is no effect on safety or eligibility. But the AC04 claim "any owner-trust restage that clears an earlier violation says so (a best-effort walk...)" is now a little weaker than it needs to be. This is a regression introduced by this delta.
- Treatment: move `if (listed && !value) return false;` below the `mergeTrust` check, so the walk checks an entry's own merge trust before stopping at its record that does not authenticate. Add a fixture with V listed but not authenticating and no other record, which expects the note.
  - This mutant passes the current suite (65/65).
  - It still refuses the F7-1 false claim, because P2's own merge is owner, so the walk stops there.

### Nit

**n8-1. The guide does not name the new stopping condition.**

- Location: guides/SITE-STAGING.md:757-760 says the walk goes "back to the newest owner-trust record (restaged, staged-head or carried), within 50 commits, and a lookup error means no note".
- Mechanism: a listed record that does not authenticate is neither an owner-trust record nor a lookup error, yet the walk now stops there without a note. The AC04 text is equally silent. A reader would expect the walk to go past such a record.
- Treatment: optional. Add "or a listed record that does not authenticate" to the guide sentence. If m8-1 is applied, the guide wording is otherwise unaffected.

## Round 7 findings

- **n7-1** (hint precedence) and **n7-2** (a dispatch skips the superseded check): both were accepted unchanged in the round 7 record. The reasoning in the record matches the code. No change is needed.

## Whole-PR safety properties (rechecked at d99ab4c1)

- **Production never publishes beyond an attested owner-trust record.** The delta changes no production or reader code: tools/release/staging-policy.cjs, the reader job tables and `acceptedFromRecord` are untouched. WB7-4 adds coverage that a carried record rooted at another PR's staged head reads that PR's evidence. Holds.
- **No fail-open path.**
  - The new line can only return false, so it can only remove the note.
  - All decision lookups on the non-dispatch path still throw, and decide goes red.
  - The dispatch path still restages with M's own trust.
  - Holds.
- **No green record that production refuses.** The writer, the reader tables and the staged-head predicate are unchanged. Holds.
- **No real failure shown as neutral, except the documented cancellations.** `outcome()` is unchanged apart from its comment. A cancelled decide is neutral, and it comments while M is still main. A run cancelled before decide stays red. Holds.
- **No silent violation clearing.**
  - A violation merge is always loud.
  - An inherited violation in range always shows the clearance through `inheritedReason`, independent of the walk.
  - The walk now makes fewer false claims (F7-1).
  - m8-1 is a missed true note in an out-of-range bootstrap case: it is a gap in a best-effort disclosure, not a silent clearing of an in-range violation.
  - Holds, with m8-1 noted.

## Limits

- No live GitHub Actions run.
- No actionlint run.
- The full Basic (`tools/quality/local.cjs`) was not run. The lint conclusion rests on ESLint with Basic's config and flags reporting 0 messages.
- The probes used the repository's own test stubs, not real attestations.
- Review supplies no owner or release approval.
