# Issue 221 / PR 222, iteration 2: Exploratory / Interaction QA (first result)

Verdict: **changes requested (narrow).** Most iteration 1 findings are fixed, and I confirmed the fixes by running them:
- the protected oracle set is closed;
- `site/effects/**` is protected;
- inapplicable records carry both digests and the row number;
- build failures are readable;
- corrupt reports fail closed.

Three issues remain:
- E2-01: a measured *different* (or failed) output still waives staging when the older technical route accepts the delta. This contradicts AC01 row 2.
- E2-02: the most likely timeout path still never writes `selection timed out` to the job summary (AC01 Time).
- E2-03: the owner cannot see from the job or check summary whether staging was waived, or why.

## Identity and isolation

- Reviewer: fresh nonauthor Exploratory / Interaction QA. I inherited no conversation and read no peer iteration 2 outputs. I read only the iteration 1 exploratory result and the author's dispositions file, as instructed, to verify them.
- Common contract `agents/reviewers/README.md`: blob 68796daa, sha256 725c8432ec1f2fea…
- Role prompt `exploratory-interaction-qa.md`: blob 8b07e0a4, sha256 280feac9d22508fb…
- Issue 221 body: fetched through REST into `/tmp/ex2-work/issue221.md`, sha256 563377c548443b06…
- Candidate: worktree `/tmp/ex2` at ea724283aaaaa0e344f3dbf22a1f2349ddbd9160. Base: 2fee1a3377c5f6c2afabb999c4749d5ce9946ac9. I made no change to `/home/user/oborskyivitalii`.
- Scratch: `/tmp/ex2-repo`, a full-history local clone (1061 commits), used for synthetic commits. Scripts are `/tmp/ex2-work/{sel.cjs,scen.sh,corrupt.cjs}`. Raw outputs are `/tmp/ex2-work/out/*.json` (comparison) and `*.sel.json` (selection). I left these as evidence. I removed the worktree and the clone afterwards.
- Environment: Node v22.23.5 locally; CI pins 24.19.0. Network was available for `npm ci`.

## Charter and bound

Run real `output-digest compare` on historical pairs and on synthetic one-commit deltas. Feed each report into `delivery-observation.selection(root, base, head, report)`. Check the row, the route, `stagingInapplicable`, the waived obligations and the inapplicable text.

Probe:
- corrupted and mismatched reports;
- timeouts, both inner and outer;
- build failures;
- site deletion;
- `site/effects`, quality tools, hosted tests and registry rows;
- new and known workflows;
- a PR behind main;
- a shallow clone.

Read `change-admission.yml`, `site-staging-merge.yml` and the guides as the owner would on an iPad.

Bound: about 45 tool calls, 14 real compare runs (13–38 s each), and about 30 synthetic or derived cases.

## Scenarios: commands and observed results

Real runs used `node /tmp/ex2/tools/quality/output-digest.cjs compare --repo /tmp/ex2-repo --base <merge-base> --head <head> --out out/N.json`, then `node sel.cjs /tmp/ex2-repo <base> <head> out/N.json`. "fake" means a well-formed `equal` (or `different`) report with digest 79f9bc38… was fed to `selection()`, to test routing only.

| # | Scenario (base → head) | Expected (AC01) | Observed | Result |
|---|---|---|---|---|
| S1 | PR #220, 8886647e → 82c845e0, real, 34.5 s | row 3 (it adds hosted rows) | equal 79f9bc38…; row 3. Paths: `tests/delivery-observation.test.cjs`, `tests/dev-environment.test.cjs`, `tests/test_ri_ci.py`, `tools/quality/secrets-publication.json`, `tools/quality/serve.cjs`, `tools/quality/test-profiles.json`. H, H-PREFLIGHT, H-PREVIEW and H-SOURCE required | pass |
| S2 | PR #222 itself, 2fee1a33 → ea724283, real, 37 s | row 1 (workflows) | equal 79f9…; row 1 "Unknown path fails closed." for `change-admission.yml` and `site-checks.yml`; H required | pass. The wording is noted in E2-05 |
| S3 | PR #200 docs/workflow, 0de10b68 → 0b5f11b6, real, 13 s | row 1 (it touches `change-admission.yml`) | equal e8001819…; row 1 | pass |
| S4 | PR #176 content, c0d8e831 → d2a84fdc, real, 14 s | row 2 | `different` (3e7e… vs 3f48…); row 2; H required | pass |
| S5 | PR #195 cover, 62e21c75 → 1f4178bd, real, 18 s | row 2 | `different`; row 2; H required | pass |
| S6 | guide-only `guides/SITE-STAGING.md`, real, 37 s | row 5 | row 5, repository, waived. Four H rows read "Repository-only delta: no website build, hosting or publication. Equal public output at base 79f9… and head 79f9… (issue 221 row 5)." `analysis.proposedLane` is still `website` | pass (E05 fixed); E2-05 |
| S7 | `site/effects/environment.css`, real, 37 s | protected (E02) | equal; row 3 controller; H required | pass (E02 fixed) |
| S8 | `tools/quality/analytics-browser.cjs`, real, 34 s | row 3 | row 3 | pass (E01 fixed) |
| S9 | comment appended to hosted test `tests/analytics.test.cjs`, real, 35 s | row 3 and `stagingInapplicable` false | row 3; `stagingInapplicable:false`; `repositoryOnly:false`; H required | pass (E01 fixed) |
| S10 | `local-browser.cjs`, `staging-regression.cjs`, `source-tests.cjs`, `artifact.cjs`, fake | row 3 | row 3 for each | pass |
| S11 | `delivery-routing.cjs` and `output-digest.cjs`, fake | allow-listed, so row 5 | row 5 waived. The selector runs from protected main; after merge, the owner-merge decision covers it | pass, by design |
| S12 | `test-profiles.json`: purpose of a pr-smoke+staging row, fake | row 3 | row 3 (registry and `tests/archive.test.cjs`) | pass |
| S13 | `test-profiles.json`: purpose of a diagnostic-only row, fake | row 5 | row 5 | pass |
| S14 | new hosted row and new test file, fake | row 3 | row 3 | pass |
| S15 | new unregistered `tests/qa-unreg.test.cjs`, fake | row 5 | row 5 | pass |
| S16 | `tests/fixtures/publication-records.cjs` (hosted row input), fake | row 3 | row 3 | pass |
| S17 | new `.github/workflows/qa.yml`, fake | row 1 | row 1 | pass |
| S18 | `navigation.yml` (repository workflow), fake | row 5 | row 5 | pass |
| S19 | `change-admission.yml`, fake | row 1 | row 1 "Unknown path fails closed." | pass; wording in E2-05 |
| S20 | delete `site/README.md`, fake | row 4 | row 4, waived. The text has both digests and "(issue 221 row 4)". `repositoryOnly:false` | pass; lane in E2-03 |
| S21 | delete `site/content/events.json`, real, 38 s | row 2 | `failed`. Reason: `…artifact.cjs failed: Error: ENOENT: … site/content/events.json`. Row 2; H required | pass (E03 fixed) |
| S22 | trailing space in `site/templates/shared/footer.html`, real, 35 s | row 2 | `failed`. Reason: "Error: Generated-only output is stale: index.html, …" (about 5 KB, every stale path). Row 2 | pass; the length is cosmetic |
| S23 | syntax error in `tools/site/build.cjs`, real, 22 s | row 2 | `failed`. Reason: "SyntaxError: Unexpected token '}'". Row 2 | pass (E03 fixed) |
| S24 | comment in `tools/site/build.cjs`, fake | row 5 | row 5. The text says "no website build", but this file *is* the website build | pass; E2-05 |
| S25 | symlink `qa-link`, fake | row 1 | row 1 | pass |
| S26 | guide change with a `different` report, fake | row 2, required | row 2, `stagingInapplicable:false` | pass |
| **S27** | `tools/repository_intelligence.py` with a **`different`** report, fake | row 2, **required** | `output.row:2`, `waived:false`, "Public output different.", but **`stagingInapplicable:true`** and `repositoryOnly:true`. Every H row is waived with "Repository-only delta…", without digests | **fail (E2-01)** |
| S28 | same file, no report (`null`) | existing route kept | row 2 "No output comparison."; `stagingInapplicable:true` (older technical route) | as designed: the existing route is kept |
| S29 | 17 corrupt or mismatched reports (`corrupt.cjs`): swapped endpoints, short SHA, wrong kind or version, `equal` with differing digests, `different` with equal digests, unknown status, uppercase digest, `equal` with a failed side, null digests, `{}`, string, array | throw (fail closed) | every one throws. Two throw a bare "Expected values to be strictly equal:" and "Expected "actual" to be strictly unequal to:" with no message. Status `failed` with built or missing sides gives row 2, required. Extra fields are ignored | pass; messages in E2-06 |
| S30 | inner timeout: API `compare(..., 2000)` | failed; route kept; reported as `selection timed out` | status `failed`, side reasons "node timed out after 2000 ms". Route reason "Public output failed.". The CLI exits 0, so the workflow writes **no** summary line | **fail (E2-02)** |
| S31 | outer kill: `timeout 5 node output-digest.cjs compare …` | exit 124, then summary | exit 124; no report written. The workflow branch writes "selection timed out; the existing route is kept". A registered worktree and the temp directory are left behind (harmless on an ephemeral runner) | pass |
| S32 | short SHA and missing repository on the CLI | clear rejection | stdout `{"status":"failed",…,"reasons":["full immutable commit ID required",…]}`, exit 0; "Git input unavailable: rev-parse (ENOENT)" | pass (E06 stdout fixed) |
| S33 | shallow clone (`--depth 1`) | fails closed | `failed`: base "Git input unavailable: rev-parse (128)". The head build fails with "Git provenance check failed: fatal: Needed a single revision" | pass. The message does not suggest "fetch full history" (E2-06). The workflow uses `fetch-depth: 0` |
| S34 | PR behind main: head = 2fee1a33 plus a guide change, controller ea724283 | admission at the merge-base | merge-base 2fee1a33, row 5, waived (correct). Post-merge-style selection (first parent ea724283 → head) gives row 1 (it reverses main's workflows) | see E2-04 |
| S35 | determinism | identical digests | 79f9bc38… at 8886647e, 82c845e0, 2fee1a33, ea724283 and all equal deltas; e8001819… is identical for the S3 base and the S5 head | pass |
| S36 | `node --test` delivery-observation, delivery-admission and prototype-admission | pass | 99/100 pass. The one failure (workflow guide admission) needed `tools/publishing/toolchain/node_modules`. After `npm ci` in my worktree it passed | pass (environmental) |

Wall time: 13–38 s per comparison locally, including two `npm ci` runs. CI time was not observed.

## Workflow and operator reading (iPad owner)

- **`change-admission.yml` output job:**
  - On success it writes nothing to the step summary: no row, no digests, no "staging waived".
  - When `compare` exits 0 with status `failed` (build failure or inner timeout), it also writes nothing.
  - Only exit 124 or another non-zero exit writes a line.
- **Issuer check summary (`outputFor` in `delivery-admission-issuer.cjs`):** it reads "Source-bound admission. Digest: <snapshot sha>. Blocking obligations: … Lane: <lane>. Next: …".
  - It never says whether staging was required or waived, which AC01 row decided it, or the output digests.
  - For row 4 the lane reads `current-full-route` even though staging was waived.
  - The only place the decision is recorded is the zipped `change-admission-<run>` artifact. That is impractical to open on an iPad.
- **`site-staging-merge.yml`:**
  - The summary heading "Accepted repository merge" is also used for a row-4 `site/**` change whose staging was waived. It does not say why.
  - A non-two-parent merge only emits a `::notice::` annotation.
- **Concurrency:** the group key is `pull_requests[0].number || display_title || inputs.pr_number`.
  - A PR-event run uses `222`, and an owner retry uses `222` too.
  - A main-owned staging completion uses `Site staging PR #222`.
  - So the staging-triggered run and a Basic or navigation-triggered run for the same PR do not cancel each other. Both run issuers.
- **Guides:** `REPOSITORY-WORKFLOW.md` and `SITE-STAGING.md` now explain the automatic trigger, the equal-output waiver and owner-merge trust, and mention no manual dispatch. They do not tell the owner where to see the waiver decision. They say "A PR behind main stays admissible…", but `verifyMerge` still requires the merged tree to equal the tested head tree.

## Findings

| ID | Severity | Problem (evidence) | Fix |
|---|---|---|---|
| E2-01 | Medium | **A measured different or failed output still waives staging on the technical route.** S27: `selection()` computes `repositoryOnly = output ? outputRepository \|\| (routedRepository && ![1, 3].includes(outputRoute.row)) : routedRepository`. Row 2 is not in the override list, so a `different` or `failed` comparison with a technical-eligible delta ends with `stagingInapplicable:true`. The report contradicts itself (`output.waived:false`), and the waiver text has no digests. AC01 row 2 says obligations are "required". The fixture `different, failed or missing output keeps the selector route` only uses `site/README.md`, which is not technical-eligible, so this case is untested. Affects AC01 and AC03 (Change admission carries `stagingInapplicable`) | When a comparison is supplied, include row 2 in the override (`[1, 2, 3]`). Keep the null-comparison fallback as the "existing route". Add a fixture: `tools/repository_intelligence.py` with `different` and with `failed` gives `stagingInapplicable === false` and H required |
| E2-02 | Medium | **The likely timeout path is not reported as `selection timed out`.** S30: each build or `npm ci` command has a 3-minute inner timeout, so a hung command trips it long before `timeout 780`. `compare` then exits 0 with status `failed`. The workflow treats exit 0 as success and writes no summary line. The route reason is "Public output failed." The side reason ("timed out after 180000 ms") is only in the GITHUB_OUTPUT JSON, and `selection.output` does not carry it into the snapshot. Affects the AC01 Time clause and D09. E04 is only partly fixed | In both workflows, after exit 0, read the report. If any side reason matches `timed out`, write `selection timed out`; otherwise write `selection failed: <reason>` (truncated). Add the side reasons to `outputRoute` (e.g. `failures`) so the snapshot keeps them |
| E2-03 | Medium | **The owner cannot see the staging decision.** The output job summary is empty on success and on `failed`. The App check summary gives only a lane, and the lane is `current-full-route` for row 4 even though staging was waived (`lane` in `collect` ignores `stagingInapplicable`). The post-merge heading says "Accepted repository merge" for a waived `site/**` change. The guides promise "records both digests", but the digests appear only in a zipped artifact. Affects the AC01 summary clarity asked for in this review, and AC03 | Add one line to the output job summary and the admission check summary, e.g. "Staging waived: equal public output 79f9…=79f9… (row 5)", "Staging required: row 3, protected input tools/quality/x.cjs" or "Staging required: public output different". Put `outputRoute.row`, reason, paths and digests in `outputFor`. Make the lane reflect a waiver (e.g. `website-staging-waived`) |
| E2-04 | Low | **The behind-main statement is misleading.** S34: admission correctly waives at the merge-base. After merge, `verifyMerge` still asserts that the merged tree equals the tested head tree. With strict on, a behind PR cannot merge; with strict off, the post-merge identity fails "merged source tree differs…". In that case the first-parent selection also gives row 1, because it reverses main's changes. The guide sentence "A PR behind main stays admissible…" implies a usable path that does not exist until AC04 restaging lands | Qualify the guide: "admissible, but the owner must update the branch before merging while strict is on (AC04 pending)". Optionally surface "update branch" as the next action when the PR is behind |
| E2-05 | Low | **Wording.** Row 1 says "Unknown path fails closed." for known controllers such as `change-admission.yml` and `site-checks.yml` (S2, S19). Row 5 says "Repository-only delta: no website build…" even for `tools/site/build.cjs` and after two website builds ran (S24, S6). `analysis.proposedLane` stays `website` on waived results (S6; E06 from iteration 1 is still open). The observation CLI still cannot take a comparison | Use "Workflow outside the classified repository set fails closed" for row 1. Use "Website staging inapplicable: …" for row 5. Add the effective route to the CLI output, or a `--comparison` flag |
| E2-06 | Low | **Diagnostics.** Two validate failures have no message (S29). These are `assert.equal(base.digest, head.digest)` and `assert.notEqual(…)`. A corrupt report surfaces only as "Admission controller failed … Repair the controller failure", which does not point to the output job. A shallow clone gives "rev-parse (128)" with no "fetch full history" hint (S33) | Add messages ("equal report with differing digests"). In `selection`, wrap `validate` errors as "output comparison rejected: …". In `buildAt`, map a missing commit to "commit not in clone; fetch full history" |
| E2-07 | Low | **Concurrency groups split** (reading only, not executed). A staging-triggered run (`Site staging PR #N`) and a PR-event run (`N`) for the same PR are in different groups. Both issuers can run. A slower, earlier run that saw staging in progress can create a newer blocked `Change admission` check after the successful one. `issuedCheck` picks the highest check id | Normalise the group to the PR number, e.g. compute it in a tiny pre-job, or parse `display_title` the same way `targets()` does |
| E2-08 | Low | **Hosted-environment inputs are outside the protected set.** `tools/publishing/web-media.py` and `tools/publishing/toolchain/package-lock.json` are installed in `site-color-review.yml` (lines 237–244 and 356–360) to drive the hosted media and toolchain. They route to row 5 (S-webmedia, fake). The digest build also runs with a stripped environment: no `CI`, no venv, and `SITE_MEDIA_PYTHON` unset. So behaviour that depends on the environment is not compared. Owner-only PRs and owner-merge trust limit the impact | Add `tools/publishing/toolchain/**` and `tools/publishing/web-media.py` to the controller or oracle group, with fixtures, or justify their exclusion in the registry |
| E2-09 | Low | **No documented recovery when the owner-merge check fails.** `verifyOwnerMerge` permanently fails the post-merge identity if `auto_merge_enabled` ever appears in the timeline, even if it was disabled before the manual merge. The code comment says "must be reviewed and restaged", but no guide describes how | Document the recovery in `SITE-STAGING.md`: a follow-up PR or restage of the merged tree. Optionally check only events after the last `auto_merge_disabled` |

Observation, not a finding: 90 of the 136 registry rows include the `staging` profile, including `tests/delivery-observation.test.cjs` and `tests/test_ri_ci.py`. So almost any PR that edits a test stays on row 3; S1 and S2 are examples. This matches the R08 default ("staging kept when tests change"), but it limits how many PRs benefit from the waiver.

## Prior-disposition verification

| Prior | Claimed disposition | Verified | Evidence |
|---|---|---|---|
| E01 (W01, F01) oracle not closed | `tools/quality/**` minus an allow-list, plus hosted-row `tests/` inputs; rows 1 and 3 override the technical route | **Fixed** for rows 1 and 3 | S8–S10, S12, S14, S16 give row 3; S9 gives `stagingInapplicable:false`. The row 2 override is still missing (E2-01) |
| E02 staging edition | `site/effects/**` and `tools/site/effects.cjs` protected | **Fixed** | S7 (real) gives row 3 |
| E03 unreadable failure | first `*Error` line | **Fixed** | S21–S23. The stale-output message is very long (cosmetic) |
| E04 (C07, W06) timeout | inner 3 min, outer 780 s, summary on exit 124 or other failure | **Partly fixed** | S31 passes; S30 fails (E2-02) |
| E05 (C03, F08) digests in inapplicable | `outputReason` with both digests and the row | **Fixed** for rows 4 and 5 | S6, S20. Technical-route waivers without a comparison have none (expected) |
| E06 readability | not dispositioned | **Partly**: the stdout reason is fixed (S32); the lane and CLI are not | E2-03, E2-05 |
| E07 postmerge head vs merge | not dispositioned explicitly | **Resolved by reasoning** | `verifyMerge` asserts that the merged tree equals the head tree. With that equality, building the head equals building the merge commit, and the first parent is the head's merge-base |
| C02 Python suite | runs on every `pull_request` | **Verified by reading** `site-checks.yml` | three `if:` conditions widened |
| C01 (W02, F02) owner merge | `verifyOwnerMerge` | **Verified by reading**; not run live | E2-09 (recovery) |
| C04 `!cancelled()` | issuer `if` | **Verified by reading** | `change-admission.yml` issuer |
| C05 stale head | `targets()` head equality | **Verified by reading**; applies only to `pull_request` events | main-owned staging events have no head check; validate then rejects a moved head (S29 path) |
| W05 equal with failed sides | validate requires built sides | **Fixed** | S29 `equalButHeadFailed` throws |
| W03, W04, W07, C06, F04, F13, guides | as claimed | W07 fixtures present (S36 pass); guides reviewed | C06 `latestStage` and W03 run-name parsing were read only, not exercised |

## Proposed regressions (not executed; owner `tests/delivery-observation.test.cjs` and `tests/delivery-admission.test.cjs`, source profile through SITE-CHECK-PROFILES)

1. A technical-eligible path (`tools/repository_intelligence.py`) with `different` and with `failed` reports gives `stagingInapplicable === false` and H required (E2-01).
2. The workflow summary step on a report with "timed out" side reasons contains `selection timed out` (E2-02). Exercise it as a script-level test of the extracted summary logic.
3. The admission summary or `outputFor` for row 4 and row 5 contains "staging waived", the row and both digests. The lane is not `current-full-route` (E2-03).
4. `validate` error messages are non-empty for the digest-equality assertions (E2-06).

## Not observed

- Live GitHub Actions: the `workflow_run` trigger, concurrency behaviour, `GITHUB_OUTPUT` size, CI duration on Node 24.19.0, and job `timeout-minutes` semantics for `needs`.
- The App issuer and check publication, rulesets and strict mode, the `merged_by` and timeline APIs, and Cloudflare staging.
- No browser or UI surface applies. The iPad reading was a tabletop walkthrough of the summary strings in the source, not device observation.

## Cleanup

I removed the `/tmp/ex2` worktree and the `/tmp/ex2-repo` clone after the runs. Raw evidence stays in `/tmp/ex2-work/`.
