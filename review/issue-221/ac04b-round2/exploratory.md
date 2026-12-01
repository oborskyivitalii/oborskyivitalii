# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 2

Role: Exploratory / Interaction QA. This is an independent first judgment, written before any peer reconciliation. I read no round 2 peer outputs. For round 1 I read only my own role's report (pinned at 88dd33ce) and the dispositions file, to verify the claims in them.

## Identities and environment

- Candidate: PR 241, branch work/issue-221-drift, head `e65623f02eeb63e7184c65733aa30d910f9fc6cd`. Base and merge-base `6dbe29db084d729a61a049a8d5bd0e65e0514383`.
- Live PR state: draft, `mergeable_state: blocked`, base sha 6dbe29db. Main is still 6dbe29db, so the PR is up to date.
- Contract: agents/reviewers/README.md (blob 68796daa) and exploratory-interaction-qa.md (blob 8b07e0a4), both at the head.
- Packet: /tmp/iter3/prB-packet-r2.md (sha256 02184da1…).
- Environment: container. GitHub access was read-only `gh api` REST.
- Scratch locations:
  - Clone: /tmp/expB-r2/wt (shared clone, checked out at the head).
  - Scripts: /tmp/expB-r2/scripts/chain.cjs and taint.cjs. They run the real modules with GitHub stubs.
  - Git sandbox: /tmp/expB-r2/gitlab.
- Nothing was written to the repository or to GitHub.
- Limits:
  - Every Actions journey below is a tabletop trace of the YAML and code at the head, plus scratch runs of the pure modules. A trace is not runner proof.
  - Not exercised: Sigstore/`gh attestation verify`, Cloudflare, environment protection, concurrency-group scheduling, artifact expiry and real build determinism.

## Charter

I walked the owner-visible sequences that the caller named. For each one I checked:
- what runs;
- what the owner sees (the `Main staging` check, comments, run colour);
- whether anything fails open, deadlocks or blocks merges.

I re-walked the round 1 findings (B1, B2, B3, M1, m1 to m3) against the corrections. Bound: 17 journeys plus live CI, in one session.

## Executed checks

| Check | Result |
|---|---|
| `node --test tests/main-restage.test.cjs` (scratch, toolchain linked) | 25/25 pass |
| chain.cjs: carried chains of 49, 50 and 51 links, expired root, and dispatch, through `acceptedFromRecord` and `evaluate` | N=49: prod OK, next merge carried. N=50: prod OK (chain 50), next merge **restage**. N=51: prod fails "exceeds its bound", next merge **restage**. Expired root: prod fails, next merge **restage**. Dispatch (`force`): **restage** "owner dispatch retry". |
| taint.cjs: `decide` and `outcome` | Range [M, R (restaged owner, cleared), V (violation)] gives staged-head **owner-merge** (round 1 B2 fixed). A clean owner merge carried from a violation record gives `carried`, **violation**. `outcome` with mainMoved maps both a guard rejection and a genuine failure to neutral superseded. |
| Basic checks merge-base step (verbatim bash, git sandbox) | Behind main: SITE_BASE_SHA is the fork point. Criss-cross: error "several or no merge-bases". Unrelated history: `git merge-base` exits 1, so under `bash -e` the step fails before it prints its message (still fails closed). |
| `python3 tools/check_ri_ci.py verify` with a simulated `pull_request` event (base 6dbe29db, head e65623f0) | pass. `workflow_guide_review.decision: reviewed-updated`, `base_sha` 6dbe29db (the merge-base), scope_sha256 293acc48…. |

## Live CI on head e65623f0 (read-only `gh api`)

- **Site preview PR #241**, run 46646479906, `pull_request` event:
  - `target`: success. Its log shows the YAML-local `singleMergeBase` with plain `git merge-base --all` and "Set output 'base'".
  - `candidate`, `build`, `publish`, `smoke`, `published-comment`, `status-comment`: success.
  - Staging-only jobs: skipped.
  - So the round 1 B3 bootstrap failure (run 46635216866, `mergeBase is not a function`) is gone live.
- Second preview run 46646519295: skipped.
- **Site basic checks** (46646480026), **Local navigation checks** (46646479792) and **Issue acceptance evidence**: every job skipped (draft deferral). None of the required contexts `checks`, `Local navigation and RI freshness` or `Owning issue deterministic acceptance mapping` has run on this head.
  - Basic checks no longer depends on a base helper: the merge-base step is plain git in the PR's YAML, before any tool runs.
  - Navigation checks out the head, so it runs the head's tools. My local run of its RI step passed (above).
- **Development environment**, **Delivery routing observation**: success.
- No Change admission check exists on this head yet. It runs on `workflow_run` from main's definition, so the bootstrap concern does not apply to it.

## Journeys (expected and observed)

| # | Journey | Observed (trace) | Owner sees | Fail-open / deadlock / blocks merges |
|---|---|---|---|---|
| J1 | Equal-output merge, identical tree, staged PR | The `resolve` job runs. `output` builds M, and compare(H, M) is equal. `decide`: two parents, range = [M], staged-head with owner-merge trust. `record` writes the attested record. | `Main staging` success "eligible (staged-head)". No comment (D-2). | None. Production uses the unchanged identical-tree path. |
| J2 | Equal-output merge, staging waived | No PR staging evidence, so it carries from the nearest recorded ancestor if `chainFollows` holds and the digest is equal. Quiet. With no usable ancestor it restages (loud but safe). | Green, quiet. Or a "restaged" comment. | None. See E2-5 for production. |
| J3 | Drifted merge, output differs | `decide` restage: candidate, 8 shards, build, publish (main current), full, `deploy-lock`, `promote` (re-checks main), then `record`. The record job requires promoted generation = candidate plain = secretless build. | Green "restaged and is eligible". Comment on the PR and its owning issue. | None. Build determinism across jobs is not exercised (DRIFT-RUN). |
| J4 | Two merges in quick succession (M1, then M2) | M2's run carries from M0 (M1 has no record yet) and restages if M1 changed output, or takes staged-head. M1's run either becomes `superseded` at `decide` (M2 already recorded), or its publish / lock (`head moved`) / promote re-check throws. `status-close` computes `mainMoved` and ends neutral. | M1: neutral "main moved past this commit…", no retry hint. M2: its own result. | Round 1 M1 is fixed. Two residual issues: E2-3 (real failures are also masked) and E2-4 (comment noise). |
| J5 | Merge while a PR staging holds the lock | The restage waits in `deploy-lock` up to 60 min (`stillWanted` = main still M; stale = holder run completed). `lock.identity` reads both holder kinds. PR staging later phases use `controllerInHistory`, so main moving no longer kills them. `findRecovery` takes the latest successful promote of either workflow, so whichever promotes second passes `prior`. | Normal result. After a lock timeout: red "did not reach promotion (failure)" with a retry hint. The dispatch works if M is still main. | No deadlock: a lock timeout is recoverable by D-7. In-flight runs started on the old controller fail once (transitional). |
| J6 | Owner-merge violation (merged by another user, or auto-merge enabled then disabled, then owner merges) | `verifyOwnerMerge` refuses any `auto_*_enabled` timeline event, so `ownerMerge` is false. The identity job records it as advisory and does not fail. `decide` restages with violation trust, and the record has trust violation. Production: `verifyMerge` throws an untyped owner error, so there is no record fallback, so it is refused. Timeline outage: thrown, `decide` fails, red, retry. | Green "restaged and is eligible (owner-merge violation: no automatic production)" plus a comment. | Closed. The taint now clears at a newer restaged owner record (round 1 B2 fixed). Its spread through later clean merges: E2-2. |
| J7 | Direct push to main | No PR close, so no identity run, no restage run and no `Main staging` check. A dispatch for that SHA fails in `resolve` ("No single merged PR has merge commit"). The next merge's range has `trust: null`, so it restages unless a newer cleared restage sits between them. | Nothing on the pushed commit. A red dispatch run if tried. | Closed. Recovery comes from the next merge. Not reported to the owner (observation). |
| J8 | Dispatch retry, main current | `mainController` checks: owner actor (and `GITHUB_TRIGGERING_ACTOR`), ref main, protected, main == target. `resolveMerge` runs, the superseded check is skipped (tip == M), and `force` restages. | As in J3. | None. Verified in the scratch run (restage "owner dispatch retry"). |
| J9 | Dispatch retry, main moved | `mainController` throws "retry only while main is still this commit" in `resolve`. `status-open` is skipped, so there is no check and no comment. | A red dispatch run with that message. | Closed. The newer main has its own run. |
| J10 | Staging disabled | `resolve` sets `disabled`, so `output`, `decide` and the restage chain are skipped. `status-close` ends neutral "staging is disabled; no record". No comment. | Neutral. | Closed: a drifted merge has no record, so there is no production path. |
| J11 | Long carried chain | Verified: `chainFollows` stops carrying when the chain would exceed 50 links, so the next merge restages. | Green, with a restage comment on that merge. | Round 1 B1 is fixed for the record chain itself. |
| J12 | Expired carried chain | Expired record root: the next merge restages, and a dispatch restages. **But** a chain root's staging evidence (reports, gate, promotion) lives 30 days while records live 90 days. `chainFollows` checks only records. See E2-1. | Green "eligible (carried)", while the production candidate fails with "staging evidence expired". | No deadlock (D-7 dispatch on current main recovers). The green signal is misleading (E2-1). |
| J13 | Production candidate, drifted merge | `verifyMerge` throws `MERGED_TREE_DIFFERS`, then `authenticateRecord`: `acceptedFromRecord` (requireTrust), record PR = release PR, `requireJobs` (PR table or restage table), artifacts. The candidate runs the plain build of M (8 min step), `--accepted-record`, then `bind` / `validateRecordPath`: production = record = staged generation. | Success, or a precise error. | Closed. Composed (content-mode) staged-head roots are not checked for generation equality (round 1 observation, still not executed). |
| J14 | Production candidate, identical-tree merge | Unchanged legacy path. A waived PR has no staging evidence, so it fails untyped, even after a dispatch restage (E2-5). | Failure. | Closed. |
| J15 | PR behind main: Basic checks / Navigation / Preview / Change admission | Basic checks: plain git merge-base gives the fork point, and base tools get that SITE_BASE_SHA. Navigation: head tools, `single_merge_base`. Preview target: YAML-local `singleMergeBase(pr.base.sha, head)`. Change admission (main tools): `delivery-git.mergeBase`. | Checks measure only the PR's own changes. | No bootstrap hazard: verified live for the preview, by trace for Basic checks. |
| J16 | Criss-cross PR, same four routes | Basic checks: red "several or no merge-bases; merge main into the PR". Navigation: ValueError. Preview: `target` throws. Change admission: `collectRoute` throws (its output-comparison step uses a plain merge-base, but admission still fails closed). | Red required checks with a clear remedy. | Fails closed. It blocks the merge until main is merged in, which is intended. |
| J17 | Restage record job fails after promotion | `outcome` gives "the record job failed after promotion" plus a retry hint (round 1 m1 fixed). | Red, with a retry hint. | Closed. A dispatch redoes the work. |

## Round 1 findings: re-walk

| R1 | Claimed fix | Verified |
|---|---|---|
| B1: carried-chain deadlock | `chainFollows` in `evaluate`; dispatch always restages | Yes for the record chain (scratch at N=50 and 51, expired root, dispatch). Residual from a different retention: E2-1. |
| B2: taint never clears | `rangeTrust` stops at a cleared commit | Yes (taint.cjs, and the record shapes production writes). |
| B3: bootstrap | Plain git in YAML for Basic checks and preview | Yes. Live preview `target` success. Basic checks not run yet (draft); the trace shows no base-helper dependency. |
| M1: overtaken restage red with an impossible retry | `outcome(mainMoved)` gives neutral | Yes, but too broad: E2-3. |
| m1: record-job wording | New reason texts | Yes. |
| m2: waived identical-tree merge | Accepted (plan rule) | Unchanged. E2-5 adds that a dispatch does not help. |
| m3: index growth | `created >= now - 90d` | Yes (main-restage.cjs:253-263). |

## Findings

### E2-1. Medium (non-blocking): records stay "eligible" and carryable for 90 days, but their staging evidence expires after 30, so production refuses green records

**Source**
- Record retention: tools/staging/main-restage.cjs:20 (`retentionDays = 90`) and :253-263. `chainFollows` (:607-625) checks only that the record artifacts resolve.
- Staging evidence the production reader requires: tools/release/staging-policy.cjs:14-41 (`names()` and `item()`, which asserts `expired === false`) and `stagingArtifacts`, called for the chain's root run in `authenticateRecord`.
- Those artifacts are retained 30 days:
  - site-release-checks.yml `site-prepublication-verified-*`, `site-reports-*-staging-*`, `site-gate-full-*` (retention-days 30);
  - site-main-restage.yml:694-699 `site-staging-promotion-*` (30);
  - the same names in site-color-review.yml (30).

**Mechanism**
1. A root record (restaged, or staged-head from a PR staging) is followable for 90 days. Every equal-output merge in that window carries from it. In this repository that includes every repository-only merge.
2. After about 30 days from the root's staging run, `authenticateRecord` fails in `item()` with "staging evidence expired". `chainFollows` still returns true, so later merges keep carrying from a chain whose bytes production can no longer use.
3. The `Main staging` check stays green "eligible (carried)".
4. Recovery exists: an owner dispatch for current main forces a restage. But neither the production error nor the guide (SITE-STAGING "Main restage after merge") tells the owner that this is the remedy. A non-tip main commit cannot be recovered at all.
5. The plan (§ "Restage run contract", "Expired → not publishable (reported), restage by D-7 dispatch") accepts expiry. It does not account for `chainFollows` continuing to build new green records on an already-expired root.

**AC impact:** D-4 (eligibility carried through an attested record is green but unusable) and D-7 (the remedy is not discoverable). Not fail-open, and not a deadlock now that D-7 dispatch restages.

**Treatment**
- In `evaluate`/`chainFollows`, also require the chain root's staging run evidence to be unexpired, with a margin. One way: list the root run's artifacts against `staging-policy.names()` and refuse when any is expired or older than 30 days minus a margin. Otherwise restage.
- Make the production failure name the dispatch remedy.
- Regression (tests/main-restage.test.cjs): a root whose evidence is expired but whose record is not makes the next decision restage.

### E2-2. Medium (non-blocking): after a violation, later clean owner merges with equal output inherit "violation" and are told so on their own PRs. The documented "until a later owner merge is restaged" never happens automatically for them

**Source**
- tools/staging/main-restage.cjs:139 and :171-185. `rangeTrust` returns the source's violation, and `decide` still returns `carried`; restage happens only when `trust` is null.
- status-close `loud` includes `decision.trust==='violation'` (site-main-restage.yml:833).
- Guide (SITE-STAGING, "Main restage after merge") and the PR body residual m-8: "no production path until a later owner merge is restaged".

**Mechanism**
- V is a violation, restaged with trust violation. M3 is a clean owner merge with equal output. `decide` returns `{"action":"record","basis":"carried","trust":"violation"}` (taint.cjs).
- Every following equal-output owner merge does the same, and each one posts "Main `…` is eligible (carried, owner-merge violation: no automatic production)." on its own clean PR and owning issue. The text does not say where the taint came from.
- A "later owner merge is restaged" only when output changes or the owner dispatches. The owner, reading m-8 and the guide, would expect the next owner merge to clear it.

**AC impact:** AC03/D-4 interaction and owner signal. Fails closed: production is refused.

**Treatment:** choose one.
- In `decide`, when `ownerTrust === 'owner-merge'` and the staged-head or carried trust resolves to violation, restage. That is exactly "a later owner merge is restaged", and it costs one restage.
- Or keep the behaviour, and have the status/comment name the tainting commit and the dispatch remedy, with m-8 and the guide reworded to match.

Regression: a clean equal-output merge after a violation record gives restage (or the reworded text).

### E2-3. Minor: `outcome` turns any failure into neutral "superseded" if main moved by the time `status-close` runs

**Source:** tools/staging/main-restage.cjs:661-685 (the `mainMoved` branch comes before the failure mapping). site-main-restage.yml:828 computes `mainMoved` when status-close runs, not when the run failed.

**Mechanism**
- A genuine failure, for example a failing `full / gate` or a failing staging source shard on M's content, ends neutral with "main moved past this commit before the run finished; the newer main is decided by its own run" whenever any merge landed during the run. Restage runs take 30 to 70 minutes. With strict off, that is the normal case for busy periods.
- taint.cjs: `outcome({action:'restage',promote:'skipped',mainMoved:true})` gives neutral superseded.
- Mitigation: the newer main usually re-tests the same content. It carries from the last recorded ancestor and restages when output differs. Production for M has no record, so this is not fail-open.

**AC impact:** D-2/D-7 owner signal. A real staging failure is hidden as neutral.

**Treatment:** go neutral only when the failing step is one of the moved-main guards (publish "Reject a moved main", lock `head moved`, promote re-check), for example through a step output or by checking failed step names. Otherwise report the failure, without the retry hint when M is no longer main.

### E2-4. Minor: superseded is "loud". Every overtaken merge, including equal-output ones, comments on its PR and owning issue

**Source:** site-main-restage.yml:833 (`loud` includes `superseded`).

**Mechanism:** D-2 says equal output is quiet. An equal-output M1 that would have been `record` becomes `superseded` when M2's record lands first, and posts a comment. A restage overtaken by a newer merge also comments. With strict off and quick merges this is routine noise that needs no owner action.

**Treatment:** keep superseded in the check summary only, or comment only when M1's decision was restage.

### E2-5. Minor (round 1 m2, extended): an identical-tree merge of a waived PR cannot reach production even after a D-7 dispatch

**Source:** staging-policy.cjs `authenticate` falls back only on `MERGED_TREE_DIFFERS`. admission.cjs `verifyMerge` (tail) calls `stagingEvidence`, which throws untyped for a waived PR.

**Mechanism**
- `Main staging` says eligible (carried or restaged).
- The production candidate for that M fails, and a dispatch restage writes a record that production never reads.
- The plan accepts the original rule. The new point is that D-7 does not help, so the owner has no way to make that exact M production-eligible.

**Treatment:** an owner note in the guide, or extend the fallback to an authenticated owner-trust record of M whenever PR staging evidence is absent.

### Observations (not findings)

- **Direct push (J7):** no `Main staging` check, and a dispatch is refused ("No single merged PR"). Recovered by the next merge, but the owner is never told.
- **Basic checks merge-base step:** with no common ancestor, `git merge-base --all` exits 1 inside `$(…)` under `bash -e`, so the step fails without its explanatory `::error::`. It still fails closed.
- **Concurrency:** the `decide` job's group `site-main-restage-<M>` keeps one running and one pending job. A third run for the same M (for example two quick dispatches during a workflow_run run) cancels the pending `decide`. That run then ends red "the decision did not finish" with a retry hint. This is rare.
- **Composed generations (still designed, not executed):** a staged-head root from a content-mode PR staging has a composed generation. The production record path requires its manifest to equal the plain build of M. Neither `evaluate` nor `chainFollows` checks this, so a mismatch would give a green record that production refuses. Recovery is by dispatch.
- **Re-check step name:** the `deploy-lock` step "Re-check under the lock that no newer record exists" only warns about a record for the same M. Newer-main protection comes from `stillWanted` and the promote re-check, which is adequate.
- **Content baseline and trust:** content-baseline reuse with `requireTrust: false` is carried into `publicInputs` via `baseline.authentication.requireTrust ?? true`. That matches plan §M-3. I note it for the Requirements role as an AC03 question, not as an interaction defect.

## Proposed regressions (owner: tests/main-restage.test.cjs; its profile row is already registered)

1. Chain root with an expired staging-evidence artifact but a live record: `evaluate` restages (E2-1).
2. A clean equal-output merge carried from a violation record restages, or carries the source SHA in its text (E2-2).
3. `outcome`: a non-guard failure with `mainMoved` stays a failure, and guard failures are neutral (E2-3).
4. A static check that `status-close` stays quiet for superseded (E2-4).

These are proposals only. None was executed as a product test.

## Verdict

**No blocking findings. Changes recommended.**

- Round 1 B1, B2, B3, M1, m1 and m3 are verified fixed. B3 is also verified live (preview run 46646479906 green through smoke).
- The remaining issues fail closed and none deadlocks:
  - E2-1 (Medium): green records whose staging evidence has expired.
  - E2-2 (Medium): violation taint inherited by later clean owner merges, contrary to the m-8/guide wording.
  - E2-3, E2-4, E2-5 (Minor).
- Nothing blocks merges beyond the intended criss-cross fail-closed.
- Required checks (`checks`, Navigation, acceptance mapping) have not run on this head because the PR is a draft. My local Navigation RI run passed.

Journeys with no findings: J1, J3, J5, J8, J9, J10, J11, J13 (apart from the composed-generation observation), J15, J16, J17.
