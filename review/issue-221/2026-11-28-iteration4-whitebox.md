# Issue 221 / PR 222 iteration 4: White-box QA (correction review, first result)

- **Role:** White-box QA, fresh nonauthor launch. I made no edits to the checkout, no commits to its branches, no pushes, no GitHub writes and no merge. GitHub access was read-only: two `gh api` run listings.
- **Prompts:** `agents/reviewers/white-box-qa.md`, `agents/reviewers/README.md` and `AGENTS.md`, all at `5503e527`.
- **Candidate:** branch `work/issue-221-simplify-delivery`, head `5503e5276292b9c86ea3bc34114e4b709e26f769`.
- **Correction delta:** `git diff e7c0b243..5503e527` (17 files, +369/-79).
- **Prior inputs:**
  - `/tmp/review-out/iter3/whitebox.md` (my role's iteration-3 result);
  - `review/issue-221/2026-11-28-iteration3-corrections.md` (author dispositions; these are review subjects, not an oracle).
- **Sources inspected:**
  - `tools/quality/{delivery-admission,delivery-admission-issuer,delivery-observation,delivery-routing,output-digest}.cjs`;
  - `tools/staging/edition.cjs`, `tools/release/{edition,edition-archive}.cjs` and `tools/site/{analytics,social-image,snapshot}.cjs`;
  - `.github/workflows/{change-admission,site-staging-merge,site-color-review,site-checks}.yml`;
  - `tests/{delivery-admission,delivery-observation}.test.cjs` and `tests/test_issue221_acceptance.py`.
- **Isolation:**
  - Baseline worktree `/tmp/wb4`, detached at `5503e527`.
  - One worktree per mutant, `/tmp/wbmut/i4/w<N>`, each committed on a detached HEAD with no branch ref. The NOOP control N00 gave 0 failures.
  - `tools/publishing/toolchain/node_modules` is symlinked from the main checkout.
  - All of my worktrees have been removed. Other `/tmp` worktrees (`ex4`, `rev-*`, `wtb`) were not touched.
- **Artifacts:**
  - harness: `/tmp/wbmut/i4/{mutants.cjs,mut.sh}`;
  - results: `/tmp/wbmut/i4/summary.txt`, the raw `res/<N>` and the node logs in `log/<N>`;
  - closure probe: `/tmp/wbmut/probe4/closure.cjs`;
  - baselines: `/tmp/wbmut/i4/baseline-{node,py}.log`.

## Verdict

**Changes required.** I found 1 Major, 5 Minor and 4 Nit findings.

Most iteration-3 corrections are present in code, and their new tests kill the targeted mutants:
- the row-3 override (N03);
- edition modules (E04–E06, E11);
- `plain()` and the bound (F04, F05);
- `failure()` (D12, F12);
- the `summary` CLI (M06);
- the `failed` CLI file (F11);
- owner and skip filtering in `targets()` (T01–T03);
- the `site-checks` count (Y10);
- the issuer `'missing'` wiring (Y04).

Three problems remain:
- **Major (W4-01):** the C3-03 fix filters bot and skipped comment runs in `configuration` and `targets()`, but not in the workflow-level concurrency group. Any PR comment (bot or owner, not `/stage`) still cancels the in-progress owner admission for that PR. Live run data shows such skipped comment runs are frequent.
- **Test gap on the E3-03/W3-03 fix (W4-02):** the new `'missing'` test cannot tell `'missing'` from `null`. Reverting the fix (G01) survives.
- **Owner visibility on blocked runs (W4-03):** the decision line shows "no route decision was recorded" in the most common blocked case, where staging is required but not yet run.

## Executed baseline (pinned `5503e527`, worktree `/tmp/wb4`)

| Command | Result |
|---|---|
| `node --test tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs tests/prototype-admission.test.cjs` | 103 tests: 103 pass, 0 fail, 0 cancelled, 0 skipped (49.8 s) |
| `python3 -m unittest tests.test_issue221_acceptance` | `Ran 3 tests in 59.9s`, `OK` |

## Findings

| ID | Sev | Location | Problem (evidence → mechanism → AC) | Suggested test / treatment |
|---|---|---|---|---|
| W4-01 | **Major** | `.github/workflows/change-admission.yml:29` (concurrency group), `:30` (`cancel-in-progress: true`); compare `:44-45` (configuration) and `tools/quality/delivery-admission.cjs:673-676` (`targets`) | C3-03 is only partly fixed. Every `issue_comment` on a PR starts a `site-color-review.yml` run named `Site staging PR #N`, with `head_branch: main`, `event: issue_comment` and empty `pull_requests`. Its jobs are skipped unless the comment is the owner's `/stage`. When that run completes it triggers `Change admission preparation`. The second branch of the group expression checks only path, branch and repository, so the run joins `change-admission-Site staging PR #N`, the same group as the owner's PR-workflow and `/stage` admissions. Concurrency is evaluated per workflow, before job `if:`s, and `cancel-in-progress` is true, so the in-progress owner admission for PR N is cancelled (the issuer, or `finalize` after an in-progress check was created). The new run's `configuration` is then skipped (`:44-45`), so nothing re-runs until another trigger or an owner dispatch.<br>Live evidence (read-only `gh api …/site-color-review.yml/runs?event=issue_comment`): seven skipped `Site staging PR #223` runs in about 3 minutes (2026-11-28 19:03–19:06), from `chatgpt-codex-connector[bot]` and from the owner, plus `linear-code[bot]` on #221. The cancellation itself is reasoned from documented concurrency semantics; it is not observed yet because main's `change-admission.yml` does not have the `workflow_run` trigger. Impact: availability of automatic admission (AC01/AC03 automation). This is not an authorization bypass. | Add the same `triggering_actor.login == github.repository_owner && conclusion != 'skipped'` clauses to the group's second branch, so that anything else falls to `github.run_id`. Probe Y13 applied exactly that change and all existing tests still pass. Add a static assertion in `test_automatic_change_admission` that the group expression contains both clauses (it fits beside the existing `inputs.pr_number … github.run_id` assertion). |
| W4-02 | Minor | `tools/quality/delivery-admission.cjs:441-447`; test `tests/delivery-admission.test.cjs:1085-1089` | The `'missing'` test does not discriminate. **G01** (replace `failedReport(...)` with `comparison = null`, which is the exact pre-fix behaviour) **survives**. The real-Git fixture changes `README.md` and a test file, which are not technical-route eligible. With `null`, `outputRoute` already gives row 2 and `stagingInapplicable` equals `routedRepository`, which is false here, so every assertion holds. The point of E3-03/W3-03 was a technical-route change with no report reaching the issuer: it must not keep `repositoryOnly`. That case is untested at both the admission and the observation level. The observation test at `delivery-observation.test.cjs:999-1003` still asserts that `null` keeps the technical route, which is correct for the direct `null` callers. | Real-Git collect: a head that changes only `tools/repository_intelligence.py` (or any `technicalRepository === true` path), `collect(..., 'missing')` gives `stagingInapplicable === false`, `lane !== 'repository'` and `output.row === 2`. Alternatively, at observation level: `selection(dir, base, head, outputDigest.failedReport(base, head, 'x'))` on a technical path gives `repositoryOnly === false`. |
| W4-03 | Minor | `.github/workflows/change-admission.yml:212-216`; `tools/quality/delivery-admission-issuer.cjs:188-200`; `delivery-admission.cjs:617-638` | E3-01 is only partly fixed. `stagingDecision(retained)` reads the retained file. When `collect()` throws `AdmissionBlocked`, `publish()` retains `{state:'blocked', …}` without `output` or `stagingInapplicable` (`issuer.cjs:192-200`). Examples: no staging run yet, a staging attempt outside the range, or a missing required workflow. The decision line then reads "Site staging: no route decision was recorded." That is wrong for the most common first admission of a staged PR, where the route was computed as *required* before the staging lookup threw. The test at `delivery-admission.test.cjs:1097` asserts this fallback text for `{state:'blocked'}` as intended behaviour. | Compute the selection before evidence collection and attach `output` and `stagingInapplicable` to the `AdmissionBlocked` error, or retain them in the blocked record. Test: `publish()` with a snapshot function that throws `AdmissionBlocked` after selection; `stagingDecision(retained)` starts with `Site staging: required (route row`. |
| W4-04 | Minor | `tests/delivery-observation.test.cjs:1098-1104` (F3-09 "every listed pattern is tested") | The per-pattern loop iterates over `routing.protectedOutputInputs` itself, so deleting a pattern also deletes its check. **E07** (`site/output-lock.json`), **E08** (`LICENSE*`) and **E10** (`tools/pages/**`) **survive**. E09 (`.github/actions/**`) and E04–E06 are killed only by separate explicit fixtures. A dropped rights or controller pattern would waive staging for that input with equal output. AC01 says a protected input keeps staging. | Assert the exact pattern list (a frozen snapshot of `protectedOutputInputs`), or add one explicit fixture path per pattern in a list independent of the module, such as `site/output-lock.json`, `LICENSE`, `tools/pages/x.cjs` and so on. |
| W4-05 | Minor | `tests/test_issue221_acceptance.py:68-103` | Several iteration-4 wiring changes are not asserted. Surviving mutants:<br>• **Y03:** the C3-02 main-owned trust clause removed from the concurrency group (the fork-title collision returns);<br>• **Y05:** the `site-staging-merge.yml` identity fallback back to `null` (a technical-route merge with a lost comparison is accepted as waived);<br>• **Y12:** the output-job `comparison:` output disconnected (fail-closed, but the waiver silently never works);<br>• **Y08 / Y09:** the issuer decision line and the postmerge waived heading removed;<br>• **Y02:** `conclusion != 'skipped'` removed from configuration (mitigated by `targets()`, T02 killed);<br>• **Y06 / Y07:** the `failed` call commented out, or run only on exit 124. These have low impact, because the step then fails or writes no output and the issuer falls back to `'missing'`. Y06 also shows that the regex still matches text in a comment. | Assert the group's trust clause, the `failedReport(parents[1],pr.head.sha` fallback in `site-staging-merge.yml`, `comparison: ${{ steps.compare.outputs.comparison }}` in the output job, and `admission.stagingDecision(retained)` in the issuer. Anchor the `failed --base` regex to a non-comment line (`^\s+node .*failed --base`). |
| W4-06 | Minor | `tools/quality/delivery-observation.cjs:207-209`; tests `delivery-observation.test.cjs:982-989`, `:1004-1008` | W3-02 is only partly fixed. The row-3 override is tested (N03 and N08 killed). The row-1 override is still untested: **N06** (row 1 keeps the technical route) **survives**. Changing a technical-eligible path plus an unclassified workflow with equal output should give row 1 and staging required. The row-1 tests assert only `row`, `route` and `stagingInapplicable`, and their paths are not technical-eligible. The row-3 test also does not assert `technicalRepository === true`, so it depends on the registry's first staging test staying technical-eligible. | Run `routed(t, ['tools/repository_intelligence.py', '.github/workflows/new-helper.yml'])` and assert `technicalRepository === true`, `output.row === 1` and `repositoryOnly === false`. In the row-3 test, add `assert.equal(plan.technicalRepository, true)` as a precondition. |
| W4-07 | Nit | `tests/delivery-observation.test.cjs:1086-1097` | The closure test is one level deep and matches only `require('<literal>')` with no spaces. **E12** (`require( '../site/html.cjs' )`) and **E13** (`require(path.join(__dirname, '../site/html.cjs'))`), each adding an unprotected direct dependency to `tools/staging/edition.cjs`, **survive**. E11, the plain literal form, is killed.<br>Probe `/tmp/wbmut/probe4/closure.cjs`: the direct closure is fully protected today. At depth 2, `tools/site/html.cjs#escapeAttribute`, used by `social-image.metadata`, is unprotected. The build also uses it (`render-page.cjs`, `render-records.cjs`), so the digest partly observes it. I confirmed no edition-only path in it. The correction record says the test "walks every relative require", which overstates it. | Use a tolerant pattern (`/require\(\s*['"\`](\.{1,2}\/[^'"\`]+)/`) and fail on any non-literal `require(` in the three entries. Optionally walk depth 2 with a reviewed allow-list of build-observed modules. |
| W4-08 | Nit | `tools/quality/delivery-admission.cjs:657-661`; disposition row W3-09 | The disposition says W3-09 was "fixed in iteration 2 tests (id and url-only cases)", but no id-only fixture exists. **A10b** (id clause removed, URL only) still **survives** at `5503e527`. A10f was not re-run: its code and tests are unchanged, so the iteration-3 result is reused. | Add a `pullRequest(79)` fixture with `base.repo.url` deleted, expecting `[79]`. Correct the disposition text. |
| W4-09 | Nit | `tools/quality/output-digest.cjs:155-160, 189-191` | `plain()` behaviour is only partly asserted:<br>• **F06** (newlines kept) **survives**, because the test input fails only on the backtick check and the length check. With newlines kept, candidate stderr could start a new Markdown block, for example a fake `## Site staging: waived` heading in the output-job summary.<br>• Links, images and HTML are still rendered; W3-10's residual is not addressed.<br>• **F07** and **F08** (reason deduplication, merge-base line) **survive**.<br>• For a `failedReport` both sides share one reason, so the summary prints only `- Merge-base reason: selection timed out`. That attributes a whole-selection timeout to the merge-base. | Assert `!noisy.includes('\n', noisy.indexOf('PR head reason'))`, meaning the reason stays on one line. Label a shared reason `- Reason:`, and test that. Optionally escape `[]()<>!` too. |
| W4-10 | Nit | `tools/quality/output-digest.cjs:196-211`, `:137-141` | CLI `failed` argument validation is untested: **F09** (`--reason` optional) and **F10** (unknown argument accepted) survive. **F02** (failed report with `status:'built'` sides) survives because `validate()` checks side status only when the top-level status is not `failed`. That is harmless, since top-level `failed` gives row 2, but the report can be inconsistent. | `assert.throws` on `main(['failed','--base',b,'--head',h,'--out',f])` and on `--bogus`. Optionally make `validate()` require `failed` sides with a `null` digest for a failed report. |

## Mutation results (iteration 4, `5503e527`)

**Method.**
- Each mutant is one exact-string replacement, checked for a unique match. Y10 replaces the first of three occurrences.
- It is committed on a detached worktree and tested with the named suite (O = `tests/delivery-observation.test.cjs`, A = `tests/delivery-admission.test.cjs`, PY = `python3 -m unittest tests.test_issue221_acceptance`).
- A mutant is **killed** when a test fails.
- **NOOP control N00:** 0 failures. **Y13** is a fix-compatibility probe, not a mutant.

**Totals.** 51 behavioural mutants: **25 killed, 26 survived**. Of the survivors, T04 is stricter, Y06 and Y07 are low impact because of the issuer fallback, and Y02 is defence in depth.

| ID | Mutation | T | Result | Killer / note |
|---|---|---|---|---|
| N03 | row 3 keeps the technical route | O,A | **killed** | "a protected input overrides the technical route" |
| N08 | technical route kept unless row 2 | O,A | killed | same |
| N06 | row 1 keeps the technical route | O,A | **survived** | W4-06 |
| E04 / E05 / E06 | `analytics`, `social-image`, `snapshot` unprotected | O | **killed** | closure test |
| E09 | `.github/actions/**` unprotected | O | killed | explicit fixture list |
| E07 / E08 / E10 | `output-lock.json`, `LICENSE*`, `tools/pages/**` unprotected | O | **survived** | W4-04 |
| E11 | edition requires unprotected `html.cjs` (literal) | O | killed | closure test |
| E12 / E13 | same with a spaced or `path.join` require | O | survived | W4-07 |
| F01 | failedReport status `different` | O,A | killed | validate and collect |
| F02 | failedReport sides `built` | O,A | survived | W4-10 |
| F03 | failedReport drops reason | O,A | killed | summary test |
| F04 / F05 | `plain` keeps backticks / no limit | O | killed | `noisy` assertions |
| F06 | `plain` keeps newlines | O | survived | W4-09 |
| F07 / F08 | summary reason dedupe / merge-base line | O | survived | W4-09 |
| F09 / F10 | CLI `failed`: `--reason` optional / unknown argument | O | survived | W4-10 |
| F11 | CLI `failed` writes no file | O | killed | CLI test |
| F12 / D12 | `failure()` fallback first line / always last line | O | **killed** | new `failure` assertions (D12 survived in iteration 3) |
| M06 | `summary` CLI branch removed | O | **killed** | CLI test (survived in iteration 3) |
| G01 | `'missing'` treated as `null` (pre-fix) | A | **survived** | W4-02 |
| G02 | missing report bound to the controller instead of the merge-base | A | killed | collect `'missing'` |
| H01 / H02 / H06 | decision: waived wording inverted, digests omitted, required/waived swapped | A | killed | `stagingDecision` assertions |
| H03 / H04 / H05 | decision: row-1 text, row-2 text, paths unbounded | A | survived | Nit (wording only; not filed separately) |
| T01 / T02 / T03 | `targets`: owner check removed, skipped check removed, `actor` instead of `triggering_actor` | A | **killed** | bot/skipped cases |
| T04 | only `success` admits (stricter) | A | survived | stricter; informational |
| A10b | id clause removed | A | survived | W4-08 |
| Y02 | configuration `skipped` clause removed | PY | survived | W4-05 (mitigated by T02) |
| Y03 | concurrency main-owned trust removed | PY | survived | W4-05 |
| Y04 | finalize `'missing'` back to `null` | PY | **killed** | count == 2 |
| Y05 | staging-merge identity fallback back to `null` | PY | survived | W4-05 |
| Y06 / Y07 | `failed` call commented out / only on exit 124 | PY | survived | W4-05 (low impact) |
| Y08 / Y09 | issuer decision line / postmerge waived heading removed | PY | survived | W4-05 |
| Y10 | one `site-checks` condition dropped | PY | **killed** | count == 3 (W08 survived in iteration 3) |
| Y11 | configuration owner clause removed | PY | killed | assertIn |
| Y12 | output-job `comparison` disconnected | PY | survived | W4-05 |
| Y13 | (probe) W4-01 fix applied | PY | passes | the fix is compatible with the current suite |

Not re-run, because the code and tests are unchanged since `e7c0b243`: A03, A04, A08 (W3-04), D08–D11, D13, D14 (W3-05), A10f, N07 and M03/M05/M07. I reuse the iteration-3 results for these.

## Disposition verification

| Prior ID | Claimed | Code | Test / mutant | Status |
|---|---|---|---|---|
| C3-01 / W3-01 edition modules | three modules protected; closure test over every relative require | Yes (`delivery-routing.cjs:906-908`); probe: the depth-1 closure of all three entries is protected | E04–E06 and E11 killed; E12 and E13 survive | **Resolved**; the test is literal-only and depth 1 (W4-07) |
| C3-02 / W3-08 fork title in the group | run name only for main-owned staging runs | Yes (`change-admission.yml:29`) | Y03 survives (not asserted) | **Resolved in code**, unasserted (W4-05); bot/skip collision remains (W4-01) |
| C3-03 bot comments start admission | owner `triggering_actor` and not skipped, in configuration and `targets()` | Yes (`:44-45`, `delivery-admission.cjs:673-676`) | T01–T03 and Y11 killed; Y02 survives | **Partly resolved**: they no longer start an admission, but they still cancel one (W4-01) |
| C3-04 open → `/stage` → admission sequence | partly; CI-RUN | — | — | Accepted as recorded; not observed |
| C3-05 / W3-10 / E3-02 reasons | one line, ≤300 characters, no code marks, labelled | Yes (`output-digest.cjs:155-160, 189-191`) | F04 and F05 killed; F06, F07 and F08 survive | **Resolved** except the newline assertion and Markdown/HTML rendering (W4-09) |
| C3-06 `routes[3]` | kept | `collect` uses `slice(0,3)` | (C01/C02 iteration 3) | Accepted |
| E3-01 / E2-03 owner decision | issuer summary decision line; postmerge waived heading | Yes | H01, H02 and H06 killed; Y08 and Y09 unasserted | **Partly resolved**: blocked runs show "no route decision" (W4-03) |
| E3-03 / W3-03 / F3-04 no report keeps the older route | `failed` report on nonzero exit; `'missing'` → failed (row 2) in both issuer evaluations and the identity job | Yes: all four places | Y04 killed; **G01 survives**; Y05 and Y12 survive | **Resolved in code; the test does not discriminate** (W4-02, W4-05) |
| E3-05 waived record without a report | resolved by E3-03 | yes | — | Resolved |
| W3-02 rows 1/3 override | row-3 test added | — | N03 and N08 killed; N06 survives | **Partly resolved** (W4-06) |
| W3-04 `latestStage` bounds | open | unchanged | A03, A04, A08 (not re-run) | Open as recorded |
| W3-05 manifest and failure | partly | `failure` tests added | D12 and F12 killed; D08 and D09 (not re-run) remain | Open as recorded for the manifest |
| W3-06 summary CLI | `failed` and `summary` CLI tested | yes | M06 and F11 killed; F09 and F10 survive | **Resolved** (Nit W4-10) |
| W3-07 single-substring static checks | count, comparison inputs, fallback, owner filter | yes | Y10, Y04 and Y11 killed; Y12, Y06 and Y03 survive | **Partly resolved** (W4-05) |
| W3-09 repository match halves | "fixed in iteration 2 tests" | unchanged | A10b survives | **Not resolved; the disposition text is inaccurate** (W4-08) |
| F3-09 protected member fixtures | every listed pattern tested | loop over the list itself | E07, E08 and E10 survive | **Not effective against deletion** (W4-04) |
| F3-01/02/03/05/06/07/10/11, C3-07, E3-04 | guide, AC and gate text | — | — | Not White-box scope; not judged |

## Risk to test matrix (delta)

| Risk | Oracle | Check now | Gap |
|---|---|---|---|
| No report → staging required, even on the technical route | AC01 row 2 ("timed out → required") | `delivery-admission.test.cjs:1085` (non-technical fixture) | technical-path `'missing'` case (W4-02) |
| Protected input overrides the technical route | rows 1–3 → required | row 3 `:982` | row 1 (W4-06) |
| Post-build edition modules protected | edition inputs stage | closure `:1086` | literal-only, depth 1 (W4-07) |
| Protected list not silently reduced | protected inputs stage | self-referential loop | W4-04 |
| Only owner, non-skipped staging runs start admission | C3-03 | `targets` tests; configuration assertion | concurrency group (W4-01) |
| Concurrency cannot be hijacked or cancelled by others | one owner admission per PR | fallback substring | trust and owner clauses (W4-01, W4-05) |
| Owner sees the decision | E3-01 | `stagingDecision` unit tests | blocked runs (W4-03); wiring (W4-05) |
| Untrusted reason rendering | one bounded line | `noisy` test | newline, Markdown (W4-09) |
| Failed report on any nonzero exit | E3-03 | regex on `failed --base` | comment evasion (Y06, low impact) |

## Suite mapping

- W4-02, W4-03 and W4-08 go in `tests/delivery-admission.test.cjs` (ADMISSION).
- W4-04, W4-06, W4-07, W4-09 and W4-10 go in `tests/delivery-observation.test.cjs` (ROUTE/OUTPUT).
- W4-01 and W4-05 go in `tests/test_issue221_acceptance.py`.

All of these run in the `site-checks` checks job via the issue221 profile.

## Limits

- This covers source analysis, local execution and mutation on the pinned head only. I observed no Actions run of the new `workflow_run` trigger, no App issuance and no real build.
- W4-01 rests on two things:
  - live run listings, which show that the triggering comment runs exist and are frequent;
  - documented concurrency semantics, which give the cancellation. I did not reproduce the cancellation.
- The mutation set is hand-designed and covers the delta plus selected carry-overs. It is not exhaustive. No coverage tool was run.
- I did not review the guides, ACs, gates or the RI/path registry entries.
