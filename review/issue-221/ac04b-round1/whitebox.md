# PR 241 (issue 221 AC04 part 2), round 1: White-box QA

## Verdict

**Changes required.** There are 3 blocking findings: WB-1, WB-2 and WB-3.

- The targeted suites pass at the candidate head.
- Mutation testing found that most of the new security-relevant branches have no test that fails when they are changed.
  - This includes the whole production record path. Removing five of its guards together leaves every targeted suite green.
- Source analysis found one real defect, confirmed by a dynamic probe. The main restage decides owner-merge trust by a weaker rule than AC03 and the repository's own `verifyOwnerMerge` use (WB-1).

## Identity and inputs

| Item | Value |
| --- | --- |
| Role | White-box QA, first judgment (round 1), fresh nonauthor |
| Packet | `/tmp/iter3/prB-packet.md`, sha256 `27b8f9c4…a1a8a420` |
| Common contract | `agents/reviewers/README.md`, blob `68796daa`, sha256 `725c8432…4ea0a8` |
| Role prompt | `agents/reviewers/white-box-qa.md`, blob `f3d5e777`, sha256 `832762ea…28596f` |
| Candidate | `ee93f6067a4b1855821ee3cc9edc9f708dc134f6` (branch work/issue-221-drift, Draft PR 241) |
| Base (merge-base) | `6dbe29db084d729a61a049a8d5bd0e65e0514383` |
| Key source hashes | `tools/staging/main-restage.cjs` `071aed11…`, `tests/main-restage.test.cjs` `580a4d26…`, `tools/release/staging-policy.cjs` `e9b469ae…`, `tools/quality/artifact.cjs` `31b44417…` |
| Isolation | Scratch clone `/tmp/wbqa` checked out at the candidate, plus a base worktree `/tmp/wbqa-base`. The toolchain `node_modules` directories are symlinked (read-only) from the main checkout. `/home/user/oborskyivitalii` was not modified. Nothing was written to GitHub; only read-only REST GET for issue 221. |
| Sources read | The full diff scope, `site-main-restage.yml` (resolve, decide and record jobs), the plan `review/issue-221/2026-12-01-ac04-drift-plan.md` (§5 to §8, revisions 3.3 and 3.4), and the issue 221 body (AC03 trust rule). No peer review output was read. |

Environment: Node v22.23.5 and Python 3 with pytest. The GIT_CONFIG_* and GIT_ASKPASS variables were unset before every run.

## Executed suites (candidate head)

| Suite | Result | Time |
| --- | --- | --- |
| tests/main-restage.test.cjs | 14/14 pass | 0.8 s |
| tests/staging.test.cjs | 19/19 pass | 19 s |
| tests/review-flow.test.cjs | 21/21 pass | 16 s |
| tests/auto-stage.test.cjs | 20/20 pass | 3 s |
| tests/delivery-admission.test.cjs | 23/23 pass (second run, see note) | 6 s |
| tests/content-baseline.test.cjs | 14/14 pass | 20 s |
| tests/release-controller.test.cjs | 33/33 pass (second run, see note) | 203 s |
| tests/delivery-observation.test.cjs | 68/68 pass | 48 s |
| tests/content-delivery.test.cjs (extra: owns `stagedGeneration`) | 11/11 pass | 19 s |
| tests/publication-records.test.cjs (extra: imports staging-policy) | 25/25 pass | 274 s |
| `python3 -m pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 8 passed (includes DRIFT and BASE) | 108 s |

**Note on the first run.** In the first run, delivery-admission #23 failed with `Cannot read properties of undefined (reading 'decision')`, and release-controller failed 33/33 in its hook with "Publisher dependencies are missing".

- Diagnosis: the scratch clone lacked `tools/publishing/toolchain/node_modules`. I symlinked it and both suites passed.
- To confirm the cause, I removed the symlink again and #23 failed again. With the symlink it passes, at base and at head.
- This is an environment artifact, not a candidate defect. These were not blind reruns: the input changed between runs.

## Mutation method

- Harness: `/tmp/wbqa-tools/mutate.cjs` makes one exact single-occurrence string replacement per mutant in `/tmp/wbqa`, runs the listed suites, then restores the file. `git status` was clean (apart from the toolchain symlinks) after every batch.
- Definitions (`m1.cjs`, `m2.cjs`, `m3.cjs`) and raw logs (`/tmp/wbqa-logs/m1.out`, `m2.out`, `m3.out`) are kept.
- Suites per mutant:
  - `main-restage.cjs`: main-restage. It is the only test file that imports the module; `grep -l main-restage tests/*.cjs` shows that staging.test.cjs only names the YAML file.
  - `review-flow.cjs`: review-flow, content-baseline, delivery-admission, staging, auto-stage and main-restage.
  - Other modules: the suites listed in the tables.
- `m3` applied 5 record-path mutants together (SP01, SP05, SP20, AR01, AD01) and ran release-controller, content-delivery and staging. All three suites passed: **SURVIVED**.
  - So no test outside main-restage.test.cjs covers the production record derivation. `grep eligible-main-record|recordDerivation tests/` finds no hit except main-restage.
- Totals: 138 mutants plus 1 combined plus 1 Python mutant.
  - 37 killed and about 100 survived.
  - Equivalent or near-equivalent survivors: MR74 (same string), MR53 (the workflow always passes a boolean), SP21 (identical path), MR21 (gh defaults the issuer), MR22 (gh then fails closed). They are excluded from the findings.

### Killed (test exists and detects the fault)

| Area | Mutants |
| --- | --- |
| decide and rangeTrust | MR01 twoParent, MR04 carried.equal, MR05 M violation, MR06 descendant, MR07 source taint, MR08 direct push, MR09 cleared, MR12 staged-head range |
| validateRecord and productionEligible | MR13, MR14, MR17, MR19 |
| verifyAttestation | MR20 deny-self-hosted, MR23 status, MR24 invocation, MR26 trigger, MR27 source ref, MR28 build config, MR34 verify skipped |
| Other main-restage | MR36 choose order, MR42 requireTrust, MR50 chain follow, MR54 usable, MR73 sourceRun event |
| staging-policy | SP02 release_pr check, SP22, SP23 recordBinding |
| artifact | AR08: the tree guard dropped for all paths (content-delivery) |
| delivery-git | DG01, DG02: `mergeBase` single or criss-cross |
| review-flow | RF02 `inMainHistory` always true (content-baseline); RF05 exact-tip rule (review-flow) |
| content-baseline | CB01: base history check removed |

### Survived (a test should exist but does not)

| ID | Mutation | Location |
| --- | --- | --- |
| MR02, MR03 | decide ignores `stagedHead.equal` / `.accepted` | main-restage.cjs:145 |
| MR10 | `cleared` check by set size instead of the commit | :126 |
| **MR11** | **decide carried passes `'owner-merge'` instead of the source record's trust (the carry launders the taint)** | :161 |
| MR15, MR16, MR18 | validateRecord without trust/basis enum or kind check | :201-208 |
| MR25 | invocation `startsWith` instead of equality (`/attempts/1` accepts `/attempts/12`) | :332 |
| MR29 | certificate taken from another verified entry | :323 |
| MR30, MR31, MR32, MR33 | authenticateCandidate without the main/run/attempt binding or validateRecord | :361-364 |
| MR35 | authenticateEligibility takes the first, not the newest, verified record | :380 |
| MR37 to MR41 | recordIndex without the path, event, run-id, expired or record-job-success filters (plan m-3) | :252-268 |
| MR43 | requireTrust type check | :442 |
| **MR44** | **carried chain: digest equality dropped** | :458 |
| **MR45** | **carried chain: any candidate for the source main, not its exact run/attempt** | :453 |
| MR46, MR47 | chain bound dropped; link authenticated against its own claimed main | :451, :457 |
| MR48, MR49 | staging head/tree taken from the wrong record | :477, :470 |
| MR51 | evaluate never supersedes | :516 |
| MR52 | twoParent ignores which PR head is the second parent | :544 |
| MR55 | usable without the digest format check | :542 |
| **MR56, MR57, MR58** | **evaluate carried: manifest, algorithm or range-null not compared** | :569-574 |
| MR59, MR60 | `cleared` accepts a violation restage or a carried record | :538 |
| **MR61** | **every range commit takes M's own trust: mergeTrust never consulted** | :529 |
| MR62, MR63, MR64 | restage base ignores L; staged range without a merge-base; walk stops on the first unverifiable record | :583, :547, :566 |
| MR65, MR66 | mergeTrust without the merge_commit filter; ambiguous PR list accepted | :113-114 |
| **MR67, MR68** | **ownerMerge ignores `auto_merge` / the merger's login** | :46 |
| MR69, MR70, MR71 | resolveMerge without the head match or reachability; reachable accepts `diverged` | :58, :66, :81 |
| MR72 | sourceRun without the workflow path check | :37 |
| **SP01** | **authenticate falls back to the record path on any error** | staging-policy.cjs:107 |
| SP03, SP04 | record PR / record tree binding dropped | :159, :163 |
| **SP05** | **requireTrust default flips to false** | :145 |
| SP06 to SP11 | staged PR head, staging run, owner actor, restage run path/branch, restage job table dropped | :169-191 |
| **SP12 to SP18, SP20** | **each check in validateRecordPath, and the call itself, removed** | :223-262, :291 |
| SP19 | unknown `derivation` accepted | :282 |
| SP24 | recordBinding algorithm check | :404 |
| **AR01 to AR07, AR09** | **recordGeneration not called, or any one of its checks removed** | artifact.cjs:410-450 |
| DG03 | mergeBase input format check | delivery-git.cjs:230 |
| RF01 | `inMainHistory` accepts `diverged` | review-flow.cjs:98 |
| **RF03, RF04** | **controllerInHistory without the history check / without `controller()`** | :101-106 |
| **RF06 to RF09** | **mainController: dispatch not owner-only, any main tip, any ref, unprotected main (D-7)** | :111-123 |
| RF10 to RF14 | findRecovery picks the oldest; main restage dropped from recovery; workflow binding dropped; issue_comment accepted | :490-570 |
| **AD01** | **verifyMerge tree error untyped (the record fallback never fires)** | admission.cjs:301 |
| AD02, AD03 | identityReport swallows any error; tree always "equal" | admission.cjs:256-279 |
| CB02 to CB05 | reuse requires trust; inspect/tree from the wrong source; base is the tip, not the merge-base | content-baseline.cjs |
| CG01 | verifyReuse uses the wrong source commit on the record path | content-gate.cjs:109 |
| DA01 | stageIdentity accepts any controller | delivery-admission.cjs:744 |
| LK01, LK02, LK03 | main lock holder may name a PR; unknown kind accepted; `mainCurrent` always true | lock.cjs |
| AC01 | publicInputs drops the requireTrust passthrough | actions.cjs:161 |
| PY01 | `check_ri_ci.single_merge_base` `!= 1` changed to `< 1` | check_ri_ci.py:744 |

PY01 detail: I ran `pytest tests/test_ri_ci.py -k guide` under the mutant (5 passed). `grep` finds no test that calls `pull_request_guide_review` or `single_merge_base`.

## Findings

### WB-1 (High, blocking): the main restage classifies owner-merge trust by a weaker rule than AC03

**Evidence**

- `main-restage.cjs:45-47` decides by the current PR field: `ownerMerge = merged_by.login === owner && !pr.auto_merge`.
  - `resolveMerge` (:70) and `mergeTrust` (:116) use it. Those two values become `ownerTrust` and the range trust in `evaluate`, and so the record's `trust`.
- Issue 221 AC03 states the rule: "`merged_by` must equal the owner, and the PR timeline must have no `auto_merge_enabled` event".
- `admission.verifyOwnerMerge` (admission.cjs:228-246) implements that rule with `listEventsForTimeline` and `/^auto_[a-z]+_enabled$/`.
  - The advisory `identityReport` uses it, but the restage decision never reads that report: the resolve job computes `owner_merge` from `resolveMerge`.

**Dynamic probe** (`/tmp/wbqa-probe/owner-merge-probe.cjs`). A PR merged by the owner, with `auto_merge: null` and a timeline holding `auto_merge_enabled` and then `auto_merge_disabled`:

```
main-restage ownerMerge(pr): true
main-restage mergeTrust(M): owner-merge
admission.verifyOwnerMerge: REJECTS - auto-merge was enabled; the owner merge must be manual
```

**Failure mechanism**

- A merge that AC03 defines as a violation is classed as `owner-merge`. So it is not forced to restage: staged-head or carried records become possible for it.
- The direct production path for that merge is still refused, because `verifyMerge` calls `verifyOwnerMerge` first and that error is not the typed fallback.
- But a later owner merge N whose range (L, N] or staged-head range contains it receives `trust: owner-merge` through `mergeTrust`. N's record is then production-eligible through `authenticateRecord`. This is the "carry never launders" invariant (AC03, D-4) broken.
- A second exposure, not verified: whether the GitHub REST `auto_merge` field stays populated after an auto-merge completes. If it is cleared, plain auto-merged PRs also pass this check.

**Tests:** none. MR67 and MR68 survive.

**AC impact:** AC03 trust predicate; AC04 DRIFT ("an owner-merge violation always restages and is never production-eligible").

**Treatment**

- Derive `ownerMerge` and `mergeTrust` from the same timeline predicate as `verifyOwnerMerge`, for example a non-throwing shared helper.
- Add tests: owner merge with auto-merge enabled then disabled → `violation`; non-owner merger → `violation`; such a commit in a carried or staged-head range → `violation`.

### WB-2 (High, blocking): the production record path has no executing test

**Evidence**

- The only record-path tests in `main-restage.test.cjs:465-534` assert:
  - the release_pr mismatch;
  - "no attested record";
  - `recordBinding` with the wrong commit or a failed build.
- The test at :483-486 uses the predicate `error.code !== 'MERGED_TREE_DIFFERS'`. Any rejection satisfies it, so making the fallback unconditional (SP01) survives.
- The following new code has no test:
  - the positive typed fallback (`authenticate` → `authenticateRecord` when the tree differs);
  - the `authenticateRecord` success path for the `pr` kind and the `restage` kind;
  - `validate` with `derivation: eligible-main-record` and the whole of `validateRecordPath`;
  - `bind` on the record path;
  - `artifact.recordGeneration` and its CLI flags `--accepted-record` and `--plain-build`;
  - `content-baseline.inspectAccepted` and `content-gate.verifyReuse` record branches;
  - the `actions.publicInputs` requireTrust passthrough.
- Combined mutant m3 (SP01, SP05, SP20, AR01 and AD01 together) passes release-controller, content-delivery and staging. Every individual SP03 to SP20, AR01 to AR09, CB02 to CB04, CG01 and AC01 mutant survives.

**Failure mechanism**

- Note: `recordGeneration` drops two guards of the identical-tree path: the source-tree check and the fingerprint guard (artifact.cjs:453, :467).
- Its replacement checks (record names HEAD, the plain build of HEAD equals the record, the staged generation equals the record) and the three-manifest check in `validateRecordPath` are the only guards on the new production derivation.
- Any one of them can be deleted or inverted without a failing test, including:
  - requireTrust in both layers (SP05 plus SP12/SP13), which lets an AC03 violation record into production;
  - "production source must be M" (SP14);
  - the digest equalities (SP17, SP18, AR06, AR07).

**AC impact:** AC04 DRIFT ("production re-proves three equal plain manifests"; "readers fall back to the record only for a drifted merge"). Plan revision 3.3 §6/§7 test obligations are not delivered: "carried and staged-head production authenticate, build and bind; manifest mismatch fails; violation record refused; expired chain artifacts fail with a message; content-baseline reuse after a carried merge and the visible fallback".

**Treatment.** Add component tests:

- `authenticate` with a typed tree error → record path; with an owner error → no fallback, asserting the actual message.
- `authenticateRecord` happy path for the staged-head and restaged/carried kinds, plus each binding failure.
- `validate` and `bind` with a record admission: each mismatch fails; requireTrust false fails.
- `recordGeneration` in a temporary git repo, covering each throw.
- The content-baseline and content-gate record branches.

### WB-3 (Medium-High, blocking for the DRIFT claim): the carried decision, trust-range assembly and supersession in `evaluate` are untested

**Evidence**

- The only `evaluate` test (main-restage.test.cjs:407-463) covers staged-head with `listWorkflowRuns: []` (no records) and `firstParentRange: () => [M]`.
- Surviving mutants:
  - MR11 (decide carried launders the source trust);
  - MR56 to MR58 (carried equality: manifest, algorithm, range null);
  - MR61 (mergeTrust never consulted for range commits);
  - MR59 and MR60 (`cleared` accepts a violation or a carried record);
  - MR51 (no supersession), MR62 (restage base not L), MR64, MR65 and MR66.
- Taint inheritance is tested only at the level of `rangeTrust` (test :134). The decide/evaluate integration that wires `carried.record.trust` into it is not tested.

**Failure mechanism.** A one-token edit in `decide` (MR11) or `evaluate` (MR56, MR61) can:

- make a carry clear the violation taint;
- record "equal" for drifted output (no restage: D-1 broken);
- ignore a violation merge in the range.

**AC impact:** AC04 DRIFT (D-1, D-2, D-4). Plan §8 lists tests for "carried equal/different; algorithm mismatch → restage; L pending/failed/superseded → restage; descendant record → superseded; walk limit → restage; restage base is L", and the revision 3 trust test "violation merge superseded, then an equal carry from an earlier L → `trust: violation`". None of these exists.

**Treatment.** Add `evaluate` tests with a records stub (reuse `recordsGitHub` and `attestingRunner`) for each listed case, plus `decide` with `carried.record.trust: 'violation'`.

### WB-4 (Medium): chain following and candidate binding in acceptedFromRecord have no negative tests

**Evidence:** MR30 to MR33, MR35, MR44 to MR49 survive.

**Not tested:**
- a carried link whose digest differs;
- a source with several attempts (only the named run/attempt may be used);
- a missing or expired source (`carried record source is missing or expired` is never hit);
- the chain bound;
- the record main/run/attempt bound to the listing;
- "newest unverifiable, older verified → older".

**Mechanism.** A carried record could be resolved to a different restage of the same main commit, one whose bytes differ (MR45 plus MR44). Production would then bind to the wrong staging run. `validateRecordPath` re-checks the digest only against the top record, and that check is itself untested (WB-2).

**AC impact:** DRIFT (record chain authority). Plan revision 3 §5 says "An unattested, mismatched…" is rejected.

**Treatment:** add these negative cases to the existing chain test.

### WB-5 (Medium): D-7 dispatch rules, BASE controller-history rules and cross-workflow recovery are untested

**Evidence:** RF03, RF04 and RF06 to RF14, DA01, CB05, LK01 to LK03 and PY01 survive.

- `mainController` has no test, although plan §8 promises "dispatch refused on non-main ref, when HEAD ≠ `main_sha`, or for a non-owner".
- `controllerInHistory` is pinned only by a string count in `test_base_binding`.
- `inMainHistory` is tested only against `behind`, never `diverged`.
- `stageIdentity`'s history assertion has no test.
- `selectAccepted`'s default merge-base base has no test.
- `findRecovery` is tested with a single workflow only. Neither ordering by `finished` nor the workflow binding of `recoveryState` is tested.
- Lock-holder takeover in both directions (plan revision 3 R3-07) is not tested; only parse and format are.
- `single_merge_base` in Python has no caller in the tests.

**Mechanism**

- A non-owner dispatch could restage, or a stale SHA could be restaged (D-7).
- A diverged controller could pass the history check (BASE).
- Recovery could select an older package across the two writers and roll the shared alias back.

**AC impact:** AC04 DRIFT (D-7, shared alias) and BASE ("later staging phases accept a controller that is protected main history").

**Treatment:** unit tests for each rule. For findRecovery, two workflows with crossing `completed_at` values.

### WB-6 (Low): smaller missing assertions

- `verifyAttestation`: no test asserts the `--cert-oidc-issuer` or `--repo` arguments (MR21, MR22), and no test checks the invocation-URI equality at the attempt-number boundary (MR25).
  - The code uses equality, so this is a test gap only.
- `recordIndex` filters (plan m-3: record job succeeded in the same attempt) are untested (MR37 to MR41).
  - Defense in depth only, because the attestation binds the run attempt.
- `validateRecord` does not validate `controller`, `from.main` or `from.head`. Readers call `sha()` on `from.*` when they use them.
  - Its kind, trust and basis enums are untested (MR15, MR16, MR18).
- `identityReport` is untested (AD02, AD03). Plan revision 3 §3 asked that "existing callers still reject a non-owner and an auto-merged PR".
- The record job's inline byte-binding assertions (`site-main-restage.yml` record step) are not unit-testable as written. The plan says "restage-side tests for each mismatch". They are covered only by DRIFT-RUN.

### WB-7 (Info): the `cleared` branch cannot be reached under the current trust derivation

- `decide` gives a violation merge `trust: 'violation'` on its own restage (main-restage.cjs:139-144). A commit that `mergeTrust` classes `violation` therefore never has a "restaged owner-trust record of its own".
- `cleared` (evaluate :533-541, rangeTrust :126) never changes an outcome. The test at main-restage.test.cjs:125-132 exercises a state that cannot happen.
- The branch fails closed, so it does no harm. Taint actually clears through a later drift restage (`decide` :175), which matches plan §1 (M-1).
- Treatment: document this, or remove the dead branch. No acceptance impact.

## DRIFT and BASE acceptance coverage

| Claim (issue-221.json AC04 automated_scope) | Covered by an executing test? |
| --- | --- |
| decides staged-head, carried or restage | Staged-head: yes. Carried: `decide` only, not `evaluate` (WB-3). Restage on drift: `decide` only. |
| violation always restages, never production-eligible | `decide` and `productionEligible`: yes. Classification of violation: **no, and defective** (WB-1). |
| direct push or violation in the range fails closed | `rangeTrust` and `decide`: yes. Range assembly via mergeTrust: no (MR61, MR65, MR66). |
| one record per eligible commit, record job only signs, read only via Sigstore | Static signing test and certificate checks: yes. Candidate binding and index filters: no (WB-4, WB-6). |
| production and content-baseline fall back only for a drifted merge | Negative direction weakly covered; any rejection passes (SP01 survives). Positive direction: no (AD01 survives) (WB-2). |
| production re-proves three equal plain manifests | `recordBinding` input checks only. `validateRecordPath` and `recordGeneration`: no (WB-2). |
| BASE: single merge-base; criss-cross fails closed | delivery-git: yes (DG01, DG02 killed). Python `single_merge_base`: no (PY01). site-checks: string count only. |
| BASE: staging and content-baseline bind to the merge-base with the controller's main | content-baseline history check: yes (CB01 killed). Default merge-base: no (CB05). |
| BASE: later phases accept a controller in protected main history | `inMainHistory` 'behind' rejection: yes (RF02). `diverged`: no (RF01). controllerInHistory and stageIdentity: no (RF03, RF04, DA01). |

The DRIFT and BASE checks in `test_issue221_acceptance.py` re-run the same node files and add string-presence assertions. They add no behavioural coverage beyond those files.

## Limits

- I tested only behaviour that can be reached locally. I did not observe GitHub API semantics, Sigstore verification by `gh`, or the inline workflow scripts. `auto_merge` field persistence after merge is unverified (WB-1 states it as conditional).
- No coverage tool was run. Statements about kill and survival are mutation results, not line coverage.
- Survivors in `main-restage.cjs` were run only against main-restage.test.cjs. That is sufficient, because no other test imports the module. Staging-policy and artifact survivors were additionally run against release-controller, content-delivery and staging in the combined m3 mutant. publication-records was not run under mutation (274 s per run), but grep shows it never reaches the record derivation.
- The full node suite was not run, by packet guidance.
