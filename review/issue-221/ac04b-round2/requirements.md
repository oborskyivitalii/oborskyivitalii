# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 2

Role: Requirements & Acceptance Reviewer (agents/reviewers/requirements-acceptance.md, sha256 010e22ec72bb081a…; common contract agents/reviewers/README.md, sha256 725c8432ec1f2fea…). This was a fresh, nonauthor run.
Packet: /tmp/iter3/prB-packet-r2.md (sha256 02184da1a1cb0c91…).
Candidate: branch work/issue-221-drift at head e65623f02eeb63e7184c65733aa30d910f9fc6cd, Draft PR 241. Base (merge-base) is 6dbe29db084d729a61a049a8d5bd0e65e0514383. Scope: `git diff 6dbe29db..e65623f0`, 34 files, +4336/-195.

Sources read:
- Issue 221 body and all comments (REST GET), including owner comment 7304245448 (D-1 to D-7 and the added AC04 sites) and comment 7308677347.
- The plan, review/issue-221/2026-12-01-ac04-drift-plan.md (revisions 3 to 3.4).
- The round record, review/issue-221/2026-12-01-ac04b-review-rounds.md.
- The round 1 Requirements report and the round 1 Exploratory report (m2 only), both pinned at 88dd33ce.
- .github/acceptance/issue-221.json.
- The PR 241 body (REST GET).
- The candidate sources, workflows, tests and guides.
- The head check runs (REST GET).

Isolation and limits:
- I made no change to /home/user/oborskyivitalii and wrote nothing to GitHub.
- All experiments ran in scratch clones: /tmp/rq2-wt (head) and /tmp/rq2-base (base). The toolchain node_modules were copied from the repository, and the GIT_CONFIG_* and GIT_ASKPASS variables were unset. Mutations were restored after every run, and `git status` is clean.
- I did not read any round 2 peer output or the parent's notes.
- I ran no real Sigstore verification and no hosted runs.
- In this container, `tests/delivery-admission.test.cjs` test 23 ("protected workflow guide admission binds the in-tree review record to the merge-base and guide scope") fails identically at base and head (`Cannot read properties of undefined (reading 'decision')`). As a result, `test_issue221_acceptance` `test_automatic_change_admission` is 7/8 locally, not the 8/8 the PR body states. I cannot confirm the PR body's 8/8 or its "204/204".

## 1. Verdict

**Changes required.** There is 1 blocking finding, 2 major findings and 9 minor findings.

Most round 1 corrections hold:
- The AC03 timeline trust rule is in place.
- The superseded outcome is in place.
- The chain-follow bound is in place.
- The production typed fallback, the three-manifest binding and the record-path build guard are proven by the selected tests.
- The bootstrap fix is observed live: at the head, preview `target` and `publish` succeed.

Of 40 single-line mutations of claimed or planned behaviour, 27 are killed by the AC's own selected suites. Round 1 killed 2 of 14.

What remains:
- The DRIFT check still claims trust-range behaviour that its tests do not prove at the level where it is wired.
- BASE claims Change admission and staging-identity behaviour that no test exercises.
- Owner decision D-1 is only partly usable by production. This was dismissed in round 1 without an owner note.

## 2. Findings

### Blocking

**R2-B1. The DRIFT trust-range claim is not proven where it is wired (`evaluate`). Plan 3.4 M-5's specified test is missing.**
- Policy (issue-221.json, AC04 DRIFT): "a violation or a direct push in the range taints or fails closed unless a newer restaged owner record clears it". The round record's R-B1 disposition says the owner rule now applies "for M and for every commit of the trust range", with tests.
- Evidence: each of the following mutations of tools/staging/main-restage.cjs leaves the DRIFT selection (main-restage, staging, review-flow: 65/65) fully green:

  | Mutation | Effect |
  | --- | --- |
  | X6 | staged-head `range: [], cleared: new Set()` (l.~553): the staged-head range is never checked |
  | Y1 | carried `range: []` (l.~575): the carried range is never checked |
  | Y3 | staged-head range from `M^1` instead of `merge-base(H, M^1)`, the M-5 range definition |
  | N | `cleared` accepts any record, not only a restaged owner-trust one (l.~536) |

- Tests 3 and 16 exercise the pure `rangeTrust`/`decide` only. Tests 10, 17, 18 and 19 call `evaluate` with ranges that never hold another merge (`firstParentRange: () => [M]`), or with `listPullRequestsAssociatedWithCommit` returning `[]`.
- Plan 3.4 M-5 requires "Test: violation merge X after the merge-base, then staged-head M → `trust: violation`". That test is absent.
- The code itself behaves correctly. Scratch /tmp/rq2-scripts/range.cjs drives the real `evaluate` with range `[M, X]`, where X was merged by a non-owner: it returns `staged-head, trust: violation`. With range `[M, B]` (B a direct push) it restages.
- Effect on the AC: this is the property that stops an owner-merge violation from being laundered into a production-eligible record (AC03 TRUST/VIOLATION, D-4). The acceptance check would stay green if the range were dropped entirely. Under the role contract, an untested claim is not a pass. This is the remainder of round 1 R-B2/R-B1, and the disposition overstates the tests.
- Fix:
  - Add evaluate-level fixtures: staged-head with X after the merge-base, giving violation; carried with X in (L, M], giving violation; a newer restaged owner record clearing it; a carried violation-trust record in the range not clearing it (mutation N); a direct push restaging.
  - Alternatively, narrow the DRIFT text to the pure rule.

### Major

**R2-M1. D-1 carry-forward is not usable by production for an up-to-date, output-equal merge. Round 1 Exploratory m2 was closed as "the plan's rule", with no owner note.**
- D-1 (comment 7304245448): "A later merge whose public output is equal ... carries that eligibility forward to the new main SHA." The AC04 policy `intent` says "production can use an attested main eligibility record".
- Code path:
  1. site-release-candidate.yml always authenticates `context.sha`, the main HEAD.
  2. `staging-policy.authenticate` falls back to the record only on `MERGED_TREE_DIFFERS`.
  3. For a PR whose staging was waived (AC01 rows 4 and 5) and whose merge tree equals its head, `verifyMerge` (admission.cjs l.285-346) passes the tree check. It then throws "missing staging admission" from `stagingEvidence`, an untyped error.
  4. So production of that main SHA fails, although a carried record for it exists.
- Such merges are the commonest equal-output case: every merge today, while strict is on, and up-to-date PRs afterwards. Production stays blocked until a later drifted or staged merge.
- It fails closed, and the same limit existed at base, but D-1 is not realised for this case. The guide sentence "Only when the merged tree differs does it read M's attested record" states it only implicitly, and the PR body does not mention it.
- Exploratory m2 proposed "owner note, or extend the fallback". The round record says "Accepted, not changed: ... the plan's rule". A plan cannot narrow an owner decision without the owner.
- Fix: either
  - extend the fallback to an authenticated owner-trust record of M when `verifyMerge` fails only for missing PR staging on an identical tree, with tests; or
  - record the limit explicitly in the AC04 policy, the PR body known items and SITE-STAGING, and obtain the owner's acceptance or assign it to AC05.

**R2-M2. BASE claims Change admission and staging-identity merge-base behaviour that no test exercises.**
- Policy (BASE): "a single merge-base or fail closed (criss-cross) ... in staging target, Change admission and content baseline; later staging phases accept a controller that is protected main history and refuse a diverged one."
- Evidence:
  - Mutation R (delivery-admission.cjs `collectRoute` back to plain `git merge-base`, the round 1 R-M5 fix) survives both the BASE selection (main-restage, content-baseline: 39/39) and the whole delivery-admission suite. The only failure there is the base-identical test 23.
  - Mutation U (`stageIdentity` `inMainHistory` assertion bypassed) also survives.
  - The staging-target binding is checked only by `assertIn("target.base=singleMergeBase(")` and `assertIn("execFileSync('git',['merge-base','--all'...")`.
  - Python `single_merge_base` is checked only by string presence (round 1 R-m3; no disposition).
- Proven parts: delivery-git `mergeBase` count (mutation S is killed), `controllerInHistory` (J is killed) and the content-baseline ancestry rule (T is killed).
- Effect on the AC: the R-M5 disposition is implemented but unproven, and the BASE text claims more than its tests show.
- Fix: add delivery-admission fixtures to the BASE selection (behind-main and criss-cross in `collectRoute`; a diverged controller in `stageIdentity`) and a small Python unit for `single_merge_base`. Alternatively, narrow the BASE text.

### Minor

- **R2-m1. The RESIDUAL gate misstates the D-2 residual.**
  - The gate says the D-2 residual is "an equal-output merge is not re-observed on staging".
  - The owner's D-2 text names two residuals, and the owner already accepted them in 7304245448: stale generated registries show as a red main check, and old admissions are not revoked after a control fix.
  - Fix: cite those, mark them accepted on 2026-12-01, and keep m-8 (and any new residual) as the open owner item.
- **R2-m2. Three parts of round 1 R-M2 have no disposition.**
  - Plan 3.1 R3-04: end early when an attested record for M exists. `evaluate` checks only descendants.
  - Plan 3.2 m-2/m-3: under the lock, re-check M or a descendant, then release and end superseded. The step only calls `core.warning`, and only for M.
  - Plan 3.1: per-M concurrency on later jobs. Only `decide` has it.
  - The effect is benign: promotion re-checks `main == M`, and the newest record wins.
  - Fix: record the deviation in the round record, or implement it.
- **R2-m3. Content-baseline reuse remains incomplete after RULESET, and the R-M1 disposition reasoning is inaccurate.**
  - `authenticateHistory` (content-baseline.cjs l.392-445) still requires `verifyMerge(..., parents[0])` to return `accepted-repository-merge` for every intervening repository merge. That call throws `MERGED_TREE_DIFFERS` for a repository PR merged behind main, so reuse after any drifted repository merge falls back to a platform build.
  - The disposition says "verifyHistory needs no change because it starts from M". That covers only the accepted merge itself, not the intervening ones that the owner listed (`content-baseline.verifyHistory`).
  - The visible "no accepted record for <M>: platform build" summary (plan 3.3 §6.6) is still absent.
  - It fails closed, so the cost is speed, not trust.
- **R2-m4. Several PR body claims are stale or overstated.**
  - "new `tests/main-restage.test.cjs` (14 tests)" should be 25.
  - "Content baseline reuses a record without requiring owner trust" is still unnarrowed. `verifyMerge` throws the owner error first, so violation merges never reach the record. The guide and policy were narrowed to "drifted owner merge".
  - "Known open items" omits the guide-record rebind. Its `reviewer_execution` cites round 1 for guide text that changed after round 1, and says "Round 2 re-checks".
  - "Known open items" also omits the plan 3.4 m-7 "three open 3.2 items".
  - The round record says the D-5 counts are "recorded ... in the issue at the round 2 head", but the issue has no such comment yet.
- **R2-m5. A violation merge while staging is disabled gets no visible status.**
  - With `SITE_PR_STAGING_ENABLED != 'true'`, `status-close` ends neutral "staging disabled". `loud` is false because `decide` never ran, so the PR and issue get no comment.
  - AC03 VIOLATION requires a visible status on the PR and issue. REPOSITORY-WORKFLOW says "a merge by anyone else is restaged".
  - This is an edge case, since staging is enabled today. Fix: comment on violation regardless, or document it.
- **R2-m6. The 3-minute internal build timeout (round 1 R-m6) is still unaddressed.**
  - `output-digest.cjs build` uses the `buildAt` default of 180 s.
  - The workflow comment says "The build (600 s)", and production allows 8 minutes for the step. Neither outer limit can be reached.
  - The production plain-build timing item is carried only in the PR body, with no gate. Fix: tie it to DRIFT-RUN or a named gate, and align the limits.
- **R2-m7. AC04 `gates` omits CONTROL (owner merge).** Plan §11 and 3.1 Gates list REVIEW, CONTROL, RULESET, DRIFT-RUN and the residual. AC02 and AC03 carry CONTROL.
- **R2-m8. Planned tests are still missing, though the DRIFT text does not claim them.**
  - Each of these mutations survives: X7 (squash never staged-head, plan N-07: `twoParent = true`), X1 (`sourceRun` path check), X2 (`resolveMerge` merged/head re-check), X3, X4 and X5 (`recordIndex` path/branch, event, record-job filters), K (cross-workflow `findRecovery`) and W (main holder without `pr`).
  - Also missing: the plan rev3 §2 "rebind the guide record to merge-base X" fixture and lock stale-holder takeover in both directions.
  - Authority rests on the attestation, which is proven, so these are defence in depth. The cross-workflow recovery is held by DRIFT-RUN.
- **R2-m9 (carried, owner side).** The issue 221 AC04 body still says "Unconsumed rows are dropped", "restage then publish" and "tree still equals main HEAD" (plan §9). The amendment note makes comment 7304245448 override it.

### Informational

- The DRIFT-RUN violation observation needs the owner to cause a real violation, for example by enabling auto-merge on a test PR. Under m-8, that blocks the manual production path until a later owner merge is restaged. The owner should plan the order of these steps.
- Plan 3.4 says the production build on the record path is plain, and the staged generation must equal it. For a staged-head root whose PR staging used a content baseline (composed generation), equality with the plain build was not verified by anyone. If they differ, production fails closed ("Staged generation differs from the eligibility record"). This is worth observing in DRIFT-RUN.
- Head check runs: preview `target`, `build`, `publish` and `smoke` succeed (the round 1 B3 fix, observed live). Change admission and Staging admission fail as Draft-deferred.

## 3. Round 1 dispositions verified

| Round 1 item | Claimed disposition | Verified at e65623f0 |
| --- | --- | --- |
| R-B1 / Code B1 / WB-1, owner trust | `ownerMerge` uses `verifyOwnerMerge`; any `auto_*_enabled` is a violation; API errors are not trust | **Holds** for M and `mergeTrust` (A, V, X8 killed by test 15). The range wiring is unproven (R2-B1). |
| Exploratory B2, violation never clears | newest-first `rangeTrust`, cleared by a restaged owner record | **Holds** at the pure level (B, Y2 killed). The evaluate-level `cleared` selection is untested (N, R2-B1). |
| Exploratory B1, chain deadlock | `chainFollows`; dispatch always restages | **Holds** (G and P killed by tests 17 and 19). |
| Code B2 / Exploratory M1 / R-M2, superseded | `outcome()` gives neutral superseded on main moved | **Holds** (H killed by test 20). The rest of R-M2 has no disposition (R2-m2). |
| Code B3 / Exploratory B3, bootstrap | plain git in Basic checks and preview target | **Holds**: diff, plus live `target` success at the head. |
| Code M1, output limit and empty manifest | 26-minute job; record binds to the candidate plain manifest | **Holds** (workflow l.~95, record job). |
| Code M2 / Exploratory m3, index growth | 90-day `created` filter | **Holds** (`recordIndex`). |
| Code M3 / R-M1, content-baseline record path | `attestations: read`, token; policy and guide narrowed | **Partly.** Wiring and narrowing are done; the PR body is not narrowed (R2-m4); the `authenticateHistory` rationale is inaccurate and the visible summary is absent (R2-m3). |
| R-B2 / WB-2..5, claims beyond tests | new tests; DRIFT and BASE narrowed | **Mostly.** C, D, E, F, I, J, M, O and Z1-Z8 are killed; X6, Y1, Y3, N (R2-B1) and R, U (R2-M2) survive. |
| R-M3, gates | DRIFT-RUN expanded; RESIDUAL added | **Holds**, but RESIDUAL misstates D-2 (R2-m1), CONTROL is absent (R2-m7) and the production timing has no gate (R2-m6). |
| R-M5, Change admission merge-base | `collectRoute` uses `delivery-git.mergeBase` | **Implemented, unproven** (R2-M2). |
| Requirements minor: static guard files | reads change-admission.yml and the site-color-review triggers | **Holds** (test 14). |
| Code m2, re-run actor | `GITHUB_TRIGGERING_ACTOR` | **Holds** (`mainController`; test 22 kills I). |
| Code m3 | `decision.base` removed | **Holds.** |
| R-m7, plan re-checks | pinned at 88dd33ce | **Holds**: five files under review/issue-221/ac04b-plan-rechecks/ at 88dd33ce. The m-7 "three open 3.2 items" are not in the PR body (R2-m4). |
| R-m8, D-5 counts | PR body and issue | **PR body correct**: 137 to 138 rows, 3,181 to 3,200 lines, blob a0a82ad8, reproduced. **Issue: not yet.** |
| Accepted: production limit 20 minutes, step 8 | — | Stated in the PR body. The internal 180 s limit is unaddressed (R2-m6). |
| Accepted: several records, the newest wins | — | Consistent with `choose`. |
| Accepted: Exploratory m2 is "the plan's rule" | — | **Not acceptable without the owner** (R2-M1). |
| R-m1..m10, other round 1 minors with no explicit disposition | — | R-m3 open (R2-M2); R-m4 now described in the workflow comment; R-m5 consistent (`validateRecordPath` enforces source == M); R-m9 owner side (R2-m9); R-m10 partly (`record` cache check still absent). |

## 4. Intent and AC to check or gate to observed result

| Obligation (source) | Implementation | Check / gate | Observed |
| --- | --- | --- | --- |
| D-1: eligibility from a staged main commit; equal output carries it | `decide`/`evaluate`, record job, `acceptedFromRecord`, `authenticateRecord` | DRIFT | Decision and carry proven. Production use is limited to drifted trees (R2-M1). |
| D-2: differing output restages; equal is quiet | restage path; `status-close` loud set | DRIFT (`decide`, `outcome`), DRIFT-RUN | Logic proven; no real run yet. |
| D-4 / AC03: a violation always restages, is never production-eligible, and taints carries | `decide`, `productionEligible`, `rangeTrust`, `mergeTrust` | DRIFT | M-level proven (Z6, Z7, Z8, A, V). Range wiring unproven (R2-B1). Disabled-staging edge (R2-m5). |
| D-7: owner dispatch retry while main == `main_sha`, no loop | `mainController`, `force` | DRIFT (test 22, P) | Proven. |
| Readers: production (`authenticate`, validate, bind, build) | typed fallback, `authenticateRecord`, `validateRecordPath`, `recordBinding`, `recordGeneration` | DRIFT (tests 11, 12, 24, 25) | Proven (C, D, E, O killed). The release-PR binding is redundant with `merge_commit_sha` (L survives harmlessly). |
| Readers: content baseline | `selectAccepted` record path, `inspectAccepted`, `verifyReuse` | none (policy says "wiring only") | Honest text; `authenticateHistory` gap (R2-m3). |
| Merge-base binding | delivery-git `mergeBase`, `single_merge_base`, YAML `singleMergeBase`, `controllerInHistory`, `inMainHistory`, content-baseline base | BASE | mergeBase, controllerInHistory and content-baseline proven. Change admission, stageIdentity, target and Python unproven (R2-M2). |
| Attested authority (only the record job signs; cert run, event, ref and build config) | permissions; `verifyAttestation` | DRIFT (tests 7, 14) | Proven against a mock (Z1-Z5 killed). Real `gh attestation verify` is in DRIFT-RUN. |
| Second locked staging writer | site-main-restage promote and rollback | RETIRE | Pass (7/8 acceptance locally; the failure is the base-identical delivery-admission test). |
| Strict off, merge commits only | owner | RULESET | Pending (correct). |
| Real behind-main admission, drift restage, cross-workflow recovery, violation restage | — | DRIFT-RUN | Pending. |
| Residuals D-2 and m-8 | — | RESIDUAL | Pending; the D-2 text is wrong (R2-m1). |
| Guide accuracy (AC06 / guide record) | SITE-STAGING "Main restage after merge"; REPOSITORY-WORKFLOW | guide-review `reviewed-updated` (reproduced at 6dbe29db..e65623f0, scope 293acc48…) | Text accurate apart from R2-m3 and R2-m5 nuances and the implicit R2-M1 limit. The record must be rebound to a review of the current text. |

## 5. Guide, round record and PR body claims compared with the code

- **SITE-STAGING decision table:** staged-head, carried, restage (including direct push, violation and dispatch) and superseded (a newer record, or main moved) match `decide`, `evaluate` and `outcome`.
- **"Equal output is quiet; a restage, failure, supersession or violation comments":** matches `loud`, except when staging is disabled (R2-m5).
- **"Production first tries the identical-tree path ... Only when the merged tree differs":** accurate. It implies the R2-M1 limit without stating it.
- **"Content-baseline reuse of a drifted owner merge reads the same record":** accurate for the accepted merge; reuse past intervening drifted repository merges still fails (R2-m3).
- **REPOSITORY-WORKFLOW, "a merge by anyone else is restaged and never becomes eligible":** true when staging is enabled.
- **Round record:**
  - the R-B1 "every commit of the trust range" test claim is overstated (R2-B1);
  - the R-M1 "verifyHistory needs no change" reasoning is inaccurate (R2-m3);
  - "D-5 ... in the issue" is not yet done;
  - the remaining R-M2 sub-items are missing.
- **PR body:** see R2-m4. "Local results ... issue 221 acceptance 8/8" could not be reproduced in this container (7/8; the failure is base-identical).

## 6. Unresolved items, owner decisions and next gate

- Owner:
  - R2-M1: accept the D-1 limit for tree-equal waived merges or ask for the fallback;
  - RESIDUAL (D-2 as actually accepted, and m-8);
  - the RULESET edit after merge;
  - DRIFT-RUN ordering with a deliberate violation.
- Before REVIEW can pass: R2-B1 (evaluate-level trust-range tests, or narrowed DRIFT text). Then R2-M1 and R2-M2, fixed or narrowed and recorded.
- Next: a correction commit, a fresh delta review of the affected scope (main-restage tests, BASE selection, policy text, PR body), and the guide record rebound to a review of the current guide text.

## 7. Commands (reproducible)

- `node --test tests/main-restage.test.cjs` gives 25/25 (with the toolchain `yaml` module present; without it test 14 fails `MODULE_NOT_FOUND`).
- `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs` gives 65/65 (the DRIFT selection).
- `node --test tests/main-restage.test.cjs tests/content-baseline.test.cjs` gives 39/39 (the BASE selection).
- `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` gives 7 passed and 1 failed (`test_automatic_change_admission`, from delivery-admission test 23, which fails identically at base in /tmp/rq2-base).
- `python3 tools/check_ri_ci.py verify` passes. `python3 tools/check_ri_ci.py --base-sha 6dbe29db… --head-sha e65623f0… guide-review` gives `reviewed-updated`, scope `293acc48…`.
- Mutations: /tmp/rq2-scripts/mut.py, one string replacement per run against the AC's own selection, restored afterwards.
  - Killed: A, B, C, D, E, F, G, H, I, J, M, O, P, S, T, V, X8, Y2 and Z1-Z8.
  - Survived: K, L, N, R, U, W, X1-X7, Y1 and Y3.
- Trust-range behaviour of the real code: `node /tmp/rq2-scripts/range.cjs /tmp/rq2-wt` gives `[M]` staged-head owner-merge, `[M,X]` staged-head violation, `[M,B]` restage.
- D-5: test-profiles.json `tests` has 137 rows and 3,181 lines at 6dbe29db, and 138 rows and 3,200 lines at e65623f0 (blob a0a82ad8).
