# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 5

Role: Exploratory / Interaction QA. This is an independent first judgment, written before peer reconciliation. I read no round 5 peer outputs. From earlier rounds I read only my own role's round 4 report (git 6c2a37c3, review/issue-221/ac04b-round4/exploratory.md) as the list of findings to re-check. I reused my round 4 scratch simulator. I treated the claims in the fix commit message (68523c3b) as claims to verify, not as facts.

## Identities and environment

- **Candidate:** PR 241, branch work/issue-221-drift, head `09e5688a80f0e578079ee788a1f2f21500c9a6fe`. The PR base is main `26afbf03`, which is merged in.
- **Fix under re-check:** `68523c3b`. Between 68523c3b and the head, nothing changed in tools/staging, tools/release, site-main-restage.yml, SITE-STAGING.md or tests/main-restage.test.cjs. The merge of main and the later commits touch other files only.
- **Contract blobs:**
  - agents/reviewers/README.md: 68796daa
  - exploratory-interaction-qa.md: 8b07e0a4
- **Sources (blobs at the head):**
  - tools/staging/main-restage.cjs: 4a3e4978
  - .github/workflows/site-main-restage.yml: 9de7948a
  - guides/SITE-STAGING.md: 0eab2f6f
  - tools/release/staging-policy.cjs: 99915942
  - tools/release/actions.cjs: a0daec21
  - tools/staging/admission.cjs: f1948f76
- **Environment:** a container with read-only `gh api` REST access. The clone is clean at the head. The node tests ran with the GIT_CONFIG_* and GIT_ASKPASS variables unset.
- **Scratch files (/tmp/expB-r5):**
  - scripts/world.cjs: the round 4 simulator, now also able to model a failed plain build.
  - scripts/r5.cjs: the journeys plus a status-close matrix. It composes the check text, conclusion and comment decision exactly as site-main-restage.yml:830-846 does, and calls the real `evaluate`, `decide`, `outcome`, `statusText` and `acceptedFromRecord`.
  - scripts/staged.cjs: runs the real `stagedHeadEvidence` and `requireJobs`, with `admission.stagingEvidence` stubbed.
  - Outputs: r5.out and staged.out.
- Nothing was written to the repository or to GitHub.
- **Limits:**
  - These are tabletop traces of the YAML plus stubbed module runs. They are not runner proof.
  - Not exercised: Sigstore, Cloudflare, real artifact expiry, GitHub's concurrency scheduling, rerun-attempt job listings and build determinism.

## Charter

1. Re-walk E4-1 to E4-5 against 68523c3b.
2. For each owner journey, record what the owner sees in three places: the decide run summary, the `Main staging` check, and the PR/issue comment. The journeys:
   - equal output;
   - drift;
   - violation;
   - inherited violation, by merge and by dispatch;
   - a violation followed by a non-equal owner merge;
   - dispatch;
   - overtaken runs with and without a real failure, including decide failed or cancelled;
   - expired or short evidence;
   - bootstrap;
   - direct push;
   - a PR staging not triggered by the owner, or one that did not pass the production job table.
3. Check live CI and the mergeable state.

Bound: 22 journeys, a 23-row status-close matrix and 5 `stagedHeadEvidence` cases, in one session.

## Executed checks

| Check | Expected | Observed |
|---|---|---|
| `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | pass | 103/103 pass |
| `pytest -q -p no:cacheprovider tests/test_issue221_acceptance.py` | pass | 8 passed (132 s) |
| r5.cjs | See the journeys below | r5.out |
| staged.cjs | Only an owner-triggered PR staging that passed the production job table yields a staged head | Matches. A re-run by another actor, a preview `smoke` run, a label `stage-evidence` run, or a missing `promote` all throw; the reason appears only as `core.info` in the decide log (YAML:206). |

## Live CI on the head (REST)

- **Site preview:** run 46673420278 has `target`, `candidate`, `build`, `publish`, `smoke` and `published-comment` succeeded. `status-comment` was still running when I read it.
- **Change admission:** failure, title "blocked". The only blocking obligation listed is **Draft-deferred**.
- **Staging admission:** failure ("Change admission blocked").
- **Required checks deferred by the draft:** `Owning issue deterministic acceptance mapping`, Basic checks (`checks`), Navigation and RI freshness, and the staging admission observation were all skipped.
- **Delivery observation** and **container:** success.
- **PR state:** `draft: true`, `mergeable: true`, `mergeable_state: blocked` (head 09e5688a, base 26afbf03 = current main). The round 4 `dirty` state is resolved by the main merge.
- **Before readiness:** the required checks still have to run on a ready-for-review head.

## Journeys: what the owner sees (r5.out)

| # | Journey | Decision / reason | Main staging (conclusion, comment) |
|---|---|---|---|
| J1 | Equal output, PR staged | record staged-head | success, quiet |
| J2 | Drift, waived head | restage, "drift: output differs from the record of L" | success, comment "Cause: drift: output differs from the record of L." |
| J3 | Violation merge | restage, violation trust | success, comment with "(owner-merge violation: no automatic production)" |
| J4 | Inherited violation, equal output | restage, inherited reason | success, comment with the clearance sentence |
| J4b | PR branched after V, staged | record staged-head | success, quiet |
| J4c | Inherited restage fails (lock), then owner dispatch | run 1: failure, "Retry by dispatching". Dispatch reason: "owner dispatch retry; inherited ..." | Dispatch: success, **with the clearance sentence** (E4-2 fixed). The next equal merge carries quietly. |
| J5 | Staged-head evidence 3 d left, carry exists | record carried | success, quiet |
| J5b | Staged-head evidence 3 d left, no record | restage, "the staged head evidence expires within the margin" | success, comment with that cause |
| J5c | Carry root evidence under 7 d | restage, "the record chain of L cannot be followed (bound or staging evidence lifetime)" | success, comment with that cause |
| J6 | Bootstrap, PR staged | record staged-head | success, quiet |
| J6b | Bootstrap, waived head | restage, "no record to carry (bootstrap, or none within the walk)" | success, comment with that cause |
| J7 | Direct push, then an equal merge | restage, "a direct push or unresolved commit in the range (fails closed)" | success, comment with that cause |
| J8 | Dispatch on current main | restage, "owner dispatch retry" | success, comment |
| **J2b** | **V, then an owner merge M with different output** | restage, "drift: output differs from the record of V" | success, comment "Cause: drift ..." with **no clearance sentence**. Production for M: **OK** (restage root, owner trust). M2 carries; production OK. |
| **J2c** | **V, then an owner merge, V's chain evidence short** | restage, "record chain of V cannot be followed ..." | success, **no clearance sentence** |
| **J2d** | **V, then an owner merge whose plain build failed** | restage, "the plain build of main failed" | success, **no clearance sentence** |
| **J4d** | **Dispatch over V where output differs** | restage, "owner dispatch retry" | success, **no clearance sentence** |
| J4e | Dispatch of the violation merge itself | restage, violation trust | success, comment, "no automatic production" |
| S1 | Staging not triggered by the owner (re-run by another actor) | stagedHead null; carried if a record exists | success, quiet "eligible (carried)". **Production of M is refused**, see E5-2. |

### Status-close matrix (selected rows)

| Case | Result |
|---|---|
| Restage overtaken: publish guard, lock "head moved", or promote re-check | neutral, quiet |
| Overtaken + full / shard / record failed | failure, comment. The hint is now "the newer main is decided by its own run. If that run fails the same way, fix the cause in a new PR." (E4-4.2 fixed) |
| Record decision + record failed | failure, comment "Main `…` **recording failed**: the record job failed." (E4-4.3 fixed) |
| **Decide failed, main moved** | **failure, comment** "restage failed: the decision did not finish. Main has moved on …" (E4-4.1 fixed) |
| Decide failed, main current | failure, comment, "Retry by dispatching" |
| **Decide cancelled by the decide concurrency group, main current** | **failure, comment** "restage failed: the decision did not finish. Retry by dispatching …". See E5-3. |
| Decide cancelled, main moved | neutral, quiet |
| Promote failed (deploy), main current | failure, comment "restage failed: promotion failed. Retry by dispatching …" |
| Violation overtaken / violation + record failed / disabled + violation | AC03 sentence present in each |

## Round 4 findings: re-walk against 68523c3b

| R4 | Verified |
|---|---|
| E4-1: "Cause: drift." on equal-output restages | **Fixed.** Each fallthrough has its own reason: bootstrap, evidence margin, chain, direct push, failed build, and drift with the record named (main-restage.cjs:149-199, 573-640). J5b, J5c, J6b and J7 show the specific cause. The only cosmetic leftover is nested parentheses ("needs a restage (no record to carry (bootstrap, …))"). |
| E4-2: dispatch over an inherited violation says nothing | **Fixed for equal output** (main-restage.cjs:642-651, 735). J4c prints the clearance sentence. **Not fixed for non-equal output:** J4d. This is part of the wider E5-1. |
| E4-3: identical-tree merge with short-lived PR evidence; production never reads the record | **Accepted as a documented limitation, not fixed:** SITE-STAGING.md:772-775, the plan RESIDUAL at :611, and the acceptance residual criterion (issue-221.json:150). A wider trigger for the same dead end is in E5-2. |
| E4-4.1: decide failure masked when main moved | **Fixed.** `decide` was added to RESTAGE_GATES (YAML:828). The matrix row is now failure plus a comment. |
| E4-4.2: "fix in a new PR" hint too prescriptive | **Fixed** (main-restage.cjs:749-751). |
| E4-4.3: "restage failed" for a record decision | **Fixed** (main-restage.cjs:747, `step`). A decide failure still reads "restage failed: the decision did not finish". This is cosmetic (observation O-2). |
| E4-4.4: guide on failures and refused dispatch | **Fixed** (SITE-STAGING.md:765-769). |
| E4-5: staged-head row missing the evidence margin | **Fixed** (SITE-STAGING.md:742 names the owner staging, the job table and the seven days). |

## New findings (all Minor; nothing fails open, deadlocks or blocks merges)

### E5-1. Minor: a restage that clears a violation is announced only when the output was equal

**Source:**
- main-restage.cjs:162-197: `inherited` is set only inside the `equal` branches.
- main-restage.cjs:199: a non-equal carry becomes "drift: output differs …".
- main-restage.cjs:642-651: the dispatch keeps the inherited wording only when `decision.reason === inheritedReason`.
- main-restage.cjs:735: the clearance sentence keys on that reason.

**Journeys (r5.out):** each case below is an owner-trust restage after a violation V.
- J2b: V, then an owner merge M with different output. This is the most common real sequence, because a merge after V usually changes the site. M restages with reason "drift: output differs from the record of V".
- J2c: V's chain evidence is short.
- J2d: M's plain build failed.
- J4d: the owner dispatch path with different output.

In each case M's restaged owner record clears V. `acceptedFromRecord` for M and for the next carried merge M2 returns production-eligible (OK, restage root). So V's changes reach production through M, but the PR/issue comment only says "Cause: drift: …" (or the chain, build or dispatch cause). It does not carry the clearance sentence.

**Owner impact:**
- SITE-STAGING.md:753-756 says an owner merge whose range or source holds a violation restages "even when its output is equal … and its own restaged owner record clears the taint: the violation's changes then reach production through that owner-staged main, and the comment says so". "Even when" covers the non-equal case too.
- The acceptance DRIFT scope (issue-221.json:31) also says the restage "clears the taint and says so in its status".
- The owner's 2026-12-01 acceptance ("this restage makes the violation's changes eligible for production") depends on this visibility. Residual m-8 is decided at closure on the same signal.
- In the common path, V's changes become production-eligible without the announced sentence.

**AC impact:** AC03 visibility; DRIFT scope; m-8 residual.

**Treatment:** in `evaluate`, compute a `clears` flag independent of output equality: the first-parent commits since the nearest restaged owner record (or the carried source) contain a violation, or the source is a violation record. Append the clearance sentence to any owner-trust restage, merge-triggered or dispatched, when `clears` is true. Regression: drift after V, chain-unreadable after V, build-failed after V and a dispatch with different output after V all print the clearance sentence. The sentence stays absent when a newer restaged owner record already cleared V.

### E5-2. Minor: "eligible (carried)" is shown for an identical-tree merge whose owner-merged PR staging was not owner-triggered, and production then refuses M

**Source:**
- main-restage.cjs:700-711: `stagedHeadEvidence` asserts `triggering_actor` and `prStagingJobs`.
- YAML:203-206: on failure, it logs `core.info` only.
- staging-policy.cjs:103-109: production falls back to the record only on `MERGED_TREE_DIFFERS` / `MERGED_HEAD_UNSTAGED`.
- staging-policy.cjs:117-120: the identical-tree path then asserts `triggering_actor` and the job table with plain assertions.
- admission.cjs:333 (`verifyMerge`): this passes, because `stagingEvidence` checks only `run.actor`.

**Mechanism (staged.cjs, S1):**
- Suppose the owner's PR staging attempt was re-run by another actor, so `actor` is the owner but `triggering_actor` is not. The 68523c3b rule then correctly refuses a staged-head record, and the merge records `carried` quietly as "Main `…` is eligible (carried)." (or restages as "no record to carry (bootstrap …)").
- A production candidate for M takes the identical-tree path, because `verifyMerge` succeeds. It then fails `assert.equal(proof.run.triggering_actor.login, owner)` with an untyped assertion and never reads M's eligible record.
- The owner sees a green, quiet `Main staging` that says eligible, yet production of M fails with a bare "Expected values to be strictly equal" message.
- This is the same dead end as E4-3, through a different trigger. The documented limitation (SITE-STAGING.md:773-775, issue-221.json:150) names only expired evidence.

**Severity:** rare. It needs a re-run of PR staging by someone other than the owner, plus an identical tree. Production was already refused before this PR, but the new quiet "eligible" status now contradicts it.

**AC impact:** D-4/D-7 recoverability; owner signal consistency.

**Treatment:** either
- (a) in `authenticate`, fall back to M's record when the identical-tree staging is not production-grade (owner trigger, job table, artifacts), using a typed error; or
- (b) widen the documented limitation and the residual to cover any identical-tree PR staging that production refuses, and have decide name the refusal reason in its summary.

Regression: identical tree with non-owner `triggering_actor` → record path (a), or the guide/residual text (b).

### E5-3. Minor: a decide cancelled by its own concurrency group turns the check red and tells the owner to dispatch

**Source:**
- YAML:163-165: the decide job has `concurrency: site-main-restage-<M>`, `cancel-in-progress: false`.
- YAML:21-24: the comment states that GitHub cancels an older queued decide and "that run ends without a record and the newer one decides".
- main-restage.cjs:783: `reason = 'the decision did not finish'`.
- `outcome`: `cancelled` is not counted as a failed gate.

**Mechanism:** three runs for one M are queued, for example the merge run plus two dispatches, or a re-run of the identity workflow plus a dispatch. The pending middle decide is cancelled. Its status-close, with main still at M, returns failure. The PR and owning issue then get "restage failed: the decision did not finish. Retry by dispatching Site main restage …" while the newer run is already deciding the same commit. A dispatch would only queue another decision.

**Severity:** rare and harmless to records, but noisy and misleading. It is a red check on M next to the green one from the newer run.

**Treatment:** when `gates.decide === 'cancelled'` and main is current, end neutral and quiet ("a newer run for this commit decides"). If the newer run could have been cancelled by the owner instead, keep it red. Regression: the matrix row for decide cancelled with main current.

## Observations (not findings)

- **O-1:** a dispatch now runs the full `evaluate` before `force` overrides it (main-restage.cjs:631-651). Before the fix, a dispatch returned before `trustEntries`, `mergeTrust` and `firstParents`. A transient API error in those calls now fails the D-7 retry the same way it failed the original run. I found no deterministic throw: `chainFollows` catches, `mergeTrust` returns null and authentication ignores bad candidates. So this is a robustness note only.
- **O-2:** a decide failure reads "Main `…` restage failed: the decision did not finish", although no restage was decided. "decision failed" would be more accurate.
- **O-3:** the reason strings nest parentheses inside "needs a restage (…)". This is cosmetic.
- **O-4:** when a PR staging is refused as a staged head (S1, or the preview or label route), the owner learns why only from the decide job log. In bootstrap the comment says "no record to carry (bootstrap …)" instead. Optionally add the refusal to the hint.
- **O-5:** a violation's restaged status still reads "is eligible (owner-merge violation: no automatic production)". This is pre-existing and acceptable.

## Proposed regressions (owner: tests/main-restage.test.cjs; the profile row is already registered)

1. **E5-1:** every owner-trust restage after an uncleared violation prints the clearance sentence: drift, unreadable chain, failed build, and a dispatch with different output.
2. **E5-2:** in `authenticate`, an identical tree whose PR staging has a non-owner `triggering_actor` or a different job table falls back to the attested record. Alternatively, the guide limitation covers this case.
3. **E5-3:** `outcome` with `gates.decide === 'cancelled'` and main current gives neutral and quiet.

These are proposals, not executed suite cases. The journeys ran as scratch scripts only.

## Verdict

**No blocking findings. Changes recommended (3 Minor).**

- **Round 4:** E4-1, E4-4 (all four parts) and E4-5 are verified fixed. E4-2 is fixed for equal output. E4-3 is accepted as a documented limitation.
- **New:**
  - E5-1: the clearance announcement is missing on non-equal restages after a violation. This is the common path, and the guide promise is broken there.
  - E5-2: an identical-tree merge whose PR staging was not owner-triggered shows "eligible (carried)", yet production refuses M.
  - E5-3: a decide cancelled by its concurrency group gives a red check and a dispatch hint.
- **Live CI:** the preview is green. Change admission is blocked only by Draft-deferred, and the required checks are deferred by the draft. `mergeable: true`, `mergeable_state: blocked`.
