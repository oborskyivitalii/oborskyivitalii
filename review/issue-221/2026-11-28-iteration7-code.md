# Issue 221 / PR 222: round 7 Code review (delta)

- Role: Code / changed-artifact Reviewer, a separate reviewer that did not write this code. First result, written before any reconciliation.
- Candidate head: `6fdd6cef664ee1b3a78a1dbc5815a3204fa7160f` (clean checkout, `git status` empty before and after)
- Merge-base with main: `14b73ac095b411bdee281182f84e8cbe9399efa2`
- Delta reviewed: `git diff 9639975d 6fdd6cef` (commits bb3eb2c0, aed2b05c, 5d707401, dfb98dca, 6fdd6cef). Prior Code verdict: round 6 at `9639975d` (`bb3eb2c0:review/issue-221/2026-11-28-iteration6-code.md`).
- Prompts read: agents/reviewers/README.md, agents/reviewers/code-review.md, AGENTS.md (at head).
- Limits: GitHub was read only (PR/timeline API for PRs 185/186/220 and the 30 most recent closed PRs). Hosted runs, the ruleset and the environments were not observed. All experiments ran in `/tmp/r7clone`, a separate clone. Nothing in the repository was modified.

## Checks run (all at 6fdd6cef, git env vars unset)

| Check | Result |
| --- | --- |
| `node --test tests/content-baseline.test.cjs tests/release-controller.test.cjs tests/delivery-observation.test.cjs tests/prototype-admission.test.cjs` | 129/129 pass, 0 fail/skip |
| `python3 -m unittest tests/test_issue221_acceptance.py` | 4/4 OK |
| `python3 tools/check_ri_ci.py verify` | pass, 17 checks, source_digest `9d1f267a6b40…df747` |
| RI `--config .github/repository-intelligence-config.json verify` | fresh |
| `output-digest.cjs compare` 14b73ac0 → 6fdd6cef, `SITE_MEDIA_PYTHON`=python with Pillow 13.0.0/WebP 1.6.0 | `equal`, both built, digest `79f9bc38…53a1`, 34 s |
| Same, with `SITE_MEDIA_PYTHON` set to a bare venv that has no Pillow | `failed`, both sides: "Lossless article media preparation failed: No module named 'PIL'" (this matches the hosted P1 symptom; the comparison fails closed) |
| `web-media.py --requirement` run under the bare venv | prints `pillow==13.0.0` (needs no Pillow, so the install step can run it) |
| Mutation: content-baseline fixture `merged_by: null` | the history test fails with "merge was not made by the owner" (the fixture exercises the rule) |
| Mutation: remove `tools/check_site_contrast.cjs` from the oracle group | the closure test fails, naming site-release-checks.yml (the test detects the P2 class) |
| Route probe: one-line comment change in `tools/capture_site_review.cjs` | output equal, row 3, staging kept (protected) |
| Route probe: one-line comment change in `tools/compact_site_recordings.cjs` | output equal, **row 5, repository route, staging waived** (see C7-01) |
| `guide-scope` at head | see the guide verdict section |

## Judgments on the requested points

### 5d707401: owner-merge fixtures

`verifyOwnerMerge` was added by this PR inside `verifyMerge` (`tools/staging/admission.cjs:199-221`). `verifyMerge` has three callers:
- the postmerge identity check (`site-staging-merge.yml:97`);
- the content baseline history (`tools/quality/content-baseline.cjs:420`, intervening repository merges);
- production staging authentication (`tools/release/staging-policy.cjs:49`).

Applying the rule on all three is correct and consistent. It is the same trust decision that the guide states ("the owner's own manual merge of the admitted head is the control trust decision… the postmerge identity check refuses any other merge"). A merge the owner did not make should authenticate neither as a reusable content baseline nor as a production source. The fixtures only add `merged_by` and a timeline without `auto_*_enabled` events. This matches the real API shape (`paginate(listEventsForTimeline)`). No assertion was weakened.

How the content route fails when a historical merge cannot be proved:
- The 30-PR window that `selectAccepted` uses (live API, read only) has 29 merged PRs. All have `merged_by=oborskyivitalii` and zero auto-merge events, except PR 185.
- PR 185 has `merged_by: null` and no `merged` timeline event. It was closed after its commits arrived through PR 186's merge: its `merge_commit_sha` ca756417 is #186's merge, whose second parent is #186's head 940752ef, not #185's head 79a275d4.
- So if `authenticateHistory` reaches #185 with uncovered commits, the existing assertion "repository merge has a different tested parent" throws before the owner rule is reached. Either assertion is caught per baseline candidate in `selectAccepted` (`content-baseline.cjs:606-608`) and recorded as an observation. The selector then returns `mode: 'platform'`.
- The result is the full assembly route, which fails closed. It cannot accept the wrong baseline.
- The new rule adds no new path to a wrong acceptance. At worst it causes a baseline miss, a liveness cost. With current history it only affects a merge the owner did not make.
- Production `authenticate` likewise refuses (throws) for a non-owner-merged release PR.

Residual (pre-existing, not introduced here): one throwing PR in the `prs` loop aborts the whole history authentication, even when another PR proves the same merge. This fails closed, so no finding.

### dfb98dca (P1): pinned media interpreter for the output comparison

- **Secretless:** both `output` jobs keep `permissions: contents: read`, have no `environment:` and reference no `secrets.*`. The new steps use only `$RUNNER_TEMP` and PyPI. The candidate build could already run arbitrary code in this job, so pip network access adds no privilege.
- **Fails closed:**
  - If `web-media.py --requirement` fails, bash `-e` does not stop on the command substitution, but `pip install ""` then exits nonzero and the step fails.
  - A failed install step skips the compare step, so the job output `comparison` is empty.
  - The issuer runs on `!cancelled()` and maps the empty output to `'missing'`, then to `failedReport(... 'no output comparison reached the issuer')` (`delivery-admission.cjs:451-456`). The identity job maps it to `failedReport(... 'no output comparison reached the identity job')` (`site-staging-merge.yml:95`).
  - In both cases staging stays required.
  - A Pillow/WebP mismatch at build time is caught by `web-media.py encode` (`PIL.__version__` and `features.version("webp")` checks). The build then fails, and the comparison is `failed` (verified above with a no-Pillow interpreter).
- **Which web-media.py:** `change-admission.yml` runs `controller/tools/publishing/web-media.py`, the protected main copy. This is right because the candidate checkout is untrusted there.
  - If a PR changes the pin, the head build's own check refuses the main-pinned Pillow. The comparison fails and staging is required.
  - `site-staging-merge.yml` uses the merge-tree copy. This is consistent with the same job already copying `tools/quality` from that owner-merged tree to run `output-digest.cjs`, and the job is secretless.
  - The install pattern (`--disable-pip-version-check --no-deps`, no hashes) matches the existing `.github/actions/publication-media/action.yml`. It adds no new supply-chain posture.
- **output-digest.cjs** forwards only `SITE_MEDIA_PYTHON`, only when it is set. The env stays otherwise fixed. This is needed because `tools/site/article-media.cjs:11-12` falls back to the worktree venv, which a detached worktree lacks, or to `python3` on PATH, which on the runner is setup-python without Pillow.
- See C7-03 for a liveness-only side effect.

### dfb98dca (P2): hosted review oracles and the closure test

- The three scripts run from the candidate checkout in `site-release-checks.yml:568-573` (staging hosted review). Protecting them is correct, and the route probe confirms that a change to `capture_site_review.cjs` now keeps staging.
- Closure test allowlist: I checked each of the 6 entries, and each is actually referenced by a controller workflow and is unprotected.
  - `tools/publishing/toolchain/package-lock.json` (site-color-review) and `tools/publishing/web-media.py` (site-staging-merge) are build inputs, so the compared digest sees their effect.
  - `delivery-admission.cjs`, `delivery-git.cjs`, `delivery-observation.cjs` and `output-digest.cjs` are the delivery tools in `repositoryQualityTools`. They take the repository route by the design accepted in earlier rounds, and the protected workflows execute the main/merge-tree copies of them.
  - The allowlist is justified and minimal.
- Limits of the closure test: it scans only literal `tools/…​.{cjs,json,py,js,sh}` strings in controller-group `.github/workflows/*.yml`. See C7-01 and C7-02.

### 6fdd6cef: SITE-CHECK-PROFILES sentence

The sentence is accurate: it names exactly the three added paths and says that the comparison builds with the pinned interpreter. It does not claim that the group is complete for the scripts' local dependencies (C7-01).

## Findings

### C7-01: Low. A local dependency of a newly protected hosted oracle is unprotected

- Location: `tools/quality/delivery-routing.cjs:913-920` (oracle group); `tools/capture_site_review.cjs:448,488,519` (`require('./compact_site_recordings.cjs')`); `tools/compact_site_recordings.cjs`.
- Evidence: `protectedOutputPath('tools/compact_site_recordings.cjs')` is `null`. In a separate clone, a one-line change to it at 6fdd6cef produced an `equal` comparison and `selection()` → `{"row":5,"route":"repository","waived":true}`. The same change to `capture_site_review.cjs` → row 3, staging kept.
- Mechanism: the hosted review in `site-release-checks.yml:570` runs `capture_site_review.cjs`, which delegates encoding of the review recordings and the `recording_delivery` metadata to `compact_site_recordings.cjs`. Then `common.report('captures', …)` gates on that manifest. A PR that changes only the encoder, for example by degrading or replacing the recorded evidence, keeps equal public output. It merges on the repository route without the hosted review ever running it. The next website staging would run it, so this is deferred exposure rather than a public-byte risk.
- Affected: AC01 (protected test-oracle inputs keep staging), the same class as the Codex P2.
- Treatment: add `tools/compact_site_recordings.cjs` to the oracle group. Preferably, have the closure test also follow the local `require('./…')` and `require('../…')` targets of each oracle script outside `tools/quality`, then assert the same rule on them. Alternatively, record an explicit disposition that review-evidence encoders are accepted as unprotected.

### C7-02: Low. The closure test's scope is narrower than its name

- Location: `tests/delivery-observation.test.cjs:1143-1168`.
- Evidence:
  - The test reads only `.github/workflows/*.yml`, so it skips the composite actions under `.github/actions/**`, which are controller group. `browser-archive/action.yml` runs `tools/quality/browser-runtime.cjs`, and `publication-media/action.yml` runs `tools/publishing/web-media.py`. Both are covered today, by the oracle group and the allowlist respectively, but a future action edit would not be checked.
  - The regex requires `tools/` and one of five extensions. It does not see `.mjs`, extension-less entries, transitive requires (C7-01), or the `tests/review-flow.test.cjs`, `tests/preview-smoke.test.cjs` and `tests/color-build.test.cjs` that `site-color-review.yml:278-280` runs from the candidate. Those three are `null` group; they are also source-profile tests, so this is informational.
- Treatment: include `.github/actions/**/action.yml` in the scan, and either widen the pattern or rename/comment the test to state its literal-path scope. Nonblocking.

### C7-03: Info. The comparison in change-admission ties the base build to main's Pillow pin

- Location: `.github/workflows/change-admission.yml:117-120`.
- Mechanism: the venv gets main's pin, but the base build is the merge-base. Suppose main changes the Pillow pin after a PR branched. The merge-base build then fails the pin check, the comparison is `failed`, and staging is required until the PR is rebased.
- This fails closed (liveness only), and pin changes are rare and themselves oracle changes. No change is needed. A one-line note in SITE-CHECK-PROFILES would help diagnosis.

### C7-04: Info. The review record is stale at this head (expected, to be fixed by the record commit)

- `review/issue-221/2026-11-28-review-rounds.md` still says "this PR changes only the records after round 6", and its "Acceptance evidence" is stated at `9639975d`. Code changed after round 6 (5d707401, dfb98dca, 6fdd6cef).
- `workflow-guide-evidence.json` carries `scope_sha256` `86c85dc9…` and 24 paths. At this head `guide-scope` reports `6b1da6e2…` and 26 paths (adds `tests/content-baseline.test.cjs` and `tests/release-controller.test.cjs`). `guide-review` currently refuses the record (verified).
- The scope digest includes the raw diff headers (blob SHAs) of every covered path, including `.github/repository-paths.json` and `.github/ri-ci-map.json`. So the following record commit, which changes repository-paths.json, and ri-ci-map's `reviewed_source_identity` after the RI refresh, will change `scope_sha256` again. The record must be recomputed with `guide-scope` at the final record head, not copied from 6fdd6cef. The verdict below carries to that head as long as the record commit changes only review/issue-221 files, `.github/repository-paths.json`, `.github/ri-ci-map.json` digests and RI files, with no content change to the guide or any covered control.

No other issues. Risks examined:
- secret and token exposure in the new steps;
- fail-open paths of the comparison (install failure, pin mismatch, missing output);
- trust of the web-media.py copy that is executed;
- fixture realism against the live API shape;
- historical merge data (PR 185 null `merged_by`, auto-merge events in the window);
- allowlist minimality;
- mutation sensitivity of both new and changed tests;
- guide/profile wording against the code;
- `Refs #221` present on all 5 commits;
- RI and RI/CI freshness.

## Workflow guide verdict

- `guide-scope` at head (`--base-sha 14b73ac0… --head-sha 6fdd6cef…`): `decision: review-required`, `parser_required: true`, `scope_sha256: 6b1da6e2f04da6e4fb8c050f31d60d385b1d1b1c63d718db3c0e98c1e94e7fc7`. There are 26 paths: the 24 from the current record plus `tests/content-baseline.test.cjs` and `tests/release-controller.test.cjs`.
- Sections reviewed: "Keeping this guide current" and "Delivery routes and controls" (guides/REPOSITORY-WORKFLOW.md). The guide bytes are unchanged since 9639975d.
- Accuracy against code at 6fdd6cef: **accurate**.
  - "Keeping this guide current": the record binding, the merge-base recomputation by protected Change admission, the refusal on a `base_sha`/`scope_sha256`/`paths` mismatch, and owner-merge-as-trust are unchanged and still match `check_ri_ci.py guide_review` and the issuer step.
  - "Delivery routes and controls":
    - "builds the public site at the merge-base and at the PR head in a secretless job" stays true with the added venv step, which has no secrets and a read-only token.
    - "a different, failed or timed-out output, a comparison that never reaches the issuer, or any change to rights, staging, release, edition or test-oracle inputs keeps staging" stays true. An install failure is a comparison that never reaches the issuer. The widened oracle group is more test-oracle inputs, consistent with the generic wording.
    - "postmerge identity check refuses any other merge" is true. The content-route row ("authenticates an accepted baseline and relevant history"), together with the fallback row ("missing or incompatible baseline … falls back to full assembly"), correctly covers the owner-merge refusal of historical repository merges.
    - "The production candidate authenticates successful staging and the identical merged source tree" is true. The guide does not mention that this authentication also needs the owner merge, but it does not contradict it either.
  - The new detail of this delta (the pinned interpreter and the review oracle paths) is in its correct owner, SITE-CHECK-PROFILES, which was updated in 6fdd6cef.
- Disposition: **updated**. The guide was updated within this PR against the 14b73ac0 base, and it still describes the code at this head. The round 7 delta needed no further REPOSITORY-WORKFLOW change, because the delta is fixture modelling, an interpreter provision inside the existing secretless comparison, and wider oracle protection, all covered by the existing route wording. Suggested rationale text: "The guide describes the in-tree record recomputed by protected Change admission against the merge-base, the secretless public output comparison and its route rows, automatic admission with dispatch only as an owner retry, and the owner's manual merge as the trust decision. The round 7 delta (owner-merge fixtures, the pinned media interpreter in the comparison, three hosted review oracles) is covered by that wording, and its details are in SITE-CHECK-PROFILES."
- Condition: recompute `scope_sha256`/`paths` at the final record head (C7-04).

## Verdict

**Approve the round 7 delta at 6fdd6cef.** There are no blockers.
- 5d707401 correctly models the owner-merge rule. Historical repository merges without owner proof make the content route fall back to the platform route, which fails closed, never wrongly.
- The P1 fix is secretless, fails closed and uses the right web-media.py copy.
- The P2 fix is correct, with a justified and minimal allowlist.
- Nonblocking:
  - C7-01 (Low, recommend fixing in this PR or recording an explicit disposition): `tools/compact_site_recordings.cjs`.
  - C7-02 (Low): closure test scope.
  - C7-03 (Info): liveness note.
- Required before acceptance of the record (not a code blocker): C7-04, a fresh guide record and review-rounds text at the final head.
- This review supplies no owner, merge or release approval.
