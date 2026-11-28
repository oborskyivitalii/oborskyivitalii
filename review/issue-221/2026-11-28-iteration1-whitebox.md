# Issue 221 / PR 222 iteration 1: White-box QA (first result)

Role: White-box QA. This was a fresh nonauthor launch with no inherited conversation, no delegation and no repository edits.
Inputs: `agents/reviewers/README.md` and `agents/reviewers/white-box-qa.md` at candidate `6b1fd63f5d027da85011b1c93e5dc08cf8f4194d`, base `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9`, `/tmp/issue-221-v5.md` (the authoritative ACs) and `/tmp/review-out/iter1.diff`.
Scope: AC01 (output digest, `outputRoute`, `selection()`), AC03 (targets, collect, issuedCheck, `change-admission.yml`) and the merge-base binding in `tools/staging/admission.cjs`.
Throwaway probes are in `/tmp/review-out/wb/` (`probe-route.cjs`, `probe-route2.cjs`, `probe-digest.cjs`, `deps.cjs`). Mutants ran in an extracted copy at `/tmp/review-out/wb/mut`, which is a `git archive` copy and not a checkout.

## Verdict

**Changes required.** There are two Major findings (W01, W02) and two Medium findings (W03, W04). The rest are Low or Info.

## Executed baseline

- `node --test tests/delivery-observation.test.cjs tests/delivery-admission.test.cjs tests/prototype-admission.test.cjs` at the candidate: 97 tests, 97 pass, 0 fail, 0 skipped. The PR 220 replay test ran because its endpoints are present.
- `python3 -m unittest tests.test_issue221_acceptance`: 3 tests OK.
- The worktree had no tracked changes before or after. The only untracked entries were the pre-existing `node_modules` directories.

## Risk → scenario → oracle → test matrix

The oracle for every row is the AC01/AC03 text, not the implementation. "Probe" means one of my executed throwaway scripts. "Mutant" means a bounded fault injected into the extracted copy and run against the existing suite.

| # | Risk / branch | Scenario | Expected (independent oracle) | Existing test | Actual result | Disposition |
|---|---|---|---|---|---|---|
| R1 | outputRoute row 1: unknown workflow | New `.github/workflows/x.yml` | Row 1, website | "unclassified workflows…" | Pass. Mutant M4 (workflow check removed) is detected | site-checks → node tests |
| R2 | Row 1: symlink | Symlink added | Row 1 | Same test | Pass | Covered |
| R3 | Row 1: submodule gitlink 160000 | gitlink `vendor/sub` | Row 1 | **None** | Probe P8a: row 1 (correct) | Proposed fixture (W07) |
| R4 | Row 1 precedence over rows 2 and 3 | Unknown workflow with a failed build; unknown workflow with a protected path | Row 1 | None | Probes P7a/P7b: row 1 | Proposed |
| R5 | Row 1: rename of a repository-only workflow, deletion, `change-admission.yml`, `.yaml` controller lookalike | `navigation.yml` renamed to `nav2.yml`; `navigation.yml` deleted; `change-admission.yml` edited; `site-staging-x.yaml` added | Rename and unclassified: row 1. Deleting a classified repository workflow: row 5 | None | Probes P7c–P7f behave as expected | Info W08 |
| R6 | Row 2: different, failed or missing report | Statuses `different`/`failed`; report null | Row 2 selector, not waived | "different, failed or missing…" | Pass | Covered |
| R7 | Row 3: protected glob members | rights, controller and oracle samples | Row 3 | "protected rights, controller…" (7 paths) | Pass | Covered (sampled) |
| R8 | **Row 3: hosted-gate implementations** ("the hosted-gate implementations in `tools/quality/`", given as e.g.) | Edit `staging-regression.cjs`, `content-gate.cjs`, `local-browser.cjs`, `validate.cjs`, `common.cjs`, `engine-browser.cjs` or `scroll-browser.cjs` with equal output | Row 3, staging kept | **None** | **Probe P1: row 5 repository with `stagingInapplicable: true` for all 7** | **W01** |
| R9 | Row 3: deletion and rename of protected files | Delete `tools/release/rights.cjs`; rename `tools/release/a.cjs` to `tools/dev/a.cjs` | Row 3 (both sides counted) | None | Probes P2a/P3b: row 3 | Proposed |
| R10 | `protectedOutputPath`: rights path present only in the base rights set | `{base: rights has p, candidate: no}` | `rights` | None; mutant M3 (base side ignored) **survives** | Probe P12: `rights`. M3 is equivalent in practice, because the base-only case needs a `site/rights.json` change, which is itself row 3 | Info W07 |
| R11 | `protectedOutputPath`: repository-only notice excluded | `tools/RI-NOTICE.md` in repositoryNotices | null | None | Probe P12b: null | OK |
| R12 | `hostedRegistryChanges`: hosted row edit, removal or promotion | Edit a staging row's purpose; remove a hosted row; promote a non-hosted row to staging | Registry and test file protected | Covers the edit only; mutant M1 is detected | Probes P5b/P5c: registry and test path | Proposed |
| R13 | `hostedRegistryChanges`: non-hosted rows or `source_profiles.pr` only | Edit a non-hosted row; add a `pr.known_non_node_paths` entry | Not protected, so row 5 | Covers the non-hosted row | Probes P5a/P5d: row 5 | Covered |
| R14 | Hosted row inputs other than its test path | `tests/analytics.test.cjs` row input `tools/site/build.cjs` | AC protects "the test file it names" only | — | Not protected (matches the AC). Output changes are caught by the digest | OK |
| R15 | Row 4 vs row 5 with mixed paths | `site/README.md` plus `tools/dev/cli.cjs`; rename `site/x` to `tools/dev/x`; delete a `site/` file; exec bit on a `site/` file | Row 4, lane kept, hosted waived | Covers a single `site/README.md` only; mutant M2 is detected | Probes P2b/P3/P4/P8b: row 4 | Proposed |
| R16 | Row 5 with D10 (conservative) regular paths | `random.bin` at root | AC's narrow "unknown" definition, so row 5 | None | Probe P9: row 5 and `repositoryOnly` although analysis is `conservative` | Info W08 |
| R17 | Row 5 with an empty diff | base == head | No-change | None | Probe P13: row 5, `repositoryOnly: true` | Info W08 |
| R18 | `validate`: endpoint binding | Wrong head or base; short SHA | Throws | "output report must bind…"; mutant M5 is detected | Pass. Probe P6c, short SHA rejected | Covered |
| R19 | `validate`: `equal` with differing digests | head digest changed | Throws | Same test | Pass. Probe P6a | Covered |
| R20 | `validate`: `equal` with a side status of `failed` | `base.status` and `head.status` set to `failed`, equal digests | Should be rejected (inconsistent report) | None | **Probe P6b: accepted; row 5 waives staging** | W05 |
| R21 | `validate`: unknown status | `timeout` | Throws | None | Probe P6d: throws | OK |
| R22 | `manifest`: sorted, byte-bound, empty, symlink | — | Per AC | "manifest is sorted…" | Pass | Covered |
| R23 | `buildAt` and `compare`: failure paths | Fake build fails, hangs (2 s), produces an empty public root, emits a symlink, or gets a nonexistent revision; non-output change; same tree twice | `failed` with a reason for each failure; `equal` for the non-output change and the repeat build; no leftover worktree | **None** (no buildAt/compare test) | Probe `probe-digest.cjs`: every case as expected, 0 leftover worktrees and an empty work dir | Proposed component test |
| R24 | Timeout reporting | Selection exceeds its time bound | Job summary says `selection timed out` (D09) | Static only | Workflow emits a `::warning::` annotation saying "timed out or failed", not a step summary | W06 |
| R25 | `targets()` with `workflow_run` | push event, fork, head mismatch, two PRs, non-owner | Reject | "admission starts from completed owner PR workflows…"; mutant A3 is detected | Pass | Covered |
| R26 | `collect()` merge-base binding | PR behind main | Selection and guide use the merge-base | Real-Git collect test; mutant A5 is detected | Pass | Covered |
| R27 | **`collect()` consuming the output comparison** | Equal report: stagingInapplicable, `routes.slice(0,3)`, digests in the snapshot | Staging evidence not required (rows 4 and 5) | **None**; mutant A6 (comparison dropped) **survives** | Untested | **W04** |
| R28 | `latestStage` accept predicate: lower bound (merge-base ≤ controller) | Staging run from a controller older than the merge-base for the same head (stacked PR) | Skip it | **None**; mutant A1 **survives** | Untested | W07 |
| R29 | `latestStage` accept predicate: upper bound (controller ≤ context.sha) | Controller newer than the issuer controller | Skip it | Only `f…f` (missing object) is tested; mutant A2 **survives** | Untested | W07 |
| R30 | `issuedCheck` controller relation | Diverged, older, `workflow_run` or push controller | Reject diverged; accept older | Yes (mock); mutant A4 is detected | Pass | Covered (mock oracle) |
| R31 | `issuedCheck` lower bound | Issuer controller older than the merge-base | Not stated in the AC | None | No lower bound in the code. Low reachability, because the issuer runs after the head exists | Info |
| R32 | AC03 trust: `merged_by` == owner, no `auto_merge_enabled` | Agent or auto merge | No production, visible status, restage | **None; not implemented** | `grep merged_by` finds nothing | **W02** |
| R33 | AC03 automatic trigger for staged routes | Rows 1–3: staging finishes last | Admission issued automatically | None | `site-color-review` is not in the `workflow_run` list | **W03** |

## Findings

**W01 — Major: hosted-gate implementation modules are missing from the protected oracle set, so a staging-test change with equal output skips staging.**
- Evidence: `tools/quality/delivery-routing.cjs` `protectedOutputInputs.oracle` lists 13 files. `staging-gate.cjs` directly requires `common.cjs`, `staging-regression.cjs`, `validate.cjs`, `local-browser.cjs`, `serve.cjs` and `content-gate.cjs`. None of these are protected, and neither are the browser gates (`engine-browser`, `scroll-browser`, `article-browser`, `analytics-browser`, …) in its closure (`deps.cjs`).
- Probe P1: editing any of 7 such modules with equal digests gives row 5, `repositoryOnly: true` and `stagingInapplicable: true`.
- Mechanism: the list is hand-written and the AC's "e.g." was read as exhaustive.
- AC impact: AC01 (R08), a changed staging test with identical output must keep staging.
- Treatment: derive the oracle set from the hosted entry points (the require closure of `hosted`/`staging-gate`/`prepublication`/`promotion` minus build modules already covered by the digest), or protect `tools/quality/*.cjs` with an explicit repository-only allow-list. Add a test asserting that closure ⊆ protected, plus one fixture per added member (D03).

**W02 — Major: the AC03 trust decision is removed without its replacement.**
- Evidence: `reviewedControl` and the `reviewed_sha` blocker are deleted from `delivery-admission.cjs`. `controlReview` now records `{decision: 'owner-merge'}`. Nothing in the candidate checks `merged_by` or auto-merge timeline events (`grep -rn merged_by` returns nothing). `.github/acceptance/issue-221.json` AC03 `automated_scope` does not list it.
- Mechanism: control-code PRs become admissible with no human control-review gate. The postmerge predicate that AC03 names as the trust decision, with its violation handling, is absent.
- AC impact: AC03 cannot be accepted. This state must not reach main on its own.
- Treatment: implement and test the `merged_by`/timeline predicate and its violation status, or keep the `reviewed_sha` gate until it exists, and state the deferral explicitly in the policy.

**W03 — Medium: automatic admission is not triggered for staged routes.**
- Evidence: `change-admission.yml` `workflow_run.workflows` covers `[Site basic checks, Local navigation checks, Issue acceptance evidence]`. `collect()` still requires `site-color-review.yml` "Staging admission" and `latestStage` evidence whenever `!stagingInapplicable`.
- Mechanism: on rows 1–3, if staging finishes after the three source workflows, which is the normal order, the last admission run fails and nothing re-runs it without a manual dispatch.
- AC impact: AC03 ("issued automatically when the required workflows complete"); it overlaps AC02.
- Treatment: add the staging workflow as a trigger, or record this as an explicit AC02 deferral with a test.

**W04 — Medium: the AC01 consumer path in `collect()` is untested.**
- Evidence: mutant A6 (`collect` passes `null` instead of `comparison`) survives the suites. No test calls `collect` with a comparison, so the following are unverified at the authoritative consumer:
  - `selectedRoutes` reduced to 3 routes for row 4;
  - `result.output` and `stagingInapplicable` in the snapshot;
  - the workflow's `OUTPUT_COMPARISON` handoff.
- AC impact: AC01 names `change-admission.yml` as an authoritative consumer.
- Treatment: add a real-Git `collect` case with equal and different reports (row 4 website lane with 3 evidence entries; row 2 with 5), plus a stale-head report that rejects.

**W05 — Low: `validate()` does not check side status consistency.**
- Evidence: probe P6b. `status: 'equal'` with `base.status` and `head.status` both `failed` but well-formed equal digests is accepted and waives staging.
- Mechanism: `validate` checks only the top-level status and the digests.
- Impact: AC01 report integrity. The head is untrusted anyway, so this is defence in depth only.
- Treatment: require `side.status === 'built'` unless the status is `failed`, and require a null digest on a failed side.

**W06 — Low: timeouts are not reported as required.**
- Evidence: `change-admission.yml` and `site-staging-merge.yml` print `::warning::selection timed out or failed`. They write no `$GITHUB_STEP_SUMMARY` entry. An inner per-command timeout produces `status: failed` with reason "timed out", which is never surfaced as "selection timed out".
- Mechanism: the per-command budget (6 min per `npm ci` and build, ×2 sides) can exceed the outer `timeout 780`. The route stays correct (row 2).
- AC impact: AC01 D09 wording.
- Treatment: write the summary line and distinguish timed out from failed.

**W07 — Low: weak or missing oracles.**
- Mutants A1 and A2 survive: there is no test of the `latestStage` accept lower and upper bounds. A stacked-PR controller older than the merge-base should be skipped.
- There are no fixtures for a submodule gitlink (row 1), row-1 precedence over rows 2 and 3, deletion and rename on rows 3 and 4, or a non-hosted row promoted to hosted.
- There is no component test of `buildAt`/`compare` failure paths and worktree cleanup.
- Mutant M3 (base-only rights) is equivalent in practice.
- Treatment: add the cases above. They are cheap fixtures inside the existing `delivery-observation`/`delivery-admission` node suites run by `site-checks` → checks.

**W08 — Info: behaviour changes for Requirements to confirm.**
1. A regular D10 path (analysis `conservative`) with equal output now routes to repository (P9). This matches the AC's narrow "unknown" definition but drops the prior fail-closed D10 behaviour.
2. Deleting an unclassified workflow (for example the AC04 probe removals) is row 1, website.
3. An empty diff gives row 5 with `repositoryOnly: true`.
4. A `workflow_dispatch` retry does not restrict the target to owner-authored PRs, so a collaborator same-repo head digest can waive staging. The AC treats the head digest as untrusted, so this is allowed, but it is noted.
5. `issuedCheck` has no merge-base lower bound.

## Suite and workflow mapping

All proposed cases belong in the existing `tests/delivery-observation.test.cjs`, `tests/delivery-admission.test.cjs` and `tests/prototype-admission.test.cjs` (permanent pr profile, `site-checks.yml` checks job), and are referenced by policy checks ROUTE and ADMISSION. W03 also needs a static workflow check in `test_issue221_acceptance.py`.

## Limits

- This was source analysis plus local execution on the pinned candidate only. No GitHub API, Actions run, App or real site build was observed; `buildAt` ran with a fake build tool. No coverage measurement was taken.
- The mutant runs used the extracted copy. In that copy one test ("protected workflow guide admission…") fails at baseline for environmental reasons (no `node_modules`/git in the archive). Survival was judged against that baseline.
- The head-controlled forged-digest residual (R06) and head build tooling behaving differently under the fixed env are accepted by the AC and were not tested.
- AC02, AC05, the rest of AC04 and the guides were not reviewed.
