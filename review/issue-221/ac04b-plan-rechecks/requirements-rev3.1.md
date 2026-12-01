# Issue 221 AC04 part 2: Requirements & Acceptance delta re-check of plan revision 3.1

## 1. Verdict, identities, limits

**Verdict: revise first.** Revision 3.1 fixes most of the rev 3 findings. R3-01, R3-03, R3-04,
R3-05, R3-07, R3-09, R3-12 and R3-13 are resolved, and so is the R3-08 framing. Two new
blocking problems were introduced:

- **B-1:** the record carrier chosen for R3-06, the `output.text` of a `Main staging` check
  run, can be neither attributed nor protected. Observed in this repository: GitHub files a
  check run created with `GITHUB_TOKEN` under a check suite that belongs to an unrelated
  workflow run. The suite → workflow-run rule in §5 therefore rejects real records and can
  accept forged ones. Any workflow token that has `checks: write` can also rewrite the
  record later.
- **B-2:** §3 makes `verifyMerge` non-throwing. Its other callers are the production reader
  and the content-baseline reader. They rely on it throwing to refuse owner-merge violations
  (the AC03 trust check), and §6 does not add that check back.

There are also three medium gaps:

- the trust range rule covers carried records only (M-1);
- the production reader change leaves out `validate` and `bind`, the "identical staged source
  tree" derivation, and the restage run's evidence contract (M-2);
- R3-10 is only partly fixed (M-3).

No owner decision is needed. D-1 and the D-comment's AC04 site list already cover the
reader work in PR B, and the fixes below stay inside D-1 to D-7.

| Item | Identity |
| --- | --- |
| Reviewed | `/tmp/iter3/plan-ac04-rev3.1.md`, sha256 `0c2adf7070182516…`, 126 lines |
| Base plan | `/tmp/iter3/plan-ac04-rev3.md`, sha256 `dcf5919f30b720da…` |
| Prior re-check | `/tmp/review-out/iter3/requirements-rev3.md`, sha256 `7824a23cfb9d6d74…` |
| Owner decisions | comment 7304245448, `updated_at` 2026-12-01T07:35:33Z (unchanged). Issue 221 `updated_at` 09:04:23Z |
| Branch | `work/issue-221-iteration3` at `0bd90871`. Blobs unchanged since the rev 3 re-check: review-flow `99797f23`, lock `5df27e92`, admission `5167c4d4`, staging-policy `ea234f61`, content-baseline `25068b2d`, site-color-review `d48c7646`, site-staging-merge `5d1e3fc3`, change-admission `508e2bfa`, acceptance test `a5fcfdda` |

**Limits.**

- Read-only. I ran no tests or workflows, and no PR B code exists.
- Check-suite attribution is **observed** through REST in this repository (B-1 evidence).
- Two statements are documented platform behaviour, **not observed** here:
  - the github-actions app can update check runs across workflow runs;
  - `ACTIONS_RUNTIME_TOKEN` and OIDC lifetimes.
- `actions/permissions/workflow` returns 403 through this proxy, so the repository's default
  token permissions are not observed.
- I cannot verify launch isolation from inside this run.

## 2. Resolution table (R3 findings and N leftovers)

| ID | Status in 3.1 | Evidence / residue |
| --- | --- | --- |
| R3-01 recovery chain (B) | **Resolved**, minor residues | §0: `findRecovery` covers both workflows' `promote` jobs, ordered by the promote's finish time, and `recoveryState`/`recoveryArtifact` accept both workflow paths. Residues (m-1): (a) `findRecovery` lists `status: completed` runs only (`review-flow.cjs:452-458`). The lock is released by `deploy-unlock` (`site-color-review.yml:1103-1125`) before the holder's run completes, so the next holder can miss the latest promote. The restage finalizer and comments make that window wider. (b) `recoveryArtifact` pins the name `site-review-package-<run>-<attempt>` (`:528-531`), and the recovery record pins `workflow: flow.workflow` (`site-color-review.yml:1081`). The restage's names are not stated. (c) There is no interleaved-order test. |
| R3-02 trust laundering (M) | **Partly** | The (L, M] range rule is defined, **for carried only**. Staged-head and a restage under a superseded violation are not covered, and commits in the range that do not resolve to a PR are undefined → M-1. |
| R3-03 group key (M) | **Resolved**, residue | The `resolve` job, run-id workflow group and job-level group on M are as recommended. Residue (m-2): job-level groups serialize each job separately, not a run's whole chain, so two runs for the same M can interleave and both restage. |
| R3-04 retry blocked (M) | **Resolved**, residue | Only a success record stops a run. Residue (m-3): "a decision for M in progress in another run" is detected through a check run anyone can spoof (B-1), so a forged `in_progress` check can suppress a restage. |
| R3-05 controller (M) | **Resolved** | `mainController` has no triggering-actor rule, `ref`/protected/ancestor checks and a promote recheck on HEAD == M plus the lock. This replaces `controller()` (`review-flow.cjs:65-79`, `triggering_actor` check) and `lease`/`requireAdmission`. |
| R3-06 forged records (M) | **Not resolved: superseded by B-1** | Moving the record into a check run fixes the in-run artifact forgery. It opens a cross-workflow forgery, plus attribution failure. |
| R3-07 lock union (M) | **Resolved**, residue | A versioned union with `kind` absent → `pr`, both-way tests and stale takeover. Residue (m-4): a PR run already in flight on the old code when PR B merges reads a main holder as unreadable (`lock.cjs:22-40`). It waits it out for 2 h (`:15`) but gives up after 60 min. This is a rollout note only. |
| R3-08 owner framing (M) | **Resolved** | §6 takes the full reader change in PR B, citing the D-comment's AC04 sites (`verifyMerge tree equality`, `content-baseline.verifyHistory`) and "RULESET follows PR B". I agree that no owner card is needed. The contract is incomplete, though → M-2, B-2. |
| R3-09 unmerged/fork runs (m) | **Resolved**, residue | Ignored → success, with no check. Residue: there is still no rule for API errors, more than one PR, or an M that is not reachable from main ("failure, no check, no record" should be stated). |
| R3-10 staged bytes (m) | **Partly** | Both values are recorded, but there is no equality check. `publicDigest` uses a different algorithm (`artifact.cjs` tree digest) from the `output-digest` manifest, so the two cannot be compared as written. Which value a later carry compares against is also not stated → M-3. |
| R3-11 check authority (m) | **Regressed** | 3.1 makes `Main staging` the authority, the opposite of the fix → B-1. |
| R3-12 guards, RI (m) | **Resolved**, minor | RETIRE becomes two named writers behind the lock, plus `repository-paths.json`, the RI/CI map and profiles. Not mentioned: the `issue-221.json` RETIRE `automated_scope` text and `check_ri_ci verify`. With option (iii), the step-text pins (`tests/staging.test.cjs:957`, `tests/auto-stage.test.cjs:510`) stay valid. |
| R3-13 composite actions (M) | **Resolved** | Option (iii): no composite actions, shared `tools/staging/*.cjs` and a static parity test. AC02 still changes in `findRecovery` and `lock.cjs` → m-5. |
| N-01 | Resolved through R3-03/R3-04 | Residues m-2 and m-3. |
| N-04 | Resolved for the identity job, **but** | Making `verifyMerge` non-throwing breaks its other callers → B-2. |
| N-05 | Resolved (= R3-08) | See M-2. |
| N-06 | Resolved | First-parent walks ≤ 50 for L and for descendants. With B-1 fixed, the per-commit lookup must use the new carrier. |
| N-07 | Resolved | No L → base `M^1`, always restage. |
| N-08 | Resolved | Through R3-05 and R3-07. |
| N-09 | Resolved | Through R3-09. The authority question is now B-1. |
| N-10 | Resolved (`from` shape) | Trust is partly fixed (M-1). |
| N-13 | Resolved | AC05's trigger must be the record carrier fixed under B-1, not the check. |

## 3. Findings

### B-1: the check-run record can be neither attributed to the restage run nor protected from rewrite

**Evidence. Attribution was observed in this repository through REST.**

- Run 46618125053, "Change admission preparation" (`change-admission.yml`, event
  `workflow_run`). Its `head_sha` is main `39172c8f…` and its `check_suite_id` is
  126082111840. At 09:38:36Z its `beginChangeAdmission` (`admission.cjs:434-450`) created
  check run 142541838253, "Staging admission", on PR head `9bba4a16…`.
- GitHub filed that check run under **check suite 126080005489**. That suite is the suite of
  run 46617316798, "Issue acceptance evidence" (`issue-acceptance.yml`, event
  `pull_request`). It is not the creator's suite: the creator's suite is on a different SHA.
- GitHub assigns an API-created `GITHUB_TOKEN` check run to some github-actions suite on the
  target SHA, not to the run that created it. Main HEAD `39172c8f` currently has **about 26
  github-actions suites**: one per `workflow_run`/`push` run, because those runs take main
  HEAD as `head_sha`. A `Main staging` check on M will therefore land in an arbitrary one of
  them.
- §5 accepts only "a check run … whose check suite belongs to a workflow run with path
  `site-main-restage.yml`". That rule:
  - rejects genuine records whenever GitHub picks another suite;
  - accepts a forged `Main staging` check (success, with `output.text` naming the real
    restage run id and attempt, which are public) whenever GitHub files it under the
    restage run's suite. The "event and path checks" in §5 test the suite GitHub chose, not
    the workflow that created the check.

**Rewrite (documented, not observed).**

- Every `GITHUB_TOKEN` is an installation token of the same `github-actions` app.
- `PATCH /check-runs/{id}` is allowed to the app that created the check run. So any job in
  any workflow of this repository whose token has `checks: write` can rewrite the genuine
  record's `output.text` and conclusion later, and the genuine suite is kept.
- Same-repository `pull_request` workflows can request `checks: write` in their own YAML.
  Today `change-admission.yml` and `site-color-review.yml` request it.
- This is the check-name spoofing class (earlier N2, R3-11) that the plan set out to avoid.
- The §5 static test about job permissions inside `site-main-restage.yml` does not address
  either attack.

**Size (no problem).** `output.text` allows 65,535 characters, and the record is about 1–2 KB.

**Fix.** Use a carrier that candidate-code jobs and other workflows cannot create or modify.
Either of these works:

- **(a) Artifact attestation (recommended).**
  - Only the trusted finalizer has `id-token: write` and `attestations: write`. No
    candidate-code job and no called workflow gets `id-token`.
  - The finalizer uploads the record as artifact `main-eligibility-<M>` and attests its
    digest. The Sigstore certificate binds the workflow path
    `.github/workflows/site-main-restage.yml@refs/heads/main`, the run id and attempt, and
    the event.
  - `authenticateEligibility` verifies:
    - the attestation (`GET /repos/{o}/{r}/attestations/sha256:<digest>`, certificate
      identity and run);
    - that the record's run, attempt and M match;
    - that the run concluded success.
  - A PR workflow's certificate names its own path and ref. A job without `id-token` cannot
    mint one.
- **(b) Artifact with ordering, if attestation is too heavy.** These are the R3-06 rules,
  plus timing:
  - the reader requires exactly one `main-eligibility-<M>` artifact in the attempt;
  - its `created_at` must fall inside the finalizer job's `started_at`..`completed_at`, after
    every candidate-code job's `completed_at` (from the jobs API);
  - the finalizer needs every candidate job, and fails if such an artifact already exists;
  - the run concluded success;
  - M is re-resolved from the run's own trigger (`workflow_run` → PR → `merge_commit_sha`,
    or dispatch run-name → `main_sha`).
  - State the residual explicitly: an exfiltrated `ACTIONS_RUNTIME_TOKEN` that stays valid
    after its job ends could replace the artifact inside the finalizer window. Verify the
    token's lifetime, or choose (a).

In both cases:

- `Main staging` stays display only;
- "in progress" detection (m-3) uses the job-level group, not the check;
- AC05 triggers on the authenticated record.

Tests:

- a forged success check with a valid-looking `output.text` is ignored;
- a record whose attestation names another workflow or ref is rejected;
- a genuine record is accepted regardless of which suite the display check landed in.

### B-2: a non-throwing `verifyMerge` silently disables the AC03 owner-merge check in production and content-baseline readers

**Evidence.**

- §3: `verifyMerge` "stops throwing on drift and on violations … reports
  `{tree, ownerMerge}` and passes … Its result stays advisory."
- But `verifyMerge` is not used only by the identity job (`site-staging-merge.yml:97`). Its
  other callers are:
  - `tools/release/staging-policy.cjs:49` (`authenticate`). This is the manual production
    path through `site-release-candidate.yml:52` and `tools/release/actions.cjs:139,154`.
  - `tools/quality/content-baseline.cjs:420` (`authenticateHistory`). This is
    content-baseline reuse in PR staging (`site-color-review.yml:376`).
- Today their only owner-merge enforcement is `verifyOwnerMerge` throwing
  (`admission.cjs:231-245`, "merge was not made by the owner" / "auto-merge was enabled").
- With 3.1:
  - a non-owner or auto-merged PR whose tree equals its head passes `authenticate`, because
    the production tree check `staging-policy.cjs:51-52` still holds;
  - a non-owner repository merge passes as an intervening proof in `authenticateHistory`.
- AC03 says "Violation: no automatic production" (issue body l.78). D-4 and the rev 3 §5 rule
  say "until the taint clears production uses the unchanged manual owner path". Both assume
  these readers still refuse violations.
- §6 changes `authenticate` to accept records. It does not say the legacy (equal-tree) branch
  must now assert `ownerMerge == ok` and `tree == equal`.

**Fix.**

- Keep `verifyMerge` strict, and add a non-throwing `inspectMerge` (or `mergeIdentity`) for
  the identity job only.
- Or keep one function, and require every caller to assert `ownerMerge === 'ok'` (and
  `tree === 'equal'` on the legacy branch).
- Tests: `authenticate` and `authenticateHistory` reject a non-owner merge and an auto-merge
  after the change, as `tests/prototype-admission.test.cjs:342-346` does today for
  `verifyMerge`.

### M-1: the trust range rule covers carried records only

**Evidence.** §1: "`trust` of a **carried** record is `violation` if L's record has it or any
merge in (L, M] was an owner-merge violation that has no restaged record of its own."

**Residues.**

1. **Staged-head is not covered.** R3-02 named it, and 3.1 does not cover it.
   - Violation M1 is superseded before its promote and has no record.
   - Owner merge M2 has an accepted staging of its head H, and `compare(H, M2)` is equal.
   - M2 is recorded with `trust: owner-merge` and `productionEligible`, although M1's
     non-owner-merged content is in M2.
2. **The relation to the rev 3 clearing rule is not stated.** The rule was "taint clears only
   when a later merge is **restaged** with owner trust". Say explicitly that a restaged owner
   merge clears the taint, and that the range rule applies to staged-head and carried. As
   written, a reader could apply the rule to restaged too, which would make the taint
   permanent.
3. **The commit-to-PR mapping in the range is undefined.** Examples: a first-parent commit
   with no associated merged PR (an admin push), a squash or rebase commit before RULESET,
   more than one PR, or an API failure.
   - Fail closed: violation, or restage.
   - Note: "has no restaged record of its own" is vacuous. A merge with a record would itself
     be L, or would lie before it. Drop it, or keep it as an assertion.

**Fix.** State `trust(M) = violation` if L is tainted or any commit in (L, M] is a violation,
or is unresolvable, for the staged-head and carried bases, and owner if restaged and M itself
is an owner merge.

Tests:

- a superseded violation, then staged-head;
- an unresolvable commit in the range;
- a restaged owner merge clears the taint.

### M-2: the production reader change is underspecified beyond `authenticate`

**Evidence.**

- §6 changes `staging-policy.authenticate` only. But the production derivation also runs
  `validate`, which is called by `bind` (`site-release-candidate.yml:88`) and by
  `tools/release/archive.cjs:25`. `validate` asserts:
  - `tested.sourceTree == manifest.sourceTree` ("staging/production source trees differ",
    `staging-policy.cjs:144`);
  - `authentication.sourceTree == manifest.sourceTree`;
  - `derivation: 'production-edition-from-identical-staged-source-tree'` (`:187`).
- For a carried record, the tested package is L's tree, or the restage source's. For
  staged-head under drift, it is H's tree. Every carried or staged-head production therefore
  fails `validate` unless the derivation is redefined.
- `authenticate` also pins the job table and artifact names of a `site-color-review.yml`
  staging run:
  - the jobs `begin-admission`, `merge-admission` and `smoke: skipped` (`:63-85`);
  - `names()` (`:14-26`);
  - `stagingEvidence` (a `Staging admission` check);
  - `proof.run.triggering_actor == owner`.
  A restaged package from `site-main-restage.yml` has none of these. §6 says "using the
  staging package named by the record's chain" and "unexpired artifacts still required", but
  it never names the restage run's job and artifact contract.
- `verifyHistory` is offline (`content-baseline.cjs:446`, called from `artifact.cjs:348`
  without a GitHub client). Accepting a record there means `authenticateHistory` must embed
  the authenticated record proof, and `verifyHistory` must check it structurally. This is not
  stated.
- The AC01 digest compares the **staging-mode** output (`output-digest.cjs:81`). Production
  compiles a production edition from M. The existing runtime-asset equality check
  (`staging-policy.cjs:181-186`) is the only staging-to-production link that would remain.
  D-1 accepts carried eligibility, so this is not an owner question. The new derivation name
  and the checks that are kept should still be explicit.

**Fix.** Add the following to §6:

- (a) the restage run's evidence contract for production: required jobs and dispositions,
  artifact names (reuse `names()` or a parallel set), and the actor rule;
- (b) a second `validate` derivation, for example
  `production-edition-from-eligible-main-record`, with `record.main == manifest.sourceCommit`,
  the chain package as `tested`, and runtime-asset equality kept;
- (c) the embedded record proof for `verifyHistory`;
- (d) `actions.cjs` `publicInputs` re-authentication, the same way;
- tests for carried and staged-head production through `bind` and `validate`.

### M-3: the restaged digest is still not bound to the promoted bytes, and the carry comparison basis is unstated

**Evidence.** §4: "the output digest of M computed in this run's `output` job **and** the
`publicDigest` of the package actually promoted … both are recorded."

- `publicDigest` is the artifact tree digest. The carry rule compares `output-digest`
  manifests (§1 of rev 3). The two are different algorithms, so recording both proves nothing.
- The `output` job's value comes from a candidate-code job output, which can be any value.

**Fix.**

- The trusted finalizer computes the `output-digest` manifest over the promoted
  `staging-package/public`, and requires it to equal the `output` job's manifest. A mismatch
  means `failure`, with no record.
- Carries compare against that verified manifest.
- Test: a mismatched package produces no record.

### Minor

- **m-1 (R3-01 residues).**
  - `findRecovery` must consider runs whose `promote` job succeeded, whatever the run's
    status, or the restage must release the lock as its very last job.
  - State the restage's recovery and package artifact names, and its `workflow` field.
  - The parity test must place "locate recovery" after the lock is acquired.
  - Add an interleaved creation/promote-order test.
- **m-2 (interleaving).** Job-level groups do not make one run's jobs exclusive. Two options:
  - have the decision step recheck "a success record for M exists" after the lock is
    acquired, and have readers accept any authenticated record for M;
  - or move all post-resolve work into one `uses:` job with the group, so that a single
    group covers the whole called workflow.
- **m-3 (in-progress early exit).** Rely on the job-level group, not on an `in_progress`
  check, which anyone can create (B-1).
- **m-4 (rollout).** Note the lock transition. A PR staging that is in flight when PR B
  merges can time out behind the first main holder.
- **m-5 (AC02 re-observation).** The `findRecovery` and lock changes are on AC02's promote
  path. Make "a PR staging promote after a real main restage succeeds and rolls back
  correctly" an explicit item of DRIFT-RUN (or of the AC02 AUTO-RUN re-observation), not
  only a note.
- **m-6 (reusable workflow permissions).** The §5 static test must also cover the
  `site-release-checks.yml` call. The caller job's `permissions` cap the called jobs, which
  check out `inputs.candidate_sha`. It must grant no `checks: write` and no `id-token`.
- **m-7.** Add the R3-09 failure-path rule. Add the `issue-221.json` RETIRE
  `automated_scope` text and `check_ri_ci verify` to §7.

## 4. Owner decision?

None. R3-08 is settled by D-1 and by the D-comment's AC04 site list and RULESET ordering. B-1,
B-2 and M-1 to M-3 are design corrections inside D-1 to D-7 and AC03.

## 5. Next gate

Revision 3.2 must:

- replace the check-run carrier (B-1);
- keep the readers' owner-merge enforcement (B-2);
- extend the trust rule (M-1);
- specify the production and content readers end to end (M-2);
- bind the restaged digest (M-3).

The minor items can be folded in. Then a narrow delta re-check. Library work that these
findings do not touch can start: the recovery union with m-1, and the lock union.
