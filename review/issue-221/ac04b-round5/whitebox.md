# PR 241 round 5: White-box QA (issue 221 AC04 part 2, DRIFT and BASE)

- Role: White-box QA (agents/reviewers/README.md and white-box-qa.md at the candidate head). First judgment for round 5. Prior-round input read: the round 4 white-box report (git 6c2a37c3, same role) and its own mutation harness in /tmp/review-out/iter4/prB-r4-whitebox-mutants/. I did not read any round 4 or round 5 peer output.
- Candidate: `09e5688a80f0e578079ee788a1f2f21500c9a6fe` (work/issue-221-drift, main 26afbf03 merged in). Fix commit under test: `68523c3b`.
- Claims checked: AC04 `automated_scope` (DRIFT and BASE parts) in .github/acceptance/issue-221.json; the "Round 4" dispositions in review/issue-221/2026-12-01-ac04b-review-rounds.md.
- Isolation: detached worktree `/tmp/wbqa5` at the candidate. `npm ci --ignore-scripts` in tools/quality/toolchain and tools/publishing/toolchain (exit 0). GIT_CONFIG_* and GIT_ASKPASS unset for every run. Nothing edited in /home/user/oborskyivitalii, no commits, no GitHub writes. `git status` in the worktree was empty after every run; the worktree was then removed (`git worktree remove --force /tmp/wbqa5`).
- Mutation material: /tmp/review-out/iter5/prB-r5-whitebox-mutants/
  - mut.py: harness (one exact string replacement, run named suites, restore).
  - m5.py builds m5.json (118 mutants: the round 4 set re-applied, round 4 survivors re-expressed against the current text, and new mutants for the round 4 changes). Results r5.json, r5.log.
  - m6.json: OGW6, AR10, and acceptance reruns of OGW2/4/5. Results r6.json, r6.log.

## Verdict

**Changes required (test gaps). No decision-logic defect found.**

Every round 4 survivor named in the brief is now killed: E5e, C7b, C7c, T1, T2, P1, P2, P3, S3e, SH3, C8b, OGW, OG3, OG4 (plus ST3 and OG5 in their current form). The round 4 fixes hold.

New surviving non-equivalent mutants that contradict a written claim, ranked:

| ID | Severity | Location | Surviving mutant(s) | Claim contradicted |
|---|---|---|---|---|
| WB5-1 | Medium | tools/release/staging-policy.cjs:167-180 | AR10 (branch replaced by `throw`), AR5, AR6, AR7, AR8 | DRIFT "production falls back to the record ... requires ..."; round 4 m-3 (writer and production read a staged-head record alike) |
| WB5-2 | Medium | tools/release/actions.cjs:172-173 | P4 (call deleted), P5 (baseline read from a wrong path) | DRIFT "production owns the content-baseline trust rule"; round 4 "The production content-baseline check is a helper (verifyContentBaseline) with a test" |
| WB5-3 | Minor (reopens WB4-7 by another route) | .github/workflows/site-main-restage.yml:828 and 799 | OGW6 (`"record":"{4}"`), OGW2, OGW3 (placeholders swapped), OGW4, OGW5 (status-close `needs` drops record / decide) | DRIFT "an overtaken run ends superseded unless its decide, candidate, shard, build, full or record job failed (gate wiring checked as text), and then names the failed job"; round 4 "the gate wiring keys ... All listed mutants now fail the suite" |
| WB5-4 | Minor | tools/staging/main-restage.cjs:772 | OS5 (a cancelled gate counts as failed) | Round 4: "A cancelled job stays out of the gates" |
| WB5-5 | Minor | tools/staging/main-restage.cjs:703-708 | SE4 (job table reduced to promote + merge-admission), SE5 (`actor ?? triggering_actor`), SE3 (jobs of attempt 1) | DRIFT and round 4 m-3: "a staged-head record needs an owner-triggered PR staging that passed the production job table" |
| WB5-6 | Minor | tools/staging/main-restage.cjs:181 | D5b (carried `cause = unresolvedReason` dropped) | Round 4: "each restage names its cause (... direct push or unresolved commit)" |
| WB5-7 | Nit | tools/staging/main-restage.cjs:416-430 | RJ1, RJ2, RJ3 (promote / record / decide dropped from restageJobs) | DRIFT "requires ... the restage job table" |
| WB5-8 | Nit | tools/quality/output-digest.cjs:93-99 | T8 (npm ci step loses the limit) | Round 4 WB4-3: "the build limit in seconds" |

## Executed suites (unmodified candidate)

| Command | Result |
|---|---|
| `node --test tests/main-restage.test.cjs` | 48 pass, 0 fail, about 4 s |
| `python3 -m pytest -q test_issue221_acceptance.py::...::test_merge_drift ...::test_base_binding` | 2 passed (44 s) |
| `python3 -m pytest -q test_issue221_acceptance.py` | 8 passed (101 s) |

Suites used per mutant (targeted): main-restage for all; staging.test.cjs for S3e, S3f, AU1, AU2, AR10; content-baseline and review-flow for AR10; pages-migration and release-controller for P4, P5; the full acceptance file for the workflow mutants (manual reruns below).

## Accounting

- 120 mutants: 84 killed, 36 survived, 0 bad matches.
- Harness note: OGW2-py, OGW4-py, OGW5-py were reported killed by the harness pytest run, but the harness kept no failure output. Manual reruns with the same mutation applied gave 8 passed each time (OGW2 98 s; OGW4 96 s; OGW5 together with OGW6 96 s). They are counted as survived (same pattern as round 4 OGW). The clean candidate gives 8 passed.
- Survivors that contradict a claim (findings): AR10, AR5, AR6, AR7, AR8, P4, P5, OGW2, OGW3, OGW4, OGW5, OGW6, OS5, SE3, SE4, SE5, D5b, RJ1, RJ2, RJ3, T8.
- Equivalent or effectively equivalent: SH2 (same run read), C6 (GitHub marks expired only after expires_at), C9 (artifact names unique per run).
- Consistent with wording already accepted: ST6, S5b ("wiring only"), SP2 (round 3 S7 defence in depth).
- Not contradicting a written claim (recorded, no finding):
  - D1 (`!cause &&` dropped): with both a direct push and different output in the carried range the reason says "drift"; both causes are true and M restages either way.
  - H5 (`break` becomes `continue` after an unfollowable chain): M may carry from an older record whose chain is within the bound and whose root evidence lasts; the bound and margin claims still hold. It contradicts only the code comment "otherwise restage and start a new chain". The test fixtures give the record commits no parents, so the walk never reaches an older record.
  - AR1 (record PR number check) and AR4 (restage run path check): defence in depth. The record is attested by this workflow's record job and a merge commit has one PR.
  - RQ1, RQ2, RQ4, AU1, AU2: checks of the original (non-record) path that main 26afbf03 already had inline. requireJobs moved them into a helper; the gap (ambiguous job, `status`, attempt number, original-path owner and job table) is the same as on main. RQ4 now also affects the record path; the job stubs ignore `attempt_number`.

## Round 4 survivors: confirmed killed

| Mutant | Killed by (tests/main-restage.test.cjs) |
|---|---|
| E5e | 41 "evaluate carried: the range starts at the recorded ancestor L, not at the first parent (WB4-1)" |
| C7b, C7c | 39 "evidence margin ... every artifact counts" (now loops over public, gate and every report) |
| SH3, C8b | 42 "evidence attempt ... (WB4-6)" |
| T1, T2 | 48 "plain build limit: --timeout-seconds bounds the build in seconds (WB4-3)" (also T6, T7) |
| P1, P2, P3 | 47 "production owns the content-baseline trust rule (WB4-4)" (also P6) |
| S3e | 24 "production record path", the AssertionError case (also S3f) |
| OGW | 45 "status wiring (WB4-7)" |
| OG3, OG4 | 44 "run outcome: reasons name the failed step (WB4-8)" |
| ST3, ST3b, OG5 | 31, 32, 43 |

New round 4 code also killed: H1, H2, H3, H4 (reason per cause), F1, F3, F4 (dispatch reason and trust), SE1, SE2 (owner and promote), RJ4 (output not in the table), OS1, OS3, OS6, OS8, OS9 (failure and restaged texts), D3, D5a, D6, AR2, AR9.

## Findings

### WB5-1 (Medium): production's read of a staged-head record never runs in any test

- Location: tools/release/staging-policy.cjs:167-180, the `proof.staging.kind === 'pr'` branch of `authenticateRecord`.
- Mutants:
  - **AR10** inserts `throw new Error('PR-KIND BRANCH REACHED')` as the first statement of the branch. It survived main-restage, staging, content-baseline and review-flow. No test reaches the branch.
  - Hence also AR5 (owner check and `requireJobs(... prStagingJobs)` deleted), AR6 (run id equality deleted), AR7 (attempt equality deleted), AR8 (`staged PR head moved` deleted).
- Why it matters: a staged-head record is the normal D-1 record for a PR merged behind main with equal output (tree differs, so production takes the typed `MERGED_TREE_DIFFERS` fallback and reads M's record). The only production record fixture (test 24, line 998) uses a restaged record, so the job-table, run, attempt, PR-head and `checkpointCheck = evidence.check.id` lines of this branch are unexecuted. The round 4 m-3 fix aligned the writer (`stagedHeadEvidence`) with "as production reads it", but the production side of that equivalence is untested. A fault here fails open (AR5 to AR8) or blocks production; neither would be seen before DRIFT-RUN.
- Treatment: extend test 24 (or add one) with a staged-head record (`from: {kind:'staging', head:H, run:30, attempt:N}`), stubbing `pulls.get` for the staged PR and the Staging admission check. Assert acceptance, `testedSource === H` and `checkpointCheck`. Then assert refusal for a staged PR head that moved, for a non-owner triggering actor, for a failed job of the PR table, and for another run or attempt.

### WB5-2 (Medium): production's call of `verifyContentBaseline` is not pinned

- Location: tools/release/actions.cjs:172-173 (`publicInputs`).
- Mutants: **P4** deletes `if (baseline) await verifyContentBaseline(github, context, baseline);`. **P5** reads `gate.staging.manifest.contentAdmission` instead of `contentRelease?.admission`, so the check never runs. Both survived main-restage, pages-migration and release-controller.
- Why it matters: test 47 calls the helper directly, which pins the helper's rule (P1, P2, P3, P6 are killed). The claim that production owns the content-baseline trust rule needs production to call it. Under P4 or P5 a content release reaches publication without re-authenticating its platform baseline. This fails open.
- Treatment: a text assertion on `publicInputs` (as test 45 does for the workflow), or a `publicInputs` unit test with stubbed `read`, `save` and `authenticate` that sees the helper called with the gate's `contentRelease.admission`.

### WB5-3 (Minor): the gate wiring test does not check placeholder binding or `needs`

- Location: .github/workflows/site-main-restage.yml:828 (`RESTAGE_GATES`) and :799 (`status-close` needs).
- Mutants, all survived main-restage and (manual reruns) the acceptance file:
  - **OGW6** `"record":"{5}"` becomes `"record":"{4}"`. The record key then carries the full job's result. An overtaken run whose record job failed ends neutral and superseded. That is exactly the WB4-7 failure, now through the placeholder.
  - **OGW2** swaps `{3}` and `{4}` (build and full). **OGW3** swaps `{0}` and `{1}` (decide and candidate). The run stays red but names the wrong job.
  - **OGW4** and **OGW5** drop `record` or `decide` from status-close `needs`. `needs.record.result` / `needs.decide.result` then read empty, so that gate is never a failure. Not checked: whether GitHub would refuse the workflow at load time; no actionlint ran here.
- Why it survives: test 45 (line 1826) captures `"key":"{n}"` with the regex but asserts only the keys and the positional argument list, never that `{n}` equals the key's index. It does not read `status-close.needs`.
- Treatment: assert `Number(match[2]) === index` for every key, and that `status-close.needs` (parsed YAML) includes every gate job.

### WB5-4 (Minor): "a cancelled job stays out of the gates" is not pinned

- Location: tools/staging/main-restage.cjs:772.
- Mutant **OS5**: the filter becomes `!['success','skipped',''].includes(gates[name])`, so `cancelled` counts as failed. It survived.
- Consequence: an overtaken run whose build was cancelled by the supersession turns red with "the restage failed in build", against the round 4 disposition.
- Treatment: `outcome({action:'restage', mainMoved:true, gates:{build:'cancelled'}})` gives `conclusion: 'neutral'`, action superseded.

### WB5-5 (Minor): the staged-head writer check is pinned for owner and promote only

- Location: tools/staging/main-restage.cjs:703-708 (`stagedHeadEvidence`).
- Mutants, all survived:
  - **SE4** replaces `policy.prStagingJobs` by `{promote:'success','merge-admission':'success'}`.
  - **SE5** reads `run.actor?.login ?? run.triggering_actor?.login`.
  - **SE3** checks the jobs of attempt 1 instead of `evidence.attempt`.
- Why they survive: test 46 (line 1844) flips only the triggering actor and `promote`. Its job stub ignores `attempt_number`, and its run has no `actor`.
- Consequence: under SE4 or SE5 the writer accepts a staging that production's reader refuses: smoke or stage-evidence not skipped (preview or label route), or a rerun by someone else on an owner-started run. That is the "green record production refuses" class that m-3 was meant to close. Low practical impact, because `stagingEvidence` already requires `run.actor` to be the owner and promote and merge-admission to have succeeded.
- Treatment: in test 46 also flip a non-promote row (for example `smoke: 'success'`), give the run `actor: owner` with `triggering_actor: other`, and make the job stub return failures for any attempt other than the named one.

### WB5-6 (Minor): a direct push in the carried range is named "bootstrap"

- Location: tools/staging/main-restage.cjs:181.
- Mutant **D5b**: `else if (!trust) cause = unresolvedReason;` becomes a no-op on the carried path. It survived.
- Consequence: an equal-output carry with an unresolved commit in (L, M] still restages (fails closed), but its reason is the fallback hint "no record to carry (bootstrap, or none within the walk)", although a record exists. The round 4 disposition says each restage names its cause, including direct push. Only the staged-head path is pinned (test 26, line 1275); D5a is killed.
- Treatment: a carried fixture with a range entry whose trust is null, asserting `reason === restage.unresolvedReason`.

### WB5-7 (Nit): the restage job table's content is not pinned

- Location: tools/staging/main-restage.cjs:416-430.
- Mutants **RJ1**, **RJ2** and **RJ3** drop `promote`, `record` or `decide`. All survived.
- Why: test 24 builds its job list from `restage.restageJobs` itself, and test "static" (line 642) only checks that each listed non-`full /` name is a workflow job. RJ4 (adding `output`) is killed.
- Impact: low. The record job runs only after a successful promote (its `if:`), so the record attestation already implies most of the table.
- Treatment: `assert.deepEqual(restage.restageJobs, [...])`, or derive the expected list from the workflow jobs minus output, status-open, status-close and deploy-unlock.

### WB5-8 (Nit): only the second build step's limit is observed

- Location: tools/quality/output-digest.cjs:93-99.
- Mutant **T8** passes no timeout to `npm ci`. It survived, because the 1-second test still times out in `artifact.cjs build` with "timed out after 1000 ms". T7 (the build step) is killed.
- Treatment: assert the failing command in the reason (`npm timed out after 1000 ms`). Otherwise accept this, since the outer `timeout 600` and `timeout-minutes` still bound the step.

## Risk to test matrix (round 4 dispositions and DRIFT/BASE)

| Claim | Killed | Contradicting survivors |
|---|---|---|
| WB4-1 carried range (L, M] from the recorded ancestor | E5e, E5f | none |
| WB4-2 every public, gate and report artifact; attempt (WB4-6) | C7, C7b to C7e, C8b, SH3 | none |
| WB4-3 build limit in seconds | T1 to T4, T6, T7 | T8 (nit) |
| WB4-4 production owns the content-baseline rule | P1, P2, P3, P6 | **P4, P5 (WB5-2)** |
| WB4-5 an assertion error keeps the original path | S3, S3b to S3f | none |
| WB4-7 gate wiring keys | OGW | **OGW6**, OGW2 to OGW5 (WB5-3) |
| WB4-8 and E4-4 reasons, decide as a gate, recording failure, promotion failure | OG1 to OG8, OS1, OS3, OS6, OS8 | OS5 (WB5-4) |
| E4-1, E4-2 each restage names its cause; dispatch says what it cleared | H1 to H4, F1, F3, F4, D3, D5a, D6, OS9, ST3, ST3b | D5b (WB5-6) |
| M-1 restage table without output; m-3 staged-head writer as production reads | RJ4, SE1, SE2 | SE3 to SE5 (WB5-5); RJ1 to RJ3 (WB5-7) |
| DRIFT production record fallback: typed list, PR of M, restage table, three manifests | S1, S2, S2b, S5, S9, SP1, AR2, AR9 | **AR10, AR5 to AR8 (WB5-1)** for a staged-head record |
| BASE merge-base binding (staged-head range) | E5, E5b, E5c, E5d | none |

## Uncovered or not executed

- The inline git lambdas, the stagedHead try/catch and the outcome wiring in site-main-restage.yml are checked only as text, if at all.
- No actionlint or GitHub load-time validation of the workflow mutants (OGW4, OGW5).
- BASE helpers in delivery-git, Navigation (check_ri_ci.py) and site-checks.yml were not mutated this round. Their acceptance tests (test_base_binding) passed on the clean candidate.
- No live GitHub or Sigstore behaviour was observed; that remains DRIFT-RUN.
- Proposed tests are proposals; none were added to the candidate.
