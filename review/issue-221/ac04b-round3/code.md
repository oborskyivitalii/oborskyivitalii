# PR 241 (issue 221 AC04 part 2), review round 3: Code Reviewer

- Role: Code / changed-artifact reviewer (agents/reviewers/code-review.md, README.md common contract, guides/CODE-STYLE.md), fresh nonauthor, first result for round 3.
- Candidate: branch work/issue-221-drift, head a1f23c352b18a1947e04121d07294babb3620b91. Base (merge-base) 6dbe29db084d729a61a049a8d5bd0e65e0514383. Scope: full `git diff 6dbe29db..a1f23c35` (34 files, +4758/-196), with focus on the round 2 corrections (b92bd430 and later).
- Packet: /tmp/iter3/prB-packet-r3.md. Dispositions in review/issue-221/2026-12-01-ac04b-review-rounds.md were treated as claims and checked against the code. Peer round 3 outputs were not read.
- Actions: read every changed production source and workflow in scope. Ran experiments in a detached worktree /tmp/prb-r3-wt (with the toolchain node_modules symlinked in) and in a scratch dir /tmp/prb-r3-scratch. Nothing was written to the repository or to GitHub.

## Verdict

**Pass. No blocking or major findings.** I found 4 minor findings and 4 nits. None of them lets production go further than an attested record proves, launders an owner-merge violation, or regresses the identical-tree path.

## Checks run

| Check | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs` | 34/34 pass. The first run failed 1 test only because the worktree had no `tools/quality/toolchain/node_modules` (yaml). |
| `node --test tests/prototype-admission.test.cjs` (with main-restage) | 48/48 for prototype-admission, plus main-restage |
| `node --test tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | 54/54 pass |
| `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 7 pass, 1 fail (`test_automatic_change_admission`). The cause was a missing worktree symlink to `tools/publishing/toolchain/node_modules` used by the delivery-admission guide fixture. After adding the symlink, `node --test --test-name-pattern="workflow guide admission" tests/delivery-admission.test.cjs` passes. This is an environment artefact, not a candidate defect. |
| YAML parse of all changed workflows (pinned `yaml`) | Parses. The `RESTAGE_GATE_FAILED` expression is a well-formed plain scalar (details below). |
| Scratch: `admission.verifyMerge` with no Staging admission check vs a bound failed check | `MERGED_HEAD_UNSTAGED` vs `ERR_ASSERTION` (no fallback) |
| Scratch: `decide` with a violation before H's merge-base | staged-head record, owner-merge trust (see m-2) |

## Round 2 focus areas: what I checked

1. **decide: inherited-violation restage** (tools/staging/main-restage.cjs:147-198).
   - A violation in the staged-head range sets `inherited`, and the carried leg is still tried. A violation from a carried source or range also sets `inherited`. If neither leg yields a clean record, the result is `restage` with `trust: 'owner-merge'`.
   - `ownerTrust === 'violation'` returns first, so the violation merge itself never gets owner trust.
   - No `record` decision can now carry `trust: 'violation'`. Only the restage of a non-owner M, or an owner dispatch of one (evaluate:552), produces a violation record.
   - `cleared` (evaluate:562-570) counts only records that are `restaged` and owner-trust, including inherited restages. A carried record or a restaged violation record never clears.
   - If M already has a restaged owner record from an earlier attempt, M is first in the newest-first range, so the range short-circuits to clean. That is legitimate, because that restage staged M's own output.
   - Concurrency: an owner merge O racing a later violation V cannot get a record, because the publish and promote steps check `mainCurrent(M)`. Production of O is impossible once V is on top, because the controller is at the tip.
   - Result: no laundering beyond the plan's M-5 definition (see m-2 for the documentation gap).
2. **chainFollows / evidenceLasts** (main-restage.cjs:616-657).
   - The link bound matches production's walk (acceptedFromRecord:475-489). chainFollows rejects when `++links >= 50`, so L may have at most 48 carried links. M's chain then has at most 49 carried entries, and every `chain.length < 50` assertion holds.
   - Every link is authenticated by `authenticateCandidate`, and the digest must stay unchanged.
   - evidenceLasts checks exactly the `names()` artifacts that production's `stagingArtifacts` requires: public, gate and the six reports. Each must exist once, not be expired, and outlive now + 7 days.
   - Any exception makes the merge restage, which is the safe direction.
   - The gap for a staged-head M itself is m-1.
3. **outcome with gateFailed** (main-restage.cjs:693-726) and the **status-close expression** (site-main-restage.yml:825).
   - The expression `contains(fromJSON(format('["{0}","{1}","{2}","{3}"]', needs.candidate.result, needs.staging-source-shard.result, needs.build.result, needs.full.result)), 'failure')` is correct:
     - `format` has no literal braces to escape.
     - The JSON array of result strings parses.
     - `contains(array, item)` matches exact elements.
     - Hyphenated job ids are already used the same way in this file.
     - All four jobs are listed in status-close `needs`.
     - A matrix job reports one aggregate result.
     - `skipped` and `cancelled` do not count as failure.
   - `outcome` keeps a real gate failure red when main moved. Successful record or restage outcomes come first, and supersession comes before failure only when no gate failed.
   - The violation suffix and loud comment always run for a violation (yml:834-838).
   - Publish, deploy-lock, promote and record are deliberately left out of `gateFailed` (n-1).
4. **MERGED_HEAD_UNSTAGED fallback** (admission.cjs:328-339; staging-policy.cjs:101-110, 141-214, 230-267).
   - `verifyMerge` runs `verifyOwnerMerge` before both typed throws, so a non-owner or auto-merged PR never reaches the record path. That holds for production and for content-baseline reuse.
   - Only the exact `missing staging admission` message becomes the typed error. A bound newest attempt that failed still throws an untyped assertion (confirmed in scratch).
   - On fallback, production needs all of these:
     - an attested record for `pr.merge_commit_sha` signed by the main record job, bound to its run and attempt;
     - `record.pr.number === pr.number`;
     - `requireTrust` true and the record production-eligible (validateRecordPath);
     - source == M and the record tree == M's tree;
     - the record chain's staging run passing either the PR staging job table (re-reading the PR head and the newest bound staging evidence) or the restage job table;
     - three equal plain manifests: the record, a fresh plain build of M and the staged `generation/public` (staging-policy `recordBinding`, artifact.cjs `recordGeneration`).
   - The bytes published are the staged generation's, so production cannot ship anything that a staging run did not stage and test.
   - Every route to a record for an identical-tree, unstaged head goes through main-restage's decide (carried equal output, restage, or dispatch restage). The fallback does not widen production beyond what the attested record proves. It does make D-1 reachable for repository-only and waived merges, which is the owner decision.
   - **Identity workflow:** site-staging-merge.yml already catches every `verifyMerge` error (since round 1) and writes `identityReport`. `MERGED_HEAD_UNSTAGED` therefore changes nothing there. That job's result is not consumed as authority anywhere: grep shows only main-restage's `workflow_run` trigger, and `sourceRun` checks the path, event and repository, not the conclusion. The content-baseline `authenticateHistory` still requires `kind === 'accepted-repository-merge'`, so the new code cannot satisfy it.
5. **site-color-review candidate permission** (site-color-review.yml:317-323, 378).
   - The change adds `attestations: read` and `GH_TOKEN` to the content_baseline github-script step.
   - That step `require`s `tools/quality/content-baseline.cjs` from the candidate checkout, so candidate code already held the job token through `github`. The change adds only a read scope over attestation metadata. No write, `id-token` or secret is added, and later run steps do not get `GH_TOKEN`.
   - Authority is unchanged: content-baseline output stays untrusted candidate evidence. It is re-checked by fingerprints in `inspectAccepted` and re-authenticated in production `publicInputs` (but see m-3).
6. **Identical-tree path regressions.**
   - authenticate: only refactored into `requireJobs` / `stagingArtifacts`. The job table, artifact names and assertions are unchanged.
   - validate: `derivation === undefined` keeps every original assertion, including `checkpointCheck` and the tested tree equal to the production tree. The edition derivation string is unchanged.
   - bind: `plainFile` is optional, and the `$( [ -f ... ] && echo ... )` argument expands to nothing on this path.
   - artifact.cjs: the tree check and fingerprint guard are skipped only when `acceptedRecord` is passed.
   - content-baseline and content-gate: the record branch runs only for `derivation === 'eligible-main-record'`.
   - No regression found.
7. **Authority and record authentication.**
   - Only the `record` job has `id-token: write` / `attestations: write`. It checks out the controller (`github.sha`) and reads candidate bytes as data only. `manifest()` rejects non-regular files, so a symlink cannot read runner files.
   - The reusable `full` job has no permissions key and inherits only `contents`/`actions` read.
   - Readers verify the cert identity (workflow@refs/heads/main), the OIDC issuer, `--deny-self-hosted-runners`, the run-invocation URI (run and attempt), the trigger, the source ref and the Build Config URI.
   - A spoofed artifact name gives no authority without a matching attestation. A duplicate name can only cause denial of service, by failing the record job's upload.
   - The dispatch is owner-only, with a triggering-actor check, `main_sha` validated as a SHA from env, and allowed only while main is that commit.

## Findings

### m-1 (minor): a new staged-head record is written without checking that its PR staging evidence will last

- **Where:** main-restage.cjs:571-588 (staged leg) vs :598 (only the carried leg calls `chainFollows`/`evidenceLasts`).
- **Mechanism:** the gate and report artifacts of a PR staging run are kept for 30 days (site-release-checks.yml `retention-days: 30`). A PR staged 25 to 30 days before its merge still gets a staged-head record. Production of M then fails in `stagingArtifacts`/`item()` with "staging evidence expired". Later carries from that record are refused by `evidenceLasts`, so the problem is limited to M itself.
- **Impact:** fails closed. The owner must run a D-7 dispatch, with no early signal in the Main staging check. The round 2 disposition C2-1 says records no longer outlive their evidence; that holds for carries only. AC04 / D-4 usability, not safety.
- **Treatment:** apply `evidenceLasts` to the staged-head source as well, restaging when it fails, or state the limit in DRIFT/guide.

### m-2 (minor, documentation accuracy): "the next owner merge restages automatically" is not always true

- **Where:** guides/SITE-STAGING.md, new section "Main restage after merge" (lines saying "the next owner merge that would inherit the taint restages too" and "the next owner merge restages automatically and production resumes there"), and the round 2 disposition for E2-2.
- **Evidence:** in scratch, `decide` with a carried record from violation V and a staged-head range (merge-base after V) containing only M returns `{"action":"record","basis":"staged-head","trust":"owner-merge"}`. Without the staged leg, the same input returns the inherited restage.
- **Mechanism:** the plan defines the staged-head range as (merge-base(H, M^1), M] (M-5), and the staged leg ignores the source record's trust. An owner merge of a PR branched after V is therefore recorded staged-head and is production-eligible without a restage.
- **Assessment:** the assurance is equivalent to a restage, because H's owner-gated staging staged H's complete output including V's content and compare(H, M) is equal. It is not laundering under the plan, but the guide and disposition overstate the behaviour.
- **Impact:** AC03 / m-8 residual wording.
- **Treatment:** reword, for example: "the next owner merge is restaged, or recorded staged-head when its tested head already contained the violation's content and was staged", or make the staged leg also honour the nearest record's trust.

### m-3 (minor, hardening): production takes `requireTrust` from data written by candidate code

- **Where:** tools/release/actions.cjs:154-163, `{ requireTrust: baseline.authentication.requireTrust ?? true }`.
- **Mechanism:** `baseline` comes from the staged manifest's `contentRelease.admission`, which the candidate job's content_baseline step produced by running candidate-checked-out code. A candidate can set `requireTrust: false`, so production re-authenticates the content baseline without the owner-trust rule.
- **Why not exploitable today:**
  - Violation-trust records exist only for non-owner merges (decide:150-155) or for a dispatch of one (evaluate:552).
  - The fallback in `authenticate` is reachable only after `verifyOwnerMerge` passed for that PR.
- **Impact:** the safety rests on two invariants in other modules. If either changes, the AC03 "a carry never launders that taint" guarantee could be bypassed through the content-baseline path.
- **Treatment:** pass a constant that production owns (for example, always `false` for content-baseline re-authentication plus an explicit assertion that the record PR passed `verifyOwnerMerge`), or assert `productionEligible(record)` whenever the record PR equals the release PR. At minimum, add a test that pins the invariant "no owner-merged PR has a violation-trust record".

### m-4 (minor, tests and consistency): the MERGED_HEAD_UNSTAGED fallback is tested only as source text, and the fallback is asymmetric

- **Where:** tests/main-restage.test.cjs:1352-1365 (regex on staging-policy.cjs; no behavioural test). admission.cjs:331-338.
- **Evidence:** the scratch run shows no check → `MERGED_HEAD_UNSTAGED`; a bound failed newest attempt → `ERR_ASSERTION`.
- **Mechanism:**
  - An identical-tree head whose staging attempt failed and was bound blocks production even when M has a valid carried record.
  - A head whose staging check is missing or unbound (for example, the target job failed, so `targetBinding` returns null) falls back.
  - For drifted trees the head's staging state never matters, because `treeDiffers` is thrown first.
- **Impact:** fails closed, but the behaviour depends on the shape of the head's staging history rather than the record. A mutation (for example, typing every `stagingEvidence` failure) would pass the suite.
- **Treatment:** add behavioural tests on `verifyMerge` and `authenticate` (no check → record path; failed bound check → no fallback), and document whether a failed head staging should block a D-1 carry.

### Nits

- **n-1:** `gateFailed` leaves out publish, deploy-lock, promote and record. A real Cloudflare publish or promote failure, or a record or attestation failure after promotion, that coincides with main moving is reported neutral or superseded. This is acceptable by design, since those steps also fail when main moves, but worth one sentence in the guide's "ends neutral unless a build or check failed".
- **n-2:** `authenticateRecord` accepts `source === pr.head.sha` (needed for content-baseline reuse), so on production the authenticate step succeeds and the mismatch is caught only later in `validateRecordPath` ("production source must be M"). Consider rejecting earlier when `requireTrust` is true.
- **n-3:** `ownerMerge` and `identityReport` classify errors with `/owner|auto-merge/` on messages. An unrelated API error containing "owner" becomes a violation: a false comment, a restage and no production. This is the fail-closed direction, but a typed error from `verifyOwnerMerge` would be sturdier.
- **n-4 (CS05):** the inline github-script bodies in site-main-restage.yml (resolve, decide, status-close) are hand-minified one-liners. This is consistent with the existing workflows but contrary to CS05 "Do not hand-minify authored code". Not blocking.

## Evidence questions / limits

- Not observed: live GitHub runs (`gh attestation verify` against real certificates, re-run attempt job listings, real artifact `expires_at`). Behaviour of `listJobsForWorkflowRunAttempt` for partially re-run attempts (C2-5) remains a DRIFT-RUN observation.
- No actionlint was available. YAML was checked by parsing and by reading the expression semantics.
- The full node suite (over 15 minutes) was not run; only the targeted suites above.
- Review provides no owner or release approval.
