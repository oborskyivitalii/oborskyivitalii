# Issue 221 / PR 222, iteration 4: Exploratory / Interaction QA (correction delta)

Verdict: **request changes, one blocker.** As GitHub parses it, `.github/workflows/change-admission.yml` is an invalid workflow file. YAML reads the space before `#` in the concurrency `group` value as the start of a comment, so the value is cut off. GitHub already rejects the file at heads e7c0b243 and 5503e527: each push produced a failed run with no jobs. Once merged, Change admission would never run, not even as the dispatch retry (E4-01).

Most of the iteration 3 corrections in my area hold when run:
- The new `failed` report form works.
- A timeout or missing comparison now keeps staging (row 2).
- Reasons are bounded and labelled.
- The three edition modules are protected.
- Bot and skipped comment runs no longer start admission.

Two medium problems remain in the owner journey:
- A bot or chatter comment still cancels an in-flight owner admission through the concurrency group (E4-02).
- The new decision line says "no route decision was recorded" whenever admission is blocked. Blocked is the usual state for a PR that needs staging (E4-03).

## Identity and isolation

- Reviewer: nonauthor Exploratory / Interaction QA, the same role instance lineage as iterations 2 and 3.
- Inputs:
  - my iteration 3 report `/tmp/review-out/iter3/exploratory.md`, with raw evidence in `/tmp/ex3-work/`;
  - the author dispositions in `review/issue-221/2026-11-28-iteration3-corrections.md`.
- I read no peer iteration 4 output. `/tmp/review-out/iter4/` already held other files, which I did not open.
- Contract `agents/reviewers/README.md`: sha256 725c8432ec1f2fea… (unchanged). Role `exploratory-interaction-qa.md`: sha256 280feac9d22508fb… (unchanged).
- Candidate: worktree `/tmp/ex4` at 5503e5276292b9c86ea3bc34114e4b709e26f769. The delta e7c0b243..5503e527 has 17 files. I made no change to `/home/user/oborskyivitalii`. I wrote nothing to GitHub; I only made REST reads.
- Scratch:
  - `/tmp/ex4-repo`: a local clone with synthetic commits listed in `out/commits.txt`. Removed afterwards.
  - Scripts: `/tmp/ex4-work/{scen.sh,targets.cjs,decide.cjs,blocked.cjs,dbg.test.cjs}`.
  - Raw evidence: `/tmp/ex4-work/out/`. I kept it.
- Environment: Node v22 locally; CI pins 24.19.0. `npm ci` for the toolchain ran in my worktree.
- Bound: about 45 tool calls, 12 real `compare` runs (10–46 s each) and about 90 `selection()` evaluations.

## Charter

1. Run `output-digest.cjs summary` on equal, different, failed and timed-out reports, including the new `failed --base --head --reason --out` CLI and a long, noisy failure reason.
2. Check the issuer's `stagingDecision()` for rows 1–5 and for a `'missing'` comparison. Snapshots are built from real `selection()` output, and the issuer's blocked path is included.
3. Check that `tools/site/analytics.cjs`, `social-image.cjs` and `snapshot.cjs` are protected, together with their neighbours.
4. Feed real staging-run payloads triggered by bot and owner comments to `targets()`. Check the concurrency group the same way.
5. Read the updated guide passages as the owner on an iPad would, and probe their claims.
6. Run the regression suites.

## Scenarios: commands and observed results

### (a) Output summary (`node tools/quality/output-digest.cjs summary FILE`), in `out/summaries.txt`

| # | Report | Observed verdict and lines | Result |
|---|---|---|---|
| A1 | Real different, PR #176 c0d8e831→d2a84fdc (10 s) | "Public output differs: site staging is required." plus two digest bullets | pass |
| A2 | Real equal, guide line appended (34 s) | "Public output is equal. Change admission decides whether staging is waived (it stays required when a protected input changed)." | pass. It no longer implies a waiver (E3-01 digest half fixed). It still gives no waived/required answer, although the guide says it does (E4-05) |
| A3 | Real equal, `production-social.json` newline | same as A2. The admission line (C) says "required, row 3, …production-social.json" | pass |
| A4 | Real failed, comment in `tools/site/edition.cjs` (stale generated output; the reason is 3193 characters) | "could not be built", then "PR head reason: /opt/node22/bin/node tools/quality/artifact.cjs failed: Error: Generated-only output is stale: index.html, snapshots/…, …". The longest line is 320 characters | **pass (E3-02 fixed)**. Labelled by side, one line, truncated with "…". Residual: the absolute Node path, and no count of the omitted paths |
| A5 | Real failed, `}` appended to `tools/site/build.cjs` | "PR head reason: … SyntaxError: Unexpected token '}'" | pass |
| A6 | `failed --reason "selection timed out"` (the exit-124 path), then `summary` | "Selection timed out: site staging is required."; both sides "not built"; **"Merge-base reason: selection timed out"** | consequence fixed (E3-03). The reason is wrongly attributed to the merge-base only (E4-05) |
| A7 | `failed --reason "selection failed (exit 2)"` | "Public output could not be built: site staging is required." plus "Merge-base reason: …" | as A6 |
| A8 | Synthetic noisy head reason: newlines, a fenced block, `## Site staging: waived (route row 5)`, `<img onerror>`, `[Approve](https://…)`, a table pipe, U+2028, 5000 × `x` (`out/noisy.txt`) | One line, 554 characters in total. Backticks and CR/LF are stripped, but the Markdown link, the HTML, the pipes, U+2028 and the text "Site staging: waived (route row 5)" survive | bounded. Can spoof the decision text (E4-08, low) |

CLI argument probes, in `out/failed-cli.txt`:
- A missing `--reason` gives "--reason required", exit 1.
- An unknown `--extra` is refused.
- With `--reason --out x`, the shifted pair is refused as "unknown argument out/fz.json" and no file is written.
- An empty `--base` is refused.
- A non-SHA base is accepted by the CLI, and `selection()` then throws "output digest base differs", so it fails closed.
- `failedReport` passes the `selection()` validation and gives row 2, `stagingInapplicable:false`.

### (b) `stagingDecision()` on real `selection()` snapshots (`node decide.cjs …`), in `out/decide-fake.txt` and `out/decide-more.txt`

Base 5503e527. "real" means the real compare report for that commit. The other columns use fake reports derived from it. `missing` reproduces the issuer's `failedReport(base, head, 'no output comparison reached the issuer')`.

| Commit (change) | Equal (real) | Different | Failed | Missing | `null` (non-issuer caller) |
|---|---|---|---|---|---|
| guide (`SITE-STAGING.md`) | **waived, row 5**, equal output, both digests | required, row 2 | required, row 2 | required, row 2 | required, row 2 |
| ri (`tools/repository_intelligence.py`) | waived, row 5 | required, row 2 | required, row 2 | **required, row 2** | "waived (route row 2, existing technical route)" |
| workflow (`change-admission.yml`) | **required, row 1** "an unknown path or workflow changed" | row 1 | row 1 | row 1 | row 1 |
| social (`production-social.json`) | **required, row 3** "…: site/content/production-social.json" | row 2 | row 2 | row 2 | row 2 |
| analytics / social-image / snapshot | (fake equal) **required, row 3** naming the file | row 2 | row 2 | row 2 | row 2 |
| edition (`tools/site/edition.cjs`) | (fake equal) required, row 3 | row 2 | row 2 | row 2 | row 2 |
| sitereadme (`site/README.md`) | **waived, row 4**, equal output | row 2 | row 2 | row 2 | row 2 |
| multi7 (seven protected files) | required, row 3, **only five paths listed, with no "and 2 more"** | | | | |

Text observed in the failed and missing columns:
- "Site staging: required (route row 2, the public output differs or was not compared). **Merge-base null, PR head null.**"
- "…PR head null." when only the head failed. See E4-04.

The rows match the guide's route table. The 'missing' disposition is verified: E3-03 is fixed and E3-05 is resolved for the issuer.

**The issuer's blocked path** (`GITHUB_RUN_ATTEMPT=1 node blocked.cjs`, in `out/blocked.txt`):
- Set-up: the real `delivery-admission-issuer.publish()` with a fake App issuer. The snapshot raises `AdmissionBlocked`. Collect throws this when no staging run exists yet for the head, or when a required workflow has not finished (`latestStage` and `selectedRun` → `requireEvidence`).
- The record retained in the catch path has only these keys: `state, lane, pr, candidate, controller, error, nextAction, authority`.
- The workflow reads that file back, so the admission summary line becomes **"Site staging: no route decision was recorded."** The check's lane reads "unclassified". See E4-03.

### (c) Protection of edition-only modules

Covered by table (b):
- `tools/site/analytics.cjs`, `social-image.cjs` and `snapshot.cjs`: row 3, staging required even with equal output.
- `edition-retention.cjs` and `tools/staging/edition.cjs`: also row 3 (multi7).
- A real compare of each of the three gives `failed` (stale generated output), so row 2 applies even without the protection.

The closure test named in the disposition exists in `tests/delivery-observation.test.cjs` near line 1090, and it passes. **Verified (C3-01/W3-01).**

### (d) `targets()` with real staging-run payloads triggered by comments (`node targets.cjs`), in `out/targets.txt`

Source: `gh api 'repos/oborskyivitalii/oborskyivitalii/actions/runs?event=issue_comment&per_page=5'`. All five runs are "Site staging PR #223", `site-color-review.yml`, `main`, `issue_comment`, `completed`, `skipped`.

| Run | triggering_actor | conclusion | Observed | Result |
|---|---|---|---|---|
| 46179401807, 46179193332 | chatgpt-codex-connector[bot] | skipped | THROW "staging run was not an owner attempt" | pass (C3-03 fixed) |
| 46179165584, 46179165672, 46179162407 | owner | skipped | THROW (skipped) | pass |
| Bot run with conclusion forced to success | bot | success | THROW | pass |
| Owner run with conclusion forced to success or cancelled | owner | success / cancelled | `[223]` | pass. A cancelled owner attempt is evaluated and blocked downstream |
| Owner run without `triggering_actor` | — | success | THROW | pass (fails closed) |
| 46162275660 (real owner dispatch, success) | owner | success | `[220]` | pass |
| 46157875000 (real owner dispatch, failure) | owner | failure | `[220]` | pass (evaluated, then blocked) |

**Concurrency group**, applied to the same five payloads by reading the expression:
- The `pull_requests` array is empty.
- path = site-color-review.yml, head_branch = main, and head_repository = this repository.
- So the group for each of the five is `change-admission-Site staging PR #223`, the same group as the owner admission for PR #223.
- `cancel-in-progress: true` is set at workflow level. The job-level owner and non-skipped filter runs only after the run has joined the group.
- The five comment runs fell within 2 min 39 s. Three were owner chatter that was not `/stage`; two were the Codex bot. See E4-02.
- I could not observe this live: main's `change-admission.yml` still has no `workflow_run` trigger, and the PR's file is invalid (E4-01).

### (e) Workflow validity (found while listing runs)

`gh api 'repos/oborskyivitalii/oborskyivitalii/actions/runs?branch=work/issue-221-simplify-delivery&per_page=100'` shows these runs of `.github/workflows/change-admission.yml`:

| Head | Event | Run | Conclusion | Jobs |
|---|---|---|---|---|
| e7c0b243 | push | 46176415591 | failure | 0 |
| 5503e527 | push | 46179487769 | failure | 0 |

The workflow has no `push` trigger, and the run name equals the file path. This is how GitHub reports an invalid workflow file. Heads 6b1fd63f and ea724283 have no such run.

Parsing the files as YAML (`python3 -c "yaml.safe_load(...)"`):
- `concurrency.group` parses to `"change-admission-${{ github.event.workflow_run.pull_requests[0] && format('Site staging PR"`. The rest is a YAML comment, and the expression is never closed.
- The ea724283 value parses whole.
- A scan of every `.github/workflows/*.yml` for `${{` without a matching `}}` finds only this value.

The break came in with b0197b92 (iteration 2 → 3), which added `format('Site staging PR #{0}', …)`. Iteration 3 reviewers (my own iteration 3 report included) checked the expression only by reading. No test parses workflow YAML: `tests/delivery-admission.test.cjs:674` and the acceptance test match substrings. See E4-01.

### (f) Guide claims probed (fake equal unless stated), in `out/decide-more.txt`

| Change | Guide claim | Observed |
|---|---|---|
| `tools/publishing/toolchain/package-lock.json`, version bump (lock2) | REPOSITORY-WORKFLOW: "a lock takes the full route" | **row 5, waived** (the digest observes the lock, but the guide says full route) |
| `tools/dev/agents/package-lock.json` | same | row 5, waived |
| `site/output-lock.json` | same | row 3, required |
| `tools/quality/test-profiles.json`, top-level `review` edit (profiles2) | "a test-selection policy file under `tools/quality/` is a protected oracle input" | **row 5, waived** |
| `test-profiles.json`, test-row edit (profiles3) | same | row 3, required |
| `change-admission.yml` | "always an unknown-path row and keeps staging" | row 1, required: **true** |

### (g) Suites

| Suite | Result |
|---|---|
| `node --test tests/delivery-observation.test.cjs tests/delivery-admission.test.cjs tests/prototype-admission.test.cjs` | first run 102/103. Test 22 (workflow guide review) failed because my worktree lacked `tools/publishing/toolchain/node_modules`: `ERR_MODULE_NOT_FOUND unified`, diagnosed with `dbg.test.cjs`. After `npm ci --prefix tools/publishing/toolchain`: **103/103 pass** (62 s). Environment issue, not a product failure |
| `pytest tests/test_issue221_acceptance.py` | 3 passed (67 s) |

## Guide reading (owner on an iPad)

**REPOSITORY-WORKFLOW "Delivery routes and controls":**
- The diagram's question now reads "Public output equal, no unknown or protected input?", and its Yes edge says "staging waived". Clearer. Row 4 (a site change keeps its lane, hosting waived) is still drawn as the repository route. Cosmetic.
- RI example row:
  - It now correctly says that a Change admission workflow change always keeps staging.
  - It overcorrects: "A change to test-selection policy … or a lock takes the full route" is false for lock files and for non-row test-policy edits when output is equal (f).
  - The sentence "A change to … the Change admission workflow or a lock takes the full route." followed by "A Change admission workflow change is always an unknown-path row…" reads as redundant on a small screen.
- "This guide and its enforcement" row: still says "equal public output with no protected input waives staging". The enforcement includes the admission workflow (always row 1) and `tools/quality/**` (oracle). An owner will expect a waiver that cannot happen for most of the enforcement set.
- "Both the output job summary and the admission summary say in one line whether staging was waived or required and why." False twice:
  - The output summary for equal output defers to admission (A2).
  - The admission summary says "no route decision was recorded" when blocked (E4-03).
- The paragraph is now one block of more than 25 lines, and the new TRUST sentence sits after the merge sentence. It is readable, but the decision a reader needs ("will staging be needed?") is buried in the middle.

**SITE-STAGING R1 and activation/recovery:**
- R1: accurate against `targets()`, with an owner, non-skipped attempt and "a bot or contributor comment starts nothing". That holds for the jobs. A bot comment can still **cancel** an admission (E4-02), and the guide does not say so.
- R2, last row: still lists "Rights, staging, release, effects and test-oracle inputs". Edition inputs (protected since iteration 2) are not named. Cosmetic.
- Activation step 2 still tells the owner "After dispatch completes, edit the PR description once to trigger the existing `edited` admission/owning refresh". The new paragraph just after the list says "Since issue 221 these evaluations run automatically; a manual dispatch is a retry". It does not say whether the step 2 edit still applies. F3-03 is only partly fixed.
- The freshness paragraph ("binds only the PR head and its readiness …; the PR base is the merge-base") and the recovery sentence ("admission then runs again automatically, and the owner dispatch … is only a retry") are clear and match the code. Both are moot until E4-01 is fixed.

**SITE-CHECK-PROFILES "R2 execution selection":**
- Rows 1–5 match `selection()` as observed in (b), including "Change admission records a comparison that never reached the issuer as failed".
- "Callers that pass no comparison at all … keep the earlier selector route" matches the `null` column. My iteration 3 parse problem with "present comparison" is fixed.
- The paragraph is dense but correct. "Waived obligations record both digests and the row": true for rows 4 and 5. The `null` technical waiver records row 2 with no digests, which only non-issuer callers reach.

## Findings

| ID | Severity | Problem (evidence) | Affected | Treatment |
|---|---|---|---|---|
| E4-01 | **Blocker** | **`change-admission.yml` is an invalid workflow.** The plain-scalar `concurrency.group` contains `format('Site staging PR #{0}', …)`. YAML treats ` #` as a comment, so the value is cut to `…format('Site staging PR` and the `${{` is never closed (PyYAML parse in (e)). GitHub rejects the file: push runs 46176415591 (e7c0b243) and 46179487769 (5503e527) failed with 0 jobs, and the earlier heads have no such run. After merge, protected main would carry a Change admission workflow that never starts, from `workflow_run` or from dispatch. Repairing it then needs a PR that itself needs admission, so recovery may need a ruleset change. Introduced in b0197b92 and not caught by text-substring tests | AC01 (all automatic admission), AC03, recovery path in SITE-STAGING | Quote the value (for example `group: "change-admission-${{ … }}"`) or move it to a folded `>-` scalar. Add a test that YAML-parses every workflow and asserts that each `${{` has a matching `}}`, and/or run actionlint in Basic. After the fix, confirm that the push of the new head creates **no** failed `change-admission.yml` run |
| E4-02 | Medium | **Comment runs share and cancel the owner admission's concurrency group.** For runs of `site-color-review.yml` on main, the group uses the run name whatever `triggering_actor` or `conclusion` says. The five real comment runs on PR #223 (two bot, three non-`/stage` owner, all skipped, within 2 min 39 s) all map to `change-admission-Site staging PR #223`. With `cancel-in-progress: true`, each one cancels an in-flight owner admission (the output build alone takes 2 × up to 13 min). The new run's jobs then skip, so no admission is published and the owner must dispatch a retry. C3-03 closed the job start, but not the cancellation. Reasoned; cannot be observed until E4-01 is fixed and the workflow is on main | AC01 (automatic, Time), R1 text "a bot or contributor comment starts nothing" | In the group's run-name branch, also require `github.event.workflow_run.conclusion != 'skipped' && github.event.workflow_run.triggering_actor.login == github.repository_owner`. Otherwise fall back to `github.run_id`. Add a static test with these payload shapes |
| E4-03 | Medium | **The decision line is lost exactly when the owner needs it.** If collect raises `AdmissionBlocked` (no staging run yet, or a required workflow still running), `publish()` retains a record without `output`. `stagingDecision()` then prints "Site staging: no route decision was recorded." and the check says "Lane: unclassified" (`out/blocked.txt`). Every staging-required PR goes through this state before `/stage`, so it does not learn that staging is required or why. Only eligible (mostly waived) results show the line. The REPOSITORY-WORKFLOW claim "the admission summary say[s] in one line whether staging was waived or required and why" does not hold here. E3-01 is only partly fixed | AC01 owner clarity, AC03 | Compute `selection` and `output` before any blocker. Carry them on the thrown `AdmissionBlocked` (or retain a partial snapshot), and keep `output`, `stagingInapplicable` and `lane` in the catch-path record. Put the same sentence into the App check summary (`outputFor` and the failure summary). Test: a blocked collect with a row 3 change retains `output.row === 3`, and the summary contains "required (route row 3" |
| E4-04 | Low | **`stagingDecision()` wording.** It prints "Merge-base null, PR head null." for failed or missing comparisons, and "PR head null" when one side failed. Row 2 says "differs or was not compared" for different, build failure and timeout alike. The owner cannot tell "my PR changes the site" from "my PR breaks the build". Row 3 lists at most five paths and silently drops the rest (multi7 omitted `social-image.cjs` and `tools/staging/edition.cjs`) | AC01 clarity | Print digests only when they are non-null. Split row 2 by `output.reason`: "public output differs", "build failed (PR head)", "comparison did not finish". Append "and N more" |
| E4-05 | Low | **The output summary is still not the one-line decision the guide promises, and it misattributes a no-report failure.** For equal output it says that admission decides (accurate, but the guide says the output summary states waived/required). For `failedReport`, both sides carry the same reason, so only "Merge-base reason: selection timed out" is printed. An owner reads that the merge-base build timed out | AC01 clarity, guide accuracy | For identical side reasons print "Reason (both sides): …" or "Comparison: …". Reword the guide to "the admission summary states …; the output summary shows the digests" |
| E4-06 | Low | **Guide examples overcorrected (inverse of E3-04).** REPOSITORY-WORKFLOW says "a lock takes the full route" and calls a `tools/quality/` test-selection policy file a protected oracle input. Probes with equal output: the toolchain and `tools/dev/agents` `package-lock.json` changes and a top-level `test-profiles.json` edit → row 5, waived. Only `site/output-lock.json` and hosted test rows are row 3. "This guide and its enforcement" still implies an equal-output waiver for a set that includes the always-row-1 workflow | Guide accuracy (F2-09/F3-08 area) | State the actual rule: "a lock change is waived only if both builds succeed with equal output, because the comparison installs the lock; `site/output-lock.json` and hosted test rows always keep staging; the Change admission workflow always does" |
| E4-07 | Low | **The SITE-STAGING activation section is half migrated.** Step 2 still instructs a PR-description edit after dispatch. The new paragraph says evaluations are automatic but does not say whether that edit is still needed. R2's last row omits edition inputs | Guide accuracy (F3-03) | Mark step 2's edit as the pre-issue-221 fallback, or remove it. Add "edition" to the R2 row |
| E4-08 | Low | **`plain()` keeps inline Markdown and HTML.** Candidate stderr survives as a clickable Markdown link, raw HTML (sanitised by GitHub), table pipes and U+2028. It can also include text such as "Site staging: waived (route row 5)" in the output job summary (A8). Bounded and one line, and only owner PRs reach this path, so the risk is low | AC01 summary integrity | Also strip or escape `[`, `]`, `<`, `>`, `|`, `*`, `_` and Unicode line separators, or render the reason inside a fenced block after removing the backticks |

Not findings:
- An owner staging attempt that was cancelled or failed is still targeted (d). It is then evaluated and blocked downstream, as designed.
- The `failed` CLI accepts a non-SHA base, but `selection()` refuses it, so it fails closed.
- The first-run suite failure was my missing toolchain install.

## Disposition verification (my area)

| Prior | Claimed | Verified | Evidence |
|---|---|---|---|
| C3-01 / W3-01, edition-only modules | Fixed | **Fixed** | (b) and (c): row 3 for all three; the closure test passes |
| C3-02 / W3-08, fork run title in concurrency | Fixed | **Not effective**: the expression is not parsed at all (E4-01). By reading, the fork exclusion is right, but the owner, non-skipped condition is missing (E4-02) | (d), (e) |
| C3-03, bot comments start admission | Fixed | **Fixed for start** (real bot and skipped runs refused). Cancellation remains (E4-02) | `out/targets.txt` |
| C3-05 / W3-10 / E3-02, reasons | Fixed | **Fixed**: one line of at most 300 characters plus the label, no backticks, side-labelled. Residuals: E4-05, E4-08 | A4, A5, A8 |
| E3-01 / E2-03, owner sees the decision | Fixed | **Partly fixed**: correct line for eligible results and all rows (b). Lost in the blocked path (E4-03). Wording E4-04 | `out/blocked.txt` |
| E3-03 / W3-03 / F3-04, timeout with no report | Fixed | **Fixed in logic**: the exit-124 and exit-N paths write `failed`, and the issuer `'missing'` gives row 2, required. The postmerge identity fallback uses `failedReport`. Summary attribution: E4-05. Live workflow blocked by E4-01 | A6, A7, (b) |
| E3-04 / F3-08, guide examples and diagram | Fixed | **Partly fixed**: the workflow claim is now true. Lock and test-policy claims are overcorrected (E4-06) | (f) |
| E3-05, no-report waiver record | Resolved by E3-03 | **Resolved for the issuer and postmerge.** The `null` caller now honestly says "existing technical route" | (b) ri/null |
| F3-03, SITE-STAGING activation | Fixed | **Partly fixed** (E4-07) | guide reading |
| W3-06, summary and failed CLI tested | Fixed | consistent: the CLI behaves as tested, and the argument errors are sane | `out/failed-cli.txt` |

## Proposed regressions (not executed; owners through the SITE-CHECK-PROFILES source profile)

1. A new workflow-syntax test in the Basic source profile: YAML-parse every `.github/workflows/*.yml`, assert that every `${{` closes, and assert that `concurrency.group` of `change-admission.yml` ends in `}}`. Optionally run actionlint (E4-01).
2. `tests/delivery-admission.test.cjs`: evaluate the concurrency expression against the five real comment-run shapes (bot or skipped); the group must not equal `change-admission-Site staging PR #N` (E4-02).
3. `tests/delivery-admission.test.cjs`: a blocked collect (no staging run) on a row 3 delta retains `output.row === 3`, and `stagingDecision` contains "required (route row 3" (E4-03).
4. A `stagingDecision` unit test: no "null" in the output for a failed or missing report, and seven row 3 paths give "and 2 more" (E4-04).
5. A guide example oracle: a toolchain `package-lock.json` change with an equal report gives row 5. Pin this next to the reworded example (E4-06).

## Not observed

- Live Actions on the new trigger and concurrency group: main still runs the dispatch-only workflow, and the PR file is invalid.
- `GITHUB_STEP_SUMMARY` rendering on iPad Safari (judged from the Markdown text).
- CI durations on Node 24.19.0.
- GitHub's own error text for the invalid workflow: the failed runs have no jobs or annotations available through REST. I did not install a validator, so the diagnosis rests on the YAML parse and the run pattern.

Reused unchanged evidence: iteration 3 routing probes for `.github/acceptance/issue-221.json` and `tools/check_ri_ci.py` (row 5). Those paths are unchanged in this delta.
