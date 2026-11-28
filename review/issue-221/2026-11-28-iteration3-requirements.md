# Issue 221 / PR 222: Requirements & Acceptance review, iteration 3 (correction delta)

## 1. Verdict, identities and limits

**Verdict: changes required. No engineering blocker. Three acceptance-integrity items and two carried documentation items must be fixed before the PR leaves Draft. None of them is an owner gate.**

The iteration-2 requirement findings are mostly corrected: AC01 timing and reproducibility are now mapped, there is a TRUST gate, all `auto_*_enabled` events are refused, the row-2 technical-route override is in place, the timeout summary is written, and the edition inputs are protected. Four items remain:
- The AC03 violation handling is declared "not implemented", but it is mapped to no gate or later AC, so AC03 could be ticked without it.
- The PR body and the issue are still stale. F2-08 was not addressed and is not in the dispositions.
- The stale SITE-STAGING passages named in F2-09 remain.
- The guide record is still missing. That is intentional, and its required contents are given in section 6.

- Role: Requirements & Acceptance Reviewer, fresh nonauthor execution, correction phase (iteration 3).
- Inputs:
  - candidate `git diff ea724283..e7c0b243` (18 files);
  - PR #222: head `e7c0b243c06c028f78a9dfaa707559a3f1605933`, base and merge-base `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9`, Draft;
  - issue #221 body and comments, read live 2026-11-28 (the only comment is the Linear linkback);
  - policy `.github/acceptance/issue-221.json` at head;
  - prompts `agents/reviewers/{README,requirements-acceptance}.md` and `AGENTS.md`;
  - my role's prior report `/tmp/review-out/iter2/requirements.md` and the author dispositions `/tmp/review-out/iter3/dispositions.md`, both treated as review subjects.
- Exposure note: I did not open the peer iteration-2 reports (code, whitebox, exploratory). Peer finding IDs (W2/C2/E2) are known to me only from the dispositions file, and I verified them only where they touch requirements or acceptance.
- Executed:
  - `python3 tools/issue_acceptance.py run --policy .github/acceptance/issue-221.json --report /tmp/acc-r3.json`: exit 0, 73 s, `source_dirty: false`, tree `2d9127cd`. AC01, AC03 and AC06 are automated-pass; AC02, AC04 and AC05 are manual-only-pending. Pending gates: REVIEW, CI-RUN, CONTROL, RULESET, OWNER and TRUST. Errors: none.
  - `check_ri_ci.py guide-scope 2fee1a33..e7c0b243`: review-required, 20 paths, `scope_sha256 9cc8c60a391aaacd8ea336a841615c3c3063d3c849669a1620f3a2def0a98645`.
  - `guide-review` over the same range: exit 1, no record (expected at this round).
- Not observed: hosted runs, ruleset, repository variables, real `workflow_run` payloads. Nothing was modified, committed or posted.

## 2. AC verdict table

| AC | This iteration | Verdict at e7c0b243 | Basis |
| --- | --- | --- | --- |
| AC01 Output-based staging | implemented | **Implementation meets the route table.** Not tickable: REVIEW and CI-RUN are open. | Rows 1–3 now cancel the technical route when a report exists (test "different or failed output overrides the technical route"). Edition inputs are protected. A summary is written for every report. Build-twice and three timed runs are now named in the scope and in CI-RUN. Residuals: the outer timeout with no report still keeps the technical route (F3-04); the AC asks for "a test" for reproducibility, while the mapping is a human observation (F3-07); per-member fixtures (F3-09). |
| AC02 No manual staging trigger | later (declared) | pending | The policy says "Not implemented". The guides still document `/stage` and dispatch as the website trigger, which is correct current behaviour. |
| AC03 No manual change admission | implemented | **Implementation substantially met; acceptance mapping incomplete** | The `workflow_run` target now matches `base.repo.id` or `url`, with fork and url-only fixtures. All `auto_*_enabled` events are refused (three events, plus a negative case). Collect no longer depends on the PR-event Staging admission job, and the issuer posts `Staging admission` itself (`beginChangeAdmission`, Actions App 15368). There is one concurrency group per PR. The TRUST gate is added. Open: the violation status and the restage are unmapped (F3-01); TRUST wording (F3-05); F2-06 is deferred without a record (F3-06). |
| AC04 Ruleset and cleanup | merge-base part only | pending | The scope says `strict` stays on until the restage lands. The RULESET gate text does not carry that precondition or the F2-06 precondition (F3-06). |
| AC05 Production | later | pending | The owner's rights option is open. Production stays manual, so "no automatic production" on a violation holds trivially. |
| AC06 Guides, registries and style | partial | The automated subset passes. **The guide part is not yet accurate.** | Most of REPOSITORY-WORKFLOW, SITE-CHECK-PROFILES and SITE-STAGING are corrected. Open: stale SITE-STAGING rollout passages (F3-03); the diagram and the examples row are inexact (F3-08); the R19 owner-step count is unmapped (F3-10); the guide record is absent (section 6). |

## 3. Findings

| ID | Severity | Problem (evidence) | Treatment |
| --- | --- | --- | --- |
| F3-01 | **major (acceptance integrity; fix before Ready)** | The AC03 pass condition requires, on a violation, "a visible status on the PR and issue, and the merged tree must be restaged". The AC03 `automated_scope` now says this is "not implemented in this iteration". But neither the AC03 gates (REVIEW, CI-RUN, CONTROL, TRUST) nor any later AC or gate carries it. If every mapped check and gate passes, the AC03 box could be ticked while part of its pass condition is unmet, against AGENTS rule 12. The disposition for F2-04 records the gap but does not route it anywhere. | Choose one: (a) add a pending gate such as `VIOLATION` ("visible PR/issue status and restage on an owner-merge violation, implemented with the AC04 restage"); or (b) record a dated scope decision in the issue that moves violation status and restage into AC04, and list it in the AC04 `automated_scope`. |
| F3-02 | **major (fix before Ready; carried F2-08, not dispositioned)** | The PR body is still the iteration-1 text. It says "This is iteration 1", "local run at `6b1fd63f`: AC01, AC03, AC04 and AC06 automated-pass" (AC04 is now manual-only-pending), and "a repository-route PR … gets Change admission and `Staging admission` with no manual step" (unobserved, and dependent on `CHANGE_ADMISSION_ENABLED`). Its role table shows Code, White-box and Exploratory as "pending", although two iterations of four-role review have run. It omits the TRUST gate, the guide-record gate and the violation-handling deferral. The issue still shows "PR URL(s): pending" and an empty completion table, has no dated iteration anchor, and says "Next is a narrow check of M1–M3". No iteration review record is committed under `review/issue-221/` (AGENTS 10); only the requirements preflight and delta files are there. | Refresh the PR body against the final head and the actual policy result, listing every pending gate. Add the PR link and dated iteration anchors to the issue. Commit the iteration review records, or exact links to them, under `review/issue-221/` as REVIEW-gate evidence. |
| F3-03 | minor-major (AC06; F2-09 partly unfixed) | Present-tense passages in SITE-STAGING "Ordered protection activation and recovery" still describe behaviour that issue 221 removed. L283: "Each manual evaluation first creates its own source/base-bound Actions aggregate". L290–293: "the issuer checks current head/base before and after collection and again before success. A moved head/base requires fresh checks and dispatch". But `finishChangeAdmission` now says "main may advance; only the PR head and readiness are bound", and evaluation is automatic. L270 and L299 still tell the operator to "edit the PR description once to refresh". F2-09 named these passages; the disposition says SITE-STAGING was updated, but only R2, L651–656 and the website row changed. | Mark the activation steps as historical issue-122 procedure, or correct them: evaluation is automatic; the head is bound and the base is the merge-base; a PR-body edit is a fallback only. Do this before the guide review that backs the record. |
| F3-04 | minor (AC01 row 2 versus code) | A failed or timed-out comparison is handled two ways. An inner per-command timeout produces a report, so row 2 applies, the technical route is cancelled and staging is required; the summary says "Selection timed out: site staging is required". The outer `timeout 780` (exit 124) or any pre-report failure produces no report, so `selection()` keeps `routedRepository`, and a technical-route PR then skips staging. The AC01 table says "a build failed or timed out → existing selector (website or content), obligations required". SITE-CHECK-PROFILES documents the code ("a missing … comparison keeps the selector route"), so code and guide agree, but the AC text does not. This is not a regression against main, because the technical route already skipped staging before issue 221. | Either treat "no report" like row 2 (cancel the technical route), or append a dated AC01 clarification: "with no report, the pre-existing selector route, including the bounded technical route, is kept". |
| F3-05 | minor (AC03 residual risk and TRUST) | (a) CONTRIBUTING L98–101 says "the owner accepts that residual risk explicitly in the owning issue", in the present tense, while TRUST is pending. Read as a standing rule, it can be taken as already satisfied. (b) The TRUST description omits the AC03 alternative "or names another control". (c) The guide record, the review receipts and any GitHub comment of acceptance are authored with the same shared token, so a GitHub comment cannot evidence TRUST any better than it evidences the merge. (d) SITE-STAGING (R2 table row) and REPOSITORY-WORKFLOW L246 still present the postmerge check as refusing "any other merge" without the caveat. The substance of the statement is adequate. | Reword CONTRIBUTING to "the owner must accept … (TRUST gate of the owning issue); until recorded, the trust AC stays open". Extend TRUST to "accepts, or names another control". Require the TRUST evidence to be the maintainer's own dated words in the project thread, quoted in the issue, rather than a GitHub action. Add a short caveat sentence to SITE-STAGING and REPOSITORY-WORKFLOW, or link them to CONTRIBUTING. |
| F3-06 | minor (deferral not recorded) | The F2-06 rationale ("latent while strict is on; prerequisite of AC04") is acceptable on substance. Navigation binds the record to `base.sha` and the issuer to the merge-base, and the two are equal while `strict` forces an update. But the rationale exists only in the dispositions file. The AC04 `automated_scope` mentions only the restage precondition. The RULESET gate ("strict off, Staging admission removed, merge commits only") carries neither precondition, so an owner could turn `strict` off early and break guide-record admission for every control PR behind main. | Add to the RULESET gate: "only after the AC04 merge-drift restage and Navigation merge-base guide binding (F2-06) are merged". Add F2-06 to the AC04 scope text. |
| F3-07 | minor (AC01 oracle strength) | AC01 says "a test builds the same tree twice and gets the same digest". The policy maps this to the human CI-RUN observation "with the same digest when the same tree is built twice". That is observable, for example the same merge-base built by two PRs, but it is not a test and has no fixed oracle. The W2-06/F05 disposition ("gated by CI-RUN") is acceptable as a mapping, but weaker than the AC. A local `compare X X` takes about 33 s. CI-RUN also says "on real PRs" where the AC says "at exact SHAs". | Prefer a deterministic check, for example a non-routine acceptance check that runs `output-digest.cjs compare --base H --head H` and asserts `equal`. Otherwise amend CI-RUN to name the exact SHAs and the paired runs used as the reproducibility evidence. |
| F3-08 | minor (AC06 accuracy) | (a) The REPOSITORY-WORKFLOW mermaid diagram sends "Public output equal and no protected input? → Yes" to the repository checks. Row 4 (equal output with a `site/**` change) keeps its content or website lane with hosting waived, and row 1 (an unknown path) is checked before the output question. (b) The examples row says "a change to … the Change admission workflow … takes the full route unless the issue 221 output comparison shows equal public output". But `change-admission.yml` and `site-checks.yml` are not in `repositoryWorkflows`, so they hit row 1 and always take the website route (`delivery-routing.cjs` L871–875, `unknownOutputPath`). | Fix the diagram labels (e.g. "equal output, no protected or unknown input and no site/ change") and drop the "unless" for the Change admission workflow, or classify that workflow (AC04/F2-12). |
| F3-09 | minor (D03; carried F2-11, not dispositioned) | The member fixture still lists 7 paths (`delivery-observation.test.cjs` L931–945). The edition inputs gained `protectedOutputPath` unit asserts, not route fixtures. There is still no route fixture for `site/rights.json`, `site/output-lock.json`, `site/publications/**`, `NOTICE*`/`LICENSE*`, `site-production.yml` or `browser-archives.yml`. | Drive the fixture from `protectedOutputInputs`, using one representative path per pattern. |
| F3-10 | minor (AC06 unmapped) | AC06 requires "numbered owner steps counted before and after at exact SHAs, and the after count is lower (R19)". No check, gate or scope text maps it. It is reasonably measured only after AC02/AC04/AC05, but nothing records that. | Add it to the AC06 `automated_scope` as open and to its REVIEW gate, or add a COUNT gate, and record the base count now at `2fee1a33`. |
| F3-11 | info (later iterations) | The AC02 gates (REVIEW, CI-RUN, CONTROL) do not yet include the AC02 owner obligations: the `staging` environment branch policy limited to main, explicit acceptance of the preview residual risk, and the static check that `staging` jobs run only on default-branch events. The AC04 RULESET gate omits "every remaining required check keeps an owner". F2-12 is also still open: the consumer list names `site-color-review.yml` pr-admission, "same pinned toolchain" really means the same Node, and `change-admission.yml`/`site-checks.yml` are unclassified. | Map these when AC02/AC04 are implemented. Not needed for this iteration. |

## 4. Policy `automated_scope` accuracy (at e7c0b243)

- AC01: accurate.
  - ROUTE runs the module, which contains the route-table, protected-set, manifest, validation (`issue 221 output report validation and owner summary`) and endpoint tests.
  - OUTPUT now asserts the `timeout 780`, the summary pipe and the "Selection timed out" line in both jobs.
  - The open items are named and mapped to CI-RUN.
  - "Protected set … with real-Git fixtures" still overstates per-member coverage (F3-09).
- AC02: "Not implemented" is accurate.
- AC03: every listed item has an executing test: targets by id and url, a foreign base, exact head, merge-base, no reviewed_sha, record binding, older controller, owner merge, and three auto events plus a negative case. The violation sentence is accurate, but its obligation is unmapped (F3-01).
- AC04: accurate. Missing preconditions (F3-06).
- AC05: accurate.
- AC06: "backed by the workflow guide record" is false until the record exists. It is acceptable as a forward statement only because REVIEW is pending and Navigation enforces the record at Ready. The R19 count is unmapped (F3-10).

Open-obligation → gate mapping:

| Obligation | Gate |
| --- | --- |
| AC01 timing and reproducibility | CI-RUN |
| AC03 observed admission | CI-RUN |
| AC03 residual risk | TRUST |
| AC03 control decision | CONTROL |
| AC03 violation status and restage | **none (F3-01)** |
| AC04 ruleset | RULESET (preconditions missing, F3-06) |
| AC05 | OWNER |
| AC06 R19 count | **none (F3-10)** |
| Four roles | REVIEW |

## 5. Disposition verification (my area and requirement-relevant peer items)

| Item | Claim | Verified |
| --- | --- | --- |
| W2-01 targets by repository id | Fixed | **Yes.** `targets()` matches an integer `base.repo.id` against `payload.repository.id`, or the API url. Fixtures use the minimal shape; foreign and url-only cases are tested. Meets AC03 "same-repository owner PR". |
| C2-01 full route required a PR-body edit | Fixed | **Yes.** `collect` always uses `routes.slice(0,3)`, the staging run is verified directly, and `beginChangeAdmission` posts `Staging admission` (Actions 15368). This removes the PR-body edit from the website route after `/stage`, which is the AC03 and maintainer "automatic Staging and Change admission" for this iteration. The PR-event `edited` job remains a fallback, and the guides say so. |
| C2-02/F2-05 auto_squash/auto_rebase | Fixed | **Yes.** The regex `^auto_[a-z]+_enabled$` has tests for three events, and `auto_merge_disabled` passes. |
| W2-02/E2-01/F2-10 technical route on different or failed output | Fixed | **Yes when a report exists** (`row === 4` only). No report keeps the technical route (F3-04). |
| W2-03 edition inputs | Fixed | **Yes in code** (`tools/site/edition*.cjs`, `site/content/production-social.json` in the controller group), with unit asserts. |
| C2-06/E2-02/W2-10/F2-07 timeout summary | Fixed | **Yes.** `summary()` is written on every report, and the outer no-report lines are kept. It meets D09 "reported in the job summary as selection timed out". |
| C2-04/E2-07/W2-11 concurrency | Fixed | **Yes.** The group format matches the `run-name` "Site staging PR #N" and the dispatch retry. It is asserted statically. |
| F2-02 unmapped AC01 obligations | Fixed | **Yes (mapping).** The oracle is weaker than the AC wording (F3-07). |
| F2-03 residual risk | Fixed | **Partly.** The CONTRIBUTING statement and the TRUST gate exist. Wording, the "other control" option, the evidence medium and the guide caveat remain (F3-05). |
| F2-04 violation status | Declared not implemented | **Declared but unmapped** (F3-01). |
| F2-09 guide corrections | Fixed | **Partly.** The REPOSITORY-WORKFLOW strict note, the SITE-CHECK-PROFILES route paragraph and SITE-STAGING L648–656 are correct; I checked the merged-tree == head-tree claim against `verifyMerge`. The SITE-STAGING rollout passages remain (F3-03), and the diagram and examples row are inexact (F3-08). |
| E2-04 behind-main wording | Fixed | **Yes.** The `strict` note and the postmerge tree equality match the code. |
| C2-05 head not bound for staging/dispatch | Not changed | **Acceptable against the ACs.** AC02 keeps dispatch only as a retry, and the staging receipt binds the head. |
| C2-07 R-PYTHON record allocation | Not changed | **Acceptable.** It concerns the record only, and execution stays in `site-checks`. No AC is affected. |
| C2-08 `delivery-*.cjs` allowlisted | Not changed | **Acceptable against AC01.** The protected oracle is the hosted-gate implementations, and the admission and routing code runs from main. The REPOSITORY-WORKFLOW examples row must not imply the same for the admission workflow (F3-08). |
| C2-09 no lower bound on controller age | Not changed | **Acceptable for this iteration.** AC04 owns "controller ran from main at or after the merge-base". Track it there. |
| F2-06 Navigation base versus merge-base | Not changed | **Acceptable on substance, not recorded** (F3-06). |
| E2-08 publishing toolchain and web-media | Not changed | **Acceptable.** They are inputs to the compared build, so the digest observes their effect. The AC01 "same pinned toolchain" wording is still imprecise (F3-11). |
| W2-06/F05 build-twice | Not changed, gated by CI-RUN | **Acceptable as a mapping; weaker than "a test"** (F3-07). |
| F2-01 guide record | Written after this review | **Acceptable for this round.** It blocks Ready; see section 6. |
| F2-08 PR body and issue, F2-11 fixtures, F2-12 | not in the dispositions | **Unaddressed** (F3-02, F3-09, F3-11). |

## 6. What `review/issue-221/workflow-guide-evidence.json` must contain

`check_ri_ci.py` `guide_review` requires exactly one changed record that matches `review/issue-N/workflow-guide-evidence.json`, with exactly these keys:
- `base_sha`: the merge-base of main and the final head. Today that is `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9`, which equals the event `base.sha` while `strict` is on.
- `scope_sha256` and `paths`: exactly as printed by `check_ri_ci.py guide-scope --base-sha <merge-base> --head-sha <final head>`. At e7c0b243 that is `9cc8c60a…0a98645` over 20 paths. The digest covers the raw diff headers (blob ids) of control paths, including `.github/repository-paths.json` and `.github/ri-ci-map.json`, plus the REPOSITORY-WORKFLOW bytes. Any later edit to a scope path, an RI refresh that changes those blobs (including the catalog entry for the record itself), or an update from main requires a fresh scope and record. Compute it last, at the head that already contains the record's catalog entry.
- `disposition`: `updated`, because REPOSITORY-WORKFLOW changed. Navigation checks that the parsed guide differs.
- `sections`: the REPOSITORY-WORKFLOW sections actually reviewed. They must be existing level-2 or deeper headings; at least the delivery routes and controls section and "Keeping this guide current".
- `rationale`: what changed and why the unchanged sections stay accurate.
- `reviewer_execution`: the fresh nonauthor reviewer, its exact report path and the reviewed head SHA, plus every correction pass, with the report committed or linked under `review/issue-221/`. Under F3-05, this field is a free string authenticated only by the owner merge.

Fix F3-03 and F3-08 before the guide review that backs the record, so that the record does not attest a known inaccuracy.

## 7. Guides versus later iterations

No guide presents AC02, AC04 or AC05 as done:
- `/stage` and manual dispatch remain the website trigger (SITE-STAGING L382);
- REPOSITORY-WORKFLOW states that `strict` stays on until AC04;
- production stays an explicit release request.

The current-behaviour defects are F3-03 (stale) and F3-08 (inexact).

## 8. Trace (maintainer intent → AC → check or gate → observed)

| Intent | AC | Check / gate | Observed at e7c0b243 |
| --- | --- | --- | --- |
| Staging only when site output changes (built digest base vs head) | AC01 | ROUTE, OUTPUT; REVIEW, CI-RUN | local pass; hosted not observed |
| Automatic Change admission, no dispatch or PR-body edit | AC03 | ADMISSION; REVIEW, CI-RUN, CONTROL, TRUST | local pass; live run needs merge and `CHANGE_ADMISSION_ENABLED` |
| Automatic Staging admission | AC03 (issuer posts it) + AC02 (auto start) + AC04 (required-check removal) | ADMISSION now; AC02/RULESET later | repository route and post-`/stage` website route need no manual refresh (code); auto start later |
| `strict` removed | AC04 | RULESET | later; preconditions to be stated (F3-06) |
| Probe cleanup | AC04 | none yet | later (declared) |
| Automatic production | AC05 | OWNER | later; owner decides |
| Ruleset and first production run stay with the owner | AC04/AC05 | RULESET, OWNER | correctly external |

## 9. Next gate

Before moving out of Draft, with no owner action needed:
1. F3-01: map the violation handling.
2. F3-02: refresh the PR body and the issue anchor, and commit the review records.
3. F3-03 and F3-08: fix the guides.
4. Commit the guide record (section 6) last.
5. Optionally, F3-05, F3-06, F3-07, F3-09 and F3-10, which are policy and text edits.

Then run a fresh narrow Requirements delta over the policy, guide and record changes.

Owner gates, which do not block Ready: TRUST, CONTROL (merge), RULESET (after the AC04 restage and F2-06), OWNER (AC05), and the CI-RUN observations, which are possible only after merge.
