# Issue 221 AC04 part 2: review rounds (PR 241)

Base main `6dbe29db` (merge of PR 239). Owner decisions D-1, D-2, D-4, D-7, the readers assignment (issue comment 7304245448) and merge-base binding.
Each role was a fresh general-purpose agent launched without the author's conversation,
given the repository, the diff range, its role file under agents/reviewers/ and the issue.
Round 1 results and the plan re-check reports are pinned at commit `88dd33ce`.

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
