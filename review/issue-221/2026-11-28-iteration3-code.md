# Code review: issue 221, iteration 3 (PR #222), correction pass

- Role: Code / changed-artifact reviewer. This is a fresh, read-only, nonauthor pass. I modified nothing in the checkout and made no commit, push, comment or merge.
- Candidate: `e7c0b243c06c028f78a9dfaa707559a3f1605933` (branch `work/issue-221-simplify-delivery`, clean tree, up to date with origin).
- Correction delta reviewed: `ea724283..e7c0b243`, 18 files. I read it in the context of the full PR diff from base `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9`.
- Prompts: `agents/reviewers/code-review.md`, `agents/reviewers/README.md`, `AGENTS.md`.
- Inputs:
  - Iteration-2 reports in `/tmp/review-out/iter2/*.md`. These are prior findings with stable IDs.
  - The author's claims in `/tmp/review-out/iter3/dispositions.md`. Each claim was verified against the code.
- Checks run:
  - `node --test tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs tests/prototype-admission.test.cjs`: 102/102 pass.
  - `python3 -m unittest tests.test_issue221_acceptance`: 3/3 pass.
  - `check_ri_ci.py guide-scope` and `guide-review` (results below).
  - Read-only `gh api` calls: `actions/runs?event=pull_request`, `actions/runs?event=issue_comment`, `rules/branches/main` and `branches/main`.
  - A scratch-clone probe: `selection()` with a forged `equal` comparison for single-file edits of `tools/site/analytics.cjs`, `tools/site/social-image.cjs` and `tools/site/edition.cjs`. It ran in /tmp and was deleted.
  - A static require-closure probe of `tools/quality/artifact.cjs` and of the two edition entry points.

## Verdict

**Changes required. There are no blockers.** The iteration-2 blockers and majors are fixed and verified:

- W2-01: real payload shape.
- C2-01: the full route no longer needs a PR-body edit.
- C2-02: auto-squash and auto-rebase are now refused.
- W2-02: the technical route is cancelled on different or failed output.

The secret boundary is unchanged.

One **Major** remains. It is the rest of W2-03: two edition-only functions still sit in unprotected files, so a change to them waives staging. The new per-PR concurrency group adds two Minor liveness issues. The guides are now mostly accurate, and a few stale or imprecise sentences remain.

## New findings

| ID | Severity | File:line | Problem | Fix |
| --- | --- | --- | --- | --- |
| C3-01 | **Major** | `tools/quality/delivery-routing.cjs:888-905` (controller group); `tools/staging/edition.cjs:7,10,32-37`; `tools/release/edition-archive.cjs:147` | W2-03 is only partly fixed. The staging edition also calls `analytics.stripForPreview` (`tools/site/analytics.cjs:91`) and `social-image.metadata` (`tools/site/social-image.cjs:16`). The production archive check calls `social-image.metadata` too. Both functions run only after the compared `artifact.cjs build`, and the compared build passes `SITE_PR_SOCIAL_ORIGIN=''`. The two files are in the build's require closure, but the build never runs these functions, so the digest stays equal when they change. Neither file is protected, and `tools/site/` does not match row 4's `site/` prefix. Probe (forged `equal` report): `tools/site/analytics.cjs` and `tools/site/social-image.cjs` give **row 5, route `repository`, `stagingInapplicable: true`**. `tools/site/edition.cjs` gives row 3. So a change that stops staging from stripping analytics, or that breaks share metadata, skips staging. That violates AC01 ("stage when published bytes change"). The disposition "edition inputs protected" overclaims. | Protect every module that `tools/staging/edition.cjs` and `tools/release/edition.cjs` (including `edition-archive.cjs`) require, not "closure minus build closure". At minimum add `tools/site/analytics.cjs` and `tools/site/social-image.cjs`. Add one fixture per member, plus a test that this require closure is a subset of the protected set. |
| C3-02 | Minor | `.github/workflows/change-admission.yml:26-28` | The new group key falls back to `display_title` for **any** `workflow_run` without `pull_requests[0]`. A fork PR has an empty `pull_requests`, and its `display_title` is the PR title. A fork PR titled `Site staging PR #222` therefore lands in `change-admission-Site staging PR #222`, and `cancel-in-progress: true` cancels the owner's in-progress admission. The replacement run then skips `configuration` because the head repository is foreign, so nothing is admitted. The cancelled issuer's `if: always()` "Complete only this request's required aggregate" step still runs and posts a **failed** `Staging admission` on the owner's head. A foreign-repo `pull_requests[0]` entry with the same number collides the same way. Before this delta, PR-triggered groups were keyed by number, so the collision reached only staging-run groups. Whether workflow_run fires for approval-pending fork runs was not verified. | Use `display_title` only when `workflow_run.path == '.github/workflows/site-color-review.yml' && head_branch == 'main' && event != 'pull_request'`. Otherwise use `pull_requests[0].number` when `base.repo.id == github.repository_id`, and `github.run_id` as the final fallback. |
| C3-03 | Minor | `.github/workflows/change-admission.yml:5-12,31-41`; `tools/quality/delivery-admission.cjs:633-643` | Every `issue_comment` on the PR creates a `Site staging PR #N` run. This includes comments by bots: real runs show `linear-code[bot]` with conclusion `skipped`. Each of these runs completes and triggers Change admission. Neither `configuration`'s `if` nor `targets()` checks the actor, the conclusion or whether `target` ran, so a **full admission is started** for each comment: two site builds plus the App issuer. It also cancels any admission that is in progress for that PR. A steady comment stream (CI bots, reviewers) can keep admission from ever finishing, and each cancelled issuer posts a red `Staging admission`. | Ignore staging-workflow sources unless `workflow_run.triggering_actor.login == owner` and `conclusion != 'skipped'`, both in the `configuration` `if` and in `targets()`. Add a test that a skipped bot-comment staging run returns no target. |
| C3-04 | Minor | `tests/delivery-admission.test.cjs:1039-1070` | The C2-01 fix (remove `routes[3]`, verify staging directly) is tested only by evidence counts (4 or 3). No test runs the sequence that failed in iteration 2: open, admission blocked for missing staging, `/stage` with a failed PR-event `Staging admission` job, then automatic admission eligible. Nothing asserts that a failed PR-event `Staging admission` job no longer blocks `collect`. | Add that fixture. The PR-event `site-color-review` run should have a failed `Staging admission` job, and `collect` should still return `eligible-snapshot`. |
| C3-05 | Nit | `tools/quality/output-digest.cjs:148-176`; `.github/workflows/site-staging-merge.yml:51` | (a) The summary verdicts say "site staging is required" for any different or failed result. That ignores the content route, and in the postmerge workflow no staging decision is made at all. The equal verdict also omits the unknown-path rule (row 1). (b) `reason` comes from candidate stderr and is written into Markdown unescaped, with no marker that it is untrusted. (c) The `summary REPORT` CLI branch of `main()` is not tested; only `summary()` is. | Word the verdicts as "output equal / differs / could not be built (untrusted digest evidence)", and leave the route to the issuer summary. Put each reason in a code span. Add one `main(['summary', file])` test. |
| C3-06 | Nit | `tools/quality/delivery-admission.cjs:15-20,484` | `routes[3]` (`site-color-review.yml` / `Staging admission`) is now dead in `collect`, but it is still declared and exported. A reader can take it for live evidence. | Drop the entry, or mark it as not evidence. |
| C3-07 | Evidence | (`/tmp/review-out/iter2/exploratory.md` E2-08) | The rationale "web-media.py feeds the compared build, so the digest observes it" is not demonstrated. `web-media.py` is reached through `tools/site/article-media.cjs` from `tools/build_site_previews.cjs`. The compared build's environment strips the venv, so `article-media` falls back to the system `python3`, not `tools/quality/toolchain/venv`. I could not confirm that `artifact.cjs build` runs `encode()`. | Show a fixture or run in which a `web-media.py` change alters the digest, or protect `tools/publishing/web-media.py` and `tools/publishing/toolchain/**`. |

## Focus checks on the delta

- **`targets()` repository matching.** Checked against real runs for PR 222 (`Site basic checks` and two others at `e7c0b243`):
  - Each entry has `pull_requests[0].base.repo = {id: 1400059184, name: "oborskyivitalii", url: "https://api.github.com/repos/oborskyivitalii/oborskyivitalii"}`, and `repository.id` is 1400059184. The id and the URL branch both match, and `head.sha` equals `workflow_run.head_sha`.
  - In a `workflow_run` event, `context.payload.repository` is the repository that runs the workflow, so `id` is present.
  - A foreign repository is rejected on both branches: its id differs and its URL differs.
  - The URL comparison is exact and case-sensitive. That is fine because the API returns the canonical slug.
  - **Correct.** The fixture now uses the minimal shape, with a foreign case and a URL-only case.
- **Dropping the PR-event `Staging admission` job from `collect`.** When staging applies, the staging evidence is still genuine and bound to the head through `latestStage` plus `completeJobs` plus `stageReceipt` (`delivery-admission.cjs:255-353,153-187,495-520`). The run must meet all of these conditions:
  - It is a `site-color-review.yml` run on `main` of the same repository, with `actor` and `triggering_actor` equal to the owner.
  - Its title is `Site staging PR #N`.
  - Its controller lies in the merge-base..current-main range, and a newer controller blocks.
  - Its `target` job log is unique and binds `source == pr.head.sha`, `pr`, `run` and `attempt`.
  - All 12 `stageJobs` succeeded, including `promote` and `merge-admission`.
  - Its receipt artifact name is bound to `pr.head.sha` and the controller.
  - Its receipt job and upload step succeeded.

  Postmerge, `stagingEvidence` takes only `Staging admission` checks whose `external_id` has the form `run/attempt`. The issuer's own checks (`change-admission/...`) are therefore excluded and cannot stand in for staging. `finishChangeAdmission` re-binds the head and readiness before turning green. **No hole found.** The gap is the missing sequence test (C3-04).
- **Concurrency expression.** In GitHub expressions, `a && b` returns `a` if `a` is falsy and `b` otherwise, and `||` returns the first truthy operand. An object is truthy, and `pull_requests[0]` on an empty array is `null`.
  - PR workflow run: `format(...)` gives `Site staging PR #222`.
  - Staging run (`pull_requests: []`): `display_title`, which is `Site staging PR #222`.
  - Dispatch (`workflow_run` is null): `format(..., inputs.pr_number)`.

  All three give one key, so the semantics are **correct**. The risks are the collisions and churn in C3-02 and C3-03. The issuer is skipped on cancel (`!cancelled()`), but its `always()` aggregate step still finalizes failure. That is a transient red, and a later run's newer check supersedes it.
- **Output-digest summary CLI.** It writes Markdown to stdout and returns the text. The workflows call it only after exit 0 with a report, so inner per-build timeouts and failures are now summarised (C2-06 fixed). The outer `timeout 780` path still writes only the fixed line, which is correct because no report exists. See C3-05 for wording, escaping and the CLI test.
- **Route change** (`delivery-observation.cjs:203-210`): `repositoryOnly = output ? outputRepository || (routedRepository && row === 4) : routedRepository`. With a present comparison, rows 1-3 cancel any repository route, not only the technical one. A pure docs change with a failed build therefore now stages. This fails closed and matches the guide's stated intent.

## Verification of the claimed dispositions

| Prior ID | Claim | Verified status | Evidence |
| --- | --- | --- | --- |
| W2-01 | `targets()` matches `base.repo.id` or `url` | **Fixed** | `delivery-admission.cjs:622-631`. Real payload checked (see above). Tests at `delivery-admission.test.cjs:582-630`. |
| C2-01 | `collect` no longer requires the PR-event `Staging admission`; staging verified directly; the issuer posts the check | **Fixed** (test gap C3-04) | `delivery-admission.cjs:481-521`; `staging/admission.cjs:400-445`. The ruleset requires `Staging admission` from integration 15368, which matches the issuer's `beginChangeAdmission` app id. |
| C2-02 / F2-05 | Any `auto_*_enabled` event is refused | **Fixed** | `staging/admission.cjs:207-212`. Tests for merge, squash and rebase, plus the negative case `auto_merge_disabled` (`prototype-admission.test.cjs:331-338`). |
| W2-02 / E2-01 / F2-10 | A comparison cancels the technical route on rows 1-3 | **Fixed** | `delivery-observation.cjs:203-210`. Test at `delivery-observation.test.cjs:982-995`; the no-report case keeps the existing route, and this is documented. |
| W2-03 | Edition inputs protected | **Partly fixed** | `edition*.cjs` and `production-social.json` are protected and tested. The edition-only functions in `analytics.cjs` and `social-image.cjs` are not protected (C3-01). |
| C2-06 / E2-02 / W2-10 | Summary written on every report | **Fixed** | `output-digest.cjs:147-176`. Both workflows call it after exit 0. Static assertions in `test_issue221_acceptance.py:88-90`. Nits in C3-05. |
| E2-03 | Owner visibility | **Partly fixed, accepted** | Job summary only. The issuer App summary is unchanged, as the author states. |
| C2-04 / E2-07 / W2-11 | One concurrency group per PR | **Fixed**, new risks | Expression semantics are correct (see above). New exposure: C3-02 and C3-03. |
| W2-05 / W2-12 | Tests for `validate`, summary and failure; static workflow assertions | **Fixed** | `delivery-observation.test.cjs:1116-1170`; `test_issue221_acceptance.py:68-90`. |
| F2-02 | AC01 open obligations; CI-RUN asks for three runs and same-tree stability | **Fixed** | `issue-221.json` AC01 `automated_scope`; CI-RUN gate text. |
| F2-03 | Residual-risk statement and TRUST gate | **Fixed** | `CONTRIBUTING.md:98-101`; `issue-221.json` TRUST gate on AC03. |
| F2-04 / C2-03 / W2-09 | Violation status declared as not implemented | **Fixed (as a declared deferral)** | `issue-221.json` AC03 `automated_scope`. |
| E2-04 | Behind-main wording | **Fixed** | `REPOSITORY-WORKFLOW.md:240-244` matches the ruleset (`strict_required_status_checks_policy: true`) and the `verifyMerge` tree equality. |
| F2-09 | Guide corrections | **Mostly fixed** | See the guide verdict; a few inaccuracies remain. |
| C2-05 (not changed) | "The staging receipt binds the source; dispatch is a retry" | **Rationale partly off target, outcome acceptable** | The finding concerned the configuration→issuer race: the head moves after the `output` job built the old head. The receipt binds staging evidence, not this race. What actually mitigates it is the new per-PR group: a new head's workflows start a run that cancels the stale one. The remaining effect is a transient red `Staging admission` ("output digest head differs"). Accept it as a Minor residual. |
| C2-07 (not changed) | Row-4 record allocates `R-PYTHON` to `site-color-review#build`; record only | **Acceptable deferral** | Execution happens in `site-checks` (`site-checks.yml:126-140`). The record stays wrong. Track it in the issue and do not claim AC01 record accuracy. |
| C2-08 (not changed) | Candidate `delivery-*.cjs` never runs in staging | **Accepted** | The staging and admission jobs run main's controller (`ref: github.sha`). The remaining exposure is postmerge `site-staging-merge` using merge-commit tools in a secretless job. That job decides nothing beyond identity. |
| C2-09 (not changed) | No lower bound on the issuer controller; "pre-existing" | **Acceptable deferral; rationale partly inaccurate** | The missing lower bound is pre-existing. This PR widened the exposure by removing the current-main check. Record it as an open item. |
| F2-06 (not changed) | Navigation `base.sha` vs merge-base; latent while strict is on | **Accepted** | Strict is on (ruleset 24568553). This is a prerequisite of AC04. |
| E2-08 (not changed) | Toolchain lock and `web-media.py` feed the compared build | **Lock: accepted** (`buildAt` runs `npm ci` from the worktree's lock). **`web-media.py`: not demonstrated** | See C3-07. |
| W2-06 (not changed) | Real `buildAt`/`compare` tests gated by CI-RUN | **Accepted only while AC01 stays open** | The CI-RUN text now names the build-twice check. |
| F2-01 (not changed) | Guide record is written after this review | **Pending** | `guide-review` still exits 1 (no record), so Navigation and admission block until it lands. It must use the scope below. |

## Workflow-guide review (whole PR)

`python3 tools/check_ri_ci.py guide-scope --base-sha 2fee1a33… --head-sha e7c0b243…` returns:

- `decision: review-required`
- `parser_required: true`
- `scope_sha256: 9cc8c60a391aaacd8ea336a841615c3c3063d3c849669a1620f3a2def0a98645`
- 20 paths: `.github/repository-paths.json`, `.github/ri-ci-map.json`, the workflows `change-admission`, `issue-acceptance`, `site-checks`, `site-color-review` and `site-staging-merge`, `AGENTS.md`, `CONTRIBUTING.md`, `guides/SITE-CHECK-PROFILES.md`, `guides/SITE-STAGING.md`, three tests, five delivery and output tools, `test-profiles.json` and `tools/staging/admission.cjs`.

`guide-review` fails because there is no record yet.

**Disposition: `updated`.**

Affected `REPOSITORY-WORKFLOW.md` sections: **"Keeping this guide current"** (lines 114-157) and **"Delivery routes and controls"** (lines 197-270: prose, mermaid diagram, examples table and stage table).

**Accurate: yes for the main behaviour, with the remaining inaccuracies listed below.** All are Minor or Nit wording issues. None describes a control that does not exist. Fix them, or record them as known in the guide record.

| Guide:line | Section | Inaccuracy | Correction |
| --- | --- | --- | --- |
| REPOSITORY-WORKFLOW.md:234-237 | Delivery routes and controls | "different, failed or timed-out output … keeps the full staging route". When the outer timeout fires or no report arrives, the existing route is kept, which can be repository or technical. Different output on a compatible content PR keeps the content route, not the full route. Row 1 (unknown path, unclassified workflow, mode) is not mentioned. | Say "keeps the selected staging route (content or full); with no report at all (outer timeout or failed job) the existing route is kept; an unknown path always keeps the website route". |
| REPOSITORY-WORKFLOW.md:219 | Delivery routes and controls (examples table) | "requires review of the exact PR head" is left over from `reviewed_sha` and is now ambiguous. | "requires independent review; the owner's manual merge of the admitted head is the control decision". |
| SITE-STAGING.md:164-165 | Trusted change admission → R1 | "whose head equals the completed run's head" holds only for `pull_request` sources. Staging-run and dispatch sources use the current head. Every PR comment creates a `Site staging PR #N` run that also starts admission (C3-03). | Name the head binding per source, and say that comment-created staging runs also trigger it (or filter them, per C3-03). |
| SITE-STAGING.md:187 | Trusted change admission → R2 (new row) | "… keep the full route": row 3 keeps the selector route, so a content PR can stay on the content route. | "keep staging on the selected route". |
| SITE-STAGING.md:281-293 | Ordered protection activation and recovery (not updated) | "Each manual evaluation …" and "the issuer checks current head/base before and after collection and again before success. A moved head/base requires fresh checks and dispatch." Since issue 221, evaluation is automatic, `finishChangeAdmission` binds only head and readiness (main may advance), and a new head re-triggers admission automatically. | Update to "head and readiness; a moved head re-runs admission automatically; dispatch is an owner retry". |
| SITE-STAGING.md:365 | Ordered protection activation and recovery | "then the owner dispatch described above". Dispatch is now only a retry. | "then the automatic admission (owner dispatch only as a retry)". |
| SITE-STAGING.md:652 | One pre-upload preflight and Cloudflare admission | "The `pull_request: edited` job still exists as a fallback". The job runs on opened, synchronize, reopened, ready_for_review and edited (`site-color-review.yml:3-4,33-35`), not only on edit. | "The PR-event `Staging admission` job (including on `edited`) remains a fallback". |
| SITE-CHECK-PROFILES.md:791-792 | R2 execution selection | "a present comparison cancels the technical route". It cancels any repository route on rows 1-3, technical or proposed-lane repository (`delivery-observation.cjs:208-210`). | "cancels any repository route". |
| SITE-CHECK-PROFILES.md:792-793 | R2 execution selection | The text says edition inputs are protected. That matches the listed paths, but the edition-only functions in `tools/site/analytics.cjs` and `tools/site/social-image.cjs` are not protected (C3-01). | Fix C3-01. The wording can then stay. |

These sections were checked and are accurate:

- REPOSITORY-WORKFLOW.md:117-146 (merge-base binding, in-tree record, no dispatch input).
- REPOSITORY-WORKFLOW.md:198-214 (diagram).
- REPOSITORY-WORKFLOW.md:229-246 (automatic triggers, secretless comparison, controller range, strict, owner merge).
- SITE-STAGING.md:181-186 (R2 rows 1-4).
- SITE-STAGING.md:646-656 (the issuer posts `Staging admission`, so no PR-body edit is needed; the fallback job no longer checks current main or the merge tree).
- SITE-CHECK-PROFILES.md:745-749 and 770-772 (owner-merge wording).
- SITE-CHECK-PROFILES.md:787-799 rows (4) and (5), and the statement that Basic runs the Python suite and the scanners on every PR (`site-checks.yml:126-140`).

**Guide verdict:** disposition `updated`; sections "Keeping this guide current" and "Delivery routes and controls" in REPOSITORY-WORKFLOW.md, plus SITE-STAGING R1, R2, "Ordered protection activation and recovery" and "One pre-upload preflight and Cloudflare admission", and SITE-CHECK-PROFILES "R2 execution selection". **Accurate for the main behaviour: yes. Not yet fully accurate:** the nine items above remain, and the two in SITE-STAGING.md:281-293 and REPOSITORY-WORKFLOW.md:234-237 are the substantive ones.

## Limits

- No live `workflow_run` delivery under the new trigger was observed; main does not have it yet. I did not verify whether approval-pending fork runs emit `workflow_run` (relevant to C3-02). I could not read the fork-approval setting through the proxy.
- I did not build the site digest. C3-01 was established with a forged `equal` report, together with a source reading showing that the build never calls those functions.
- AC02, AC04 and AC05 internals and the `review/` records were not re-reviewed. I did not read any iteration-3 peer output.
- This review gives no owner or release approval.
