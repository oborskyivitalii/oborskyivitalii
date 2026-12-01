# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 7 (delta)

- Role: Requirements & Acceptance Reviewer. I followed `agents/reviewers/requirements-acceptance.md` and the common contract `agents/reviewers/README.md`, both read at head.
- Candidate:
  - Draft PR 241, branch `work/issue-221-drift`, head `a02912c198969adddaceb3124fb9c6f7057e5d44`.
  - PR API (REST GET): head a02912c1, base 26afbf03, draft, open, mergeable_state `blocked`.
  - Merge-base `26afbf031b8a7dc401669429b29adce33c96612a`.
- Delta: `05fe4446..a02912c1`.
  - The fix commit is `3bed3a39`.
  - The other commits only keep records: `3072b598` and `a02912c1` regenerate RI, `05fe79fe` pins the round 6 reports, `6e552366` writes the round 6 record, and `764f1258` rebinds the guide record.
- Sources I read:
  - the round 6 Requirements report at `05fe79fe:review/issue-221/ac04b-round6/requirements.md`;
  - the "Round 6" section of `review/issue-221/2026-12-01-ac04b-review-rounds.md`;
  - `git diff 05fe4446..a02912c1`, covering `main-restage.cjs`, the tests, the workflow, the acceptance JSON, the guide and the guide record;
  - the plan's "Implementation deviations" section and §7;
  - `review-flow.cjs mainController`;
  - the PR body and issue comment 7318215831, both by REST GET.
- Isolation:
  - This was a fresh launch with no author conversation.
  - I did not read peer round 7 outputs. One slip: a single `ls` listed the top-level file names of the peer worktree `/tmp/wbqa7`, while I was looking for the toolchain location. I opened no files there, and it exposed no review content.
  - I made no commits and no GitHub writes.
  - All checks ran in my own worktree, `/tmp/r7req` (detached a02912c1), which I have removed and pruned. The main clone's `git status` is clean.
  - GIT_CONFIG_* and GIT_ASKPASS were unset for every run.
- Limits:
  - I did not see the owner's decision card. I rely on the repository texts that report it.
  - Not run: CI, the full node suite, the auto-stage, content-delivery, delivery-admission and delivery-observation suites, and live DRIFT-RUN behaviour.

## 1. Verdict

**Pass: 0 blocking, 0 major, 1 minor, 3 nits.**

- Every round 6 disposition I checked holds at a02912c1.
- Both round 6 Requirements minors are fixed in the code:
  - R6-m1: the dispatch path in `evaluate` now runs only the record index and the clearing walk, inside a catch.
  - R6-m2: a cancelled decide on current main now comments.
- The owner's 2026-12-01 acceptance covers only the inherited-violation equal-output restage. It is recorded the same way in the guide, the plan deviation, the RESIDUAL parenthesis and the PR body. Everything else stays open in RESIDUAL: m-8, staged-head after a violation, the bootstrap, evidence-lifetime, chain-bound and direct-push restages, and the refused identical-tree limitation.

**Ready to leave Draft from a requirements view: yes.** The findings below are claim wording and stale comments. None of them blocks REVIEW. They can be fixed in a text-only follow-up or accepted in the round record.

Leaving Draft is not acceptance. These gates remain, in order:

1. REVIEW acceptance across all four round 7 roles.
2. RULESET (the owner turns strict off).
3. DRIFT-RUN.
4. RESIDUAL (the owner decides at AC04 closure).

## 2. Findings

### Minor

**R7-m1. "A dispatch has no lookup that can fail it" claims more than the code does. The evaluate-level claim holds.**

- Locations:
  - issue comment 7318215831 ("A dispatch has no lookup that can fail it");
  - `.github/acceptance/issue-221.json:31` ("an owner dispatch restages even when every range, merge-base, trust, chain or record lookup fails");
  - round record `:153` ("the claim names the range, merge-base, trust, chain and record lookups").
- What happens: inside `evaluate` the claim is true. The `force` branch (`tools/staging/main-restage.cjs`, the `if (force)` block in `evaluate`) only calls `sha()` and then, inside try/catch, `evaluationContext` + `clearsViolation`. `getBranch` and the supersession walk no longer run on a dispatch.
- But the workflow does API work before `evaluate` on a dispatch, and any failure there fails the run:
  - the `resolve` job: `getBranch`, `listPullRequestsAssociatedWithCommit` and `resolveMerge`, which includes M's own owner-trust timeline (`.github/workflows/site-main-restage.yml:65-71`);
  - the `decide` job: `git fetch` and `commitInfo` (`:192`, `:208`).
- Failing closed there is correct. M's PR, tree and trust are needed, and D-7 keeps M's own trust. So this is a claim defect, not a D-7 regression.
- The word "trust" in the AC sentence is ambiguous. It is true of range trust (`mergeTrust` in the walk) and false of M's own trust, which is resolved before `evaluate`.
- Mutation check: removing the try/catch around the dispatch's walk fails the suite.
- Treatment:
  - In the next status comment, say "within the decision, a dispatch has no lookup that can fail it; M's own PR, tree and trust must still resolve".
  - Optionally change "trust" to "range-trust" in the AC sentence.

### Nits

- **R7-n1. The guide and a workflow comment still describe every supersession as quiet.**
  - `guides/SITE-STAGING.md:768-770` says "A record or supersession is quiet; a restage …, a failure or an owner-merge violation comments". It does not mention the new exception, which the superseded row at `:745` does state: a cancelled decision on a commit that is still main comments.
  - `.github/workflows/site-main-restage.yml:840` says "A supersession is quiet unless the merge itself was a violation", right above the line that adds `outcome.notify===true`.
  - Treatment: add "(except a cancelled decision on current main)" in both places.
- **R7-n2. The round record says the moved-main text "names the newer run". It does not.**
  - Location: round record `:155`.
  - The code text is "the decision was cancelled after main moved; the newer main is decided by its own run". It names no run, SHA or link. The text itself is accurate and no longer suggests a dispatch. Only the disposition's wording claims too much.
  - Treatment: reword to "says the newer main is decided by its own run".
- **R7-n3. The plan's §7 terminal status is not matched in "Implementation deviations".**
  - Plan `review/issue-221/2026-12-01-ac04-drift-plan.md:147-156` says:
    - a cancelled run is a failure;
    - a superseded run comments.
  - The implementation does this instead:
    - a cancelled decide is neutral, and since 3bed3a39 it comments only while M is still main;
    - a supersession is quiet otherwise (round 2 E2-4, round 5 E5-3).
  - The deviations list at `:596` begins "differs from this plan in these places" but does not list these.
  - These are plan-review items (DL-05, N-09), not owner decisions D-1 to D-7, and the round record does name them, so the owner is not affected.
  - Treatment: optionally add one bullet to the deviations list.

### Examined, no finding

- **Dispatch no longer checks supersession inside `evaluate`.** This is safe:
  - `mainController` refuses a dispatch unless `main.commit.sha === target` (`tools/staging/review-flow.cjs:126-127`).
  - If main moves after `resolve`, publish and promote refuse through `mainCurrent` (`site-main-restage.yml:472`, `:528`, `:622`), and the run ends as neutral superseded.
- **The walk now stops at any owner-trust record (staged-head or carried, not only restaged).** This is consistent:
  - `decide` records staged-head or carried with owner trust only when the range or source holds no uncleared violation.
  - A staged-head record from a PR branched after a violation already made that violation's changes eligible. That is residual m-8, which is open in RESIDUAL.
  - The test with a staged-head owner record S between V and M kills the old behaviour (my mutation A, below).
  - The guide sentence now says "best-effort", names all three bases, gives the 50-commit bound and says a lookup error means no note. This answers round 6 n6-3.
- **Notify on cancel.** `notify: !mainMoved` is set only on the cancelled-decide branch. The workflow treats `notify===true` as loud, and the comment goes to both the PR and the owning issue.
  - A decide cancelled by its group (a newer queued run for the same M) also comments while M is main. The text covers that case ("a newer run for this commit decides it … dispatch if no other run follows"). This is acceptable noise that errs toward visible.
- **The renamed `unresolvedReason` ("restaged instead of recording")** is accurate for both the carried and the staged-head ranges.
- **WB6-3 and WB6-4 test additions.** Every row of the PR staging job table is now tested, with skipped rows inverted to success. The tests also cover the named attempt, the staging run id, and the triggering actor versus the run actor. They pass.

## 3. Round 6 dispositions verified at a02912c1

| Round 6 item | Claimed disposition | Verified |
| --- | --- | --- |
| Code M6-1 (ESLint: complexity, `no-regex-spaces`) | `evaluate` split into helpers; regex uses quantifiers; no exception | **Holds.** The helpers `evaluationContext`, `supersededBy`, `clearsViolation`, `rangeInputs`, `stagedHeadInput` and `carriedInput` are present. `eslint -c tools/quality/eslint.config.cjs` on every `.cjs/.js/.mjs` changed since the merge-base: exit 0, no output. The regex is `/\n {2}status-close:\n {4}needs:.../`. |
| R6-m1, WB6-2, F6-3, n6-1 (dispatch claim too broad) | Dispatch runs only the best-effort index and walk in a catch; claim names range, merge-base, trust, chain, record | **Holds within `evaluate`.** The test makes `listWorkflowRuns` and `getBranch` throw and still gets "owner dispatch retry". A violation dispatch gets no note and keeps trust `violation`. Workflow-level lookups still fail a dispatch (R7-m1, claim wording only). |
| m6-1, F6-1, WB6-6 (walk passed staged-head or carried owner records) | Walk stops at any owner-trust record; guide says so and calls the note best-effort | **Holds.** `clearsViolation` checks `value?.trust === 'owner-merge'`. Guide `:756-760` updated. Mutation A (stop only at restaged) is killed. |
| R6-m2, m6-2, F6-2, WB6-8 (timed-out decide quiet; moved-main hint) | Cancelled decide neutral, comments while M is main; moved-main text names the newer main | **Holds in code**, and both mutations B and E (`notify` forced) are killed. Guide row `:745` updated. The disposition's "names the newer run" is too strong (R7-n2), and the guide summary sentence and workflow comment are stale (R7-n1). |
| WB6-1, 5, 7, 9, 10, n6-1, n6-2 | Tests for the walk's catch, violation dispatch, "restage failed", wiring, the Cause line without the note, the reason wording | **Holds.** The tests exist and pass. Mutation D (the walk's catch returns true) is killed (2 failures). The full status text is asserted, including that `clearsNote` appears exactly once. |
| WB6-3, WB6-4 (job tables, staging run id, attempt, actor) | Tested against every row | **Holds.** Present and passing. I did not mutate them separately. |
| Accepted: Code n6-4, WB T8, Exploratory note on the refused staged head | Not changed | Reasonable. All err toward visibility or are already disclosed. |
| Guide record (`workflow-guide-evidence.json`) | `scope_sha256` rebound; `reviewer_execution` adds round 6 and says round 7 covers the text after it | **Holds.** The round 6 agent ids match the round record. `node tools/dev/cli.cjs check` passes (guide-review included). |

## 4. Intent / AC → check or gate → observed (at a02912c1)

| Element | Check / gate | Observed |
| --- | --- | --- |
| D-1 eligibility and carry | DRIFT; DRIFT-RUN | Fixtures pass. Live run pending. |
| D-2 equal output quiet | DRIFT; RESIDUAL | Holds. Equal-output exceptions: inherited is owner-accepted; bootstrap, evidence lifetime, chain bound and direct push are open in RESIDUAL. |
| D-4 violation restages, never eligible; clearing visible | DRIFT | Holds. The disclosure is best-effort and documented as such. |
| D-7 owner dispatch | DRIFT | Holds at `evaluate`. Resolve-time lookups still fail closed (R7-m1). A cancelled decide on current main is now loud. |
| Owner decision 2026-12-01 | RESIDUAL text, guide, plan, PR body | Consistent: the acceptance is limited to the inherited-violation restage, and the rest is in RESIDUAL. |
| Acceptance | `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` | 8 passed (103 s). |
| Targeted node suites | main-restage, staging, review-flow, content-baseline, release-controller | 149/149. main-restage has 61 tests, matching the PR body. |
| Repository check | `node tools/dev/cli.cjs check` | pass |
| ESLint | repository config on the PR's JS | clean (matches the PR body) |
| PR body | REST | Accurate: head a02912c1, counts, round 6 table, open items, "Round 7: next". |
| Issue comment 7318215831 | REST | Accurate, except "A dispatch has no lookup that can fail it" (R7-m1). |
| REVIEW, RULESET, DRIFT-RUN, RESIDUAL | human gates | Pending. |

## 5. Unresolved items and next gate

- **R7-m1, R7-n1, R7-n2, R7-n3:** these are text-only. Fix them, or accept them in the round record. A text-only fix needs no new independent round beyond confirming the text, though the guide record's `scope_sha256` must be rebound if `SITE-STAGING.md` changes.
- **Owner at AC04 closure (RESIDUAL):**
  - m-8;
  - staged-head after a violation;
  - the four equal-output restages beyond D-7;
  - the refused identical-tree limitation.
- **Order:** REVIEW (all round 7 roles) → leave Draft → RULESET → DRIFT-RUN → RESIDUAL.

## 6. Correction scope

- Rechecked:
  - the whole `3bed3a39` diff;
  - the dispatch path through the workflow's `resolve` and `decide` jobs;
  - the outcome/notify wiring;
  - the guide section and the AC04 JSON scope;
  - the RESIDUAL gate;
  - the plan deviations;
  - the PR body and the issue comment.
- Reused from round 6, for files unchanged in this delta: the `issue-221.json` RESIDUAL text and the plan, after confirming that neither changed in `05fe4446..a02912c1`.

## 7. Commands

- `git worktree add --detach /tmp/r7req a02912c1`. I symlinked `tools/quality/toolchain/{node_modules,venv}` and `tools/publishing/toolchain/node_modules` from the main clone, and unset GIT_CONFIG_* and GIT_ASKPASS.
- `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs tests/release-controller.test.cjs` → 149 pass, 0 fail.
- `node tools/dev/cli.cjs check` → pass.
- `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` → 8 passed.
- `eslint -c tools/quality/eslint.config.cjs` on the changed JS → exit 0.
- Mutations on `tools/staging/main-restage.cjs`, each a single replacement followed by a run of `tests/main-restage.test.cjs` and a restore. All were killed:
  - A: walk stops only at a restaged owner record → 1 failure;
  - B: `notify: true` → 1 failure;
  - C: no catch around the dispatch walk → 1 failure;
  - D: walk catch returns true → 2 failures;
  - E: `notify: false` → 1 failure.
- REST: `gh api repos/oborskyivitalii/oborskyivitalii/pulls/241` and `gh api repos/oborskyivitalii/oborskyivitalii/issues/comments/7318215831`.
- Cleanup: `git worktree remove --force /tmp/r7req`, then `git worktree prune`. The main clone is clean.
