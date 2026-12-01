# PR 241 round 7: White-box QA delta review (issue 221 AC04 part 2, DRIFT and BASE)

- Role: White-box QA. Prompts read at the candidate: agents/reviewers/README.md (sha256 725c8432ec1f2fea...) and agents/reviewers/white-box-qa.md (sha256 832762ea95a540fd...). This is the first judgment for round 7, a delta review. Prior input: the round 6 white-box report (git 05fe79fe, review/issue-221/ac04b-round6/whitebox.md, same role) and its harness in /tmp/review-out/iter6/prB-r6-whitebox-mutants/. I read no round 6 or round 7 peer report. A peer file exists in /tmp/review-out/iter7/ and I did not open it.
- Candidate: `a02912c198969adddaceb3124fb9c6f7057e5d44` (work/issue-221-drift). Fix commit under test: `3bed3a39`. The later commits (3072b598, 05fe79fe, 6e552366, 764f1258, a02912c1) change only review records and repository intelligence. Against 05fe4446, the code delta is in tools/staging/main-restage.cjs, tests/main-restage.test.cjs, the `loud` line of .github/workflows/site-main-restage.yml, guides/SITE-STAGING.md and the AC04 text. tools/release/staging-policy.cjs did not change.
- Claims checked: the AC04 `automated_scope` DRIFT and BASE text in .github/acceptance/issue-221.json, and the "Round 6" dispositions in review/issue-221/2026-12-01-ac04b-review-rounds.md (lines 141-158).
- Isolation: a detached worktree `/tmp/wbqa7` at the candidate, with node_modules symlinked from the main clone (tools/quality/toolchain and tools/publishing/toolchain). GIT_CONFIG_* and GIT_ASKPASS were unset for every run. Nothing was edited in /home/user/oborskyivitalii. No commits and no GitHub writes. A scratch probe file was used in the worktree and then moved out to the mutants folder (zz-wb7-probe.test.cjs). Before the acceptance run the worktree was checked clean (`git status` empty). At the end it was removed with `git worktree remove --force /tmp/wbqa7` and `git worktree prune`.
- Mutation material is in /tmp/review-out/iter7/prB-r7-whitebox-mutants/:
  - Main run: mut.py (the round 6 harness, pointed at /tmp/wbqa7), m7.py, m7.json, r7.json, r7.log.
  - m7-confirm.json and r7-confirm.log: survivors re-run against the probe file. A mutant that a probe kills is not equivalent.
  - m7-wide.json and r7-wide.log: survivors from main-restage re-run against staging, review-flow and content-baseline.
  - base-*.log: baselines.

## Verdict

**Changes required (test gaps; no decision-logic defect in the delta).** Every round 6 finding mutant that still applies is now killed: CV5, CV6b, CV1, AR6, AR11, AR12, AR15, AR17, SE6, ST5, OC5, W5 and UR1. CV2 is replaced by its inverse CV2r, which is killed under the new stop-at-any-owner rule. The refactored helpers are well pinned: dispatch, clearsViolation, rangeInputs, stagedHeadInput, carriedInput, the cancelled-decide outcome and statusText. AR14 still survives, although the round 6 disposition says otherwise. Two areas have new non-equivalent survivors: `supersededBy`, and production reading a staged-head chain root.

Surviving non-equivalent mutants that contradict a written claim, ranked:

| ID | Severity | Location | Surviving mutant(s) | Claim contradicted |
|---|---|---|---|---|
| WB7-1 | Minor | tools/release/staging-policy.cjs:177, 197; tests/main-restage.test.cjs:2121 (test 57) | **AR14** (`testedSource = main` in the PR branch), **AR22** (`stagingTree = tree(main)`) | Round 6 disposition for WB6-3/WB6-4: "All listed mutants fail the suite". AR14 was listed in WB6-3, with the treatment "assert proof.testedSource === H and proof.stagingTree === X" |
| WB7-2 | Minor | tools/staging/main-restage.cjs:550, 551 (`supersededBy`) | **SB2** (the `entry.sha === main` stop is removed: an older recorded ancestor supersedes), **SB3** (`authentic()` is dropped: an index entry that fails authentication supersedes) | Guide table: "superseded: A **newer** main commit already has a record". Guide: "A record ... is trusted only through its Sigstore attestation". DRIFT: superseded is "verified with fixtures ... through evaluate" |
| WB7-3 | Minor | .github/workflows/site-main-restage.yml:841 and :798 (needs); tests/main-restage.test.cjs:2337-2339 | **W6** (`...||outcome.action==='failed'&&outcome.notify===true||...`), W7 (same, reordered), **W4** (status-close drops `promote` from needs) | DRIFT: "a cancelled decision is neutral and comments while its commit is still main". Round 6 disposition: "tests for ... `RESTAGE_RECORD`/`RESTAGE_PROMOTE` wiring" |
| WB7-4 | Minor (test gap; adjacent claim) | tools/release/staging-policy.cjs:169, 172 | **AR25** (the staged PR is read as the release PR), **AR26** (staging evidence of the release PR, not the staged PR) | No sentence says this exactly. DRIFT says production "falls back to the record" for a carried chain whose root staging evidence is checked, and WB5-1 says "reads the PR staging as the writer does". The carried chain rooted at **another** PR's staged head never runs at production |
| WB7-5 | Nit | tools/staging/main-restage.cjs:564 | CV9 (the walk is limited to 2 commits instead of 50) | Guide line 759: "within 50 commits". DRIFT: "a best-effort walk to the newest owner-trust record" |

## Executed checks (unmodified candidate)

| Command | Result |
|---|---|
| `node --test tests/main-restage.test.cjs` | 61 pass, 0 fail (4.8 s) |
| `node --test tests/staging.test.cjs` | 19 pass, 0 fail (22 s) |
| `node --test tests/review-flow.test.cjs` | 21 pass, 0 fail (16 s) |
| `node --test tests/content-baseline.test.cjs` | 15 pass, 0 fail (23 s) |
| `python3 -m pytest -q test_issue221_acceptance.py::...::test_merge_drift ...::test_base_binding` | 2 passed (41.7 s) |
| Probes P1 to P4 (`node --test --test-name-pattern PROBE`, scratch copy of the suite plus 4 probes) | 4 ok on the candidate |

Suites run per mutant: main-restage for every mutant (DRIFT and BASE both run it). staging-policy mutants also ran against staging, review-flow and content-baseline. The main-restage survivors that matter (SB2, SB3, W6, W7, CV9, ST8, ST9) were re-run against staging, review-flow and content-baseline, and all still survived. DRIFT's text assertions in test_merge_drift do not cover the `loud` line or `needs`, so W4, W6 and W7 cannot be killed there. I checked this by reading the assertions; no rerun was done.

## Accounting

- 122 mutants in m7.json: 96 killed, 26 survived, 0 bad matches.
- Re-applied from round 6 (40 entries still matching): every one is killed except G2, ST1, OC1, AR14 and W4. G2 and OC1 were equivalent in round 6. ST1 and W4 were recorded in round 6 as not contradicting a claim. W4 now contradicts the round 6 disposition (WB7-3).
- Round 6 survivors whose code changed were re-expressed against the new helpers. All are killed: CV1, CV5, CV6b, CV7, CV8, CV3, CV4, AR6 and UR1. CV2 became CV2r (the inverse, which brings back "restaged only"). CV2r is killed by test 59, which pins the m6-1 disposition.
- New delta mutants: 66 in total, 45 killed and 21 survived (counted with the round 6 entries AR14 and W4 kept separate).
- Probe confirmation (r7-confirm.log): AR14, AR22, AR25, AR26, SB2 and SB3 are each killed by a probe, so they are not equivalent. D5, CV2c, CV9 and SH1 survive the probes; they are classified below.

### Survivors classified as equivalent or effectively equivalent (no finding)

- EC2: the authentication memo is bypassed. Results are the same; only performance changes.
- D7: a control mutant that changes nothing.
- CV1b (`!head.parents[0]` dropped): `firstParents(undefined)` returns [].
- SB1 (`tip === main` dropped): the walk then starts at main and returns null at once.
- SB4 (`index.has` guard dropped): `authenticateEligibility` with the index returns null for an unindexed commit.
- E3 (`decision.trust === 'owner-merge'` dropped): `clearsViolation` already returns false when `ownerTrust` is a violation, and decide gives trust violation exactly when ownerTrust is a violation.
- G2 and OC1: same reasoning as round 6.
- SH1 and SH1b (`twoParent` loses one conjunct): GitHub merge commits have the parents [base, PR head], and `resolveMerge` binds the PR head to H. Squash and rebase merges have one parent. This is effectively equivalent for commits that GitHub produces.
- D5 (a dispatch applies supersession first): the dispatch is gated to the main tip at site-main-restage.yml:80 (`mainController(..., merge.main)`), so `supersededBy` returns null at `tip === main`. The two differ only in a sub-minute race in which a newer commit already holds an attested record.
- CV2c (the walk does not stop at a carried owner record): equivalent under the record invariant. A carried owner-trust record above V means its source record is also above V; otherwise `rangeTrust` would have made it a violation. The walk therefore reaches a restaged or staged-head owner record before it reaches V. Note: no test puts a carried record in the walk, so the guide's "(restaged, staged-head or carried)" is pinned for staged-head only. Not a finding.

### Survivors that contradict no written claim (recorded, no finding)

- ST1: as in round 6, an inherited restage text is duplicated but still true.
- E1: the manifest-format regex is dropped from `usable`. No claim covers a "built" output with a malformed manifest.
- ST8 and ST9: the "(owner-merge violation: no automatic production)" suffix of the record and restaged texts is unasserted. DRIFT pins eligibility (`productionEligible`), not this text. The AC03 visibility claim is pinned through `violation` in the workflow's `loud`. A one-line assertion would be cheap.

## Killed delta mutants (evidence that the round 6 fixes and the refactor are pinned)

| Area | Killed | Killed by (test number in tests/main-restage.test.cjs) |
|---|---|---|
| evaluationContext | EC1 (ownerTrust constant), EC3 (empty index) | 17, 18, 28, 58 |
| dispatch path | D1 (outer catch rethrows), D2 (outer catch notes), D3 (trust forced), D4 (no note), D6 (no force path) | 58 (WB6-1), 28, 43, 17 |
| clearsViolation | CV1, CV2r, CV3, CV3b, CV4, CV5, CV6b, CV7, CV8, CV10 (a direct push counted as a violation), CV11 (unauthenticated record read) | 58, 59, 43, 50, 26, 39 |
| supersededBy | SB5 (supersession removed) | 18 |
| rangeInputs | RI1 to RI5 | 10, 17, 27 |
| stagedHeadInput | SH2, SH3, SH4, SH5 (no merge-base gives an empty range), SH6, SH7 (attempt 1), SH8, SH9, SH10 | 10, 26, 27, 36, 39, 42 |
| carriedInput | CI1 to CI8 | 17, 19, 29, 37, 41, 43, 50 |
| evaluate | E2, E4, E5, plus round 6 G1 and CR1 | 28, 39, 41, 17 |
| statusText | ST2 to ST7, ST10, ST11, ST12, UR1 | 31, 32, 43, 50, 52, 60 |
| cancelled decide | OC2, OC3, OC4, OC5, OC6 (`notify: true`), OC7 (`notify: false`), OC8 (reason inverted), OC9 (a failed decide made neutral) | 44, 52, 60 |
| production staged-head | AR6, AR11, AR12, AR13, AR15, AR16, AR17, AR18 to AR21, AR23, AR24, R5-AR5 to R5-AR10 | 57 (24 for AR23) |
| writer and tables | SE6, R5-SE3 to SE5, R5-RJ1 to RJ3 | 54, 55, 61 |
| workflow wiring | W1, W2, W3, W5, R5-OGW4, R5-OGW6, R5-OS5 | 45, 52, 53, 60 |

## Findings

### WB7-1 (Minor): the staged-head proof's tested source and staging tree are still unasserted

- Location: tools/release/staging-policy.cjs:177 (`testedSource = proof.staging.head`) and :197 (`stagingTree = await tree(testedSource)`). Test: tests/main-restage.test.cjs:2121 (test 57).
- Mutants: **AR14** (round 6) sets `testedSource` to M in the PR branch. **AR22** computes `stagingTree` from M. Both survived main-restage, staging, review-flow and content-baseline.
- Claim contradicted: round 6 WB6-3 listed AR14, with the treatment "Assert proof.testedSource === H and proof.stagingTree === X". The round 6 disposition (rounds file line 157) says "All listed mutants fail the suite". AR14 does not fail it. Test 57 asserts `derivation`, `staging`, `checkpointCheck` and `public.name`, but not `testedSource` or `stagingTree`.
- Mechanism and consequence: these fields feed validateRecordPath (staging-policy.cjs:302, 305, "wrong tested staging source") and artifact.cjs:423-424 ("Accepted record does not name HEAD and the staged source"). Under either mutant, production would refuse every staged-head record. This fails closed, but the result is the "green record production refuses" class.
- Proof that the mutants are not equivalent: probe P1 (test 57's fixture, asserting `proof.testedSource === H` and `proof.stagingTree === X`) passes on the candidate and kills AR14 and AR22.
- Treatment: add those two assertions to test 57.

### WB7-2 (Minor): supersession accepts an older or unauthenticated record

- Location: tools/staging/main-restage.cjs:550-551 (`supersededBy`). The logic moved into this helper in 3bed3a39 unchanged; it was not mutated in round 6.
- Mutants:
  - **SB2** removes `if (entry.sha === main) return null;`. When main has moved to N and no record exists between N and M, the walk continues past M, and M's recorded ancestor L "supersedes" M.
  - **SB3** drops `&& (await authentic(entry.sha))`. Any artifact name listed in the record index supersedes, even if its Sigstore verification fails.
- Why they survive: test 18 (line 815) has only a newer attested record. No test has main moved with no newer record. No test has an indexed entry that fails authentication.
- Claims contradicted: the guide's table (SITE-STAGING.md:745): "superseded: A newer main commit already has a record". The guide: "A record ... is trusted only through its Sigstore attestation". DRIFT verifies superseded "with fixtures, at the decision function and through evaluate".
- Consequence under SB2: when two merges land quickly, the earlier one ends neutral as "superseded by <older L>". It is never restaged or recorded, so production of M cannot use the record path. That is fail closed, but drift goes unrestaged without a red status. Under SB3, an unattested artifact can silence a decision.
- Proof: probe P3 (tip N, M, L recorded, drifted output; expects restage) kills SB2. Probe P4 (N indexed, but its download is another record) kills SB2 and SB3. Both pass on the candidate.
- Treatment: add P3 and P4 to test 18.

### WB7-3 (Minor): the comment rule for a cancelled decide, and RESTAGE_PROMOTE, are pinned by substrings only

- Location: .github/workflows/site-main-restage.yml:841 (`loud`), and the status-close `needs` at :798. Test: tests/main-restage.test.cjs:2337-2339 (test 60) asserts `/RESTAGE_PROMOTE: \$\{\{ needs\.promote\.result \}\}/` and `/outcome\.notify===true/`.
- Mutants:
  - **W6**: `loud=outcome.action==='restaged'||outcome.action==='failed'&&outcome.notify===true||violation` (W7 is the same with the terms reordered). The substring still matches. A cancelled decide on current main (action `superseded`, notify true) becomes quiet, and so does every failed run (notify is undefined for `failed`).
  - **W4** (round 6): status-close drops `promote` from `needs`. The `RESTAGE_PROMOTE` line still matches, but `needs.promote.result` is then empty. `outcome()` would then report "the restage did not reach promotion (not run)" in place of "the record job failed after promotion" or "promotion failed".
- Claims contradicted: DRIFT: "a cancelled decision is neutral and comments while its commit is still main". The round 6 disposition: "tests for ... `RESTAGE_RECORD`/`RESTAGE_PROMOTE` wiring". DRIFT's "checked as text" qualifier covers only the gate wiring.
- Limits: no actionlint or GitHub load-time check was run. GitHub or actionlint may reject a `needs.promote` reference that is not in `needs`, which would make W4 fail loudly at load time.
- Treatment: assert the whole `loud` expression, or extract it and evaluate it for `{action:'superseded', notify:true}`, `{action:'failed'}` and `{action:'superseded'}`. Assert that the status-close `needs` list contains `promote`. Test 53 already parses that list for the gates.

### WB7-4 (Minor, test gap): production never reads a carried chain whose root is another PR's staged head

- Location: tools/release/staging-policy.cjs:169 (`pulls.get(... proof.staging.pr)`) and :172 (`stagingEvidence(github, context, stagedPR)`).
- Mutants: **AR25** reads the release PR as the staged PR. **AR26** reads the staging evidence of the release PR. Both survived all four suites.
- Why they survive: in test 57 the staged-head record belongs to the release PR itself (PR 7), so `proof.staging.pr === pr.number`. `acceptedFromRecord` sets `staging.pr = current.pr.number` from the chain root (main-restage.cjs:507). For a carry from L's staged-head record, that is L's PR, not the release PR.
- Consequence: under either mutant, production refuses every carried record rooted at a staged-head record, with "staged PR head moved" or "record names another staging run". This fails closed. The writer produces such carries (`carriedInput` accepts any authenticated ancestor record).
- Claim: this is adjacent to WB5-1 ("reads the PR staging as the writer does") and to DRIFT's carried and production text. No single sentence states this path, so I rate it a test gap rather than a direct contradiction.
- Proof: probe P2 (L recorded staged-head for PR 6 with head H6; M carried from L for PR 7; expects `staging.pr === 6`, `testedSource === H6` and H6's tree) passes on the candidate and kills AR25, AR26, AR14 and AR22.
- Treatment: add P2 as a production fixture.

### WB7-5 (Nit): the 50-commit walk bound is not pinned

- Location: tools/staging/main-restage.cjs:564.
- Mutant: CV9 (`firstParents(..., head.parents[0], 2)`) survived. The deepest walk in a test (test 50 "behind") visits X2 and V, which is 2 commits.
- Claim: the guide (line 759) says "within 50 commits". The note is best-effort, so the impact is limited to a missing disclosure.
- Treatment: optional. Add a walk with a violation three or more commits back.

## Risk to test matrix (round 6 dispositions)

| Round 6 disposition | Killed | Contradicting survivors |
|---|---|---|
| M6-1: evaluate split into helpers | All helper mutants except those listed (EC*, D*, CV*, RI*, SH*, CI*, E*) | SB2, SB3 (WB7-2); CV9 (WB7-5) |
| R6-m1/WB6-2: dispatch runs only the best-effort index and walk inside a catch; claim narrowed | D1, D2, D3, D4, D6, CV5, CV6b | none. D5 is effectively equivalent (tip-gated dispatch) |
| m6-1/WB6-6: walk stops at any owner-trust record | CV2r, CV7, CV8 | none. CV2c (carried stop) is equivalent by invariant, but untested |
| R6-m2/WB6-8: a cancelled decide is neutral, comments while main, names the newer run after main moves | OC2 to OC9 | **W6/W7 (WB7-3)**: the comment rule is pinned as a substring only |
| WB6-1, 5, 7, 9, 10 and n6-1/n6-2: walk catch, violation dispatch, "restage failed", RECORD/PROMOTE wiring, cause line, unresolved wording | CV5, CV6b, CV1, ST5, ST10, W5, UR1 | **W4 (WB7-3)** for the PROMOTE wiring |
| WB6-3, WB6-4: every job-table row, run id, attempt, triggering actor; "all listed mutants fail the suite" | AR6, AR11, AR12, AR15, AR17, SE6, plus AR18 to AR21, AR24 | **AR14 (WB7-1)**, AR22; AR25 and AR26 adjacent (WB7-4) |
| Accepted: n6-4, T8, refused-staged-head reason in log only | n/a | n/a |

## Uncovered or not executed

- The status-close inline script (comment loudness, the violation suffix) is still checked only as text.
- No actionlint or GitHub load-time validation of the workflow mutants (W4, W6, W7).
- BASE helpers (delivery-git, check_ri_ci.py, site-checks.yml, site-color-review.yml) are unchanged in this delta and were not mutated. test_base_binding passed on the clean candidate.
- No live GitHub or Sigstore behaviour was observed; that remains DRIFT-RUN.
- Probes P1 to P4 were executed against the candidate and kept only in the mutants folder (zz-wb7-probe.test.cjs). They are proposals, not tests in the candidate.
