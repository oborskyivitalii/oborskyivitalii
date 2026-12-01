# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, iteration 3, round 1

Role: Requirements & Acceptance Reviewer (agents/reviewers/requirements-acceptance.md at ee93f606), fresh nonauthor run.
Candidate: branch work/issue-221-drift, head ee93f6067a4b1855821ee3cc9edc9f708dc134f6; base (merge-base with main) 6dbe29db084d729a61a049a8d5bd0e65e0514383; scope `git diff 6dbe29db..ee93f606` (32 files, +3612/-179).
Sources read: issue 221 body (REST GET), owner comment 7304245448 (D-1..D-7, reader sites), comment 7308677347; plan review/issue-221/2026-12-01-ac04-drift-plan.md (rev 3 to 3.4) at head; .github/acceptance/issue-221.json at head; PR body (/tmp/iter3/prB-body.md); candidate source, workflows, tests and guides at head; check-runs for the head (REST GET).
Isolation and limits: read-only on the repository and GitHub. Experiments were run in scratch clones /tmp/rq-wt (head) and /tmp/rq-base (base), with the GIT_CONFIG_* and GIT_ASKPASS variables unset. Nothing was run on GitHub, and no real Sigstore verification was run. I did not read peer outputs or the parent's notes; the plan's `requirements-rev*.md` re-check files are not in the repository and were not read.

## 1. Verdict

**Changes required.** There are 2 blocking findings, 5 major findings and 10 minor findings.

The shape matches plan 3.4: a new main-only workflow, attested records, a typed fallback, three-manifest binding and merge-base binding. The selected checks pass (main-restage 14/14; issue-221 acceptance RETIRE, DRIFT and BASE pass). However:

- the owner-merge trust predicate that D-4 and production eligibility rest on differs from the AC03 contract;
- the DRIFT acceptance check states pass conditions that its selected tests do not prove: 12 single-line mutations of the claimed behaviour survive all selected suites.

## 2. Findings

### Blocking

**R-B1. The restage's owner-merge predicate is weaker than AC03 and `verifyOwnerMerge`. As a result, D-4 and production eligibility can be bypassed through auto-merge.**
- Evidence: `tools/staging/main-restage.cjs` `ownerMerge()` is `pr.merged_by.login === owner && !pr.auto_merge`. It is used by `resolveMerge` for M and by `mergeTrust` for every commit in the trust range. AC03 (issue body) and the existing `admission.verifyOwnerMerge` (admission.cjs ~l.231-245) instead refuse any `auto_*_enabled` event on the PR timeline. After a merge, the PR's `auto_merge` field does not record that auto-merge was used. The predicate also misses the case where auto-merge was enabled and then disabled, which AC03 counts as a violation.
- Effect on M itself: an auto-merged owner PR with equal output is treated as `owner-merge`. It gets a staged-head or carried record, with no restage, no violation status and no comment. This breaks AC03 "Violation: ... visible status on the PR and issue, and the merged tree must be restaged" and D-4 "violation restage uses the same restage path".
- Effect through the trust range: an auto-merged X between L and a later owner-merged, drifted M2 does not taint M2's carried or staged-head record. `staging-policy.authenticate` for M2 passes `verifyMerge` (M2 is owner-merged), reaches the typed tree error, takes the record path, and `productionEligible` returns true. The taint is laundered, which contradicts plan 3.2 M-1 / 3.4 M-5 and the DRIFT text "a violation in the range fails closed".
- Tests: mutations M4 (`ownerMerge` returns true) and M6 (`mergeTrust` always `owner-merge`) survive every selected suite. `decide()` is tested only with a supplied `ownerTrust`.
- Fix: use the same timeline predicate as `verifyOwnerMerge`, for example by sharing the function and returning `violation` on its owner or auto-merge errors. Add evaluate-level tests for an auto-merged M and an auto-merged X in the range.

**R-B2. The DRIFT (and partly BASE) policy text claims behaviour that the selected tests do not prove.**
- Policy (issue-221.json, AC04 `automated_scope`, DRIFT): "a direct push or a violation in the range fails closed; ... production and content-baseline readers fall back to the record only for a drifted merge, and production re-proves three equal plain manifests". DRIFT selects main-restage, staging and review-flow, plus string `assertIn` checks.
- Mutations run in /tmp/rq-wt against main-restage, staging, review-flow and content-baseline (plus delivery-admission for M4-M10). Every one leaves the pass count unchanged; the only failure is the base-identical failure in delivery-admission:

  | Mutation | Claimed behaviour lost |
  | --- | --- |
  | M1: `authenticate` falls back on any error | "only for a drifted merge" (the test's predicate `error.code !== 'MERGED_TREE_DIFFERS'` accepts any error) |
  | M2: `validateRecordPath` does nothing | three equal manifests, production must be M, owner trust |
  | M3: `artifact.cjs recordGeneration` does nothing | HEAD and staged-source binding, plain = record = staged |
  | M4, M6 | owner trust and range trust (see R-B1) |
  | M5: no superseded on a newer record | "a newer main supersedes it" |
  | M8: carried-chain digest check disabled | the chain keeps the same output |
  | M9: any record clears a violation | "only a restaged owner-trust record clears" |
  | M10: record/PR number binding removed | `release_pr` must be the PR of M |
  | M11: `mainController` does nothing | D-7 dispatch is owner-only and only while main == `main_sha` |
  | M12: `controllerInHistory` does nothing | BASE "later staging phases accept a controller that is protected main history" (behaviour unproven in both directions) |
  | M13: `findRecovery` reads only PR staging | one recovery chain across both writers |

  M15 (`single_merge_base` without the count check) breaks no behavioural test. Only the RI/CI map hash test reacts, because the file changed.
- No test covers the content-baseline record path, and content-baseline.test.cjs is not in DRIFT's selection.
- `recordBinding` is tested, but only with equal inputs. The equality itself is asserted in the untested `validateRecordPath`.
- Under the role contract, green tests or string presence are not acceptance evidence for these claims. Fix: either add behavioural tests (DRIFT selector) for each claimed condition, or narrow the policy text to what is proven and move the rest to a named gate.

### Major

**R-M1. The owner's reader assignment is only partly done for content baseline, and the guide and PR body overstate it.**
- Owner comment 7304245448 names `content-baseline.verifyHistory`. Plan 3.3 §6.6 says `selectAccepted` **and** `authenticateHistory` follow the order identical-tree, then record. Plan 3.4 M-4 says `inspect` and `verifyHistory` accept the proof shape.
- At head, only `selectAccepted`/`inspectAccepted` and `content-gate.verifyReuse` changed. `authenticateHistory` (content-baseline.cjs ~l.392-445) still calls strict `verifyMerge` for intervening repository merges, so a drifted repository merge still forces the platform route. `verifyHistory` is unchanged.
- `verifyMerge` runs `verifyOwnerMerge` before the typed tree check (admission.cjs ~l.290). So for a violation merge, `authenticate(..., {requireTrust:false})` throws the owner error and never reaches the record path. "Content-baseline reuse reads the same record without requiring owner trust" (SITE-STAGING new section; PR body) therefore does not hold for violation merges. That fails closed, but the claim is still inaccurate.
- The visible summary "no accepted record for <M>: platform build" (plan 3.3 §6.6) was not added; only the existing reason strings remain.

**R-M2. Superseded, idempotency and serialization handling differ from the plan.**
- Plan §3.5 / §7 say: main moved before deploy → `superseded`, check neutral. AC04 says "A newer main supersedes it". At head, `publish` ("Reject a moved main") and `deploy-lock` (`stillWanted` → "Superseded: ...") throw. `status-close` then reports conclusion **failure**, comments "restage failed ... Retry by dispatching ... while it is still main", which is impossible once main has moved, and posts on the PR and the issue.
- Plan 3.2 m-2/m-3: after taking the lock, re-check for a record for M **or a descendant**; if one exists, release the lock and end superseded. At head, the step only checks M and only calls `core.warning`.
- Plan 3.1 R3-04: end early when an authenticated record for M exists. `evaluate()` checks descendants only, so a duplicate trigger or dispatch for an already-recorded M redoes the decision or the restage.
- Plan 3.1: later jobs use per-M job concurrency. At head, only `decide` has it; `candidate`, `build` and `promote` of two runs for the same M can overlap (deploys are still serialized by the lock).
- None of this is tested.

**R-M3. The acceptance gates miss obligations from the plan and owner decisions.**
- DRIFT-RUN (policy `gates`) omits plan 3.2 m-5, "one PR staging after a main restage (cross-workflow recovery observed)". That code path is also unproven by tests (M13).
- There is no gate for the D-2 residual acceptance (plan §11) or for owner residual m-8 (plan 3.4: "asked to accept or reject at AC04 closure"). The PR body lists m-8 as open, but the policy has no gate that holds AC04 closure on it.
- Plan 3.1 "AC02 AUTO-RUN gets a re-observation note because findRecovery changes": not reflected in the policy.
- AC03's VIOLATION gate ("implemented and observed once, or explicitly moved to AC04") was moved to AC04 by D-4. However, AC04 has no gate that observes a violation restage, and DRIFT-RUN does not include one.
- No gate observes a real `gh attestation verify` or a record-path production candidate. The certificate JSON shape (`verificationResult.signature.certificate.runInvocationURI`, etc.) is validated only against a hand-written mock.

**R-M4. Most of the plan's test list (plan §8, 3.1 §0/§4, 3.3 §6.7, 3.4 M-1) is missing.** These are absent at head:
- `resolveMerge`, including `pull_requests: []` and an unmerged closed PR with the same head and a forged artifact;
- `recordIndex` negatives (other path, branch or event);
- walk limit, algorithm mismatch and L pending/failed/superseded at evaluate level;
- lock stale-holder takeover in both directions and an old-format holder (only the format round-trip is tested);
- dispatch refusals (non-main ref, HEAD differs from `main_sha`, non-owner);
- the base-binding fixtures "behind-main guide PR accepted by Navigation and admission with the same record", "different single bases fail closed (rebind the guide record to merge-base X)" and "main advances between target and promote";
- staging disabled → neutral, no record;
- restage-side manifest mismatches (record job);
- production: carried and staged-head authenticate, build and bind; manifest mismatch; violation record refused at the reader; expired chain artifacts;
- content-baseline reuse after a carried merge and the visible fallback;
- cross-workflow recovery in both directions (the review-flow change only filters the stub);
- the static test that both writers call the same functions in the same order (3.1 §0).

**R-M5. Change admission does not use the single fail-closed merge-base definition.** `tools/quality/delivery-admission.cjs` `collectRoute` (~l.459) still uses `git merge-base context.sha head` without `--all`, so criss-cross history silently picks one base. The owner comment says "One merge-base definition fails closed on criss-cross histories", and AC04 base binding includes Change admission. The plan list (§2) omitted `collect`, and the BASE policy text does not claim it, so this is a gap against the owner text rather than the plan.

### Minor

- **R-m1:** The static guard "required checks never wait for the restage" (main-restage.test.cjs, last test) reads `site-change-admission.yml` and `site-auto-stage.yml`, which do not exist (`if existsSync` makes it vacuous). The real files are change-admission.yml and site-color-review.yml (`auto`). Neither lists "Site main restage" today, so there is no live defect.
- **R-m2:** The policy says "one record per eligible main commit". Retries can write several; the reader takes the highest run and attempt (plan 3.4 m-5). Reword.
- **R-m3:** The BASE claims "Basic checks and Navigation use the single merge-base" and Python criss-cross failing closed are backed only by string assertions (`site-checks.yml` count, `single_merge_base(` presence). There is no behavioural Python test.
- **R-m4:** The identity job now swallows every `verifyMerge` error except an unreadable PR or commit (site-staging-merge.yml catch → `identityReport`), not only drift and violations (plan 3.1 §3: "fails only on infrastructure errors"). The PR body and guide say "no longer fails on drift". This is advisory, but it should be stated.
- **R-m5:** `authenticateRecord` accepts `source === pr.head.sha`, while its message and plan 3.4 M-3 say production source is M. `validateRecordPath` later refuses that, and content baseline relies on it. Make the two rules consistent or document why.
- **R-m6:** The production build job limit was raised from 10 to 20 minutes in advance (plan 3.4: "the limit is raised for that step only, if it does not fit"). `output-digest.cjs buildAt` defaults to a 3-minute internal timeout inside the 8-minute step, so the plain build may time out on its own clock. Related to the PR's open timing item.
- **R-m7:** The plan's sources (`requirements-rev2.md` … `requirements-rev3.3.md`) are not committed. "Each answered by an independent Requirements re-check" and "no further plan re-check is needed" cannot be verified from the repository. Plan 3.4 m-7 ("three open 3.2 items listed in the PR body") cannot be matched to the PR body's three open items either.
- **R-m8:** The D-5 counts at PR B's head are not recorded (plan §9, 3.1 §7). My count: 137 → 138 rows, 3,181 → 3,200 lines; one row added, none dropped.
- **R-m9:** The issue 221 body AC04 text still says "Unconsumed rows are dropped", "restage then publish" and "tree still equals main HEAD" (plan §9 asks for a rewrite). The amendment note makes the comment override it. This is an owner-side edit and is pending.
- **R-m10:** Plan 3.3 static tests "`record` uses no cache" and "no workflow-level attestations permission" are only partly present. The `id-token` workflow-level check exists; the attestations and cache checks do not.

### Informational (not scored)

- Head check run `target` (run 46635216866) failed with `TypeError: require(...).mergeBase is not a function`. The PR's YAML ran against controller code that lacks `delivery-git.mergeBase`. This looks like a bootstrap mismatch for a workflow-changing PR; the Code reviewer should confirm.
- `tests/delivery-admission.test.cjs` "protected workflow guide admission ..." fails the same way at base and at head in this container. It is not attributable to the PR.
- The `output` job's manifest, computed by candidate code, now feeds an attested carried or staged-head record. The output-digest.cjs header still says the digest "can only waive staging, never publish". Production re-proves the manifest with its own build, which limits the effect. The Code/QA roles should assess this.

## 3. Intent / AC → check or gate → observed result

| Obligation (source) | Implementation | Check / gate | Observed |
| --- | --- | --- | --- |
| D-1: eligibility from a staged main commit, carried for equal output | `decide`/`evaluate`, record job, `acceptedFromRecord` | DRIFT (`decide` unit, `acceptedFromRecord` with a mock attestation) | Pure logic passes; evaluate wiring partly untested (M5, M8, M9 survive) |
| D-2: differing output restages, equal output is quiet | restage path; `status-close` quiet for record | DRIFT (`decide`), DRIFT-RUN | Logic passes; no real run yet; supersede reported as failure (R-M2) |
| D-4: violation always restages, never production-eligible | `decide` rule; `productionEligible` | DRIFT (`decide` with a supplied trust) | Predicate weaker than AC03 (R-B1); fails |
| D-7: owner dispatch retry while main == `main_sha` | `mainController` | none behavioural (M11 survives) | Not proven |
| Readers: production (`authenticate`, validate, bind, build) | typed fallback, `authenticateRecord`, `validateRecordPath`, `recordGeneration`, `recordBinding` | DRIFT (only negative cases) | Not proven (M1-M3, M10 survive) |
| Readers: content baseline (`selectAccepted`, `authenticateHistory`, `verifyHistory`) | `selectAccepted` / `inspectAccepted` only | none | Partial (R-M1) |
| Merge-base binding (Basic checks, Navigation, target, content baseline, controller in history; criss-cross) | delivery-git `mergeBase`, `single_merge_base`, `controllerInHistory`, `inMainHistory` | BASE (JS criss-cross unit, content-baseline ancestry fixture, strings) | JS mergeBase and content-baseline proven; Python, controller, site-checks by string only; Change admission not single (R-M5) |
| Attested record authority (record job only) | permissions; `verifyAttestation` | DRIFT static and unit tests with a mock `gh` | Static and unit pass; real Sigstore not observed (R-M3) |
| Second staging writer behind the lock | site-main-restage promote and rollback | RETIRE (python plus staging.test) | Pass |
| Strict off, merge commits only | owner | RULESET | Pending (correctly) |
| Real behind-main admission and drift restage | none | DRIFT-RUN | Pending; misses m-5, violation and residual items (R-M3) |

## 4. Plan item status (rev 3 → 3.4, latest revision wins)

| Plan item | Status | Evidence |
| --- | --- | --- |
| §0 separate workflow `site-main-restage.yml`; triggers `workflow_run` on "Accepted staging merge identity" plus dispatch `main_sha` | implemented | workflow l.1-17 |
| 3.1 no composite actions; static same-order test | partial | no refactor (ok); same-order test missing (R-m10/R-M4) |
| 3.1 workflow concurrency `run-${run_id}`; job-level per-M group on later jobs | partial | per-M group only on `decide` (R-M2) |
| 3.1 `resolve`: source check, API resolution, not-a-merge ends quietly | implemented | `sourceRun`, `resolveMerge`, `proceed=false` summary |
| 3.1 idempotency (end early on an existing record for M) | missing | `evaluate` checks descendants only (R-M2) |
| §1 / 3.1 L = nearest recorded first-parent ancestor, walk ≤ 50, retention | implemented | `firstParents`, expired filter |
| 3.1 descendant record → superseded | implemented (untested, M5) | `evaluate` |
| §1 violation always restages; no staged-head for non-two-parent | implemented in `decide`; predicate wrong | R-B1 |
| 3.2/3.3/3.4 trust range: carried (L, M]; staged-head (merge-base(H, M^1), M]; direct push → restage; restaged owner record clears | implemented, but the range predicate is weak and evaluate is untested | R-B1, M9 |
| 3.1 `from` shapes | implemented | `validateRecord` |
| 3.2 B-2 `identityReport`, verifyMerge/verifyOwnerMerge keep throwing | implemented; swallows more than drift | R-m4 |
| §3.4 digests computed in this run by a secretless job | implemented | `output` job |
| §3.6 staging disabled → neutral, no record | implemented (untested) | `status-close` |
| 3.1 §4 `mainController` (owner dispatch, main ref, protected, main == target) | implemented (untested, M11) | review-flow.cjs |
| 3.1 lock union holder; both workflows parse both | implemented; takeover tests missing | lock.cjs; R-M4 |
| 3.1 one recovery chain, in-progress runs whose promote succeeded (3.2 m-1) | implemented (untested, M13) | review-flow `findRecovery` |
| 3.2 record as an attested artifact; only `record` has id-token/attestations | implemented | static test passes |
| 3.3 attestation verification: cert identity, deny self-hosted, run/attempt, event, ref; 3.4 m-2 build config | implemented (mock-tested) | `verifyAttestation` |
| 3.3 artifact name `main-eligibility-<M>-<run>-<attempt>` | implemented | |
| 3.3 m-c / 3.4 m-3 record job succeeded in the same attempt | implemented | `recordIndex` |
| 3.4 m-5 highest run, then attempt | implemented | `choose` |
| 3.2 m-2/m-3 re-check under the lock (M or descendant → release, superseded) | partial (warn only, M only) | R-M2 |
| 3.2 m-4 lock wait bound message | implemented (wording adapted for main) | deploy-lock |
| 3.2 m-7 resolve errors fail with no check | implemented (no summary) | |
| 3.4 M-1 plain restage; record job re-hashes promoted `generation/public` = plain = output | implemented; restage-side mismatch tests missing | record job; R-M4 |
| 3.4 M-1 `output-digest.cjs` header update | implemented | |
| 3.3 §6.2 restage run produces the `names()` set | implemented (3 of 7 names statically checked) | static test |
| 3.4 M-3 typed fallback only for tree-differs | implemented (not proven, M1) | staging-policy |
| 3.4 M-3 restage job table stands in for checkpoint | implemented | `restageJobs`, `checkpointCheck: null` |
| 3.4 M-3 `release_pr` description | implemented | candidate and production workflows |
| 3.4 M-2 production builds M plain; three manifests | implemented (not proven, M2/M3) | candidate workflow, `recordBinding`, `validateRecordPath`, `recordGeneration` |
| 3.4 m-6 limit raised only if needed, step only | deviated | R-m6 |
| 3.4 m-4 `attestations: read` and `GH_TOKEN` on readers | implemented | candidate, production, decide |
| 3.4 M-4 `acceptedFromRecord(requireTrust)` | implemented | main-restage.cjs |
| 3.4 M-4 / 3.3 §6.6 content baseline: selectAccepted plus authenticateHistory, inspect/verifyHistory accept proof, visible fallback | partial | R-M1 |
| §7 Main staging check opened and finished by `always()` finalizer; comments only for restaged/violation/failure/superseded; no issue → PR plus notice | implemented; supersede-before-deploy shows failure | R-M2 |
| 3.1 §7 RETIRE allows the second locked writer; repository-paths, RI/CI and test-profile rows | implemented | RETIRE pass; registries diff |
| §9 D-5 counts at PR B head | missing | R-m8 |
| §9 AC04 policy intent rewritten | implemented | issue-221.json |
| §9 AC04 issue body rewritten | pending (owner side) | R-m9 |
| §8 / 3.3 §6.7 test list | largely missing | R-M4 |
| §11 / 3.4 m-8 gates (D-2 residual, m-8) and 3.2 m-5 in DRIFT-RUN; 3.1 AUTO-RUN note | missing | R-M3 |
| §2 base binding: site-checks, Navigation, target (staging: controller main; preview: event base), stageIdentity, selectAccepted, controller in history, criss-cross | implemented, except Change admission collect | R-M5 |
| §2 rev3 different single bases → "rebind the guide record" message plus fixture | missing (fails closed through the guide checker without that message) | R-M4 |

## 5. Guide and PR body claims vs code

- SITE-STAGING "Content-baseline reuse reads the same record without requiring owner trust" and the PR body's equivalent: overstated (R-M1).
- REPOSITORY-WORKFLOW "agents never merge or enable auto-merge, and a merge by anyone else is restaged and never becomes eligible": the auto-merge leg is not enforced by the restage (R-B1).
- SITE-STAGING decision table, "superseded: A newer main commit already has a record": matches the code. The main-moved case is not documented and reports failure (R-M2).
- PR body "the identity job no longer fails on drift": true, but it also no longer fails on other admission errors (R-m4).
- PR body local results: reproduced for main-restage (14/14) and issue-221 RETIRE, DRIFT and BASE (3/3 selected). On head CI, Change admission and Staging admission report blocked (Draft-deferred) and `target` failed. The PR body's "CI pending" is accurate for a Draft.

## 6. Unresolved items, owner decisions and next gate

- Owner: m-8 residual and D-2 residual acceptance at AC04 closure; both need a policy gate (R-M3). TRUST residual unchanged.
- Blocking fixes needed before REVIEW can pass: R-B1 (trust predicate) and R-B2 (tests or narrowed policy text).
- Next: a correction round, then a fresh four-role review of the new head. RULESET and DRIFT-RUN stay pending until then.

## 7. Commands (reproducible)

- `node --test tests/main-restage.test.cjs` → 14/14 pass.
- `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py -k "merge_drift or base_binding or retire"` → 3 passed.
- Mutation runs: `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs [tests/delivery-admission.test.cjs]`, each after a one-line `sed` mutation, restored with `git checkout -- .`. M1-M13 leave the counts unchanged (68 pass; or 90 pass / 1 fail, where the failure is base-identical). The control mutation M14 (content-baseline ancestry) is caught (1 fail).
- Base comparison: /tmp/rq-base at 6dbe29db shows the same delivery-admission failure.
