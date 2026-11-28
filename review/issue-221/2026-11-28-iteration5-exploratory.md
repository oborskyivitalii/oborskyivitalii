# Issue 221 / PR 222, iteration 5: Exploratory / Interaction QA (correction delta)

Verdict: **approve, with five low findings and no blocker or medium.**

- The E4-01 blocker is fixed. `change-admission.yml` parses, and GitHub no longer produces a failed 0-job run for it on push. The new guard test catches the old unquoted form.
- The comment-cancellation problem (E4-02) is fixed for bot, chatter and skipped comment runs. One narrower path is left: a PR workflow for a stale head still shares the PR group and can cancel an admission in progress (E5-01, low).
- When admission is blocked after route selection, the job summary now states the staging decision (E4-03). The App check that the owner sees on the PR still carries neither the decision nor the lane (E5-02, low).
- The repository-only secret scan passes at b8d19784. All six guide records already merged into main are proved by `generated-checksums.cjs`.

## Identity and isolation

- Reviewer: nonauthor Exploratory / Interaction QA, the same role lineage as iterations 2 to 4. I read no peer iteration 5 output.
- Inputs:
  - my iteration 4 report `/tmp/review-out/iter4/exploratory.md`, with evidence in `/tmp/ex4-work/`;
  - the dispositions in `review/issue-221/2026-11-28-review-rounds.md`.
- Contract and role files are unchanged: `README.md` sha256 725c8432ec1f2fea…, `exploratory-interaction-qa.md` 280feac9d22508fb…, `AGENTS.md` 639e3168db8a3c5a….
- Candidate: detached worktree `/tmp/ex5` at b8d197843296d3497d73e9786bfcaa5b9ae281a9. The delta 5503e527..b8d19784 has 21 files and 8 commits; GitHub has runs only for the pushed heads 41b34179 and b8d19784.
- Writes: none to `/home/user/oborskyivitalii` and none to GitHub (REST reads only). The main checkout's toolchain was used read-only through `SITE_AUDIT_TOOLS`.
- Scratch:
  - `/tmp/ex5-repo`: a clone with synthetic commits, listed in `out/commits.txt` and `out/commits2.txt`. Removed afterwards.
  - Scripts and raw evidence: `/tmp/ex5-work/` (`group.cjs`, `blocked5.cjs`, `noisy.cjs`, `sel.cjs`, `out/`). Kept.
  - Scanner reports: `/tmp/ex5-sec/`. Kept.
- Environment: Node v22.23.5 locally (CI pins 24.19.0) and Python 3 with PyYAML.
- Bound: about 40 tool calls, 25 issuer `publish()`/`collect()` runs, 12 `selection()` probes, 2 suite runs and 1 full security scan.

## Scenarios: commands and observed results

### (a) Workflow validity and the concurrency group

**YAML parse.** `python3 -c "yaml.safe_load(...)"` was run on every `.github/workflows/*.yml`, together with a check that every string has as many `${{` as `}}`.
- No workflow has an unbalanced value.
- `concurrency.group` of `change-admission.yml` now parses whole: `"change-admission-${{ … || github.run_id }}"`.
- `on:` still parses to `workflow_run` (the four workflows, `completed`) plus `workflow_dispatch`.
- **pass.**

**GitHub runs.**
- `gh api "repos/…/actions/workflows/change-admission.yml/runs?per_page=5"` lists only the two earlier failures (46179487769 at 5503e527 and 46176415591 at e7c0b243, both push, failure, 0 jobs) and older main dispatches.
- `actions/runs?head_sha=b8d19784…` returns six PR runs: Development environment, Site basic checks, Issue acceptance, Navigation, Site preview PR #222 and Delivery observation. **None is a `change-admission.yml` run.**
- 41b34179, the other pushed head in the delta, also has no such run. The other six delta commits were never pushed (0 runs each).
- **pass: E4-01 confirmed fixed on GitHub.**

**Guard test mutation.** I removed the quotes from the group in a scratch copy and applied the new `test_workflows_parse_without_comment_truncation` line rule. It flags `change-admission.yml:31`. **pass.**

**Hand evaluation of the group** (`node group.cjs out/run-*.json`, in `out/group.txt`). `group.cjs` transcribes the expression literally, with GitHub's case-insensitive `==`, and feeds it real run payloads fetched with `gh api …/actions/runs/<id>`:

| Run | Event / workflow | Actor | Conclusion | Group | Expected |
|---|---|---|---|---|---|
| 46181247550 | issue_comment / site-color-review | chatgpt-codex-connector[bot] | skipped | `change-admission-<own run_id>` | own group: pass |
| 46180890199, 46183279430 | issue_comment / site-color-review | owner | skipped (chatter) | own run_id | pass |
| 46181459666 | workflow_dispatch / site-color-review (owner staging PR #223) | owner | in progress, so evaluated as success | `change-admission-Site staging PR #223` | joins the PR group: pass |
| 46183755318 | pull_request / site-color-review (PR #222 preview) | owner | — / success | `…Site staging PR #222` | pass |
| 46183755237 | pull_request / site-checks (skipped) | owner | skipped | `…Site staging PR #222` | PR workflow joins the PR group as intended; see E5-01 |
| 46164871682 | change-admission dispatch (shape check) | owner | success | own run_id | pass |
| retry, `inputs.pr_number=223` | workflow_dispatch | — | — | `…Site staging PR #223` | pass |
| synthetic: fork head repository | | owner | success | own run_id | pass |
| synthetic: `event: pull_request`, empty `pull_requests` | | owner | success | own run_id | pass |
| synthetic: owner staging cancelled | | owner | cancelled | PR group | by design: still evaluated and blocked downstream |

Runs in the same group cancel each other (`cancel-in-progress: true`). Bot, chatter and fork runs now get groups of their own, so they can no longer cancel an owner admission. **E4-02 fixed for comments.** One case remains, from reading the workflows:
- `site-checks.yml`, `navigation.yml` and `issue-acceptance.yml` have no `concurrency`, so their runs for a superseded head keep running after a new push.
- When such a run completes, it carries `pull_requests[0]` and joins `…Site staging PR #N`. It cancels any admission in progress for the new head.
- Its own `targets()` call then throws "stale workflow head", so it admits nothing.
- See E5-01.

### (b) The admission decision line, including real blocked snapshots

**Method.** `GITHUB_RUN_ATTEMPT=1 node blocked5.cjs`, in `out/blocked5.txt`.
- It calls the real `delivery-admission-issuer.publish()`, wrapping the real `delivery-admission.collect()`, on the clone `/tmp/ex5-repo` at controller b8d19784.
- GitHub is fake: main is protected, the owner PR is #223, and no workflow runs exist. So `selectedRun` raises `AdmissionBlocked` "missing required workflow: site-checks.yml" after `selection()` has run. That is the issuer's catch path.
- The comparison kinds are equal, different, failed, `failedReport` timeout, and `'missing'` (the issuer's own conversion).

| Delta (fixture) | Equal | Different | Failed / timeout / missing |
|---|---|---|---|
| `site/content/production-social.json` (row 3) | **"Site staging: required (route row 3, a protected input changed: site/content/production-social.json)."** + both digests | "required (route row 2, the public output differs)." + digests | "required (route row 2, the public output could not be compared (build failure, timeout or no report))." with no digests |
| `site/README.md` (row 4) | "waived (route row 4, equal public output)." + digests | row 2 differs | row 2 not compared |
| `change-admission.yml` (row 1) | "required (route row 1, an unknown path or workflow changed)." | row 1 | row 1 |
| `guides/SITE-STAGING.md` (row 5) | "waived (route row 5, equal public output)." | row 2 | row 2 |
| seven protected files | "…a protected input changed: site/content/production-social.json, tools/site/analytics.cjs, tools/site/edition-retention.cjs, tools/site/edition.cjs, tools/site/snapshot.cjs **and 2 more**)." | row 2 | row 2 |

Notes on these runs:
- For the guide, workflow and seven-file deltas, the snapshot returned blocked (not thrown) on `workflow-guide-review`. The cause is my environment: the publishing toolchain is missing in the clone (`ERR_MODULE_NOT_FOUND`), the same cause as iteration 4 G. The decision line is present there as well.
- In the thrown-blocked rows (row 3, row 4) the retained record now carries `output` and `stagingInapplicable`, and the decision line is correct. **E4-03 fixed for the job summary.**
- E4-04 checks: "null" no longer appears anywhere; row 2 now says differs or not compared; and "and N more" is printed.

The App check that `publish()` returns for the same thrown cases says:

```
Admission snapshot blocked | missing required workflow: site-checks.yml. Lane: unclassified. Next: Run the required checks for this head, then dispatch this PR again.
```

This text has no decision, says "unclassified" even though the route is known, and still tells the owner to dispatch although admission is automatic. See E5-02.

A blocker raised before `selection()` (PR closed) or a controller failure still prints "no route decision was recorded". That is acceptable.

### (c) Noisy and Markdown-laden failure reasons (`output-digest.cjs summary`)

`node noisy.cjs` builds a failed report from the iteration 4 edition fixture with a synthetic `head.reason`. Then `node tools/quality/output-digest.cjs summary out/noisy-<k>.json | cat -A` is run; output in `out/noisy-summaries.txt`.

| Case | Observed `- PR head reason:` line | Result |
|---|---|---|
| spoof: CR/LF, fenced block, `## Site staging: waived (route row 5)`, `<img onerror>`, `[Approve](https://evil…)`, table pipes, U+2028/2029, 5000 × `x` | `Error ## Site staging: waived (route row 5) ok img src=x onerror=alert(1) Approve (https://evil.example/) \| a \| b \| line sep xxx…` One line, truncated with `…` | The link, image and HTML are neutralised and the line separators removed: **pass**. The text "Site staging: waived (route row 5)" is still present, but mid-line after the label and below the correct verdict line |
| emph: `**Site staging: waived (route row 5, equal public output).** _ok_ ~~struck~~ &#91;link&#93;(url)` | kept verbatim apart from the brackets | **Bold "Site staging: waived …" renders.** Entities do not form a link. Low residual (E5-04) |
| autolink: bare `https://evil.example/approve`, `www.…`, `@owner`, `#222` | kept | The bare URL becomes clickable through GFM autolinking. Job summaries do not notify mentions. Low |
| heading/list markers mid-line | kept, inert after the label | pass |
| bidi/control: U+202E, U+200B, NUL, BEL, VT, U+0085 | all kept (`cat -A` shows them) | U+202E can visually reorder the reason. Low (E5-04) |
| `failed --reason "selection timed out"` | `- Reason (both sides): selection timed out` | **E4-05 attribution fixed** |
| equal report | "Public output is equal. Change admission decides whether staging is waived …" | consistent with the reworded guide |

### (d) Guide reading as the owner on an iPad

**REPOSITORY-WORKFLOW "Delivery routes and controls"**
- Diagram: the new "Yes, site path changed → Selected lane with hosting waived → AdmitSite" edge matches row 4. Clear.
- RI example row: now correct. With fake equal reports (`node sel.cjs out/commits2.txt`, in `out/sel2.txt`), these all give row 5, waived:
  - `tools/quality/delivery-observation.cjs`, `output-digest.cjs`, `delivery-admission.cjs`;
  - a `.github/ri-ci-map.json` reformat;
  - a toolchain `package-lock.json` version bump;
  - a top-level `test-profiles.json` edit.
  The workflow gives row 1. **E4-06 fixed.** The sentence is long, about 70 words, but it now reads as a rule ("without … / with …") rather than a list of exceptions.
- "This guide and its enforcement" row: it now says only that a Change admission workflow change keeps staging. On a small screen the row still reads as "editing the guide or its enforcement takes the full route". Probes show that a guide-only change and changes to `delivery-admission.cjs` or `check_ri_ci.py`-class files give row 5, waived. Only the workflow (row 1) and, for example, `tools/quality/generated-checksums.cjs` (row 3) keep staging. See E5-05, low.
- Summary sentence: "The output job summary shows both digests and any build failure; the admission summary starts with one line … also when admission is blocked." This is true for the job summary of the Change admission run, as observed in (b). "Admission summary" is ambiguous on an iPad: the PR's Checks tab shows the App check, which has no such line (E5-02). The run's job summary is one tap further, through the check's details link.

**SITE-STAGING R1, R2 and activation**
- R1: "A bot or contributor comment starts nothing and, because it gets its own concurrency group, cannot cancel an admission in progress." This matches the evaluation in (a). "A stale head … is ignored" is true for evaluation, but a stale head's PR workflow can still cancel an admission (E5-01).
- R2:
  - The issue 221 row now lists edition inputs.
  - The TRUST sentence is accurate.
  - The row above ("Executable tools/tests … Same full route") still reads as contradicting the issue 221 row underneath for an equal-output tools change. Nothing says that the issue 221 row takes precedence (part of E5-05).
- Activation step 2 is now clearly marked "Historical procedure (before issue 221)" and ends "admission runs automatically and posts the check itself". **E4-07 fixed.**
- Fallback paragraph: it lists the PR-event job as "opened, synchronize, ready and edited". The workflow also has `reopened` and `labeled`; `labeled` produces a named non-admission job. This is a nit.

**SITE-CHECK-PROFILES "R2 execution selection"**
- Row 2 now says it "cancels any repository route, technical or not". This matches (b): a `site/README.md` change with a different or failed report gives row 2, required.
- The rows are consistent with every observation in (b) and (d). Correct; dense but readable.

### (e) Repository-only secret scan

I first ran the command exactly as briefed, with `tools/quality/toolchain/{venv,node_modules}` symlinked to the main checkout's toolchain (already covered by `.git/info/exclude`):
- The scan fails with `secrets: error: 'symlink Bandit source'` (`out/security2.log`).
- The cause is `bandit-triage.safePath`, which `browserIntegrityProof` uses to refuse a symlinked `node_modules/.package-lock.json`. This is an environment refusal by design, not a product failure.

Without the symlinks, with `SITE_AUDIT_TOOLS=/home/user/oborskyivitalii/tools/quality/toolchain` (that checkout is at the same b8d19784, so the lock is identical):

```
env -u GIT_CONFIG_COUNT … -u GIT_ASKPASS SITE_AUDIT_TOOLS=… SITE_REPOSITORY_ONLY=true SITE_REPORT_DIR=/tmp/ex5-sec node tools/quality/scanners.cjs security
```

- The run took 2 min 14 s and exited 0 (`out/security3.log`).
- `repository-security.json`: `pass: true`, sourceCommit = candidateCommit = b8d19784. Engines semgrep, bandit and secrets all pass.
- Secrets detail: `trackedTextFiles 2008`, `reviewedCandidates 11306`, `generatedCandidates 762`, `generatedChecksumProof {files:105, checksumIds:955}`.
- `collectGuideChecksumFields` called directly (`out/guide-proof.txt`, 2.8 s) proves all six merged records:
  - `review/issue-{183,187,199,211,213,219}/workflow-guide-evidence.json`;
  - each is checked at the tested head of the merge that last changed it.
- **The secret scan passes now that merged guide records are proved.**

### (f) Suites

`node --test tests/delivery-observation.test.cjs tests/delivery-admission.test.cjs` gives **89/89 pass** (51 s, `out/suites.txt`).

## Findings

| ID | Severity | Problem (evidence) | Affected | Treatment |
|---|---|---|---|---|
| E5-01 | Low | **A stale-head PR workflow can still cancel an admission in progress.** Site basic checks (timeout 20 min), Navigation and Issue acceptance have no concurrency, so runs for a superseded head keep running. When one completes, it joins `change-admission-Site staging PR #N` (from `pull_requests[0]`; see the skipped site-checks row in (a)), cancels the current head's admission, and then refuses itself with "stale workflow head". The admission is lost only if every current-head workflow had already completed. Otherwise a later completion, or an owner retry, restarts it. Reasoned from the expression and real payloads; not observed live | AC01 (automatic, time), SITE-STAGING R1 "A stale head … is ignored" | Add `concurrency: {group: <workflow>-pr-<N>, cancel-in-progress: true}` to the three PR workflows, so a superseded run ends at push time, before new-head admissions start. Or put `github.event.workflow_run.head_sha` in a PR-workflow branch that is checked against the PR head, then fall back. At minimum, say in R1 that a late stale run can require a retry |
| E5-02 | Low | **The App check on the PR still lacks the staging decision, and its text is stale when blocked.** The job summary is fixed. The check the owner sees in the PR's Checks tab says "…Lane: unclassified. Next: Run the required checks for this head, then dispatch this PR again." (`out/blocked5.txt`). `error.route` is known at that point but not used for the lane or the summary, and "dispatch" contradicts automatic admission. "The admission summary" in REPOSITORY-WORKFLOW is ambiguous between the check and the job summary | AC01 owner clarity | Prefix `outputFor()` and the failure summary with `stagingDecision(...)`. Take the lane from `error.route` where available. Reword the `selectedRun` next action to "admission runs again when they finish; an owner dispatch is a retry". Or name "the Change admission run's job summary" in the guide |
| E5-03 | Low (cosmetic) | Row 2 wording nests parentheses: "required (route row 2, the public output could not be compared (build failure, timeout or no report))." | clarity | Use "…could not be compared: build failure, timeout or no report)." |
| E5-04 | Low | **`plain()` residuals.** `**…**` and `_…_` emphasis can render a bold "Site staging: waived (route row 5, …)" inside the reason line. Bare URLs autolink. U+202E/U+200B and C0 controls (NUL, BEL, VT) and U+0085 survive. The text stays labelled "PR head reason:" and sits below the correct verdict, and only owner PRs reach it | AC01 summary integrity (E4-08 residual) | Also strip `*`, `_`, `~` and `\p{Cc}`/`\p{Cf}`, or wrap the reason in an inline code span after stripping backticks |
| E5-05 | Low | **Guide ambiguities left.** In REPOSITORY-WORKFLOW, "This guide and its enforcement" implies the full route for a set that mostly waives when output is equal (a guide-only change, `delivery-admission.cjs`: row 5). In SITE-STAGING R2, the "Executable tools/tests … Same full route" row is not marked as superseded by the issue 221 equal-output row. The PR-event types list omits `reopened` and `labeled` | Guide accuracy (F-series) | Add one clause: "a guide or enforcement change with equal output and no protected input is waived; the admission workflow and protected `tools/quality` inputs keep staging". Add "unless the issue 221 row below applies" to the tools row. List all PR-event types |

Not findings:
- An owner staging run that was cancelled still joins the PR group and is evaluated. This is by design.
- The symlinked toolchain fails the secret scan with "symlink Bandit source". This is environment-only and a deliberate refusal.
- The guide-review blocker in the clone fixtures is caused by my missing publishing toolchain.

## Disposition verification (my area)

| Prior | Claimed | Verified | Evidence |
|---|---|---|---|
| E4-01 invalid YAML | Fixed; confirm on next push | **Fixed and confirmed.** The file parses, no failed 0-job run exists at 41b34179 or b8d19784, and the guard catches the mutant | (a) |
| E4-02 comments cancel admission | Fixed | **Fixed for bot, chatter, skipped and fork runs.** Residual E5-01 (stale PR workflows) | `out/group.txt` |
| E4-03 no decision line while blocked | Fixed | **Fixed for the job summary**, verified with real `collect()`. Residual E5-02 (App check) | `out/blocked5.txt` |
| E4-04 null digests, row 2 wording, dropped paths | Fixed | **Fixed.** Cosmetic E5-03 | (b) |
| E4-05 output summary | Accepted, attribution fixed | **Verified.** "Reason (both sides)" is printed, and the guide now says the output summary shows digests and build failure | (c) |
| E4-06 lock and test-policy claims | Fixed | **Fixed**, by probes | `out/sel2.txt` |
| E4-07 activation step 2, R2 edition | Fixed | **Fixed** | (d) |
| E4-08 Markdown in reasons | Fixed | **Mostly fixed.** Links, images, HTML and line separators are neutralised. Residual E5-04 | `out/noisy-summaries.txt` |

## Proposed regressions (not executed; owners through the SITE-CHECK-PROFILES source profile)

1. `tests/delivery-admission.test.cjs`: for a thrown `AdmissionBlocked` with `error.route.output.row === 3`, the App check summary contains "required (route row 3" and does not contain "Lane: unclassified" (E5-02).
2. `output-digest` unit test: a reason with `**Site staging: waived**` and U+202E yields neither `**` nor U+202E (E5-04).
3. A static workflow test: Site basic checks, Navigation and Issue acceptance declare a per-PR `cancel-in-progress` group, or the admission group includes the head SHA for PR workflows (E5-01).

## Not observed

- A live `workflow_run` start or cancellation: main still has the dispatch-only `change-admission.yml`.
- The App check rendering on a physical iPad. The guide reading was done as a tabletop reading, not as device proof.
- Real compare builds in this iteration: the reports were fake ones derived from the iteration 4 real reports, which is enough for the selection and summary logic.
