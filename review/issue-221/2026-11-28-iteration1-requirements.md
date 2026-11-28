# Issue 221 / PR 222: Requirements & Acceptance review, iteration 1 (completed candidate)

## 1. Verdict, identities and limits

**Verdict: changes required.** Nothing blocks the *declared* iteration-1 scope as engineering work. But the acceptance policy and the PR description claim more than the candidate delivers. There is also one substantive gap in AC01's protected set (F01), and several in-scope AC03 obligations are missing without being marked deferred (F02). Iteration 1 cannot be accepted as an AC01/AC03 pass until the policy and PR description are corrected and F01–F03 are resolved.

- Role: Requirements & Acceptance Reviewer. Fresh, nonauthor, completed-candidate phase.
- Owner/ACs: `/tmp/issue-221-v5.md`, sha256 `563377c548443b06224183aecb5da39067e39f82da16cb87b66750d0c0c62439` (verified).
- Candidate: `/tmp/rev-head` at `6b1fd63f5d027da85011b1c93e5dc08cf8f4194d`, base `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9`. I inspected `git diff 2fee1a33 6b1fd63f`, which matches the 23-file stat of `/tmp/review-out/iter1.diff`.
- Also read: `agents/reviewers/README.md`, `agents/reviewers/requirements-acceptance.md`, `.github/acceptance/issue-221.json`, `tests/test_issue221_acceptance.py`, `/tmp/pr-body.md`, and the relevant sources and tests. The earlier `review/issue-221/*` records were treated as review subjects only, listed but not relied on.
- Executed locally:
  - `python3 -m unittest tests.test_issue221_acceptance -v`: 3/3 ok (54 s).
  - The `issue221` source run of `delivery-observation.test.cjs`: 61/61 passed, 0 skipped. The PR 220 commits exist and the repository is not shallow. The source runner fails on skips, so the PR 220 replay cannot pass silently.
  - `check_ri_ci.py guide-scope` and `guide-review` at base/head.
  - A node probe of `protectedOutputPath` and `outputRoute` over every AC01-enumerated member, plus selected unknown workflows.
- Not observed: any GitHub run, any real workflow_run admission, ruleset state, timing on hosted runners, and the Code, White-box and Exploratory roles. No external writes were made.
- Limits: CONTRIBUTING was not re-read beyond the role prompt's dependencies. The common contract is satisfied as far as this packet allows. Isolation is as launched; I made no independent provider attestation.

## 2. Findings

### F01: AC01 hosted-oracle protected set omits the hosted gates' dependencies (major, AC01/R08)
- **Evidence:** `tools/quality/delivery-routing.cjs` `protectedOutputInputs.oracle` is a closed list of 13 files. The AC says "the hosted-gate implementations in `tools/quality/` (e.g. …)". The listed gates `require` unprotected modules, such as:
  - `color-motion-contract.cjs`, `scroll-browser.cjs`, `block-flight.cjs`, `engine-browser.cjs`, `edge-input.cjs`, `native-display.cjs`;
  - `browser-lifecycle.cjs`, `analytics-browser.cjs`, `content-gate.cjs`, `local-browser.cjs`, `staging-regression.cjs`.

  Probe: `protectedOutputPath('tools/quality/output-digest.cjs')` returns null. `outputRoute` + `selection()` force row 5, and row 5 forces `repositoryOnly`, even when the existing selector would have chosen website (`repositoryOnly = routedRepository || outputRoute.route === 'repository'`).
- **Mechanism:** a change to, for example, `scroll-browser.cjs` that alters what hosted staging asserts, with identical public output, is routed `repository`, and staging is waived. That is exactly the case R08 and the owner default ("staging kept when tests or the controller change") were meant to keep on staging.
- **Treatment:** decide the oracle boundary and amend the AC text to match. Either:
  - (a) derive the oracle set as the transitive `require` closure of named hosted entry points, computed at base and at head, with a test that fails when a new dependency is unprotected; or
  - (b) list the set explicitly and add a closure test.

  Add fixtures for at least one transitive module.

### F02: AC03 trust predicate is missing, not deferred, while the policy claims AC03 is covered by ADMISSION (major, AC03/R05/D06)
- **Evidence:**
  - No `merged_by` or `auto_merge_enabled` check exists anywhere: `grep` over `tools/` and `.github/workflows/` finds only unrelated `auto_merge: false` fixtures.
  - AGENTS.md and CONTRIBUTING.md are unchanged, so the rule "agents never enable auto-merge or merge" is absent.
  - There is no violation status on the PR or issue, and no restage on violation.
  - None of the AC03-listed "`merged_by` and auto-merge timeline tests" exist.
  - `collect()` records `controlReview: {decision: 'owner-merge'}`, an assertion with nothing behind it.
  - The PR body and the "declared scope" list AC03 as in scope without deferring these parts. `issue-221.json` AC03 `automated_scope` omits them, and its checks (`ADMISSION`) appear as a pass for AC03.
- **Implication:** the reviewed_sha control review was removed and its replacement is not implemented. Today the owner's manual Merge click is still required by the ruleset, and production is still manual (AC05 is absent), so the practical exposure is limited to auto-merge enabled by an agent. Still, AC03's pass condition is not met. The residual-risk acceptance (an agent acting with the owner's token) is still an open owner decision.
- **Treatment:** either implement the postmerge predicate, its tests and the AGENTS/CONTRIBUTING rule in this iteration, or explicitly defer them: in the PR body, in the policy's `automated_scope` and in the issue, keeping AC03 not passed. The AGENTS/CONTRIBUTING sentence is cheap and should not wait.

### F03: AC04 merge-base change removes a drift guard whose replacement is deferred (major, AC04/R09/D07, sequencing)
- **Evidence:** `tools/staging/admission.cjs` removes:
  - from `verifyPR`: `prospective tree differs`, `behind_by == 0` and `main moved during verification`;
  - from `publishMergeAdmission`: `behind_by == 0`.

  `finishChangeAdmission` no longer binds to main. The postmerge restage on mismatch (AC04), which is meant to compensate, is not implemented.
- **Implication:** while `strict` stays on, GitHub still blocks merges of PRs that are behind, so drift stays bounded. If the owner turns `strict` off (an AC04 owner gate) before the restage lands, a website merge whose merged tree differs from the staged tree relies only on the existing `verifyMerge` tree binding. Nobody has checked that path for the "visible status + automatic restage" behaviour.
- **Treatment:** state in the PR description, the policy gate `RULESET` and the issue that `strict` must stay on until the AC04 restage is merged and observed. Optionally, have the AC04 text state that ordering.

### F04: Acceptance policy shows automated pass for partial ACs (major, AC04/AC06; policy integrity)
- **Evidence:**
  - `issue-221.json` gives AC04 `checks: ["ADMISSION"]`. Its automated_scope admits the rest is not implemented, but the PR body says "AC01, AC03, AC04 and AC06 automated-pass".
  - AC06's checks are BASIC, RI-CI and STYLE. Its actual pass condition (the five guides describe the new single path, with before/after counts of owner steps) is unimplemented. `guides/REPOSITORY-WORKFLOW.md:139,231`, `guides/SITE-STAGING.md:182,196` and `guides/SITE-CHECK-PROFILES.md:745` still instruct `reviewed_sha` / `guide_reviewed_sha` dispatch, which this candidate removes.
- **Implication:** an automated "pass" for AC04 and AC06 is not supported, so evidence for a partial AC is reported as a pass. If iteration 1 merges on its own, the guides contradict the controller.
- **Treatment:** split the criteria (for example AC04a merge-base, with AC04b–e unimplemented), or mark AC04 and AC06 `partial` / not-passed in the policy and PR. Decide whether iteration 1 may merge before the AC06 guide updates. If yes, add at least a short guide correction for the removed inputs.

### F05: AC01 reproducibility test requirement is under-delivered (minor-major, AC01)
- **Evidence:** the AC says "a test builds the same tree twice and gets the same digest". The tests only call `outputDigest.manifest()` twice over a hand-written directory (`delivery-observation.test.cjs` ~L1010–1019). `buildAt`/`compare`, which include `npm ci` and `artifact.cjs build`, are never run by any test. The PR body's "Building the same tree twice gives the same digest" is a local, unrecorded measurement.
- **Treatment:** add a test, or a recorded CI step, that runs `compare(root, X, X)` and asserts `equal`. Or amend the AC to say "manifest determinism test + recorded build-twice evidence at exact SHA" if the build is too slow for unit tests (~15 s per side was reported).

### F06: AC01 timing and timeout evidence do not match the AC (minor-major, AC01/D09)
- **Evidence:**
  - Both `output` jobs have `timeout-minutes: 15`, an inner `timeout 780`, and per-command 6-minute timeouts (`npm ci` + build, per side).
  - On timeout or failure they emit `::warning::selection timed out or failed`: an annotation, not the job summary, and timeout and failure are merged into one message.
  - An internal timeout produces `status: failed`, and the row-2 reason "Public output failed." never says `selection timed out`.
  - The AC requires three real runs at exact SHAs, each under 15 minutes. The policy's `CI-RUN` gate asks for "one observed … selection duration recorded", which is weaker than the AC.
- **Treatment:** write `selection timed out` (distinct from `failed`) to `$GITHUB_STEP_SUMMARY`, and carry it into the route reason. Align `CI-RUN` with the AC: three runs at exact SHAs, durations recorded. Mark timing as not yet observed.

### F07: AC01 consumer set differs from the AC text (minor; AC amendment)
- **Evidence:** the AC names `site-color-review.yml` pr-admission as a consumer that runs selection at base. The candidate removes selection there and always calls `verifyRepositoryPR`, delegating to the App admission (with fallback to staged proof).
- **Assessment:** this is consistent with M3 (Change admission carries the staging verdict) and is arguably better.
- **Treatment:** amend the AC01 consumer list to: change-admission issuer and site-staging-merge; pr-admission authenticates the App verdict.

### F08: AC01 "inapplicable with both digests" is only partly recorded (minor)
- **Evidence:** `waiveHostedObligations` writes only `route.digests.head` into each obligation's `inapplicable` text. Both digests are available in `selection.output.digests` and the snapshot's `output`.
- **Treatment:** include both digests in the obligation record, or have the AC point to the snapshot `output` field as the record.

### F09: AC01 "same pinned toolchain" for both sides is not enforced (minor; clarify)
- **Evidence:** Node is pinned to 24.19.0, but `buildAt` runs `npm ci` against each revision's own `tools/publishing/toolchain/package-lock.json`, which is unprotected (probe: null). Bytes are still compared, so a waiver requires equal output.
- **Treatment:** either amend the AC to say "same runner and Node, each revision's locked build toolchain, output bytes compared", or build both sides with the base toolchain.

### F10: AC01 protected-member fixtures are not one per member (minor, D03)
- **Evidence:** the row-3 fixture covers 7 paths, against about 31 enumerated patterns. My probe confirmed that every enumerated AC01 member is classified correctly. So this is a coverage gap, not a behaviour defect today.
- **Treatment:** turn the probe list into a table-driven fixture over every registry member. Also add one manifest-provenance rights case (`sources.rights`) and one `hosted_profiles` change.

### F11: AC03 guide-review binding is literal-compliant but self-attesting; this candidate has no record (minor; owner note and missing gate)
- **Evidence:** `check_ri_ci.py guide_review` validates the in-tree `review/issue-N/workflow-guide-evidence.json` against `{base_sha: merge-base, scope_sha256, paths}`. Its `reviewer_execution` is a free string. With the dispatch attestation removed, the PR author can write the record, so the owner merge is the only independent control.
- For this candidate, `guide-scope` at base/head returns `review-required` over 15 paths, `guide-review` rejects with "Add a current review…", and no record exists under `review/issue-221/`. The PR body does not list this gate. Under the bootstrap full route, the current owner attestation path is also needed.
- **Treatment:** add the guide-review record and the gate to the PR body. Record in AC03 that the guide record is authenticated only by the owner merge (part of the R05 residual risk), or require a reviewer execution reference that can be checked.

### F12: AC01 unknown-workflow rule makes the AC04 probe cleanup take the website route (informational; AC note)
- **Evidence:** `repositoryWorkflows` lists only 4 workflows. Changing `site-checks.yml`, `change-admission.yml` or any probe workflow (including deletion, via `oldPath`) is row 1, website.
- **Implication:** this is correct fail-closed behaviour. But the AC04 "probes move out" PR and every future change-admission edit will take full staging. Note it in AC04 so nobody expects it to be cheap, or classify the probe workflows in the base first.

### F13: PR description overstatements (minor)
- "AC01, AC03, AC04 and AC06 automated-pass": see F02 and F04.
- "After merge, a repository-route PR … gets Change admission and `Staging admission` with no manual step". This holds only if `CHANGE_ADMISSION_ENABLED == 'true'` (both the `output` and `issuer` jobs are gated on it), and it has not been observed. The variable state should be named as a precondition.
- "Building the same tree twice gives the same digest": a local observation with no recorded command or output (F05).
- The table's AC01 "local pass" omits the unfixtured protected members and the F01 gap.
- The review table needs the guide-review gate (F11).

## 3. Trace matrix (in-scope obligations)

| AC obligation | Implementation | Test / oracle | Executed here | External |
| --- | --- | --- | --- | --- |
| AC01 base/head build, no secrets, read-only token | `output` jobs in change-admission.yml and site-staging-merge.yml; `output-digest.cjs` | OUTPUT (static regex) | pass | not observed |
| AC01 sorted `path<TAB>sha256` digest, fixed env, no baseline | `manifest()`, `run()` env | manifest tests | pass | — |
| AC01 head digest only waives staging | `validate` + `outputRoute`; only waives H-* obligations | endpoint-binding tests | pass | — |
| AC01 protected set (enumerated) | `protectedOutputInputs`, `hostedRegistryChanges` | 7 fixtures + registry tests; my probe covered all members | pass | — |
| AC01 protected set (hosted-gate dependencies) | **missing (F01)** | none | — | — |
| AC01 route table rows 1–5, first match | `outputRoute` | row 1–5 fixtures | pass | — |
| AC01 PR 220 replay | real commits 8886647e/82c845e0 → row 3 | replay test (skips counted as failures) | pass | — |
| AC01 reproducibility (build twice) | — | **manifest-only (F05)** | partial | — |
| AC01 timeout fits; 3 timed runs under 15 min; `selection timed out` in summary | 15 min / 780 s; warning annotation | none | — | **not observed (F06)** |
| AC03 workflow_run auto-issue; inputs removed | change-admission.yml, `targets()` | ADMISSION | pass | not observed |
| AC03 owner, same-repository only | `targets()` | rejects tests | pass | — |
| AC03 `merged_by`/auto-merge predicate, violation status, restage | **missing (F02)** | none | — | — |
| AC03 AGENTS/CONTRIBUTING rule | **missing (F02)** | none | — | — |
| AC03 guide record over merge-base, recomputed at head | `workflowGuideReview(root, base, head)` + checker | guide test | pass; the candidate's own record is missing (F11) | — |
| AC03 repository route needs no website work | `stagingInapplicable` → routes 0–3 | tests | pass | — |
| AC04 merge-base binding sites (all listed) | admission.cjs, delivery-admission.cjs | behind-main tests | pass | — |
| AC04 strict off, restage, probes, profiles, required checks | not in this iteration (declared) | — | — | owner gate |
| AC02, AC05 | not in this iteration (declared) | — | — | — |
| AC06 guides, owner-step counts | **not done; guides now stale (F04)** | BASIC/RI-CI/STYLE only | not run by me | — |

## 4. Unresolved assumptions, owner decisions and next gate

- Owner decisions:
  - R05/D06 residual risk (an agent acting with the owner's token, and now also self-attested guide records);
  - the AC05 rights option;
  - the ruleset edits;
  - the ordering constraint that `strict` stays on until the AC04 restage is live (F03);
  - whether iteration 1 may merge before the AC06 guide updates (F04).
- Assumption: `CHANGE_ADMISSION_ENABLED` is true in the repository (not observed).
- Next gate:
  1. Correct the policy and PR claims (F02, F04, F13).
  2. Resolve F01 (oracle closure) and F11 (the guide record for this PR).
  3. Either implement or explicitly defer the F02 and F05/F06 parts.
  4. Then do a fresh Requirements delta, alongside the Code, White-box and Exploratory first passes on the same head.

## 5. Corrections

Not applicable (first result).
