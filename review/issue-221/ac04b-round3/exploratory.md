# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 3

Role: Exploratory / Interaction QA. This is an independent first judgment, written before any peer reconciliation. I read no round 3 peer outputs. From earlier rounds I read only my own role's round 2 report (pinned at b92bd430) and the dispositions file, and I treated the dispositions only as claims to check against the code.

## Identities and environment

- Candidate: PR 241, branch work/issue-221-drift, head `a1f23c352b18a1947e04121d07294babb3620b91`.
- Base and merge-base: `6dbe29db084d729a61a049a8d5bd0e65e0514383`. Live main is still 6dbe29db, so the PR is up to date.
- Live PR state: draft, `mergeable_state: blocked`.
- Contract at the head:
  - agents/reviewers/README.md, blob 68796daa.
  - exploratory-interaction-qa.md, blob 8b07e0a4.
- Packet: /tmp/iter3/prB-packet-r3.md, sha256 8becfaa7…
- Environment: a container with read-only `gh api` REST access.
- Scratch locations:
  - Clone: /tmp/expB-r3/wt, a shared clone checked out at the head. The toolchain node_modules are symlinked in; nothing else changed.
  - Scripts:
    - /tmp/expB-r3/scripts/world.cjs is a journey simulator. It runs the real `evaluate`, `acceptedFromRecord`, `outcome` and `statusText` against GitHub stubs, and models commits, PRs, records and evidence expiry.
    - /tmp/expB-r3/scripts/journeys.cjs and stagedold.cjs run the journeys.
    - /tmp/expB-r3/scripts/mb.sh is the Basic checks merge-base step, copied verbatim.
  - Outputs: /tmp/expB-r3/journeys.out, stagedold.out and ri.out.
- Nothing was written to the repository or to GitHub.
- Limits:
  - Every Actions journey is a tabletop trace of the YAML plus scratch runs of the real modules with stubs. None of this is runner proof.
  - Not exercised: Sigstore/`gh attestation verify`, Cloudflare, environment protection, concurrency scheduling, real artifact expiry and build determinism.

## Charter

The focus is what changed in round 2 (b92bd430..a1f23c35): `decide` inheritance, `evidenceLasts`, `MERGED_HEAD_UNSTAGED`, `gateFailed`, quiet supersession and the violation suffix in status-close. I also looked at how these interact with the earlier journeys.

For each journey I recorded:
- what runs;
- what the owner sees: the `Main staging` check, comments, the run summary and the production result;
- whether anything fails open, deadlocks or blocks merges.

Bound: 14 journeys plus live CI, in one session.

## Executed checks

| Check | Expected | Observed |
|---|---|---|
| `node --test tests/main-restage.test.cjs` | pass | 34/34 pass. One test needs the toolchain `yaml` module; it passed once linked. |
| `node --test tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | pass | 54/54 pass |
| `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | pass | 8 passed |
| `python3 -I tools/check_ri_ci.py verify` with a simulated `pull_request` event (base 6dbe29db, head a1f23c35) | pass, merge-base binding | pass. `workflow_guide_review.decision: reviewed-updated`, `base_sha` 6dbe29db, scope_sha256 c95a3693… |
| Basic checks merge-base step (verbatim) in a git sandbox | Behind main: fork point. Criss-cross: fail closed. | Behind main: `SITE_BASE_SHA=<fork>`, exit 0. Criss-cross: `::error::several or no merge-bases`, exit 1. |
| journeys.cjs (output below) | see the journeys | see the journeys |

## Live CI on head a1f23c35 (read-only `gh api`)

- **Site preview PR #241**, run 46654224091 (`pull_request`): completed success.
  - `target`, `candidate`, `build`, `publish`, `smoke`, `published-comment` and `status-comment` all succeeded.
  - The `target` log shows the YAML-local `singleMergeBase` and "Set output 'base'". The round 1 bootstrap fix still holds live.
- Duplicate preview run 46654266518: skipped.
- **Site basic checks** (46654223934), **Local navigation checks** (46654223906) and **Issue acceptance evidence** (46654223315, 46654266700): every job skipped by the draft deferral.
  - So the required `checks`, `Local navigation and RI freshness` and `Owning issue deterministic acceptance mapping` have not run on this head.
  - My local Navigation RI run passed (above).
- **Change admission** (App check 142668028894): `failure`, title "blocked". The summary says "Blocking obligations: Draft-deferred. Lane: current-full-route". The mirrored `Staging admission` check (142667984529) shows "Change admission blocked". Both are expected for a draft, and no merge-base error appears.
  - Change admission preparation run 46654283992 (workflow_run, main definition): success.
- **Delivery routing observation** and **Development environment**: success.

## Journeys

Raw output of the simulator, with the real modules at the head (/tmp/expB-r3/journeys.out):

```
J-A violation then clean equal-output merges (waived heads, carried path)
  V (violation, equal output)  {"action":"restage","trust":"violation",...}  [comment]
  M1 clean equal waived        {"action":"restage","trust":"owner-merge","reason":"inherited owner-merge violation; the restage clears it"}  [comment]
  M2 clean equal waived        {"action":"record","basis":"carried","trust":"owner-merge"}  [quiet]
  M3 clean equal waived        {"action":"record","basis":"carried","trust":"owner-merge"}  [quiet]
  prod V:  REFUSED: owner-merge violation record: no automatic production
  prod M1: OK root=restage ... chain 1 ;  prod M3: OK root=restage ... chain 3
J-A2 violation; next PR branched AFTER V, owner-staged, equal output
  M1 staged-head, base=V       {"action":"record","basis":"staged-head","trust":"owner-merge"}  [quiet]
J-A3 same but PR branched BEFORE V
  M1 staged-head               {"action":"restage","trust":"owner-merge","reason":"inherited ..."}  [comment]
J-A4 violation restage overtaken (no record at V) -> M1 inherited restage, M2 carried quiet
J-A5 violation, direct push, clean merge -> M1 restage "drift" (null trust first)
J-B carried chain whose root evidence nears expiry (root restaged day 0, evidence 30 d)
  day 10 carried (20.0 d left), day 22 carried (8.0 d), day 22.9 carried (7.1 d), day 23.1 restage
  prod of day-22.9 merge at day 29: OK (1.0 d left); at day 31: evidence EXPIRED (stagingArtifacts fails)
J-B2 dispatch at day 31 for current main -> restage "owner dispatch retry"; prod after: OK (new root)
J-C outcome matrix
  restage, main moved, publish guard     neutral  "main moved past this commit ..."
  restage, main moved, full failed       failure  "restage failed: the restage did not reach promotion (skipped). Retry by dispatching ... while it is still main."
  restage, main moved, promote recheck   neutral
  restage, main moved, record failed     neutral
  record,  main moved, record failed     neutral
  decide failed, main same               failure  "the decision did not finish. Retry ..."
  disabled                               neutral
J-D decide-job step summary for a restage decision:
  "Main `ffffffffffff` restage failed: drift. Retry by dispatching Site main restage ..."
```

stagedold.out: a PR whose staging evidence has already expired (or expires in 3 days), merged with equal output:

```
PR evidence expires in -2d -> M decision {"action":"record","basis":"staged-head",...}
   next equal merge -> {"action":"restage","reason":"drift"}
PR evidence expires in 3d  -> M decision {"action":"record","basis":"staged-head",...}
   next equal merge -> {"action":"restage","reason":"drift"}
```

### Journey table

| # | Journey | What happens | Owner sees | Fail-open / deadlock / blocks merges |
|---|---|---|---|---|
| J1 | Violation V, then clean equal-output merges (carried path) | V restages with violation trust. M1 would inherit, so it restages with owner trust and clears the taint. M2 and M3 carry from M1, quietly. Production: V refused; M1 and M3 OK. | V: green "restaged and is eligible (owner-merge violation: no automatic production)" plus a comment. M1: green "was restaged and is eligible" plus a comment that **does not say why** (E3-3). M2, M3: green, no comment. | Closed. Round 2 E2-2 is fixed as dispositioned. |
| J2 | Violation V, next PR branched after V, owner-staged, equal output | Staged-head range (merge-base = V, M1] excludes V, so a quiet owner-trust record. V's output reaches production through M1 with no restage and no comment. | Green "eligible (staged-head)", quiet. | By the plan (M-5: H's own staging covers V's output). The guide says "the next owner merge restages automatically", which is not true here (E3-4 wording). |
| J3 | Same, PR branched before V | Inherited restage. | As in J1. | Closed. |
| J4 | Violation overtaken (V has no record) | V's status-close is neutral superseded plus the violation suffix plus a comment. M1's carried range from L0 includes V, so an inherited restage. | V: neutral with the AC03 sentence and a comment. M1: restage comment. | Closed. Round 2 C2-2 is fixed. |
| J5 | Violation with staging disabled | `resolve` sets disabled; status-close is neutral "staging is disabled; no record. Owner-merge violation (AC03): …". `loud` because of `violation`, so a comment. | Neutral plus a comment. | Closed. A timeline outage while disabled still makes `resolve` red with no check (it calls `ownerMerge` before checking disabled). Observation. |
| J6 | Carried chain, root evidence near expiry | `chainFollows` then `evidenceLasts`: a carry is allowed while the root evidence has more than 7 days left (up to about day 23). After that the next merge restages. The tip carried at day 22.9 can reach production until day 30. After that, production fails "staging evidence expired". A D-7 dispatch on the current main restages, and production then picks the newer record (highest run). | Green while carryable. A production failure after expiry if nothing merged and nobody dispatched. | Closed, recoverable while M is main. Round 2 E2-1 is fixed for carried roots. The staged-head root is not covered (E3-2). |
| J7 | Waived equal-output PR, then a production candidate for its merge M | `verifyMerge`: owner check, identical tree, `stagingEvidence` throws "missing staging admission", re-thrown typed `MERGED_HEAD_UNSTAGED`, `authenticateRecord`. Then: record PR = release PR (M's PR), the chain goes to its root, the plain build of M (8 min), `validateRecordPath` requires source = M and production = record = staged. | Success, or a precise error. | Closed. A violation still fails earlier, because `verifyOwnerMerge` runs before the tree check and throws untyped. Round 2 E2-5 is fixed. Side effect: content-baseline `authenticate(pr, head, {requireTrust:false})` now also reaches the record path for a waived identical-tree merge. No fixture covers it (observation). |
| J8 | Restage overtaken by main, no failure | The publish guard, the lock (`head moved`) or the promote re-check fails, so `gateFailed` is false and the run ends neutral superseded. Quiet unless a violation. | Neutral, no comment. | Closed. Round 2 E2-3 and E2-4 are fixed. |
| J9 | Restage overtaken by main, with a failed candidate, shard, build or full | `gateFailed` is true, so red "the restage did not reach promotion (skipped)" plus a retry hint, plus a comment. The dispatch the hint suggests is refused because M is no longer main. The newer main re-tests the same content: it differs from the last record, so it restages. | Red, with an unusable retry hint. The reason names promotion ("skipped"), not the failed gate (E3-5). | Closed. The red is on an old commit and blocks no merges. |
| J10 | Restage overtaken by main, record job fails after promotion (for example "promoted generation differs from the plain build") | `gateFailed` does not include `record`, so neutral superseded, quiet. | Nothing actionable. | Fails closed (no record), but a real determinism defect is hidden as neutral (E3-5). |
| J11 | Drift (output differs), main current | As in round 2 J3: a restage, then the record re-binds the plain build, the secretless build and the promoted bytes. | Green "restaged" plus a comment. The decide job summary says "restage failed: drift. Retry …" (E3-1). | Closed. |
| J12 | Quick successive merges, and lock contention | Unchanged since round 2 J4 and J5. Supersession at decide, the lock's `stillWanted` and the promote re-check all end neutral and now quiet. A lock timeout on current main is red with a working D-7 retry. With an inherited violation, each merge in a burst restages until one completes; overtaken runs are quiet. | As in round 2, with no supersession noise. | No deadlock. Production eligibility waits for the burst to settle (design, strict off). |
| J13 | Dispatch: main current / main moved / violation | Current: `force` restages with the owner's trust, which clears inherited taint. Moved: `mainController` throws in `resolve`, so a red run with no check. Violation: the restage keeps violation trust. | As in round 2 J8 and J9. | Closed. |
| J14 | PR behind main, and criss-cross PR (Basic checks, Navigation, preview, Change admission) | Unchanged since round 2. Behind main: the fork point (Basic checks sandbox; Navigation RI local pass; preview live pass). Criss-cross: Basic checks red with its remedy (sandbox), Navigation ValueError (the Python fixture in the suite), preview `target` throws, Change admission's `collectRoute` fails closed. | Required checks red with "merge main into the PR". | Fails closed. Blocks the merge until main is merged in, as intended. |

## Round 2 findings: re-walk

| R2 | Claimed fix | Verified |
|---|---|---|
| E2-1: evidence 30 days vs records 90 | `evidenceLasts` with a 7-day margin inside `chainFollows` | Yes for carried roots (J6, at both margins). Not applied to the staged-head decision itself (E3-2). |
| E2-2: inherited violation | `decide` restages an owner merge that would inherit | Yes (J1, J3, J4). It clears on M1's own record. |
| E2-3: any failure neutral when main moved | `gateFailed` from candidate, shard, build and full | Yes for those jobs (J9). Record-job failures are still masked (E3-5). |
| E2-4: supersession loud | Quiet unless a violation | Yes. |
| E2-5: waived identical-tree merge unreachable | typed `MERGED_HEAD_UNSTAGED` falls back to the record | Yes (J7, and the suite test at main-restage.test.cjs:1352). |
| C2-2: violation hidden when disabled or superseded | `violation` suffix and comment in status-close | Yes (J4, J5). |

## Findings

No finding fails open, deadlocks or blocks merges.

### E3-1. Minor: the decide job's run summary says "restage failed … Retry by dispatching" for every restage decision

- **Source:** site-main-restage.yml, decide step, last line: `await core.summary.addRaw(restage.statusText(decision,main))`. `statusText` (main-restage.cjs:660-687) has no branch for `action: 'restage'`, so it falls through to the failure text. This dates from 03aec95f; earlier rounds did not report it.
- **Observed:** J-D printed "Main `…` restage failed: drift. Retry by dispatching Site main restage with this SHA while it is still main." The inherited case reads "restage failed: inherited owner-merge violation; the restage clears it. Retry …".
- **Owner impact:** an owner who opens the run (the check's details_url) sees "failed" and a retry instruction at the top of a healthy restage. If they follow it, a dispatch starts a second, redundant restage of the same M.
- **AC impact:** D-2/D-7 owner signal.
- **Treatment:** add a `restage` branch to `statusText` ("Main `…` is being restaged: <reason>."), or write the reason without `statusText`. Regression: `statusText({action:'restage',…})` contains neither "failed" nor "Retry".

### E3-2. Minor: a staged-head record does not check its own PR staging evidence lifetime, so a green "eligible (staged-head)" record can already be unusable for production

- **Source:** `evaluate` (main-restage.cjs:558-574) builds the staged-head input with no `evidenceLasts`. The decide job's `stagingEvidence` (admission.cjs:172-226) checks the check run and jobs, not the artifacts. `evidenceLasts` runs only for carried roots.
- **Observed:** stagedold.out. With PR evidence expired 2 days ago, or expiring in 3 days, M gets `record/staged-head`. The next equal merge then restages because the same root fails `evidenceLasts`.
- **Owner impact:** green check on M, but the production candidate for a drifted M fails "staging evidence expired". A D-7 dispatch works only while M is main.
  - The same holds on the identical-tree path: production goes through the non-record path and fails on expired artifacts, and a dispatch restage writes a record production never reads. This is pre-existing behaviour, but D-7 does not reach it.
- **AC impact:** D-4 and D-7. Rare: it needs a PR staged about 23 or more days before its merge.
- **Treatment:** apply `evidenceLasts` to the staged-head root inside `evaluate`. If it fails, fall through to the carried or restage decision. Optionally, let production fall back to M's record when the PR staging artifacts have expired. Regression: an expired PR staging makes `evaluate` restage.

### E3-3. Minor: an inherited-violation restage tells the owner nothing about the violation it clears

- **Source:** status-close builds its text with `statusText({action:'restaged',trust})`, which ignores `decision.reason`. The `violation` suffix keys only on M's own `owner_merge`.
- **Observed:** J1. M1's PR and issue get "Main `M1` was restaged and is eligible.", the same text as a drift restage of an equal-output merge. That merge would otherwise have been quiet under D-2.
- **Owner impact:** an unexplained restage. More importantly, the owner is not told that V's output has now become production-eligible through M1.
- **AC impact:** AC03 visibility and residual m-8 wording.
- **Treatment:** when `decision.reason` is the inherited reason, append "This clears the owner-merge violation of an earlier merge; its changes are now eligible through this commit." Regression on `statusText` or status-close text.

### E3-4. Minor (wording): the guide says "the next owner merge restages automatically and production resumes there", but a staged-head owner merge whose PR was branched after V resumes production with no restage

- **Source:** guides/SITE-STAGING.md:760-762 versus J2 and plan M-5 (range (merge-base(H, M^1), M]). The other sentence at :747-748 ("the next owner merge that would inherit the taint restages") is accurate.
- **Treatment:** reword :760-762 to say that the next owner merge either restages or was staged over V's output, and that production resumes there. Requirements may want the owner to confirm this M-5 consequence explicitly at m-8 closure.

### E3-5. Minor: overtaken-run reporting still has two gaps

1. A real failure of the `record` job (for example the promoted generation differs from the plain or secretless build, or the attestation fails) ends neutral superseded whenever main moved, because `gateFailed` omits `record`. The record job has no moved-main guard, so its failure is always genuine. Seen in J-C: "restage, main moved, record failed" and "record, main moved, record failed" are both neutral.
2. When `gateFailed` is true and main moved:
   - the reason reads "did not reach promotion (skipped)", not the gate that failed;
   - the retry hint names a dispatch that `mainController` will refuse.

- **Fails closed:** no record is written.
- **AC impact:** D-2/D-7 signal. Under (1), a determinism regression could stay invisible until the next restage hits it.
- **Treatment:** add `needs.record.result` to the masked-failure set when `decide.action` is `restage` and promote succeeded. Name the failed job group. Drop the retry hint when `mainMoved`.

### Observations (not findings)

- A timeline outage when staging is disabled makes `resolve` red, with no `Main staging` check (J5).
- Content baseline now reaches `authenticateRecord` for a waived identical-tree merge (`requireTrust:false`), with no fixture. A violation never gets there, because `verifyOwnerMerge` throws first.
- Bursts of merges after a violation, or with drift, restage repeatedly until one run completes. Production eligibility waits for that run (strict off; design).
- `evidenceLasts` on a re-run attempt: a record written in attempt 2 looks for evidence names with attempt 2. The chain then restages, and production refuses. This fails closed and matches round 2 C2-5 as accepted.

## Proposed regressions (owner: tests/main-restage.test.cjs, whose profile row is already registered)

1. `statusText` for a `restage` decision is not failure text (E3-1).
2. `evaluate` with stagedHead whose PR staging evidence expires within the margin restages or carries, and does not return staged-head (E3-2).
3. The status text for an inherited restage names the cleared violation (E3-3).
4. `outcome({action:'restage', promote:'success', record:'failure', mainMoved:true})` gives failure without a retry hint (E3-5).

These are proposals only. None was executed as a product test. The journeys above ran as scratch scripts, not suite cases.

## Verdict

**No blocking findings. Changes recommended (all Minor).**

- Round 2 E2-1 to E2-5 and C2-2 are verified fixed in the traced and simulated journeys. E2-1 holds for carried roots only.
- Nothing fails open, deadlocks or blocks merges. The criss-cross PR is blocked until main is merged in, as intended.
- Live CI on a1f23c35: preview green through smoke (merge-base binding confirmed in the `target` log). Change admission is "blocked" only by Draft-deferred. The required Basic, Navigation and acceptance checks are skipped by the draft deferral; my local Navigation RI run passed.

Examined journeys with no finding: J3, J4, J6 (carried part), J7, J8, J12, J13, J14.
