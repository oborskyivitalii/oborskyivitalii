# PR 241 round 4: White-box QA (issue 221 AC04 part 2, DRIFT and BASE)

- Role: White-box QA (agents/reviewers/README.md and white-box-qa.md at the candidate head). First judgment for round 4. I read only the round 3 white-box report and its own mutation scripts (same role, prior round). I did not read any round 4 peer output.
- Candidate: `257cc8b16f34e2c5911a8ef81f59a4ef890c9007` (work/issue-221-drift). Base `6dbe29db084d729a61a049a8d5bd0e65e0514383`. Fix commit under test: `b78c37a8`.
- Claims checked: the AC04 DRIFT and BASE `automated_scope` in .github/acceptance/issue-221.json, and the "Round 3" dispositions in review/issue-221/2026-12-01-ac04b-review-rounds.md.
- Isolation: detached worktree `/tmp/wbqa4` at the candidate. `npm ci --ignore-scripts` ran in tools/quality/toolchain and tools/publishing/toolchain (exit 0). GIT_CONFIG_* and GIT_ASKPASS were unset. Nothing was edited in /home/user/oborskyivitalii, nothing was committed, and nothing was written to GitHub. After the runs `git status` in the worktree was empty, and the worktree was then removed.
- Mutation scripts and raw results: /tmp/review-out/iter4/prB-r4-whitebox-mutants/
  - m1.py builds m1.json (63 mutants). Results are in r1.json and r1.log.
  - m3.json holds S3e. Its result is in r3.json.
  - m2.json and r2.json hold the probe runs.
  - probe-tail.cjs holds the scratch probe tests.
  - mut.py is the harness: one exact string replacement per mutant, then run the named suites, then restore the file.

## Verdict

**Changes required. There are test gaps, and no decision-logic defect was found.**

All six round 3 survivors named in the brief are now killed: E5, C2, F2, C7, C8 and the waived-head fallback (S3, S3b). The new statusText branches and outcome gates are pinned.

Four groups of surviving non-equivalent mutants still contradict a written claim:

| ID | Severity | Claim it contradicts | Surviving mutant(s) |
|---|---|---|---|
| WB4-1 | Major | Carried range "(L, M]", checked with argument-sensitive stubs | E5e |
| WB4-2 | Medium | Evidence margin covers "every public, gate and report artifact" | C7b, C7c |
| WB4-3 | Medium | Plain build "takes the caller's step limit (--timeout-seconds)" | T1, T2 |
| WB4-4 | Medium | Production owns the content-baseline trust rule in publicInputs | P1, P2, P3 |

## Executed suites (unmodified candidate)

| Suite | Result |
|---|---|
| node --test tests/main-restage.test.cjs | 40 pass, 0 fail, about 1 s |
| cd tests && python3 -m pytest -p no:cacheprovider -q test_issue221_acceptance.py | 8 passed (96 s; again 94 s) |

tests/staging.test.cjs, tests/auto-stage.test.cjs and tests/pages-migration.test.cjs also passed unchanged whenever a mutant that does not affect them was run against them.

Note on staging.test.cjs: it fails while any extra file sits in tests/. Its test-inventory test (test 19) checks that every test module is declared. My scratch probe caused one false kill this way (S3e). I deleted the probe and reran S3e; that rerun is the one counted.

## Accounting

- 64 mutants in total: 43 killed, 21 survived.
- Mutant OGW killed once through the pytest suite. A manual rerun with the same mutation gave 8 passed, so it is counted as survived (flaky first run).
- Of the 21 survivors:
  - **Contradict a claim (findings below):** E5e, C7b, C7c, T1, T2, P1, P2, P3, S3e, SH3, C8b, OGW, OG3, OG4.
  - **Equivalent or effectively equivalent:**
    - SH2 is equivalent by construction: `{basis:'restaged', run, attempt}` reads the same run.
    - C6 drops `!expired` while still requiring `expires_at` to be after the margin. GitHub only marks an artifact expired after `expires_at`.
    - C9 accepts duplicate artifact names. Artifact names are unique within a run.
  - **Consistent with wording that is already accepted:**
    - S5b: content-baseline passing the PR head. DRIFT says "wiring only; no fixture runs that path".
    - SP2: the record tree check when source is M. This is round 3 S7, accepted as defence in depth.
    - ST6: violation text on a restaged outcome. This text predates round 3 and is not a new claim.

## Round 3 survivors: confirmed killed

| Mutant | Location | Killed by |
|---|---|---|
| E5 (merge-base becomes first parent), E5b (arguments swapped), E5c (range from first parent), E5d (criss-cross not failing closed) | main-restage.cjs:571-572 | test 36 "range starts at the merge-base … (WB3-1)" |
| E5f (carried range not from git) | main-restage.cjs:603 | tests 17 and 28 |
| C2 (`>=` becomes `>`), C2c (links = 0), C2b (bound minus 1) | main-restage.cjs:626 | test 38 (C2b also by test 19) |
| F2 (reader bound removed), F2b (`<=`), F2c (bound minus 1) | main-restage.cjs:473 | test 38 |
| C7 (public only), C7d (gate dropped), C7e (`some`) | main-restage.cjs:657 | test 39 |
| C8 (record run/attempt for a staged-head root), C8c | main-restage.cjs:648-649 | tests 10, 26 and 39 |
| C4, C5 (margin 0), C5b (margin 2 days) | main-restage.cjs | tests 29 and 39 |
| SH1 and SH4 (staged-head evidence gate removed) | main-restage.cjs:575-582 | tests 36 and 39 |
| S3 (rethrow removed), S3b (waived head left untyped), S3d (tree-differs left untyped) | admission.cjs:299-338 | test 24, production record path |
| S1, S2, S2b (typed list), S5, S9, SP1 (`requireTrust ?? false`) | staging-policy.cjs | tests 11 and 24 |
| ST1 to ST5 (restage summary, reason, inherited text, Cause, mainMoved hint) | main-restage.cjs:663-704 | tests 31 and 32 |
| OG1, OG2, OG5, OG6, OG7, OG8 (gates, red on failure, mainMoved flag, restaged reason) | main-restage.cjs:713-750 | tests 20, 31 and 32 |
| T3 (validation removed), T4 (loose pattern) | output-digest.cjs:243 | test 40 |

## Findings

### WB4-1 (Major): the carried range "(L, M]" is not pinned to the recorded ancestor L

- **Claims:**
  - DRIFT: "a violation in the range (… or in (L, M]) … makes an owner merge restage".
  - Round 3 disposition WB3-1: "The carried range is checked the same way" (argument-sensitive git stubs).
- **Surviving mutant E5e**, tools/staging/main-restage.cjs:603:
  ```js
  const range = git.firstParentRange(entry.sha, main);
  // mutated to
  const range = git.firstParentRange(head.parents[0], main);
  ```
- **Why it survives:** every carried fixture puts the record on the first parent itself (L = P1). This holds for evaluateArgs, the new test "evaluate carried: the range is (L, M] for the recorded ancestor L" (tests/main-restage.test.cjs:1554) and the chain-bound tests. With L = P1, `entry.sha` equals `head.parents[0]`, so the argument-sensitive stub cannot tell the two apart. Test 1287 ("a violation in (L, M]") uses a stub that ignores its arguments.
- **Why it is not equivalent:** the nearest record L is older than P1 whenever P1 has no record. That happens when:
  - P1's run was overtaken by M's record and ended superseded, a common race when merges come quickly;
  - P1's restage failed;
  - staging was disabled.

  The mutant then shrinks the range to (P1, M]. A violation at P1 or between L and P1 no longer taints M. M gets an owner-trust carried record and becomes production-eligible with the violation's changes. This fails open.
- **Executed probe** (scratch test, since deleted). M has parents [P, H]; P has parent L; only L has a record; P is an auto-merge (violation) merge; the stub returns [M, P] only for `from = L`.
  - Candidate: `{"action":"restage","reason":"inherited owner-merge violation; the restage clears it"}`.
  - E5e: the probe fails (M carries).
- **Treatment:** add this fixture with L older than P1 (record on L, none on P1, a violation at P1, argument-sensitive range stub).

### WB4-2 (Medium): "every public, gate and report artifact" is tested for the gate and the first report only

- **Claims:**
  - DRIFT: "a staged-head decision needs the same of its PR staging evidence (every public, gate and report artifact)".
  - Round 3 disposition WB3-3: "each of the gate and report artifacts".
- **Surviving mutants**, tools/staging/main-restage.cjs:657:
  - **C7b** drops `expected.public`: `[expected.gate, ...expected.reports]`.
  - **C7c** keeps only the first report: `[expected.public, expected.gate, expected.reports[0]]`.
- **Why they survive:** test 39 (tests/main-restage.test.cjs:1622) expires every artifact of run 30, then only `names.gate`, then only `names.reports[0]`. Public alone is never expired. The other five reports are never expired alone: prepublication-verified, the host, static and staging reports, and site-staging-promotion.
- **Consequence:** production's `stagingArtifacts` (staging-policy.cjs) requires all of these artifacts unexpired. Under either mutant, production can meet expired evidence and refuse. That is the blocked-production class of round 2 E2-1 that the margin was added to prevent.
- **Executed probe:** expiring only `site-public-review-30-1`, or only `site-staging-promotion-30-1`.
  - Candidate: drift restage.
  - C7b and C7c: the probe fails.
- **Treatment:** loop the single-artifact expiry over `[names.public, names.gate, ...names.reports]`.

### WB4-3 (Medium): `--timeout-seconds` is validated but its value is never shown to reach the build

- **Claims:**
  - Commit b78c37a8: "Plain build takes the caller's step limit (--timeout-seconds)".
  - Round 3 disposition F-4: "`output-digest.cjs build` takes `--timeout-seconds` … Test."
  - The test is named "plain build limit: the CLI takes the caller step limit, and the record path uses it (F-4)".
- **Surviving mutants**, tools/quality/output-digest.cjs:244-248:
  - **T1** drops the argument: `buildAt(root, options.rev, directory)`. The build then uses the 3-minute default for each of `npm ci` and `artifact.cjs build` instead of 420 or 540 seconds.
  - **T2** uses a minutes multiplier: `* 60000` instead of `* 1000`.
- **Why they survive:** test 40 (tests/main-restage.test.cjs:1656) only checks that bad values exit nonzero, and that the workflow text contains `--timeout-seconds 420` and `--timeout-seconds 540`.
- **Consequence of T1:** record-path builds would be cut at 3 minutes per step. This is the very failure F-4 was meant to prevent.
- **Treatment:** have `buildAt` take a run function, or export a small parser, and assert that the timeout is 420000 ms for `--timeout-seconds 420` and the default when the flag is omitted.

### WB4-4 (Medium): the publicInputs trust rule has no test at all

- **Claims:**
  - Round 3 disposition Code m-3: "production now passes `false` (the content-baseline reuse rule) and `deepEqual` refuses any other recorded value".
  - Commit b78c37a8: "Production owns the content-baseline trust rule in publicInputs".
- **Surviving mutants**, tools/release/actions.cjs:157-164:
  - **P1** reverts to `requireTrust: baseline.authentication.requireTrust ?? true`, so the candidate's manifest chooses the rule again.
  - **P2** uses `requireTrust: true`.
  - **P3** deletes `assert.deepEqual(accepted, baseline.authentication, …)`.
- **Executed:** all three survived tests/main-restage.test.cjs and tests/pages-migration.test.cjs. `grep -rn publicInputs tests/` finds no test that calls it. tests/release-controller.test.cjs loads actions.cjs only for `compose` and the prepared archive.
- **Treatment:** add a unit test for `publicInputs` with stubbed `read`/`save` (or temporary files) and a stubbed `authenticate`:
  - assert that it is called with `{requireTrust: false}`;
  - assert that a baseline recording `requireTrust: true` is refused by deepEqual.

  Otherwise, state in the disposition that this change is not tested.

### WB4-5 (Minor): "any other staging-evidence error keeps the original path" is pinned for a non-assertion Error only

- **Claim (DRIFT):** "the waived-head path runs in a fixture; any other staging-evidence error keeps the original path".
- **Surviving mutant S3e**, tools/staging/admission.cjs:337. It survived main-restage, staging and auto-stage:
  ```js
  if (error.message !== 'missing staging admission') throw error;
  // mutated to
  if (error.message !== 'missing staging admission' && error.code !== 'ERR_ASSERTION') throw error;
  ```
- **What the mutant does:** every assertion failure in `stagingEvidence` becomes MERGED_HEAD_UNSTAGED. That includes a newest staging attempt that failed, an actor that is not the owner, and a run that did not succeed. Production then reads M's record instead of refusing.
- **Why it survives:** the test (tests/main-restage.test.cjs, the production record path) only throws `new Error('checks API unavailable')` from `listForRef`.
- **Impact:** limited, because M still needs an attested, production-eligible record. But it departs from the policy the claim states. Round 3 WB3-4 asked for the failed-newest-attempt case.
- **Treatment:** add a Staging admission check whose newest bound attempt concluded `failure`, and expect a rejection with no record read.

### WB4-6 (Minor): the staged-head evidence attempt is not pinned

- **Surviving mutants:**
  - **SH3**, main-restage.cjs:579: `attempt: stagedHead.attempt` becomes `attempt: 1`.
  - **C8b**, main-restage.cjs:649: `const attempt = 1`.
- **Why they survive:** every fixture uses attempt 1, and `evidenceArtifacts` lists names only for attempt 1. Artifact names carry the attempt (`names(run, attempt)`).
- **Executed probe:** `stagedHead = {run: 30, attempt: 2}`.
  - Candidate: drift restage.
  - SH3 and C8b: the probe fails.
- **Risk:** low. Attempts of one run expire at similar times. But the claim "its PR staging evidence" is bound to the attempt.

### WB4-7 (Minor): the record job's gate wiring in the workflow is untested

- **Claim (DRIFT):** "an overtaken restage ends superseded unless a build, check or record job failed".
- **Surviving mutant OGW**, .github/workflows/site-main-restage.yml:827, removes `"record":"{4}"` and `needs.record.result` from `RESTAGE_GATES`. The result:
  - main-restage: survived;
  - pytest acceptance: one failing run that did not reproduce, then 8 passed on manual rerun.
- **Consequence:** an overtaken record-job failure would turn neutral. `outcome()` itself is pinned (OG1, OG2).
- **Treatment:** add a text assertion that `RESTAGE_GATES` names all five jobs and that `outcome` is called with `gates`.

### WB4-8 (Nit): failure reason wording

- **OG3**, main-restage.cjs:736: for action `record`, "the record job failed" becomes "did not finish". Only `conclusion` is asserted.
- **OG4**, main-restage.cjs:744: `failedGates.join(', ')` becomes `failedGates[0]`. Only one gate fails in the fixture.
- Both forms still name a job, so the claim "names the failed job" is only weakly affected.

## Risk to test matrix (round 3 dispositions)

| Disposition claim | Killed | Survivors that contradict it |
|---|---|---|
| B-1 and m-4: waived-head fallback runs in a fixture; other errors keep the original path | S3, S3b, S3d, S1, S2, S2b | S3e (WB4-5) |
| WB3-1: staged-head range from the merge-base, criss-cross fails closed | E5, E5b, E5c, E5d, SH1 | none |
| WB3-1: carried range checked the same way | E5f | **E5e (WB4-1)** |
| WB3-2: writer bound at walkLimit, reader at walkLimit and walkLimit + 1 | C2, C2b, C2c, F2, F2b, F2c | none |
| WB3-3: staged-head decision evidence, staged-head root reads the PR run, every artifact | C7, C7d, C7e, C8, C8c, SH4, C4, C5, C5b | **C7b, C7c (WB4-2)**; SH3, C8b (WB4-6) |
| E3-1 and E3-3: decide summary says "needs a restage"; inherited and other causes are stated | ST1 to ST5, OG6 | none (ST6 predates round 3) |
| E3-5: overtaken failures stay red and name the job; no dispatch hint | OG1, OG2, OG5, OG7, OG8 | OGW (WB4-7); OG3, OG4 (nit) |
| F-4: `--timeout-seconds` | T3, T4 | **T1, T2 (WB4-3)** |
| m-3: publicInputs passes `false`; deepEqual refuses other values | none | **P1, P2, P3 (WB4-4)** |

## Uncovered or not executed

- The inline git lambdas in site-main-restage.yml are still not executed.
- Workflow wiring is checked only as text, or not at all (WB4-7).
- Suites not rerun in this round: release-controller, publication-records, content-baseline and review-flow. Their modules (actions.cjs except publicInputs, content-baseline, review-flow) were not mutated, apart from the P mutants, which have no caller in any test.
- No live GitHub or Sigstore behaviour was observed; that remains DRIFT-RUN.
- The proposed probes were executed in scratch only. They are not part of the candidate.
