# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 4

Role: Exploratory / Interaction QA. This is an independent first judgment, written before peer reconciliation. I read no round 4 peer outputs. From earlier rounds I read only my own role's round 3 report (pinned at 748ae79d) as the list of findings to re-check. I treated the fix commit message as claims to verify.

## Identities and environment

- Candidate: PR 241, branch work/issue-221-drift, head `257cc8b16f34e2c5911a8ef81f59a4ef890c9007`. PR base `6dbe29db`.
- Fix commit under re-check: `b78c37a8`. No product, workflow, guide or test file changed between b78c37a8 and the head (`git diff --stat b78c37a8 HEAD -- tools .github/workflows guides tests` is empty). The later commits only touch RI, review records and acceptance.
- Contract blobs at the head:
  - agents/reviewers/README.md: 68796daa
  - exploratory-interaction-qa.md: 8b07e0a4
- Sources inspected (blobs at the head):
  - tools/staging/main-restage.cjs: 434ee382
  - .github/workflows/site-main-restage.yml: 3ca37017
  - guides/SITE-STAGING.md: 17d8bde6
  - tools/release/staging-policy.cjs and tools/staging/admission.cjs, for the production fallback.
- Environment: a container with read-only `gh api` REST access. The local clone at /home/user/oborskyivitalii is at the head and clean.
- Scratch files (under /tmp/expB-r4):
  - scripts/world.cjs: the round 3 simulator, pointed at the clone.
  - scripts/journeys.cjs and stagedold.cjs: round 3 journeys, re-run.
  - scripts/r4.cjs: the round 4 journeys.
  - Outputs: journeys-old.out, stagedold.out and r4.out.
- r4.cjs composes the `Main staging` text, conclusion and comment decision exactly as site-main-restage.yml:833-840 does. It calls the real `evaluate`, `decide` (through evaluate), `outcome`, `statusText` and `acceptedFromRecord` against GitHub stubs.
- Nothing was written to the repository or to GitHub.
- Limits:
  - These are tabletop traces of the YAML plus stubbed module runs. They are not runner proof.
  - Not exercised: Sigstore/`gh attestation verify`, Cloudflare, real artifact expiry, concurrency scheduling and build determinism.

## Charter

Re-walk E3-1 to E3-5 against b78c37a8, then follow the owner through each journey. For each, record what the owner sees in three places: the decide run summary, the `Main staging` check, and the PR/issue comment. The journeys:
- equal output;
- drift;
- violation;
- inherited violation (including a failed inherited restage followed by the owner's dispatch);
- overtaken runs, with and without a real failure;
- expired evidence;
- dispatch retry;
- bootstrap with no record.

I also checked live CI. Bound: 17 journeys plus a 17-row status-close matrix, in one session.

## Executed checks

| Check | Expected | Observed |
|---|---|---|
| `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | pass | 95/95 pass |
| `pytest -q -p no:cacheprovider tests/test_issue221_acceptance.py` | pass | 8 passed |
| Round 3 journeys re-run (journeys-old.out) | Unchanged except where fixed | J-A2 now restages instead of recording staged-head. The cause is my stub, not the product: run 55 had no evidence artifacts, so the new staged-head evidence check rejects it. Re-run with evidence in r4.cjs J4b, it records staged-head as before. |
| stagedold.cjs (E3-2) | No staged-head record with expired or short-lived PR evidence | With PR evidence at -2 d or +3 d, M now records `carried` from the previous record. Fixed. |
| r4.cjs | See the journeys below | See the journeys below |

## Live CI on the head (REST check-runs, 47 runs)

- **Site preview** run 46664680707: `target`, `candidate`, `build`, `publish`, `smoke`, `published-comment` and `status-comment` all succeeded. Staging jobs were skipped (draft).
- **Change admission**: failure, title "blocked". The only blocker listed is "Draft-deferred". `Staging admission` mirrors it ("Change admission blocked").
- **Required checks:** `Owning issue deterministic acceptance mapping`, Basic checks and Navigation were all skipped by the draft deferral. They have not run on this head.
- **Delivery observation** and **container**: success.
- **New state, not a code finding.** Main has moved to `26afbf03` (PR #240, issue 236, 14 commits), and the PR now reports `mergeable_state: dirty`. PR #240 touches files that this PR also changes: `.github/repository-paths.json`, `.github/ri-ci-map.json` and `.github/repository-intelligence/agent-context.json`. Before readiness, the branch needs main merged in. The guide review record is bound to base 6dbe29db, so it needs rebinding and an affected re-review. This round reviews head 257cc8b1 against base 6dbe29db only.

## Journeys: what the owner sees (r4.out)

| # | Journey | Decision | Decide summary | Main staging (conclusion, comment) |
|---|---|---|---|---|
| J1 | Equal output, PR staged | record staged-head | "is eligible (staged-head)." | success, quiet |
| J2 | Drift (output differs), waived head | restage `drift` | "needs a restage (drift); the restage jobs run next." | success, comment: "was restaged and is eligible. Cause: drift." |
| J3 | Violation merge | restage, violation trust | "needs a restage (owner-merge violation always restages); …" | success, comment: "was restaged and is eligible (owner-merge violation: no automatic production). Cause: owner-merge violation always restages." |
| J4 | Inherited violation, equal waived merge | restage, inherited reason | "needs a restage (inherited …)" | success, comment: "… This restage cleared an earlier owner-merge violation in main history: the changes of that violation are now part of an owner-staged main and eligible for production." |
| J4b | PR branched after V, staged, evidence live | record staged-head | eligible | success, quiet (as the reworded guide says) |
| J4c | Inherited restage fails on current main (lock timeout), then the owner follows the hint and dispatches | run 1: red; dispatch: restage `owner dispatch retry` | dispatch: "needs a restage (owner dispatch retry)" | run 1: failure, comment, "Retry by dispatching …". Dispatch: success, comment **"Cause: owner dispatch retry."**, with no word that V's violation is now cleared. The next equal merge records `carried` from the dispatch record, quietly. |
| J5 | Staged-head PR evidence has 3 d left, a carry exists | record carried | eligible (carried) | success, quiet |
| J5b | Staged-head PR evidence has 3 d left, no record yet | restage `drift` | "needs a restage (drift)" | success, comment **"Cause: drift."** (output was equal) |
| J5c | Carry root evidence under 7 d (day 23.1), equal output | restage `drift` | "needs a restage (drift)" | success, comment **"Cause: drift."** (output was equal) |
| J6 | Bootstrap, no record, PR staged | record staged-head | eligible | success, quiet |
| J6b | Bootstrap, no record, waived head | restage `drift` | "needs a restage (drift)" | success, comment **"Cause: drift."** (output was equal; the guide calls this "bootstrap") |
| J7 | Direct push in range, then a clean equal merge | restage `drift` | "needs a restage (drift)" | success, comment **"Cause: drift."** (the real cause is the direct push) |
| J8 | Dispatch on current main | restage `owner dispatch retry` | as shown | success, comment "Cause: owner dispatch retry." |

### Overtaken and failed runs (status-close matrix)

| Case | Result |
|---|---|
| Restage overtaken: publish guard, lock "head moved", or promote re-check | neutral, quiet: "main moved past this commit …" |
| Overtaken + `full` failed / `staging-source-shard` failed | failure, comment: "restage failed: the restage failed in full (or staging-source-shard). Main has moved on, so a dispatch for this SHA is refused: fix the failure in a new PR; the newer main is decided by its own run." |
| Overtaken + record failed after promotion | failure, comment: "restage failed: the record job failed after promotion. Main has moved on … fix the failure in a new PR …" |
| Record decision overtaken + record failed | failure, comment: "**restage failed**: the record job failed. Main has moved on … fix the failure in a new PR …" |
| Build cancelled, main moved | neutral, quiet |
| **Decide failed, main moved** | **neutral, quiet** (the failure is masked) |
| Decide failed, main current | failure, comment, "Retry by dispatching …" |
| Lock timeout / build failed, main current | failure, comment, "Retry by dispatching …" (the build case names "build") |
| Inherited restage overtaken | neutral, quiet. M2's run inherits and restages; acceptable. |
| Violation restage overtaken | neutral, comment with the AC03 sentence |
| Violation + record failed, main moved | failure, comment with the AC03 sentence |
| Disabled + violation | neutral, comment with the AC03 sentence |
| Superseded at decide | neutral, quiet |

## Round 3 findings: re-walk against b78c37a8

| R3 | Fix | Verified |
|---|---|---|
| E3-1: decide summary said "restage failed … Retry" | `statusText` has a `restage` branch (main-restage.cjs:666) | **Fixed.** "needs a restage (<reason>); the restage jobs run next." (J2-J8). |
| E3-2: staged-head evidence lifetime | `evidenceLasts` on the staged-head root (main-restage.cjs:575-581) | **Fixed for the decision.** J5 falls back to carried; J5b restages. **Production half still open:** see E4-3. |
| E3-3: inherited restage gave no cause | `inheritedReason` branch (main-restage.cjs:686-690) | **Fixed on the merge-triggered path** (J4). **Not on the dispatch path:** see E4-2. |
| E3-4: guide wording | SITE-STAGING.md:752-759 and :770-773 | **Fixed.** The staged-head-after-V case and the bootstrap are described. J4b matches. |
| E3-5: record failure masked; vague gate reason; refused retry hint | `gates` includes `record` (YAML:827); `failedGates` named; the `mainMoved` hint replaced | **Fixed** for candidate, shard, build, full and record. Leftovers: `decide` is not a gate, and the replacement hint is not always right. See E4-4. |

## Findings

No finding fails open, deadlocks or blocks merges. All are Minor and owner-signal or wording.

### E4-1. Minor: "Cause: drift." is posted for restages of equal-output merges (new with b78c37a8)

- **Source:**
  - main-restage.cjs:193: every fallthrough of `decide` uses `reason: 'drift'`.
  - main-restage.cjs:688-690: `statusText` now appends `' Cause: ' + outcome.reason`.
  - `outcome` passes `decision.reason` through.
  - The comment fires because `loud` covers every `restaged` outcome (YAML:840).
  - tests/main-restage.test.cjs:1426 pins "Cause: drift.".
- **Observed in r4.out:** J5b, J5c, J6b and J7 all have equal output, but each posts "Main `…` was restaged and is eligible. Cause: drift." on the PR and the owning issue. The decide summary reads "needs a restage (drift)". The real causes are:
  - the PR staging evidence is too short-lived and there is no record (J5b);
  - the carry root's staging evidence ends within 7 days (J5c, which recurs about every 23 days along an equal-output chain);
  - no record exists yet, the bootstrap the guide names at SITE-STAGING.md:758-759 (J6b);
  - a direct push in the range (J7).
- **Owner impact:**
  - The guide (SITE-STAGING.md:760-761) says equal output is quiet. The owner gets a comment saying the output drifted when it did not, and may look for a public change that does not exist.
  - The plan and acceptance use "drift" for a merged tree that differs from the tested head, which is a third meaning.
- **AC impact:** D-2/D-7 owner signal; DRIFT-RUN observation ("an output-equal merge restages nothing once a first record exists").
- **Treatment:** have `evaluate`/`decide` return a specific reason for each fallthrough:
  - "public output differs from the last record";
  - "no record to carry (bootstrap)";
  - "the carried record's staging evidence expires within 7 days";
  - "the PR staging evidence expires within 7 days";
  - "a direct push in the range".
  Regression: for each case `statusText` names that cause, and "drift" appears only when the digests differ.

### E4-2. Minor: a dispatch that clears an inherited violation does not say so (E3-3 fix incomplete)

- **Source:** main-restage.cjs:548 (`force` returns reason `owner dispatch retry`) and :686 (the clearance text keys only on `inheritedReason`).
- **Observed:** J4c. An inherited restage fails on current main (for example the 60-minute lock wait). The red check tells the owner "Retry by dispatching". The dispatch restage succeeds with owner trust and clears V's taint: the next equal merge carries from it, quietly. Its comment says only "Cause: owner dispatch retry."
- **Owner impact:** the guide (SITE-STAGING.md:753-756) promises "the violation's changes then reach production through that owner-staged main, and the comment says so". On this path, which the product itself sends the owner down, the comment does not say so. Residual m-8 is an owner decision that depends on this visibility.
- **AC impact:** AC03 visibility; m-8 residual.
- **Treatment:** in `evaluate`, when `force`, still compute whether the range would inherit. If it would, use the inherited wording, for example "owner dispatch retry; clears an earlier owner-merge violation". Alternatively, key the clearance text on the range rather than the reason. Regression: dispatch over a violation range produces the clearance sentence.

### E4-3. Minor: an identical-tree merge whose PR evidence is short-lived now restages or carries, but production never reads that record (E3-2, production half)

- **Source:**
  - staging-policy.cjs:104-109: the record fallback happens only on `MERGED_TREE_DIFFERS` or `MERGED_HEAD_UNSTAGED`.
  - The identical-tree path continues to `stagingArtifacts`, where `item` (staging-policy.cjs:31) asserts "staging evidence expired".
  - main-restage.cjs:575-581 is the new staged-head margin check.
- **Mechanism:** for a PR that was up to date with main (identical tree) and staged about 23 or more days before the merge, the decision correctly refuses staged-head (J5/J5b). It records `carried` or restages, in J5b with a deploy, a lock and a "Cause: drift." comment. But a production candidate for M succeeds in `verifyMerge`, so it never falls back to that record. Once the PR artifacts expire, it fails "staging evidence expired". A D-7 dispatch has the same dead end. So the new restage in J5b costs a deploy and a comment and gives production nothing.
- **AC impact:** D-4/D-7 recoverability. Rare: it needs old PR staging plus an identical tree plus production more than 30 days after staging.
- **Treatment:** in `authenticate`, fall back to M's record when the identical-tree path's PR staging artifacts are expired or missing. Use a typed error from `stagingArtifacts`, so other errors still fail closed. If this is not done, say in the guide that production of such a merge must run before the PR evidence expires. Regression: identical tree + expired PR artifacts + attested record → record path.

### E4-4. Minor: overtaken-run leftovers

1. **A `decide` failure is masked when main moved.** YAML:827 lists the gates whose failure is "never caused by main moving", but leaves out `decide` (and `output`). `outcome` with `action:''`, `mainMoved:true` and no failed gate returns neutral and quiet (matrix row "decide failed, main moved"). A decide failure (attestation verify outage, API error, a bug in `evaluate`) is not caused by main moving either. Impact is limited: the newer main's run will usually hit the same failure and turn red. Treatment: add `needs.decide.result` to `RESTAGE_GATES`.
2. **The new main-moved hint always says "fix the failure in a new PR".** That is wrong for transient failures: a flaky shard, or an attestation or upload outage in `record`. For those, nothing is needed, because the newer main's run re-decides and restages if the output differs. "Re-run failed jobs" in Actions is also a possible route, and the controller already expects re-run attempts (review-flow.cjs:118-121). Treatment: "the newer main is decided by its own run; if it fails the same way, fix it in a new PR."
3. **"restage failed" is used for a `record` decision** ("Main `…` restage failed: the record job failed."). Treatment: "Main `…` record failed: …".
4. **The guide is not updated.** SITE-STAGING.md:761-763 says "ends neutral unless a build or check failed. To retry, dispatch …". It does not mention record-job failures, and it does not say that a dispatch is refused once main moved, which the status now says.

### E4-5. Minor (doc): the staged-head row of the decision table does not mention the evidence margin

SITE-STAGING.md:742, the staged-head row, says only "tested head H was staged and whose public output equals M's". The carried row states the 7-day evidence margin, and the code now applies the same margin to staged-head (main-restage.cjs:575). An owner who sees a staged PR's merge carried or restaged (J5/J5b) cannot find why in the table. Treatment: add "and whose PR staging evidence outlives seven more days" to the row.

### Observations (not findings)

- A violation's restaged status reads "was restaged and is eligible (owner-merge violation: no automatic production)". "Eligible" next to "no automatic production" is pre-existing and acceptable, but it could say "staged (owner-merge violation: not production-eligible)".
- The PR is now `dirty` against main 26afbf03 (live CI section). Merging main in will require RI regeneration and rebinding the guide review record. That is an affected re-review.
- The required Basic, Navigation and acceptance checks are draft-deferred on this head. My local run of the acceptance pytest and the node suites passed.

## Proposed regressions (owner: tests/main-restage.test.cjs, profile row already registered)

1. Each restage fallthrough reason is specific, and "drift" appears only when the digests differ (E4-1).
2. `force` over a range holding a violation produces the clearance sentence (E4-2).
3. `authenticate`: identical tree with expired PR artifacts falls back to the attested record; any other staging error does not (E4-3).
4. `outcome` with a failed `decide` and `mainMoved` gives failure. A `record` decision's failure text does not say "restage" (E4-4).

These are proposals, not executed suite cases. The journeys ran as scratch scripts only.

## Verdict

**No blocking findings. Changes recommended (all Minor).**

- **E3-1, E3-4 and E3-5 (record and named gates):** verified fixed.
- **E3-2:** fixed for the decision. The production half remains (E4-3).
- **E3-3:** fixed for merge-triggered restages but not for the dispatch path (E4-2).
- **New with the fixes:** the "Cause: drift." suffix mislabels equal-output restages (E4-1). The new main-moved hint is overly prescriptive (E4-4.2).
- Nothing fails open, deadlocks or blocks merges.
- **Live CI:** the preview is green and Change admission is blocked only by the draft deferral. Main has moved, and the PR now conflicts (`dirty`).
