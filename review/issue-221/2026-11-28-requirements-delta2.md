# Requirements & Acceptance second delta review: issue #221 (revision v3)

## 1. Verdict, identities and limits

**Verdict: CHANGES REQUIRED (narrow).** The v3 text resolves D01 (as an owner choice), D02, D03 (mostly), D04, D06 (pending owner acceptance), D07, D08 and D09. D05 is only partly resolved. The revision introduces no blocking defect. Four new major defects would cause wrong or unsafe implementation if left unchanged:

- **N1 (AC01–AC04):** the existing "branch must be current with main" assertions in the code are not addressed.
- **N2 (AC02):** binding `Staging admission` to the GitHub Actions integration does not authenticate the default-branch run.
- **N3 (AC02):** limiting the `preview` environment to main breaks today's PR preview deploys.
- **N4 (AC01):** the routing outcome for control-classified paths is ambiguous, and the `hosted_profiles` oracle is not in the protected set.

Implementability, assuming the stated treatments are applied:
- **AC01:** implementable after N4 and the N1 base definition.
- **AC02:** implementable after N2 and N3 (N5 minor).
- **AC03:** implementable after the N1 base definition for guide-scope and issuer. The "reviewed tree" wording needs fixing (N6). D06 needs owner acceptance.
- **AC04:** implementable after N1. This is the item most likely to be built wrongly: turning `strict` off has no effect while the code still asserts `behind_by == 0`.
- **AC06:** implementable for SITE-STAGING, SITE-CHECK-PROFILES and REPOSITORY-WORKFLOW. SITE-PRODUCTION and SITE-RELEASE-GATES wait on the AC05 choice. The R19 counting rule is a minor residual.
- **AC05:** pending the owner's choice of (a), (b) or (c), which is well-formed. One constraint applies once a choice is made (N7).

| Item | Identity |
| --- | --- |
| Original issue | `/tmp/issue-221-body.md` sha256 `47764e00…98b0` (verified) |
| Revised issue (v3) | `/tmp/issue-221-v3.md` sha256 `abccb36b…ef99` (verified) |
| Prior reviews (review subjects) | `/tmp/review-out/requirements-preflight.md`, `/tmp/review-out/requirements-delta.md` |
| Base | `/tmp/rev-base` HEAD `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9` (verified) |
| Common contract / role prompt | blobs `68796daa…` / `3e6330fc…` (verified, unchanged) |
| Launch | The caller describes a fresh launch with no inherited conversation. I saw no author history and cannot verify the runner's memory injection. I read only the packet and the repository sources. |

Limits:
- Read-only. I ran no tests or workflows, and did not run the full `selection()`.
- I did not observe the live ruleset, environments, variables, App configuration or GitHub docs.
- The GitHub semantics used below are stated from documented behaviour, not observed: job-level concurrency (one running, one pending, newer pending cancels older), GITHUB_TOKEN being able to fire `workflow_dispatch`, check runs created with GITHUB_TOKEN being attributed to the GitHub Actions app, ruleset `integration_id` binding, ruleset `allowed_merge_methods`, and deployment branch policies evaluating the run's ref.
- I did not verify the REST timeline name `auto_merge_enabled`. GraphQL exposes `AutoMergeEnabledEvent`.

## 2. Status of D01–D09 and residual R items

| ID | Status | Evidence |
| --- | --- | --- |
| D01 | **Resolved as a well-formed owner choice** | AC05 states (a), (b) and (c), the `blocked: rights decision required` stop and "record location and owner provenance are named". This matches `SITE-RIGHTS.md:62-64,91-92`: the digest binds the commit. Constraint once chosen: N7. |
| D02 | **Resolved in substance** | The D10 waiver outside `site/` and the protected set is added. The PR #220 fixture now expects the website route, justified because #220 adds a row with `staging`/`production` profiles. Residuals: "delivery guides" is not enumerated, and the meaning of "unknown path" conflicts (N4). |
| D03 | **Mostly resolved** | Verified existing: `.github/actions/{browser-archive,publication-media}`, `tools/release/*` (11 files), `tools/pages/*`, `tools/staging/*`, `tools/quality/toolchain/{package.json,package-lock.json,requirements.txt}`, `site/{rights.json,retained,publications,publication-evidence,output-lock.json}`, `LICENSE-CODE.md`, `LICENSE-CONTENT.md`, `LICENSING.md`, `NOTICE.md`, `site-pages-migration.yml`, `browser-archives.yml`, `site-staging{,-merge}.yml`, `site-release-{candidate,checks}.yml`, and the six named hosted-gate files. The "e.g." gate list is open-ended, but a registry with a fixture per member and a fail-closed rule for workflows mitigates that. Gap: the `hosted_profiles` / `source_profiles` objects in `test-profiles.json` (N4b). |
| D04a | **Resolved** | All 5 rows exist with keep-dispositions: `tests/ribbons.test.cjs`, `test_issue31_acceptance.py`, `test_issue33_acceptance.py`, `content-migration.test.cjs`, `phase-checkpoint.test.cjs`. The 14 manual-diagnostic rows are confirmed, of 135 rows and 3,130 lines. Minor: `test_issue58_acceptance.py` ("fixed R2 baseline only") has a similar history disposition and is not named, so give it a per-row reason. |
| D04b | **Resolved in design, with a minor loop risk (N5)** | The existing `promote` job already has job-level `concurrency: author-cloudflare-staging-alias` (`site-color-review.yml:765-777`). Tests run on the per-deployment URL before promote, so only promote needs the global group. That is feasible. Re-dispatch through GITHUB_TOKEN `workflow_dispatch` is permitted. |
| D04c | **Resolved for scope; one wording defect (N6)** | `check_ri_ci.py guide-scope` exists (`tools/check_ri_ci.py:515,765,783`). The digest covers the `git diff --raw` headers of changed control paths (blob ids) plus the guide's sha256 (`:617-621`), so a scope change after review changes it. Base dependence: N1. |
| D05 | **Partial** | The Checks API mechanism and the stale-head rule are stated. Binding to the GitHub Actions integration is not an authentication of the default-branch run (N2). |
| D06 | **Resolved in text, pending owner acceptance** | The `merged_by`, `auto_merge_enabled` and AGENTS rules, the violation outcome and the residual-risk statement are all present. Today AGENTS/CONTRIBUTING contain no auto-merge rule (grep empty), so the AC creates it. Minor: name the API that supplies the auto-merge evidence (GraphQL `AutoMergeEnabledEvent`, or REST if verified). |
| D07 | **Resolved** | The restage identity (main SHA, tree, attempt), supersession, and the AC05 trigger on a successful restage whose tree still equals main HEAD. |
| D08 | **Resolved** | Merge commits only; the repository-route postmerge check reruns selection against the first parent. Fixtures are listed. |
| D09 | **Resolved** | Measured bound (three runs, each under 15 min), timeout reporting, the build-twice fixture, and UTC for the tag. Minor: a 15-min selection costs as much as the staging it saves, and it runs in three consumers. Consider computing it once and reusing by digest, or tightening the bound. |
| R19 | Partial (minor) | "Numbered owner steps" still has no counting rule. Example rule: ordered-list items in the named guides that require an owner UI or CLI action. |
| R05/R08/R09/R10 defaults | Still owner-unconfirmed | Announced defaults are not approval under CONTRIBUTING. |

## 3. New findings

| ID | Sev | AC | Evidence | Failure mechanism | Treatment |
| --- | --- | --- | --- | --- | --- |
| N1 | **Major** | AC04, AC01, AC02, AC03 | Staging admission `verifyPR` asserts `pr.base.sha == main` ("current main changed"), `behind_by == 0` ("update the PR from current main") and `proof.run.head_sha == main` ("staging controller moved") (`tools/staging/admission.cjs:291-316`). Change admission asserts `pr.base.sha === main.commit.sha` and uses `context.sha` (current main) as the guide-review and selection base (`tools/quality/delivery-admission.cjs:363,373,421,434,517,613`). | These are code-level equivalents of `strict`. AC04 disables only the ruleset flag, so behind-main PRs still fail both admissions and must be updated and restaged, and the goal is not met. If an implementer drops the assertions silently, nothing defines the replacement. Comparing at current main also mis-scopes a behind-main PR: the two-dot diff includes main's own changes inverted, so the AC01 digest and the AC03 guide-scope both differ spuriously, and the guide record's `base_sha` goes stale whenever main moves. | Add to AC04 (referenced from AC01–AC03) one base-binding rule: the selection, guide-scope and admissions use the PR's merge-base (or the base SHA recorded at staging), not current main. Accepted staging and admission stay valid when main advances. Merge-time drift is handled only by the AC04 postmerge restage. State which existing assertions are removed or replaced. Fixture: a PR that is behind main gets admitted without an update. |
| N2 | **Major (security)** | AC02 | Today `Staging admission` is the name of the `pr-admission` job in a `pull_request` run, whose YAML is head-controlled for same-repo PRs (`site-color-review.yml:33-37`). Any same-repo workflow can request `checks: write`, and its GITHUB_TOKEN check runs are attributed to the GitHub Actions app. | A ruleset bound to the GitHub Actions integration accepts a `Staging admission` check posted by any candidate-defined workflow on any head, including the existing `pull_request` job of the same name. The binding therefore does not show that the protected default-branch run staged the head. | Keep the App-issued `Change admission` (App 5453173) as the trust anchor: on the website and content routes, its issuer independently verifies the default-branch staging run (workflow path, event `workflow_run`/`workflow_dispatch`, `head_sha` at main, and the PR head/base/attempt). This is the D05 alternative and matches today's `latestStage`/`stageReceipt` (`delivery-admission.cjs:489-491`). Rename or remove the `pull_request` job named `Staging admission`. Test: a forged `Staging admission` check from a branch workflow does not lead to Change admission. |
| N3 | **Major** | AC02 gate | PR previews deploy from `pull_request` events into the `preview` environment with `CLOUDFLARE_API_TOKEN`, checking out `github.sha` (`site-color-review.yml:2,558-612`). | The AC02 owner gate limits the `preview` and `staging` environment branch policies to main. `pull_request` runs execute on `refs/pull/N/merge`, so either previews break or the gate cannot pass. This also exposes an existing condition: candidate-defined YAML can reach the preview secret. | Choose and state one: (i) previews move to the same default-branch `workflow_run` path, with bytes built in a secretless job, and then `preview` is limited to main; or (ii) only `staging` is limited to main, and the preview exposure is recorded as an existing, owner-accepted residual. Add a static check for whichever applies. |
| N4 | **Major** | AC01 | (a) Paragraph 1 waives obligations for any non-protected change when the digests are equal. Paragraph 2 gives the repository route only to "D10 (unknown) today" paths. Paragraph 3 keeps the route for "an unknown mode or path". Today `control()` classifies `tests/**`, `tools/**` and `.devcontainer/**` as control, and the existing selector routes those to website. (b) `test-profiles.json` has top-level `hosted_profiles` (preview and staging engines, routes, failure modes, budgets) and `source_profiles`. The protected set names only rows whose `profiles` include preview, staging or production (90 of 135 rows). | (a) For an equal-digest PR that changes only `tests/x.test.cjs` (a pr-only row), `tools/dev/**` or `.devcontainer/**`, the text supports two readings: "website route with inapplicable obligations" or "repository route". The two meanings of "unknown" also conflict, and implementers may fail closed always or waive too much. (b) A change to `hosted_profiles.staging` weakens the staging oracle, yet staging is skipped. That contradicts "site tests unchanged". | (a) Replace the prose with a decision table: (digest equal?, protected path changed?, path class: control, D10, site, workflow not classified) → route plus the status of each required check (`Staging admission` and `Change admission` resolve with `inapplicable`). Define "unknown path" for the fail-closed rule: new or unclassified workflow, symlink, submodule, non-regular file. Enumerate the "delivery guides" (e.g. `GUIDE_OWNERS` in `check_ri_ci.py:487-497`). (b) Add `hosted_profiles` and the hosted entries of `source_profiles` to the protected set. Say that a member means both the registry row and the test file it names. |
| N5 | Minor | AC02 | The re-dispatch targets "Ready PRs whose current head has no accepted staging". `promote` can fail after deploy (rollback path `site-color-review.yml:874-892`). | A head whose promote fails deterministically is re-dispatched after every deploy, including its own, which loops. Waiting PRs are also all rebuilt each cycle, which is O(N²) builds. | Exclude heads that have a failed or in-progress attempt, or cap attempts per head. Re-dispatch only PRs whose run was cancelled while pending. Fixture: a failing promote is not re-dispatched. |
| N6 | Minor | AC03 | AC03 says the record carries "the guide-scope digest … and the reviewed tree, as in `review/issue-219/workflow-guide-evidence.json`". That record and the checker schema allow only `{base_sha, scope_sha256, paths, disposition, sections, rationale, reviewer_execution}` (`check_ri_ci.py:675-680`), and there is no tree field. | A committed record cannot contain the tree of the commit that contains it (the hash cycle of D04c again). The text is also inconsistent with the cited example. | Drop "reviewed tree". The scope digest already binds the changed control blobs and the guide (N1 sets the base). Alternatively, define the tree as one excluding the receipt path. |
| N7 | Minor (AC05, once chosen) | AC05 (a)/(b) | Rights acceptance is a dispatch input today (`site-production.yml:22-24`). | If the record under (a) or (b) is committed to main, the commit changes main's tree, and possibly a protected rights path. Main then no longer equals the accepted candidate, a restage follows, then a new `inventoryDigest`, then a new acceptance, and the cycle repeats. Under (a), the trigger "once recorded" also has no event named. | Require the record to live outside the candidate tree (an owner issue/PR comment or an environment approval carrying the digest), or exempt its path from the tree and digest comparisons. Name the triggering event and its owner-actor check. |

Minor notes, no ID:
- AC03 does not name the trigger set for "when the required workflows complete" (`workflow_run` on which workflows, and an "all complete" predicate).
- The re-dispatch for a cancelled pending `promote` reruns the whole pipeline (about 15 min). That is acceptable, but record it as expected.

Risks examined with no defect found:
- Feasibility of a global group around deploy only, given the existing promote job. Tests run on per-deployment URLs.
- `workflow_dispatch` re-dispatch through GITHUB_TOKEN.
- `allowed_merge_methods` merge-only.
- UTC tag, never reused.
- `SITE_PRODUCTION_AUTO_ENABLED` separate from `SITE_PRODUCTION_ENABLED`.
- Migration capsule excluded.
- Head digest that can only waive staging (residual: a candidate builder that games the digest is caught at the next staging of main).
- R21 bootstrap statement.
- Four roles per AC.

## 4. AC → check / gate matrix

| Intent / AC | Planned check or owner gate | Observed now | Implementable now? | Open |
| --- | --- | --- | --- | --- |
| Staging only when output and tests change: AC01 | routing fixtures (equal, byte, rights, staging test, build fail, unknown, PR #220); build-twice; 3 timed runs | not implemented | After N4 and N1 | N4, N1 |
| No manual staging: AC02 | admission tests (auto, stale head ×3, two PRs, re-dispatch, non-owner, fork); static secret check; real run; environment review | not implemented | After N2, N3 | N2, N3, N5 |
| No manual change admission: AC03 | issuer, guide-scope, `merged_by`/auto-merge tests; observed admission | not implemented | After N1, N6; D06 owner acceptance | N1, N6, D06 |
| Ruleset and cleanup: AC04 | mismatch/restage fixtures; registry tests; RI/CI; owner ruleset edit | not implemented | After N1 | N1, D04a/issue58 minor |
| Automatic production: AC05 | planner tests; owner choice (a)/(b)/(c); first-run approval; `production` protection | owner decision pending | No (pending, not a defect) | N7 once chosen |
| Guides fewer steps: AC06 | guide-review; RI; format; before/after counts | not implemented | Partly; SITE-PRODUCTION and RELEASE-GATES wait on AC05 | R19 counting rule |

## 5. Unresolved decisions, blockers and next gate

- Owner: AC05 option (a)/(b)/(c) plus the record location and provenance (N7). Explicit acceptance of the D06 residual risk. N3 choice (i) or (ii). The announced R05/R08/R09/R10 defaults are still unconfirmed.
- No blocking findings. Fix N1–N4 in the AC text before implementing AC01–AC04. N5–N7 can be fixed alongside.
- Next gate: revise AC01–AC04 for N1–N4, then run a fresh, narrow Requirements delta on those changes. AC05 needs its own delta after the owner's choice.

## 6. Correction scope

I rechecked every v3 AC against base `2fee1a33` sources. I reused no prior evidence. Prior D/R items were treated as subjects and re-verified against: the 5 and 14 rows, the 135 rows and 3,130 lines, the `guide-scope` command, the issue-219 record schema, the existing paths and globs, the promote concurrency, the preview environment, and the admission assertions.
