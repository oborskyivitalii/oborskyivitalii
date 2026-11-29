# Issue 221 / PR 222: round 8 Code review (delta + merge + workflow guide verdict)

- Role: Code / changed-artifact Reviewer, a separate reviewer that did not write this code. This is my first result, written before any reconciliation.
- Candidate head: `a1c8442534fdcefadcf7b8d7c0f84aa6e8aebf2e` (parents `285bd1af` and `61dcabdc`). The repository checkout was clean before and after.
- Merge-base with main: `61dcabdc29a1c1c39d7ff7a9f327ec36a4f72dba`. The three-way base of the merge was `14b73ac0`.
- Delta reviewed:
  - 285bd1af (the C7-01 fix).
  - a1c84425 (the merge of main / PR 225). Checked against both parents.
  - The prior Code verdict was round 7 at 6fdd6cef (`/tmp/review-out/iter7/code.md`).
- Prompts read at head: agents/reviewers/README.md, agents/reviewers/code-review.md, AGENTS.md.
- Limits:
  - GitHub was not written to, and no hosted runs were observed.
  - Experiments ran in `/tmp/r8clone`, with `origin/main` set to 61dcabdc and toolchain node_modules symlinked and git-excluded.
  - Two checks ran read-only in the real checkout because the clone's symlinks are refused by them: the repository security scan, with reports written to `/tmp/r8report2`, and `test_repository_intelligence.py`. Both ran with `PYTHONDONTWRITEBYTECODE=1`, and `git status` stayed empty.
  - The git env vars were unset for all runs.

## Checks run (at a1c84425)

| Check | Result |
| --- | --- |
| `node --test` content-baseline, release-controller, delivery-observation, prototype-admission, delivery-admission, quality-sources | 196/196 pass |
| `python3 -m unittest tests/test_issue221_acceptance.py` | OK |
| `python3 -m unittest tests/test_repository_intelligence.py` (real checkout) | 42/42 OK, including `test_real_repository_hash_budget_keeps_headroom` |
| `python3 tools/check_ri_ci.py verify` | pass, 17 checks, source_digest `c4e96667…5f60` (matches the map) |
| RI `--config .github/repository-intelligence-config.json verify` | fresh |
| `guide-scope --base-sha 61dcabdc… --head-sha a1c84425…` | `review-required`, `scope_sha256 31987fdac8434782e11bea8197589e41c1b447c77268e5acc0cc0402726b4b3e`, 26 paths. This matches the author's value. |
| Mutation: remove `tools/compact_site_recordings.cjs` from the oracle group (and from the route-table expectation) | the closure test fails: "tools/capture_site_review.cjs loads unprotected tools/compact_site_recordings.cjs" |
| `collectGuideChecksumFields` at head, origin/main=61dcabdc | merged records 183, 187, 199, 211, 213, 219 and **224** are all proved. The issue-221 record is not proved yet, because its stale base is 14b73ac0. |
| `SITE_REPOSITORY_ONLY=true scanners.cjs security` (real checkout) | semgrep and bandit pass. secrets fails with exactly 2 untriaged candidates: `review/issue-221/workflow-guide-evidence.json` lines 2 and 3 (the stale record's base_sha and scope_sha256). The issue-224 record's lines 2 and 3 are admitted through the merged-record proof. |
| Simulated record commit in the clone (record rewritten with base 61dcabdc and the guide-scope output, then committed) | `guide-review` → `reviewed-updated`, same `scope_sha256 31987fda…`. `collectGuideChecksumFields` then also proves the issue-221 record, so the 2 secret candidates clear. |

## 285bd1af (C7-01 fix)

- `tools/quality/delivery-routing.cjs`: `tools/compact_site_recordings.cjs` was added to the `oracle` group. The route-table test pins it as `oracle`.
- The closure test (`tests/delivery-observation.test.cjs`) now walks the literal `require('./…')` and `require('../…')` targets of `capture_site_review.cjs` and `check_site_contrast.cjs`. It skips `site/` targets, because site content is covered by the output digest, and asserts that every other target is protected.
  - Current targets: `./quality/artifact.cjs`, `./quality/validate.cjs` and `./quality/hosted-origin.cjs` (in the oracle group as `tools/quality/**`), `./compact_site_recordings.cjs` (now oracle), and `../site/content/catalog.json` (skipped, compared output).
  - The mutation test shows that the walk catches the C7-01 class.
- Scope limits, all nonblocking and consistent with the C7-02 observation:
  - The walk is one level deep. `compact_site_recordings.cjs` has no local requires today.
  - It covers only those two scripts. `build_site_contact_sheets.py` imports only the stdlib and PIL.
  - It sees only single-quoted literal requires.
  - It does not cover executables chosen by env: `SITE_REVIEW_FFMPEG`, `SITE_REVIEW_PYTHON`, `SITE_REVIEW_PLAYWRIGHT`. These are workflow-supplied, so they are inputs of the protected controller workflow, not of the PR.
- The SITE-CHECK-PROFILES sentence now lists the four oracle scripts accurately.
- The commit carries `Refs #221`. ri-ci-map and agent-context were refreshed (RI is fresh).
- **C7-01 is resolved.**

## a1c84425 (merge of main / PR 225)

Merge resolution, checked three-way against base 14b73ac0, parent 285bd1af and parent 61dcabdc:
- Only three paths were changed on both sides: `.github/repository-paths.json`, `.github/ri-ci-map.json` and the generated `agent-context.json`.
  - Every main-only path equals 61dcabdc at head.
  - Every branch-only path equals 285bd1af at head.
- `.github/repository-paths.json`: a programmatic three-way merge of `entries` equals the head exactly (3599 entries, sorted). Both sides' additions are present:
  - from main: issue-224 acceptance and the review/issue-224 directory and files;
  - from the branch: issue-221 acceptance, the review/issue-221 entries, `tests/test_issue221_acceptance.py` and `tools/quality/output-digest.cjs`.
- `.github/ri-ci-map.json`:
  - `review` is main's issue-224 header. The branch had never changed `review` (it was still issue 219 from the base), so taking main's header loses nothing. `checks` are unchanged on the branch.
  - Every layer matches the side that changed it. The only layer both sides changed, `intent-acceptance`, holds the union: issue-221 json and test, plus issue-224 json.
  - The branch's `delivery-admission-preparation` layer edits (purpose and `output-digest.cjs`) are kept. Layer order is unchanged.
  - The `reviewed_source_identity.inputs` path set equals the union of both parents' sets exactly. The digests are fresh, because `check_ri_ci.py verify` passes.
- Nothing was lost from either side.

Interaction of PR 225 with this PR's code:
- PR 225 did not change `tools/check_ri_ci.py`, the guide checker, any workflow, or any delivery or staging tool. It changed `tools/repository_intelligence.py`, its test, `.github/REPOSITORY-INTELLIGENCE.md`, the bandit policy and the secrets ledger. This PR's guide-scope rules and delivery routing therefore apply to PR 225's merged state unchanged.
- **Generated-checksums merged-record proof**:
  - PR 225 merged `review/issue-224/workflow-guide-evidence.json` with no ledger rows for it.
  - Under this PR's merged-record proof, the record is proved: 61dcabdc is the first-parent merge that last changed it, its bytes equal the tested head 9d87d889, its base 14b73ac0 is an ancestor of the first parent, and `guide-review` at 9d87d889 reproduces its scope. The scanner admits its two hex fields.
  - The ledger rows that PR 225 added for the rebound issue-219 record are now redundant with the proof. The scan does not reject them (only the issue-221 candidates are untriaged), so this is harmless.
  - The proof is protected (`tools/quality/**`), so this stays under staging control.
- **RI byte/hash accounting**:
  - The hash budget test passes at head.
  - This PR adds no tracked binary review evidence. Its review/issue-221 files are text JSON and Markdown, so PR 225's Git-blob identity path does not interact with it.
  - RI verify is fresh, and the RI/CI digest matches.
- **Guide checker**: unchanged by main. The guide-scope at the new merge-base yields the 26 paths listed under the guide verdict. They are the same 26 that round 7 reported against 14b73ac0, because none of PR 225's paths are covered guide paths except `.github/ri-ci-map.json` and `.github/repository-paths.json`, which were already in scope.
- Bandit: the `repository_intelligence.py` rows in bandit-policy are main's. The bandit engine passes at head.

## Findings

### C8-01: Info. The guide record scope must be recomputed if the record commit touches a covered path

- Location: `review/issue-221/workflow-guide-evidence.json`. The stated record-commit plan touches `.github/repository-paths.json` and the RI files.
- Mechanism:
  - `scope_sha256 31987fda…` binds the diff of every covered path, and `.github/repository-paths.json` and `.github/ri-ci-map.json` are covered.
  - My simulation changed only the record, so the scope stayed `31987fda…`.
  - If the record commit also edits `.github/repository-paths.json`, for example to update the stale purpose "Issue221 review rounds 1-6 on PR 222…" of `review/issue-221/2026-11-28-review-rounds.md`, or if the RI refresh changes `.github/ri-ci-map.json`'s `reviewed_source_identity`, then the scope changes.
  - The record must then be filled from `guide-scope` run at the final record head, not copied from a1c84425. Otherwise protected Change admission refuses it, and the secrets scan keeps the 2 candidates untriaged.
- Treatment: fill the record after all other edits in the record commit, or verify with `guide-review` at the final head. This is not a code defect.

### C8-02: Info. The review record and metadata are stale at this head (expected, fixed by the record commit)

- The issue-221 record still has `base_sha 14b73ac0…`, `scope_sha256 86c85dc9…` and 24 paths, and its `reviewer_execution` points at round 6.
- The review-rounds file and the repository-paths purpose still describe rounds 1-6.
- At this head the security scan fails on exactly these 2 candidates, and `guide-review` refuses the record. Both clear once the record is rewritten (simulated above).

No other issues. Risks examined:
- merge loss on either side (three-way, programmatic);
- RI/CI digest freshness;
- RI hash budget;
- blob-identity interaction with this PR's evidence;
- merged-record proof for the newly merged issue-224 record;
- redundant ledger rows;
- the bandit policy after the merge;
- guide-scope stability across the merge-base change;
- mutation sensitivity of the extended closure test;
- `Refs #221` on 285bd1af.

## Workflow guide verdict

- Command: `python3 tools/check_ri_ci.py guide-scope --base-sha 61dcabdc29a1c1c39d7ff7a9f327ec36a4f72dba --head-sha a1c8442534fdcefadcf7b8d7c0f84aa6e8aebf2e`.
  - Output: `decision: review-required`, `parser_required: true`, `scope_sha256: 31987fdac8434782e11bea8197589e41c1b447c77268e5acc0cc0402726b4b3e`, 26 paths. This confirms the author's value.
  - The 26 paths are: `.github/repository-paths.json`, `.github/ri-ci-map.json`, `.github/workflows/{change-admission,issue-acceptance,site-checks,site-color-review,site-staging-merge}.yml`, `AGENTS.md`, `CONTRIBUTING.md`, `guides/{SITE-CHECK-PROFILES,SITE-RELEASE-GATES,SITE-STAGING}.md`, `tests/{content-baseline,delivery-admission,prototype-admission,quality-sources,release-controller}.test.cjs`, `tests/test_issue221_acceptance.py`, `tools/quality/{delivery-admission-issuer,delivery-admission,delivery-observation,delivery-routing,generated-checksums,output-digest}.cjs`, `tools/quality/test-profiles.json`, `tools/staging/admission.cjs`.
- Sections reviewed (guides/REPOSITORY-WORKFLOW.md): **"Keeping this guide current"** and **"Delivery routes and controls"**. The guide bytes, workflows, `check_ri_ci.py`, the delivery-admission tools, output-digest and `tools/staging` are unchanged since 6fdd6cef (`git diff --stat` is empty).
- Accuracy at a1c84425: **accurate**.
  - "Keeping this guide current" matches the code:
    - Change admission recomputes `guide-scope` from `git merge-base "$ADMISSION_BASE" "$ADMISSION_SOURCE"` (`change-admission.yml:183-184`).
    - `delivery-admission.cjs:384-398` runs `guide-review` against that base, with no dispatch attestation.
    - A record whose base, scope or paths mismatch is refused (verified: the stale record is refused, and the simulated fresh record is `reviewed-updated`).
    - The owner merge is the trust decision.
    - PR 225 did not touch any of this.
  - "Delivery routes and controls":
    - The automatic `workflow_run` trigger, with owner `workflow_dispatch` as the retry, matches the workflow.
    - The secretless merge-base/head build and manifest comparison match (`change-admission.yml:121-128`).
    - "Any change to … test-oracle inputs keeps staging" now also covers `compact_site_recordings.cjs`. The generic wording covers the widened oracle group, and the concrete list is in its owner, SITE-CHECK-PROFILES.
    - The R2 example row (`tools/repository_intelligence.py` plus an RI test) stays true after PR 225: those paths are outside the protected groups and take the repository route when the output is equal.
    - The strict up-to-date rule, the postmerge identity check and the TRUST gate wording are unchanged and consistent with the code.
- Disposition: **updated**. This PR changes the guide against main (`guides/REPOSITORY-WORKFLOW.md` is in `git diff 61dcabdc a1c84425`), and the updated sections describe the code at this head. The round 8 delta (one more protected oracle helper, a merge that brings in RI blob identity) needed no further guide change.
- Suggested rationale:

  > "The guide describes the in-tree record that protected Change admission recomputes against the merge-base of main and the PR head, the secretless public output comparison whose route rows decide when staging is waived, Change admission starting automatically with dispatch only as an owner retry, and the owner's manual merge as the trust decision. The later deltas (owner-merge fixtures, the pinned media interpreter, the hosted review oracles and their recording helper, and the merge of PR 225's RI blob identity) are covered by that wording; oracle details are in SITE-CHECK-PROFILES. The round 8 Code Reviewer checked both sections against the code at a1c84425 and found them accurate."
- Condition (C8-01): the verdict carries to the record head only if the record commit changes nothing but review/issue-221 files, `.github/repository-paths.json` metadata and RI/RI-CI digests, with no change to the guide or any covered control logic. The `scope_sha256` and `paths` must come from `guide-scope` at that final head.

## Verdict

**Approve the round 8 delta at a1c84425.** There are no blockers.
- 285bd1af resolves C7-01, and the extended closure test catches the class (verified by mutation).
- The merge lost nothing from either side.
- PR 225 interacts correctly with this PR: the merged issue-224 guide record is proved by this PR's merged-record proof, the RI hash budget and freshness hold, and the guide checker and routing are unaffected.
- Required for record acceptance (not a code blocker): C8-01 and C8-02, a fresh guide record at the final record head, whose recompute clears the two remaining secret-scan candidates.
- C7-02 (the closure test's literal and one-level scope) remains a nonblocking observation.
- This review supplies no owner, merge or release approval.
