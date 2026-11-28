# Requirements & Acceptance narrow delta review: issue #221 (v3 -> v4)

## 1. Verdict, identities and limits

**Verdict: CHANGES REQUIRED (narrow).** N2, N3, N5, N6 and N7 are resolved, and N4b is resolved. N1 and N4a are only partly resolved. The delta adds one new major gap (M1). Nothing blocks on safety, but AC01, AC02 and AC04 would be built wrongly as written. **AC01–AC04 are not ready for implementation** until M1, M2 and M3 below are fixed. These are text-only fixes and need no owner decision. AC05 is still pending the owner's choice, which is not a defect.

| Item | Identity |
| --- | --- |
| Original intent | `/tmp/issue-221-body.md` sha256 `47764e00…98b0` (verified) |
| Previous revision | `/tmp/issue-221-v3.md` sha256 `abccb36b…ef99` (verified) |
| Current revision | `/tmp/issue-221-v4.md` sha256 `adcdee90…017fe` (verified) |
| Review subject | `/tmp/review-out/requirements-delta2.md` N1–N7 |
| Base | `/tmp/rev-base` at `2fee1a33`, read-only |
| Prompts | `agents/reviewers/README.md`, `agents/reviewers/requirements-acceptance.md`, CONTRIBUTING "Independent quality agents" |

Limits:
- The scope is the v3→v4 diff and N1–N7 only.
- I ran no tests and observed no live ruleset, environment or App configuration.
- The launch was described as fresh with no inherited conversation. I cannot verify memory injection.

## 2. Status of N1–N7

| ID | Status | Evidence |
| --- | --- | --- |
| N1 | **Partial** | AC04 now states the merge-base rule, and the fixture "a PR behind main is admitted without an update" is added. The list of current-main assertions to remove reads as exhaustive but misses several (M1). |
| N2 | **Resolved** | `Change admission` stays the anchor, and its issuer verifies the workflow path, event, controller on main, and head, base and attempt. This matches the existing `latestStage`/`stageReceipt` (`delivery-admission.cjs:489-491`) and the receipt controller check (`:172`). The `pull_request` job is renamed or removed, and the forged-check test is added. The removal leaves the required context without a producer (M3). |
| N3 | **Resolved** | Option (ii) was chosen: only `staging` is limited to main, and the preview exposure is recorded as a residual. Minor: the "static check for whichever applies" from N3 was not added, and owner acceptance of the residual is not stated as a gate. |
| N4a | **Partial** | A table and a definition of "unknown path" were added. The table conflicts with the retained paragraph 1 and with the trailing prose (M2). `GUIDE_OWNERS` exists (`tools/check_ri_ci.py:487-498`). It also contains non-guide members: `CONTROL_OWNERS` (`:73-77`), `agents/reviewers/README.md` and `tools/quality/delivery-admission.cjs`. "Delivery guides = GUIDE_OWNERS" therefore over-reaches (minor). |
| N4b | **Resolved** | `hosted_profiles`, the hosted `source_profiles` entries and the named test files are now in the protected set. |
| N5 | **Resolved** | The re-dispatch is limited to runs cancelled while pending, and failed or in-progress heads are excluded. A fixture is added. Minor: the "New head" bullet still says "Ready PRs whose current head has no accepted staging". Point it to the narrower Re-dispatch rule. |
| N6 | **Resolved** | "Reviewed tree" is dropped and the existing schema is used (`base_sha` becomes the merge-base). |
| N7 | **Resolved** | The record is an owner-authored issue comment outside the tree, carrying the digest, and under (a) it is the trigger event. Minor: bind the comment id plus its `updated_at`, or reject edited comments, so an edit cannot change an accepted digest. |

## 3. New findings

| ID | Sev | AC | Evidence | Failure | Treatment |
| --- | --- | --- | --- | --- | --- |
| M1 | **Major** | AC04 (N1) | AC04 lists only `base.sha == main`, `behind_by == 0` and controller `head_sha == main` (admission.cjs), plus `pr.base.sha === main` and the "context.sha base" (delivery-admission.cjs). Other current-main assertions remain. In `tools/staging/admission.cjs` `verifyPR` (~l.295-311): `merge_base_commit.sha == main.commit.sha`, the `prospective tree differs` check (head tree == `merge_commit_sha` tree, false for any behind PR that main changed), and `currentPR.base.sha == main.commit.sha`. In `tools/quality/delivery-admission.cjs`: the `update-from-current-main` blocker (`merge-base --is-ancestor context.sha head`, l.471), `controller main moved` (l.406), `PR base moved` (l.421) and `main or PR base moved during collection` (l.517). | An implementer who removes only the listed assertions still rejects every behind-main PR. The AC04 fixture would fail, or the implementer would invent replacements outside the AC. | Restate the rule as: "every assertion that requires the PR head to contain current main, or the PR base to equal current main, is removed or rebased onto the merge-base". Name the extra sites above. Keep the "main moved during verification" race checks only as consistency checks on the merge-base, not on main. |
| M2 | **Major** | AC01 (N4a) | (a) Paragraph 1 is retained: "when the digests are equal and no protected path changed, website, staging and preview obligations are `inapplicable`". The table's repository row allows only control, D10 or non-delivery-guide paths, so a non-protected `site/**` source change with equal output falls through to "existing selector, required". The two texts contradict each other for the core intent case ("staging runs only when the published site bytes change"). Delivery-guide-only changes and repository-only workflow changes have the same gap. (b) The table sends an unknown path to "website (fail closed)", while the prose says it "keeps the route the existing selector chooses, website or content". | Two readings remain for equal-digest `site/**` changes: skip staging or stage. Unknown paths could take the content route. | Add a table row: equal digests, no protected path, `site/**` (and/or the other listed classes) → website or content route with website, staging and preview obligations `inapplicable`. Or delete paragraph 1 and state the intended exclusion explicitly. Give the rows a precedence order, with the unknown-path row first. Make the prose match: unknown path → website. Add a fixture for an equal-digest `site/**` change. |
| M3 | **Major** | AC02, AC04 (N2) | v4 dropped the v3 sentence saying the default-branch run posts `Staging admission`, and it renames or removes the `pull_request` job of that name. The ruleset still requires `Staging admission` (intent findings), and the AC01 table still treats it as a check that is "required" or "inapplicable". | No producer for the required context is specified. Either every PR is blocked, or an implementer adds an unauthenticated producer, which reopens N2. AC04's "no still-required check loses an owner" cannot be evaluated. | State one of these. (i) The owner's ruleset edit in AC04 removes `Staging admission` from the required checks, and `Change admission` carries the staging verdict, including `inapplicable`. (ii) A named default-branch producer posts it, as information only. Add the chosen case to the AC04 owner gate and a fixture. |

Minor, no ID:
- "Controller ran from main at or after the merge-base" accepts a controller that has since been patched. Note this as a residual, or require the controller to be at or after the latest change to the controller paths.
- The table's "only control (`tools/**`, …)" should say "not in the protected set", since `tools/staging/**` and the others are protected. The row is correct in combination but reads ambiguously.

Examined with no defect: the merge-base guide-scope record fits the `base_sha` schema; the N7 comment is outside the tree, so no restage loop; excluding failed heads from N5 still leaves the `/stage` retry; the N3 option (ii) is consistent with the existing preview path.

## 4. AC → check / gate matrix (delta only)

| AC | Check / gate | Observed | Ready? | Open |
| --- | --- | --- | --- | --- |
| AC01 | routing table fixtures, plus a new equal-digest `site/**` fixture | not implemented | No | M2 |
| AC02 | forged-check, failing-promote and re-dispatch fixtures; staging environment limited to main | not implemented | No (after M3) | M3 |
| AC03 | guide-scope over the merge-base in the issue-219 schema | not implemented | Yes, once M1 sets the base (D06 owner acceptance still needed) | M1 |
| AC04 | behind-main PR admitted; owner ruleset edit | not implemented | No | M1, M3 |
| AC05 | owner choice (a), (b) or (c) | pending | No (not a defect) | — |

## 5. Decisions, blockers, next gate

- Owner: the AC05 choice; acceptance of the D06 and N3 residuals; the M3 choice if the owner wants (ii).
- Fix M1–M3 in the text, then run one more narrow delta on those three items. After that, implementation of AC01 and AC03 can start.

## 6. Correction scope

I rechecked only the v3→v4 diff against base `2fee1a33` sources: the `admission.cjs` `verifyPR` body, the base uses in `delivery-admission.cjs`, and `GUIDE_OWNERS`/`CONTROL_OWNERS`. I reused no prior verdicts.
