# Issue 221 / PR 222 iteration 2: White-box QA (first result)

- **Role:** White-box QA. This was a fresh nonauthor launch. I made no edits to the checkout, no commits and no GitHub writes.
- **Prompts:** `agents/reviewers/white-box-qa.md` and `agents/reviewers/README.md` at `ea724283`.
- **Scope:** `git diff 2fee1a33..ea724283`.
- **Sources inspected:**
  - `tools/quality/{delivery-routing,delivery-observation,delivery-admission,output-digest}.cjs` and `tools/staging/admission.cjs`;
  - `.github/workflows/{change-admission,site-staging-merge,site-checks,site-color-review}.yml`;
  - the tests named in the packet;
  - `.github/acceptance/issue-221.json`;
  - issue 221 (via `gh api` REST).
- **Prior inputs:** `/tmp/review-out/iter1-whitebox.md` and `/tmp/review-out/iter2/dispositions.md`. The dispositions are author claims, so I verified each one below.
- **Isolation for experiments:** worktree `/tmp/wb2` for the baseline and one worktree per mutant, `/tmp/wbmut/w<N>`. All of them are removed.
- **Kept artifacts:** probes and the harness are in `/tmp/wbmut/` (`mutants.cjs`, `mut.sh`, `summ.cjs`, `summary.txt`, `res/`, `probe-route.cjs`, `probe-targets.cjs`, `probe/sel.cjs`).

## Verdict

**Changes required.** I found 1 Blocker, 2 Major, 7 Minor and 2 Nit findings.

- The new automatic admission path can never select a PR from a real `pull_request` `workflow_run` payload (W2-01).
- Row 2 lets the older technical route skip staging for a changed hosted test (W2-02).
- The staging/production edition inputs are still only partly protected (W2-03).
- Test adequacy: 28 of 75 behavioural mutants were killed and 47 survived. They cluster in `output-digest.cjs` (14 of 14 survived), the `latestStage` controller range, and secondary route-table branches.

## Executed baseline (pinned `ea724283`, worktree `/tmp/wb2`)

| Command | Result |
|---|---|
| `node --test tests/delivery-observation.test.cjs tests/delivery-admission.test.cjs tests/prototype-admission.test.cjs` | 100 tests, 100 pass, 0 fail, 0 skipped (49 s). The PR 220 replay ran because its endpoints are present. |
| `python3 -m unittest tests.test_issue221_acceptance` | 3 tests OK (67 s) |
| Per file | observation 64/64 (51 s), admission 22/22 (6 s), prototype 14/14 (1 s) |

The only change to the worktree was a symlink to the checkout's `tools/publishing/toolchain/node_modules`.

## Findings

| ID | Sev | Location | Problem (evidence → mechanism → AC) | Suggested test / treatment |
|---|---|---|---|---|
| W2-01 | **Blocker** | `tools/quality/delivery-admission.cjs:622`; fixture `tests/delivery-admission.test.cjs:582-586` | `targets()` keeps only `pull_requests[]` entries whose `item.base?.repo?.full_name === repository`. A real `workflow_run.pull_requests[]` entry has only a minimal repo object, `{id, name, url}`, with **no `full_name`**. I checked this on this repository's own run for PR 222: `gh api repos/…/actions/runs?event=pull_request` shows `base.repo = {id:1400059184, name:'oborskyivitalii', url:…}`. Probe `/tmp/wbmut/probe-targets.cjs` with that shape is rejected with `automatic admission needs exactly one same-repository PR`. `change-admission.yml` catches the error and emits a notice, so **no admission runs for any `pull_request`-triggered completion**: the core of AC03, and the W03/C05 dispositions. Only main-owned staging runs (`issue_comment`/dispatch) and owner dispatch still reach admission. Rows 4–5 never stage, so they always need a manual dispatch. The test fixture invents `full_name`, so mutant A10 (filter removed) survives. | Match on `item.base.repo.id === context.payload.repository.id`, or on `item.base.repo.url === 'https://api.github.com/repos/' + repository`. Replace the fixture with a recorded real payload shape (minimal repo object), and add a negative case for a foreign base repo id/url. |
| W2-02 | **Major** | `tools/quality/delivery-observation.cjs:206-208` | `repositoryOnly = output ? outputRepository \|\| (routedRepository && ![1,3].includes(row)) : routedRepository`. Rows 1 and 3 override the technical route only when the comparison is `equal`. For a hosted-row test file (`tests/analytics.test.cjs`, profiles `staging`/`production`), the technical route is eligible (`technicalSelection` accepts registered `tests/` files; `hostedDependency` checks only content and rights). Probe `/tmp/wbmut/probe/sel.cjs` gives:<br>• comparison `equal`: row 3, staging required;<br>• comparison `null`, `failed` or `different`: row 2, **`repositoryOnly:true`, `stagingInapplicable:true`, H not required**.<br>A failed or timed-out comparison, or a missing one (output job skipped), therefore skips staging for a changed staging test. That is laxer than the equal case and contradicts AC01 row 2 ("required") and the required fixture "a changed staging test". Mutant O01 (override removed) also **survives**: the hosted-row test (`delivery-observation.test.cjs:947`) asserts only `output.row`, not `stagingInapplicable`. | Compute unknown and protected paths independently of the output status, and never let `routedRepository` waive staging when either is non-empty. Test: hosted test-file change × comparison {null, failed, different, equal} should give `stagingInapplicable === false` and H required. Also assert `stagingInapplicable` in the 947 test. Requirements should decide whether row 2 "required" applies literally to non-protected repository paths such as `AGENTS.md` when the comparison is missing (Info). |
| W2-03 | **Major** | `tools/quality/delivery-routing.cjs:877-905` (controller group) | The E02 fix protects only `site/effects/**` and `tools/site/effects.cjs`. Three other inputs feed only the post-build edition: `tools/site/edition.cjs` (`build()` asserts `edition already applied`; it rewrites the public tree after `artifact.cjs build`), `tools/site/edition-retention.cjs` and `site/content/production-social.json`. They are required only by `tools/staging/edition.cjs` and `tools/release/edition.cjs` (plus `local`/`candidate-source` diagnostics). None of them reaches `artifact.cjs build`, so the digest is blind to them. `protectedOutputPath` returns `null` for all three; probe `probe-route.cjs` gives `tools/site/edition.cjs` row 5 (repository, waived) and `site/` paths row 4 (waived). The staging **and production** edition bytes can change with staging skipped (AC01, maintainer intent "stage when published bytes change"). | Derive the protected edition set from the require/read closure of `tools/staging/edition.cjs` and `tools/release/edition.cjs` minus the `artifact.cjs build` closure (or list it explicitly), with a closure ⊆ protected test plus one fixture per member (D03). |
| W2-04 | Minor | `delivery-routing.cjs:930-985` | Route-table branches with no killing test (mutants survived):<br>• R04: the old path of an unknown workflow (delete, or rename out of `.github/workflows/`);<br>• R05: a controller workflow such as `site-color-review.yml` routes to row 3 rather than row 1;<br>• R06: row 1 precedence over row 2 (unknown path with a `different` output must select website);<br>• R09: a hosted-row fixture input such as `tests/fixtures/staging-evidence.cjs`. The existing test only uses a row's own path, which R11 masks;<br>• R12: a hosted row present only at base (removed by the candidate);<br>• R13 and R21: hosted `source_profiles.staging`/`production` edits (named in AC01);<br>• R22: `H-PREFLIGHT`/`H-SOURCE` waiver on row 4;<br>• R24 and R25: rights-manifest member outside the globs (for example a provenance file) and the repository-notice exclusion;<br>• R03: `navigation.yml`, `issue-acceptance.yml` and `delivery-observation.yml` exemptions;<br>• R19: `tools/run_repository_tests.py`. | One `routed()` fixture each, asserting `row` and `stagingInapplicable`. |
| W2-05 | Minor | `tools/quality/output-digest.cjs:24-42, 129-145` | `validate()` and `manifest()` branches are untested. D01–D07 all survive: side `built` check (W05 disposition), digest format, `different` with equal digests, status enum, **base binding**, version, algorithm. Probes confirm the current code rejects each of these correctly. D08 (sort removed) and D09 (path not hashed: renaming a public file with identical bytes keeps the digest) also survive. | Table-driven `validate` cases, one per assertion, including a wrong base. Manifest cases: a rename with the same bytes changes the digest, and a fixed unsorted creation order gives the same digest as the sorted one. |
| W2-06 | Minor | `output-digest.cjs:46-127` | `run`, `failure`, `buildAt` and `compare` have no test at all. D10 (head failure ignored), D11 (worktree not removed), D12 (`failure()` returns the trailing line: the E03 disposition), D13 (timeout signal ignored) and D14 (full `process.env` leaks into the candidate build) all survive. AC01 names "a build failure" and "builds the same tree twice and gets the same digest" as deterministic tests. The author defers the latter (F05/C08), and the policy ROUTE scope does not say so. | Component test with a fake `tools/quality/artifact.cjs` in a temp repo covering: fail, hang (short timeout), empty or symlinked output, a missing revision, the same tree twice; then assert no leftover worktree and only allow-listed env keys. Alternatively, record the deferral explicitly in `issue-221.json`. |
| W2-07 | Minor | `delivery-admission.cjs:258-356, 486-500` | The `latestStage` controller range is only tested with a nonexistent `f…f` SHA.<br>• A03: lower bound removed. A stacked-PR controller older than the merge-base would be accepted.<br>• A04: upper bound removed. A controller newer than the issuer controller would be accepted.<br>• A06: an older controller would block instead of being skipped.<br>• A08: the receipt `binding.base === run.head_sha` check is unenforced.<br>• A21/A22: `created` filter and `known()` regex.<br>All of these survive. (A05 and A07 are killed.) | In the real-Git `collect` test, add staging runs at: a real commit older than the merge-base (skipped, falls through to the next run); a real commit after `context.sha` (blocker); a real controller in range (accepted, `evidence[4].controller`); and a receipt whose binding base differs (rejected). |
| W2-08 | Minor | `delivery-admission.cjs:607-644`, `551-600`; `tools/staging/admission.cjs:386-392`, `512-525` | Untested guards in `targets`/`issuedCheck`/`changeIdentity`/`collect`:<br>• A13: the staging-run event list (`issue_comment`/`workflow_dispatch`);<br>• A15: the PR head-repo check;<br>• A18: the dispatch actor check in `issuedCheck`;<br>• S07: the dispatch actor check in `changeIdentity`;<br>• A20: the PR head moved during collection.<br>The workflow-level `if` partly duplicates A13, A18 and S07. | One negative case each. |
| W2-09 | Minor | `tools/staging/admission.cjs:196-213`; `site-staging-merge.yml` identity `catch` | `verifyOwnerMerge` is implemented and tested (S01–S03 killed). On a violation, though, the only output is a failed `site-staging-merge` run and its artifact. AC03 requires "a visible status on the PR and issue" and a restage. That is not implemented, and the AC03 `automated_scope` in `issue-221.json` does not record it as deferred. | Either implement the PR/issue status with a test, or state the deferral in the AC03 scope (it is tied to AC04 restage). |
| W2-10 | Minor | `output-digest.cjs:60-63`; `change-admission.yml` output step | A per-command timeout (`spawnSync` timeout, 3 min) is caught in `buildAt` and becomes `status:'failed'` with exit 0, so the summary gets no `selection timed out` line. Only the outer `timeout 780` (exit 124) writes it. The route stays correct (row 2), but D09 reporting is partial. D13 survives. | Write `selection timed out` to the summary when either side's reason matches `timed out`. Add a static or unit test. |
| W2-11 | Nit | `change-admission.yml:26` | The concurrency key is `pull_requests[0].number` for PR-triggered runs and `display_title` ("Site staging PR #N") for staging-triggered runs. As a result, two issuers for the same PR can run concurrently instead of superseding each other. | Normalise the key to the PR number, for example by parsing it in the configuration job, or accept and document the race. |
| W2-12 | Nit | `tests/test_issue221_acceptance.py:63-80` | The static checks cover only the top-level trigger keys. They do not assert:<br>• that the `workflow_run.workflows` list includes `Site PR preview and staging` (the W03 fix);<br>• the `!cancelled()` issuer guard (C04);<br>• the `timeout 780` and `GITHUB_STEP_SUMMARY` lines (C07);<br>• the `site-checks.yml` `github.event_name == 'pull_request'` conditions (C02).<br>Each one can be removed without a test failing. | Add regex assertions to `test_secretless_output_jobs` and `test_automatic_change_admission`. |

Info (not counted):
- The head-built digest in the secretless job can be forged by candidate code. It could, for example, append to the runner's `GITHUB_OUTPUT` file from a background process. AC01 accepts this (the R06 residual: it can only waive staging).
- Row 1 ignores nested `.github/workflows/sub/x.yml` (row 5). That is correct, because GitHub does not load nested workflows.

## Mutation results

**Method.**
- Each mutant is one exact-string replacement, applied once in a fresh `git worktree add --detach ea724283`.
- For each mutant I ran only the relevant node suites (column T: O = observation, A = admission, P = prototype).
- A dirty routing or observation file makes 21 CLI-based observation tests fail for environmental reasons: the observer refuses a modified tool checkout. I recorded this with a NOOP comment mutant per file. A mutant counts as **killed** only if it fails a test outside that NOOP set. NOOP mutants on `output-digest`, `delivery-admission` and `staging/admission` caused 0 failures.
- **Limit:** a mutant that breaks only those 21 masked CLI tests would be misclassified as surviving. They are the pre-existing D-rule tests, not the issue 221 tests, which call `selection()` directly.

| ID | Mutation | T | Result | Killing test / note |
|---|---|---|---|---|
| R01 | row 1 mode check removed | O | killed | unknown path wins…; unclassified workflows… |
| R02 | `repositoryWorkflows` exemption removed | O | killed | equal output with tool…; PR 220 replay |
| R03 | `navigation.yml` exemption removed | O,A | survived | W2-04 |
| R04 | row 1 checks newPath only | O | survived | W2-04 |
| R05 | controller-workflow exclusion removed (controller becomes row 1) | O,A | survived | W2-04 (obligations unchanged, route label differs) |
| R06 | row 1 only when output equal (row 2 first) | O | survived | W2-04 |
| R07 | `failed` treated like equal | O | killed | different, failed or missing… |
| R08 | base-side rights ignored | O | survived | practically equivalent (iteration-1 M3) |
| R09 | hosted `tests/` inputs unprotected | O | survived | masked by R11 for a row's own path; fixture inputs untested |
| R10 | hosted inputs, base side ignored | O | survived | W2-04 |
| R11 | hosted row path unprotected | O | survived | masked by R09 (a row lists its own path as an input) |
| R12 | hosted row, candidate side only | O | survived | W2-04 |
| R13 | `source_profiles` ignored | O | survived | W2-04 |
| R14 | `hosted_profiles` ignored | O | killed | hosted test row protects… |
| R15 | changed row file not added | O | killed | hosted test row protects… |
| R16 | registry change not consulted | O | killed | PR 220 replay |
| R17 | row 4 disabled | O,A | killed | equal output with a site source change… |
| R18 | quality allow-list ignored | O,A | killed | quality oracle is closed… |
| R19 | `run_repository_tests.py` unprotected | O | survived | W2-04 |
| R20 | `preview` dropped from hosted row profiles | O | survived | equivalent: 0 rows have `preview` without `staging`/`production` |
| R21 | `production` dropped from hosted source profiles | O | survived | W2-04 |
| R22 | `H-PREFLIGHT`/`H-SOURCE` not waived | O | survived | W2-04 |
| R23 | hosted inputs prefix never matches | O | survived | same as R09 |
| R24 | repository-notice exclusion removed | O | survived | W2-04 |
| R25 | rights-manifest lookup removed | O | survived | W2-04 |
| O01 | rows 1/3 no longer override technical route | O,A | **survived** | W2-02 |
| O02 | `stagingInapplicable` ignores waived | O,A | killed | row 4 test |
| O03 | Python suite not kept on row 5 | O,A | survived | Minor (site-checks now runs Python on every PR) |
| O04 | row 4 hosted waiver removed | O,A | killed | row 4 test |
| O05 | row 5 digest reason not appended | O,A | survived | C03 partly untested |
| O06 | `validate` bypassed | O,A | killed | endpoint binding; real-Git collect |
| O07 | row 2 drops technical route (stricter) | O,A | survived | expected; stricter behaviour |
| D01–D07 | `validate`: built, digest format, `different`, enum, **base**, version, algorithm | O(,A) | all survived | W2-05 |
| D08 | manifest unsorted | O | survived | W2-05 |
| D09 | manifest omits path | O | survived | W2-05 |
| D10 | `compare` ignores head failure | O | survived | W2-06 |
| D11 | no worktree cleanup | O | survived | W2-06 |
| D12 | `failure()` returns last line | O | survived | W2-06 (E03) |
| D13 | timeout signal ignored | O | survived | W2-06, W2-10 |
| D14 | build inherits `process.env` | O | survived | W2-06 |
| A01 | `collect` drops comparison | A | killed | real-Git collect (W04 resolved) |
| A02 | `collect` binds `context.sha` | A | killed | real-Git collect |
| A03 | `latestStage` lower bound removed | A | survived | W2-07 |
| A04 | upper bound removed | A | survived | W2-07 |
| A05 | outside-range attempt skipped, not blocking | A | killed | real-Git collect (`f…f`) |
| A06 | older attempt blocks | A | survived | W2-07 |
| A07 | receipt bound to `context.sha` | A | killed | real-Git collect |
| A08 | `binding.base` check removed | A | survived | W2-07 |
| A09 | `targets` head-SHA filter removed | A | killed | admission starts… |
| A10 | `targets` base-repo filter removed | A | survived | W2-01 (the fixture invents `full_name`) |
| A11 | stale-head check removed | A | killed | admission starts… |
| A12 | staging `head_branch` main check removed | A | killed | admission starts… |
| A13 | staging event list removed | A | survived | W2-08 |
| A14 | owner-author check removed | A | killed | admission starts… |
| A15 | PR head-repo check removed | A | survived | W2-08 |
| A16 | source `head_repository` check removed | A | killed | admission starts… |
| A17 | `issuedCheck` accepts behind controller | A | killed | repository consumers… |
| A18 | `issuedCheck` dispatch actor unchecked | A | survived | W2-08 |
| A19 | `selectedRoutes` always full | A | killed | real-Git collect |
| A20 | PR head recheck removed | A | survived | W2-08 |
| A21 | `created` filter dropped | A | survived | W2-07 |
| A22 | `known()` always true | A | survived | W2-07 |
| S01 | `merged_by` unchecked | P | killed | actual merge identity… |
| S02 | auto-merge timeline unchecked | P | killed | actual merge identity… |
| S03 | `verifyOwnerMerge` not called | P | killed | actual merge identity… |
| S04 | `verifyPR` range unchecked | P | killed | PR staging proof rejects… |
| S05 | `verifyPR` upper range pair removed | P | killed | PR behind main keeps staging… |
| S06 | `finishChangeAdmission` head unchecked | P,A | killed | manual evaluation revokes… |
| S07 | `changeIdentity` dispatch actor unchecked | P,A | survived | W2-08 |

**Totals.** 75 behavioural mutants: 28 killed, 47 survived. Of the survivors, R20 is equivalent, R08 is practically equivalent, and O07 and R23 are stricter or masked by design. By area:
- `output-digest.cjs`: 14 of 14 survived.
- Routing: 8 of 25 killed.
- Observation: 3 of 7 killed.
- Admission: 11 of 22 killed.
- Staging admission: 6 of 7 killed.

Raw per-mutant records are in `/tmp/wbmut/res/<index>` and the summary is in `/tmp/wbmut/summary.txt`.

## Prior-disposition verification

| Prior ID | Claimed disposition | Verified in code | Verified by test or mutant | Status |
|---|---|---|---|---|
| W01 (E01, F01) oracle not closed | `tools/quality/**` minus allow-list, plus hosted `tests/` inputs; rows 1/3 override technical route | Yes (`routing.cjs:877-920`, `observation.cjs:206`) | Allow-list: R18 killed. Hosted fixtures: R09 survives. Override: **O01 survives**. The override applies only when the comparison is `equal` (W2-02). | **Partly resolved** (W2-02, W2-04) |
| E02 staging edition inputs | `site/effects/**`, `tools/site/effects.cjs` protected | Yes for those two | Covered by the "quality oracle is closed" test | **Partly resolved**: `tools/site/edition.cjs`, `edition-retention.cjs` and `site/content/production-social.json` are unprotected (W2-03) |
| C02 Python suite on equal output | `site-checks.yml` steps run on `pull_request` | Yes (three `if:` lines) | No static test (W2-12) | Resolved in code, untested |
| W02 (C01, F02) owner-merge trust | `verifyOwnerMerge` in `verifyMerge` | Yes (`staging/admission.cjs:199`, called before the route split) | S01–S03 killed | Resolved. The AC03 violation status and restage are absent and not recorded as deferred (W2-09) |
| C03 digests in reasons | `outputReason` | Yes | Row 4 asserts the regex. Row 5 append: O05 survives | Mostly resolved |
| C04 issuer on cancelled | `!cancelled()` | Yes (`change-admission.yml` issuer `if`) | None (W2-12) | Resolved in code, untested |
| C05 stale workflow head | `pr.head.sha == workflow_run.head_sha` | Yes | A11 killed | Logic resolved, but **unreachable in production** because of W2-01 |
| C06 newer controller blocks | `latestStage` accept/older | Yes | A05 killed. A03, A04, A06 and A08 survive | Partly tested (W2-07) |
| C07 (W06, E04) timeout reporting | Inner 3 min, outer 780 s, summary on 124 and other failures | Yes for the outer timeout | None. D13 survives | **Partly resolved**: inner timeouts are reported as `failed` with no summary (W2-10) |
| E03 unreadable failure | `failure()` picks the first `*Error` line | Yes (probe returns `"TypeError: bad thing"`) | D12 survives | Resolved in code, untested |
| W05 equal report with failed sides | `validate` requires `built` | Yes (probe rejects) | D01 survives | Resolved in code, untested (W2-05) |
| W03 no admission after staging | trigger on `Site PR preview and staging`; title parse | Yes (YAML and `targets` branch) | Staging branch: A12 killed. YAML list unasserted | Staging trigger resolved. **The `pull_request` trigger path is broken (W2-01)** |
| W04 comparison into `collect` | real-Git `collect` assertions | Yes | A01, A19 and A02 killed | **Resolved** |
| W07 fixtures (deletion, rename, row-1 precedence, submodule) | new observation tests | Yes: delete/rename protected, submodule, unknown over protected | Row-1 over row-2 (R06) and unknown-workflow old path (R04) survive. Controller-range parts: see C06 | Partly resolved (W2-04, W2-07) |
| W08 info items | — | Unchanged. Row 2 now explicit | — | Open for Requirements (see the W2-02 Info note) |
| F04/F13 overclaims, guides | — | Not in White-box scope; not reviewed | — | Not observed |

## Risk to test matrix (summary)

| Risk | Expected oracle (AC text) | Existing check | Gap |
|---|---|---|---|
| Row 1 (unknown: workflow, symlink, gitlink) | website, required | `delivery-observation.test.cjs:982`, `:1018` | old-path and precedence over row 2 (W2-04) |
| Row 2 (different, failed, missing) | selector, **required** | `:971` (only a `site/README.md` and a `tools/dev` path) | protected and technical paths skip staging (W2-02) |
| Row 3 (protected rights, controller, oracle, hosted registry) | selector, required | `:931`, `:947`, `:992`, `:1042`, PR 220 replay | edition inputs (W2-03); `source_profiles`, base-only rows, fixtures, rights-manifest paths (W2-04) |
| Row 4 | lane kept, hosted inapplicable with digests | `:918` | `H-PREFLIGHT`/`H-SOURCE` (R22) |
| Row 5 | repository, inapplicable | `:902` | reason append (O05); Python obligation (O03) |
| Digest producer, `validate` | well-formed, endpoint-bound; repeatable | `:1064`, `:1082` | W2-05, W2-06 |
| `collect` with comparison | equal waives staging evidence; stale head rejected | `delivery-admission.test.cjs:821` | none |
| `targets()` | owner, same-repo, exact head, main-owned staging | `delivery-admission.test.cjs:540` | **unrealistic payload (W2-01)**; A13, A15 |
| `latestStage` range | merge-base ≤ controller ≤ issuer; older skipped, newer blocks | `f…f` only | W2-07 |
| `verifyOwnerMerge` | `merged_by` owner, no `auto_merge_enabled` | `prototype-admission.test.cjs:~320` | violation status (W2-09) |

## Suite mapping

- W2-01, W2-07, W2-08 go in `tests/delivery-admission.test.cjs`, policy check ADMISSION.
- W2-02, W2-03, W2-04, W2-05 go in `tests/delivery-observation.test.cjs`, policy check ROUTE.
- W2-06 is a new component case in `delivery-observation.test.cjs` or a dedicated `tests/output-digest.test.cjs` registered in the pr profile, policy check ROUTE/OUTPUT.
- W2-12 goes in `tests/test_issue221_acceptance.py`, policy checks OUTPUT/ADMISSION.

All of these run in the `site-checks` checks job.

## Limits

- This covers source analysis, local execution and mutation on the pinned candidate only. I observed no Actions run, App issuance or real site build.
- `buildAt` was not executed. W2-03 rests on static reading: `edition.build` asserts the artifact is unedited, and the closure was checked with grep.
- The W2-01 payload shape comes from this repository's live REST run listing. A webhook `workflow_run` payload uses the same minimal PR repo object.
- No coverage tool was run. The mutation set is hand-designed, not exhaustive.
- AC02, AC04, AC05 and the guides were out of scope.
