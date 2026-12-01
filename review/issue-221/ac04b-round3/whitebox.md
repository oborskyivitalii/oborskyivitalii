# PR 241 round 3: White-box QA (issue 221 AC04 part 2, DRIFT and BASE)

- Role: White-box QA (agents/reviewers/white-box-qa.md and README.md at the candidate head). First judgment for this round. I did not read peer round 3 outputs.
- Candidate: `a1f23c352b18a1947e04121d07294babb3620b91` (work/issue-221-drift). Base `6dbe29db084d729a61a049a8d5bd0e65e0514383`.
- Packet: /tmp/iter3/prB-packet-r3.md.
- Isolation: detached scratch worktree `/tmp/wbqa3` at the candidate head. `npm ci --ignore-scripts` ran in tools/quality/toolchain and tools/publishing/toolchain (both exit 0). The GIT_CONFIG_* and GIT_ASKPASS variables were unset. I edited nothing in /home/user/oborskyivitalii and wrote nothing to GitHub. The worktree was clean (`git status` empty) after every mutant run.
- Mutation scripts and raw results: /tmp/review-out/iter3/prB-r3-whitebox-mutants/ (m1.py, m2.py and m4.py define the mutants; mut.py is the harness; r1.json, r2.json and r4.json are the results).

## Verdict

**Changes required.** There is no new code defect in the decision logic. The suites pass, and 74 of 121 mutants were killed. But two claims in DRIFT are disproved by surviving mutants, and each sits on exactly the guard that an earlier round's blocking finding was closed with:

- **WB3-1**: the range "after the merge-base" (M-5, R2-B1).
- **WB3-2**: the carried-chain bound "at the bound" (round 1 B1).

Either the tests or the DRIFT wording must change. The remaining findings are minor or medium gaps.

## Executed suites (unmodified candidate)

| Suite | Result | Time |
|---|---|---|
| node --test tests/main-restage.test.cjs | pass 34, fail 0 | 1 s |
| tests/staging.test.cjs | pass 19, fail 0 | 20 s |
| tests/review-flow.test.cjs | pass 21, fail 0 | 16 s |
| tests/auto-stage.test.cjs | pass 20, fail 0 | 3 s |
| tests/delivery-admission.test.cjs | pass 23, fail 0 | 6 s |
| tests/content-baseline.test.cjs | pass 14, fail 0 | 21 s |
| tests/release-controller.test.cjs | pass 33, fail 0 | 181 s |
| tests/content-delivery.test.cjs | pass 11, fail 0 | 19 s |
| cd tests && python3 -m pytest -p no:cacheprovider -q test_issue221_acceptance.py | 8 passed | 117 s |

## Mutation method and accounting

- Each mutant is one exact string replacement in one source file, applied in the scratch worktree.
- The harness then ran the named suite(s) and restored the file.
- Mutants in tools/staging/main-restage.cjs were run against tests/main-restage.test.cjs. It is the only test module that imports main-restage.cjs or references the record derivation (grep for `main-restage.cjs|eligible-main-record|recordGeneration`).
- Survivors in staging-policy, artifact, admission and review-flow were rerun against the other suites that load those modules: auto-stage, prototype-admission, staging, content-delivery and review-flow.
- A wider confirmation pass that included publication-records (about 2 minutes per run) was stopped to stay within the time bound. Only its completed reruns (r4) are counted.

Totals:

- 121 mutants: 74 killed, 47 survived.
- Of the 47 survivors:
  - 7 are equivalent or effectively so: D2, O1, O2, E16, E17, S4 and V12.
  - 2 confirm a claim that DRIFT/BASE already labels as not tested: B6 and B7.
  - 10 are in areas that round 2 accepted for DRIFT-RUN: the PR-staging branch of the production record path (S10 to S14), index filters (A12 to A14) and the record run/attempt fields (A10, A11).

## Findings

### WB3-1 (Major, blocking for the DRIFT claim): the "after the merge-base" bound of the staged-head range is not verified at evaluate

- **Claim (DRIFT):** "a violation in the range (after the merge-base, or in (L, M]) … makes an owner merge restage". Round 2 disposition R2-B1 says evaluate-level tests now cover "a violation after the merge-base (plan M-5)".
- **Mutant E5** in tools/staging/main-restage.cjs:575 (`evaluate`) **survives**:
  ```js
  const base = git.mergeBase(merge.pr.head, head.parents[0]);
  // mutated to
  const base = head.parents[0];
  ```
  With this mutant the range shrinks from (merge-base, M] to (P1, M] = {M}. A violation merged on main after the PR branched would then no longer taint the staged-head record.
- **Mechanism:** every evaluate fixture mocks git with a range that ignores its arguments: `git: { mergeBase: () => L, firstParentRange: () => range }` (tests/main-restage.test.cjs:1202, and similarly at 452, 471, 764 and 1272). The test "evaluate staged-head: a violation merged after the merge-base taints M" (line 1214) therefore passes whatever base `evaluate` computes. The real implementation is an inline lambda in .github/workflows/site-main-restage.yml:193-194 (`git merge-base --all`, `git rev-list --first-parent from..to`). No test executes it.
- **AC impact:** AC04 DRIFT overstates what it verifies on the exact property that round 2 required (M-5).
- **Treatment:**
  - Make the mock argument-sensitive: return the range only for `(mergeBase(H, P1), M)` and fail otherwise, and assert the arguments.
  - Or run the two lambdas on a real Git fixture, as BASE does for delivery-git.
  - Otherwise reword DRIFT.

### WB3-2 (Major, blocking for the DRIFT claim): the carried-chain bound is tested one above and one below, not at the bound; writer/reader consistency is unverified

- **Claim (DRIFT):** "a carry needs a record chain within the bound …". Round 1 disposition B1 says "Tests at the bound, one below and with an expired root."
- **Mutant C2** **survives**:
  ```js
  // tools/staging/main-restage.cjs:623 (chainFollows)
  if (++links >= walkLimit) return false;
  // mutated to
  if (++links > walkLimit) return false;
  ```
- **Mutant F2** **survives**: it removes the reader's bound, `assert.ok(chain.length < walkLimit, 'carried record chain exceeds its bound')` at line 476 in `acceptedFromRecord`.
- **Mechanism:** the test at tests/main-restage.test.cjs:821 builds a chain of walkLimit+1 records (expects restage) and one of walkLimit-1 records (expects carried). The boundary chain of exactly walkLimit (50) records under L is never tried.
- **Executed probe:** a scratch copy of that test, changed to a chain of walkLimit records, run in /tmp/wbqa3 and then deleted:
  - Candidate code: `{"action":"restage","reason":"drift","trust":"owner-merge"}`
  - Under C2: `{"action":"record","basis":"carried",…}`
- **Consequence under C2:** M's own chain would then have 51 records. `acceptedFromRecord` checks `chain.length < 50` before each follow, so it would refuse that chain. Production would be blocked until an owner dispatch: this is the round 1 B1 deadlock.
- Today the writer bound (≤ 49 records under L) and the reader bound (≤ 50 records in total) agree exactly (checked by hand). No test pins that agreement, and F2 shows the reader's bound has no test at all.
- **AC impact:** AC04 DRIFT (D-4 carry) and the round 1 B1 disposition.
- **Treatment:** add the walkLimit-length case (expect restage). Add a reader test where `acceptedFromRecord` accepts a 50-record chain and refuses a 51-record chain.

### WB3-3 (Medium): the root-evidence margin is tested only for a restaged root and only through the public artifact

- **Claim (DRIFT):** "whose root staging evidence outlives a margin".
- **Mutant C8** **survives**:
  ```js
  // tools/staging/main-restage.cjs:644-645 (evidenceLasts)
  run = root.basis === 'restaged' ? root.run : root.from.run;
  // mutated to
  run = root.run;
  // (and the same change for attempt)
  ```
  For a staged-head root this reads the main-restage run instead of the PR staging run that holds the bytes. No test has a staged-head chain root.
- **Mutant C7** **survives**: it checks only `expected.public`, dropping `expected.gate` and `expected.reports`. An expired gate or report artifact would go unnoticed, although production's `stagingArtifacts` needs all of them.
- **Mutant C9** also survives: `found.length >= 1`, so ambiguity is not checked.
- C8 fails safe (it causes an unneeded restage). C7 does not: production could meet expired evidence, the same class as finding E2-1 from round 2.
- **Treatment:** add a staged-head-root case, and a case where the gate or a report expires inside the margin.

### WB3-4 (Minor): which staging errors count as "waived head" is not pinned

- **Claim:** "production falls back to the record only on the typed tree-differs or waived-head errors".
- The consumer list is tested: S1 and S2 are killed.
- **Mutant S3** **survives** against main-restage, auto-stage, prototype-admission and staging:
  ```js
  // tools/staging/admission.cjs (verifyMerge)
  if (error.message !== 'missing staging admission') throw error;
  // removed, so every stagingEvidence failure, including a newest failed
  // staging attempt, becomes MERGED_HEAD_UNSTAGED
  ```
- No test calls `verifyMerge` on a head with no staging evidence, or with failed staging evidence.
- **Impact:** limited, because the record path still needs an attested record. But the producer side of the typed fallback is untested.
- **Treatment:** add verifyMerge cases for no admission (typed) and for a failed newest attempt (untyped).

### WB3-5 (Minor): supersession does not need a verified record in tests

- **Mutant E3** **survives**: main-restage.cjs:545 is changed from `index.has(entry.sha) && (await authentic(entry.sha))` to `index.has(entry.sha)`.
- Supersession through an index entry whose attestation fails is not tested. The module header says listings are never authority.
- The effect fails quiet: the run ends neutral and no record is written. The newer commit is decided by its own run.
- **Treatment:** add a superseding candidate whose attestation fails, and expect no supersession.

### WB3-6 (Minor): re-run by a non-owner of a dispatch is untested

- **Mutant K3** **survives** against main-restage and review-flow: it removes the `GITHUB_TRIGGERING_ACTOR` check in `review-flow.mainController`.
- The actor, the ref and "while main is this commit" are killed (K1, K4, K2).

### WB3-7 (Minor): individual bindings on the production record path and in the build are defence in depth with no own test

These mutants survive:

- S6: `record.pr.number === pr.number`. Redundant, since `main = pr.merge_commit_sha`.
- S7, V5, G3: the record tree versus the source and manifest tree.
- S8: dropping one entry, `record`, from `restageJobs`. Only the table as a whole is killed (S9).
- V3: "production source must be M".
- V8: binding algorithm.
- V13: a restage checkpoint check of null.
- V14: unknown derivation. This fails safe to the identical-tree path.
- V15: the staged manifest in `recordBinding` taken from the plain report instead of from the bytes. The build-time check G7 covers the bytes.
- G2, G9: `record.main` and `authentication.sourceCommit` versus HEAD in `recordGeneration`.
- G5: staged tree.
- G11: plain status.

The claimed elements are killed: the typed fallback, the release PR being the PR of M (S5), the restage job table (S9), three equal manifests (V6, V7, V10, V11, G6, G7), and checks running before the staged generation (G1, G4, G8, G10).

### WB3-8 (Minor): gaps in the evaluate and trust inputs

- E12: the staged-head second parent is not checked to be H.
- E15: when the nearest chain cannot be followed, the mutant carries from an older record instead of restaging. The claim says only "a carry needs …"; carrying from older is arguably sound.
- O4: `mergeTrust` does not bind `merge_commit_sha === commit`. A commit could be attributed to an associated PR that did not merge it.
- C3: chainFollows does not check that the output stays constant. The reader does check it (F3 killed), so this costs only efficiency.

### Observation (no claim disproved)

- The overtaken-run rule computes `RESTAGE_GATE_FAILED` from candidate, staging-source-shard, build and full (site-main-restage.yml:825).
- So a failed `publish`, `deploy-lock` or `promote` while main moved ends neutral as superseded.
- That matches the wording "unless a build or check failed" if publish and promote are not counted as builds. It is worth stating explicitly.

### Already accepted in round 2, observed again

- S10 to S14: the PR-staging branch of `authenticateRecord`, covering the job table, staged PR head, staging run binding, restage run path and owner trigger.
- A12 to A14: index filters.
- A10, A11: record run and attempt fields. The attestation itself binds the run and attempt; A1 is killed.
- These remain deferred to DRIFT-RUN as the disposition records.

## Risk to test matrix: DRIFT and BASE claims, line by line

| Claim | Mutants killed | Surviving mutants that disprove the claim |
|---|---|---|
| decide: staged-head, carried, restage, superseded | D1, D3, D4, E4, E13, E14 | none (D2 equivalent: evaluate always passes equal: true) |
| owner dispatch always restages, keeps violation trust | E1, E2 | none |
| owner trust by the AC03 timeline rule | (test 15), O3 | none (O1, O2 equivalent: the timeline rule decides and both messages contain "owner"); O4 minor |
| owner-merge violation always restages, never production-eligible | D5, P1, F1, V1, V2 | none |
| range violation or tainted source restages; restage clears taint; only a newer restaged owner-trust record clears | D6, D7, R2, R3, R4, R5, E6, E7 | **E5** (merge-base bound, WB3-1) |
| direct push in range fails closed | R1, R6, O3 | none |
| carry needs a chain within the bound | C1, E8 | **C2, F2** (WB3-2) |
| root evidence outlives a margin | C4, C5 | **C8, C7** (C9) (WB3-3) |
| every chain link read only through mocked Sigstore verification bound to attempt, event, ref and build config | A1 to A9, F3, F4, F5 | none (A10, A11 already accepted; C3 is efficiency only) |
| production falls back only on typed errors | S1, S2 | S3 producer side (WB3-4, minor) |
| release PR = PR of M; restage job table; three equal plain manifests | S5, S9, V4, V6, V7, V9, V10, V11 | WB3-7 defence-in-depth only |
| build runs record checks before the staged generation | G1, G4, G6, G7, G8, G10 | G2, G9 (minor) |
| overtaken restage ends superseded unless a build or check failed | U1, U2 | none |
| BASE: delivery-git and Navigation fail closed on criss-cross | B1, B8 | none |
| BASE: later phases and staging identity accept protected history and refuse diverged | B2, B3, B4, B5, B9 | none |
| BASE: Change admission and content baseline use the helper (stated as not tested) | n/a | B6 and B7 survive, consistent with the wording |
| content-baseline base in protected history | B10 | none |

## Uncovered or unexecuted

- The inline git lambdas in site-main-restage.yml:193-194 are not executed by any test.
- Workflow wiring is checked only as text.
- The publication-records confirmation reruns were not completed (time bound).
- Mutants in release-controller were not rerun, because that suite does not load main-restage or the record derivation.
- No live GitHub or Sigstore behaviour was observed. That remains the DRIFT-RUN gate.
