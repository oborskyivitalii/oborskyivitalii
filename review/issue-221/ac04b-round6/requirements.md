# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 6 (delta)

- Role: Requirements & Acceptance Reviewer (agents/reviewers/requirements-acceptance.md, common contract agents/reviewers/README.md, both read at head).
- Candidate: Draft PR 241, branch `work/issue-221-drift`, head `05fe444644f9f76f4d5fc7680a159538e47ed46e`. PR API: head 05fe4446, base 26afbf03, draft, open, mergeable_state `blocked`. Merge-base `26afbf031b8a7dc401669429b29adce33c96612a`.
- Delta: `09e5688a..05fe4446`. Fix commit `20d29bf6`. The rest of the delta is record-keeping: `46ae8720` pins the reports, `83712b27` writes the round record, `17ccaafe` rebinds the guide record, and `6fe660bc`/`05fe4446` regenerate RI.
- Sources:
  - round 5 Requirements report and Code report at `46ae8720:review/issue-221/ac04b-round5/`;
  - the "Round 5" section of the round record;
  - `git diff 09e5688a..05fe4446` (main-restage.cjs, tests, acceptance JSON, guide, plan, guide record);
  - `.github/workflows/site-main-restage.yml`;
  - PR body (REST GET);
  - issue comment 7316810619 (REST GET).
- Isolation: fresh launch, no author conversation. `git worktree list` showed peer worktrees (for example /tmp/wbqa6); I did not open them. I made no commits and no GitHub writes. All runs, probes and mutations ran in my own worktree `/tmp/r6req` (detached 05fe4446), which I removed afterwards. GIT_CONFIG_* and GIT_ASKPASS were unset.
- Limits:
  - I did not see the owner's project-thread decision card, so I rely on the repository texts that report it.
  - Not run: CI, the full node suite, or live DRIFT-RUN behaviour.
  - Of the targeted suites the PR body lists, I did not run auto-stage, content-delivery, delivery-admission or delivery-observation.

## 1. Verdict

**Pass with minor findings: 0 blocking, 0 major, 2 minor, 3 nits.**

- All round 5 dispositions hold at head.
- R5-M1 is fixed: an owner dispatch now returns before any range, merge-base, trust or chain lookup.
- The silent-clearing major (Code M5-1 / E5-1) is fixed with a best-effort disclosure walk.
- The RESIDUAL gate, the guide and the plan list the chain-bound restage and the wider refused-identical-tree limitation.
- The owner's 2026-12-01 acceptance (an equal-output owner merge that would inherit a violation restages) is recorded the same way everywhere. The other equal-output restages and the identical-tree limitation are left open for the owner in RESIDUAL.

**Ready to leave Draft from a requirements view: yes.** The two minor findings are claim accuracy and an undocumented quiet outcome. They can be fixed in a small text-and-test follow-up, or accepted and recorded. Neither blocks REVIEW.

Leaving Draft does not satisfy the remaining human gates: REVIEW acceptance across all four round 6 roles, then RULESET, DRIFT-RUN and RESIDUAL.

## 2. Findings

### Minor

**R6-m1. "An owner dispatch restages even when every lookup fails" (and "before any lookup") overstates the fix.**
- Location:
  - `.github/acceptance/issue-221.json:31` (DRIFT scope: "an owner dispatch restages even when every lookup fails");
  - `tests/main-restage.test.cjs:1935` (test title "even when every lookup fails");
  - issue comment 7316810619 ("An owner dispatch restages again before any lookup, as D-7 requires").
- Mechanism: in `evaluate`, three lookups still run before `if (force)` at `tools/staging/main-restage.cjs:578`:
  - `recordIndex` (`:535`, listWorkflowRuns, artifacts, job tables);
  - `getBranch` (`:546`);
  - the supersession walk (`firstParents` plus `authentic` attestation checks, `:547-552`).
- Observed with probes (temporary test file, deleted):
  - `force:true` with `listWorkflowRuns` throwing gives **THREW API 502 runs**;
  - `force:true` with `getBranch` throwing gives **THREW API 502 branch**.
  - The committed test fails only `git.mergeBase`, `git.firstParentRange` and `listPullRequestsAssociatedWithCommit`.
- The round record's own wording is accurate: "returns a restage before any range, merge-base or chain lookup". Keeping the supersession check before the dispatch is reasonable, because a dispatch for an overtaken main should not restage, and failing closed there is safe. So this is a claim defect, not a D-7 regression of the kind R5-M1 described.
- Treatment: narrow the DRIFT scope and the test title. Suggested wording: "an owner dispatch restages even when every range, merge-base, trust and chain lookup fails; only the record index and the supersession check run first". Correct the issue comment in the next status comment rather than editing it.

**R6-m2. A timed-out decide on current main now ends neutral and quiet. The guide does not say so.**
- Location:
  - `tools/staging/main-restage.cjs:797-808` (`!action && gates.decide === 'cancelled'` returns `superseded`, neutral);
  - the workflow comment rule at `.github/workflows/site-main-restage.yml:839-842` (only `restaged`, `failed` or a violation comments);
  - `guides/SITE-STAGING.md:745` (the superseded row) and `:767-771` ("a failure ... comments on the PR and its owning issue").
- Mechanism: `needs.decide.result` is `cancelled` in two cases:
  - the per-M concurrency group dropped a queued decide, which is the case the disposition E5-3 / n5-1 describes;
  - the decide hit its 20-minute `timeout-minutes` (`:155`).

  The code's own reason text names both cases ("or it timed out"), and `mainMoved` is not consulted. Probe: `outcome({action:'', mainMoved:false, gates:{decide:'cancelled'}})` gives `{action:'superseded', ...}` with conclusion `neutral`, so nothing is posted for an owner merge.

  Before `20d29bf6` this path was a red failure that commented. Now a drifted owner merge whose decision timed out gets no record and no comment. Production for M fails closed, but the owner is not told that a D-7 dispatch is needed. `clearsViolation` adds up to 50 × (associated-PR list, PR get, timeline) API calls to every owner restage decision, which makes a timeout somewhat more likely.

  The round record mentions only the group cancellation. Neither the guide's decision table nor its quiet/loud sentence covers this outcome.
- Treatment, one of the following, recorded in the round record:
  - make a cancelled decide loud (comment, still neutral) when `mainMoved` is false;
  - otherwise add the case to the guide's superseded row ("or the decision was cancelled by a newer run for the same commit or timed out; dispatch if no run follows") and to the PR's known open items for DRIFT-RUN.

### Nits (test gaps; no defect observed in today's code)

- **n6-1 (mutation M1, survives).** `if (value && value.basis === 'restaged' && value.trust === 'owner-merge') return false;` becomes `if (value && value.trust === 'owner-merge') return false;` (`main-restage.cjs:566`). The guide says the walk stops at the newest *restaged* owner record (`SITE-STAGING.md:758-759`). A staged-head owner record (residual m-8) sitting above a violation would silently stop the disclosure. Add a fixture with a staged-head or carried owner record between M and the violation.
- **n6-2 (mutations M7 and M4, survive).**
  - M7: the `catch` in `clearsViolation` (`:570`) returning `true` survives. Nothing checks that a lookup error leaves out the disclosure rather than inventing one.
  - M4: dropping `.replace('; ' + clearsNote, '')` in `statusText` (`:763`) survives, because the test matches only the start of the Cause line. The note would then be printed twice.
  - Treatment: assert the full status text, and add a test where the walk throws.
- **n6-3 (claim wording).** The guide (`SITE-STAGING.md:756-759`) and issue comment 7316810619 ("whatever caused the restage") present the disclosure as unconditional. The acceptance scope correctly says "best-effort". Lookup errors, or a violation more than 50 first parents back with no restaged owner record in between, give a clearing without the note. Optionally add "best effort" to the guide sentence.

Context only, not a finding: when I first ran the acceptance suite it ran at the same time as my mutation script, and 3 of 8 failed. That was caused by my scratch edits. Rerun on a clean worktree: **8 passed (116 s)**.

## 3. Round 5 dispositions verified at 05fe4446

| Round 5 item | Claimed disposition | Verified |
| --- | --- | --- |
| R5-M1, Code m5-1 (dispatch fails on a lookup) | Restage before any range, merge-base or chain lookup; clearing note best-effort in a catch | **Holds** as worded in the round record (`:572-583`). The test passes with git and API lookups throwing. The record index, branch and supersession lookups still precede it (R6-m1 is about the claim wording only). |
| Code M5-1, E5-1 (silent clearing; "fails closed" text) | Best-effort first-parent walk to the newest restaged owner record (within 50); note appended to any owner-trust restage; status keeps the cause and adds the clearance sentence; "fails closed" removed | **Holds.** `clearsViolation` (`:556-575`) runs for drift, unresolved, build-failed, evidence, bootstrap and dispatch causes. The inherited reason is not duplicated (`:671-677`). `unresolvedReason` is reworded (`:150-151`). Mutations killed: no mergeTrust in walk (M2), no record-violation check (M6), note not appended (M8). Gaps: n6-1, n6-2. |
| R5-m1 (null carried range reported as drift) | Unresolved, not drift | **Holds.** `equal` no longer includes `range !== null` (`:648-654`). Re-adding it (M9) is **killed**. |
| R5-m2 (carried direct-push reason untested) | Asserted | **Holds** (test "carried reasons", reason equals `unresolvedReason`). |
| R5-m3 (chain bound missing from RESIDUAL) | Listed in guide, plan and RESIDUAL | **Holds**: `SITE-STAGING.md:764-765`, plan `:609`, `issue-221.json` RESIDUAL, PR body known open items. |
| R5-m4 (guide record rationale) | Updated | **Holds**: `workflow-guide-evidence.json` rationale says "that merge commit is never eligible ... (its changes can be, through a later owner-staged main)". `reviewer_execution` adds round 5 and says round 6 covers the text after it (accurate). `node tools/dev/cli.cjs check` passes. |
| E5-2 (refused identical-tree staging) | Limitation widened | **Holds** in guide (`:775-780`), plan deviation bullet, RESIDUAL and PR body. Consistent with the WB5-1 fixture, which shows production refusing a staging triggered by `someone-else`. |
| E5-3, Code n5-1 (cancelled/failed decide) | Group-cancelled decide neutral and quiet; failed decide reads "decision failed" | **Holds as code**, and the mutation that turns neutral into failure (M5) is **killed**. Broader than the disposition says: it also covers a decide timeout (R6-m2). |
| WB5-1..7 | Tests added | Present and passing. I did not mutate them separately. |
| Requirements nit (outcome comment) | Lists decide | **Holds** (`:792`). |
| Requirements n-2 (test-profile counts) | Body says unchanged at 26afbf03 | **Holds.** |
| Accepted, not changed (n5-2..4, WB5-8) | — | Reasonable. n5-3 is now partly superseded by R6-m2. |

Owner acceptance: the guide (`:752-756`), plan (`:600-604`), RESIDUAL parenthesis and PR body all say the inherited-violation restage was accepted on 2026-12-01 as an exception to the literal D-2/D-7, and none of them extends that acceptance to the other equal-output restages. The extension of clearing to drift, dispatch and other owner-trust restages is not a new deviation: plan `:132` and `:175` already say a restaged owner-trust merge clears earlier taint. RESIDUAL leaves to the owner m-8, the bootstrap, evidence-lifetime, chain-bound and direct-push restages, and the refused-identical-tree limitation.

## 4. Intent / AC → check or gate → observed (at 05fe4446)

| Element | Check / gate | Observed |
| --- | --- | --- |
| D-1 eligibility and carry | DRIFT; DRIFT-RUN | Fixtures pass; live run pending. |
| D-2 equal output quiet | DRIFT; RESIDUAL | Holds. Equal-output exceptions: inherited (owner-accepted); bootstrap, evidence lifetime, chain bound and direct push (open in RESIDUAL). |
| D-4 violation restages, own reason, never eligible; clearing visible | DRIFT | Holds. Disclosure is best effort (n6-3). |
| D-7 one owner dispatch | DRIFT | Holds after the supersession check. Claim overstated (R6-m1). A timed-out decide is quiet (R6-m2). |
| Merge-base binding | BASE | `test_base_binding` passes (in the 8/8). |
| Acceptance | `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 8 passed (116 s, clean worktree). |
| Targeted node suites | main-restage, staging, review-flow, content-baseline, release-controller | 145/145 (57+19+21+15+33; matches the PR body). |
| Repository check | `node tools/dev/cli.cjs check` | pass. |
| PR body | REST | Accurate: head, counts, round 5 table, open items with chain bound and refused staging, "Round 6: next". It does not mention the cancelled-decide outcome (R6-m2). |
| Issue comment 7316810619 | REST | Accurate except "before any lookup" (R6-m1) and "whatever caused the restage" (n6-3). |
| REVIEW, RULESET, DRIFT-RUN, RESIDUAL | human gates | Pending. |

## 5. Unresolved items and next gate

- R6-m1 and R6-m2: fix the wording or guide (and optionally make a cancelled decide loud when main has not moved), or record them as accepted in the round record. A text-only fix needs no further independent round beyond confirming the text. A code change to the loudness rule should get a small delta check.
- n6-1 and n6-2: white-box test additions; optional.
- Owner at AC04 closure (RESIDUAL): m-8, the four equal-output restages beyond D-7, and the refused-identical-tree limitation.
- Order: REVIEW (round 6 roles) → leave Draft → RULESET → DRIFT-RUN → RESIDUAL.

## 6. Commands

- `git worktree add --detach /tmp/r6req 05fe4446`; symlinked toolchain `node_modules` and `venv`; unset GIT_CONFIG_COUNT/KEY_*/VALUE_* and GIT_ASKPASS.
- `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs tests/release-controller.test.cjs` → 145 pass.
- `node tools/dev/cli.cjs check` → pass.
- `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` → 8 passed (clean rerun).
- Probes (temporary copy of the test file, deleted):
  - force with listWorkflowRuns throwing → throws;
  - force with getBranch throwing → throws;
  - cancelled decide with main not moved → superseded, neutral.
- Mutations against `tests/main-restage.test.cjs` (single replacement, run, restore):
  - killed: M2, M5, M6, M8, M9;
  - survived: M1 (stop at any owner record), M4 (Cause strip), M7 (catch returns true), M10 (`!head.parents[0]` guard; near-equivalent).
- REST: `gh api repos/oborskyivitalii/oborskyivitalii/pulls/241`, `.../issues/comments/7316810619`.
- Worktree removed and pruned; main clone `git status` clean.
