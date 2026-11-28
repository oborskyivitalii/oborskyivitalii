# Issue 221 / PR 222, iteration 3: Exploratory / Interaction QA (correction delta)

Verdict: **approve with low findings (no blocker, no medium).** I ran every disposition in my area and each holds:

- W2-01: a real `workflow_run` payload selects PR #222.
- E2-01: a different or failed output now keeps staging on the technical route.
- E2-02: an inner timeout is now reported in the job summary.
- W2-03: the edition inputs are protected.

What remains is about how well the owner can read the results:

- The equal-output summary still does not say what was actually decided (E3-01).
- Failure summaries can be several KB of stale-path noise (E3-02).
- The two timeout messages contradict each other (E3-03).
- One guide example promises a waiver that the code never gives (E3-04).

## Identity and isolation

- Reviewer: nonauthor Exploratory / Interaction QA. I read no peer iteration 3 output. Inputs were my own iteration 2 report and `/tmp/review-out/iter3/dispositions.md`.
- Contract `agents/reviewers/README.md`: sha256 725c8432ec1f2fea… (unchanged). Role `exploratory-interaction-qa.md`: sha256 280feac9d22508fb… (unchanged).
- Candidate: worktree `/tmp/ex3` at e7c0b243c06c028f78a9dfaa707559a3f1605933. Delta reviewed: ea724283..e7c0b243 (18 files). I made no change to `/home/user/oborskyivitalii`.
- Scratch:
  - `/tmp/ex3-repo`: a local clone with synthetic commits. Removed afterwards.
  - Scripts: `/tmp/ex3-work/{targets.cjs,sel.cjs,fake.cjs,scen.sh}`.
  - Raw evidence: `/tmp/ex3-work/out/` (reports `*.json`, selections `*.sel.json`, `summaries.txt`, `targets.txt`, `timeout.txt`, `commits.txt`, `runs.json`). I kept these as evidence.
- Environment: Node v22 locally; CI pins 24.19.0. `npm ci` for the toolchain ran in my worktree.
- Bound: about 30 tool calls, 11 real `compare` runs (12–45 s each), about 20 fake-report selections.

## Charter

1. Run `targets()` against real REST `workflow_run` shapes, with mocked `pulls.get`.
2. Run real `compare` plus `summary` on historical and synthetic pairs, read as an owner on an iPad. Include a simulated timeout and a build failure.
3. Check the row 2 override for `tools/repository_intelligence.py` with different, failed and missing reports.
4. Check the edition inputs, plus neighbouring post-build inputs (`tools/site/analytics.cjs`, `tools/site/snapshot.cjs`, `tools/site/edition-retention.cjs`).
5. Read the changed guide sections as the owner and check their claims against behaviour.
6. Run the regression suites.

## Scenarios: commands and observed results

### (a) `targets()` with real payload shapes

`gh api 'repos/oborskyivitalii/oborskyivitalii/actions/runs?event=pull_request&per_page=3'` returned runs 46176422003 (Site basic checks), 46176421924 and 46176422044. All three are at head e7c0b243.

Each `pull_requests[0].base.repo` is `{id:1400059184, url:"https://api.github.com/repos/oborskyivitalii/oborskyivitalii", name}`. It has no `full_name`.

I used the run object as `payload.workflow_run` and `run.repository` (id 1400059184) as `payload.repository`. The context was `ref=refs/heads/main`, with a mocked `pulls.get` that returns an owner PR at the same head. Command: `node /tmp/ex3-work/targets.cjs` (output in `out/targets.txt`).

| # | Case | Expected | Observed | Result |
|---|---|---|---|---|
| A1 | Real run, real repository object | [222] | `[222]`; `pulls.get({pull_number:222})` called once | pass (W2-01 fixed) |
| A2 | `payload.repository` absent (URL fallback) | [222] | `[222]` | pass |
| A3 | Foreign base repo (id 1, other URL) | refuse | "automatic admission needs exactly one same-repository PR" | pass |
| A4 | String id equal to the real id, with a foreign URL | refuse | refused (`Number.isInteger` guard) | pass |
| A5 | `pull_requests: []` | refuse | refused | pass |
| A6 | Live PR head moved | refuse | "stale workflow head" | pass |
| A7 | `pull_requests[].head.sha` differs from the run head | refuse | refused | pass |
| A8 | URL with different letter case, no id | refuse (fails closed) | refused | pass. Acceptable: GitHub returns lower-case canonical URLs |
| A9 | Two PRs on the same head | refuse | refused | pass |

Concurrency, checked by reading only:
- The PR-event run, the staging run (run-name `Site staging PR #N`, `pull_requests` empty) and the dispatch retry now all key to `change-admission-Site staging PR #N`. E2-07 is fixed.
- Side effect: with `cancel-in-progress: true`, any later completion now cancels an in-flight admission for the same PR. The later run re-evaluates, so I see no correctness problem. A cancelled issuer may leave its in-progress check until the newer one is posted. I did not observe this live.

### (b) Real `compare` plus `summary`

Each pair was run with `node tools/quality/output-digest.cjs compare --repo /tmp/ex3-repo --base B --head H --out out/N.json`, then `… summary out/N.json`. The selection comes from `sel.cjs` (`delivery-observation.selection`).

| # | Pair | Time | Status | Summary verdict line | Selection | Result |
|---|---|---|---|---|---|---|
| B1 | PR #222: 2fee1a33 → e7c0b243 | 36 s | equal 79f9bc38… | "Public output is equal: site staging can be waived unless a protected input changed." | (row 1 for this PR's workflows, as in iteration 2) | pass; E3-01 |
| B2 | PR #176 content: c0d8e831 → d2a84fdc | 12 s | different 3e7ed2… / 3f4804… | "Public output differs: site staging is required." | row 2 | pass, clear |
| B3 | Guide line appended to `SITE-STAGING.md` | 37 s | equal | "…can be waived unless…" | row 5, waived, both digests | pass |
| B4 | Trailing newline in `production-social.json` | 35 s | **equal** | "…can be waived unless a protected input changed." | **row 3** "A protected output input changed." `[site/content/production-social.json]`, staging required | routing passes (W2-03); summary is ambiguous (E3-01) |
| B5 | Comment in `tools/site/edition.cjs` | 34 s | failed: "Generated-only output is stale: index.html, snapshots/…" (3193 characters) | "Public output could not be built…" plus a 3 KB reason | row 2, required | passes; readability E3-02 |
| B6 | Comment in `tools/repository_intelligence.py` | 36 s | equal | "…can be waived unless…" | row 5, waived | pass |
| B7 | RI comment plus a `}` appended to `tools/site/build.cjs` | 21 s | failed: "…artifact.cjs failed: SyntaxError: Unexpected token '}'" | "Public output could not be built: site staging is required." | row 2, `stagingInapplicable:false` | pass, clear |
| B8 | `stripForPreview` in `tools/site/analytics.cjs` made a no-op (post-build staging input) | 42 s | failed, stale generated output | "could not be built" plus a long reason | row 2 | pass. The digest's stale check covers it |
| B9 | Comment in `tools/site/snapshot.cjs` | 45 s | failed, stale generated output | as B8 | row 2 | pass |

Simulated timeout (API, 1000 ms per command), from `out/timeout.txt`:

```
Selection timed out: site staging is required.
- Merge-base `e7c0b243c06c`: not built (4 s)
- PR head `347b151c90cd`: not built (4 s)
- Reason: /opt/node22/bin/node timed out after 1000 ms
- Reason: /opt/node22/bin/node timed out after 1000 ms
```

The selection was `stagingInapplicable:false`, row 2, "Public output failed.", with a wall time of 8.8 s. No worktree was left registered in the clone. E2-02 is fixed for the inner-timeout path. Wording issues are in E3-03.

A fake failed report whose head reason was "node timed out after 180000 ms" gave the same "Selection timed out" verdict.

The outer kill path (exit 124) was not rerun. By reading, it writes "Selection timed out; no report, so the existing route is kept." (see E3-03).

**iPad reading judgement:**
- Equal and different summaries: short, heading-first, one verdict line, two bullets. Readable. The 64-hex digests wrap, which is acceptable.
- Build-failure summary: clear when the error is a one-liner (B7). A wall of text when the error is a stale-output list (B5, B8, B9).
- Sides: the reason bullets do not say which side failed. Each line carries the absolute runner Node path.

### (c) Row 2 technical override (`tools/repository_intelligence.py`, base e7c0b243 → 347b151c)

| # | Report | Expected | Observed | Result |
|---|---|---|---|---|
| C1 | real equal (B6) | row 5, waived | `stagingInapplicable:true`, row 5 | pass |
| C2 | fake `different` (head digest aaaa…) | row 2, required | `false`, row 2 "Public output different." | **pass (E2-01 fixed)** |
| C3 | fake `failed` (timed out) | row 2, required | `false`, row 2 "Public output failed." | **pass** |
| C4 | real failed with the RI change (B7) | row 2, required | `false`, row 2 | pass |
| C5 | `null` (no report reached the issuer) | existing technical route kept (documented) | `stagingInapplicable:true`, but `output:{row:2, waived:false, reason:"No output comparison.", digests:null}` | as designed. The record contradicts itself: E3-05 |

### (d) Edition inputs (fake equal report, so only the protected-input route is exercised)

| # | Path | Observed | Result |
|---|---|---|---|
| D1 | `tools/site/edition.cjs` | row 3, `[tools/site/edition.cjs]`, required | pass |
| D2 | `tools/site/edition-retention.cjs` (matches `edition*.cjs`) | row 3, required | pass |
| D3 | `site/content/production-social.json` (real equal, B4) | row 3, required | pass |
| D4 | `tools/site/analytics.cjs` and `tools/site/snapshot.cjs` (both feed `tools/staging/edition.cjs` after the build) | row 5 with a fake equal report. A real compare fails as stale (B8, B9) | pass. They are generated-output inputs, so the digest sees them. `tools/staging/**` is protected |

### Other route probes against guide claims (fake equal)

| Path | Observed |
|---|---|
| `.github/workflows/change-admission.yml` | row 1 "Unknown path fails closed.", required |
| `tools/quality/test-profiles.json`, top-level key only | row 5, waived |
| `guides/REPOSITORY-WORKFLOW.md`, `tools/check_ri_ci.py`, `.github/acceptance/issue-221.json` | row 5, waived |

### Suites

| Suite | Result |
|---|---|
| `node --test tests/delivery-observation.test.cjs tests/delivery-admission.test.cjs tests/prototype-admission.test.cjs` | 102/102 pass (61 s) |
| `pytest tests/test_issue221_acceptance.py` | 3 passed (72 s) |

## Guide reading (owner)

**REPOSITORY-WORKFLOW "Delivery routes and controls":**
- The diagram and table are shorter and say who acts ("Owner's manual merge").
- The behind-main paragraph now states that strict stays on until AC04 and that the merged tree must equal the admitted head tree. E2-04 is fixed.
- The diagram sends every "equal and no protected input" case to "Source, navigation and owning checks". Row 4 (a `site/` change with equal output) actually keeps its content or full lane, with hosting waived. Minor.
- The "No" branch can still reach "Repository only". With a comparison present, that only happens through row 4. Minor; folded into E3-04.
- The examples table states that a change to "the Change admission workflow … takes the full route **unless** the issue 221 output comparison shows equal public output…". This is wrong: `change-admission.yml` is always row 1. The "This guide and its enforcement" row likewise implies an equal-output waiver, but the enforcement includes that workflow. See E3-04.

**SITE-STAGING R1/R2 and the edited-job paragraph:**
- R1 is accurate against `targets()` (matching by `Site staging PR #N`, stale head ignored, dispatch as a retry).
- The R2 header now says "merge-base".
- The edited-job paragraph is now correct. The issuer's `beginChangeAdmission` posts `Staging admission` (App 15368) on the head, and the PR-body edit is a fallback.
- The paragraph is one long sentence chain mixing "fallback", "authenticates … when one exists" and "no longer requires current main". It is readable but dense. No finding.
- The final R2 row says "Rights, staging, release, effects and test-oracle inputs … keep the full route". It does not name edition inputs (now protected). Cosmetic.

**SITE-CHECK-PROFILES "R2 execution selection" (new route table paragraph):**
- It is accurate against `selection()` for rows 1–5.
- "(2) a missing … comparison keeps the selector route, and a present comparison cancels the technical route" is hard to parse. "Present" means different or failed here; an equal report reaches row 5.
- "Waived obligations record both digests and the row" is not true for the no-report technical waiver (C5). See E3-05.

## Findings

| ID | Severity | Problem (evidence) | Affected | Treatment |
|---|---|---|---|---|
| E3-01 | Low | **The equal-output summary does not state the decision.** B4: `production-social.json` gives an equal report, and the output job summary says "site staging can be waived unless a protected input changed". The selection is row 3, staging required. Neither the job summary nor the App check summary (`outputFor`, unchanged) shows the row, the reason, the paths or "staging waived/required". The lane is still `current-full-route` for row 4. So the owner on an iPad cannot see whether staging was skipped, or why, without the zipped artifact. This is the remainder of E2-03; the disposition admits the issuer summary is unchanged | AC01 summary clarity, AC03 | Add one line to the issuer summary from `result.output`, e.g. "Staging waived: row 5, equal output 79f9…" or "Staging required: row 3, protected input site/content/production-social.json". Optionally drop "unless…" from the digest summary and point to the admission check |
| E3-02 | Low | **Failure reasons are unbounded and noisy.** B5, B8 and B9: the stale-generated-output error puts a 3.2 KB path list into the summary (and into `GITHUB_OUTPUT`). Reason lines carry `/opt/node22/bin/node` and do not say which side (merge-base or head) failed. The timeout case prints two identical unlabeled lines | AC01 summary clarity | Prefix the reason with the side ("PR head: …"), show `node`/`npm` instead of the full path, and truncate to about 300 characters with "… (N more paths)". The JSON report can keep the full text |
| E3-03 | Low | **The two timeout messages have opposite consequences.** An inner timeout gives "Selection timed out: site staging is required." The outer `timeout 780` (exit 124) gives "Selection timed out; no report, so the existing route is kept." For a technical-eligible delta, the existing route waives staging (C5). The same heading leads to opposite outcomes, and "existing route" is not explained. Also, "Selection" timed out is really a build of one side | AC01 Time, readability | Say "Output build timed out (PR head): staging required" for the inner case. For exit 124, say "Output comparison did not finish; no report. The pre-issue-221 route applies, which may skip staging for technical-only changes." Or make exit 124 require staging, to match row 2 ("missing … keeps the selector route" already allows this) |
| E3-04 | Low | **A guide example promises a waiver the code never gives.** In REPOSITORY-WORKFLOW's examples table, the RI row says a change to "the Change admission workflow … takes the full route unless the issue 221 output comparison shows equal public output and no protected input changed". The probe shows `change-admission.yml` is always row 1 ("Unknown path fails closed."), so staging is required even with equal output. The "This guide and its enforcement" row also implies the equal-output waiver, but that set includes the workflow. The diagram routes row 4 to repository checks | Guide accuracy (F2-09 area) | Reword: "…a lock or test-selection policy can be waived on equal output; a change to the Change admission or other unclassified workflow always keeps the full route (row 1)". In the diagram, add a row 4 edge ("site change, equal output → its lane, hosting waived") |
| E3-05 | Low | **The no-report technical waiver is recorded inconsistently.** C5: `stagingInapplicable:true` together with `output:{row:2, waived:false, reason:"No output comparison.", digests:null}`. A reader of the snapshot sees "row 2, not waived" while staging was skipped. The SITE-CHECK-PROFILES text "Waived obligations record both digests and the row" does not hold here. Documented behaviour, but confusing | AC01, AC03 record clarity | When there is no report and the technical route applies, set the output reason to "No output comparison; the older technical route waived staging" (and `waived:true`, or a distinct `route:'technical'`). Qualify the guide sentence |

Not findings (reasoned or observed):
- URL matching is case-sensitive (A8): it fails closed.
- Concurrency now cancels across event types; correctness is preserved by re-evaluation (not observed live).
- On the rollout PR, main's controller has no `summary` command (or no `output-digest.cjs` at all). This applies only before merge.

## Disposition verification (my area)

| Prior | Claimed | Verified | Evidence |
|---|---|---|---|
| W2-01 | `targets()` matches by `base.repo.id` or URL | **Fixed** | A1–A9 with real REST run 46176422003 |
| E2-01 (W2-02, F2-10) | rows 1–3 cancel the technical route when a report exists | **Fixed** | C2, C3, C4. No-report fallback: C5 (E3-05) |
| E2-02 (C2-06, W2-10) | `summary REPORT` written on every report | **Fixed** | Inner timeout at 1000 ms reads "Selection timed out: site staging is required."; build failure B7. Wording: E3-02, E3-03 |
| E2-03 | owner visibility through the output job summary | **Partly fixed** | Digests and durations are now visible. The decision, row and lane are not (E3-01) |
| W2-03 | edition inputs protected | **Fixed** | D1–D3. Neighbouring post-build inputs are observed by the digest's stale check (B8, B9) |
| E2-04 | behind-main wording | **Fixed** | REPOSITORY-WORKFLOW paragraph |
| E2-07 (C2-04, W2-11) | one concurrency group per PR | **Fixed (by reading)** | expression and run-name |
| C2-01 | collect no longer needs the PR-event Staging admission | **Consistent (by reading)** | `routes.slice(0,3)` always. The issuer posts `Staging admission` via `beginChangeAdmission`; the SITE-STAGING paragraph matches |
| C2-02 | any `auto_*_enabled` refused | **Verified by reading** | regex `/^auto_[a-z]+_enabled$/` |
| E2-05, E2-06, E2-08, E2-09 | not dispositioned or deferred | still open as in iteration 2 | E2-08 is rationalised by "digest observes their effect", which is plausible for the lock (it feeds the compared build) |

## Proposed regressions (not executed; owners through SITE-CHECK-PROFILES source profile)

1. `tests/delivery-observation.test.cjs`: a no-report technical waiver records a reason or route that says the waiver is technical (E3-05).
2. `tests/delivery-observation.test.cjs` or an output-digest unit test: `summary()` of a failed report with a reason over 1 KB is at most about 600 characters and names the failing side (E3-02).
3. `tests/delivery-admission.test.cjs`: `outputFor()` of row 3, 4 and 5 results contains the row and "staging waived" or "staging required" (E3-01).
4. A guide example oracle: `change-admission.yml` with an equal report gives row 1. This case already passes; pin it next to the example text (E3-04).

## Not observed

- Live Actions: real `workflow_run` delivery of `payload.repository`, behaviour of the new concurrency group, `GITHUB_STEP_SUMMARY` rendering on iPad Safari (judged from the Markdown text), and CI durations on Node 24.19.0.
- Outer exit 124 not rerun this iteration (iteration 2, S31).
