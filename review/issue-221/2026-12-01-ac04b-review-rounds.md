# Issue 221 AC04 part 2: review rounds (PR 241)

Base main `6dbe29db` (merge of PR 239). Owner decisions D-1, D-2, D-4, D-7, the readers assignment (issue comment 7304245448) and merge-base binding.
Each role was a fresh general-purpose agent launched without the author's conversation,
given the repository, the diff range, its role file under agents/reviewers/ and the issue.
Round 1 results and the plan re-check reports are pinned at commit `88dd33ce`, round 2 results at `b92bd430`.

## Plan re-checks (before implementation)

Independent Requirements re-checks of plan revisions 2 to 3.3; revision 3.4 adopted the last one as written:
[rev2](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-plan-rechecks/requirements-rev2.md),
[rev3](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-plan-rechecks/requirements-rev3.md),
[rev3.1](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-plan-rechecks/requirements-rev3.1.md),
[rev3.2](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-plan-rechecks/requirements-rev3.2.md),
[rev3.3](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-plan-rechecks/requirements-rev3.3.md).

## Round 1 (head ee93f606)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a8dc841b5840386de | changes required: 2 blocking, 5 major, 10 minor | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-round1/requirements.md) |
| Code Reviewer | a8dafb0476b96a713 | changes required: 3 major | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-round1/code.md) |
| White-box QA | aa9fc4fb2ee9dba02 | changes required: 3 blocking; 37 of 138 mutants killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-round1/whitebox.md) |
| Exploratory / Interaction QA | a5b6096272351e97b | changes required: 3 major | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/88dd33ce7d2d7b4e1f9585d4c7d4d5f053ea6a37/review/issue-221/ac04b-round1/exploratory.md) |

Dispositions (fixed in `88dd33ce` unless noted):

- Requirements R-B1, Code B1, White-box WB-1 (owner trust without the AC03 timeline rule): `ownerMerge` now calls `admission.verifyOwnerMerge`, so any `auto_*_enabled` event is a violation, for M and for every commit of the trust range; API failures are not turned into trust. Resolve and decide jobs read the timeline (`issues: read`). Tests for each auto event and a timeline outage.
- Exploratory B2, Code m1, White-box WB-7 (a violation never clears): `rangeTrust` walks newest first and stops at a commit with its own restaged owner-trust record, which clears every older commit and the source's taint; a violation newer than that still taints. A carried decision keeps its source trust (White-box MR11). Tests.
- Exploratory B1 (production deadlock on long or expired carried chains): `evaluate` carries only from a record whose chain resolves within the bound (`chainFollows`), otherwise it restages; an owner dispatch always restages (D-7). Tests at the bound, one below and with an expired root.
- Code B2, Exploratory M1, Requirements R-M2 (overtaken restage reported as failure): the new `outcome()` ends a run neutral and superseded when main moved before it finished; failure texts name where the run stopped ("restage success" no longer appears). Tests.
- Code B3, Exploratory B3 (bootstrap: Basic checks and the preview target run the base's tools): both compute the single merge-base with plain git; the delivery-git command line is removed. The preview's live failure (run 46635216866) came from this.
- Code M1 (output job limit, empty manifest blocks the record): the output job limit is 26 minutes; the record job binds to the candidate's plain manifest and checks the secretless one only when it exists.
- Code M2, Exploratory m3 (record index grows with history): runs older than the 90-day artifact retention are not listed. Remaining cost is one listing per run inside that window (accepted; measured at DRIFT-RUN).
- Code M3, Requirements R-M1 (content-baseline record path cannot run; violation unreachable): the candidate job gets `attestations: read` and the step a token. The policy and guide now say "content-baseline reuse of a drifted owner merge"; `verifyHistory` needs no change because it starts from M. No fixture runs that path yet (stated in DRIFT).
- Requirements R-B2, White-box WB-2, WB-3, WB-4, WB-5 (claims beyond tests): new tests for the production record path (typed fallback only, release PR binding, restage job table, `validateRecordPath`, `recordGeneration`), the carried leg, supersession, chain negatives, dispatch rules and controller history; DRIFT and BASE text narrowed to what is tested.
- Requirements R-M3 (gates): DRIFT-RUN now names a real `gh attestation verify`, cross-workflow recovery and a violation restage; new RESIDUAL gate for D-2 and m-8.
- Requirements R-M5 (Change admission merge-base without `--all`): `collectRoute` uses `delivery-git.mergeBase` and fails closed.
- Requirements minor (static guard read missing files): it reads `change-admission.yml` and the triggers of `site-color-review.yml`.
- Code m2 (re-run actor): a dispatch retry also checks `GITHUB_TRIGGERING_ACTOR`.
- Code m3 (`decision.base` unused): removed.
- Requirements minor (plan re-checks not committed): pinned above.
- Requirements minor (D-5 counts): recorded in the PR body and the issue at the round 2 head.
- Accepted, not changed: the production job limit is raised to 20 minutes with an 8-minute step limit (measured at the first real run); several records per main commit are possible after a retry and the newest run wins (policy text says so); Exploratory m2 (an identical-tree merge of a waived PR uses the original path, not its record) is the plan's rule.

## Round 2 (head e65623f0)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a39405bd742da8e27 | changes required: 1 blocking, 2 major, 9 minor; 27 of 40 claim mutations caught | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/b92bd430681ac6b6822c8ce5cfa17266a1541034/review/issue-221/ac04b-round2/requirements.md) |
| Code Reviewer | a65a6f4f9f4eb3f84 | pass, no blocking; 7 non-blocking | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/b92bd430681ac6b6822c8ce5cfa17266a1541034/review/issue-221/ac04b-round2/code.md) |
| White-box QA | ac319f4e8344495b8 | changes required (test gaps against DRIFT/BASE wording, no code defect); 72 of 135 mutants killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/b92bd430681ac6b6822c8ce5cfa17266a1541034/review/issue-221/ac04b-round2/whitebox.md) |
| Exploratory / Interaction QA | a3dc0fed36ce7975a | no blocking; round 1 fixes confirmed, bootstrap fix observed live (preview run 46646479906) | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/b92bd430681ac6b6822c8ce5cfa17266a1541034/review/issue-221/ac04b-round2/exploratory.md) |

Dispositions (fixed in `b92bd430` unless noted):

- Requirements R2-B1, White-box F3 (range taint proven only at helper level): evaluate-level tests for a violation after the merge-base (plan M-5), a merge by someone else, a direct push, a clean range, clearing only by a newer restaged owner-trust record (a restaged violation or a carried record does not clear), and taint in (L, M] or a tainted carried source.
- Exploratory E2-2 (clean equal-output merges after a violation carry violation trust and comment without a cause): an owner merge that would inherit a violation now restages, and its own record clears the taint. Residual m-8 shrinks to: the violation merge itself never reaches production; the next owner merge restages automatically. RESIDUAL gate restated.
- Code C2-1, Exploratory E2-1 (records outlive the 30-day staging evidence): a carry needs the chain root's evidence (`names()` artifacts) to outlive seven days (`evidenceLasts`); otherwise M restages. Test.
- Requirements R2-M1, Exploratory E2-5 (D-1 carry unusable for a waived equal-output merge with an identical tree): `verifyMerge` raises the typed `MERGED_HEAD_UNSTAGED` when the head has no staging admission, and production then reads the record. D-1 ("a later merge whose public output is equal carries eligibility forward") already decides this.
- Code C2-3, Exploratory E2-3 (any failure shown neutral when main moved): a failed candidate, shard, build or full check stays red. Test.
- Exploratory E2-4 (supersession comments): supersession is quiet. Code C2-2 and Requirements minor (violation not visible when superseded or disabled): status-close always marks a violation in the check and comments.
- White-box F1 (carried links unverified would pass): test with an unsigned link. F2 (dispatch of a violation): test keeps `trust: violation`. F4 (call sites): tests that the build runs `recordGeneration` before the staged generation is used; `validate()` calling `validateRecordPath` and the typed fallback list are checked as source text.
- Requirements R2-M2, White-box F7 (BASE beyond tests): staging identity refusing a diverged controller is tested; Navigation's `single_merge_base` runs on a real criss-cross fixture; BASE now says Basic checks and the staging target are checked as text, and Change admission and content baseline call the same helper without separate tests.
- Code C2-6, C2-7: concurrency and record comments corrected; the unused `attestations: read` on deploy-lock removed.
- Requirements minor (PR body: test count, content-baseline wording, open items, D-5 counts on the issue): PR body updated; D-5 counts posted on the issue with this round.
- Accepted, not changed: Code C2-4 (a staged-head record is not checked against H's staged generation; production checks it before use), C2-5 (a partial re-run writes a record production refuses; fails closed), White-box F5/F6/F8 (attempt-number variation, the PR-staging branch of the production record path, recovery and status details) and Requirements minor items on untested planned behaviour (squash merges, index filters, cross-workflow recovery) stay for DRIFT-RUN observation; the round 1 R-M2 leftovers (early exit when a record exists, the under-lock re-check, per-M concurrency beyond decide) are benign: several records per commit are allowed and the newest wins; the CONTROL gate stays with AC03.

## Round 3 (head a1f23c35)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a3ef9eb7d61d6acca | changes required: 1 blocking, 4 major, 8 minor | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/748ae79dce7ab9e490552586a8dd185600e83b04/review/issue-221/ac04b-round3/requirements.md) |
| Code Reviewer | a2511c992832533fb | pass, no blocking or major; 4 minor, 4 nits | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/748ae79dce7ab9e490552586a8dd185600e83b04/review/issue-221/ac04b-round3/code.md) |
| White-box QA | a4e7ea925fff7b69b | changes required (2 major test gaps, no code defect); 74 of 121 mutants killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/748ae79dce7ab9e490552586a8dd185600e83b04/review/issue-221/ac04b-round3/whitebox.md) |
| Exploratory / Interaction QA | a368a8085325f8c57 | no blocking; 5 minor; round 2 fixes confirmed by stub journeys | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/748ae79dce7ab9e490552586a8dd185600e83b04/review/issue-221/ac04b-round3/exploratory.md) |

Dispositions (fixed in `b78c37a8` unless noted):

- Requirements B-1, Code m-4 (waived-head fallback tested only as text): the production record path test now runs an identical tree with no Staging admission check through `authenticate` to the record derivation, and a checks API error that keeps the original path without reading a record. Both reviewer mutations of `admission.cjs` (rethrow untyped; fall back on any error) now fail the test. The source-text test is renamed to say it is text.
- White-box WB3-1, Requirements minor 1 (merge-base range unverified): argument-sensitive git stubs; a violation between the merge-base and the first parent restages, the same PR branched at the first parent records staged-head, and criss-cross fails closed. The carried range is checked the same way. Mutant E5 is killed.
- White-box WB3-2, Requirements minor 1 (chain bound not at the bound): the writer restages at exactly walkLimit records and carries at walkLimit - 1; the reader follows walkLimit and refuses walkLimit + 1. Mutants C2 and F2 are killed.
- Code m-1, Exploratory E3-2, White-box WB3-3 (evidence lifetime): a staged-head decision now requires its PR staging evidence to outlive the seven-day margin, or M restages; tests cover the staged-head decision, a staged-head carry root (reads the PR staging run, not the record run) and each of the gate and report artifacts. Mutants C7 and C8 are killed.
- Exploratory E3-1 (decide summary says "restage failed"): `statusText` has a restage branch ("needs a restage (reason)"). Test.
- Exploratory E3-3, Requirements minor 2 (inherited restage comment has no cause): a restaged outcome carries its reason; an inherited restage says it cleared an earlier violation whose changes are now eligible for production; others name their cause. Test.
- Exploratory E3-5, White-box observation, Code n-1 (overtaken failures): the status job passes named job results; a failed candidate, shard, build, full or record job stays red when main moved and the reason names it; the text then asks for a fix in a new PR instead of a refused dispatch. publish, deploy-lock and promote refuse by design once main moved, so they stay out of the gate list (neutral). Test.
- Requirements F-1 (inherited-violation restage contradicts literal D-2/D-7): named as an exception in the guide, the plan's deviation list and the RESIDUAL gate; put to the owner as a decision on 2026-12-01 (open).
- Requirements F-3 (content-baseline history not adapted): recorded as a fail-closed deviation in the plan, guide and DRIFT scope; a test shows a repository merge whose tree differs from its tested head is refused with `MERGED_TREE_DIFFERS`, so the content PR takes the platform build.
- Requirements F-4 (record-path build limit and live gate): `output-digest.cjs build` takes `--timeout-seconds`; the production candidate passes 420 inside its 8-minute step and the restage 540 inside its 600-second shell limit. Test. DRIFT-RUN now includes one record-path production candidate freezing its edition.
- Code m-3 (`publicInputs` took `requireTrust` from the candidate's manifest): production now passes `false` (the content-baseline reuse rule) and `deepEqual` refuses any other recorded value.
- Code m-2, Exploratory E3-4, Requirements minor 3, 5 and 6 (wording): the guide states that a staged PR branched after the violation records staged-head without a restage, the bootstrap restage, and the lock wait behind a main holder; the candidate step, the `authenticateRecord` header and reader comments name the waived-head path; the plan lists its implementation deviations.
- Requirements minor 4 (PR body): acceptance is 7 of 8 locally, with `test_automatic_change_admission` failing identically at base; the guide record rebind after this round is listed.
- Accepted, not changed: Code n-2 (`authenticateRecord` accepts the PR head as source for content-baseline reuse; production binds the release to M in `validateRecordPath`, now stated in its header), n-3 (owner-merge errors classified by message), n-4 (hand-minified inline scripts, kept to the existing workflow style; a later clean-up), White-box WB3-4 to WB3-8 (defence-in-depth bindings and dispatch-actor checks; DRIFT-RUN observes them live), Requirements minor 7 (issue body AC04 wording is the owner's to rewrite; the amendment note already overrides it).

## Round 4 (head 257cc8b1)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | adbeb0a943afea760 | changes required: 0 blocking, 1 major, 7 minor; every round 3 disposition holds | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/6c2a37c3c8aa9dd13aeb450794b0a95c5e50f135/review/issue-221/ac04b-round4/requirements.md) |
| Code Reviewer | a9650261a4ea51e53 | pass with 1 major, 4 minor, 6 nits | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/6c2a37c3c8aa9dd13aeb450794b0a95c5e50f135/review/issue-221/ac04b-round4/code.md) |
| White-box QA | aa4d5a88a72bb8f99 | changes required (test gaps); 43 of 64 mutants killed, round 3 survivors killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/6c2a37c3c8aa9dd13aeb450794b0a95c5e50f135/review/issue-221/ac04b-round4/whitebox.md) |
| Exploratory / Interaction QA | a3b944577f5ee2205 | no blocking; 5 minor; main moved and the PR had conflicts | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/6c2a37c3c8aa9dd13aeb450794b0a95c5e50f135/review/issue-221/ac04b-round4/exploratory.md) |

Owner decision on 2026-12-01 (project thread, option 1): the inherited-violation restage is accepted as an exception to the literal D-2 and D-7.

Dispositions (fixed in `68523c3b` unless noted; main merged in `4f68d31f`):

- Code M-1, m-3 (a green record production refuses): the restage job table drops the decision-only `output` job (production re-proves M's plain manifest); a staged-head record needs an owner-triggered PR staging that passed the production PR job table (`stagedHeadEvidence`). Tests.
- White-box WB4-1 (carried range from the first parent survived): a fixture with the record on an older L and a violation at the first parent restages; an owner merge there carries. Mutant E5e is killed.
- White-box WB4-2, WB4-6, WB4-3, WB4-5, WB4-7, WB4-8 and Requirements R4-m2, R4-m3: tests for each evidence artifact, staging attempt 2, the build limit in seconds (a 1-second build times out at 1000 ms), an assertion error that keeps the original path, the gate wiring keys and the reasons. The production content-baseline check is a helper (`verifyContentBaseline`) with a test. All listed mutants now fail the suite.
- Exploratory E4-1, E4-2, Requirements R4-m1, Code m-2 (every fallthrough said "drift"; dispatch did not say what it cleared): each restage names its cause (bootstrap, evidence lifetime, unreadable chain, failed build, output drift from L, direct push or unresolved commit); a dispatch that clears an inherited violation says so. Tests.
- Exploratory E4-4, Code m-1, n-1, n-2: `decide` joins the gates; a recording failure says "recording failed"; a failed promotion says so; the moved-main hint says the newer main decides and to fix the cause in a new PR only if it fails the same way. A cancelled job stays out of the gates (a cancellation after main moved is usually the supersession itself).
- Requirements R4-M1 (other equal-output restages beyond D-7): bootstrap, evidence-lifetime and direct-push restages are listed in the plan's deviations, the guide and RESIDUAL for the owner.
- Exploratory E4-3 (identical-tree merge with expired PR evidence is not released from its record): recorded as an open limitation in the guide, plan and RESIDUAL.
- Requirements R4-m4: round 3 said acceptance was 7 of 8 locally; with the injected git config unset it is 8 of 8 and delivery-admission test 23 passes too. The PR body says so.
- Requirements R4-m5: the owner answered before merge (above). R4-m6: guide staged-head row, failure text and REPOSITORY-WORKFLOW wording fixed. Code m-4: the concurrency comment says what the decide group does.
- Exploratory (conflicts): main (`26afbf03`, PR #240) merged in; RI/CI map and RI regenerated; the guide record is rebound to the new merge-base.
- Accepted, not changed: Code n-3 to n-6 (an unattested same-main warning, `requireTrust:false` with no practical effect for owner merges, recovery ordering from before this PR, inline script style), Requirements R4-m7 (an earlier issue comment, corrected by 7313881110).

## Round 5 (head 09e5688a, merge-base 26afbf03)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a5032902f1176f436 | changes required: 0 blocking, 1 major, 4 minor, 2 nits; round 4 dispositions and the merge of main hold | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/46ae87208fb6512ec2c7d983c6f11cbd716fd09a/review/issue-221/ac04b-round5/requirements.md) |
| Code Reviewer | aa7cb30a28bdca4d0 | pass with 1 major (visibility, not safety), 1 minor, 4 nits | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/46ae87208fb6512ec2c7d983c6f11cbd716fd09a/review/issue-221/ac04b-round5/code.md) |
| White-box QA | a0d3275fb59068714 | changes required (test gaps, no logic defect); 84 of 120 mutants killed, round 4 survivors killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/46ae87208fb6512ec2c7d983c6f11cbd716fd09a/review/issue-221/ac04b-round5/whitebox.md) |
| Exploratory / Interaction QA | a2481fb03a3f680f2 | no blocking; 3 minor | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/46ae87208fb6512ec2c7d983c6f11cbd716fd09a/review/issue-221/ac04b-round5/exploratory.md) |

Dispositions (fixed in `20d29bf6` unless noted):

- Requirements R5-M1, Code m5-1 (an owner dispatch could fail on a lookup before restaging, against D-7): the dispatch returns a restage before any range, merge-base or chain lookup; only a best-effort clearing note runs, inside a catch. Test with failing git and API lookups.
- Code M5-1, Exploratory E5-1 (restages for drift, a direct push, a failed build or a dispatch cleared a violation silently): after the decision, any owner-trust restage walks main's first parents back to the newest restaged owner record (within 50) and appends "this restage clears an earlier owner-merge violation"; the status keeps the cause and adds the clearance sentence. Tests for drift, a violation behind an unresolved commit, and a stop at a newer restaged record. The unresolved reason no longer says "fails closed".
- Requirements R5-m1, R5-m2, White-box WB5-6: a carried range git cannot list is unresolved (not drift); the carried direct-push reason is asserted.
- Requirements R5-m3: the chain-bound restage is listed with the other equal-output restages (guide, plan, RESIDUAL). R5-m4: the guide record rationale says the violation merge commit is never eligible, while its changes can be through a later owner-staged main.
- Exploratory E5-2 (identical-tree merge whose PR staging production refuses for its triggering actor): the documented limitation and RESIDUAL now cover any refused identical-tree staging, not only expired evidence.
- Exploratory E5-3, Code n5-1: a decide cancelled by its group ends neutral and quiet; a failed decide reads "decision failed".
- White-box WB5-1: a production fixture reads a staged-head record through the PR staging (owner trigger, job table, attempt, staged PR head); each check fails the test when removed. WB5-2: the `publicInputs` call of `verifyContentBaseline` is checked as text. WB5-3: each gate placeholder must match its job's position and status-close must need every gate job. WB5-4: a cancelled gate stays neutral (asserted). WB5-5: the staged head check reads the named attempt, the whole PR job table and the triggering actor. WB5-7: the restage job table is pinned.
- Requirements nit: the `outcome()` comment lists decide.
- Accepted, not changed: Code n5-2 (in-function requires; load order checked safe), n5-3 (a job timeout reports cancelled and so stays neutral after main moved; watched at DRIFT-RUN), n5-4 (inline script style), White-box WB5-8 (the npm ci step limit is not observed separately), and the PR body's test-profile counts (blob unchanged at 26afbf03; the body says so).

## Round 6 (delta review, head 05fe4446)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a9dd37be66f3e57bc | pass with 2 minor, 3 nits; ready to leave Draft from a requirements view | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/05fe79fef231d5af15960f6e0971daf11baeb5e2/review/issue-221/ac04b-round6/requirements.md) |
| Code Reviewer | adb7335029cda4670 | changes required: 1 major (lint), 2 minor, 4 nits; safety properties hold | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/05fe79fef231d5af15960f6e0971daf11baeb5e2/review/issue-221/ac04b-round6/code.md) |
| White-box QA | a16bf131b4cd7fe0e | changes required (test gaps, no logic fault); 43 of 64 mutants killed, 19 of 21 round 5 survivors killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/05fe79fef231d5af15960f6e0971daf11baeb5e2/review/issue-221/ac04b-round6/whitebox.md) |
| Exploratory / Interaction QA | a0f9797a85ce3c658 | acceptable to leave Draft; 3 minor wording findings | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/05fe79fef231d5af15960f6e0971daf11baeb5e2/review/issue-221/ac04b-round6/exploratory.md) |

Dispositions (fixed in `3bed3a39`):

- Code M6-1 (Basic ESLint would fail: `evaluate` cognitive complexity 49 of 25, a `no-regex-spaces` error): `evaluate` is split into `evaluationContext`, `supersededBy`, `clearsViolation`, `rangeInputs`, `stagedHeadInput` and `carriedInput`; the regex uses quantifiers. ESLint with the repository config reports nothing on the PR's JavaScript; no exception added.
- Requirements R6-m1, White-box WB6-2, Exploratory F6-3, Code n6-1 (dispatch claim broader than the code): the dispatch now runs only the best-effort record index and clearing walk, inside a catch, before returning; the claim names the range, merge-base, trust, chain and record lookups. Tests with a failing PR lookup reached by the walk, and with failing run listing and branch reads.
- Code m6-1, Exploratory F6-1, White-box WB6-6 (the walk passed staged-head and carried owner records and overclaimed): the walk stops at any owner-trust record; the guide says so and that the note is best-effort. Test with a staged-head owner record between the violation and M.
- Requirements R6-m2, Code m6-2, Exploratory F6-2, White-box WB6-8 (a timed-out decide on current main was quiet; the moved-main hint suggested a refused dispatch): a cancelled decide stays neutral but comments while its commit is still main; after main moved it names the newer run. Guide table updated. Tests.
- White-box WB6-1, WB6-5, WB6-7, WB6-9, WB6-10, Requirements n6-1, n6-2: tests for the walk's catch, a violation dispatch with no clearing note, "restage failed" text, `RESTAGE_RECORD`/`RESTAGE_PROMOTE` wiring, the cause line without the note, and the unresolved reason wording ("restaged instead of recording", also correct for a staged-head range, Code n6-3).
- White-box WB6-3, WB6-4: production's staged-head path and the writer are tested against every job-table row (skipped rows included), the staging run id, the named attempt and the triggering actor (not the run actor). All listed mutants fail the suite.
- Accepted, not changed: Code n6-4 (a run cancelled before decide shows red; errs toward red), White-box T8 (accepted in round 5), Exploratory observation that a refused staged head's reason is in the decide log only.

## Round 7 (delta review, head a02912c1)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a7be608a15a24b0ad | pass: 0 blocking, 0 major, 1 minor, 3 nits; ready to leave Draft from a requirements view | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/7dd366389ef4245c074b2cf361cc612e7292bb85/review/issue-221/ac04b-round7/requirements.md) |
| Code Reviewer | a33ff2c97e5fdd535 | accept: no blocking, major or minor; 2 nits; ESLint clean, refactor gives the same decisions | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/7dd366389ef4245c074b2cf361cc612e7292bb85/review/issue-221/ac04b-round7/code.md) |
| White-box QA | abc0242c433ac87e1 | changes required (4 minor test gaps, 1 nit; every surviving mutant fails closed); 96 of 122 mutants killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/7dd366389ef4245c074b2cf361cc612e7292bb85/review/issue-221/ac04b-round7/whitebox.md) |
| Exploratory / Interaction QA | a700b6da0d8693e7c | pass with 2 minor; round 6 findings fixed, refactor byte-identical outside intended rows | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/7dd366389ef4245c074b2cf361cc612e7292bb85/review/issue-221/ac04b-round7/exploratory.md) |

Dispositions (fixed in `b5e4fc2f`):

- White-box WB7-1, WB7-2, WB7-3, WB7-4, WB7-5: tests for production's tested source and staging tree of a staged-head record, supersession only by a newer authenticated record, the exact comment condition and the promote need of status-close, a carry rooted at another PR's staged head (the staged PR and its evidence are read, not the release PR), and a violation several commits back. Each listed mutant (AR14, AR22, SB2, SB3, W6, AR25, AR26, CV9) now fails the suite.
- Exploratory F7-1: the clearing walk stops without a note at a listed record that does not authenticate. Test.
- Exploratory F7-2, Requirements R7-m1, R7-n1, R7-n3: the dispatch claim names only the decision's lookups (resolving M itself can still fail a dispatch); the test title, the outcome and workflow comments and the guide mention the cancelled-decision comment; the plan lists the terminal-status deviation. R7-n2: the round 6 record said the moved-main text "names the newer run"; it says the newer main is decided by its own run.
- Accepted, not changed: Code n7-1 (when staged-head evidence is short and the chain also cannot be followed, the staged-head cause is named; same decision), n7-2 and Exploratory's note (a dispatch skips the supersession check inside the decision; resolve refuses a dispatch unless its commit is main, and publish, deploy-lock and promote refuse after main moved, so a race costs one build and ends neutral).

## Round 8 (final delta review, head d99ab4c1)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a886e74dcade0d832 | pass: 0 blocking, 0 major, 0 minor, 3 nits; ready to leave Draft | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/81790d3244ed4f098bdee9bd42057895754d95aa/review/issue-221/ac04b-round8/requirements.md) |
| Code Reviewer | aed835c961f0324a2 | accept: 1 minor, 1 nit; safety properties hold | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/81790d3244ed4f098bdee9bd42057895754d95aa/review/issue-221/ac04b-round8/code.md) |
| White-box QA | aa22bbc96c41929a5 | accept: 2 nits; all round 7 survivors killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/81790d3244ed4f098bdee9bd42057895754d95aa/review/issue-221/ac04b-round8/whitebox.md) |
| Exploratory / Interaction QA | abd8289f7f140987f | F7-1 and F7-2 fixed; 1 minor, non-blocking | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/81790d3244ed4f098bdee9bd42057895754d95aa/review/issue-221/ac04b-round8/exploratory.md) |

All four roles accept. Nits applied afterwards in `ff9e8604`, exactly as the reviewers proposed (not re-reviewed; the suite and the named mutants confirm them):

- Code m8-1, Exploratory F8-1, White-box WB8-1: the clearing walk checks the entry's own merge before stopping at an unverifiable record, so a violation merge whose record cannot be verified still gets the note; the round 7 false claim stays refused. Test; the old order and the removed stop both fail the suite.
- White-box W12: a test pins that status-close always runs once the check is open.
- Requirements n8-1: a decide timeout "may" end as cancelled (guide, plan, comment); observed at DRIFT-RUN. Code n8-1, Requirements n8-2: the guide names the unverifiable-record stop.
- Accepted, not changed: White-box WB8-2 (walk bound probed only at small limits; best-effort note), Requirements n8-3 (historical wording in the round 7 comment; SB3 is killed).
- CI note: the Change admission preparation run 46705151941 on `d99ab4c1` failed in "Dedicated admission issuer preparation" with "App API request failed: HTTP 404". That run executes main's controller (`26afbf03`), not this PR's code; earlier admission runs on the same main succeeded. It is rechecked when the PR leaves Draft.

## Round 9 (CI and Codex delta review, head 57a2e1e6)

After round 8 the PR was marked ready at `0e051b10`. CI and the Codex bot review then found three problems, fixed in `20ef34bf`..`57a2e1e6` with the PR back in Draft:

- The security job failed: Bandit had no rows for the new `single_merge_base` git call in `tools/check_ri_ci.py`, and the secret scan had no ledger rows for the two new public SHA-256 identifiers. Rows added in `20ef34bf` and `132a9a0c`.
- The issue 221 acceptance job failed on AC04 only in CI (job 142864160794; one re-run, job 142882033983, failed the same way). The report artifact could not be downloaded from this environment. Reproduced locally with a warm npm cache and a Python without the media toolchain pin: `npm ci` finished inside the 1 s limit of test WB4-3 and the build then failed on the Pillow pin, so the reason did not match. The test now puts a stand-in npm on PATH (`04854fa5`).
- Codex P2 (review comment 4758613907): the final Staging admission still required the exact main tip, so a run that promoted after main moved was refused. Begin and publish admission now use the protected-main-history rule (`a16ca661`).
- Codex P2 (review comment 4758613917): an expired or unreconciled recovery of one writer blocked staging before the newer promotion of the other writer was compared. The newest promotion is now chosen first (`a9b33dc2`).

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a4afac850db38fd96 | pass: 0 blocking, 0 major, 1 minor, 3 nits; ready to leave Draft | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/19470bcb4d53664adc12deff1afa5901dc4f2cc8/review/issue-221/ac04b-round9/requirements.md) |
| Code Reviewer | a4443b5cb1c86933f | accept: 2 minor, 4 nits | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/19470bcb4d53664adc12deff1afa5901dc4f2cc8/review/issue-221/ac04b-round9/code.md) |
| White-box QA | acd4d3cfefb15e5a9 | accept: 16 of 18 mutants killed; 2 low test gaps | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/19470bcb4d53664adc12deff1afa5901dc4f2cc8/review/issue-221/ac04b-round9/whitebox.md) |
| Exploratory / Interaction QA | aa1f28213bde25d46 | acceptable: 3 minor, 2 nits, 1 observation on older code | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/19470bcb4d53664adc12deff1afa5901dc4f2cc8/review/issue-221/ac04b-round9/exploratory.md) |

Applied afterwards in `8912aef9` (not re-reviewed):

- Exploratory F9-1 and N9-1: the guide says main may advance only after the target job, and names begin admission; before the target job the run stops and an owner `/stage` retries.
- Code N4: the ledger reason names the hashed subprocess line.
- Requirements R9-m1: this section records round 9 and the Codex dispositions; the guide record names the round 9 reviewers.

Accepted, not changed (for RESIDUAL or a follow-up):

- Code M1 and N2, White-box WB9-1: a promotion without `completed_at` counts as time 0, and on a tie the PR staging writer wins. `priorStable` still compares the selected record with what staging serves, so a wrong pick fails closed with a less clear message.
- Code M2, White-box WB9-2: untested corners (PR writer newest and erroring, ties, missing times, in-progress runs in the two-writer setup; the limit applied only to npm).
- Exploratory F9-2 and F9-3: recovery and history messages do not name the blocking writer or run, and a never-uploaded record is reported as expired.
- Code N1, Exploratory N9-2: the Staging admission summary names the current main tip, not the controller commit.
- Exploratory O-1 (older code): within one writer recovery picks the newest-created run, not the newest promotion; `priorStable` stops the run in that case. Observed at DRIFT-RUN.
- Requirements R9-n1: the new final-admission test runs under ADMISSION (AC03), not BASE.
- Requirements R9-n3: the Bandit policy review date is 2026-12-06 for every row; a merge after that date needs a policy review first.

## Round 10 (second Codex review and delta review, head e3f97788)

After round 9 a second Codex review of PR 241 found two P2 problems, fixed in `bbcb7fcf` and `a3155093` with the PR in Draft:

- Codex P2 (review comment 4759585369): content-baseline reuse (`requireTrust: false`) could not read the restaged record of an owner-merge violation, because the owner check threw first. A trust-free reader now falls back to record authentication on the typed owner violation; production still requires owner trust (`bbcb7fcf`, made typed in `3bc8b4bb`).
- Codex P2 (review comment 4759585357): the plain output manifest is taken before the Color rendition, so a staged head or carried record could be reused for a different Color rendition. Staged-head and carried reuse now also require identical Color rendition inputs (`a3155093`; the list was corrected in rounds 10, 10b and 11).

The four reviewers' agent IDs for this round were not kept in this record.

| Role | Verdict | Report |
| --- | --- | --- |
| Requirements & Acceptance Reviewer | pass: 0 blocking, 0 major, 2 minor, 3 nits | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10/requirements.md) |
| Code Reviewer | changes required: F1 Medium (the rendition input list left out files the rendition reads), 4 Low, 1 nit | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10/code.md) |
| White-box QA | changes required (tests only): mutants M2, M5, M6, M7 of the typed owner violation survived | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10/whitebox.md) |
| Exploratory / Interaction QA | acceptable: 3 Low, 1 Info | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10/exploratory.md) |

Applied in `3bc8b4bb` and `4476e688`: the input list followed transitive requires (Code F1); a rendition-only restage names its own cause (R10-m2, EX10-1); `ownerMerge` and the trust-free fallback match the typed code with tests (Code F2, F3; White-box F-1 to F-3); the guide and the RESIDUAL gate list the rendition-input restages (R10-m1, EX10-3).

## Round 10b (delta review, head d13c10fe)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | ad8f918d38708f3f2 | changes required: 0 blocking, 1 major, 2 minor, 3 nits | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10b/requirements.md) |
| Code Reviewer | a4a7ba140f437d833 | accept: N1 Medium (owner cost), 2 Low, 1 nit | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10b/code.md) |
| White-box QA | a687e957f49d6b174 | accept with minor test gaps: 35 of 46 mutants killed | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10b/whitebox.md) |
| Exploratory / Interaction QA | acad13ea1e3ca7b35 | acceptable: 1 Medium (owner decision), 2 Low, 1 Info | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round10b/exploratory.md) |

All four found the same problem (R10b-M1, Code N1, White-box I-3, EX10b-1): the static closure had 110 files, because it followed lazy requires the rendition never runs (`tools/quality/test-profiles.json`, the restage and admission modules). About three of four equal-output tooling merges would have restaged, against D-7. Applied in `74c7fe76`: the list is now the modules the rendition runs with their load-time dependencies, taken in a fresh node process, plus the effect styles, the retained manifest and `tools/staging/review-flow.cjs` (21 files). A new test traces a real Color rendition. A failure to list the inputs counts as different (Code N3, EX10b-2). Added tests for White-box F-1 (L against M), L-1, L-2 and L-4. The AC04 `automated_scope` stays within the runner's 4000-character bound (`f385d39c`), so R10-n1 is carried by the plan's deviation list instead.

## Round 11 (delta review, head 496a053d)

| Role | Agent | Verdict | Report |
| --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | a10d038bb32a37fcc | no blocking: 0 major, 3 minor, 3 nits; ready to leave Draft once the record lands | [requirements.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round11/requirements.md) |
| Code Reviewer | ae32bf55bd88fd331 | accept: 3 Low, 2 nits | [code.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round11/code.md) |
| White-box QA | ae84c71b9acd9da8f | accept with minor test gaps: 27 of 42 mutants killed; dropping any listed file fails the traced test | [whitebox.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round11/whitebox.md) |
| Exploratory / Interaction QA | ae3cc1a3338f2e1a5 | acceptable: 2 Low, 2 Info | [exploratory.md](https://github.com/oborskyivitalii/oborskyivitalii/blob/aef96a5da53b99c881f992551a851f47a0d52d61/review/issue-221/ac04b-round11/exploratory.md) |

Applied afterwards in `c8e916d3` (not re-reviewed):

- R11-m1, Code R11-1, White-box L-2: the traced test records reads from process start, so startup data such as `budgets.json` is checked; review-flow's own load-time modules may be read but none of their named functions may run. Following those modules instead would have doubled the extra restages (17 instead of 8 of 132 commits), so they stay out. The guide and plan name what the test cannot see.
- White-box L-1: a plain drift no longer lists the rendition inputs (tested).
- EX11-1: a listing or git failure is logged in the decide output; the cause text stays the same.
- Code R11-2, R11-n3: the `tests/main-restage.test.cjs` profile row runs when a rendition input changes.
- R11-n1, EX11-2, Code R11-5: guide wording and the RESIDUAL sentence grammar. R11-n2, EX11-3: the plan figures are recomputed at 26afbf03 (32 of 132 commits touch the list, 8 of them no `site/` file).
- R10b-m1, R10b-m2: the PR body and the Codex thread replies are updated with this record.

Accepted, not changed (for RESIDUAL or a follow-up):

- Code N2 and R11-3, White-box I-4: the list comes from the controller checkout, not from each compared commit (stated in the guide).
- Code R11-4, White-box I-1 and I-2: the lister's exit-status and non-empty assertions are untested; any failure there still counts as different.
- EX10b-4: when L's plain output also differs, the cause says drift and not why the staged head was refused.
- EX11-4: one combined suite run showed one failure that did not reproduce; no log was kept.
