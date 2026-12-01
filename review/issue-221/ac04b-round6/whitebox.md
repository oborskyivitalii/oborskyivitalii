# PR 241 round 6: White-box QA delta review (issue 221 AC04 part 2, DRIFT and BASE)

- Role: White-box QA (agents/reviewers/README.md sha256 725c8432ec1f2fea..., white-box-qa.md sha256 832762ea95a540fd..., both at the candidate head). Delta review, first judgment for round 6. Prior input: the round 5 white-box report (git 46ae8720, review/issue-221/ac04b-round5/whitebox.md, same role) and its harness in /tmp/review-out/iter5/prB-r5-whitebox-mutants/. I did not read any round 5 or round 6 peer report.
- Candidate: `05fe444644f9f76f4d5fc7680a159538e47ed46e` (work/issue-221-drift). Fix commit under test: `20d29bf6`. Commits after it (17ccaafe, 83712b27, 05fe4446) change only review records and repository intelligence.
- Claims checked: AC04 `automated_scope` DRIFT and BASE text in .github/acceptance/issue-221.json; the "Round 5" dispositions in review/issue-221/2026-12-01-ac04b-review-rounds.md.
- Isolation: detached worktree `/tmp/wbqa6` at the candidate; node_modules symlinked from the main clone (tools/publishing/toolchain, tools/quality/toolchain). GIT_CONFIG_* and GIT_ASKPASS unset for every run. Nothing edited in /home/user/oborskyivitalii; no commits; no GitHub writes. A temporary probe file (tests/zz-wb6-scratch.test.cjs) was used in the worktree and deleted. One harness run was killed by a timeout mid-mutation; the worktree was restored with `git checkout` and checked clean before the next run. The worktree was removed at the end (`git worktree remove --force /tmp/wbqa6`).
- Mutation material: /tmp/review-out/iter6/prB-r6-whitebox-mutants/
  - mut.py (round 5 harness, pointed at /tmp/wbqa6), m6.py builds m6.json (64 mutants). Results r6.json and r6.log.
  - m6-confirm.json and r6-confirm.log: survivors re-run against the probe tests (each probe kills its mutant, which shows the mutant is not equivalent).
  - m6-wide.json, m6-wide2.json and their logs: survivors re-run against staging, review-flow and content-baseline, and two workflow mutants against the DRIFT acceptance test.

## Verdict

**Changes required (test gaps and one overbroad claim). No decision-logic defect found in the delta.**

All 21 round 5 survivors except the accepted T8 are now killed: AR5, AR7, AR8, AR10, P4, P5, OGW2 to OGW6, OS5, SE3, SE4, SE5, D5b, RJ1, RJ2, RJ3. AR6 still survives.

Surviving non-equivalent mutants that contradict a written claim, ranked:

| ID | Severity | Location | Surviving mutant(s) | Claim contradicted |
|---|---|---|---|---|
| WB6-1 | Medium | tools/staging/main-restage.cjs:559-573 (clearsViolation try/catch), 578; tests/main-restage.test.cjs:1935 | CV6b (the catch rethrows), CV5 (the catch returns true) | R5-M1: "only a best-effort clearing note runs, inside a catch. Test with failing git and API lookups"; DRIFT: "an owner dispatch restages even when every lookup fails" |
| WB6-2 | Minor (claim wording) | tools/staging/main-restage.cjs:535, 546 (run before `if (force)` at 578); .github/acceptance/issue-221.json DRIFT | none needed: probe S1 shows behaviour | DRIFT: "an owner dispatch restages even when every lookup fails". A failing record index or branch lookup makes a dispatch throw |
| WB6-3 | Minor | tools/release/staging-policy.cjs:173, 176 | AR6 (run id check deleted, a round 5 survivor), AR11 (job table cut to promote), AR12 (jobs of attempt 1), AR15 (`actor ?? triggering_actor`), AR17 (skipped rows ignored); AR14 (testedSource = M) | WB5-1 disposition: "owner trigger, job table, attempt, staged PR head; each check fails the test when removed"; DRIFT "production ... requires ..." |
| WB6-4 | Minor | tools/staging/main-restage.cjs:735 | SE6 (writer ignores the `skipped` rows of prStagingJobs) | WB5-5 disposition: "the whole PR job table"; DRIFT "a staged-head record needs an owner-triggered PR staging that passed the production job table" |
| WB6-5 | Minor | tools/staging/main-restage.cjs:560 | CV1 (`ownerTrust !== 'owner-merge'` dropped) | DRIFT "any owner-trust restage that clears an earlier violation says so" and "keeps a violation's trust": a violation-trust dispatch would claim to clear |
| WB6-6 | Minor | tools/staging/main-restage.cjs:565 | CV2 (`value.basis === 'restaged'` dropped: any owner record stops the walk) | M5-1 disposition and DRIFT: "a best-effort walk to the newest restaged owner record" |
| WB6-7 | Minor | tools/staging/main-restage.cjs:777 | ST5 (every restage failure reads "decision failed") | n5-1/E5-3: "a failed decide reads 'decision failed'" (as distinct from a restage failure); WB4-8 "reasons name the failed step" |
| WB6-8 | Minor | tools/staging/main-restage.cjs:801-810; site-main-restage.yml:841 | OC5 (a cancelled decide becomes action `failed`, still neutral) | E5-3: "a decide cancelled by its group ends neutral and quiet" |
| WB6-9 | Minor (outside the delta, adjacent to status-close) | .github/workflows/site-main-restage.yml:823 | W5 (`RESTAGE_RECORD` reads `needs.promote.result`) | DRIFT: an overtaken or failed run "names the failed job"; WB4-8 "recording failures are not restage failures" |
| WB6-10 | Nit | tools/staging/main-restage.cjs:151 | UR1 (reason text back to "(fails closed)") | M5-1 disposition: "The unresolved reason no longer says 'fails closed'" |

## Executed suites (unmodified candidate)

| Command | Result |
|---|---|
| `node --test tests/main-restage.test.cjs` | 57 pass, 0 fail, about 4.8 s |
| `python3 -m pytest -q -x test_issue221_acceptance.py::Issue221AcceptanceTests::test_merge_drift` | 1 passed (23 s) |

Suites per mutant (targeted): main-restage for every mutant. For staging-policy mutants also staging, review-flow and content-baseline (DRIFT and BASE run these). Every main-restage survivor was re-run against staging, review-flow and content-baseline (all still survived). W4 and W5 were also run against test_merge_drift.

## Accounting

- 64 mutants in m6.json: 43 killed, 21 survived, 0 bad matches.
- Round 5 survivors re-applied (21): 19 killed, AR6 and T8 survived. T8 was accepted in round 5 (WB5-8, not changed), so it is not a finding.
- New delta mutants (43): 24 killed, 19 survived.
- Harness note (same pattern as rounds 4 and 5): the harness reported W4 and W5 killed by test_merge_drift but kept no failure output. Manual reruns with each mutation applied gave "1 passed" (W5 21.6 s, W4 22.5 s), so both count as survived. The clean candidate gives 1 passed.
- Survivors that contradict a claim (findings): CV5, CV6b, AR6, AR11, AR12, AR15, AR17, SE6, CV1, CV2, ST5, OC5, W5, UR1. AR14 is listed under WB6-3 as supporting evidence.
- Equivalent or effectively equivalent:
  - OC1 (`!action &&` dropped): decide outputs an action only when it succeeds, so a cancelled decide never comes with an action.
  - G2 (`decision.action === 'restage'` dropped from the post-decide note): a record decision could gain a `reason`, but statusText for `record` ignores it, and the record is built from typed fields. This is reachable only in the accepted m-8 residual (a staged-head record whose PR branched after a violation).
- Not contradicting a written claim (recorded, no finding):
  - ST1: an inherited restage also prints "Cause: inherited ..." before the clearance sentence. The text is duplicated but still true.
  - ST2: the cause keeps the "; this restage clears ..." suffix before the clearance sentence. The disposition ("keeps the cause and adds the clearance sentence") still holds. The text is duplicated.
  - W4 (status-close drops `promote` from needs): promote is not a gate, so WB5-3's "every gate job" holds. `RESTAGE_PROMOTE` would read empty, and a restage whose record failed after promotion would say "the restage failed in record" instead of "the record job failed after promotion". No actionlint or GitHub load-time check was run.

## Killed delta mutants (evidence that the round 5 fixes are pinned)

| Mutant | What it does | Killed by (tests/main-restage.test.cjs) |
|---|---|---|
| F1 | force path removed (dispatch goes through the normal decision) | 17, 28, 43 |
| F2 | dispatch drops the clearing note | 43 "restage reasons ... a dispatch says what it cleared" |
| F3 | dispatch forces owner trust | 28 "a dispatch keeps violation trust" |
| CV3, CV4 | violation record / violation merge no longer disclose | 43; 50 "clearing disclosure" |
| CV7, CV8 | walk continues past a restaged owner record / reads only the parent | 50 |
| CV6 (syntactic) | `try` removed: the file no longer parses | file-level failure (the semantic form is CV6b, which survived) |
| G1, G3 | inherited reason doubled / note never appended | 28, 41; 50 |
| CR1, CR2, CR3 | unlistable range treated as drift / as empty / as owner | 51 "carried reasons"; 17, 37 |
| ST3, ST4 | clearance sentence lost for clearsNote / inherited | 43, 50; 32 |
| ST6 | failed decide reads "restage failed" | 52 |
| OC2, OC3, OC4 | cancelled-decide block removed / failure also neutral / cancelled red | 52; 44 |
| AR13, AR16 | production checkpointCheck null / controller lost | 57 "production record path: a staged-head record" |
| W1, W2, W3 | record gate bound to promote / record gate removed / status-close drops shard | 45, 53 |
| R5-* (19) | round 5 survivors (see Accounting) | 50 to 57 |

## Findings

### WB6-1 (Medium): the best-effort catch that D-7 now relies on never runs in a test

- Location: tools/staging/main-restage.cjs:559-573 (`clearsViolation`), called at 580 by the force path; test tests/main-restage.test.cjs:1935 "dispatch: an owner dispatch always restages, even when every lookup fails (R5-M1)".
- Mutants: **CV6b** (`catch { return false; }` becomes `catch (e) { throw e; }`) and **CV5** (`catch { return true; }`). Both survived main-restage, staging, review-flow and content-baseline.
- Why they survive: in the R5-M1 test, `listPullRequestsAssociatedWithCommit` throws, but M's first parent is L, and L carries a restaged owner record in the index. The walk returns `false` at line 565 before it ever calls `mergeTrust`. The git stubs that throw (`mergeBase`, `firstParentRange`) are never called on the force path. The catch is not reached.
- Consequence: under CV6b an owner dispatch fails (red) whenever the PR lookup for a first-parent commit fails. That is the R5-M1 failure the round 5 fix was meant to remove. Under CV5 a dispatch whose walk failed claims "this restage clears an earlier owner-merge violation", and the status says the violation's changes are now eligible for production. That text would be false.
- Proof that the mutants are not equivalent: probe S2 (`evaluateArgs([], {force: true})` with `listPullRequestsAssociatedWithCommit` throwing) returns `{action:'restage', reason:'owner dispatch retry', trust:'owner-merge'}` on the candidate. It kills both CV5 and CV6b (r6-confirm.log).
- Treatment: in the R5-M1 test use an empty index (or a first parent with no record), so the walk reaches `mergeTrust` and throws. Assert the plain reason.

### WB6-2 (Minor, claim wording): "even when every lookup fails" is broader than the code

- Location: tools/staging/main-restage.cjs:535 (`recordIndex`) and 546 (`getBranch`, then the supersession walk). Both run before `if (force)` at 578. The claim is in the DRIFT `automated_scope` ("an owner dispatch restages even when every lookup fails") and in the title of test 1935.
- Evidence (probe S1, executed): `listWorkflowRuns` throws gives `THROWS API 502 runs`; `getBranch` throws gives `THROWS API 502 branch`.
- Assessment: the round 5 disposition is narrower and holds ("before any range, merge-base or chain lookup"). Running the supersession check first is defensible: a dispatch for a moved main is refused by design. Only the acceptance text and the test title overclaim.
- Treatment: narrow the claim to "even when every range, merge-base, chain or trust lookup fails", or make the index and tip lookups best-effort too. The first option is simpler and matches the disposition.

### WB6-3 (Minor): the staged-head branch of production authentication is pinned only for full removal of each check

- Location: tools/release/staging-policy.cjs:167-180 (`authenticateRecord`, `proof.staging.kind === 'pr'`).
- Survivors (staging, review-flow and content-baseline also run):
  - **AR6** deletes `assert.equal(evidence.runId, proof.staging.run, 'record names another staging run')`. Survived in round 5 and again now. The new test 57 never offers a staging run other than 30.
  - **AR11** cuts the table to `{promote:'success'}`. **AR17** drops the `skipped` rows (smoke, stage-evidence). The test flips only `promote`.
  - **AR12** reads the jobs of attempt 1. The job stub in test 57 ignores `attempt_number`.
  - **AR15** accepts `run.actor` before `triggering_actor`. The stub run has no `actor`.
  - **AR14** sets `testedSource = main`. No assertion on `proof.testedSource` or `proof.stagingTree`.
- Claim contradicted: the WB5-1 disposition says "owner trigger, job table, attempt, staged PR head; each check fails the test when removed". AR6 is a removal that does not fail the test. The others weaken the check without removing it. Under AR6, if the PR was staged again at the same head (run 31), production would combine run 31's check id and controller with the artifacts and run id of run 30. Under AR17, production accepts a preview or label-route staging that the original path refuses.
- Treatment: in test 57 make `stagingEvidence` return `runId: 31` once (expect /another staging run/). Flip a `skipped` row (`smoke: 'success'`). Make the job stub fail for any `attempt_number` other than the named attempt. Give the run `actor: owner, triggering_actor: other`. Assert `proof.testedSource === H` and `proof.stagingTree === X`.

### WB6-4 (Minor): the writer's job table is pinned for its success rows only

- Location: tools/staging/main-restage.cjs:735 (`stagedHeadEvidence`).
- Mutant **SE6** passes only the `success` rows of `policy.prStagingJobs`. Survived. Test 54 loops only over keys whose expected value is `success`.
- Claim: the WB5-5 disposition says "the whole PR job table". A staging that ran smoke or stage-evidence (preview or label route) would get a green staged-head record that production (line 176) refuses: the "green record production refuses" class.
- Treatment: in test 54 also flip each `skipped` row to `success` and expect a rejection.

### WB6-5 (Minor): only an owner-trust dispatch may claim to clear a violation

- Location: tools/staging/main-restage.cjs:560.
- Mutant **CV1** drops `ownerTrust !== 'owner-merge' ||`. Survived. Test 28's violation dispatch has no violation behind M, so the walk finds nothing either way.
- Consequence: a dispatch of a violation merge M, with an earlier violation V behind it, would read "owner dispatch retry; this restage clears an earlier owner-merge violation". The status would then say V's changes are eligible for production, although the restage record has violation trust and clears nothing. That contradicts "any owner-trust restage that clears ... says so" and the AC03 visibility intent.
- Proof: probe S3 (M a violation, parents [V, H], V a violation) gives `reason: 'owner dispatch retry'` on the candidate and kills CV1.
- Treatment: add S3 to test 28 or test 50.

### WB6-6 (Minor): the walk must stop only at a restaged owner record

- Location: tools/staging/main-restage.cjs:565.
- Mutant **CV2** drops `value.basis === 'restaged' &&`, so any owner-trust record (staged-head or carried) stops the walk. Survived. The "stopped" case in test 50 uses a restaged record.
- Consequence: with a staged-head owner record X2 between M and a violation V (the accepted m-8 residual: a PR branched after V records staged-head), an owner restage of M would no longer disclose that it clears V. Under the trust model (test 27, line 1285: "only a newer restaged owner-trust record clears"), V stays uncleared until M's restage, so the disclosure is due.
- Proof: probe S4 (records at L restaged and X2 staged-head; V a violation between them; force) gives the clearing note on the candidate and kills CV2.
- Treatment: add S4 (or a non-force drift variant) to test 50.

### WB6-7 (Minor): the "restage failed" prefix is not asserted

- Location: tools/staging/main-restage.cjs:777.
- Mutant **ST5** turns `outcome.step === 'restage'` into `false`, so every restage failure reads "Main `...` decision failed: the restage failed in build". Survived. Tests assert the reason ("the restage failed in build") and the decide text, never the restage prefix.
- Treatment: assert /restage failed: the restage failed in build/ in test 44 or 52 (probe S5 kills ST5).

### WB6-8 (Minor): "quiet" for a cancelled decide is not pinned

- Location: tools/staging/main-restage.cjs:801-810. Loudness is decided at .github/workflows/site-main-restage.yml:841 (`loud = action restaged or failed or violation`).
- Mutant **OC5**: the cancelled-decide outcome has action `failed` instead of `superseded`. The conclusion stays neutral. Survived. Test 52 checks the conclusion and /decision was cancelled/; the failed-text branch still contains that phrase.
- Consequence: every decide cancelled by its group would comment on the PR and the owning issue, against E5-3 ("neutral and quiet").
- Treatment: assert `cancelled.outcome.action === 'superseded'` (probe S5 kills OC5).

### WB6-9 (Minor, outside the delta): the record result feeding status-close is not checked

- Location: .github/workflows/site-main-restage.yml:823 (`RESTAGE_RECORD: ${{ needs.record.result }}`). This is the status-close job in scope for this round, but the line itself is unchanged since round 4.
- Mutant **W5** reads `needs.promote.result`. It survived main-restage, and test_merge_drift on a manual rerun.
- Consequence: `outcome()` returns success for `action === 'restage' && record === 'success'` before it looks at the gates. A restage whose promote succeeded but whose record job failed would end green "restaged", and a successful carry or staged-head record would end red.
- Treatment: extend the status wiring test (53) to assert `RESTAGE_RECORD` is `needs.record.result` and `RESTAGE_PROMOTE` is `needs.promote.result`, and that status-close needs `promote` too (W4).

### WB6-10 (Nit): the reason text is compared with the constant

- Location: tools/staging/main-restage.cjs:151.
- Mutant **UR1** puts back "(fails closed)". Survived, because tests compare with `restage.unresolvedReason` itself.
- Treatment: one literal assertion, or `assert.doesNotMatch(restage.unresolvedReason, /fails closed/)`.

## Risk to test matrix (round 5 dispositions)

| Disposition | Killed | Contradicting survivors |
|---|---|---|
| R5-M1 dispatch restages before lookups; best-effort note inside a catch | F1, F2, F3 | **CV5, CV6b (WB6-1)**; claim wording (WB6-2) |
| M5-1/E5-1 any owner-trust restage discloses clearing; walk to the newest restaged owner record | CV3, CV4, CV7, CV8, G1, G3, ST3, ST4 | CV1 (WB6-5), CV2 (WB6-6) |
| "unresolved reason no longer says fails closed" | none | UR1 (WB6-10) |
| R5-m1/m2 unlistable range unresolved; carried direct-push reason | CR1, CR2, CR3, R5-D5b | none |
| E5-3/n5-1 cancelled decide neutral and quiet; failed decide "decision failed" | OC2, OC3, OC4, ST6 | OC5 (WB6-8), ST5 (WB6-7); OC1 equivalent |
| WB5-1 production staged-head fixture | R5-AR5, AR7, AR8, AR10, AR13, AR16 | AR6, AR11, AR12, AR15, AR17, AR14 (WB6-3) |
| WB5-2 publicInputs call (text) | R5-P4, P5 | none |
| WB5-3 placeholder positions; status-close needs every gate | R5-OGW2 to OGW6, W1, W2, W3 | W5 (WB6-9, outside the claim's gate list); W4 not a gate |
| WB5-4 cancelled gate neutral | R5-OS5 | none |
| WB5-5 staged-head writer: attempt, whole table, triggering actor | R5-SE3, SE4, SE5 | SE6 (WB6-4) |
| WB5-7 restage job table | R5-RJ1, RJ2, RJ3 | none |
| WB5-8 (accepted) | n/a | T8 (accepted, no finding) |

## Uncovered or not executed

- The status-close inline script (comment loudness, the violation suffix) is checked only as text, if at all. OC5 and W5 rely on it.
- No actionlint or GitHub load-time validation of the workflow mutants (W4, W5).
- BASE helpers (delivery-git, check_ri_ci.py, site-checks.yml) are unchanged in the delta and were not mutated this round. test_base_binding was not rerun; test_merge_drift passed on the clean candidate.
- No live GitHub or Sigstore behaviour was observed; that remains DRIFT-RUN.
- Probes S1 to S5 were run against the candidate and deleted. They are proposals, not tests added to the candidate.
