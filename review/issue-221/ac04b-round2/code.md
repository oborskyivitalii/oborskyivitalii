# PR B (PR 241): Code Review, round 2 (independent)

- Role: Code Reviewer (agents/reviewers/code-review.md, README.md contract, guides/CODE-STYLE.md, all read at the candidate head)
- Packet: /tmp/iter3/prB-packet-r2.md
- Repository: oborskyivitalii/oborskyivitalii, branch work/issue-221-drift
- Candidate head: e65623f02eeb63e7184c65733aa30d910f9fc6cd. Base (merge-base): 6dbe29db084d729a61a049a8d5bd0e65e0514383
- Scope: the whole of `git diff 6dbe29db..e65623f0` (34 files, +4336/-195), not only the corrections. The focus areas are the ones the packet names.
- Owner sources read with REST GET only: the issue 221 body (AC03, AC04) and owner comment 7304245448 (D-1 to D-7). Also read: the plan (revisions 3 to 3.4), the round 1 dispositions (review/issue-221/2026-12-01-ac04b-review-rounds.md) and the round 1 code report (`git show 88dd33ce:review/issue-221/ac04b-round1/code.md`). I treated the dispositions as claims and checked them against the code.
- Isolation: I read no author conversation and no round 2 peer outputs. Nothing was written to GitHub or to /home/user/oborskyivitalii. Experiments ran in the scratch worktree /tmp/rv2c-head (toolchain node_modules symlinked in).

## Verdict

**Pass for the Code role: no blocking findings.** Seven non-blocking findings remain: one Medium (C2-1), five Minor and one Nit.

I found none of the following:
- an authority bypass,
- a way to launder an owner-merge violation through staged-head, carried or restage records,
- a forged-record path,
- a regression of the identical-tree path,
- a broken YAML or job-condition semantic.

Six of the seven round 1 code findings are fixed. m2 is partly fixed and m3 only partly fixed; details below.

## Checks run

| Command (in /tmp/rv2c-head, git env vars unset, Node v22.23.5 instead of the pinned 24) | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | 79 pass, 0 fail |
| `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` | 8 passed (the round 1 delivery-admission failure is gone after the guide record rebind) |
| `yaml.safe_load` of site-main-restage, site-checks, site-color-review, site-release-candidate, site-production, site-staging-merge | all parse; site-main-restage has 14 jobs |
| `gh api …/commits/e65623f0/check-runs` | The preview route ran green: candidate, build, publish, smoke and published-comment all succeeded. This was the round 1 B3 symptom. Change/Staging admission fail, as expected for a draft. |
| actionlint | not available in the container |

## Round 1 dispositions verified

| Round 1 | Claim | Verified at e65623f0 |
| --- | --- | --- |
| B1 owner trust | `ownerMerge` uses `admission.verifyOwnerMerge` (timeline) | Yes. main-restage.cjs:48-56 is used by `resolveMerge` (:79) and `mergeTrust` (:125). API errors are rethrown (the regex only matches the owner/auto-merge assertion texts). The resolve and decide jobs have `issues: read`. Covered by the test at tests/main-restage.test.cjs:645. |
| B2 superseded | `outcome()` gives neutral superseded when main moved | Yes, :661-685. status-close computes `mainMoved` itself. See C2-3 for a side effect. |
| B3 bootstrap | Basic checks and the preview use plain git | Yes. site-checks.yml (both jobs) and site-color-review.yml `singleMergeBase` fail closed on a count other than 1. The live preview is green. |
| M1 output budget/manifest | Job limit 26 min; record binds to the candidate plain manifest; the secretless manifest is checked only if present | Yes (site-main-restage.yml:110, :773-777). |
| M2 index growth | 90-day `created` filter | Yes (:253-263). |
| M3 baseline record path | `attestations: read` and `GH_TOKEN` on the content_baseline step | Yes (site-color-review.yml:322-323, :378). |
| m1 cleared | A later restaged owner-trust record clears older range commits | Yes, `rangeTrust` :133-140. The fixture at tests :671 is reachable. |
| m2 re-run | `GITHUB_TRIGGERING_ACTOR` checked | Actor: yes (review-flow.cjs `mainController`). The attempt binding after "re-run failed jobs" is unchanged; see C2-5. |
| m3 comments, `decision.base` | `decision.base` removed | Removed. The comments are still overstated; see C2-7. |

## Findings

### C2-1 (Medium, non-blocking): carried eligibility outlives the staging evidence production needs (30 days against 90), so "chainFollows" does not ensure production can follow

- **Evidence:**
  - Production reads the root staging run's artifacts through `stagingArtifacts` → `names(run, attempt)` (tools/release/staging-policy.cjs:14-26, :83-101). That covers the `gate` (`site-gate-full-staging-*`), the `site-reports-*-staging-*` reports and `site-staging-promotion-*`, and `item` asserts `expired === false`.
  - These artifacts have `retention-days: 30`: site-release-checks.yml:307/377/649/718, site-main-restage.yml:699 and site-color-review.yml:1107.
  - Eligibility records and `recordIndex` live 90 days (main-restage.cjs:20, :255; site-main-restage.yml:790).
  - `chainFollows` (main-restage.cjs:607-625) only checks that the record links resolve and authenticate. Its caller's comment says "Carry only from a record whose own chain production can still follow (bound and artifact retention)" (:585-586), and the round 1 disposition for Exploratory B1 says the same.
  - The test "An expired (missing) root restages too" (tests/main-restage.test.cjs:846-857) models a missing root *record*, not expired staging evidence.
- **Failure mechanism:** take a run of output-equal merges more than 30 days after the root restage or staged-head staging. Each merge carries again and gets an "eligible" record and a green `Main staging` check. Production of that main then fails in `authenticateRecord` with "staging evidence expired". Recovery needs an owner dispatch (D-7), but D-7 is framed as retrying a *failed* restage, and here nothing reported a failure.
- **Affected requirement:** AC04 D-1 (production may follow an eligible main) and the Exploratory B1 disposition.
- **Treatment:** pick one.
  - In `chainFollows` (or the carried branch of `evaluate`), also require the root staging run's `names()` artifacts to be unexpired, with some margin. For a `pr` root, also require the staging evidence to still be bound. Restage otherwise. Add a test with an expired root gate.
  - Or state the 30-day production window in the policy, guide and status text, and correct the comment and the disposition.

### C2-2 (Minor): owner-merge violation is not visible when the run is superseded, overtaken or staging is disabled (AC03 "visible status on the PR and issue")

- **Evidence:**
  - `evaluate` returns `superseded` before it evaluates `ownerTrust` (main-restage.cjs:531-538). That decision carries no `trust`.
  - `outcome()` replaces the decision with a generic superseded outcome when `mainMoved` (:668-676).
  - With `disabled`, decide is skipped and the outcome is `disabled` (quiet).
  - `statusText` names the violation only for `record`/`restaged` outcomes (:630-646). status-close never receives `needs.resolve.outputs.owner_merge` (site-main-restage.yml:813-822).
- **Failure mechanism:** a violation merge that is overtaken by a newer recorded main, overtaken mid-restage, or merged while staging is disabled gets either a "superseded" comment with no mention of the violation, or nothing. Production of that commit stays blocked (`verifyMerge` → `verifyOwnerMerge`), so this does not bypass any authority. It does miss the AC03 visibility requirement.
- **Treatment:** pass `RESTAGE_OWNER_MERGE` to status-close. Append the violation text, and treat the run as loud, whenever `owner_merge == 'false'`, whatever the outcome. Add a test.

### C2-3 (Minor): `mainMoved` at status-close turns a genuine restage failure into a neutral "superseded"

- **Evidence:** `outcome()` (main-restage.cjs:668) checks `mainMoved` before it classifies the failure. status-close computes `mainMoved` at the end of the run (site-main-restage.yml:828), not where the run stopped.
- **Failure mechanism:** a restage can fail on its own merits, for example a red `full` gate. If main moves at any time before status-close, the failure is reported as neutral "superseded" with no retry text, and the real red result is hidden from the PR and issue. The newer main's run usually shows the same failure again, but not always (for example when its output differs).
- **Treatment:** classify the run as superseded only when it stopped at a main-moved guard. Have the publish / deploy-lock / promote guards set an output (for example `superseded=true`), or check `promote`/`full` results first: a `failure` from `full`/`build` stays failure. Add a test that combines "full failed" with `mainMoved=true`.

### C2-4 (Minor): staged-head records are written without binding the record manifest to the named staging bytes

- **Evidence:** for `staged-head`, the decide job writes `manifestSha256` from the `output` job's plain build of M (site-main-restage.yml:196, :212, :761). It names H's PR staging run, but never checks that H's staged `generation/public` has that manifest. Production checks it later (staging-policy.cjs `validateRecordPath`/`recordBinding`, artifact.cjs `recordGeneration`). This is not an authority issue: the three-manifest re-proof at production holds.
- **Failure mechanism:** suppose a PR staging generation differs from a plain build. That can happen with a content-baseline composition (site-color-review.yml:409-413) or with nondeterminism. The staged-head record and every carried descendant of it then fail only at production, with "Staged generation differs from the eligibility record". `chainFollows` cannot detect it.
- **Treatment:** before writing staged-head, have decide download H's accepted `site-public-review-<run>-<attempt>` (it already has `actions: read`) and require its `generation/public` manifest to equal the output manifest. Restage otherwise. Alternatively, record this as a DRIFT-RUN observation.

### C2-5 (Minor, carried over from round 1 m2): "re-run failed jobs" produces records production cannot use

- **Evidence:** the record uses `GITHUB_RUN_ATTEMPT` of the record job (site-main-restage.yml:780, :787). `authenticateRecord` requires `names(run, record.attempt)` artifacts and `restageJobs` success in that attempt (staging-policy.cjs:183-189, :213). After a partial re-run, the `site-public-review-<run>-1` and gate artifacts keep suffix 1.
- **Impact:** fail-closed (production refuses), and an owner dispatch is the supported retry. Not a bypass.
- **Treatment:** refuse `GITHUB_RUN_ATTEMPT != 1` in resolve/record, or document "retry by dispatch only".

### C2-6 (Minor): job-level concurrency on `decide` can cancel a pending decision, which reports a red failure

- **Evidence:** `decide.concurrency.group: site-main-restage-<main>` with `cancel-in-progress: false` (site-main-restage.yml:160-162). GitHub keeps one running and one pending job per group, and a third arrival cancels the pending one. A cancelled decide leaves `action` empty, so `outcome()` returns failure "the decision did not finish" and comments on the PR and issue. The workflow comment at :21-22 ("Work for one main commit is serialized by the job-level group") also overstates: only `decide` is serialized. Two runs for one M can both restage, and only the lock orders them. Duplicate records are accepted per the dispositions.
- **Treatment:** map a cancelled decide (`needs.decide.result == 'cancelled'`) to neutral, and correct the comment.

### C2-7 (Nit): comments and permissions

- The record job comment says "it re-binds the manifests to the staged bytes" (site-main-restage.yml:726-727). That holds only for `restage`; `record` actions sign the output job's manifest, and production re-proves it.
- output-digest.cjs:5-7 says "only an attested restage record carries authority". Staged-head and carried records are also authority for production; they are re-proved by three manifests.
- `deploy-lock` has `attestations: read` (:507) but verifies no attestation. Its step "Re-check under the lock that no newer record exists" (:531-539) only warns about a record for the same M.

## Risks examined without findings

- **Signing and isolation:**
  - Only `record` has `id-token: write` and `attestations: write`. Workflow defaults are `contents: read, actions: read`.
  - Candidate code runs in `output`, `candidate`, `staging-source-shard`, `build` and `full`. None of them has secrets, write tokens or id-token, and `full` gets no `secrets:`.
  - `record`, `decide`, `publish`, `promote`, `deploy-lock`/`unlock` and `status-*` check out `github.sha` and run controller code only.
  - Candidate-controlled outputs (`output.build/comparison`, `candidate.plain`) reach trusted jobs only through env and JSON.parse, never script interpolation.
  - The `output` job's results can be forged by the candidate: it can rewrite the copied controller after the build starts. The worst outcomes are a quiet skip of restage or a record that production rejects. Production computes the plain build and the staged manifest itself (release-candidate step and `recordBinding`) and requires both to equal the record. The record job computes the staged manifest from the promoted bytes with controller code.
- **Attestation authority:** cert identity and build config URI are `site-main-restage.yml@refs/heads/main`, the run invocation URI is bound to run/attempt, the event is workflow_run/dispatch, and self-hosted runners are denied. The record's main/run/attempt must match the candidate listing, and the record job must succeed in that attempt. A candidate job can upload a colliding artifact name, but that only denies service.
- **Trust and laundering:**
  - A violation M always restages with `trust: violation`.
  - A carried decision inherits a source violation unless a newer restaged owner-trust record lies in the range.
  - The staged-head range is (merge-base(H, M^1), M]. Direct pushes and unresolvable commits return null and restage.
  - `productionEligible` and `validateRecordPath` require owner-merge, and `requireTrust` defaults to true for production.
  - Content-baseline reuse (`requireTrust:false`) can only reach range-tainted records, because `verifyMerge` checks the owner merge before the typed tree error.
  - `publicInputs` re-authenticates with the stored `requireTrust` and deep-equals the result, so the field cannot be changed silently.
  - The "later restage clears older violations" rule is a policy reading of AC03 consistent with the plan's M-5 and the round 1 m1 fix. I did not treat it as laundering: the restage stages main's whole output, and the restaged merge is itself an owner merge.
- **chainFollows and the bound:** a chain of at most 50 records is accepted by `acceptedFromRecord`, and `chainFollows` allows carrying only from chains of 49 or fewer. These are consistent, and there are tests at the boundary.
- **Fallback typing:** `staging-policy.authenticate` falls back to the record path only on `error.code === treeDiffers`, which is thrown after the owner check. `release_pr` must be the PR whose merge commit is the release SHA, and the source must be M (`validateRecordPath`).
- **Identical-tree path:** unchanged, except for refactoring.
  - `authenticate` returns the same object (requireJobs/stagingArtifacts are extracted with the same table and names).
  - `validate` requires `derivation === undefined` and a positive `checkpointCheck` on that path.
  - `stagedGeneration` keeps its tree and fingerprint guards when `acceptedRecord` is null.
  - `bind` adds `recordBinding` only on the record path.
  - The release-candidate `$( [ -f … ] && echo … )` argument is empty on the identical path without failing the step.
- **Base tools in jobs:** the site-checks `checks` job (PR base checkout) and the site-color-review `target` job (preview checks out the PR base) compute the merge-base with plain git. They call only helpers present at base (`delivery-observation.selection`, `flow.resolve`, `flow.previewEvidence`, `auto-stage.comparisonFor`). The `controllerInHistory` calls are on staging-only steps that run main's tools.
- **Merge-base binding:**
  - `delivery-git.mergeBase` uses `--all` with a count of 1 and fails closed. `collectRoute` uses it.
  - `selectAccepted` requires the base to be the main tip or in main history.
  - `stageIdentity` and the PR staging promote accept a controller that is in protected main history.
- **Lock:** a main holder (`kind: main`, no pr) is checked by `stillWanted = mainCurrent`. `assertHeld` runs before promote and rollback. Unlock is gated on lock success.
- **Job conditions:** every downstream job uses `always() && !cancelled()` together with explicit result or output gating. `record` runs for `record`, or for `restage` with `promote == success`. `status-close` runs whenever `status-open` succeeded.
- **Dispatch:** dispatch is owner-only, also checks the triggering actor, runs from main, requires `main == target`, and forces a restage (D-7). The superseded walk runs first.

## Limits

- No live run of site-main-restage.yml was observed. That leaves several things unmeasured:
  - the equality of the candidate job's plain build with output-digest `buildAt`, which uses a minimal environment and the media venv;
  - `gh attestation verify` JSON fields;
  - job-name rendering of `full / *`;
  - the production plain-build timing.
  These belong to the DRIFT-RUN gate.
- Only targeted node suites ran, not the full suite, and on Node 22.
- This review is not owner or release approval.
