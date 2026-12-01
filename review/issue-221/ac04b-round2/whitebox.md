# PR 241 round 2: White-box QA report

- Role: White-box QA (`agents/reviewers/white-box-qa.md`, sha256 832762ea…596f; common contract `agents/reviewers/README.md`, sha256 725c8432…a0a8; packet `/tmp/iter3/prB-packet-r2.md`, sha256 02184da1…261a0d)
- Candidate: `e65623f02eeb63e7184c65733aa30d910f9fc6cd` (work/issue-221-drift). Base: `6dbe29db084d729a61a049a8d5bd0e65e0514383`
- Isolation: a detached scratch worktree, `/tmp/wbqa` (`git worktree add --detach`). I made no edits to `/home/user/oborskyivitalii` and did not write to GitHub. Every mutant was reverted after its run. `git status --short` in the worktree is clean at the end (the only untracked content is `node_modules` from `npm ci --ignore-scripts` in the two toolchains).
- Environment: node v22.23.5, Python 3.13.18. The GIT_CONFIG_* and GIT_ASKPASS variables were unset for every run.
- Time used: about 45 minutes in total.
- Peer reports and round 1 reports were not read. This judgment is independent.

## Verdict

**Changes requested.** The changed code is not at fault. The problem is how the DRIFT and BASE claims are worded.

- No mutant exposed a defect in the code. Every surviving mutant below is a test gap. In each case I read the code and it behaves correctly.
- However, several survivors disprove specific claims in `.github/acceptance/issue-221.json` for AC04 DRIFT and BASE. Those claims say the fixtures verify behaviour that no test actually detects when it is broken.
- Fixing this means adding the focused tests listed below or narrowing the wording. Findings F1 to F4 are blocking for acceptance of DRIFT and BASE as worded. Neither change requires editing production code.

## Executed suites at the candidate head (no mutation)

| Suite | Result | Time |
| --- | --- | --- |
| tests/main-restage.test.cjs | 25/25 pass | 1s |
| tests/staging.test.cjs | 19/19 pass | 21s |
| tests/review-flow.test.cjs | 21/21 pass | 22s |
| tests/auto-stage.test.cjs | 20/20 pass | 2s |
| tests/delivery-admission.test.cjs | 23/23 pass (see note) | 6s |
| tests/content-baseline.test.cjs | 14/14 pass | 19s |
| tests/release-controller.test.cjs | 33/33 pass | 189s |
| tests/content-delivery.test.cjs | 11/11 pass | 21s |
| `python3 -m pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 8 passed | 105s |

Notes on the first runs:

- **Missing toolchain dependencies.** Before `npm ci --ignore-scripts` in `tools/quality/toolchain` and `tools/publishing/toolchain`, a fresh worktree failed in four places, all with MODULE_NOT_FOUND for `yaml` or "Publisher dependencies are missing":
  - main-restage test 14
  - release-controller, all 33 tests
  - content-delivery, 5 tests
  - delivery-admission test 23 (failed once)

  These are environment failures. After installing the dependencies, all of these suites pass.
- **delivery-admission test 23.** The first run failed with `TypeError: Cannot read properties of undefined (reading 'decision')` at `tests/delivery-admission.test.cjs:1398`. That means `workflowGuideReview` returned a blocker: the `check_ri_ci.py guide-review` subprocess exited non-zero, or hit its 30s timeout at `tools/quality/delivery-admission.cjs:396-406`. The test passed in three later runs. I could not reproduce it, so the cause is undiagnosed. It is informational only, but a 30s subprocess timeout is a plausible source of flakiness.

## Mutation campaign

- **Method.** A hand-written runner (`/tmp/wbqa-mut/run.cjs`, mutants in `/tmp/wbqa-mut/mutants.cjs`) applies one exact, unique string replacement and runs the chosen suites. It counts a mutant as KILLED if any test fails, and restores the file afterwards. Raw output is in `/tmp/wbqa-mut/round1.txt` and `round2.txt`.
- **Round 1.** All 135 mutants ran against `tests/main-restage.test.cjs`: 70 killed, 65 survived.
- **Round 2.** Survivors were rerun against every suite that loads the mutated module:
  - review-flow, for the review-flow mutants
  - content-baseline and content-delivery, for content-baseline
  - delivery-admission and prototype-admission, for delivery-admission
  - content-delivery, for artifact

  Round 2 killed two more, CB1 and AR10.
- **Mutants not escalated further:**
  - The staging-policy record-path survivors only got a partial round 2. SP3 survived content-delivery plus publication-records, and I stopped that run because of the 297s cost. publication-records and content-delivery only check workflow text (`grep` at `tests/publication-records.test.cjs:985-991` and `tests/content-delivery.test.cjs:120,167`). The release-controller fixtures only build the identical-tree derivation. Neither can reach the record branch.
  - Mutants in `main-restage.cjs` are loaded only by `tests/main-restage.test.cjs`. `staging.test.cjs` only reads the workflow text at lines 993 and 1014.
  - The Python acceptance tests only add string-presence checks. None of them match a surviving mutant's text.

### Killed (the guards that are actually protected)

| Area | Mutants | What is protected |
| --- | --- | --- |
| Owner trust | OM2, OM3 | AC03 timeline rule; a violation stays a violation |
| `rangeTrust` | RT1–RT6 | null fails closed, a violation taints, a clear stops the walk, order of checks, a tainted source |
| `decide` | DE1, DE2, DE3, DE5, DE6, DE7 | superseded, violation restage, twoParent, carried equality, source trust, staged-head range trust |
| `evaluate` | EV1, EV3, EV5, EV11–EV14 | superseded walk enabled, force restages, M's own trust, chainFollows gate, carried algorithm, version and manifest |
| `chainFollows` | CF1, CF2 | link bound; a missing source refuses the carry |
| `verifyAttestation` | VA1–VA7 | gh exit status, run invocation, event, ref, build config, `--deny-self-hosted-runners`, signer identity |
| Records | AC1, AC4, AF1–AF3, RI4, VR3 | record main, verification invoked, requireTrust, chain digest, attempt match on links, newest wins, restaged has no source |
| `outcome` | OU1, OU2, OU3, OU5 | moved main is superseded and neutral; a restage needs the record job; disabled |
| `sourceRun` | SR2, SR3 | event, same repository |
| staging-policy | SP1, SP2, SP11–SP14, SP16, SP18, SP19, SP23, SP24 | typed fallback only, release PR is the PR of M, restage job table, requireTrust default and assert, eligibility, record main, both manifests, plain build commit and status |
| artifact | AR1, AR5, AR7, AR8, AR9, AR10 | derivation, staged source commit, plain commit and digest, generation digest, identical-path tree check |
| delivery-git | DG1, DG2 | criss-cross fails closed; `--all` |
| review-flow | RF1–RF5, RF7–RF10 | inMainHistory both statuses, controllerInHistory assert, exact-tip rule, dispatch owner, the target is still main, event, ref, protection |
| content-baseline | CB1 | base must be main history |

### Surviving mutants that matter

| ID | Mutation (file:line) | Why it matters | Severity |
| --- | --- | --- | --- |
| AF4 | `acceptedFromRecord` reads each carried link with `download()` and skips `authenticateCandidate` (`tools/staging/main-restage.cjs:471`) | DRIFT says records are read only through Sigstore verification. Production would follow an unverified link to choose the staging run. No test carries an unverifiable link. | Medium, F1 |
| EV4 | The force (dispatch) restage returns `trust: 'owner-merge'` instead of `ownerTrust` (`main-restage.cjs:541`) | The workflow writes `decision.trust` straight into the record (`site-main-restage.yml:768,780`). A dispatch retry of a violation merge would produce a production-eligible record. DRIFT says such a record is "never production-eligible". | Medium, F2 |
| DE8 | Carried trust becomes `carried.record.trust` and the range walk is skipped (`main-restage.cjs:172`) | DRIFT says a violation or direct push in the range taints. No test checks carried decide or evaluate when the range holds a violation or null. | Medium, F3 |
| EV18 | The staged-head range is computed from `parents[0]` instead of `mergeBase(H, M^1)` (`main-restage.cjs:564-565`) | The evaluate integration never checks that the range covers commits merged after the PR base. Intermediate violations would not taint a staged-head record. | Medium, F3 |
| EV6, EV7 | `cleared` accepts any owner record, or any restaged record including violation ones (`main-restage.cjs:556`) | DRIFT says only "a newer restaged owner record" clears. Under EV7 a violation restage would launder older taint. Not tested. | Medium, F3 |
| VA9 | The expected invocation always uses `/attempts/1` (`main-restage.cjs:343-345`) | Every fixture uses attempt 1, so "bound to run attempt" is never distinguished from "bound to run". | Low–Medium, F5 |
| SP21 | `validate()` no longer calls `validateRecordPath` (`tools/release/staging-policy.cjs:291`) | The tests only call `validateRecordPath` directly (`tests/main-restage.test.cjs:1046-1078`). The three-manifest rule is unprotected in `validate()` and `bind()`. | Medium, F4 |
| SP26 | `recordBinding.staged` is taken from the plain report instead of hashing `generation/public` (`staging-policy.cjs:413`) | The staged-bytes hash at bind time is untested. | Medium, F4 |
| AR12 | `stagedGeneration` drops the `recordGeneration` call (`tools/quality/artifact.cjs:450`) | With `acceptedRecord` set, the tree check (line 453) and the fingerprint check (line 468) are skipped as well. Nothing ties the build to the record. Only `recordGeneration` is tested directly (`tests/main-restage.test.cjs:1082+`). The build and stagedGeneration wiring is unprotected. | Medium, F4 |
| SP5–SP8 | Record path, PR-staging branch: removed staged PR head, staging run and attempt equality, and the owner `triggering_actor` check (`staging-policy.cjs:166-171`) | The production fixture only covers `staging.kind === 'restage'`. The staged-head and carried-from-staged-head production branch is never executed. | Medium, F6 |
| SP4, SP17, AR4 | Tree binding removed: release source tree against the record tree, `record.tree` against the manifest, `record.tree` against HEAD's tree (`staging-policy.cjs:157,226`, `artifact.cjs:422`) | No test detects tree substitution at any of the three layers. In practice M fixes its tree, and record.main is checked (killed), so the risk is limited. | Low, F6 |
| SP9, SP10 | Restage run path and head_branch checks removed (`staging-policy.cjs:178-179`) | Defence in depth behind the job table and the attestation. Untested. | Low |
| SP15, AR2, AR3 | `sourceCommit === mergedSource`, `authentication.sourceCommit === HEAD`, `record.main === HEAD` (`staging-policy.cjs:221`, `artifact.cjs:420-421`) | Partly redundant with killed checks (SP16, AR5). Untested. | Low |
| DA1 | `stageIdentity` accepts any controller (`tools/quality/delivery-admission.cjs:745-748`) | BASE says later staging phases refuse a diverged controller. Only `controllerInHistory` is tested. The stageIdentity call site is not. | Medium, F7 |
| DA2 | Change admission goes back to plain `git merge-base` (`delivery-admission.cjs:460`) | BASE claims single merge-base binding in Change admission. The criss-cross case there is untested; only the `delivery-git.mergeBase` unit test covers it. | Medium, F7 |
| CB4 | The content-baseline base goes back to the main tip (`tools/quality/content-baseline.cjs:501`) | BASE claims merge-base binding in content baseline. Not detected. | Medium, F7 |
| OU4 | `action === 'record'` reports success even when the record job failed (`main-restage.cjs:664`) | The Main staging check would say "eligible" with no record. | Low–Medium |
| OU6 | The restaged outcome loses the violation trust (`main-restage.cjs:667`) | The status text would drop "no automatic production". Display only; the record keeps its trust. | Low |
| CF3, CF4 | `chainFollows` ignores a digest change, or treats exceptions as followable (`main-restage.cjs:619,622`) | Liveness only: production still refuses (AF2 is killed), but the main restage would carry instead of restaging. | Low |
| EV2 | The superseded walk does not stop at M (`main-restage.cjs:533`) | An older recorded ancestor would wrongly supersede M. Untested. | Low–Medium |
| EV17 | Superseded on an index entry without authentication (`main-restage.cjs:534`) | Untested. | Low |
| SR1 | `sourceRun` drops the `run.path` check (`main-restage.cjs:38`) | `workflow_run` matches by workflow name. Only the path check stops a same-named workflow file from triggering. Untested. | Low–Medium |
| RF6 | A re-run's `GITHUB_TRIGGERING_ACTOR` check removed (`tools/staging/review-flow.cjs:118-120`) | Untested. | Low |
| RF11, RF12 | Recovery: the state's workflow must match where it was found; the latest finished promote is chosen across the two workflows (`review-flow.cjs:577,566`) | Untested. | Low–Medium |
| OM1 | `ownerMerge` ignores `pr.auto_merge` (`main-restage.cjs:51`) | The timeline rule is killed. This extra signal is not. | Low |
| CB2, CB3 | Content-baseline record wiring | Declared untested in DRIFT ("wiring only; no fixture runs that path"). Consistent with the wording. | Info |

Mutants that are equivalent or low value: VA8 (equivalent: `certificateOf(undefined)` asserts anyway), VR1 and VR2 (equivalent while `validateRecord` enforces the trust list), DE4, EV8, EV9, EV10, EV15, EV16, AC2, AC3, AF5, RI1, RI2, RI3, RI5, OM4, RM1, RM2, SP3, SP20, SP22, SP25, AR6, AR11.

- EV10 matters little because the workflow passes a strict boolean (`site-main-restage.yml:197-198`).
- AR11 also removes the fingerprint guard on the identical-tree path. That guard was untested at base as well, and it survived content-delivery.

## Findings

- **F1. Medium, blocking for DRIFT as worded.** No test protects the attestation of carried-chain links on the production read path (AF4).
  - DRIFT says "records read only through a mocked Sigstore verification".
  - Proposed test: a carried chain whose source link fails `attestingRunner`, or is signed by another run, must make `acceptedFromRecord` reject.
  - Add it to the existing `tests/main-restage.test.cjs`, which is already in the `test_merge_drift` profile.
- **F2. Medium, blocking for DRIFT.** No test checks that an owner dispatch on a violation merge keeps `trust: 'violation'` (EV4).
  - The code at `main-restage.cjs:541` is correct, but the "never production-eligible" invariant for the D-7 retry path is not executed.
  - Proposed test: call `evaluate({force: true, merge: {ownerMerge: false}})` and assert that `trust === 'violation'`.
- **F3. Medium, blocking for DRIFT.** The range taint and the clearing rules are only unit-tested on `rangeTrust` and `decide` for staged-head, not across the carried path or the evaluate range derivation (DE8, EV18, EV6, EV7).
  - Proposed evaluate fixtures:
    - carried from L across an intermediate violation or direct push, which must give violation or restage
    - a staged-head merge with a violation merged after the PR base
    - a restaged violation record, or a carried record, in the range, which must not clear
- **F4. Medium, blocking for DRIFT ("three equal plain manifests").** The three-manifest rule is only tested on the helper functions, not where it is wired in (SP21, SP26, AR12).
  - Proposed tests:
    - `policy.bind` or `validate` on a record-derivation admission whose staged generation bytes differ
    - `artifact.build(..., {acceptedGeneration, acceptedRecord})` must reject a mismatching record
- **F5. Low–Medium.** The attempt binding is not distinguished, because every fixture uses attempt 1 (VA9).
  - Proposed test: an attestation for attempt 2 offered against a candidate claiming attempt 1.
- **F6. Medium.** The production record path for `staging.kind === 'pr'` (staged-head, or carried to a staged-head) is never executed (SP5–SP8). The tree binding is untested at all three layers (SP4, SP17, AR4). DRIFT does not single these out, but the PR-staging owner and attempt checks are the authority for that branch.
- **F7. Medium, blocking for BASE as worded.**
  - BASE claims merge-base binding "in staging target, Change admission and content baseline", and that "later staging phases … refuse a diverged one". The following call sites are not covered by any mutation-sensitive test:
    - Change admission (DA2)
    - content baseline (CB4)
    - `stageIdentity` history check (DA1)
  - These sites are only static string checks in `tests/test_issue221_acceptance.py:190-200`:
    - Basic checks and Navigation shell (`site-checks.yml`)
    - `check_ri_ci.single_merge_base`. No test executes it; `grep` finds no reference in `tests/test_ri_ci.py`.
    - the staging target's inline `singleMergeBase` (`site-color-review.yml`)
  - Only `delivery-git.mergeBase` and `controllerInHistory` run dynamically.
  - Either add fixtures (a criss-cross repository through `collect`, through `selectAccepted`, and a diverged controller through `stageIdentity`), or narrow BASE to say that those sites are verified by wiring text only.
- **F8. Low.** Some status and recovery behaviour is not covered by any test: OU4, OU6, EV2, SR1, RF11, RF12. Non-blocking. Add these cases when the related files are next touched.
- **F9. Info.** A delivery-admission test 23 failure was observed once and is undiagnosed (see the notes above). Consider a longer timeout or capturing the checker's stderr in the test.

## Coverage of DRIFT and BASE as now worded

| Claim | Status |
| --- | --- |
| Decision staged-head, carried, restage, superseded | Covered |
| Owner dispatch always restages | Covered (EV3); trust on dispatch not covered (F2) |
| Owner trust by the AC03 timeline rule | Covered |
| Violation always restages | Covered (DE2) |
| A violation record is never production-eligible | Covered (AF1, SP14); dispatch path missing (F2) |
| Range taint, fail closed, clear by a newer restaged owner record | Partly covered: unit level yes; carried and evaluate integration no (F3) |
| Carry only from a followable chain | Covered (EV11, CF1, CF2) |
| Sigstore binding to attempt, event, ref, build config | Mostly covered: event, ref and build config yes; attempt not distinguished (F5); chain links not verified (F1) |
| Typed fallback only | Covered (SP1) |
| Release PR is the PR of M | Covered (SP2) |
| Restage job table | Covered (SP11) |
| Three equal plain manifests | Helpers covered; the wiring in validate, bind and build is not (F4) |
| Overtaken restage ends superseded | Covered (OU1, OU2) |
| Content-baseline record reuse | Declared wiring only; consistent |
| BASE: single merge-base or fail closed in the shared helper | Covered (DG1, DG2) |
| BASE: Basic checks, Navigation, staging target | Static text only |
| BASE: Change admission and content baseline | Not covered (F7) |
| BASE: later phases accept a history controller and refuse a diverged one | `controllerInHistory` covered; `stageIdentity` not (F7) |

## Evidence locations

- Scratch worktree: `/tmp/wbqa`, detached at e65623f0 and clean.
- Suite logs: `/tmp/wbqa-logs/*.log`
- Mutation runner, mutants and results: `/tmp/wbqa-mut/run.cjs`, `/tmp/wbqa-mut/mutants.cjs`, `/tmp/wbqa-mut/round1.txt`, `/tmp/wbqa-mut/round2.txt` (the round 2 output stops at SP3 because I stopped that run)
