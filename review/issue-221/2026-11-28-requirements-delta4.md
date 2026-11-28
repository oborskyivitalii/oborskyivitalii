# Requirements & Acceptance narrow delta review: issue #221 (v4 -> v5)

## 1. Verdict, identities and limits

**Verdict: READY (narrow).** M1, M2 and M3 are resolved. The delta adds no blocking or major defect. **AC01–AC04 are ready for implementation.** Four minors (P1–P4 below) should be fixed in the text or handled during implementation; none of them blocks. AC05 is still pending the owner's choice, which is not a defect.

| Item | Identity |
| --- | --- |
| Original intent | `/tmp/issue-221-body.md` |
| Previous revision | `/tmp/issue-221-v4.md` |
| Current revision | `/tmp/issue-221-v5.md` sha256 `563377c548443b06224183aecb5da39067e39f82da16cb87b66750d0c0c62439` (verified) |
| Review subject | `/tmp/review-out/requirements-delta3.md`: M1–M3 and its minor list |
| Base | `/tmp/rev-base` at `2fee1a3`, read-only |
| Prompts | `agents/reviewers/README.md`, `agents/reviewers/requirements-acceptance.md` |

Limits:
- The scope is the v4→v5 diff and the delta3 items only.
- I ran no tests and observed no live ruleset or App configuration.
- The launch was described as fresh with no inherited conversation. I cannot verify memory injection.

## 2. Status of the delta3 findings

| ID | Status | Evidence |
| --- | --- | --- |
| M1 | **Resolved** | AC04 now states the general rule: "every assertion that requires the PR head to contain current main, or the PR base to equal current main, is removed or rebased onto the merge-base". Every site it names exists at base:<br>- `admission.cjs` `verifyPR`: l.291, 293, 302, 303, 310, 316.<br>- `delivery-admission.cjs`: l.406-407, 421-422, 471-472, 517-518, and the `context.sha` uses at l.489/491.<br>The race checks are kept as merge-base consistency checks. The list is labelled "Known sites", so it is not claimed to be complete (see P1). |
| M2 | **Resolved** | Paragraph 1 is replaced by a reference to the table. The rows are ordered and the first match wins. The rows are exhaustive: row 1 catches any unknown path; otherwise the digests either differ or the build fails (row 2), or they are equal (rows 3–5). Rows 3–5 split on whether a protected path changed and whether a `site/**` path changed, which leaves no gap. The rows do not contradict each other: protected `site/rights.json` and the other protected `site/**` paths match row 3 before row 4. The prose now matches the table (unknown path → website). A fixture for every row, including the equal-digest `site/**` case, is required. |
| M3 | **Resolved** | AC02 and AC04 now remove `Staging admission` from `protect-main` through the owner ruleset edit. `Change admission` carries the staging verdict, including `inapplicable`. This is consistent with the issuer verifying the default-branch run (`latestStage` l.256ff, `stageReceipt` l.153ff). The forged-check fixture stays. "Every remaining required check keeps an owner" can now be checked. |
| delta3 minor: GUIDE_OWNERS over-reach | Resolved | Removed. `guides/**` and dotfiles are never protected, and AC03 handles guide review. |
| delta3 minor: N3 static check and residual | Resolved | A static check that `staging` jobs run only from default-branch events is added, and the owner's explicit acceptance of the residual is stated. |
| delta3 minor: N5 New-head wording | Resolved | It now points to the Re-dispatch rule. |
| delta3 minor: N7 comment edits | Resolved | The comment is bound by id and `updated_at`, and an edited comment is rejected. |
| delta3 minor: "only control" wording | Resolved | The table was rewritten. |
| delta3 minor: patched-controller residual | **Open (minor)** | "Controller ran from main at or after the merge-base" is unchanged, and no residual is noted. See P2. |

## 3. New or remaining minors (non-blocking)

| ID | Sev | AC | Evidence | Treatment |
| --- | --- | --- | --- | --- |
| P1 | Minor | AC04 | The general rule also covers current-main asserts that are not in the "Known sites" list:<br>- `admission.cjs` `publishMergeAdmission` (l.135-140: `merge_base_commit == main`, `behind_by == 0`)<br>- `verifyRepositoryPR` (l.344: `pr.base.sha == main`). This is the repository route.<br>- `finishChangeAdmission` (l.420-421)<br>- `delivery-admission.cjs` `stageIdentity` (l.601, 613)<br>- the `latestStage` `head_sha: base` filter and the `stageReceipt` `workflow_run.head_sha === base` check (l.256ff, l.172)<br>- the `routes` entry `['site-color-review.yml','Staging admission']` (l.19), which must follow the M3 rename. | Add these sites to the list. Make the "PR behind main is admitted" fixture cover the website, content and repository routes, so `verifyRepositoryPR` is exercised. |
| P2 | Minor | AC04 | A controller "at or after the merge-base" may predate a later controller-path fix. | Record this as a residual, or require the controller to be at or after the latest change to the controller paths. |
| P3 | Minor (pre-existing) | AC02 | The issuer verifies only the `workflow_run`/`workflow_dispatch` events, but `/stage` (an `issue_comment` event) remains as a retry (D05). Today's `latestStage` accepts `issue_comment`. As written, a `/stage` retry could never produce admissible staging. This fails closed, so it is not unsafe. | State that `/stage` dispatches `workflow_dispatch`, or add `issue_comment` with the owner-actor check. |
| P4 | Info | AC01 | Row 5 routes any unclassified regular non-workflow file (root files, `docs/**`, `review/**`) to the repository route. This is acceptable because the toolchain manifests are under the protected `tools/quality/toolchain/**`, and equal digests mean the output is unchanged. | No change needed. Optionally add one fixture for a root-level file. |

Risks examined with no defect:
- the table is exhaustive, its order is unambiguous, and it does not contradict the prose;
- protected `site/**` paths take precedence over row 4;
- no producer for the required context is left orphaned once `Staging admission` is removed;
- the toolchain dependencies (`package*.json`, `requirements.txt`) are inside the protected set;
- the forged-check path stays covered.

## 4. AC → check / gate matrix (delta only)

| AC | Check / gate | Observed | Ready? | Open |
| --- | --- | --- | --- | --- |
| AC01 | fixtures for each of rows 1–5, PR #220, reproducibility, timing | not implemented | Yes | P4 (optional) |
| AC02 | auto-trigger, forged-check, re-dispatch and fail-promote fixtures; static env check; owner env policy | not implemented | Yes | P3 |
| AC03 | guide scope over the merge-base | not implemented | Yes (D06 owner acceptance still needed) | — |
| AC04 | behind-main fixtures; owner ruleset edit removing `Staging admission` | not implemented | Yes | P1, P2 |
| AC05 | owner choice (a), (b) or (c) | pending | No (not a defect) | — |

## 5. Decisions, blockers, next gate

- Blocking findings: none.
- Owner decisions:
  - the AC05 choice;
  - acceptance of the D06 and N3 residuals;
  - the ruleset edit and the staging environment policy at the AC02 and AC04 gates.
- Next: implement AC01 and AC03 (and AC02 and AC04 as planned), folding in P1–P3. Each AC is then accepted under the four-role gate on the candidate.

## 6. Correction scope

I rechecked only the v4→v5 diff against base sources. I verified the M1 sites with grep at `2fee1a3`. I reread `latestStage`, `stageReceipt`, `stageIdentity`, `publishMergeAdmission`, `verifyRepositoryPR` and `finishChangeAdmission`, plus the producers and consumers of the `Staging admission` name. I reused no prior verdicts beyond the delta3 item list.
