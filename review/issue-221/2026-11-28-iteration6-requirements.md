# Issue 221 / PR 222: Requirements & Acceptance review, round 6 (narrow delta)

## 1. Verdict, identities and limits

**Verdict: changes required. No new blocker in my area.** F5-01, F5-03, F5-04, F5-06 and F5-07 hold at this head, and F5-05 holds for the policy part. F5-02 and F5-08 are still open by design. Ready is blocked only by the post-round items in section 6. None of them is an owner gate.

Two new points affect what must be written next:
- **Base moved.** The branch merged main at `7663edf4`, so the merge-base and PR base are now `14b73ac0`, not `2fee1a33`. The guide record's `base_sha` must be `14b73ac0`. My round-5 section 7 said `2fee1a33`, which was correct then and is wrong now.
- **Margin sentence stale.** The record's margin sentence ("sits at the bound … 27 bytes at `b8d19784`") no longer describes the tree. The measured margin at head is **62,263 bytes**. The packet's "about 67 KB" does not match the head either.

- Role: Requirements & Acceptance Reviewer. Fresh nonauthor execution, correction phase, round 6.
- Candidate: head `9639975da39399036b719226d1e3f4b70268da85`. Live PR head matches; Draft; `mergeable_state: blocked`; clean tree `d36131f3`. Merge-base and `origin/main` are `14b73ac095b411bdee281182f84e8cbe9399efa2`.
- Delta `b8d19784..9639975d`: 4 commits.
  - `7663edf4` merges main (PR #223, issue 219).
  - `0750206d` pins the requirements reviews.
  - `efb6337a` applies the round-5 findings.
  - `9639975d` reverts a 3-line comment in `tools/check_ri_ci.py`; the net diff against base for that file is empty.
- Prompts read at head: `agents/reviewers/README.md`, `agents/reviewers/requirements-acceptance.md`, AGENTS.md and CONTRIBUTING.md.
- Inputs read: policy `.github/acceptance/issue-221.json` (sha256 `207b60e8…`), the review-rounds record, REVIEW-TEMPLATE, REPOSITORY-WORKFLOW, the delta of the SITE-* guides, the `generated-checksums.cjs` delta and its test, and `check_ri_ci.py` guide-review.
- Live GitHub reads (REST, read-only):
  - Issue #221: `updated_at` 2026-11-28T16:41:33Z, unchanged since round 5. The only comment is the Linear linkback.
  - PR #222: `updated_at` 20:36:51Z. The body still has the iteration-1 text.
- Executed (no writes to the checkout):
  - `issue_acceptance.py run --require-clean`: exit 0 in 72 s, `source_dirty: false`, commit `9639975d`, tree `d36131f3`, policy `207b60e8…`, errors none. AC01, AC03 and AC06 are automated-pass. AC02, AC04 and AC05 are manual-only-pending. Pending gates: CI-RUN, CONTROL, ENV-PROTECTION, FIRST-RELEASE, REPRO, REVIEW, RULESET, TRUST and VIOLATION. Not ready for closure. The report is at `/tmp/acc6/acc-r6.json`.
  - RI `capacity`: `hash_total_bytes` 264,937,737 of 265,000,000, so the **margin is 62,263 B**. `text_file_bytes` margin is 218 B (`secrets-reviewed.json`, unchanged).
  - RI `verify`: fresh. `check_ri_ci.py verify`: pass, digest `454d05fb…`.
  - `check_ri_ci.py --base-sha 14b73ac0… --head-sha 9639975d… guide-scope`: review-required, **24 paths**, `scope_sha256 412c6f272b77798b1b7b5d5fac4fb93eb30822b149e49ab417ba3b67bd1fcc00`. `guide-review` fails with "Add a current review…", which is expected because F4-01 is still open.
  - Blob comparisons of the five removed reports. Ancestry and remote reachability of `06289f6e`.
  - `protectedOutputPath` probes.
  - `collectGuideChecksumFields` at head: it proves the merged records of issues 199, 211, 213 and 219.
  - A mechanical step count in the five AC06 guides.
- Not observed: hosted runs, the ruleset, environments, the project thread, and whether F4-07 reached the owner.
- Exposure: the packet named the author's dispositions (for example "about 67 KB"). I treated them as claims and checked each one. I did not open any round-6 peer output or any dispositions file.

## 2. Confirmation of the F5 dispositions

| ID | Claimed | Verified at 9639975d |
| --- | --- | --- |
| F5-01 | Reports removed, pinned at `06289f6e`, paths dropped, margin corrected, about 67 KB | **Confirmed for the removal and pins; margin figure not confirmed.**<br>- All five blobs at `7663edf4` equal those at `06289f6e`: preflight `f3d7ac56`, delta `dac9fa26`, delta2 `cf592c6e`, delta3 `3520ae65`, delta4 `9ce5b395`.<br>- `06289f6e` is an ancestor of head and is contained in `origin/work/issue-221-simplify-delivery`.<br>- The five `repository-paths.json` entries are gone, and no other tracked reference remains.<br>- The measured margin is **62,263 B**, enough for the guide record (about 2–3 KB) and the round rows.<br>- The corrected sentence is accurate only as a dated statement about `b8d19784`. As a description of the tree it is now false ("sits at the bound"). See F6-01. |
| F5-02 | Not done | **Open.** The record still lacks:<br>- per-execution identity and launch parameters;<br>- the documented isolation basis of the runner;<br>- the Intent/Decisions/Acceptance evidence/Issue-synopsis sections;<br>- the round-5 (and round-6) rows;<br>- the issue anchor;<br>- where F4-07 was reported.<br>It also gains F6-02 (stale base). |
| F5-03 | ENV-PROTECTION, FIRST-RELEASE, AC05 intent | **Confirmed.** Self-review allowed and environment-only publish secrets are in ENV-PROTECTION. "With no dispatch", the approval (reviewer and time) and the tag are in FIRST-RELEASE. "Or AC04 restage" is in the intent. The supersession question is added to the AC05 open questions. |
| F5-04 | CONTRIBUTING, TRUST, AC05 gates | **Confirmed.** CONTRIBUTING L96–101 now says "or approve, reject or review pending deployments", and the token sentence covers deployment approval and the environment. TRUST covers the "owner's own production deployment approval". AC05 gates include TRUST. CONTRIBUTING, AGENTS L83–84 and the policy agree. |
| F5-05 | AC06 sentence | **Policy part confirmed; issue part open.** AC06 `automated_scope` carries "Scope decision 2026-11-28 … (generated-checksums.cjs) … Local navigation checks run its quality-sources test".<br>- I checked the claim: `navigation.yml` L44 runs `tests/quality-sources.test.cjs` with `fetch-depth: 0`, and BASIC also runs it (`source-test-worker.cjs` L31).<br>- The new test skips when `2fee1a33^2` is absent; `node-basic` fails on any skip, so a shallow checkout cannot pass silently.<br>- SITE-RELEASE-GATES L240–242 documents the behaviour. At head the mechanism proves the newly merged issue-219 record.<br>- Still required: the dated scope decision in the issue, and the CONTROL line in the PR body. |
| F5-06 | "PR and issue" | **Confirmed.** |
| F5-07 | Example row | **Confirmed.** The row adds "a hosted-test toolchain lock (`tools/quality/toolchain/**`) keeps staging". The probe matches: `tools/quality/toolchain/package-lock.json` → `oracle`, and `tools/publishing/toolchain/package-lock.json` → null.<br>The last row was also rewritten. "When the PR changes the Change admission workflow it is an unknown-path row" is correct (`unknownOutputPath`). "A change only to this guide or its checker, with equal public output, takes the repository route" is correct for `tools/check_ri_ci.py` and the guide (both null). It has one ambiguity, F6-03. |
| F5-08 | Not done | **Open.** No base count is recorded in the policy, the record or the issue. See section 5 for what must be recorded. |

## 3. New findings

| ID | Severity | Evidence | Implication and treatment |
| --- | --- | --- | --- |
| F6-01 | minor (part of the record fix) | Record L15–17: "the repository sits at the Repository Intelligence total hash bound (265,000,000 bytes; 27 bytes of margin at `b8d19784`)". `capacity` at head gives a margin of 62,263 B; the advisory says headroom is below 10,000,000. | The reader is told the tree is at the bound when it is not. The bound is still an owner problem (F4-07), because 62 KB is small. **Treatment:** keep the dated 27-byte fact. Add the measured margin at the **final** head, after the guide record and round rows are committed (re-run `capacity` last). Replace "reported to the owner" with where it was reported, or open an issue for it (F5-02e). |
| F6-02 | minor-major (record and guide-record correctness) | Record L7 says "base `2fee1a33…`". Branch commit `7663edf4` merged main, so the merge-base and `origin/main` are `14b73ac0`. `check_ri_ci.py` `pull_request_guide_review` passes the event's `base.sha` (L739), and `guide_review` compares `base_sha` exactly (L685–689). Scope against `14b73ac0` has 24 paths and digest `412c6f27…`. | A guide record written with `2fee1a33` fails the hosted check. The record misstates the diff that rounds 5 and 6 reviewed. **Treatment:**<br>- The record header names the main merge `7663edf4` (PR #223) and the base `14b73ac0` from round 6.<br>- Guide record: `base_sha` = `14b73ac0…`. Recompute `paths`/`scope_sha256` at the final head.<br>- If main advances again before merge, the guide record must be re-bound, and the round notes must say so. |
| F6-03 | nit (REPOSITORY-WORKFLOW, optional) | The last example row says "A change only to this guide or its checker … takes the repository route". `tools/check_ri_ci.py` → null. But `tools/quality/generated-checksums.cjs` → `oracle`, and it now also proves guide records (SITE-RELEASE-GATES L240). | A reader may count it as "its checker" and expect no staging. **Treatment:** write "its checker (`tools/check_ri_ci.py`)". Edit this only before the round-6 Code guide judgment, because the guide's content is what that judgment and the record vouch for. Otherwise leave it as it is. |

**Counts:**
- New findings: 0 blockers, 1 minor-major (F6-02), 1 minor (F6-01), 1 nit (F6-03).
- Carried open: F5-02 and F5-08 (record), the issue part of F5-05, F4-01 (guide record) and F4-02 (PR body and issue).

## 4. AC status at 9639975d

| AC | Status | Automated | Remaining gates / work |
| --- | --- | --- | --- |
| AC01 | Implementation meets the route table; not tickable | ROUTE, OUTPUT pass | REVIEW, CI-RUN, REPRO; the issue's dated AC01 notes |
| AC02 | later | — | Not implemented; carry F4-11 |
| AC03 | Met in substance; not tickable | ADMISSION pass | REVIEW, CI-RUN, CONTROL, TRUST, VIOLATION |
| AC04 | later (merge-base binding only) | — | RULESET; implementation |
| AC05 | later; the policy matches the maintainer decision | — | ENV-PROTECTION, FIRST-RELEASE, REVIEW, TRUST; the decision must be recorded in the issue |
| AC06 | Automated subset passes; the guide part is not acceptable yet | BASIC, RI-CI, STYLE pass | REVIEW plus the guide record (F4-01); the R19 count (F5-08); the issue scope decision (F5-05) |

All issue checkboxes stay unticked.

## 5. Required remaining contents

Order:
1. Optionally fix F6-03.
2. Round-6 Code Reviewer judges the guides at the final head.
3. Write the guide record. Add the record rows and sections. Run RI build/verify. Recompute the scope and capacity last.
4. Update the PR body.
5. Update the issue.

**Guide record `review/issue-221/workflow-guide-evidence.json`** (exact key set):
- `base_sha`: `14b73ac095b411bdee281182f84e8cbe9399efa2`. Not `2fee1a33` (F6-02).
- `paths`, `scope_sha256`: exactly what `check_ri_ci.py --base-sha 14b73ac0… --head-sha <final head> guide-scope` prints, recomputed after the record's own RI and `repository-paths.json` entries are in place. Today that is 24 paths, digest `412c6f27…`.
- `disposition`: `updated`.
- `sections`: "Delivery routes and controls" and "Keeping this guide current". Add "Agents and orchestration" only if the reviewer judges it affected.
- `rationale` (8 or more specific words) covers:
  - the route table and digest waiver;
  - automatic Change admission with no `reviewed_sha`;
  - owner merge (and Approve) as trust decisions, with the TRUST caveat;
  - the merge-base binding;
  - the corrected example rows, including the toolchain lock and the Change admission workflow;
  - that SITE-STAGING, SITE-CHECK-PROFILES and SITE-RELEASE-GATES describe the merged-record checksum proof;
  - that the AC02, AC04 and AC05 guides follow their implementation.
- `reviewer_execution`: the round-6 Code Reviewer execution (handle, reviewed head, verdict and sections), the record path `review/issue-221/2026-11-28-review-rounds.md`, and its round-6 row with a pinned report link.

**Review-rounds record:** it must still contain:
1. **(F5-02a)** A per-execution table, one row per role and round 1–6: role, agent/task handle, launch parameters actually requested (fork/no-fork, model, effort), and reviewed head.
2. **(F5-02b)** One sentence citing the runner's documented subagent context semantics (no conversation inheritance) as the isolation basis. Memory isolation may stay "cannot be proven".
3. **(F5-02c)** Short template sections:
   - **Intent and acceptance:** AC01–AC06, with links to the dated decisions.
   - **Decisions**, each dated 2026-11-28:
     - AC05 automatic production plus Approve;
     - the TRUST scope extended to deployment approval;
     - the F5-05 scope decision (merged guide records proved as checksums).
   - **Acceptance evidence:** the round-6 policy run (commit, tree, policy sha, AC results, the 9 pending gates).
   - **Issue synopsis:** the anchor text and its link.
4. **(F6-02)** The header base updated: the main merge `7663edf4` (PR #223) and base `14b73ac0` from round 6. Rounds 5 and 6 rows with heads `b8d19784` and `9639975d` (or the final head), pinned first-result links, verdicts and a dispositions table for F5 and F6. The `repository-paths.json` purpose updated from "rounds 1-4".
5. **(F6-01)** The measured RI margin at the final head. Where F4-07 was reported, or an issue link.
6. **(F5-08)** The R19 baseline. The counting rule must be stated, because the AC says "numbered owner steps".
   - A mechanical count of numbered list items at `2fee1a33` is SITE-STAGING 20, SITE-PRODUCTION 11, SITE-RELEASE-GATES 4, SITE-CHECK-PROFILES 0 and REPOSITORY-WORKFLOW 0, which is 35 in total.
   - The count is identical at `14b73ac0` (main changed only `guides/DEV-ENVIRONMENT.md`) and unchanged at head.
   - List items are not all owner steps. The record must give a per-guide count of owner-action steps under the stated rule at the exact SHA, and note that AC06 needs after < before. That is not expected until AC02, AC04 and AC05 are implemented.
7. **(F5-02d)** The issue anchor's actual URL, after the issue comment exists.

**PR body** (unchanged requirements from round 5, with these corrections):
- head, tree and policy result as in section 1, with all 9 pending gates named;
- per-AC rows;
- AC04 is "merge-base binding only";
- AC05 is "not implemented; maintainer decision automatic plus Approve; ENV-PROTECTION, FIRST-RELEASE, TRUST";
- the four-role table for rounds 1–6, with pinned links and verdicts;
- the guide record with base `14b73ac0` and its digest;
- under CONTROL: the routing and admission changes, the concurrency group, the owner-trigger filter and the merged-guide-record checksum proof (a change to the secret-scanning exemption);
- TRUST (merge **and** deployment approval) and VIOLATION stated plainly;
- the main merge `7663edf4`;
- the RI margin (F6-01 and F4-07);
- the local checks actually run, and hosted runs stated as not observed;
- `Refs #221`.

**Issue #221 update** (append; do not rewrite intent):
1. **Linked execution:** the PR #222 URL and the implementation commits, including `0750206d`, `efb6337a`, `9639975d` and the merge `7663edf4`.
2. **Dated anchor** "Implementation 2026-11-28 (PR #222, rounds 1–6)": a short outcome per round and a commit-pinned link to the record at the final head.
3. **Maintainer decision 2026-11-28: automatic production plus one Approve button.** It replaces the AC05 proposal and options (a)/(b)/(c) (issue L102–113) and the "behind a repository variable" plan step (L131). It must:
   - list the open questions (the environment versus recovery, the rights binding, the kill switch, supersession of a waiting run);
   - name ENV-PROTECTION and FIRST-RELEASE (replacing OWNER), plus TRUST;
   - state that agents never review deployments (AGENTS and CONTRIBUTING).
4. **Scope decision 2026-11-28: merged workflow guide records are proved as checksums at their tested merge head** (`tools/quality/generated-checksums.cjs` and its quality-sources test). It must:
   - give the reason: it removes the per-PR ledger-row loop shown by PR 220 `eda69207`;
   - mark it as a secret-scanning-exemption change covered by CONTROL;
   - map it to AC06 and BASIC.
5. **Dated AC notes:**
   - AC01: comparison-less callers keep the selector route; REPRO may be an automated test; CI-RUN and REPRO record SHAs and run IDs.
   - AC03: the VIOLATION gate; TRUST extended to deployment approval.
   - AC02: carry F4-11.
6. **Pinned links:** replace the path references at L137 and L145 (the preflight, delta, delta2 and delta3 paths, and delta4 by implication) with the `06289f6e` permalinks.
7. **Completion evidence table** (AC → check → result → exact source) with the round-6 policy run. All checkboxes stay unticked.
8. **The R19 baseline** (F5-08), or a link to the record section that holds it.

## 6. What still blocks Ready (none are owner gates)

- The round-6 Code Reviewer's guide judgment at the final head, then the guide record (F4-01, with base `14b73ac0`, F6-02).
- The record completion: F5-02 (a)–(d), F6-01, F6-02 and F5-08.
- The PR body and the issue update (F4-02, including the issue part of F5-05 and the pinned links).
- A fresh affected re-review of those record and issue edits, if they change meaning beyond verbatim receipts.

**Owner gates (they do not block Ready; they block merge, closure or AC acceptance):**
- TRUST (merge and deployment approval);
- CONTROL;
- the merge itself;
- RULESET;
- ENV-PROTECTION;
- FIRST-RELEASE (the first production run);
- the CI-RUN, REPRO and VIOLATION observations;
- the RI bound policy (F4-07).

## 7. Trace (intent → AC → check or gate → observed)

| Intent | AC | Check / gate | Observed at 9639975d |
| --- | --- | --- | --- |
| Staging only when output changes; fail closed | AC01 | ROUTE, OUTPUT; REVIEW, CI-RUN, REPRO | local pass; hosted not observed |
| No manual staging trigger | AC02 | — | later |
| Automatic admission; owner merge is the trust decision | AC03 | ADMISSION; REVIEW, CI-RUN, CONTROL, TRUST, VIOLATION | local pass |
| Strict off and restage | AC04 | RULESET | later |
| Automatic production plus Approve | AC05 | ENV-PROTECTION, FIRST-RELEASE, REVIEW, TRUST | later; the decision is not yet in the issue |
| Guides accurate; harness simplified | AC06 | BASIC, RI-CI, STYLE; REVIEW plus the guide record | automated pass; guide record absent; RI margin 62,263 B; R19 baseline not recorded |

## 8. Correction scope

- Rechecked: the policy, CONTRIBUTING, REPOSITORY-WORKFLOW, the record, the pins, capacity, the guide scope at the new base, the checksum test and its routing, and the guide-record base semantics.
- Reused without re-reading: the round-5 judgments on the AC05 intent structure and the AGENTS rule. Their bytes changed only by the F5-03 and F5-04 additions I verified.
- Not rechecked: the merged PR #223 content beyond its effect on the guide scope and the checksum proof. Code-level admission changes (`delivery-admission*.cjs`) belong to the Code and White-box roles.
