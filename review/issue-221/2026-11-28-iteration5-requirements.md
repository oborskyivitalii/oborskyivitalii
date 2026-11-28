# Issue 221 / PR 222: Requirements & Acceptance review, round 5 (narrow delta)

## 1. Verdict, identities and limits

**Verdict: changes required.** The round-4 corrections in my area mostly hold. The AC05 rewrite correctly records the maintainer's direction, and the new AGENTS rule is right. The review-rounds record is now a real record: it links byte-identical first results pinned to commits.

One new problem, which is not an owner gate, blocks Ready:
- **F5-01:** the RI total hash bound has **27 bytes** of margin at head, not "about 20 KB" as the record says. The guide record (F4-01), which is still to be written, cannot be committed without first freeing bytes in this PR.

The other open items are text and record fixes.

- Role: Requirements & Acceptance Reviewer. Fresh nonauthor execution, correction phase, round 5.
- Candidate: PR #222 head `b8d197843296d3497d73e9786bfcaa5b9ae281a9`. Live head matches; Draft; clean tree. Base and merge-base `2fee1a33`. Delta `5503e527..b8d19784`: 8 commits, 21 files. Nothing in the checkout was modified.
- Prompts read at head: `agents/reviewers/README.md`, `agents/reviewers/requirements-acceptance.md`, `AGENTS.md` (99 lines).
- Inputs read:
  - policy `.github/acceptance/issue-221.json` (sha256 `d5651103…`);
  - `review/issue-221/2026-11-28-review-rounds.md`;
  - REVIEW-TEMPLATE;
  - issue #221 body and comments, read live (`updated_at` 2026-11-28T16:41:33Z; the only comment is the Linear linkback);
  - PR #222 body, read live (`updated_at` 19:56:23Z);
  - my own prior report `/tmp/review-out/iter4/requirements.md`.
- Executed:
  - `issue_acceptance.py run … --report /tmp/acc-r5.json`: exit 0 in 73 s, `source_dirty: false`, tree `d27e5f92`. AC01, AC03 and AC06 are automated-pass. AC02, AC04 and AC05 are manual-only-pending. Pending gates: REVIEW, CI-RUN, CONTROL, RULESET, TRUST, VIOLATION, REPRO, ENV-PROTECTION and FIRST-RELEASE. Errors: none. Not ready for closure.
  - `check_ri_ci.py guide-scope 2fee1a33..b8d19784`: review-required, **23 paths** (now including `tools/quality/generated-checksums.cjs`), `scope_sha256 2e78c345328768831c26711466b11e300938903e08efa64ddd2253a21706d622`.
  - `guide-review` over the same range: fails with "Add a current review…". This is expected, because F4-01 is open by design.
  - `repository_intelligence.py capacity` (F5-01).
  - `protectedOutputPath` probes (F5-07).
  - Blob comparisons of the pinned reports. Ancestry and remote reachability of `06289f6e` and `a6cd1246`.
  - Reading of the secret-ledger history (`eda69207`).
- Not observed: hosted runs, the ruleset, environments and variables.
- **Exposure:**
  - The packet stated the author's rationale for the checksum change ("removes a loop…"). I treated it as a claim and checked it (section 6).
  - For the four iteration-4 peer reports I compared sha256 only, without reading their content.
  - I did not open `/tmp/review-out/iter4/dispositions.md` or any round-5 peer output.

## 2. AC verdicts at b8d19784

| AC | Verdict | Basis |
| --- | --- | --- |
| AC01 | Implementation meets the route table; not tickable (REVIEW, CI-RUN, REPRO open) | ROUTE and OUTPUT pass. "Loads directly" plus the dated comparison-less caller note fix F4-08 and F4-09. The REPRO and CI-RUN wording fixes F4-10. |
| AC02 | later | Unchanged. F4-11 is carried in the record only. |
| AC03 | Substantially met; not tickable (REVIEW, CI-RUN, CONTROL, TRUST, VIOLATION) | VIOLATION now says "PR and the issue". `automated_scope` still says "PR or issue" (F5-06). TRUST covers merge only (F5-04). |
| AC04 | later | RULESET preconditions are unchanged and correct. |
| AC05 | later; **intent now matches the maintainer decision in direction** | The new intent, the open questions and ENV-PROTECTION/FIRST-RELEASE are adequate as placeholders, with gaps listed in section 5 (F5-03, F5-04). The issue text still shows the old proposal and the a/b/c options (part of F4-02). |
| AC06 | Automated subset passes; guide part **not acceptable yet** | No guide record (F4-01, intentionally open). F5-01 blocks writing it. The checksum change is not mapped (F5-05). R19 is still unmapped (F4-12). |

## 3. Findings

| ID | Severity | Evidence | Implication and treatment |
| --- | --- | --- | --- |
| F5-01 | **major; blocks Ready (author-actionable, not an owner gate)** | `capacity` at head: `hash_total_bytes` 264,999,973 / 265,000,000, a **margin of 27 bytes**. At round 4 the margin was 18,455 bytes; the 13,758-byte review-rounds record plus code and tests used it up. `text_file_bytes` margin is 218 bytes, unchanged. The record says "the repository sits about 20 KB under" the bound. That is false. | The guide record (the issue-219 one is 2,175 bytes), the round-5 row in the record and any further text will make RI `build` fail. F4-01 cannot be completed as things stand. **Treatment (zero-loss, inside this PR):** the five in-tree Requirements reports (`2026-11-28-requirements-preflight.md`, `-delta.md` and `-delta2/3/4.md`, 75,944 bytes) have blobs identical at `06289f6e` and `a6cd1246`, both ancestors of head and on `origin`. Replace them with commit-pinned links in the record, exactly as was done for rounds 1–4, and drop their `repository-paths.json` entries. Do this **before** the guide record, because `repository-paths.json` is in the guide scope. Correct the "about 20 KB" sentence to the measured margin. The issue body references those paths by name, so the issue update must switch to pinned links. The bound itself remains the owner problem F4-07. |
| F5-02 | minor-major; part of the record fix, blocks Ready | The record header is now present and the first results are byte-identical. I verified round 4: requirements `7b5f335f…`, code `f60bb74f…`, whitebox `b2744f15…` and exploratory `59665b17…` equal the `/tmp/review-out/iter4` outputs; rounds 1–3 were verified in round 4. Missing:<br>(a) a per-execution identity for each role and round (task handle or agent ID), plus the actually requested launch parameters. The contract requires these per execution ("Identity", "Launch"). One generic sentence does not supply them.<br>(b) The conversation-isolation basis: the README requires "documented and verified equivalent no-conversation-inheritance semantics" for a runner other than `spawn_agent`. The record states the absence of a fork, not the runner's documented semantics. Only memory isolation is allowed to remain "cannot be proven".<br>(c) The template sections Intent and acceptance, Decisions, Acceptance evidence and Issue synopsis. Decisions should hold the AC05 maintainer decision, the TRUST status and the F5-05 scope decision.<br>(d) The anchor "2026-11-28 implementation comment" does not exist yet.<br>(e) "F4-07 reported to the owner" cannot be verified: there is no issue, and the project thread is not visible to me. | **AGENTS step 10:** the record part is met in substance: a versioned file, the template header and exact links to the first results. The step is not complete until (a)–(c) are added and the issue anchor exists (d). **Treatment:** add a compact execution column (role, round, handle, head) and one line citing the runner's subagent context semantics. Add short Decisions and Issue-synopsis sections. Pay for the bytes with F5-01. Add the round-5 row after the round. Say where F4-07 was reported, or open an issue for it. |
| F5-03 | minor (AC05, later; fix the gate text now) | ENV-PROTECTION lists required reviewer, main only, no admin bypass and no wait timer. It omits **self-review allowed** ("Prevent self-review" off). The run is triggered by the owner's own merge, so with prevention on the owner could never press Approve. It also does not require that the publish secrets be **environment** secrets of that environment; a repository secret would make the approval gate bypassable. FIRST-RELEASE does not say "with no dispatch". It records neither the approval itself (reviewer, time) nor the tag. The intent names only "an accepted merge" and omits the AC04 restage trigger. | Without these, ENV-PROTECTION can be "satisfied" with settings that defeat "one Approve click", or with an Approve that protects nothing. **Treatment:**<br>- ENV-PROTECTION: "…self-review allowed, production publish secrets stored only as secrets of this environment…".<br>- FIRST-RELEASE: "…reaches the waiting state with no dispatch… record the run ID, the approval (reviewer and time), the released SHA and the tag".<br>- Intent: "after an accepted merge or AC04 restage". |
| F5-04 | minor-major (trust; cheap, do before the guide record) | AGENTS L83–84 now says "Agents never merge, enable auto-merge or review deployments: owner merge and Approve are trust decisions." But:<br>(a) CONTRIBUTING L95–101, the protocol owner, still names only merge and auto-merge;<br>(b) the TRUST gate's residual risk covers only "the postmerge check / manual merge", although an Approve made with the owner's token is equally indistinguishable;<br>(c) AC05's gates do not include TRUST. | AGENTS and CONTRIBUTING diverge, and the owner's acceptance would not cover the second trust decision. **Treatment:**<br>- Add "or approve, reject or review pending deployments" to CONTRIBUTING, and extend its token sentence to approvals.<br>- Extend TRUST to "merge and production deployment approval".<br>- Add TRUST to the AC05 gates.<br>CONTRIBUTING and AGENTS are in the guide scope, so do this before the guide record. |
| F5-05 | minor-major; scope (resolve in the issue update) | `generated-checksums.cjs` now proves every `workflow-guide-evidence.json` already in main: it locates the first-parent merge that last changed the file, checks that the bytes equal the tested head, that `base_sha` is an ancestor of the first parent, and that `guide-review` passes. New test in `quality-sources.test.cjs`. This file is not in the issue's scope path list, and no AC or check names it. The loop is real: PR 220 needed `eda69207` to ledger the issue-213 record's hex in `secrets-publication.json`, and without this change PR 222 and every later PR would need the same, with the ledger rows themselves inside the guide scope. | **Judgment:** this is within issue 221's intent. The maintainer's complaint is that the per-PR procedure is too heavy, and this removes a recurring per-PR manual step that the guide-record mechanism creates. But it changes a secret-scanning exemption, which is a security control: `generated-checksums.cjs` classifies as the `oracle` protected group. It lies outside the listed paths and was not in any Requirements preflight. Under AGENTS rule 9 it **needs a dated scope decision appended to the issue**. It needs no new maintainer decision beyond CONTROL, because it does not alter the owner's trust decisions; the PR body must flag it under CONTROL. **Treatment:**<br>- Add a dated "Scope decision 2026-11-28" in the issue (text in section 7).<br>- Add one sentence to AC06 `automated_scope`, and either a named check ID for the new test or a statement that BASIC runs it.<br>- Make sure the round-5 Code and White-box roles review it (soundness of the merge-shape and ancestry checks, squash merges falling back to the ledger, and cost of one `guide-review` spawn per merged record). |
| F5-06 | minor (F4-05 residual) | AC03 `automated_scope`: "A visible PR **or** issue status…". The gate now says "PR and the issue". | Change it to "PR and issue". |
| F5-07 | nit (F4-04 residual) | REPOSITORY-WORKFLOW example row: "dependency locks whose effect the compared build sees take the repository route". Probes: `tools/publishing/toolchain/package-lock.json` → null (repository route); `tools/quality/toolchain/package-lock.json` → `oracle` (keeps staging). | Correct, but a reader can take it to cover all locks. Add: "a hosted-test toolchain lock (`tools/quality/toolchain/**`) keeps staging." Do this before the guide record if at all. |
| F5-08 | minor (F4-12 carried) | The R19 base count is still not recorded, and no policy text names it. | Record the numbered owner-step count of the five guides at `2fee1a33` now, in the record or the issue. Map it in AC06 when the guide pass happens. |

**Counts:** 0 blockers. 1 major that blocks Ready (F5-01). 3 minor-major (F5-02 and F5-05 must be resolved by the record and issue updates; F5-04 is cheap and ordered before the guide record). 3 minor (F5-03, F5-06, F5-08). 1 nit (F5-07). Carried and intentionally open: F4-01 and F4-02.

## 4. Disposition verification (F4-01 to F4-13)

| Item | Author's disposition | Verified at b8d19784 |
| --- | --- | --- |
| F4-01 guide record | Open, written after round 5 | **Accurate.** The scope is now 23 paths, `2e78c345…`, and is still moving. **Blocked by F5-01** until bytes are freed. |
| F4-02 PR body and issue | Open, after round 5 | **Accurate.** The PR body still says "iteration 1", "run at `6b1fd63f`" and AC04 "automated-pass". The issue is unchanged since 16:41Z. |
| F4-03 record | Fixed | **Mostly.** Template header, pinned first results (round-4 blobs equal the reviewer outputs), and the false statements removed. Residuals: F5-02 (per-execution identity, isolation basis, template sections, anchor) and a new false margin statement (F5-01). |
| F4-04 REPOSITORY-WORKFLOW row | Fixed | **Yes.** Now correct: the Change admission workflow is an unknown-path row; delivery code, non-hosted test rows and the RI/CI map take the repository route with equal output. The diagram now separates row 4. Nit F5-07. |
| F4-05 VIOLATION wording | Fixed | **Gate yes.** AC03 `automated_scope` not changed (F5-06). |
| F4-06 AC05 decision | Recorded in the policy and AGENTS | **Partly.** The policy and AGENTS are done. The issue has no dated decision, and its AC05 still shows options a/b/c with option (a) manual. CONTRIBUTING and TRUST are not extended (F5-04). Gate gaps in F5-03. |
| F4-07 RI bound | Reported to the owner | **Not verifiable.** It is now acute: 27 bytes (F5-01). |
| F4-08 "directly" | Fixed | **Yes.** |
| F4-09 comparison-less callers | Fixed | **Yes.** Dated note in AC01 scope; the `delivery-observation.cjs` comment is corrected. The issue AC01 text should carry the same dated note (issue update). |
| F4-10 REPRO / CI-RUN | Fixed | **Yes.** Both name the SHA and run IDs; REPRO allows "an automated test". The issue AC01 "Reproducibility: a test…" should get the dated note (issue update). |
| F4-11 AC02 re-dispatch | Open for AC02 | Acceptable. Carry it into the issue's AC02 text when AC02 starts. |
| F4-12 R19 | Open for AC06 | Acceptable, but record the base count now (F5-08). |
| F4-13 SITE-STAGING | Fixed | **Yes.** L189 adds the TRUST caveat; L273 is labelled "Historical procedure (before issue 221)". |

## 5. AC05 rewrite and the AGENTS rule: judgment

- **Intent:** this is a faithful rendering of "automatic plus an Approve button": one Approve click on a GitHub environment's required reviewer, and nothing else manual. Embedding the dated decision in the intent is acceptable, provided the issue records the decision (traceability is wrong-source until then). Add the AC04 restage trigger.
- **Open questions:** these are correctly separated from constraints and are the right three:
  - the environment, which currently also gates recovery and rollback;
  - how the rights acceptance binds to the Approve, which amends the issue's rights exclusion and needs a dated scope decision when resolved;
  - the kill switch.

  Add a fourth: how a newer merge supersedes a pending approval, and how the publish job proves its SHA is still current after approval.
- **ENV-PROTECTION and FIRST-RELEASE replacing OWNER:** this is correct in structure. OWNER bundled a rights choice, a variable and a first approval. The rights choice is now an open implementation question, and the variable is either a kill switch or dropped. The gates need the F5-03 additions: self-review allowed, environment-scoped secrets, no dispatch, and the approval and tag recorded. Keep REVIEW.
- **AGENTS rule:** correct and needed. "Review deployments" is GitHub's own term and covers both approve and reject. It must be mirrored in CONTRIBUTING, and the TRUST residual must extend to it (F5-04). Otherwise the owner's TRUST acceptance before the first merge will not cover the AC05 trust decision.

## 6. The checksum change (outside the original scope)

The author's claim checks out:
- Before the change, only a record changed in the PR was proved.
- The ledger history shows PR 220 adding rows for the issue-213 record (`eda69207`).
- The issue-219 record has no rows.
- So the next PR would need rows in `secrets-publication.json`, a file inside the guide scope, and therefore a guide record of its own.

The change is in the spirit of "simplify delivery", but it is a scope extension that touches a security control. It needs the dated scope decision and AC06 mapping described in F5-05, plus the round-5 Code and White-box judgment. It does not need its own owner decision; the CONTROL merge decision covers it, provided the PR body names it.

## 7. Required content of the post-round updates

Order: fix F5-01, F5-04, F5-06 and optionally F5-07 first. Then the round-5 Code Reviewer judges the guides at the final head. Then the guide record, then RI build/verify, and recompute the scope last. Then the PR body, then the issue.

**Guide record `review/issue-221/workflow-guide-evidence.json`** (exact key set enforced by `check_ri_ci.py`):
- `base_sha`: `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9`.
- `scope_sha256` and `paths`: exactly as `guide-scope 2fee1a33..<final head>` prints them at the head that contains everything except the record. Today that is 23 paths, but it will change. Recompute after the record's own RI catalog and `repository-paths.json` entries are in place.
- `disposition`: `updated` (REPOSITORY-WORKFLOW changed visibly).
- `sections`: the actual changed headings. At least "Delivery routes and controls" and "Keeping this guide current" (L120 and L139 changed). Add "Agents and orchestration" only if the reviewer judges it affected by the AGENTS merge and deploy rule.
- `rationale` (8 or more words, specific):
  - the route table and digest waiver;
  - automatic Change admission with no `reviewed_sha`;
  - owner merge as the trust decision, with the TRUST caveat;
  - the merge-base binding;
  - the corrected examples row;
  - that SITE-STAGING and SITE-CHECK-PROFILES describe these;
  - that merged guide records are proved at their tested merge head;
  - that AC02, AC04 and AC05 guides follow their implementation.
- `reviewer_execution`: the round-5 Code Reviewer execution (handle, reviewed head, verdict "guides accurate" with sections), plus the in-tree record `review/issue-221/2026-11-28-review-rounds.md` (round-5 row) and a pinned link to that report.

**PR body:** replace the iteration-1 text. It must contain:
- head SHA and tree;
- the policy result at that head (AC01, AC03 and AC06 automated-pass; AC02, AC04 and AC05 pending), with all 9 pending gates named;
- per-AC rows with the remaining gates;
- AC04 "merge-base binding only, not automated-pass";
- AC05 "not implemented; maintainer decision automatic plus Approve; ENV-PROTECTION and FIRST-RELEASE";
- the four-role table for rounds 1–5, each with a pinned report link and verdict, linking the record;
- the guide record and its scope digest;
- under CONTROL, the control changes the owner must accept:
  - the routing and admission changes;
  - the concurrency group;
  - the owner-trigger filter;
  - the checksum-proof extension (F5-05);
- the TRUST and VIOLATION gates stated plainly;
- the RI capacity problem (F5-01 and F4-07);
- local checks actually run, and the hosted-run status stated as not observed;
- `Refs #221`.

**Issue #221 update** (append; do not rewrite intent):
1. "Linked execution": the PR #222 URL and its implementation commits.
2. A dated anchor "Implementation 2026-11-28 (PR #222, rounds 1–5)", which the record's header already names. It needs a short outcome per round and a commit-pinned link to `2026-11-28-review-rounds.md` at the final head.
3. A dated **maintainer decision 2026-11-28: automatic production plus one Approve button**. It replaces the AC05 "pending the owner decision" proposal and options a/b/c, and drops option (a)'s manual comment trigger. It needs to:
   - list the open questions (environment versus recovery, rights binding, kill switch, supersession);
   - name ENV-PROTECTION and FIRST-RELEASE in place of OWNER;
   - state that agents never review deployments (AGENTS and CONTRIBUTING).
4. A dated **scope decision 2026-11-28: merged guide-evidence records are proved as checksums** at their tested merge head (`tools/quality/generated-checksums.cjs` and its test). It needs to:
   - give the reason (removes the per-PR ledger-row and new-record loop shown by PR 220 `eda69207`);
   - mark it as a change to the secret-scanning exemption, covered by CONTROL;
   - map it to AC06.
5. Dated AC notes:
   - AC01: comparison-less callers keep the selector route; REPRO may be replaced by an automated test; CI-RUN and REPRO record SHAs and run IDs.
   - AC03: VIOLATION is a gate; TRUST is extended to approvals, if F5-04 is adopted.
   - AC02: carry F4-11.
6. Replace the path references to the five Requirements reports with pinned links, if F5-01 removes them from the tree.
7. Completion evidence table: AC → check → result → exact source. Leave all checkboxes unticked, because every AC still has an open gate.
8. Record the R19 base count (F5-08).

## 8. Trace (intent → AC → check or gate → observed)

| Intent | AC | Check / gate | Observed at b8d19784 |
| --- | --- | --- | --- |
| Staging only when output changes; fail closed | AC01 | ROUTE, OUTPUT; REVIEW, CI-RUN, REPRO | local pass; hosted not observed |
| Automatic admission; owner merge is the trust decision | AC03 | ADMISSION; REVIEW, CI-RUN, CONTROL, TRUST, VIOLATION | local pass |
| No manual staging trigger | AC02 | later | — |
| Strict off and restage | AC04 | RULESET | later |
| Automatic production plus Approve | AC05 | ENV-PROTECTION, FIRST-RELEASE, REVIEW (TRUST to add) | later; decision not yet in the issue |
| Guides accurate; harness simplified | AC06 | BASIC, RI-CI, STYLE; REVIEW and guide record | automated pass; guide record absent; **RI margin 27 B** |

## 9. Next gate

Ready is blocked by the following, none of which is an owner gate:
- F5-01: free RI bytes;
- F5-04: CONTRIBUTING, TRUST and AC05 gate text;
- F5-06: one word;
- then the round-5 Code guide judgment, the guide record (F4-01), the record updates (F5-02), the PR body and the issue update (F4-02, including F5-05).

Owner gates do not block Ready: TRUST, CONTROL, RULESET, ENV-PROTECTION and FIRST-RELEASE, and the CI-RUN, REPRO and VIOLATION observations. The RI bound policy (F4-07) is also the owner's, but F5-01 can be solved inside this PR without it.
