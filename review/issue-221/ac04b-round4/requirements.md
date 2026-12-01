# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 4

- Role: Requirements & Acceptance Reviewer (agents/reviewers/requirements-acceptance.md), common contract agents/reviewers/README.md, both read at the candidate head.
- Candidate: Draft PR 241, branch `work/issue-221-drift`, head `257cc8b16f34e2c5911a8ef81f59a4ef890c9007` (PR API confirms head and draft). Base (merge-base): `6dbe29db084d729a61a049a8d5bd0e65e0514383`. Round 3 correction: `git diff b78c37a8^..257cc8b1` (18 files, +454/-90).
- Sources read:
  - issue 221 body (AC04) and comments 7304245448 (D-1 to D-7, AC04 sites, PR split), 7306174166, 7308677347, 7312309088, 7313881110 (REST GET only);
  - PR 241 body (REST GET);
  - `.github/acceptance/issue-221.json` (AC04, DRIFT, BASE, DRIFT-RUN, RESIDUAL);
  - plan `review/issue-221/2026-12-01-ac04-drift-plan.md`, including "Implementation deviations";
  - round record `review/issue-221/2026-12-01-ac04b-review-rounds.md` (Round 3 section);
  - round 3 Requirements report at `748ae79d:review/issue-221/ac04b-round3/requirements.md` (the other three round 3 reports were read only through the round record's dispositions);
  - changed tools, workflows, guides and tests in the round 3 correction diff.
- Isolation: fresh launch. I did not read any round 4 peer output or author conversation. I saw peer worktrees in `git worktree list` but did not open them. I made no repository commits and no GitHub writes. All runs and mutations happened in my own scratch worktree `/tmp/r4req` (detached at 257cc8b1, toolchain `node_modules` symlinked), which is now removed, with GIT_CONFIG_* and GIT_ASKPASS unset.
- Limits:
  - I could not see the project-thread decision card for the open owner decision. I checked only that the repository and issue texts present it as pending.
  - I did not run the full node suite or CI.
  - No live (DRIFT-RUN) behaviour was observed.

## 1. Verdict

**Changes required. 0 blocking, 1 major, 7 minor. All findings are disclosure, wording or test gaps; no code defect.**

Every round 3 disposition I checked holds in the code at head. The mutations that previously survived (M1, M2, Y3, C1) are now killed, as are new mutations of each round 3 change. The DRIFT, BASE, DRIFT-RUN and RESIDUAL texts are true as worded.

The open owner decision (an equal-output owner merge that would inherit a violation restages) is presented as **pending** in:
- the guide;
- the plan deviation list;
- the RESIDUAL gate;
- the round record;
- the PR body;
- the latest issue comment.

The remaining major is a disclosure gap of the same kind as F-1: other equal-output restages (the evidence-margin restage, and the bootstrap restage) also depart from the literal D-7 text. They are not in the plan's deviation list, and the owner has not been asked about them.

## 2. Findings

### Blocking

None.

### Major

**R4-M1. Equal-output restages other than the inherited violation are not disclosed as D-2/D-7 exceptions. The plan's "Implementation deviations" list reads as complete but omits them.**
- Owner text (7304245448):
  - D-2: "if equal, nothing runs";
  - D-7: "An output-equal drift does not restage."
- Plan text (`review/issue-221/2026-12-01-ac04-drift-plan.md:396-398`): "Expired → not publishable (reported), restage by D-7 dispatch". That is a manual retry, not an automatic restage.
- Code (`tools/staging/main-restage.cjs`):
  - `chainFollows`/`evidenceLasts` (`:620-659`) refuse a carry whose root staging evidence expires within 7 days.
  - Since round 3, the staged-head branch (`:570-592`) does the same for H's PR staging evidence.
  - Either way the merge falls through to `decide` → `{action:'restage', reason:'drift'}` (`:193`). An output-equal merge is then deployed to staging automatically.
  - Bootstrap works the same way: no record and no staged head gives an equal-output merge a restage. It is documented in `guides/SITE-STAGING.md:758` and in DRIFT-RUN.
- Deviation list (`plan:596-614`): "The implementation in PR #241 differs from this plan in these places". It names the inherited violation, content-baseline history and restage ordering. It names neither the automatic evidence-margin restage, which replaces the plan's manual dispatch, nor bootstrap.
- Why it matters: this is the same class of departure as F-1, which round 3 escalated to an owner decision. The evidence-margin restage is defensible as necessary for D-1 (production needs unexpired evidence), but the owner has not been told it is an exception. Functional impact is low: an extra staging deploy, rare for staged-head because PR evidence is usually young.
- Treatment, documentation only:
  - add "evidence-margin restage (round 2 C2-1, round 3 staged-head) and the bootstrap restage" to the plan's deviation list;
  - in the RESIDUAL gate or the open owner question, state them as equal-output restages beyond literal D-7, justified by D-1;
  - alternatively, record why they are considered within D-1 and leave the owner question as is.

### Minor

**R4-m1. A restage's status names "drift" when the output was equal.**
- Location: `tools/staging/main-restage.cjs:193`, `:685-691`.
- Every non-violation, non-inherited, non-dispatch restage carries `reason: 'drift'`, so the comment says "Cause: drift." That covers:
  - bootstrap (no record);
  - an evidence margin about to expire;
  - a direct push in the range (`rangeTrust` → null);
  - an unreadable chain.
- The round record's E3-3 disposition says the others "name their cause". That holds only for drift, violation, inherited and dispatch. To an owner, "drift" on an equal-output merge reads like a D-2 restage that should not have happened.
- Treatment: give these cases distinct reasons (`no usable record (bootstrap)`, `staging evidence expires soon`, `direct push in range`), or soften the round record wording.

**R4-m2. The record-job wiring of the overtaken-failure gate is untested.**
- DRIFT says "an overtaken restage ends superseded unless a build, check or record job failed". This is tested on `outcome()` (`tests/main-restage.test.cjs:1360-1400`).
- Mutation WG in `.github/workflows/site-main-restage.yml:827` renames `"record"` in `RESTAGE_GATES`, so a record failure after main moved becomes neutral. It **survives**.
- Treatment: add a static assertion that `RESTAGE_GATES` names candidate, staging-source-shard, build, full and record. Alternatively, qualify DRIFT as "(decision function; workflow wiring as text)".

**R4-m3. The fix that makes production own the content-baseline trust rule (Code m-3) is untested.**
- Location: `tools/release/actions.cjs:162`.
- Mutation RT reverts to `{ requireTrust: baseline.authentication.requireTrust ?? true }`. It **survives** main-restage, content-baseline and release-controller.
- The round record and the issue comment 7313881110 ("Production owns the content-baseline trust rule") state it as done, which is true in code. DRIFT does not claim it.
- Treatment: one `publicInputs` fixture with a recorded `requireTrust: true` that must be refused. Alternatively, label it untested in the round record.

**R4-m4. Local acceptance results disagree.**
- The round record (`2026-12-01-ac04b-review-rounds.md:92`) says "acceptance is 7 of 8 locally, with `test_automatic_change_admission` failing identically at base".
- The PR body and issue comment 7313881110 say "8/8". The PR body also says "delivery-admission test 23 fails every time in this container". That is inconsistent, because `test_automatic_change_admission` runs `tests/delivery-admission.test.cjs`.
- I observed 8/8 (117 s). Test 23 ("protected workflow guide admission binds") passes once GIT_CONFIG_*/GIT_ASKPASS are unset. The earlier failure looks environmental, not a base defect.
- Treatment: align the record and the PR body. Suggested wording: "8/8 with injected git config unset; test 23 fails only under the container's GIT_CONFIG injection".

**R4-m5. The inherited-violation exception is pending but already shipped, and its gate comes after merge.**
- RESIDUAL is evaluated "at AC04 closure" (after RULESET and DRIFT-RUN). The behaviour is live from merge (`decide` `:192`).
- If the owner rejects it, a follow-up code change is needed. The docs present it correctly as pending, so this is about timing, not wording.
- Treatment: ask the owner to answer before the PR 241 merge. Alternatively, state in the PR body that merging ships the exception provisionally and a rejection means a follow-up PR that keeps violation trust.

**R4-m6. Small wording gaps in the guide.**
- `guides/SITE-STAGING.md:742`: the staged-head row omits the round 3 condition that H's staging evidence must outlive seven days (the carried row has it).
- `guides/SITE-STAGING.md:762`: "ends neutral unless a build or check failed" omits the record job and the "fix in a new PR" text.
- `guides/REPOSITORY-WORKFLOW.md:267`: "a merge by anyone else is restaged and never becomes eligible for automatic production" is true of that merge commit. Its changes become eligible through the next owner merge's restage (the pending exception). A pointer to SITE-STAGING would avoid overstating it.
- Treatment: one-clause edits. Each changes guide scope, so rebind the guide record.

**R4-m7. The issue comment 7312309088 still says the inherited restage is "within D-1 and D-4 as written".**
- 7313881110 now names it an exception and open, so the issue thread corrects itself in time order. The stale claim stays unedited, though.
- Treatment: optional strike-through edit, or leave as is with 7313881110 as the correction.

Not raised as findings:
- The F-3 content-baseline test (`tests/content-baseline.test.cjs:896`) asserts only the typed throw, not the platform fallback. The fallback is the generic catch at `tools/quality/content-baseline.cjs:618-627`, which is obvious from the code.
- `evidenceLasts` does not check the promotion artifact. DRIFT honestly says "every public, gate and report artifact".

## 3. Round 3 dispositions verified at head

| Round 3 item | Claimed disposition | Verified |
| --- | --- | --- |
| R B-1, Code m-4: waived-head fallback tested only as text | Executing fixture; checks API error keeps the original path | **Holds.** `tests/main-restage.test.cjs:1064-1086`. My M1 (rethrow untyped) and M2 (drop the guard) are both **killed**. The stale sub-assertion was replaced; the text test was renamed (`:1429`). |
| WB3-1, R m-1: merge-base range | Argument-sensitive git stubs | **Holds.** Y3 (`base = head.parents[0]`) is **killed** (`:1530`, `:1554`). |
| WB3-2, R m-2: chain bound | Writer at walkLimit, reader at walkLimit+1 | **Holds.** C1 (`>=`→`>` at `:627`) and C2 (`<`→`<=` at `:472`) are both **killed** (`:1600`). |
| Code m-1, E3-2, WB3-3: staged-head evidence lifetime | `evidenceLasts` on H's staging run | **Holds.** Mutation EL (gate on `range` instead of `lasts`) is **killed** (`:1622`). Disclosure gap: R4-M1. |
| E3-1: decide summary "restage failed" | `statusText` restage branch | **Holds.** Mutation RS is **killed**. |
| E3-3, R m-3: inherited restage cause | Reason carried; inherited text names what it cleared | **Holds** for inherited (ST, RC **killed**). "Others name their cause" is overstated (R4-m1). |
| E3-5, n-1: overtaken failures | Named gates; red stays red; new-PR hint | **Holds** in `outcome`/`statusText` (GT, MM **killed**). Workflow wiring of `record` is untested (R4-m2). |
| R F-1: inherited restage vs D-2/D-7 | Exception named; owner asked (open) | **Holds as pending:** guide `:752-756` "awaits the owner's decision"; plan `:601-605` "owner is asked"; RESIDUAL "awaiting the owner's decision" and "makes the violation's changes eligible for production"; round record "(open)"; PR body "Known open items"; issue 7313881110 "Open owner decision". Nothing presents it as accepted. Timing: R4-m5. |
| R F-3: content-baseline history | Recorded deviation plus a fail-closed test | **Holds.** Deviation in plan, guide `:774-777`, DRIFT and PR body. Test at `tests/content-baseline.test.cjs:896`. |
| R F-4: build limit and live gate | `--timeout-seconds`; 420 and 540; DRIFT-RUN freeze | **Holds.** `output-digest.cjs:240-248` passes it to `buildAt` (whose default stays 180 s). WT and WR (drop the flag) are both **killed**. DRIFT-RUN names "a production candidate on the record path ... freezes its edition within the plain-build limit". |
| Code m-3: `requireTrust` from the manifest | Production passes `false` | **Code holds; untested** (RT survives, R4-m3). |
| Code m-2, E3-4, R m-4/m-6: wording, lock paragraph, bootstrap | Guide and comments updated | **Holds.** Lock paragraph (`SITE-STAGING.md:462-467`) matches `lock.cjs` (`mainHolderOf`, `mainCurrent`, `kind:'main'` identity), the restage `deploy-lock` (`stillWanted: mainCurrent`, 60-minute message) and the PR side (`site-color-review.yml:930`, "Post /stage to retry"). The bootstrap sentence and the DRIFT-RUN clause are present. The candidate step was renamed "(record path only)". |
| R m-5: PR body | 7/8 and rebind listed | Inconsistent now (R4-m4). The rebind is listed; `workflow-guide-evidence.json` says "not yet been re-reviewed; round 4 covers it", which is accurate. |
| R m-7: plan deviations | Listed | **Holds** (restage ordering bullet). |
| R m-8: issue body wording | Owner's to rewrite | Unchanged; the amendment note still overrides. Acceptable. |

## 4. Intent and AC to check or gate to observed result

| Intent / AC element | Check / gate | Observed at 257cc8b1 |
| --- | --- | --- |
| D-1: staged main eligible; equal output carries | DRIFT; DRIFT-RUN | Decision, carry, waived-head and drift production reads all run in fixtures. Live: pending (DRIFT-RUN includes a record-path freeze). |
| D-2: equal output quiet, differing output restages | DRIFT; DRIFT-RUN | Proven. Equal-output exceptions: inherited (pending owner), evidence margin and bootstrap (R4-M1). |
| D-4: violation restages with its own reason, never eligible | DRIFT | Proven (status-close suffix, `productionEligible`). |
| D-7: one owner dispatch retry, no loop | DRIFT | Proven. The new-PR hint after main moved is tested. |
| Readers: production, content baseline | DRIFT (content baseline "wiring only"; history deviation recorded) | Honest. `publicInputs` trust rule is untested (R4-m3). |
| Merge-base binding | BASE | `test_base_binding` passes; text-only items are labelled. |
| Acceptance run | `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | **8 passed** (117 s). |
| Targeted node suites | main-restage, staging, review-flow, content-baseline | **95/95 pass**. main-restage has 40 `test(` calls, matching the PR body. |
| D-5 counts | registry | 138 rows, 3,200 lines, blob `a0a82ad8` at head: matches the claim. |
| RULESET, DRIFT-RUN, RESIDUAL, REVIEW | human gates | Pending. RESIDUAL wording is accurate and complete for the inherited exception. |

## 5. Unresolved items and next gate

- Owner decision (pending): the inherited-violation equal-output restage. Ideally answered before merge (R4-m5).
- Before REVIEW acceptance: disposition R4-M1 (deviation list and owner disclosure for the evidence-margin and bootstrap restages).
- Minor items: fix or disposition in the round record.
- After any guide edit: rebind `workflow-guide-evidence.json`.
- After REVIEW: RULESET, then DRIFT-RUN, then RESIDUAL.

## 6. Commands (reproducible)

- `git worktree add --detach /tmp/r4req 257cc8b1`; symlink `tools/quality/toolchain/node_modules` and `tools/publishing/toolchain/node_modules`; unset GIT_CONFIG_COUNT/KEY_*/VALUE_* and GIT_ASKPASS.
- `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs`: 95 pass, 0 fail.
- `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py`: 8 passed.
- `node --test --test-name-pattern="protected workflow guide admission binds" tests/delivery-admission.test.cjs`: pass 1, fail 0.
- Mutation harness: single exact replacement, run main-restage (RT adds content-baseline and release-controller), then restore.
  - **Killed:** M1, M2, EL, ST, GT, RC, RS, MM, Y3, C1, C2, WT, WR.
  - **Survived:** RT (`actions.cjs` requireTrust), WG (workflow `RESTAGE_GATES` record key).
- REST: `gh api repos/oborskyivitalii/oborskyivitalii/issues/221`, `.../issues/221/comments`, `.../issues/comments/{7304245448,7306174166,7308677347,7312309088,7313881110}`, `.../pulls/241`.
- Worktree and scripts removed afterwards; `git status` of the main clone is unchanged.
