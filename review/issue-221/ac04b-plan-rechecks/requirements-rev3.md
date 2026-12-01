# Issue 221 AC04 part 2: Requirements & Acceptance re-check of plan revision 3

## 1. Verdict, identities and limits

**Verdict: revise first.** This is a narrow revision, not a redesign.

Revision 3 resolves most of rev 2:

- Resolved: N-02, N-03, N-04, N-06, N-07, N-09, N-10, N-11, N-12 and N-13. Some
  have small residues.
- Partly resolved: N-01 and N-08.
- N-05 is now framed as an owner choice. The framing needs correction (R3-08).

The new-workflow shape is the right direction. It isolates the restage from Change
admission and auto-stage by name, and the plan is right about that. But it adds one
blocking problem: the Cloudflare staging recovery chain is keyed to
`site-color-review.yml`. Once the restage workflow promotes M to the staging alias,
the next PR staging promote fails (R3-01).

It also adds several medium problems:

- the refactor into shared actions is claimed to leave AC02 "unchanged";
- the per-merge group is keyed to H for one trigger and to M for the other;
- the idempotency rule turns a D-7 retry into a no-op;
- a superseded violation can be laundered by a later carry;
- records can be forged from inside the restage run;
- the controller's owner-trigger rule blocks the AC03 violation restage.

All fixes stay inside D-1 to D-7, merged AC01 to AC03, or documented platform
behaviour. The only owner decision is the one the plan already raises (§10). It
needs the reframing in R3-08 before it goes to the owner.

| Item | Identity |
| --- | --- |
| Plan rev 3 (reviewed) | `/tmp/iter3/plan-ac04-rev3.md`, sha256 `dcf5919f30b720da…`, 203 lines |
| Prior re-check | `/tmp/review-out/iter3/requirements-rev2.md`, sha256 `2fd7f1be815b2b2f…`. The delta review `requirements-delta.md` was read only for DL meanings |
| Issue 221 | REST `updated_at` 2026-12-01T09:04:23Z. Comment 7304245448 (D-1..D-7), `updated_at` 07:35:33Z, unchanged |
| Branch | `work/issue-221-iteration3` at `0bd90871`, clean. Blobs: `site-color-review.yml` d48c7646, `site-staging-merge.yml` 5d1e3fc3, `change-admission.yml` 508e2bfa, `site-release-checks.yml` 2a6dbef0, `lock.cjs` 5df27e92, `review-flow.cjs` 99797f23, `admission.cjs` 5167c4d4, `state.cjs` 7421b7d7, `staging-policy.cjs` ea234f61, `content-baseline.cjs` 25068b2d, `output-digest.cjs` bf2d162e, `tests/test_issue221_acceptance.py` a5fcfdda |
| Contract | CONTRIBUTING "Independent quality agents"; `agents/reviewers/requirements-acceptance.md` |

**Limits.**

- Read-only. I ran no tests or workflows, and no PR B implementation exists.
- The environments, secrets and variables APIs return 403 through this proxy. The
  `staging` environment's branch policy (main only, no reviewers) is taken from
  `guides/SITE-STAGING.md:527-531`, not observed.
- The GitHub platform statements below are documented behaviour, not observed in
  this pass:
  - pending-run replacement in a concurrency group;
  - job-level `concurrency` can use `needs`;
  - composite actions cannot read `secrets`;
  - the three-level `workflow_run` chain limit.
- R3-06 (credential reach from a job that runs candidate code) is a threat-model
  judgement. It is not a demonstrated exploit.
- I cannot verify launch isolation from inside this run.

## 2. N resolution table

| ID | Status | Evidence in rev 3 / residue |
| --- | --- | --- |
| N-01 group cancels pending decisions | **Partly** | Done: a group per merge (§0), deploys serialised only by the D-B lock, idempotent decisions, tests (§8). Open: (1) the key is `workflow_run.head_sha` (= H) for automatic runs but `inputs.main_sha` (= M) for dispatch, so one merge has two groups (R3-03); (2) the group is evaluated at queue time, before the §3.1 source filter, so any run named "Accepted staging merge identity" with head H, including a fork PR or a second PR at the same head, can still replace M's pending decision (R3-03); (3) "a finished `Main staging` check … ends without work" blocks the D-7 retry (R3-04). |
| N-02 forged advisory digest | **Resolved** | §3.2 resolves by API and takes nothing from the payload. §3.4 computes digests in this run's secretless job and never reads `site-staging-merge` artifacts. A test is in §8. New, related surface: R3-06. |
| N-03 no comparable digest | **Resolved** | §1 defines staged-head as an in-run `compare(H, M)` and carried as a manifest with the same algorithm and version. §5 has a `digest: {algorithm, version, manifestSha256}` schema. §3.5 maps a failed digest to a restage. `output-digest.cjs:15-16,269-279` has `algorithm`, `version` and `buildAt`, so a single-commit manifest is feasible (a CLI mode may be needed). Residue: a restaged record does not bind its manifest to the bytes actually staged (R3-10). |
| N-04 identity-error contradiction | **Resolved** | §3.3: the identity run's conclusion and report are ignored, and the owner merge is checked here. §3.5 has the mapping. Residue (minor): rev 2 asked what the identity job does on drift. Rev 3 leaves `verifyMerge` throwing (`admission.cjs:259-263`), so every behind-main merge after RULESET shows a red "Accepted staging merge identity" run that is expected. State this as accepted, or make the job non-throwing. |
| N-05 reader contracts | **Moved to owner choice** | §6 and §10 give options (a) and (b). The framing is incomplete and partly inaccurate (R3-08). |
| N-06 order, lookup and bound of L | **Resolved** | §1: nearest first-parent ancestor, 50 commits, the retention window, otherwise a restage; a descendant record means superseded. §5 authenticates by producing run. Residue (minor): finding descendant records needs a first-parent walk down from HEAD with an exact-name lookup per commit (`GET /actions/artifacts?name=` matches names exactly). Say so. |
| N-07 non-two-parent merges | **Resolved** | §1: such merges never take staged-head. §4: the restage base is L. Tests are in §8. Residue: with no L found (bootstrap, walk limit), the restage base is undefined. Use `M^1` or a full selection, and test it. |
| N-08 PR-keyed pieces | **Partly** | The new workflow removes the per-job PR-keyed table, and §4 defines the main holder, `stillWanted`, the promote recheck and the rollback check. §3.1 has the dispatch ref, owner and HEAD checks. Open: lock compatibility across holder kinds (R3-07); the controller's owner-trigger rule (R3-05); what replaces `requireAdmission(pr)` in the restage promote recheck (`site-color-review.yml:1006-1015`) is not stated (R3-05). |
| N-09 check lifecycle and comments | **Resolved** | §7: created `in_progress`, an `always()` finalizer, latest by `started_at`, and comments only for restaged, violation, failure and superseded. Residue: a check cannot be created when M does not resolve (R3-09). The authority of the check: R3-11. |
| N-10 schema and wording | **Resolved** | `reason` is dropped. §1: a violation always restages. §5 says how the taint clears. Residue: `from` has the shape `{main, run, attempt}`, which does not fit staged-head, whose source is a PR staging run. Taint can still be lost through a superseded violation (R3-02). |
| N-11 two single bases | **Resolved** | The §2 rule plus a fixture. |
| N-12 staging disabled | **Resolved** | §3.6 and the §8 test. |
| N-13 traceability and AC05 | **Resolved** | §8 names the `DRIFT` and `BASE` checks. §9 rewrites the intent, names the AC05 single trigger and records the chain limit. `site-production.yml` and `site-release-candidate.yml` are dispatch-only, so the depth limit does not bite inside AC05's existing path. Residue: the existing `RETIRE` check breaks under the new shape (R3-12). The AC05 trigger should be the record only (R3-11). |

## 3. New findings

### R3-01 (B): the staging recovery chain is keyed to `site-color-review.yml`, so a main restage breaks the next PR staging promote, and the reverse

- **Evidence.**
  - `review-flow.cjs`:
    - `:13`: `workflow = '.github/workflows/site-color-review.yml'`.
    - `findRecovery` (`:452-503`) lists runs of that workflow file only. It takes
      the first run with a successful `promote` job, by run `created_at`, and its
      `site-staging-recovery-<run>-<attempt>` artifact.
    - `recoveryState` (`:512-516`) asserts `state.workflow === workflow`.
    - `priorStable` (`:549-563`) asserts that the stable alias currently serves
      that recovery's `sourceCommit` and `publicDigest` ("stable differs from
      retained CI recovery").
  - `site-color-review.yml`:
    - `:967` locates the recovery.
    - `:1000-1004`, "Verify retained recovery and the currently served stable
      revision", runs that check before every promote.
- **Mechanism.**
  1. The restage of M promotes M to `--branch=staging` (§4).
  2. The next PR staging finds the last recovery from `site-color-review.yml`, for
     a PR head.
  3. The alias now serves M, so `priorStable` throws and the PR promote fails.
  4. The restage workflow fails the same way after any PR promote, if it reuses the
     shared step, or it has no recovery at all if it doesn't.
  5. Rollback targets are also wrong: a failed PR promote would roll back to the
     PR package from before the restage, not to M.
- **Effect.**
  - The AC02 automatic staging, a merged and accepted control (AUTO-RUN observed on
    PR #233), fails after the first main restage.
  - Rollback restores the wrong package.
  - Note: `tools/staging/state.cjs` is the legacy `site-checks.yml` path
    (`trust.cjs:7`, `previousVerified` in `state.cjs:160-215`), and no workflow
    calls it. The live shared state is `review-flow.cjs`, not `state.cjs`.
- **Fix.** Specify one recovery chain for the staging alias, shared by both
  workflows.
  - `findRecovery` lists successful promotes from both workflow paths.
  - Order them by the `promote` job's `completed_at`, not run `created_at`. The
    lock serialises promotes, but a restage created earlier can promote later.
  - `recoveryState` and `recoveryArtifact` accept both workflow paths and their
    artifact names.
  - The restage writes a `site-staging-recovery-<run>-<attempt>` record in the same
    schema.
  - Tests:
    - a PR promote after a restage;
    - a restage after a PR promote;
    - a rollback from either workflow to the other's package;
    - interleaved creation and promote order.
  - Say this in §4. The claim "`site-color-review.yml` behaviour is unchanged" (§0)
    has to go.

### R3-02 (M): a superseded violation is laundered by a later carry

- **Evidence.**
  - §1: L is the nearest first-parent ancestor *with a success record*.
  - §4: a restage whose `main HEAD != M` ends `superseded` with no record.
  - §5: the taint is inherited **by carries**, that is, from L's record only.
- **Mechanism.**
  1. Violation merge M1 (non-owner, or auto-merge) starts a restage.
  2. Owner merge M2 lands before M1's lock and promote. M1 ends superseded and
     writes no record.
  3. M2's decision finds L = M0, which has owner trust.
  4. If M1's change did not alter public output (for example a repository-route
     change), M2 is `carried` from M0 with `trust: owner-merge`.
  5. Staged-head has the same hole: it checks only M2's own merge.
- **Effect.** The AC03 rule "violation → no automatic production" (D-4) is lost for
  the content M1 brought in.
- **Fix.**
  - Trust of M is the minimum over every merge on the first-parent path (L, M], not
    over M alone. Each merge's PR is resolved by API, as in §3.2–3.3.
  - Any violation on the path forces a restage and `trust: violation`.
  - Tests: a violation superseded by an output-equal owner merge (carry), and one
    superseded by a staged-head merge.

### R3-03 (M): the per-merge group key differs between triggers and is evaluated before the source filter

- **Evidence.**
  - §0: `site-main-restage-${{ github.event.workflow_run.head_sha || inputs.main_sha }}`.
    For a `pull_request` run, `workflow_run.head_sha` is the PR head H. The
    dispatch key is M. So an automatic decision and a D-7 retry for the same merge
    land in different groups and can run at once. Idempotency is checked at the
    start, so it does not stop two concurrent writers.
  - A workflow-level group is evaluated when the run is queued.
    - `workflow_run` filters only on workflow **name**. Any run named "Accepted
      staging merge identity" triggers the workflow. That includes a fork PR's own
      workflow of that name (fork `pull_request` workflows run from the PR's merge
      ref), or a second PR whose head is H, from a fork or on another base.
    - The `head_repository` / `path` / `event` source check (§3.1) runs in a job,
      after the run has already joined group H.
    - A newly queued run replaces a pending run of the same group. So a decision
      for M that is waiting behind another run in group H can still be cancelled
      from outside. N-01's own test, "closing an unmerged PR cancels nothing", fails
      for a PR with the same head.
- **Fix.**
  - Use no shared workflow-level group (or `run_id`).
  - Add a cheap `resolve` job with no concurrency. It does the §3.1 source check
    and the §3.2 API resolution, and outputs M or "ignore".
  - Every later job uses job-level `concurrency: site-main-restage-${{ needs.resolve.outputs.main }}`,
    which is allowed because job-level concurrency may read `needs`. Dispatch
    resolves to the same M.
  - Tests:
    - a dispatch and an automatic run for the same M share one group;
    - a fork or same-head run never joins M's group before resolution.

### R3-04 (M): the idempotency rule makes the D-7 retry a no-op

- **Evidence.**
  - §0: "if an authenticated record **or a finished `Main staging` check** for M
    already exists, the run ends without work".
  - A failed restage leaves a finished `Main staging` = failure (§7). The owner's
    one dispatch retry (D-7, §3.1) then finds that finished check and stops.
- **Fix.**
  - End without work only when an authenticated **success record** for M exists, or
    a descendant record exists (superseded).
  - A finished failure or neutral check never blocks a dispatch.
  - Optionally, an automatic duplicate run ends when the latest check for M is
    terminal. A dispatch is always evaluated.
  - Test: restage failure, then a dispatch retry, which restages.

### R3-05 (M): reusing the PR controller checks blocks the violation restage, and the promote recheck has no restage contract

- **Evidence.**
  - `review-flow.cjs:65-79` `controller()`: for `workflow_run` it asserts
    `payload.workflow_run.triggering_actor.login === owner` ("automatic staging
    needs an owner-triggered source run").
  - In the restage workflow, the triggering run is the identity run of the
    `pull_request: closed` event. Its triggering actor is whoever merged.
  - For an AC03 violation (a non-owner merge), that is not the owner. So if the
    shared promote or publish steps keep calling `flow.controller(context, main)`,
    as `site-color-review.yml:686-694` and `:1006-1015` do, every violation restage
    fails. That breaks D-4 and the §1 rule "violation always restages".
  - The same promote step calls `flow.lease(pr, …)` and
    `admission.requireAdmission(github, context, pr)`. §4 says only "the promote
    recheck … use[s] the same main holder" and does not say what replaces the PR
    lease and admission for a restage.
- **Fix.**
  - Define `controllerMain(context, main, M)` for the restage:
    - `context.ref == refs/heads/main`;
    - `main.protected`;
    - the controller SHA is an ancestor of main;
    - `main HEAD == M` at the recheck;
    - no triggering-actor rule, because authority comes from the API-resolved merge
      and from `trust`.
  - It replaces `lease` and `requireAdmission` in the restage promote recheck.
  - Test: a violation merge by a non-owner reaches promote, gets a record with
    `trust: violation`, and `productionEligible` is false.

### R3-06 (M): records can be forged from inside the restage run, because authentication by producing run is not enough

- **Evidence.**
  - §5 authenticates a record only by run path, `head_branch`, event, run id and
    attempt. It does not require the run to have succeeded, and it does not bind
    the run to the M named in the artifact.
  - The same run executes merged code: the `output` job builds H and M (§3.4), and
    the restage `build` job builds M.
  - In the violation case, that code is by definition not owner-trusted (D-4).
  - Any step in the run can upload an artifact under any name, and hosted runners
    give that code sudo, so it can reach the run's credentials.
  - Two forgeries pass §5 as written:
    - (a) `main-eligibility-<M>` uploaded early with `trust: owner-merge`. The
      trusted upload then conflicts and the run fails, but the forged artifact
      authenticates.
    - (b) `main-eligibility-<X>` for another SHA X, which the trusted job never
      uploads, so nothing conflicts.
- **Fix.** Readers additionally require:
  - `run.conclusion == success` and a successful finalizer job for that attempt;
  - that the run decided this M. Bind that through a field candidate code cannot
    write: put H (`workflow_run.head_sha`) or `inputs.main_sha` in the run-name, so
    `display_title` names it, and resolve it to M again by API.
  - Also, the trusted writer fails if any `main-eligibility-` artifact already
    exists in the run before its own upload.
  - Tests: a forged same-SHA record in a failed run is rejected; a record whose M
    differs from the run's resolved merge is rejected.

### R3-07 (M): lock holder kinds must be compatible both ways, and the plan tests only the new kind

- **Evidence.**
  - `lock.cjs:22-28` `identity()` requires a positive `pr` and a 40-hex `source`.
  - `parseHolder` (`:33-40`) returns `null` for anything else.
  - A null holder is treated as stale only after `staleUnreadableMs` = 2 h
    (`:15`, `:130-133`), while waiters give up after 60 minutes
    (`site-color-review.yml:886-920`).
  - The §4 holder `{kind: main, run, attempt, main: M}` is therefore "unreadable" to
    the current parser. A PR run on old code during the rollout, or any code path
    that still uses `identity()`, waits it out and fails with the "owner may delete
    the tag" message.
  - §4 tests cover only "holder format, stale-holder takeover and superseded
    release" for the new kind.
- **Fix.**
  - `identity()` accepts a tagged union: `pr+source`, or `kind: main` + `main`. Keep
    the `v1` prefix, or bump it with dual parsing.
  - `same()` stays based on run and attempt.
  - `runCompleted` already works for any run id.
  - Tests:
    - a PR waiter behind a main holder, and the reverse;
    - stale takeover across kinds;
    - `assertHeld` for both kinds;
    - a PR `stillWanted` while a main holder holds the lock.
  - Note: the promote job also keeps the job-level group
    `author-cloudflare-staging-alias` (`site-color-review.yml:932-934`). If the
    restage promote joins it, pending replacement across the two workflows is
    possible only if two runs reach promote without the lock. State that the lock
    is the only serialiser and that the group is kept as a backstop.

### R3-08 (M): the §10 owner choice is framed incompletely

- **(1) AC04 completion depends on AC05.**
  - AC04's pass condition is "`strict` is disabled, and the ruleset allows only
    merge commits" (issue body, AC04). DRIFT-RUN needs RULESET.
  - Under (a), RULESET waits for AC05, so AC04 cannot be accepted before AC05 lands.
    That reverses the issue's order ("AC02, AC04, then AC05").
  - AC05 is itself pending an owner decision whose option (c) is "AC05 is dropped".
    Under (a) plus AC05 (c), AC04 never closes. The owner must see this.
- **(2) Two parts of RULESET are lumped together.**
  - "Merge commits only" does not depend on the readers. Doing it right after PR B
    closes the N-07 squash/rebase window now, not after AC05.
  - Only "strict off" depends on the reader choice.
- **(3) The readers are not production-only.**
  - `staging-policy.authenticate` and `content-baseline.authenticateHistory` /
    `verifyHistory` are also called by content-baseline reuse in PR checks and
    staging: `content-baseline.cjs:541-553`, `site-color-review.yml:376`,
    `site-checks.yml:159`.
  - With strict off and strict readers, that reuse degrades quietly to "ordinary
    platform checks" for every candidate after a behind-main merge. Failures become
    observations (`content-baseline.cjs` catch at about `:606`). This costs
    efficiency, not safety, but it is not "AC05 rewrites production anyway".
- **(4) Option (a) moves accepted AC04 scope.**
  - The owner's D comment explicitly adds "`verifyMerge` tree equality, and
    `content-baseline.verifyHistory`" as **AC04** sites.
  - Option (a) moves them to AC05. That amends an accepted decision and should be
    worded that way.
- **(5) The consequence statement is slightly overstated.**
  - With strict off, the behind-main merge itself has no manual production path:
    `site-release-candidate.yml:52` → `authenticate(pr, context.sha)` requires tree
    equality.
  - Production returns at the next up-to-date owner merge. The record adds nothing
    until a reader consumes it.
- **Fix.** Reframe §10 as three options:
  - (a) Readers in AC05. RULESET split: merge commits only right after PR B; strict
    off after AC05. AC04 acceptance then waits for AC05 and DRIFT-RUN. If AC05 is
    dropped, the strict-off half needs its own follow-up.
  - (b-min) PR B also relaxes only `staging-policy.authenticate`, so the manual
    production path accepts an authenticated `restaged` or `carried` record for M
    whose trust is owner, with tests. `verifyHistory` stays strict, with the
    degradation documented. Both RULESET halves follow PR B, and AC04 closes
    independently of AC05.
  - (b) The full reader change in PR B, as now.
  - Recommendation for the owner card: (b-min). It is the only option that keeps
    the owner's accepted order (RULESET after PR B, AC04 before AC05) at bounded
    size. (a) is acceptable if the owner accepts the dependency inversion
    explicitly.

### R3-09 (m): closed unmerged and fork PRs produce `failure` runs and an undefined check target

- **Evidence.**
  - §3.5: "PR or M not resolvable → `failure`".
  - Every closed unmerged PR, and every fork PR closure, completes an identity run.
    Its jobs are skipped (`site-staging-merge.yml:15-18`, `:67-71`), but the
    completion still triggers this workflow.
  - `GET /commits/H/pulls` then returns no merged PR. Mapping that to `failure`
    gives red main-branch runs for normal events, and there is no M to attach
    `Main staging` to (§7 creates it "by the first trusted job").
- **Fix.**
  - Zero merged PRs into main at head H → `ignored`: success, no check, no record.
  - Failure only for API errors, more than one candidate PR, or an M that is not
    reachable from main.
  - Create the check only after resolution.

### R3-10 (m): a restaged record does not bind its digest to the bytes it staged

- **Evidence.** For `basis: restaged`, the record's manifest comes from the `output`
  job's build of M (§3.4). The staged bytes come from the separate `build` job
  package. Nothing asserts they are the same output. A later carry trusts the
  record's manifest as "what was staged".
- **Fix.**
  - The trusted finalizer computes `output-digest.manifest()` over the promoted
    `staging-package/public` with the same algorithm.
  - It requires equality with the `output` job's manifest of M.
  - A mismatch means `failure`, with no record.

### R3-11 (m): `Main staging` must not carry authority, so the AC05 trigger should be the record only

- **Evidence.**
  - §7: "latest by `started_at` is authoritative".
  - §9: the AC05 trigger is "an authenticated record / `Main staging` success".
  - Any same-repository workflow whose token has `checks: write` can create a check
    run with this name on M. That includes a PR workflow edited to request the
    permission. This is the check-name spoofing class from the earlier issue review
    (N2).
- **Fix.**
  - `Main staging` is display and status only. "Latest by `started_at`" governs
    display only.
  - AC05 and every reader trigger on, and verify, `authenticateEligibility(M)`.

### R3-12 (m): existing guards and the RI/CI map must change with the new shape

- **RETIRE guard.**
  - `tests/test_issue221_acceptance.py:125-133` (the merged AC04 part 1 `RETIRE`
    check) scans only `.github/workflows/*.yml` and asserts
    `writers == ["site-color-review.yml"]` for literal `--branch=staging`.
  - Moving promote and rollback into `.github/actions/*` makes it fail (no
    writers). Keeping a literal deploy in the new workflow makes it fail too (two
    writers).
  - Fix: amend RETIRE to scan workflows and local actions, and to require exactly
    the two named writers, both behind the lock. Update the RETIRE
    `automated_scope` text in `issue-221.json:31`.
- **Static tests that pin step text.** `tests/staging.test.cjs:957` and
  `tests/auto-stage.test.cjs:510` pin `site-color-review.yml` step text: the lock
  confirmation and `rollback-lock`. So "existing static tests keep passing" (§0) is
  false for a refactor into composite actions (R3-13).
- **RI and the RI/CI map.**
  - The new workflow and actions need entries in `.github/repository-paths.json`
    (cf. `:682-706`, `:862`) and `.github/ri-ci-map.json` (cf. `:342`, `:1112`).
  - They also need RI build and verify, and `check_ri_ci verify`.
  - AC04's selector list names these checks, but §8 does not.

### R3-13 (M): moving AC02's verified promote into composite actions is a material AC02 change, not "behaviour unchanged"

- **Evidence.**
  - The promote job (`site-color-review.yml:922-1100`) depends on job-level step
    ids and outcomes: job outputs `steps.verified.outputs.url`,
    `steps.rollback-check.outcome` and `toJSON(steps.previous.outputs)`, and
    conditions on `steps.deploy.outcome`.
  - It uses `continue-on-error` steps and the `secrets.CLOUDFLARE_API_TOKEN`
    context.
  - In a composite action:
    - secrets must be passed as inputs;
    - inner step outcomes are invisible unless re-exported as outputs;
    - the action must come from a controller checkout (`ref: github.sha`) in any job
      that has the environment secret.
  - AC02's AUTO-RUN evidence (run 46484457128, PR #233) was observed on the current
    YAML.
- **Fix.** Choose and state one of these:
  - (i) composite actions, with a re-observed AC02 staging run after PR B (a
    `DRIFT-RUN`-like gate, or fold it into DRIFT-RUN), plus a static test that every
    local `uses: ./.github/actions/*` in a job with `environment:` or secrets
    follows a checkout of `github.sha`;
  - (ii) a reusable `workflow_call` promote workflow with `environment: staging`,
    called by both. Nesting stays at depth 1, next to `site-release-checks.yml`;
  - (iii) leave `site-color-review.yml` untouched and keep the shared logic in
    `tools/staging/*.cjs`, with a static parity test between the two workflows'
    deploy steps.

  Option (iii) is the smallest change to AC02, apart from the R3-01 and R3-07
  library changes, which are unavoidable.

## 4. Other new-shape questions checked (no finding)

- **`staging` environment for a second workflow.**
  - Allowed by the documented policy (main branch only, no reviewers). For
    `workflow_run`, the ref is `refs/heads/main`. §3.1 requires that ref for
    dispatch.
  - Environment secrets apply per job, so no new secret is needed. This is
    unobserved (403), so the first restage run proves it.
- **Reusable workflow limits.** Calling `site-release-checks.yml` (`on:
  workflow_call`, `:1-60`) from the new workflow is depth 1, well within limits.
  Its candidate checkouts use `inputs.candidate_sha` (`:164` and others), so M
  works unchanged.
- **`workflow_run` depth.**
  - The identity run is triggered by `pull_request`, then the restage
    (`workflow_run`), then a possible AC05 `workflow_run` consumer at level 3.
  - `site-release-candidate.yml` and `site-production.yml` are dispatch-only, so the
    limit does not affect them.
  - Change admission does not list the new name (`change-admission.yml:5-13`), so
    no restage completion re-enters admission.
- **AC01.** `site-staging-merge.yml` keeps its comparison and identity. Their
  artifacts become advisory. The duplicate build of M is a cost, not a defect.
- **AC03.** A violation is detected again in the decision job (§3.3), but see R3-02
  and R3-05.

## 5. Intent → check → status (rev 3)

| Obligation | Check / gate | Status |
| --- | --- | --- |
| Carry only from L with a record, else restage (D-1, D-2) | §8 eligibility | planned; trust along the path missing (R3-02) |
| Comparable, algorithm-tagged digest bound to staged bytes | §8 plus R3-10 | mostly planned |
| Trusted trigger, no forged waiver or record | §8 trust plus R3-03 and R3-06 | partly |
| Each merge gets one terminal status, retry works | §8 concurrency plus R3-03, R3-04 and R3-09 | partly |
| AC02 staging still works after a restage (shared alias) | R3-01, R3-07 and R3-13 tests, plus a re-observed AC02 run | **missing** |
| Violation restage reaches promote (D-4) | R3-05 test | missing |
| Reader contracts / RULESET timing | owner choice §10, reframed (R3-08) | pending owner |
| Base binding (N-11) | `BASE` | planned |
| Guards, RI and policy text | RETIRE amendment, RI/CI map, `DRIFT`, intent rewrite (R3-12) | partly planned |
| RULESET, DRIFT-RUN, REVIEW | owner and role gates | pending |

## 6. Next gate

Revision 3.1 must:

- fix R3-01 (shared recovery chain);
- specify R3-02 to R3-07 and R3-13;
- reframe §10 as in R3-08 before the owner card is posted.

The minor findings R3-09 to R3-12 can be folded in. A focused delta re-check then
follows. Implementation should not start before it, apart from library work that
these findings do not touch. The only owner decision is the reframed §10 choice.
