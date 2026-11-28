# Issue 221 / PR 222: Requirements & Acceptance review, iteration 2 (corrected candidate)

## 1. Verdict, identities and limits

**Verdict: changes required (no finding blocks the engineering itself; three acceptance-integrity findings block ticking AC01/AC03/AC06 and Ready).**

Most iteration-1 code findings are corrected in the candidate (oracle closure, owner-merge check, AGENTS/CONTRIBUTING rule, digests in waiver reasons, timeout summary, guide reviewed_sha removal). Open items:
- the in-tree workflow-guide review record for this PR is still missing (F11 unaddressed; Navigation will fail at Ready);
- AC01 reproducibility and three-run timing obligations have no mapped check or gate;
- AC03 owner residual-risk acceptance and violation handling are not mapped or deferred;
- the PR body is stale.

- Role: Requirements & Acceptance Reviewer, fresh nonauthor execution, correction (iteration 2) phase.
- Inspected: `git diff 2fee1a33..ea724283` (29 files) in `/home/user/oborskyivitalii`; clean tree at `ea724283`.
- Live sources: issue #221 body and comments; PR #222 body (head `ea724283`, base `2fee1a33`, Draft); repo settings `allow_auto_merge=false`, squash and rebase allowed.
- Prompts: agents/reviewers/{README,requirements-acceptance}.md, AGENTS.md.
- Prior: /tmp/review-out/iter1-requirements.md and the author dispositions, both treated as review subjects.
- Executed:
  - `python3 tools/issue_acceptance.py run --policy .github/acceptance/issue-221.json --report /tmp/acc-r.json`: exit 0, 84 s. AC01, AC03 and AC06 automated-pass; AC02, AC04 and AC05 manual-only-pending; gates REVIEW, CI-RUN, CONTROL, RULESET and OWNER pending.
  - `source-tests` issue221 run of prototype-admission: 14/14, 0 skipped.
  - `check_ri_ci.py guide-review --base-sha 2fee1a33 --head-sha ea724283`: **exit 1**, "Add a current review in review/issue-N/workflow-guide-evidence.json" over 20 paths.
- Not observed:
  - any Actions run on Ready, and repository variables (the proxy blocks the Actions variables API);
  - ruleset state and hosted timing;
  - the other three roles' outputs, which I did not read.

## 2. AC verdicts

| AC | In this iteration | Verdict | Basis |
| --- | --- | --- | --- |
| AC01 Output-based staging | implemented | **Not passable as mapped.** The implementation largely meets the table. | Route table rows 1–5, protected set (rights/controller/oracle, fail-closed `tools/quality/**`), sorted manifest, endpoint-bound validation, secretless jobs and both digests in waiver reasons are present and tested. Open: build-twice reproducibility and three timed runs are unmapped (F2-02); per-member fixtures 7 of ~33 (F2-11); row-2 wording (F2-10); timeout reporting (F2-07). |
| AC02 No manual staging trigger | deferred (declared) | pending | Policy says "Not implemented"; guides keep `/stage`. |
| AC03 No manual change admission | implemented | **Implementation substantially met; acceptance incomplete** | `workflow_run` trigger, owner same-repository targets, exact-head check, `reviewed_sha`/guide inputs removed, merge-base guide record, owner-merge postmerge check and its tests, AGENTS/CONTRIBUTING rule. Open: residual-risk owner acceptance is unmapped (F2-03); violation status on the issue and restage are missing (F2-04); auto-merge event coverage (F2-05); Navigation/issuer base mismatch (F2-06); this PR's own guide record (F2-01). |
| AC04 Ruleset/cleanup | merge-base part only | pending | Policy `checks: []`; it states that `strict` stays on until restage lands (iteration-1 F03 addressed in the policy text). |
| AC05 Production | deferred | pending | Owner rights decision. |
| AC06 Guides/registries/style | partial | automated subset passes. **The guide claim is overstated** | BASIC/RI-CI/STYLE pass. The scope says guide accuracy is "backed by the workflow guide record", and no such record exists (F2-01). Stale guide statements remain (F2-09). |

## 3. Findings

| ID | Severity | Problem (evidence) | Fix |
| --- | --- | --- | --- |
| F2-01 | **major (blocks Ready)** | No `review/issue-221/workflow-guide-evidence.json` exists. `check_ri_ci.py guide-review 2fee1a33..ea724283` exits 1 over 20 guide-scope paths. On a non-Draft `pull_request`, `navigation.yml` runs `check_ri_ci.py verify`, which calls `pull_request_guide_review`, so the required Navigation check will fail once the PR is Ready. The policy AC06 `automated_scope` says guide accuracy is "backed by the workflow guide record", which is false at this head. Iteration-1 F11 is not mentioned in the dispositions. | After the independent guide review of this head, commit the record. Its `base_sha` is the PR base, and it carries `scope_sha256` and `paths` as printed by the checker, plus `reviewer_execution`. Until then, reword the AC06 scope and list the record as an open gate in the PR. |
| F2-02 | major (acceptance integrity) | AC01 requires "a test builds the same tree twice and gets the same digest" and "three real runs at exact SHAs, each under 15 minutes". Neither has a check, and the `CI-RUN` gate asks for "one observed … selection duration recorded". The AC01 `automated_scope` does not list them as open. Satisfying every mapped check and gate would therefore not prove AC01. The disposition "open by design" for F05 appears only in the author note, not in the policy. | Add a `REPRO` gate or check (`output-digest.cjs compare X X`, which takes about 33 s locally). Change `CI-RUN` to "three runs at exact SHAs, each < 15 min, durations recorded". Name both in the AC01 `automated_scope` as unproven. |
| F2-03 | major (owner decision unmapped) | AC03 says "Residual risk: an agent acting with the owner's token is indistinguishable from the owner … The owner accepts this explicitly or names another control". Agents here do act with the owner's token: `merged_by` would equal the owner, and `pr.user == owner` holds for every agent-authored PR, so the "owner PRs only" target filter does not constrain agents. Two things are wrong: (a) the policy's `CONTROL` gate covers only "accepts the control changes and decides the merge", not this explicit acceptance; (b) CONTRIBUTING ("the postmerge identity check fails any other merge") and SITE-STAGING/REPOSITORY-WORKFLOW present the check as protective without stating that an agent merge with the owner's token passes it. The in-tree guide record is likewise authored by the agent, and its `reviewer_execution` is a free string. The PR body lists the residual risk only as an "unresolved decision". On acceptability: the replacement is acceptable against the issue text (an owner default "adopted unless overruled"), and it is not weaker against a token-holding agent than `reviewed_sha` was, since that dispatch was equally spoofable. It does remove the one deliberate pre-merge owner act on control diffs. | Add the explicit owner acceptance (or another named control) to the AC03 gates, for example `OWNER-RISK`. Add one sentence to CONTRIBUTING and SITE-STAGING: "The check cannot distinguish an agent using the owner's token; the AGENTS rule is the only control; the in-tree guide record is likewise authenticated only by the owner merge." |
| F2-04 | minor-major | AC03 says "Violation: no automatic production, a visible status on the PR and issue, and the merged tree must be restaged." Implemented: `verifyOwnerMerge` throws inside `verifyMerge`, so the `pull_request: closed` identity job fails. There is no status on the issue and no restage path, and neither is declared deferred in the policy or the PR. "No automatic production" holds only because production is manual. | Either implement the issue status and the restage hook (they fit with the AC04 restage), or state in the AC03 scope and the PR that violation handling is a failed postmerge identity only, with issue status and restage deferred to AC04/AC05. |
| F2-05 | minor (latent) | `verifyOwnerMerge` rejects only timeline events named `auto_merge_enabled`. GitHub also has auto-squash and auto-rebase enable events (GraphQL `AutoSquashEnabledEvent`/`AutoRebaseEnabledEvent`, which should be confirmed in the REST timeline). The repository allows squash and rebase merges. Today `allow_auto_merge=false`, so the gap is latent. | Reject any `auto_(merge\|squash\|rebase)_enabled` event, or the `auto_merge` field of the PR. Add a fixture. |
| F2-06 | major (latent, AC03/AC04 interface) | Navigation's `pull_request_guide_review` validates the record against the event's `base.sha`, which is the current main tip. The issuer (`collect` and `change-admission.yml`) validates against `merge-base(main, head)`. Once main advances past the merge-base, no single record can satisfy both, because `base_sha` and `scope_sha256` differ. This is masked only while `strict` forces an update. AC03/AC04 require the guide scope "over the AC04 base" (the merge-base) for all consumers. | Make `pull_request_guide_review` use the merge-base of `base.sha` and head. Add a fixture with main advanced. Record this in AC04 as a precondition for turning `strict` off. |
| F2-07 | minor (AC01/D09) | Per-command timeouts (`compare` uses 180 s per `npm ci`/build) are caught in `buildAt`. The report then has `status: 'failed'` and the job exits 0, so no job-summary line is written. Only the outer `timeout 780` writes "selection timed out", and the route reason says "Public output failed." | When either side's `reason` matches `timed out`, write `selection timed out` to `$GITHUB_STEP_SUMMARY` and carry it into the route reason. |
| F2-08 | minor | The PR body is stale. It cites `6b1fd63f` and says "AC01, AC03, AC04 and AC06 automated-pass" (the policy now gives AC04 `[]`). It says the merge-base part of AC04 is covered, and that a repository PR "gets Change admission and `Staging admission` with no manual step", which is unobserved and requires `CHANGE_ADMISSION_ENABLED=true`. It omits the guide-record gate, the owner-merge implementation and the AGENTS rule. The issue still shows "PR URL(s): pending", has no dated iteration-1 record, and says "Next is a narrow check of M1–M3", although delta4 exists. Iteration-1 F13 is claimed resolved, but the PR body was not updated. | Refresh the PR body against `ea724283` and the actual policy result. Add a dated iteration anchor and the PR link to the issue. |
| F2-09 | minor (guides vs. behaviour) | Stale statements remain. SITE-STAGING (rollout section): "the issuer checks current head/base before and after collection and again before success. A moved head/base requires fresh checks and dispatch", and "Each manual evaluation…" (evaluation is now automatic and the base is not bound). SITE-CHECK-PROFILES ~L745–748 says "admission/classifier/issuer … stay full", but `tools/quality/delivery-*.cjs` is now in `repositoryQualityTools`, so with equal output it takes row 5 (repository). REPOSITORY-WORKFLOW says "A PR behind main stays admissible" without saying that `strict` still requires an update before merge, and the automatic trigger requires `CHANGE_ADMISSION_ENABLED`. No guide describes AC02/AC04/AC05 as done, and `/stage` remains documented, which is correct. | Correct the three passages. Add "until AC04, strict up-to-date still applies". |
| F2-10 | minor (AC wording) | In `selection()`, row 2 (output `different`) keeps `routedRepository` when the pre-existing technical route is eligible, so staging is skipped. The AC table gives row 2 obligations as "required" and its route as "existing selector (website or content)". The technical route excludes hosted dependencies, so this case is unlikely, but the AC and the code disagree. | Either force website/content on `different` output, or amend the AC row to "existing selector, including the bounded technical route". |
| F2-11 | minor (D03) | The protected-member fixture still lists 7 paths (`delivery-observation.test.cjs:931`). There are no fixtures for `site/rights.json`, `site/output-lock.json`, `site/publications/**`, `NOTICE*`/`LICENSE*`, `site-production.yml`, `browser-archives.yml`, `site/effects/**` or `tools/site/effects.cjs`, or for a `sources.rights` provenance path. Iteration-1 F10 is not in the dispositions. | Make the fixture table-driven over `protectedOutputInputs` plus the dynamic members. |
| F2-12 | info | Still open and not in the dispositions. Iteration-1 F07: the AC01 consumer list still names `site-color-review.yml` pr-admission, which no longer runs selection. F09: each side runs `npm ci` from its own toolchain lock (`tools/publishing/toolchain` is unprotected), so "same pinned toolchain" means only the same Node. F12: `change-admission.yml`, `site-checks.yml` and the probe workflows are unclassified, so the AC04 probe cleanup and later admission edits take the website route. | Amend the AC text (consumers, toolchain wording) and add an AC04 note. |
| F2-13 | info (forward, AC05) | A row-4 waiver (site source changed, digests equal) rests on a head digest that the candidate can forge through unprotected build inputs. The postmerge comparison runs the merged tree's `tools/quality` and the head's build. Today nothing in production consumes `identity.json` (I checked `tools/release`, `site-production.yml` and `site-release-candidate.yml`), so "never authorizes publication" holds. | AC05 must not treat an "Accepted repository merge" with a site source change as a staging acceptance. It must rebuild or stage main. |

## 4. Policy `automated_scope` accuracy

- AC01: accurate for what ROUTE/OUTPUT run (the full `delivery-observation` module plus static workflow regexes). It omits the unproven reproducibility and timing obligations (F2-02). "Protected set … with real-Git fixtures" overstates per-member coverage (F2-11).
- AC03: every listed item has a test that executes (ADMISSION runs the whole delivery-admission and prototype-admission modules, including the owner-merge rejects). The scope says nothing about the violation handling or the residual-risk acceptance (F2-03, F2-04).
- AC04: accurate.
- AC06: "backed by the workflow guide record" is inaccurate (F2-01).
- The OUTPUT check is static text matching on the job block. It proves the absence of `secrets.`, `environment:` and `: write`, `contents: read` and `persist-credentials: false`. It does not prove that the head build cannot reach secrets through other jobs, which is acceptable since the job runs alone.

## 5. Trace (intent → AC → check/gate → observed)

| Maintainer ask | AC | Check / gate | Observed |
| --- | --- | --- | --- |
| (1) Staging only when site output changes | AC01 | ROUTE, OUTPUT; REVIEW, CI-RUN | local pass; reproducibility and timing unmapped (F2-02); hosted runs not observed |
| (2a) Automatic Change admission | AC03 | ADMISSION; REVIEW, CI-RUN, CONTROL | local pass; no live run (needs merge and `CHANGE_ADMISSION_ENABLED`) |
| (2b) Automatic Staging admission / staging | AC02 (+AC04 ruleset) | none (deferred) | declared deferred; issuer still writes the Actions `Staging admission` aggregate |
| (3) Remove strict | AC04 | RULESET | deferred; `strict` stays on (stated) |
| (4) Probe cleanup | AC04 | none | deferred (stated in the AC04 intent; not in the PR outcome text) |
| (5) Automatic production | AC05 | OWNER | deferred pending the rights option |
| First production run and ruleset changes stay with the owner | AC04/AC05 gates | RULESET, OWNER | correctly external |

Nothing the maintainer asked for is silently dropped: every item is implemented or declared deferred in the policy. The stale PR body (F2-08) and the guide passages (F2-09) are the places where deferral and current behaviour are blurred.

## 6. Verification of the author's dispositions (iteration-1 findings)

| Prior | Claimed | Verified |
| --- | --- | --- |
| F01/W01/E01 oracle closure | `tools/quality/**` minus an allowlist, plus hosted-row `tests/` inputs; rows 1 and 3 override the technical route | **Resolved.** Seen in `protectedOutputInputs`, `repositoryQualityTools`, `hostedTestInputs` and the `![1,3]` override in `selection()`, with a test ("quality oracle is closed by default"). The allowlist opens `delivery-*.cjs`, which leaves a guide contradiction (F2-09). |
| E02 edition inputs | `site/effects/**` and `tools/site/effects.cjs` protected | **Resolved in code**; no fixture (F2-11). |
| C02 Python suite | runs on every `pull_request` | **Resolved** (`site-checks.yml`, three steps). |
| F02/C01/W02 owner-merge trust | `verifyOwnerMerge` plus the AGENTS/CONTRIBUTING rule | **Partly resolved.** The predicate, its tests (`prototype-admission.test.cjs:328–331`) and the rules exist. Violation status, restage and residual-risk acceptance are open (F2-03, F2-04); event coverage (F2-05). |
| F08/C03/E05 digests | `outputReason` gives both digests and the row | **Resolved.** |
| C04 `!cancelled()` | yes | **Resolved.** |
| C05 stale head | `targets()` exact-head check | **Resolved** for `pull_request` runs. |
| C06 newer controller | `latestStage` accept/older | **Resolved.** |
| F06/C07/W06/E04 timeout | 3 min inner, 780 s outer, summary line | **Partly resolved.** Only the outer timeout reaches the summary (F2-07); the CI-RUN gate is still one run (F2-02). |
| E03 diagnostic | `failure()` | **Resolved.** |
| W05 failed sides | `validate` requires both sides built | **Resolved.** |
| W03 admission after staging | `workflow_run` on Site PR preview and staging, title parse | **Resolved.** |
| W04 comparison in collect | real-Git assertions | **Resolved** (`delivery-admission.test.cjs`, equal → row 5, three evidences; different → staging). |
| W07 deletion, rename, row-1 precedence, submodule | tests | **Resolved** (tests present and passing). |
| F04/F13 overclaims | policy fixed | **Policy resolved for AC04; the PR body is not updated** (F2-08). The AC06 scope introduces a new overclaim (F2-01). |
| Guides `reviewed_sha` | removed | **Resolved** for `reviewed_sha` and `guide_reviewed_sha`; other stale passages remain (F2-09). |
| F03 strict ordering | open by design | **Acceptable.** Stated in the AC04 `automated_scope`; it should also appear in the RULESET gate text. |
| F05/C08 build reproducibility | open by design | **Not mapped** as open in the policy (F2-02). |
| F07, F09, F10, F11, F12 | not mentioned | **Unaddressed.** F11 is now blocking (F2-01); the others are in F2-11/F2-12. |

## 7. Open owner decisions and next gate

- Owner decisions:
  - explicit acceptance of the agent-with-owner-token residual risk, or another named control (AC03);
  - the AC05 rights option;
  - ruleset edits, with `strict` off only after the AC04 restage and the F2-06 fix.
- Before Ready:
  1. Commit the guide review record (F2-01).
  2. Correct the policy scopes and gates (F2-02, F2-03, F2-04).
  3. Refresh the PR body and the issue anchor (F2-08).
  4. Fix the guide passages (F2-09).
- Then a fresh narrow Requirements delta over the changed policy, guides and record.
- AC01 and AC03 stay unticked until REVIEW, CI-RUN (three timed runs) and the owner risk decision are recorded.
