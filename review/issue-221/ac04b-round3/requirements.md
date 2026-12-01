# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 3

- Role: Requirements & Acceptance Reviewer (agents/reviewers/requirements-acceptance.md), common contract agents/reviewers/README.md, both read at the candidate head.
- Candidate: Draft PR 241, branch `work/issue-221-drift`, head `a1f23c352b18a1947e04121d07294babb3620b91`. Base (merge-base with main): `6dbe29db084d729a61a049a8d5bd0e65e0514383`. Scope: `git diff 6dbe29db..a1f23c35` (34 files, +4758/-196).
- Sources read:
  - issue 221 body (AC04 section) and comments 7304245448 (owner decisions D-1 to D-7), 7308677347 (readers assignment), 7312309088 (round 3 start, D-5 counts, round 2 behaviour changes), all via REST GET;
  - PR 241 body via REST GET;
  - plan `review/issue-221/2026-12-01-ac04-drift-plan.md` (revisions 3 to 3.4);
  - round record `review/issue-221/2026-12-01-ac04b-review-rounds.md`;
  - round 2 Requirements report `git show b92bd430:review/issue-221/ac04b-round2/requirements.md`;
  - `.github/acceptance/issue-221.json`, `tests/test_issue221_acceptance.py`, `tests/main-restage.test.cjs`, and the changed tools, workflows and guides.
- Isolation: fresh launch. I did not read any other round 3 output, peer scratch notes or author conversation. I made no edits to the repository and wrote nothing to GitHub. All experiments ran in scratch worktrees `/tmp/r3req-wt` (head) and `/tmp/r3req-base` (base), and both are now removed. For those runs the toolchain `node_modules` was linked in, and the GIT_CONFIG_*/GIT_ASKPASS variables were unset.

## 1. Verdict

**Changes required. 1 blocking finding, 4 major, 8 minor.**

The core decision logic matches D-1, D-2, D-4 and D-7 with two exceptions:
- the round 2 inherited-violation restage (F-1);
- the content-baseline history reader the owner listed, which is still not adapted (F-3).

Most of the DRIFT and BASE text is proven by the selected tests. One clause of DRIFT is not, and it is the round 2 R2-M1 fix (B-1). Both of the round 2 behaviour changes behave as described. Their owner-decision framing and their evidence need correcting.

## 2. Findings

### Blocking

**B-1. The DRIFT clause on the waived-head production fallback is not proven by any selected test. The test named for it checks only source text.**
- Claim (`.github/acceptance/issue-221.json`, AC04 `automated_scope`): "production falls back to the record only on the typed tree-differs or waived-head errors". The round record's R2-M1 disposition says `verifyMerge` raises `MERGED_HEAD_UNSTAGED` and "production then reads the record". The PR body repeats it.
- Evidence:
  - `tests/main-restage.test.cjs:1352`, "production: a waived equal-output merge (identical tree, no staging run) reads its record (D-1)". It asserts only `admission.mergedUnstaged === 'MERGED_HEAD_UNSTAGED'` and two regexes over `staging-policy.cjs` source. No code path runs.
  - Mutation M1, `tools/staging/admission.cjs:338`: rethrow the original untyped error, which reverts the R2-M1 fix. The DRIFT selection plus content-baseline (88 tests) stays **green**.
  - Mutation M2, `admission.cjs:336`: drop the `'missing staging admission'` guard, so any `stagingEvidence` error falls back. Also **green**.
  - `main-restage.test.cjs:1062-1069`, "An identical tree takes the original path (no record is read)". This passes only because `github.rest.checks` is undefined in that fixture, so `stagingEvidence` throws a TypeError. Since round 2, an identical tree with no staging run *does* read the record, so this sub-assertion no longer describes the rule.
- The code itself is correct. In a scratch copy of the test at 986, I made the trees identical and returned no `Staging admission` checks. `policy.authenticate` then returned `derivation: 'eligible-main-record'` from a restage source (output `WAIVED-PATH-OK eligible-main-record restage`).
- AC impact: this is the D-1 obligation "a later merge whose public output is equal carries that eligibility forward", applied to production. That is the most common equal-output case (round 2 R2-M1). The acceptance text says the property is checked, but the check would pass with the fix removed. Partial evidence is never a pass.
- Treatment: add an executing fixture in the DRIFT selection: identical tree, no staging run, so record path, plus a non-"missing staging admission" error that does not fall back. Alternatively, qualify the DRIFT clause as "(waived-head fallback checked as text)". Rename or split the test at 1352, and fix the stale sub-assertion at 1062.

### Major

**F-1. The round 2 inherited-violation restage restages output-equal merges. That departs from the literal D-2 and D-7 text, and the issue comment calls it "within D-1 and D-4 as written". RESIDUAL does not tell the owner what the change really means.**
- Owner text (7304245448):
  - D-2: "If it differs, main is restaged automatically; **if equal, nothing runs**."
  - D-7: "**An output-equal drift does not restage.**"
  - D-4: only that the AC03 VIOLATION restage uses the same path with its own status reason.
- Code: in `tools/staging/main-restage.cjs:153-200` (`decide`), a clean owner merge M with `stagedHead.equal` or `carried.equal` returns `{action: 'restage', reason: 'inherited owner-merge violation; the restage clears it', trust: 'owner-merge'}` whenever its range or source is tainted. That is a staging deploy for an output-equal merge.
- Issue comment 7312309088: "Changes from round 2 that touch owner decisions, all within D-1 and D-4 as written". I do not find this in D-1 or D-4. It is an exception to D-2 and D-7.
- What the change effectively does:
  - With staged-head (H's staging already equals M's output), the extra restage adds no new byte evidence. Its only effect is to turn "violation" into "owner-merge" trust.
  - So the next owner merge of *any* PR, even a docs-only or repository-route one, makes the violation's changes production-eligible, with no owner review of them.
  - The plan (rev 3 §5, 3.2 §1) and the round 1 design kept the taint until a later merge was restaged because its own output differed.
- RESIDUAL now says: "an owner-merge violation merge itself never reaches production; production resumes at the next owner merge, which restages automatically". This is literally true of the merge commit X. It does not say that X's content ships with the next owner merge, whatever that merge touches.
- AC impact: this is owner-decision conformance for D-2, D-7 and AC03 TRUST. With manual production today it is harmless. It matters for AC05.
- Treatment, without changing the code:
  - restate RESIDUAL as an explicit exception to D-2 and D-7 ("output-equal owner merges after a violation restage, and the violation's changes become production-eligible with the next owner merge of any PR");
  - correct the issue comment's "within D-1 and D-4 as written";
  - have the owner accept or reject it at RESIDUAL.

  Alternatively, revert to the plan's rule: carried or staged-head records with violation trust, cleared only by a drift restage.

**F-3. `content-baseline.verifyHistory` / `authenticateHistory`, an AC04 site the owner listed, is not adapted, and the deviation is not recorded. Round 2 R2-m3 has no disposition.**
- The owner (7304245448) lists `content-baseline.verifyHistory` among the AC04 sites, and 7308677347 assigns the "content-baseline record readers" to PR B.
  - Plan 3.1 §6: "`content-baseline.verifyHistory` and `selectAccepted`: accept a carried or restaged record instead of equal trees".
  - Plan 3.4 M-4: "`inspect` and `verifyHistory` accept that proof shape".
- Code:
  - `authenticateHistory` (`tools/quality/content-baseline.cjs:392-445`) still calls `verifyMerge(..., parents[0])`. That call throws `MERGED_TREE_DIFFERS` before its repository branch, for any repository merge whose tree differs from its head.
  - `verifyHistory` (`:449-484`) still requires `tree(merge) == tree(second parent)` (lines 475-476).
  - Neither function is in the diff.
- After RULESET (strict off), any intervening repository PR merged behind main makes content-baseline reuse fall back to a platform build. This fails closed (`:626`), so it costs speed, not trust.
- The round 2 disposition list does not mention R2-m3. The round 1 claim "verifyHistory needs no change because it starts from M" is still the only rationale, and round 2 found it inaccurate.
- The plan 3.3 §6.6 summary line "no accepted record for <M>: platform build" is also absent. The existing observation text is generic.
- Treatment: implement record-backed repository merges in `authenticateHistory`/`verifyHistory`, or record this as a dated deviation from the owner's site list in the round record and the PR body known items, and on the issue for the owner.

**F-4. Live use of the production record path has no gate, and the stated timing limit is not the real one. Round 2 R2-m6 has no disposition.**
- AC04 intent: "production can use an attested main eligibility record". DRIFT proves this only against mocks. DRIFT-RUN observes a restage, a real `gh attestation verify`, cross-workflow recovery and a violation. It does not observe a production candidate (freeze) on the record path.
- The PR body says the extra plain build "is measured on the first real run (job limit 20 minutes, step limit 8)". But `output-digest.cjs build` calls `buildAt(root, rev, dir)` with its default `timeout = 3 * 60 * 1000` (`tools/quality/output-digest.cjs:85, 239`). The real limit is 180 s, so neither the 8-minute step nor the restage's `timeout 600` can be reached.
- The round 2 informational note still has no observation planned: a staged-head root whose PR staging used a content baseline (composed generation) must equal the plain build of M, or production fails closed with "Staged generation differs from the eligibility record".
- AC impact: the D-1 production use has no live evidence route. A systematic failure, from the 180 s limit or composed-versus-plain bytes, would be found only after AC04 closes.
- Treatment:
  - add "one release-candidate freeze on the record path (carried or staged-head and restaged roots)" to DRIFT-RUN;
  - pass an explicit timeout to `buildAt` that matches the step limit, or correct the PR body;
  - disposition R2-m6 in the round record.

### Minor

- **m-1. The start of the staged-head range ("after the merge-base", plan 3.4 M-5) is unproven.**
  - Mutation Y3, `main-restage.cjs:575`: base `head.parents[0]` instead of `git.mergeBase(H, M^1)`. It **survives**, because the evaluate fixtures mock `firstParentRange: () => range` regardless of its arguments (`tests/main-restage.test.cjs:1197`).
  - X6, Y1 and N from round 2 are now killed by tests 40 to 42, so R2-B1 is mostly fixed.
  - Given F-1's semantics, Y3 changes only "record" versus "restage", not eligibility, so the impact is low.
  - Treatment: assert the arguments of `firstParentRange` in one fixture, or drop "after the merge-base" from DRIFT.
- **m-2. The exact carry-chain bound is unpinned.** Mutation C1, `main-restage.cjs:623` (`>=` to `>`), survives. DRIFT says "a record chain within the bound". Treatment: add a fixture at exactly `walkLimit` links.
- **m-3. An inherited restage comments without its cause.**
  - `statusText` for `restaged` (`main-restage.cjs:686-693`) drops `decision.reason`.
  - An owner whose output-equal merge was restaged gets "Main X was restaged and is eligible." on the PR and the issue, with no reason. This is the round 2 E2-2 complaint ("comment without a cause") in a new form.
  - The violation merge itself does carry its own reason, which satisfies D-4.
  - Treatment: include the reason for restaged outcomes.
- **m-4. Stale wording after the round 2 change:**
  - `site-release-candidate.yml` step "Build main plain to prove the record's output (drifted merge only)". It also runs for waived equal-output merges.
  - The `staging-policy.cjs` `authenticateRecord` header still says "the merged tree differs from the tested head".
  - SITE-STAGING's lock paragraph (`guides/SITE-STAGING.md:447-462`) is still PR-centric. The plan 3.2 m-4 text for a PR staging that waits behind a main holder was not added.
- **m-5. PR body accuracy:**
  - It says "issue 221 acceptance 8/8" and calls delivery-admission test 23 "flaky". Here `test_automatic_change_admission` fails **deterministically** at head and at base (`not ok 23`, "Cannot read properties of undefined (reading 'decision')", three of three runs, and at `6dbe29db`). So the honest local result is 7/8, base-identical.
  - "Known open items" omits rebinding the guide review record after round 3. `review/issue-221/workflow-guide-evidence.json` `reviewer_execution` already says "Round 3 re-checks that text", which describes this review before it has a result.
- **m-6. Bootstrap behaviour is undocumented.**
  - Until a first attested record exists, an equal-output merge whose head was not staged has no L and restages (`evaluate`: `carried === null`, so `drift`). This probably includes PR 241's own merge.
  - The plan states it (rev 3 §1). The guide does not, and DRIFT-RUN's "an output-equal merge restages nothing" can be observed only after a record exists.
  - Treatment: one sentence in SITE-STAGING and the DRIFT-RUN order.
- **m-7. Plan deviations still recorded only as "benign"** (round 1 R-M2 leftovers: early exit, re-check under the lock, per-M concurrency). This is acceptable. I note it only because the plan text still says otherwise and has no deviation note in the plan file.
- **m-8 (owner side, carried from R2-m9).** The issue 221 AC04 body still contains "Unconsumed rows are dropped", "restage then publish" and "tree still equals main HEAD". The amendment note makes comment 7304245448 override them, but plan §9 promised a rewrite.

## 3. Round 2 dispositions verified

| Round 2 item | Claimed disposition | Verified |
| --- | --- | --- |
| R2-B1 / WB F3, range taint proven only at helper level | Evaluate-level tests for a violation after the merge-base, a merge by someone else, a direct push, a clean range, clearing only by a newer restaged owner record, (L, M] and a tainted source | **Mostly holds.** X6, Y1 and N are killed by tests 40, 41 and 42; M3, M4 and M5 (my inherited-restage mutations) are killed. Y3 (start of the range) survives (m-1). |
| E2-2, clean equal-output merges after a violation | Inherited violation restages and clears | **Implemented as described** (decide l.153-200, tests 40 to 42). Owner framing is wrong and RESIDUAL is understated (F-1). The comment has no cause (m-3). |
| C2-1 / E2-1, records outlive the staging evidence | `evidenceLasts`, margin of 7 days | **Holds.** Mutation E1 (margin 0) is killed by test 43. |
| R2-M1 / E2-5, D-1 carry unusable for waived merges | Typed `MERGED_HEAD_UNSTAGED`, so record path | **Code correct, unproven** (B-1). It is within D-1: the fallback arises only with identical trees, and the record path still requires an attested, production-eligible record for M and `release_pr` = PR of M. |
| C2-3 / E2-3, failures shown neutral | A failed candidate, shard, build or full stays red | **Holds.** `outcome(... gateFailed)`, test at 1341, workflow `RESTAGE_GATE_FAILED`. |
| E2-4, C2-2, R2-m5, supersession and violation visibility | Supersession quiet; violation always marked and commented | **Holds.** status-close: `loud = restaged or failed or violation`, and the violation suffix is added also when disabled or superseded. |
| WB F1, F2, F4 | Unsigned link test; dispatch keeps violation trust; call sites as source text | **Holds** (tests 44, 42, 46, 47). F4 is honestly labelled as text in the round record but not in DRIFT (B-1). |
| R2-M2 / WB F7, BASE beyond tests | stageIdentity diverged test; Navigation criss-cross fixture; text checks named; Change admission and content baseline "not separately tested" | **Holds.** Mutation U (stageIdentity bypass) is killed by test 48. The Python criss-cross fixture runs (`assert_single_merge_base`). The BASE text is honest. |
| C2-6, C2-7 | Comments; deploy-lock `attestations: read` removed | Not re-examined in depth. No contrary evidence. |
| R2-m4, PR body | Updated; D-5 posted | **Mostly holds.** 34 tests (counted 34 `test(` calls). D-5: 138 rows and 3,200 lines, blob `a0a82ad8` (reproduced). Base 3,181 lines. Posted in 7312309088. Remaining gaps are in m-5. |
| R2-m1, RESIDUAL D-2 text | Restated | **Holds** for D-2. m-8 is understated (F-1). |
| R2-m2, R-M2 leftovers | Accepted as benign | Recorded (m-7). |
| R2-m3, content-baseline history | — | **No disposition** (F-3). |
| R2-m6, internal 180 s build | — | **No disposition** (F-4). |
| R2-m7, CONTROL gate | "stays with AC03" | Recorded. Acceptable. |
| R2-m8, planned tests | Deferred to DRIFT-RUN | Recorded. Defence in depth only. |
| R2-m9, issue body | Owner side | Unchanged (m-8). |

## 4. Intent and AC to check or gate to observed result

| Intent / AC element | Implementation | Check / gate | Observed |
| --- | --- | --- | --- |
| D-1: staged main is eligible; an equal-output merge carries it | `decide`/`evaluate`, record job, `acceptedFromRecord`, `authenticateRecord` | DRIFT; DRIFT-RUN | Decision and carry proven. Production read proven for drift. Waived-head unproven (B-1). No live production gate (F-4). |
| D-2: equal output is quiet, differing output restages | `decide`, `loud` | DRIFT; DRIFT-RUN | Proven, except the inherited exception (F-1) and the bootstrap (m-6). |
| D-4: violation restages with its own reason, never eligible | `decide`, `productionEligible`, status-close | DRIFT | Proven (tests 1, 4, 40-42). |
| AC03 taint over the range | `rangeTrust`, `mergeTrust`, `cleared` | DRIFT | Mostly proven (m-1). Semantics changed by F-1. |
| D-7: owner dispatch retry only, no loop | `mainController`, `force` | DRIFT | Proven (tests 5, 23, 42). |
| Readers: production | `staging-policy.authenticate/authenticateRecord/validateRecordPath/bind`, `artifact.recordGeneration` | DRIFT | Proven against mocks (tests 11, 12, 25, 26, 47). Live: none (F-4). |
| Readers: content baseline | `selectAccepted` (requireTrust false), `inspectAccepted`, `verifyReuse` | none ("wiring only") | Honest. Mutation CB (requireTrust true) survives, as stated. `verifyHistory` is not adapted (F-3). |
| Merge-base binding | delivery-git `mergeBase`, `single_merge_base`, YAML, `controllerInHistory`, `inMainHistory`, `stageIdentity` | BASE | Proven or labelled. My run: `test_base_binding` passes. |
| RETIRE (second locked writer) | `test_retired_workflows` writer list | RETIRE | Passes. |
| BROWSER-ARCHIVES | unchanged | BROWSER-ARCHIVES | Passes (in the 7/8). |
| Ruleset, live drift, residuals, four roles | — | RULESET, DRIFT-RUN, RESIDUAL, REVIEW | Pending. DRIFT-RUN should gain a record-path freeze (F-4). RESIDUAL should name the D-2/D-7 exception (F-1). |
| AC05 kept out of scope | Only `attestations: read`, input wording, plain build step on the manual candidate | — | No automatic production trigger was added. Holds. |

## 5. Guide, round record and PR body claims compared with the code

- **SITE-STAGING decision table:** matches `decide`, `evaluate` and `outcome`, including the inherited restage, the root evidence margin and supersession. The waived-head production sentence matches the code (identical tree, no staging, so record). It is accurate but untested (B-1).
- **"A violation merge itself never reaches production; the next owner merge restages automatically and production resumes there":** accurate. It understates F-1.
- **REPOSITORY-WORKFLOW** "a merge by anyone else is restaged and never becomes eligible for automatic production": accurate for that merge.
- **Round record:**
  - the R2-M1 disposition implies a behaviour proof that does not exist (B-1);
  - R2-m3 and R2-m6 are missing (F-3, F-4).
- **Issue comment 7312309088:** "all within D-1 and D-4 as written" (F-1).
- **PR body:** 8/8 versus 7/8, "flaky", and the guide record rebind (m-5). The "step limit 8" timing (F-4).

## 6. Unresolved items, owner decisions and next gate

- Before REVIEW can pass: B-1 (an executing waived-head test, or a qualified DRIFT clause).
- Each of these must be fixed or explicitly dispositioned in the round record:
  - F-1: RESIDUAL and issue wording, so the owner sees the D-2/D-7 exception;
  - F-3: implement, or record the deviation from the owner's site list;
  - F-4: DRIFT-RUN freeze step and the `buildAt` timeout.
- Owner decisions pending: RESIDUAL (m-8 plus F-1 exception), RULESET, then DRIFT-RUN.
- After corrections: rebind the guide record, then a fresh round on the affected scope.

## 7. Commands (reproducible)

- `git worktree add --detach /tmp/r3req-wt a1f23c35` (and `/tmp/r3req-base 6dbe29db`). Link `tools/quality/toolchain/node_modules`. Unset GIT_CONFIG_* and GIT_ASKPASS.
- `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` at head: **7 passed, 1 failed**, `test_automatic_change_admission` (delivery-admission test 23). DRIFT and BASE pass.
- `node --test --test-name-pattern="protected workflow guide admission binds" tests/delivery-admission.test.cjs`: fails three of three at head, and fails at base.
- `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs`: 88/88 pass at head.
- Mutation harness `/tmp/r3req-scripts/mut.sh` (single replacement, run those 4 suites, restore). Results:
  - **survived:** M1 (unstaged untyped), M2 (unstaged any error), Y3 (range from M^1), CB (requireTrust true), C1 (walk `>`);
  - **killed:** M3, M4, M5 (inherited restage variants), X6, Y1, N, E1 (margin 0), U (stageIdentity bypass).
- Waived-head behaviour probe: a temporary copy of the test at 986 with identical trees and no `Staging admission` checks printed `WAIVED-PATH-OK eligible-main-record restage`. The file was deleted.
- REST: `gh api repos/oborskyivitalii/oborskyivitalii/issues/221`, `.../issues/comments/{7304245448,7308677347,7312309088}`, `.../pulls/241`, `.../commits/a1f23c35.../check-runs`. Draft: PR checks skipped or deferred, preview `target`, `build`, `publish` and `smoke` succeed.
