# Issue 221 / PR 222 iteration 3: White-box QA (correction review, first result)

- **Role:** White-box QA, fresh nonauthor launch. I made no edits to the checkout, no commits, no pushes and no GitHub writes. My only GitHub access was one read-only `gh api` call listing runs.
- **Prompts:** `agents/reviewers/white-box-qa.md`, `agents/reviewers/README.md` and `AGENTS.md`, all at `e7c0b243`.
- **Candidate:** branch `work/issue-221-simplify-delivery`, head `e7c0b243c06c028f78a9dfaa707559a3f1605933`.
- **Correction delta:** `git diff ea724283..e7c0b243` (18 files, +281/-76).
- **Prior inputs:**
  - `/tmp/review-out/iter2/whitebox.md` (my role's iteration-2 result);
  - `/tmp/review-out/iter3/dispositions.md` (author claims, verified below);
  - prior mutation harness and results in `/tmp/wbmut/`.
- **Peer reports:** the iteration-2 peer reports were used only as finding-ID references.
- **Sources inspected:**
  - `tools/quality/{delivery-admission,delivery-observation,delivery-routing,output-digest}.cjs`;
  - `tools/staging/admission.cjs` and `tools/staging/edition.cjs`;
  - `tools/release/edition.cjs` and `tools/site/{edition,edition-retention,analytics,social-image}.cjs`;
  - `.github/workflows/{change-admission,site-staging-merge,site-color-review,site-checks}.yml`;
  - `tests/{delivery-admission,delivery-observation,prototype-admission}.test.cjs` and `tests/test_issue221_acceptance.py`;
  - `.github/acceptance/issue-221.json` and the issue 221 body (`/tmp/issue-221-v5.md`, AC01 table).
- **Isolation:**
  - Baseline run in worktree `/tmp/wb3`, detached at `e7c0b243`.
  - One worktree per mutant, `/tmp/wbmut/i3/w<N>`, detached at `e7c0b243`. Each mutant was **committed on the detached HEAD** with no branch ref, so the policy-file comparison tests see a clean tree. The NOOP control N00 confirms this: 0 failures.
  - All of these worktrees have been removed. No other `/tmp` directories or worktrees were touched.
- **Artifacts:**
  - harness: `/tmp/wbmut/i3/{mutants.cjs,mut.sh}`;
  - results: `/tmp/wbmut/i3/summary.txt` (one line per mutant) and the raw `res/<N>`;
  - probes: `/tmp/wbmut/probe3/{sel3.cjs,t3.cjs,t3b.cjs,closure.cjs}`;
  - Python log: `/tmp/wbmut/py-iter3.log`.

## Verdict

**Changes required.** I found 1 Major, 7 Minor and 2 Nit findings.

The Blocker W2-01 is fixed: it was confirmed against a real payload and its new test kills the relevant mutants. The output-digest `validate()` tests now kill D01–D07, and the new static workflow assertions kill 6 of 10 workflow mutants.

Two problems remain:
- **Major (W3-01):** the edition-input protection (W2-03) is still incomplete. Two post-build edition modules, `tools/site/analytics.cjs` and `tools/site/social-image.cjs`, route to row 5 with staging waived.
- **Test gap (W3-02):** the override that makes rows 1 and 3 cancel the technical route is untested.

## Executed baseline (pinned `e7c0b243`, worktree `/tmp/wb3`)

The only change to the worktree was an untracked symlink to `tools/publishing/toolchain/node_modules`.

| Command | Result |
|---|---|
| `node --test tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs tests/prototype-admission.test.cjs` | 102 tests: 102 pass, 0 fail, 0 cancelled, 0 skipped (50.5 s) |
| `python3 -m unittest tests.test_issue221_acceptance` | `Ran 3 tests in 60.379s`, `OK` (log in `/tmp/wbmut/py-iter3.log`) |

## Findings

| ID | Sev | Location | Problem (evidence → mechanism → AC) | Suggested test / treatment |
|---|---|---|---|---|
| W3-01 | **Major** | `tools/quality/delivery-routing.cjs:887-907` (controller group); consumers `tools/staging/edition.cjs:7,10,32`, `tools/release/edition.cjs:26` | W2-03 is only partly resolved. The patch adds `tools/site/edition*.cjs` and `site/content/production-social.json`, but other modules are also applied only after the compared `artifact.cjs build`:<br>• `tools/site/analytics.cjs#stripForPreview` is used only by the staging edition `render()` and by preview. `build.cjs` uses only `compile`.<br>• `tools/site/social-image.cjs#metadata` is used only by the staging `shareMetadata`, `tools/release/edition.cjs` and `edition-archive.cjs`. `snapshot.cjs` uses only `validate`.<br>Probe `/tmp/wbmut/probe3/sel3.cjs` with an `equal` comparison gives `tools/site/analytics.cjs` and `tools/site/social-image.cjs` row 5, `route: repository`, `stagingInapplicable: true`, H not required. A change to only the edition-time function therefore changes the staging and production bytes (analytics script stripping, og/social tags) with equal digests and no staging. AC01 intent: "staging runs only when the public output … changes". The list is hand-maintained and no closure test exists, so W2-03's suggested closure ⊆ protected check is still missing. (`tools/site/snapshot.cjs` and `html.cjs` also route to row 5; they are used in the build too, so the digest partly observes them. I did not confirm edition-only paths for them.) | Protect `tools/site/analytics.cjs` and `tools/site/social-image.cjs`, or move their edition-only functions under a protected path. Add a test that computes the require closure of `tools/staging/edition.cjs` and `tools/release/edition.cjs`, removes the files whose edition-used exports are covered by the build, and asserts the rest give `protectedOutputPath(...) !== null`. Alternatively, keep an explicit list with one fixture per member. |
| W3-02 | Minor | `tools/quality/delivery-observation.cjs:209`; tests `delivery-observation.test.cjs:947` (row 3) and `:982` (new test, row 2 only) | The W2-02 fix states that rows 1 to 3 cancel the technical route, but only row 2 is tested. Two mutants survive:<br>• **N03:** row 3 keeps the technical route (`![1,2].includes(row)`);<br>• **N06:** row 1 keeps it.<br>Under N03, a changed hosted staging test (`tests/analytics.test.cjs`, technical-eligible per the probe) with equal output would become `repositoryOnly` and skip staging. That is the AC01 fixture "a changed staging test with identical output". The row-3 test at `:947` still asserts only `output.row`. | In the `:947` test, assert `plan.repositoryOnly === false`, `plan.stagingInapplicable === false` and H `required` for the hosted test file with `equal`. Add a row-1 case with a technical-eligible path plus an unclassified workflow and `equal`, expecting `repositoryOnly === false`. |
| W3-03 | Minor (AC conflict; Requirements decision) | `delivery-observation.cjs:207-210`; `change-admission.yml:122-125` (no-report branches) | When no report reaches the issuer, `repositoryOnly = routedRepository`, the pre-221 technical route. This happens on outer `timeout 780` (exit 124), an output-job failure, or a broken output wiring (see W3-07, W10). Probe results with comparison `null`:<br>• `tests/analytics.test.cjs` and `tests/fixtures/staging-evidence.cjs`: `repositoryOnly: true`, `stagingInapplicable: true`, H not required;<br>• the same files with `failed`: staging required.<br>So the same changed staging test needs staging after an inner (per-command) timeout but not after an outer timeout. AC01 row 2 reads "a build failed or **timed out** → required". The implementation and the guide (`SITE-CHECK-PROFILES.md:791`, "a missing … comparison keeps the selector route, and a present comparison cancels the technical route") keep the older route. The record is also inconsistent: `output.row` is `2`, `route: 'selector'`, while `repositoryOnly` is `true`. This is not a regression against main, but it contradicts the AC text. | Requirements should decide. If row 2 applies literally, the issuer should pass an explicit `{status:'failed'}` marker when `needs.output.result != 'success'` or there is no report, and the selection should then cancel the technical route. Test: the hosted test file with a missing report gives `stagingInapplicable === false`. Otherwise, amend the AC01 row 2 text and make `output` report `row: null` or "no report" when the route is technical. |
| W3-04 | Minor | `/tmp/review-out/iter3/dispositions.md`; `delivery-admission.cjs:488-500` | W2-04 (route-table branch fixtures), W2-07 (`latestStage` controller range) and W2-08 (`targets`/`issuedCheck`/`changeIdentity` negative cases) have **no disposition**, neither fixed nor deferred. Re-run: A03 (lower bound removed), A04 (upper bound removed) and A08 (`binding.base` check removed) **still survive**. A stacked-PR controller older than the merge-base, or one newer than the issuer controller, would be accepted unnoticed. | Disposition these explicitly. For W2-07, add the real-Git staging-run cases listed in W2-07. |
| W3-05 | Minor | `tools/quality/output-digest.cjs:23-42, 44-75, 76-127`; test `delivery-observation.test.cjs:1163` | The manifest part of W2-05 is not addressed: **D08** (unsorted) and **D09** (path not hashed, so a same-bytes rename keeps the digest) still survive. **D12** (`failure()` returns the last line) also survives despite the new assertion. The input `'x\nTypeError: bad\n    at …\nNode.js v24\n'` filters down to `['x','TypeError: bad']`, so `lines.pop()` returns the same value; the E03 regression is undetected. D10, D11, D13 and D14 (`run`/`buildAt`/`compare`) are deferred to CI-RUN. That gate covers only build-twice reproducibility and duration, not head-failure handling, worktree cleanup, the timeout signal or the env allow-list. | `failure('TypeError: bad\nmore context\n')` should equal `'TypeError: bad'`. Manifest cases: a rename with identical bytes changes the digest, and a created-in-reverse-order tree gives the same digest. Add a fake-`artifact.cjs` component test for D10, D11, D13 and D14, or state their deferral in the AC01 `automated_scope`. |
| W3-06 | Minor | `output-digest.cjs:179-184` (`summary` CLI), `:148-176` | Both workflows call `node … output-digest.cjs summary "$report"`, but only the `summary()` function is tested:<br>• **M06** (CLI branch removed, so `summary` falls into the `compare` usage assert and throws) survives;<br>• **M07** (CLI prints nothing) survives.<br>Under the default `bash -e`, M06 would fail the output step after `comparison=` is written, so the owner summary is lost and the job goes red. **M03** (merge-base line omitted) and **M05** (the equal verdict says "staging is required") also survive. The test matches only `/Public output is equal/`. | `main(['summary', file])` on a temp report: assert stdout equals `summary(report)` and that the output has both `Merge-base` and `PR head` lines. Assert the full equal verdict sentence. |
| W3-07 | Minor | `tests/test_issue221_acceptance.py:68-90` | The static assertions are single substring checks. Four workflow mutants survive:<br>• **W08:** one of the three `site-checks.yml` `pull_request ||` conditions dropped (Python suite or scanners no longer run on PRs). `assertIn` succeeds on any one occurrence.<br>• **W10:** issuer `OUTPUT_COMPARISON` disconnected (`''`). Every PR then gets a null comparison and the AC01 waiver silently stops working; combined with W3-03, the technical route is kept.<br>• **W07:** the dispatch concurrency fallback is changed.<br>• **W06:** the summary is redirected, but the asserted text still appears in a comment. | Assert `checks.count(cond) == 3`, or the condition per named step. Assert `OUTPUT_COMPARISON: ${{ needs.output.outputs.comparison }}` in the issuer's evaluate step and `comparison: ${{ steps.compare.outputs.comparison }}` in the output job. Anchor the summary assertion to a non-comment `run:` line. |
| W3-08 | Minor | `change-admission.yml:25-28` | The concurrency group falls back to `workflow_run.display_title` whenever `pull_requests` is empty. GitHub always leaves it empty for fork PRs, and a `pull_request` run's `display_title` is the PR title. With `cancel-in-progress: true`, a fork PR titled `Site staging PR #222` cancels the owner's in-progress admission or issuer for PR 222 each time its listed workflows complete. Its own `configuration` job is then skipped (`head_repository` check), so nothing re-runs. A stale-head completion of a listed workflow can likewise cancel the in-progress admission of the new head; its own run then stops at `stale workflow head`. The ea724283 key already used `display_title` for staging runs. This change extends the collision to PR-run admissions. Impact is availability only; owner dispatch retries. I did not observe this on live GitHub; it is reasoned from documented `workflow_run` semantics. | Fall back to a run-unique group (`github.run_id`) unless `workflow_run.head_repository.full_name == github.repository`. Alternatively, disable cancel-in-progress for the issuer job. Add a static assertion. |
| W3-09 | Nit | `delivery-admission.cjs:624-630` | The new repository match has untested halves:<br>• **A10b** (id clause removed, URL only) survives, because every same-repo fixture also has the URL;<br>• **A10f** (`Number.isInteger` guard removed) survives. Without the guard, a foreign item lacking `id` would match when `payload.repository` is absent (`undefined === undefined`). This is practically equivalent, since real events always carry `payload.repository`.<br>The real minimal payload is confirmed (`gh api …/actions/runs?event=pull_request` gives `base.repo = {id:1400059184, name, url}`). Probes `t3.cjs`/`t3b.cjs` give `[222]` both with and without `payload.repository`. | Add an id-only fixture (URL deleted), and a foreign item without `id` while `payload.repository` is absent. |
| W3-10 | Nit | `output-digest.cjs:171` | `summary()` writes `- Reason: <reason>` unescaped into Markdown. The reason is the first error line of candidate-controlled stderr, so it can contain links, images or HTML in the job summary. The output job is secretless, so the impact is cosmetic or phishing only. | Wrap the reason in a code span with backticks escaped, or strip Markdown and HTML metacharacters. |

## Mutation results (iteration 3, `e7c0b243`)

**Method.**
- Each mutant is one exact-string replacement, checked for a unique match.
- It is applied in a fresh detached worktree, committed there with no branch, and tested with the named suite (O = observation, A = admission, P = prototype, PY = `python3 -m unittest tests.test_issue221_acceptance`).
- A mutant is **killed** when a test fails.
- **NOOP control N00:** 0 failures. Committing removes the 21-test environmental masking that limited iteration 2.

**Totals.** 56 behavioural mutants: **32 killed, 24 survived**.

| ID | Mutation | T | Result | Killer / note |
|---|---|---|---|---|
| N01 | (=O01) technical route always kept | O,A | **killed** | different or failed output overrides… |
| N02 | revert to the iteration-2 `![1,3]` rule | O,A | **killed** | same |
| N03 | row 3 keeps the technical route | O,A | **survived** | W3-02 |
| N06 | row 1 keeps the technical route | O,A | **survived** | W3-02 |
| N04 | row-4 clause dropped (stricter) | O,A | survived | stricter. No row-4 + technical-route fixture (Nit) |
| N05 | no report drops the technical route (stricter) | O,A | killed (6) | pre-existing technical-route tests |
| N07 | (=O05) row-5 reason not appended | O,A | survived | Nit, carried over |
| A10a | base-repo filter removed | A | **killed** | fork case (was A10, survived in iteration 2) |
| A10b | id clause removed | A | survived | W3-09 |
| A10c | URL clause removed | A | killed | URL-only case |
| A10d | id equality ignored | A | killed | fork case |
| A10e | URL compare back to `full_name` | A | killed | minimal fixture |
| A10f | `Number.isInteger` guard removed | A | survived | W3-09 (practically equivalent) |
| A09 | head-SHA filter removed | A | killed | |
| C01 | `collect` reverts to 4 routes | A | killed | evidence length 4 |
| C02 | `collect` uses 2 routes | A | killed | |
| A03 / A04 / A08 | `latestStage` lower bound, upper bound, binding base | A | **survived** | W3-04 (unchanged from iteration 2) |
| E01 / E02 / E03 | edition glob removed, glob narrowed, `production-social` removed | O | killed | quality oracle closed… |
| S02a / S02b / S02c | auto regex only `auto_merge_enabled`, any `auto_`, check removed | P | killed | auto_* loop and `auto_merge_disabled` case |
| D01–D07 | `validate`: built, digest format, different, enum, base, version, algorithm | O | **all killed** (all survived in iteration 2) | validation and owner summary |
| D08 / D09 | manifest unsorted, path not hashed | O | survived | W3-05 |
| D10 / D11 / D13 / D14 | `compare`/`buildAt`/`run` | O | survived | W3-05 (deferred) |
| D12 | `failure()` returns the last line | O | **survived** | W3-05: the test input cannot distinguish it |
| M01 / M02 / M04 | summary: timeout detection, reasons, digest | O | killed | |
| M03 / M05 | summary: base line omitted, equal verdict wording | O | survived | W3-06 |
| M06 / M07 | `summary` CLI branch removed, prints nothing | O | survived | W3-06 |
| W01 / W02 | workflow list drops staging, issuer `!cancelled()` removed | PY | killed | `test_automatic_change_admission` |
| W03 / W04 / W05 / W09 | `timeout 780`, summary call in change-admission and staging-merge, timeout message | PY | killed | `test_secretless_output_jobs` |
| W06 | summary redirected (text kept in a comment) | PY | survived | W3-07 |
| W07 | dispatch concurrency fallback | PY | survived | W3-07 |
| W08 | one of three `site-checks` conditions dropped | PY | survived | W3-07 |
| W10 | issuer `OUTPUT_COMPARISON` disconnected | PY | survived | W3-07 |

**Comparison with iteration 2, for the changed areas.**
- Iteration-2 survivors now killed: O01→N01, A10→A10a, D01–D07, and the static workflow assertions (W2-12) for W01–W05 and W09.
- Iteration-2 survivors still alive: A03, A04, A08, D08–D14 and O05→N07.

## Disposition verification

| Prior ID | Claimed disposition | Code | Test or mutant | Status |
|---|---|---|---|---|
| W2-01 (Blocker) `targets()` with a real payload | match `base.repo.id` against `payload.repository.id`, or `base.repo.url`; minimal fixture; foreign and URL-only cases | Yes (`delivery-admission.cjs:621-631`). Live REST shape confirmed; the probe accepts it with and without `payload.repository` | A10a, A10c, A10d and A10e killed; A10b and A10f survive (Nit) | **Resolved** |
| C2-01 collect required the PR-event "Staging admission" job | `routes.slice(0,3)` always; staging run verified directly | Yes (`:481-484`). The PR-event `pr-admission` job runs `verifyRepositoryPR`, which needs the App admission, so dropping it as evidence removes a circular dependency. The issuer still posts `Staging admission` (`beginChangeAdmission`/`finishChangeAdmission`) | C01 and C02 killed | **Resolved** |
| C2-02 / F2-05 `auto_squash`/`auto_rebase` | `/^auto_[a-z]+_enabled$/` | Yes (`staging/admission.cjs:210`) | S02a, S02b and S02c killed; the `auto_merge_disabled` case is accepted | **Resolved** |
| W2-02 / E2-01 / F2-10 technical route kept on a different or failed output | only row 5, or row 4 with a repository route, stays repository-only; rows 1–3 cancel | Yes (`delivery-observation.cjs:207-210`). Probe: a hosted test file with `different`/`failed` requires staging, and with `equal` gives row 3, required | Row 2 tested (N01, N02 killed). Rows 1 and 3 untested (N03, N06 survive) | **Partly resolved** (W3-02). No-report behaviour is an open AC conflict (W3-03) |
| W2-03 edition inputs | `tools/site/edition*.cjs` and `production-social.json` protected | Yes (`delivery-routing.cjs:903-906`) | E01–E03 killed | **Partly resolved**: `analytics.cjs` and `social-image.cjs` edition functions are unprotected; no closure test (W3-01) |
| C2-06 / E2-02 / W2-10 inner timeout reported without a summary | `summary()` and `summary REPORT` CLI written on every report | Yes: both workflows. An inner timeout gives "Selection timed out: site staging is required" | `summary()` killed M01, M02 and M04; CLI untested (M06, M07) | **Resolved in code**; CLI untested (W3-06) |
| E2-03 owner visibility | output job summary | Yes | as above | Resolved (Exploratory owns UX) |
| C2-04 / E2-07 / W2-11 concurrency | one group per PR | Yes (`change-admission.yml:27`) | key substring asserted; W07 survives | **Resolved** for same-repo events; the fork-title collision remains (W3-08) |
| W2-05 `validate`, summary and `failure` tests | added | — | D01–D07 killed. D08, D09 and D12 survive | **Partly resolved** (W3-05) |
| W2-12 static workflow assertions | added | — | 6 of 10 workflow mutants killed | **Partly resolved** (W3-07) |
| F2-02 AC01 unmapped obligations | open items listed in AC01 and CI-RUN | Yes (`issue-221.json` AC01 `automated_scope`, CI-RUN gate) | n/a | Recorded. CI-RUN does not cover D10, D11, D13 or D14 (W3-05) |
| F2-04 / C2-03 / W2-09 violation status | declared not implemented in AC03 | Yes (AC03 `automated_scope`) | n/a | **Resolved as a recorded deferral** |
| F2-03 residual risk | CONTRIBUTING and TRUST gate | TRUST gate present in `issue-221.json` | n/a | Recorded (not White-box scope) |
| W2-06 `buildAt`/`compare` tests | deferred to CI-RUN | — | D10, D11, D13 and D14 survive | Deferral accepted only for build-twice and duration; see W3-05 |
| W2-04, W2-07, W2-08 | **none** | unchanged | A03, A04 and A08 survive | **Undispositioned** (W3-04) |
| C2-05, C2-07, C2-08, C2-09, F2-06, E2-08, F2-01 | not changed, with rationale | unchanged | — | Not White-box scope; not independently judged. C2-08: candidate `delivery-*.cjs` are not executed in staging; the controller is main's `tools/quality`, as `site-staging-merge.yml` copies it from `github.sha` |
| E2-04 behind-main wording | guide text | not reviewed (guides are out of White-box scope) | — | Not observed |

## Risk to test matrix (changed areas)

| Risk | Oracle (AC/issue) | Check now | Gap |
|---|---|---|---|
| Real `workflow_run` PR selection | same-repository owner PR at the exact head | `delivery-admission.test.cjs:582-635` (minimal shape, fork, URL-only) | id-only case (W3-09) |
| Row 2 cancels the technical route | different or failed → required | `delivery-observation.test.cjs:982` | — |
| Rows 1 and 3 cancel the technical route | unknown or protected → required | none asserts `repositoryOnly`/`stagingInapplicable` | W3-02 |
| No report | AC01 row 2 "timed out → required" | `:982` asserts that the technical route is kept | W3-03 (contract decision) |
| Edition inputs protected | post-build edition inputs must stage | `:1077-1082` (3 paths) | `analytics.cjs`, `social-image.cjs`, closure (W3-01) |
| Owner merge is not an auto-merge | any `auto_*_enabled` refused | `prototype-admission.test.cjs:331-338` | — |
| Report validation | well-formed, endpoint-bound | `:1116-1150` | — |
| Manifest and build | sorted, path-bound, failure, cleanup, env | `:1100-1115` (partial) | W3-05 |
| Owner summary | equal/different/timed out/failed with digests | `:1144-1167` (function) | CLI (W3-06) |
| Workflow wiring | trigger list, `!cancelled`, timeout, summary, site-checks conditions, comparison wiring | `test_issue221_acceptance.py` | W3-07 |
| One concurrency group per PR | supersede per PR without foreign interference | substring assertion | W3-08 |

## Suite mapping

- W3-01, W3-02, W3-03 and W3-05 go in `tests/delivery-observation.test.cjs` (policy check ROUTE).
- W3-04 and W3-09 go in `tests/delivery-admission.test.cjs` (ADMISSION).
- W3-06 goes in `delivery-observation.test.cjs` (ROUTE/OUTPUT).
- W3-07 and W3-08 go in `tests/test_issue221_acceptance.py` (OUTPUT/ADMISSION).

All of these run in the `site-checks` checks job via the issue221 profile.

## Limits

- This covers source analysis, local execution and mutation on the pinned head only. I observed no Actions run, App issuance or real site build.
- `buildAt` was not executed. The W3-01 edition-only claims rest on reading the source and on grep: `build.cjs` uses only `analytics.compile`, and `snapshot.cjs` uses only `social-image.validate`.
- The W3-08 fork-title collision is reasoned from documented `workflow_run` semantics: `pull_requests` is empty for forks, and `display_title` is the PR title. I did not reproduce it.
- The mutation set is hand-designed and covers the correction delta plus prior survivors. It is not exhaustive. No coverage tool was run.
- I did not review AC02, AC04, AC05 or the guide wording.
