# Issue 221 AC04 merge drift plan (PR B), consolidated 2026-12-01

Revision 3 and its deltas 3.1 to 3.4, in order. Each revision answered an
independent Requirements re-check of the previous one; revision 3.4 is the
implemented plan. Owner decisions D-1 to D-7 (2026-12-01).

## Issue 221 AC04 plan, revision 3 (2026-12-01): PR B, merge drift

Base: main after PR A (PR 239). Owner decisions D-1 to D-7 (2026-12-01).
Revision 3 answers the rev 2 re-check (`requirements-rev2.md`, N-01 to N-13) on top
of the delta fixes DL-01 to DL-10. Changes from rev 2 are marked **[rev 3]**.

## 0. Shape **[rev 3: N-01, N-08, DL-04]**

The restage runs in a **new workflow** `site-main-restage.yml` ("Site main
restage"), not as a mode of `site-color-review.yml`. Reasons:

- `site-color-review.yml` is PR-keyed throughout (inputs, concurrency, run-name,
  target, lease, lock holder, admission jobs, status comment). A restage mode would
  touch every job (N-08) and its triggers feed Change admission and auto-stage
  (DL-04).
- Change admission listens to "Site PR preview and staging" by name and
  `auto-stage` to the three PR workflows, so a new workflow name is isolated by
  construction. Static tests pin that neither lists "Site main restage".
- The package, smoke, promote, rollback and lock steps that both need move into
  local composite actions under `.github/actions/` (one definition, used by both
  workflows). `site-color-review.yml` behaviour is unchanged; its existing static
  tests keep passing and gain a check that it uses the shared actions.

Triggers: `workflow_run` on "Accepted staging merge identity" (completed, any
conclusion) and `workflow_dispatch` with required input `main_sha` (D-7 retry).

Concurrency **[rev 3: N-01]**: one group per merge,
`site-main-restage-${{ github.event.workflow_run.head_sha || inputs.main_sha }}`,
never shared across merges, so no merge decision can be cancelled by another merge
or by a closed unmerged PR. Deploys are serialized only by the existing D-B alias
lock. Decisions are idempotent: if an authenticated record or a finished
`Main staging` check for M already exists, the run ends without work.

Run-name: `Site main restage` for workflow_run, `Site main restage <main_sha>` for
dispatch (`github` and `inputs` contexts only).

## 1. Invariant (D-1, D-2; DL-01, N-03, N-06, N-10)

A main SHA M is eligible only through a success record written by this workflow:

- `basis: staged-head`: M is a two-parent merge, its PR head H has an accepted
  staging (existing authenticated staging evidence), and the AC01 comparison
  `compare(H, M)` computed **in this run** is `equal`;
- `basis: carried`: the `output-digest.cjs` manifest of M computed in this run
  equals the manifest recorded in L's record, with the same algorithm and version;
- `basis: restaged`: M itself was staged successfully by this workflow.

**L** is the nearest first-parent ancestor of M on main with an authenticated
success record, found by walking first parents at most 50 commits and within the
artifact retention window; none found → `restage-required`. If an authenticated
record already exists for a descendant of M, M ends `superseded`.

An owner-merge violation **always restages**, even with equal output (AC03), and
never takes staged-head or carried. Non-two-parent merges (possible until RULESET)
never take staged-head **[N-07]**.

## 2. Base binding (DL-06, N-11)

- PR-event jobs (`site-checks.yml` `SITE_BASE_SHA`, `check_ri_ci.py
  pull_request_guide_review`): `git merge-base <pull_request.base.sha> <head>`.
- Main-owned jobs (`review-flow.cjs controller()`, `delivery-admission.cjs
  stageIdentity`, preview `target.base`, `content-baseline.cjs selectAccepted`):
  `git merge-base <context.sha> <head>`; the controller requires its own commit to
  be an ancestor of current main.
- Both fail closed when `--all` returns more than one commit.
- **[rev 3]** When the two contexts give different single bases (an upstream commit
  of H merged into main later), the controller's guide-scope digest differs from the
  record: admission fails closed with "rebind the guide record to merge-base X".
  Fixture added.

## 3. Decision job (DL-02, DL-03, N-02, N-04, N-12)

1. **Source check** (workflow_run): `workflow_run.path ==
   '.github/workflows/site-staging-merge.yml'`, `event == 'pull_request'`,
   `head_repository.full_name == repository`. Dispatch: actor is the owner,
   `github.ref == 'refs/heads/main'`, and main HEAD equals `main_sha`.
2. **Resolve by API:** `GET /commits/{H}/pulls` → exactly one PR with
   `merged == true`, `base.ref == 'main'`, `head.sha == H`; M =
   `merge_commit_sha`, reachable from main. Nothing is taken from the payload,
   the run name or any artifact of the triggering run.
3. **No dependency on the identity run [N-04]:** its conclusion and report are
   ignored. The job checks the owner merge itself (merged by the owner, no
   auto-merge) and records a violation as data.
4. **Digests computed here [N-02]:** a secretless, read-only `output` job (same
   pattern as `auto-output` in `site-color-review.yml`) checks out the SHAs from
   step 2 and runs `output-digest.cjs` for M, and `compare(H, M)` when staged-head
   is possible. `site-staging-merge.yml` artifacts are never read for eligibility.
5. **Outcome mapping:** missing, failed or timed-out digest → `restage-required`
   (AC01 fail-to-stage). PR or M not resolvable → `failure`, no record; main moved
   past M before deploy → `superseded`, no record.
6. **Staging disabled [N-12]:** `SITE_PR_STAGING_ENABLED != 'true'` → no record,
   `Main staging` neutral "staging disabled".

## 4. Restage

Restage builds and stages M with base **L** for selection and content baseline
**[N-07]** (L equals M's first parent in the ordinary case), through the shared
composite actions and `site-release-checks.yml` (full gate), on the `staging`
environment (main only).

Lock **[N-08]**: holder `{kind: main, run, attempt, main: M}`; `stillWanted` is
`main HEAD == M`, otherwise the run ends `superseded` without deploying (D-A). The
promote recheck and the rollback lock check use the same main holder. Tests for
holder format, stale-holder takeover and superseded release.

## 5. Records (DL-02, DL-03, DL-07, N-10)

Artifact `main-eligibility-<M>`, written only by `site-main-restage.yml` on main,
only on success:

```
{ kind: "main-eligibility", version: 1, main: M, tree, digest: {algorithm, version,
  manifestSha256}, basis: staged-head|carried|restaged, from: {main, run, attempt}
  | null, trust: owner-merge|violation, pr: {number, head}, run, attempt,
  controller }
```

- Readers authenticate a record by its producing run: path
  `.github/workflows/site-main-restage.yml`, `head_branch == 'main'`, event
  `workflow_run` or `workflow_dispatch`, run id and attempt equal to those in the
  record. An artifact name alone is never trusted. Delivered as
  `authenticateEligibility(github, M)`.
- Self-contained for the AC04 decision; a source record that cannot be read →
  `restage-required`. Production still needs unexpired staging artifacts (AC05).
- `trust: violation` is inherited by carries; `productionEligible(record)` is false
  for it. The taint clears only when a later merge is **restaged** with owner
  trust; until then production uses the unchanged manual owner path.

## 6. Production readers (N-05) **[needs owner choice, see §10]**

Recommended (a): AC04 delivers `authenticateEligibility` and `productionEligible`
with tests; `staging-policy.authenticate`, `verifyMerge` and `verifyHistory` stay
strict, and their switch to eligibility records moves to AC05, which rewrites
production anyway. Consequence: the owner's RULESET edit (strict off) waits until
AC05 lands, because with strict off a behind-main merge would have no manual
production path. Strict on keeps today's production path working.

Alternative (b): specify and test the reader changes in PR B (bigger PR B, RULESET
right after it).

## 7. Terminal status (DL-05, N-09)

- `Main staging` check run on M is created `in_progress` by the first trusted job
  and finished by an `always()` finalizer: success (eligible: basis and trust),
  neutral (superseded by <sha>, or staging disabled), failure (restage failed,
  resolution error, cancelled).
- A retry or re-run creates another check; the latest by `started_at` is
  authoritative (tested).
- Comments on the merged PR and its `References`/`Refs` issue only for
  `restaged`, `violation`, `failure` and `superseded`; none for carried or
  staged-head success. No issue reference → PR comment and a check annotation.

## 8. Tests

- Shape: Change admission and auto-stage do not list "Site main restage";
  `site-color-review.yml` behaviour unchanged (existing tests) and uses the shared
  actions; only `site-main-restage.yml` uploads `main-eligibility-`.
- Concurrency (N-01): group expression is per merge; three quick merges each get a
  terminal check (simulated decision runs); closing an unmerged PR cancels nothing;
  a violation during a running restage still posts.
- Trust (N-02, DL-02): unmerged closed PR with the same head and a forged digest
  artifact → digests recomputed, correct basis; `pull_requests: []` resolves by
  API; record authentication rejects other run, path, branch or event.
- Eligibility (DL-01, N-03, N-06, N-07): staged-head equal/different; carried
  equal/different; algorithm mismatch → restage; L pending/failed/superseded →
  restage; descendant record → superseded; walk limit → restage; squash merge never
  staged-head; restage base is L.
- Violation (DL-03, N-10): equal output still restages with `trust: violation`;
  carry inherits; `productionEligible` false; restaged owner-trust merge clears.
- Identity independence (N-04): failed identity run still decided; failed digest →
  restage.
- Lock and dispatch (N-08): main holder; dispatch refused on non-main ref, when HEAD
  ≠ `main_sha`, or for a non-owner.
- Base binding (DL-06, N-11): behind-main guide PR accepted by Navigation and
  admission with the same record; different single bases fail closed; criss-cross
  fails closed; main advances between target and promote.
- Staging disabled (N-12): neutral, no record.
- Acceptance: AC04 checks `DRIFT` (decision and records) and `BASE` (base binding)
  in `issue-221.json` **[N-13]**.

## 9. Named leftovers and hand-offs (DL-09, DL-10, N-13)

- AC04 policy `intent` and the AC04 issue body rewritten to the amended obligations
  (D-1 to D-7, DRIFT-RUN); no "rows are dropped", "restage then publish" or "tree
  equals main HEAD".
- `Staging admission` check runs stay for PR staging evidence; guide cleanup AC06.
- AC05: its single trigger is an authenticated record / `Main staging` success, not
  a `site-staging-merge` run. `workflow_run` chains stop at three levels: identity
  (1) → restage (2) → a production workflow (3) cannot itself trigger further
  workflow_run work. Production while main is red: open AC05 question.
- Unused `state.cjs`/`hosted.cjs` CLI modes: follow-up on the issue.
- D-5 counts recorded again at PR B's head.

## 10. Owner choice

Only N-05 changes the owner's sequence: (a) RULESET (strict off) after AC05, or
(b) bigger PR B and RULESET right after it. Recommendation (a).

## 11. Gates

REVIEW (four roles per iteration), CONTROL (owner merge), RULESET (timing per §10),
DRIFT-RUN (a real behind-main admission and a real drift restage after RULESET),
D-2 residual acceptance.
## Issue 221 AC04 plan, revision 3.1 (2026-12-01): PR B, merge drift

Delta on top of revision 3 (`plan-ac04-rev3.md`), answering the rev 3 re-check
(`requirements-rev3.md`, R3-01 to R3-13 and the N leftovers). Sections not named
here stand as in revision 3.

## §0 Shape (R3-13, R3-01)

- `site-main-restage.yml` stays a separate workflow. **No composite actions:**
  `site-color-review.yml` YAML is not refactored, so AC02's observed route and its
  static tests stay as they are. Shared behaviour lives in the existing
  `tools/staging/*.cjs` libraries; the new workflow calls the same library functions
  (build, package, smoke, promote, rollback, lock) with its own thin YAML steps. A
  static test pins that both workflows call the same functions in the same order
  for package → lock confirm → promote → stable check → rollback.
- **One recovery chain (R3-01).** `review-flow.cjs` `findRecovery` reads completed
  main runs of **both** `site-color-review.yml` (job `promote`) and
  `site-main-restage.yml` (job `promote`), and takes the one whose successful
  `promote` job finished last. `recoveryState` and `recoveryArtifact` accept either
  workflow path, bound to the run they came from. `priorStable` is unchanged. Tests:
  PR staging after a main restage and main restage after a PR staging both find the
  other's recovery and roll back to the right package.

## §0 Concurrency (R3-03, R3-09)

- Workflow level: `site-main-restage-run-${{ github.run_id }}` (unique; nothing
  queued can be replaced by another merge, a fork PR or a second PR with the same
  head).
- First job `resolve` (no concurrency, read-only): source check and API resolution
  (§3). A closed unmerged PR, a fork, or a non-matching path ends `resolve` with a
  summary "not a merge into main" and every later job skipped; no check run is
  created (there is no merge commit). The run concludes success, not red.
- Later jobs use job-level concurrency `site-main-restage-${{ needs.resolve.outputs.main }}`,
  `cancel-in-progress: false`, keyed to the resolved M. Deploys are serialized by
  the alias lock.

## §0 Idempotency (R3-04)

A run ends early only when an **authenticated success record** for M exists, or a
decision for M is in progress in another run. A failed or superseded `Main staging`
does not block: the owner's D-7 dispatch restages M again.

## §1 L, staged-head and trust (R3-02, N-06, N-07, N-10)

- **Finding L and descendants (N-06).** L: nearest first-parent ancestor of M with
  an authenticated record (walk ≤ 50). Descendant check: list records for the
  first-parent chain from main HEAD down to M (walk ≤ 50); any → M `superseded`.
- **No L (N-07).** Restage base is M's first parent; outcome is always restage.
- **Trust (R3-02).** `trust` of a carried record is `violation` if L's record has
  it **or any merge in (L, M]** was an owner-merge violation that has no restaged
  record of its own. The decision job checks each merge commit in that range by API
  (merged-by and auto-merge). Test: violation merge superseded, then an equal
  carry from an earlier L → `trust: violation`.
- **`from` (N-10).** `from` is `{kind: record, main, run, attempt}` for carried,
  `{kind: staging, head, run, attempt}` for staged-head, null for restaged.

## §3 Identity job (N-04)

`site-staging-merge.yml` `verifyMerge` stops throwing on drift and on violations:
it reports `{tree: equal|different, ownerMerge: ok|violation}` and passes. It
fails only on infrastructure errors. Its result stays advisory.

## §4 Restage controller (R3-05, R3-07, R3-10)

- **No `controller()` / `requireAdmission`.** New `review-flow.cjs`
  `mainController(context, main, M)`: event `workflow_run` (source path checked in
  `resolve`) or owner `workflow_dispatch`; `ref == refs/heads/main`; main protected;
  the controller commit is an ancestor of main. No owner-trigger rule on the source
  run, so a violation restage is not blocked. Promote recheck: main HEAD == M and
  the lock is held; no PR lease.
- **Lock holders (R3-07).** `lock.cjs` gains a versioned union holder:
  `{kind: pr, run, attempt, pr, source}` (current format, read as `kind: pr` when
  `kind` is absent) and `{kind: main, run, attempt, main}`. Both workflows parse
  both kinds; staleness by `runCompleted` works for both. Tests both ways: PR run
  waits for and takes over a stale main holder and the reverse; an old-format PR
  holder still parses.
- **Staged bytes (R3-10).** The restaged record's digest is the output digest of
  M computed in this run's secretless `output` job **and** the `publicDigest` of
  the package actually promoted (from the recovery state); both are recorded.

## §5 Record authentication (R3-06, R3-11)

Artifacts can be uploaded by any job of a run, including jobs that execute
candidate code. So the record is **not** an artifact:

- The decision job (trusted code only, `checks: write`) writes the record as JSON in
  the `output.text` of the `Main staging` check run on M. Jobs that run candidate
  code (build, full, smoke) have `permissions: contents: read` and no
  `checks: write`, so they cannot create or edit it.
- `authenticateEligibility(github, M)` accepts only a `Main staging` check run on M,
  conclusion success, app `github-actions`, whose check suite belongs to a workflow
  run with path `.github/workflows/site-main-restage.yml`, `head_branch == main`,
  event `workflow_run` or `workflow_dispatch`, conclusion success, and whose record
  names that run id and attempt and M. A check run from a PR-event run (which could
  carry a PR's own YAML) fails the event and path checks.
- Static test: every job in `site-main-restage.yml` that checks out a SHA other than
  the controller has no `checks: write`.

## §6 Production readers (R3-08)

The owner's accepted decisions assign `verifyMerge` and `verifyHistory` to AC04,
so PR B does them; there is no owner card:

- `staging-policy.authenticate`: a main SHA is publishable if it has an
  authenticated eligible record with `productionEligible`, using the staging
  package named by the record's chain (restaged: its own; staged-head: the PR
  staging; carried: L's source). Unexpired artifacts still required.
- `content-baseline.verifyHistory` and `selectAccepted`: accept a carried or
  restaged record instead of equal trees.
- `admission.verifyMerge`: as §3.
- Tests for each, including content-baseline reuse in PR checks after a carried
  merge.
- RULESET (strict off, merge commits only) can follow PR B's merge, as decided.

## §7 Tests and records (R3-12)

- The RETIRE test is updated so `site-main-restage.yml` is allowed as a
  `--branch=staging` writer behind the lock (same two-deploy, lock-before-deploy
  rule), and the single-writer guard becomes "only these two workflows".
- New files in `.github/repository-paths.json`, RI/CI map, test-profile rows; D-5
  counts recorded again at PR B's head.

## Gates

Unchanged: REVIEW, CONTROL, then RULESET, then DRIFT-RUN, D-2 residual; AC02
AUTO-RUN gets a re-observation note because `findRecovery` changes.
## Issue 221 AC04 plan, revision 3.2 (2026-12-01): PR B, merge drift

Delta on top of revisions 3 and 3.1, answering the 3.1 re-check
(`requirements-rev3.1.md`: B-1, B-2, M-1 to M-3, m-1 to m-7). Sections not named
here stand as in 3.1.

## §5 Record authentication (B-1, R3-06, R3-11)

The record is an **artifact with a Sigstore attestation**, not check-run text.

- The finalizer job `record` is the only job in `site-main-restage.yml` with
  `id-token: write` and `attestations: write`. It runs controller code only (checkout
  of `github.sha`, never M or H). It writes `main-eligibility-<M>.json`, uploads it,
  and attests it with `actions/attest-build-provenance` (pinned SHA), subject = the
  record file digest.
- Jobs that run candidate code (output, build, full via `site-release-checks.yml`,
  smoke) have no `id-token`, `attestations` or `checks` write. A static test checks
  every job and the reusable call.
- `authenticateEligibility(github, M)`: finds the record artifact of a completed,
  successful run of `site-main-restage.yml` on `main` (event `workflow_run` or
  `workflow_dispatch`), downloads it, and verifies the attestation with
  `gh attestation verify --repo <repo> --signer-workflow
  <repo>/.github/workflows/site-main-restage.yml --source-ref refs/heads/main`, and
  that the certificate's run id and attempt equal the run the artifact came from
  and the record's own `run`/`attempt`, and `main == M`. An unattested, mismatched
  or PR-event record is rejected. Offline `verifyHistory` takes the record plus its
  saved attestation bundle and verifies the bundle the same way.
- `Main staging` is display only: no reader trusts it.
- Residual: a job with `id-token: write` in that workflow could attest anything;
  only `record` has it, and it never checks out candidate code.

## §3 Identity job (B-2)

`admission.verifyMerge` and `verifyOwnerMerge` stay throwing for every existing
caller (`staging-policy.authenticate`, `content-baseline.authenticateHistory`). A new
`admission.identityReport(...)` returns `{tree: equal|different, ownerMerge:
ok|violation}` without throwing, and only `site-staging-merge.yml` uses it. Tests:
existing callers still reject a non-owner and an auto-merged PR.

## §1 Trust (M-1)

- For **carried and staged-head**: `trust` is `violation` if the source record has
  it, or any first-parent commit in (L, M] (staged-head: M itself and any commit
  between H's staging base and M on main) is a merge with an owner-merge violation
  that has no restaged owner-trust record of its own.
- A first-parent commit in that range with no associated merged PR (direct push or
  unresolvable) → fail closed: restage.
- A **restaged** record has `trust: owner-merge` exactly when M is an owner merge;
  it clears earlier taint because it stages M's own output.
- Tests for each, including staged-head over a range with a superseded violation.

## §6 Production readers (M-2)

- `staging-policy.validate` and `bind` accept a second derivation,
  `production-edition-from-eligible-main-record`: the production source commit is M,
  the staged package is the one named by the record chain (restaged: this run's
  package; staged-head: H's accepted staging package; carried: the package of the
  first restaged/staged-head record of the chain), and the record's output digest
  equals the output digest of the production build of M. The existing
  identical-tree derivation stays for the manual path.
- Restage run contract for production: artifacts `site-review-package-<run>-<attempt>`,
  `site-staging-recovery-<run>-<attempt>` and the attested record, same retention
  as PR staging. Expired → not publishable (reported), restage by D-7 dispatch.
- Tests: carried and staged-head production bind; mismatch of digest fails; expired
  package fails with a clear message.

## §4 Staged bytes (M-3)

`output-digest.cjs` gains a mode that computes the manifest from a built public
directory. The `record` job computes it from the promoted package and requires it to
equal the `output` job's manifest of M; mismatch → `failure`, no record.

## Minor (m-1 to m-7)

- m-1: `findRecovery` also considers in-progress runs whose `promote` job already
  succeeded (the lock is released before the run ends).
- m-2, m-3: after taking the alias lock, the restage re-checks that no attested
  record exists for M or a descendant; if one does, it releases the lock and ends
  `superseded`. No early exit relies on a check run.
- m-4: a PR staging waiting behind a main restage waits within the existing lock
  wait bound and then fails with "staging alias busy: post /stage to retry";
  documented in SITE-STAGING.
- m-5: DRIFT-RUN includes one PR staging after a main restage (cross-workflow
  recovery observed).
- m-6: the static permissions test covers the `site-release-checks.yml` call.
- m-7: `resolve` errors (API failure) fail the run with no check and a summary; the
  owner retries by dispatch. The RETIRE `automated_scope` text in `issue-221.json`
  is updated for the second writer, and `check_ri_ci.py verify` is run with the new
  files.
## Issue 221 AC04 plan, revision 3.3 (2026-12-01): PR B, merge drift

Delta on top of revisions 3, 3.1 and 3.2, answering the 3.2 re-check
(`requirements-rev3.2.md`: B-A, B-B, M-A, M-B, m-a to m-g). Sections not named here
stand as before.

## §4 Byte binding (B-A)

- The restage `build` job records the **plain** `output-digest.cjs` manifest of M,
  taken from the `artifact.cjs build` output **before** rendition, staging edition
  and packaging (the same computation the secretless `output` job does). It uploads
  it as a job artifact and passes its sha256 as a job output.
- The `record` job requires: build-job manifest == `output` job manifest (both of
  M); the promoted package's `artifact.json` `sourceCommit == M` and
  `sourceTree == tree(M)`; the recovery state of the promote names that package.
  Any mismatch → `failure`, no record.
- The record stores the plain manifest sha256 with `algorithm`/`version`. Carried
  and staged-head comparisons use the same plain manifest.

## §6 Production (B-B, M-B)

The manual production path (`site-release-candidate.yml`, owner dispatch, owner
Approve later in AC05) gains one alternative to "identical staged source tree":

1. **Controller step** (main code, before any candidate build):
   `staging-policy.authenticate(github, context, release_pr, M)` first tries the
   existing identical-tree path. If `verifyMerge`'s tree check fails, it calls
   `authenticateEligibility(github, M)` (Sigstore-verified, §5) and requires
   `productionEligible(record)`. It then resolves the **staging run of the chain**:
   restaged → the restage run; staged-head → H's accepted PR staging run; carried →
   the staging run of the nearest restaged/staged-head record in the chain. That run
   must satisfy the existing `names()` artifact set (11 artifacts) and
   `item()` checks. It writes `staging-authentication.json` with
   `derivation: "production-edition-from-eligible-main-record"`, the record, the
   chain and the staging run.
2. **Restage run artifact contract:** `site-main-restage.yml` produces the same
   `names()` set as PR staging (`site-public-review-*`, `site-gate-full-staging-*`,
   prepublication, host/static/staging reports, `site-staging-promotion-*`), by
   calling `site-release-checks.yml` with `profile: staging` and the same build
   steps. A static test compares the produced names with `names()`.
3. **Actor rule:** for a restage run the staging actor check is replaced by the
   resolved PR's `merged_by == owner` and no auto-merge (owner trust); violation
   records are never production-eligible, so their actor does not matter.
   `release_pr` must equal `record.pr.number` (the merged PR of M); for carried
   records it is the PR of M itself, while the staging evidence comes from the
   chain.
4. **Build:** `artifact.cjs build --accepted-generation <staged public>
   --accepted-record staging-authentication.json`: `stagedGeneration` accepts a
   staged `sourceTree` different from HEAD's only when the authentication file's
   derivation is the record path, its record names M == HEAD, and the plain
   manifest of HEAD (computed in this step) equals the record's manifest. Otherwise
   the existing identical-tree rule applies unchanged.
5. **Bind:** `staging-policy.validate`/`bind` accept the record derivation with the
   same conditions; `actions.cjs publicInputs` passes the chain's staging run ids.
6. **Content baseline (M-B):** `selectAccepted` and `authenticateHistory` use the
   same order: identical tree, else authenticated eligible record (trust not
   required for reuse). When neither holds, the step writes a visible summary line
   "no accepted record for <M>: platform build" instead of a silent fallback.
7. Tests: carried and staged-head production authenticate, build and bind;
   manifest mismatch fails; violation record refused; expired chain artifacts fail
   with a message; release_pr mismatch fails; content-baseline reuse after a
   carried merge and the visible fallback.

## §5 Attestation corrections (M-A, m-a to m-d)

- Readers verify with `gh attestation verify --cert-identity
  https://github.com/<repo>/.github/workflows/site-main-restage.yml@refs/heads/main
  --deny-self-hosted-runners --format json`, then parse the certificate's
  `runInvocationURI` (run id and attempt) and event, and require them to equal the
  artifact's run, the record's run/attempt, and `workflow_run`/`workflow_dispatch`.
  Steps that call `gh` set `GH_TOKEN`.
- Static tests: `site-main-restage.yml` has no `workflow_call` trigger; no
  workflow-level `id-token`/`attestations` permission; only `record` has them;
  `record` uses no cache.
- Artifact name `main-eligibility-<M>-<run>-<attempt>`.
- The reader requires the `record` job to have succeeded and the run to be
  completed (a later failed cleanup job does not void a written record).
- **Offline readers** (`verifyHistory` via `artifact.cjs`, `validate` via
  `archive.cjs`) run checked-out code, so they do not verify Sigstore; they check the
  embedded record and chain against git (commits, trees, first-parent order) and the
  controller-written authentication file. Sigstore verification happens only in the
  controller steps.

## §1 Trust (m-e)

The staged-head range condition "between H's staging base and M" is replaced by:
M itself and every first-parent commit in (L', M], where L' is the last main commit
with an attested record or the merge-base used by H's accepted staging, whichever is
nearer M.

## Note for the owner (m-g), no decision needed

AC03 forbids automatic production after an owner-merge violation. Under this plan a
violation merge whose output differs also has no manual production path until a
later owner merge is restaged. This is stricter than AC03 requires and is recorded
as an accepted consequence in the D-2 residual gate.
## Issue 221 AC04 plan, revision 3.4 (2026-12-01): PR B, merge drift

Delta on top of revisions 3 to 3.3, adopting the 3.3 re-check fixes as written
(`requirements-rev3.3.md`, M-1 to M-5, m-1 to m-8; option (a) for M-2). The
re-check states that with these adopted no further plan re-check is needed.

## Byte binding (M-1, m-1)

- Restages build **plain** (no content baseline): selection base L is used only for
  the AC01 comparison and status, not for content-mode composition.
- The `record` job downloads the promoted `site-public-review-<run>-<attempt>`
  artifact and hashes its `generation/public` with the plain-manifest algorithm; it
  must equal the build job's and the `output` job's manifest of M. Package source
  fields are read from `staging-package.json` `.source` (commit M, tree of M).
- Production on the record path requires three equal manifests: the staged
  generation's `generation/public`, the record's, and HEAD's plain build.
- Update the header comment in `output-digest.cjs`; restage-side tests for each
  mismatch.

## Production build (M-2, option a; m-6)

On the record path, production builds M **plain** in the candidate workflow and
checks the three manifests; `stagedGeneration` and its fingerprint guard stay
unchanged for the identical-tree path. The extra plain build is measured in the
first restage observation against the 10-minute job limit; if it does not fit, the
limit is raised for that step only, recorded in the PR.

## Production authentication fields (M-3)

`staging-policy` record derivation, field by field:

- `mergedSource` = M (and its tree); `testedSource` and the staging tree come from
  the chain's staging run; the identical-tree assertion (line 145) is replaced by
  "plain manifests equal" on this path only.
- Restage-run job table for `authenticate`: `resolve`, `output`, `build`, `full`
  (reusable), `deploy-lock`, `promote`, `record` must have succeeded in the attempt;
  the restage's `record` attestation stands in for `checkpointCheck`.
- Fallback to the record path only when `verifyMerge` fails for the
  tree-differs reason (a typed error); any other error still fails.
- `release_pr` input descriptions in `site-release-candidate.yml` and
  `actions.cjs` say "the PR whose merge commit is the release SHA".

## Content baseline (M-4)

A separate controller function `acceptedFromRecord(github, M, {requireTrust})`
returns the chain's staging run and a proof object `{record, chain, staging}`.
Content-baseline reuse calls it with `requireTrust: false`; production
(`authenticate`, `publicInputs`) with `true`. `inspect` and `verifyHistory` accept
that proof shape (commit/tree of the staging artifact equal to the proof's chain
entry, not to M), checked against git. The visible "platform build" summary stays.

## Trust range (M-5)

The staged-head range is every first-parent commit in (`merge-base(H, M^1)`, M].
Any owner-merge violation in that range without its own restaged owner-trust
record taints M. Test: violation merge X after the merge-base, then staged-head M →
`trust: violation`.

## Minor (m-2 to m-5, m-7)

- m-2: readers also check the certificate's Build Config URI equals the signer
  identity; the `record` job runs no candidate-produced executable (static test).
- m-3: the `record` job must have succeeded in the same attempt as the artifact.
- m-4: reader steps get `attestations: read` and `GH_TOKEN`.
- m-5: if M has several records, the reader takes the one with the highest run id,
  then attempt; `publicInputs` re-authentication uses the same rule.
- m-7: the three open 3.2 items (R3 residues) are listed in the PR body with their
  dispositions.

## Owner residual (m-8)

Recorded as **open**, not accepted: after a drifted owner-merge violation there is
no manual production path until a later owner merge is restaged. The owner is asked
to accept or reject it at AC04 closure, together with the D-2 residual gate.

## Implementation deviations (recorded in review round 3)

The implementation in PR #241 differs from this plan in these places. Each is
named in the round record and, where it affects the owner, in the RESIDUAL gate.

- **Inherited violation (round 2 E2-2):** an owner merge whose range or carried
  source holds an owner-merge violation restages even when its output is equal, and
  its restaged owner record clears the taint. This goes beyond the literal D-2 ("if
  equal, nothing runs") and D-7 ("an output-equal drift does not restage"). The
  owner accepted it on 2026-12-01 (project thread decision card, option 1).
- **Other equal-output restages (round 4 R4-M1):** an equal-output merge also
  restages at bootstrap (no record yet), when the staging evidence it would reuse
  has seven days or less left (this replaces "expired: restage by D-7 dispatch"),
  when the record chain would pass its 50-link bound, and when its range holds a
  direct push. These go beyond the literal D-7 and are
  listed for the owner in the RESIDUAL gate.
- **Color rendition inputs (Codex review of PR 241, review rounds 10, 10b and
  11):** the plain manifest of §4 is taken before the Color rendition, so
  staged-head and carried reuse (§1) also require identical rendition inputs: the
  effect inputs, the retained manifest, `tools/staging/review-flow.cjs`, and the
  modules the rendition runs with their load-time dependencies (21 files at this
  head). review-flow's own load-time modules (serve, package, hosted, the content
  catalog) are left out: following them would double the extra restages below
  for code that serves staging, not the rendition. A test traces a real rendition
  and fails when it reads an unlisted file or runs a named function in one; it
  cannot see a value read from an already loaded module without a function call.
  Otherwise, or when the list or git fails, M restages. The list comes from the
  controller checkout, not from each compared commit. This adds equal-output
  restages beyond the literal D-7, listed in the RESIDUAL gate. On main's first
  parents since 2026-09-01 (up to 26afbf03), about 32 of 132 commits touch the
  list, and 8 of those touch no `site/` file, mostly through
  `tools/staging/review-flow.cjs`.
- **Content-baseline reuse of a violation record (Codex review of PR 241):** a
  trust-free reader (`requireTrust: false`) reads the restaged record of an
  owner-merge violation, as §6 and M-4 intended; production still requires owner
  trust.
- **Refused identical-tree staging (round 4 E4-3, round 5 E5-2):** production reads
  a record only for a drifted or waived-head merge; an identical-tree merge whose PR
  staging production refuses (expired evidence, or not triggered by the owner) is
  not released from its record (open limitation, RESIDUAL).
- **Content-baseline history (§6, M-4):** `authenticateHistory` and `verifyHistory`
  are not adapted to records. A repository-only merge whose merged tree differs from
  its tested head is not reused; the content PR takes the ordinary platform build
  (fails closed, tested in `tests/content-baseline.test.cjs`). `selectAccepted`
  and `inspect` do read records.
- **Terminal status (§7; rounds 2 to 6):** a run overtaken by a newer main ends
  neutral (superseded) unless its decide, candidate, shard, build, full or record
  job failed; a cancelled job is not a failure (a timeout may also end as cancelled; observed at DRIFT-RUN);
  a supersession is quiet, except a cancelled decision while its commit is still
  main, which comments so the owner can dispatch.
- **Restage ordering (round 1 R-M2):** the early exit on an existing record, the
  re-check under the lock and the per-M concurrency group are implemented as in
  the workflow rather than exactly as §5 words them; the readers still verify every
  record, so these only change how often a restage runs.
