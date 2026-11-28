# Issue 221 / PR 222: Requirements & Acceptance review, iteration 4 (narrow correction delta)

## 1. Verdict, identities and limits

**Verdict: changes required.** The engineering corrections in my area hold:
- a missing or failed comparison now keeps staging (AC01 row 2);
- the VIOLATION, REPRO and RULESET gates exist;
- the TRUST wording is fixed.

Four items that are not owner gates still block Ready:
- **F4-01:** the workflow-guide record is absent, and Navigation `guide-review` fails.
- **F4-02:** the PR body and the issue are unchanged, although F3-02 is marked Fixed.
- **F4-03:** the short-form review record makes false statements and lacks the contract fields.
- **F4-04:** one new guide sentence in REPOSITORY-WORKFLOW is wrong about routing.

These are text and record fixes. None needs code.

- Role: Requirements & Acceptance Reviewer. Fresh nonauthor execution, correction phase, iteration 4.
- Candidate: PR #222 head `5503e5276292b9c86ea3bc34114e4b709e26f769` (live head matches; Draft). Base and merge-base `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9`. Delta `e7c0b243..5503e527` (17 files). Working tree clean; nothing modified.
- Prompts (sha256 prefix):
  - `agents/reviewers/README.md` `725c8432ec1f2fea`;
  - `agents/reviewers/requirements-acceptance.md` `010e22ec72bb081a`;
  - `AGENTS.md` `cc84e9bb2028638f`.
- Inputs:
  - policy `.github/acceptance/issue-221.json` `840e3ef752cc7032`;
  - record `review/issue-221/2026-11-28-iteration3-corrections.md` `5e0820be222ffe65`;
  - issue #221 body and comments read live (`updated_at` 2026-11-28T16:41:33Z; the only comment is the Linear linkback);
  - PR #222 body read live;
  - my role's prior report `/tmp/review-out/iter3/requirements.md`.
- Executed:
  - `issue_acceptance.py run --policy .github/acceptance/issue-221.json --report /tmp/acc-r4.json`: exit 0 in 75 s, `source_dirty: false`, tree `eab05d99`. AC01, AC03 and AC06 are automated-pass. AC02, AC04 and AC05 are manual-only-pending. Pending gates: REVIEW, CI-RUN, CONTROL, RULESET, OWNER, TRUST, VIOLATION and REPRO. Errors: none.
  - `check_ri_ci.py guide-scope 2fee1a33..5503e527`: review-required, 20 paths, `scope_sha256 cdc176bb60388b73094033b8d20b0ed95bec8ba0dd21517068c1fcf7bb6864b3`.
  - `check_ri_ci.py guide-review` over the same range: **exit 1** ("Add a current review in review/issue-N/workflow-guide-evidence.json").
  - `repository_intelligence.py capacity`: see F4-07.
  - `protectedOutputPath` probes on sample paths.
  - A transitive `require` walk from the three edition entry points.
- Not observed: hosted runs, the ruleset, repository variables, and the `production` environment protection (the proxy returns 403 on the environments API).
- **Exposure disclosure:**
  - `git show 5503e527` printed the deleted iteration-1 Code report in full and the first lines of the iteration-1 Exploratory report. Both are superseded first-round peer outputs. I used them only to confirm that the deleted bytes exist at `06289f6e`.
  - For the iteration-3 reports I compared hashes only, without reading their content.
  - I did not open `/tmp/review-out/iter4/dispositions.md` or any iteration-4 peer output.

## 2. AC verdicts at 5503e527

| AC | Verdict | Basis |
| --- | --- | --- |
| AC01 | **Implementation meets the route table, including row 2 for a missing comparison.** Not tickable: REVIEW, CI-RUN and REPRO are open. | Both secretless jobs write a `failed` report on any nonzero exit. The issuer maps an empty output to `'missing'`, which becomes a failed report, so row 2 applies and the technical route is cancelled (`collect` L439–446, test "No report reached the issuer: staging stays required (row 2)"). `site-staging-merge` identity substitutes `failedReport(...)`. Residuals: scope overclaims "closure" (F4-08); the AC text lacks a dated clarification for comparison-less callers (F4-09); REPRO weakens "a test" (F4-10). |
| AC02 | later (declared) | "Not implemented" is accurate. There is a forward conflict with the new owner-actor filter (F4-11). |
| AC03 | **Implementation substantially met; mapping now complete** | VIOLATION carries the violation outcome, but with "PR or issue" where the AC says "PR and issue" (F4-05). TRUST is adequate. AC05 extends the TRUST residual to deployment approval (section 6). |
| AC04 | later (merge-base part done) | RULESET now carries the restage and merge-base guide-binding preconditions. Verified. |
| AC05 | later; **policy and issue text stale against the maintainer decision** | The intent ("behind an owner switch and the rights decision"), the OWNER gate and the issue's three rights options do not reflect "automatic plus an Approve button" (F4-06; proposal in section 6). |
| AC06 | Automated subset passes. **The guide part is not acceptable yet.** | The guide record is missing and Navigation fails (F4-01). The REPOSITORY-WORKFLOW example row is wrong (F4-04). The R19 count is still unmapped in the policy (F4-12). |

## 3. Findings

| ID | Severity | Evidence | Implication and treatment |
| --- | --- | --- | --- |
| F4-01 | **major; blocks Ready (not an owner gate)** | No `review/issue-221/workflow-guide-evidence.json` at head (`git ls-files` lists only issues 183–219). `guide-review` exits 1 with scope `cdc176bb…` over 20 paths. The corrections record says "F2-01 closed by `workflow-guide-evidence.json`". | Navigation, which is required, fails at Ready, and AC06's "backed by the workflow guide record" is unbacked. The disposition is false. **Treatment:** fix F4-04 first. Run a fresh guide review. Commit the record (keys as in iteration-3 section 6) at a head that already contains its own RI catalog entry, then recompute the scope last. Correct the disposition text. Budget about 1–2 KB against the RI margin (F4-07). |
| F4-02 | **major; blocks Ready** | The live PR body still says "This is iteration 1", "local run at `6b1fd63f`: AC01, AC03, AC04 and AC06 automated-pass", and Code/White-box/Exploratory "pending". It omits the TRUST, VIOLATION and REPRO gates and the guide record. The issue (last updated 16:41Z, before iteration 2) still shows "PR URL(s): pending", an empty completion table, no iteration anchors, and "Next is a narrow check of M1–M3". The record says "F3-02 … Fixed with this record, the committed reports, the PR body and the issue anchor". | Three of the four claimed parts are not done, and the committed reports were removed one commit later. AGENTS rules 9, 10 and 12 are unmet. **Treatment:** refresh the PR body against head and the r4 policy result (all 8 pending gates). Add to the issue the PR link, a dated iteration-1–4 anchor with a short outcome and a commit-pinned link to the record, and the AC05 maintainer decision (F4-06). Re-disposition F3-02 honestly. |
| F4-03 | **major; blocks Ready** | Line 3 of the corrections record still says "reports in this folder: `2026-11-28-iteration3-{code,whitebox,exploratory,requirements}.md`", but those files were deleted in `5503e527`. "each with the same four fresh roles" is self-contradictory. The record carries none of the REVIEW-TEMPLATE header fields or CONTRIBUTING-required execution data: per-role execution identity, `fork_turns` or isolation evidence, prompt and packet identities, inspected head per role, each role's own verdict, limits. It gives only the author's summary of findings. It also omits iteration-3 findings it disagrees with (for example W3-01 severity) and labels nothing as unverified. | The record does **not** satisfy AGENTS step 10 or the reviewer contract. "Keep each role's first output intact", and "a self-report or another role's summary is not a completed independent review". An author-written digest cannot stand in for first results. **Zero-byte fix:** the first results are preserved byte-identically at `06289f6e` (I checked the sha256 of the iteration-3 requirements, code, whitebox and exploratory reports and the iteration-1 requirements report against `/tmp/review-out`), and that commit is an ancestor of the PR head, so it stays reachable through `refs/pull/222/head` and through a merge commit. Add a per-role, per-iteration table that gives, for each role:<br>- the execution identity;<br>- the launch mode;<br>- the reviewed head;<br>- the verdict in a few words;<br>- a commit-pinned link such as `https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e/review/issue-221/2026-11-28-iteration3-code.md`.<br>Then fix line 3, add the iteration-4 row and a short "unverified / disputed" column. This costs about 2–3 KB, under the margin. |
| F4-04 | minor-major (AC06 accuracy; must precede the guide record) | REPOSITORY-WORKFLOW example row (new text) says: "A change to test-selection policy, the Change admission workflow or a lock takes the full route … a test-selection policy file under `tools/quality/` is a protected oracle input." But `repositoryQualityTools` excludes `tools/quality/delivery-*.cjs` and `test-profiles.json`, and `protectedOutputPath` returns `null` for `tools/quality/delivery-routing.cjs` and `tools/quality/test-profiles.json` (probe run). With equal output these take row 5 (repository, staging waived). Only hosted rows of `test-profiles.json` reach row 3. The Change admission sentence is correct: row 1. Locks under `tools/quality/toolchain/` are oracle. Minor related point: the diagram's "Yes" branch also absorbs row 4 (a `site/` change keeps its lane with hosting waived). | The guide misstates which inputs keep staging, and the guide record would attest it. **Treatment:** "Routing and admission code (`tools/quality/delivery-*.cjs`) and non-hosted `test-profiles.json` rows run from main and are repository inputs: with equal output they take the repository route. A hosted test row, a toolchain lock or another quality tool is a protected oracle input and keeps staging. A Change admission workflow change is an unknown-path row." |
| F4-05 | minor (AC03 fidelity) | The AC03 text says "a visible status on the PR **and** issue, and the merged tree must be restaged". The VIOLATION gate says "on the PR **or** issue". | The gate weakens the AC. **Treatment:** use "PR and issue", or record a dated AC amendment. Also say that the violation outcome includes "no automatic production", which AC05 must enforce. |
| F4-06 | major for AC05 (later AC; record now, not a Ready blocker for this iteration's scope) | The maintainer decision ("automatic plus an Approve button") appears neither in the issue nor in the policy. The AC05 intent "behind an owner switch and the rights decision", `automated_scope` "Pending the owner's rights decision", and OWNER "chooses the AC05 rights option, sets `SITE_PRODUCTION_AUTO_ENABLED` and approves the first automatic production run" are stale. The issue's option (a), a manual rights comment that starts production, conflicts with "nothing else manual". | Without a dated record, AC05 would be implemented against the superseded proposal. **Treatment:** append the dated decision to the issue (AGENTS rule 9) and amend the AC05 text and gates as in section 6. |
| F4-07 | **separate repository problem; owner should know** | `capacity` at head: `hash_total_bytes` 264,981,545 of 265,000,000, a margin of **18,455 bytes**. `text_file_bytes` margin is **218 bytes** (`tools/quality/secrets-reviewed.json` at 1,999,782 of 2,000,000). The bound was raised twice before in content commits (250→255 MB in `9bfa2229`, 255→265 MB in `8f259f9c`). The top inputs are about 60 MB of review zip kits (`review/site-v1-20261002-v5/6/7.zip`, the issue-2 R26–R29 native kits). | The bound, not the evidence rule, is driving deletion of required review records. The next article, image or review record over 18 KB will fail RI `build` for any PR. **Treatment (owner, separate issue):** either run the CONTRIBUTING "Archive completed production work" procedure on the large `review/**` zips (a lossless archive outside the indexed tree or an LFS/release asset, with a manifest), or raise the bound in a reviewed RI producer PR with a margin policy. Separately, deal with `secrets-reviewed.json` sitting 218 bytes under the per-file text bound. Issue 221 should not wait on this; F4-03's zero-byte links avoid it. |
| F4-08 | minor (AC01 scope accuracy) | The AC01 scope claims "the closure of modules the staging and release editions load". The test checks only **direct** relative `require`s of three entry points. A transitive walk reaches unprotected modules such as `site/integrations/cloudflare.cjs`, `tools/site/legal.cjs`, `tools/publishing/*` and `site/analytics.json`, which are presumably exercised by the compared build. | This is an overclaim, not necessarily a gap. **Treatment:** say "direct requires", or make the test transitive with an explicit allow-list of build-exercised modules (white-box to judge). |
| F4-09 | minor (AC01 text vs code) | E3-03 is fixed for the three authoritative consumers. Preview gating in `site-color-review` `target`, `content-baseline`, `artifact`, `source-tests` and `source-test-shards` still call `selection()` with no comparison and keep the earlier selector route. SITE-CHECK-PROFILES says so, but the AC01 text does not. The code comment at `delivery-observation.cjs` L203–206 ("no report reached the issuer → existing route is kept") is now stale. | **Treatment:** add a dated AC01 clarification that callers outside the three consumers pass no comparison and keep the selector route, and that preview gating is unchanged. Fix the comment. |
| F4-10 | minor (F3-07 residual) | REPRO accepts "built twice on a real runner … or replaced by an automated check". AC01 says "a test", and "at exact SHAs". CI-RUN still says "on real PRs". | Acceptable as a gate, but it amends the AC. **Treatment:** add a dated AC note that REPRO replaces "a test", and make CI-RUN and REPRO name exact SHAs and run IDs. |
| F4-11 | minor (forward conflict with AC02) | `targets()` now requires `triggering_actor.login === owner` for staging runs (C3-03). AC02's Re-dispatch rule (N5) restarts cancelled deploys automatically; a controller re-dispatch made by `github-actions[bot]` or the App would then never reach admission. | **Treatment:** record in the AC02 scope that the re-dispatch identity must pass `targets()` (for example, accept the controller's own dispatch bound to the original owner attempt), with a test. |
| F4-12 | minor (F3-10 carried) | The record says the R19 count is "Open for the AC06 guide pass", but no policy text or gate names it, and the base count at `2fee1a33` is not recorded. | **Treatment:** one sentence in the AC06 `automated_scope` plus the REVIEW gate, and record the base count now. |
| F4-13 | nit | SITE-STAGING L187 still says the postmerge check "verifies (merged by the owner, no auto-merge)" with no TRUST caveat (F3-05d). L271 ("edit the PR description once") is in the issue-122 activation steps, which are not labelled historical. L304 is correct for the App-outage path. | Add a link to the CONTRIBUTING caveat, and label the step list as historical issue-122 procedure. |

**Counts:** 0 blocker, 4 major that block Ready (F4-01 to F4-04, counting F4-04 as minor-major), 1 major for a later AC (F4-06), 1 separate repository problem (F4-07), 6 minor (F4-05, F4-08 to F4-12), 1 nit (F4-13).

## 4. Disposition verification (my area)

| Item | Author's claim | Verified at 5503e527 |
| --- | --- | --- |
| F3-01 violation unmapped | Fixed: VIOLATION gate | **Yes**, mapped on AC03. Wording weaker than the AC (F4-05). |
| F3-02 PR body, issue, records | Fixed | **No.** The PR body and issue are unchanged, and the reports were committed and then deleted (F4-02, F4-03). |
| F3-03 SITE-STAGING activation | Fixed | **Mostly.** L283–297 are now correct (automatic; head-bound; base is the merge-base). Residual nit at L271 (F4-13). |
| F3-04 / E3-03 / W3-03 missing comparison | Fixed | **Yes, against AC01 row 2.** Every nonzero exit produces a `failed` report. An absent output becomes `'missing'` and then failed (row 2, staging required, technical route cancelled), in both issuer evaluations (asserted: count = 2). `site-staging-merge` substitutes `failedReport`. The job-level timeout (15 min) also yields an empty output and therefore row 2, because the issuer gate is `!cancelled()`. Tested in `collect` and through the CLI. The identity-job inline fallback is not executed by any test (white-box note). Residual: F4-09. |
| F3-05 TRUST | Fixed | **Yes.** CONTRIBUTING and REPOSITORY-WORKFLOW say "must accept … or name another control … before the first merge (issue 221 TRUST gate)". TRUST requires the owner's own words in the project thread, with the shared-token reason. SITE-STAGING L187 nit (F4-13). |
| F3-06 RULESET preconditions | Fixed | **Yes.** RULESET requires the AC04 restage and merge-base guide binding first. |
| F3-07 build-twice | REPRO gate | **Yes as a mapping;** it amends the AC (F4-10). |
| F3-08 / E3-04 diagram and examples | Fixed | **Partly.** The diagram now covers unknown inputs and the Change admission sentence is right, but the new test-selection sentence is wrong (F4-04). |
| F3-09 member fixtures | Fixed | **Yes** as unit asserts: one sample per listed pattern, with `tools/quality/**` covered by the existing oracle asserts. They are not route fixtures, which is acceptable. |
| F3-10 R19 | Open | **Still unmapped in the policy** (F4-12). |
| F3-11 AC02/AC04 gates | Open | Acceptable for now. Add F4-11. |
| F2-01 guide record | "closed by `workflow-guide-evidence.json`" | **False** (F4-01). |

## 5. Policy `automated_scope` check (r4 run)

- AC01:
  - ROUTE covers the route table and precedence, each pattern, the manifest, validation, the failed report for a missing comparison, the owner summary (`stagingDecision`) and real-Git endpoint binding: **accurate**, except that "closure" means direct requires only (F4-08).
  - OUTPUT statically asserts permissions, no secrets or environment, `persist-credentials`, `timeout 780`, the summary pipe, the timed-out reason and the `failed` CLI: **accurate**.
  - The open items are correctly named for REPRO and CI-RUN.
- AC02: "Not implemented" is **accurate**.
- AC03: the targets (now also the owner trigger and not-skipped), merge-base, no `reviewed_sha`, record binding, older controller and owner merge all have executing tests: **accurate**. The VIOLATION sentence is accurate.
- AC04: **accurate**. The preconditions are now on RULESET.
- AC05: "Pending the owner's rights decision" is **stale** after the maintainer decision (F4-06).
- AC06: "backed by the workflow guide record" is **currently false**, and Navigation fails (F4-01). The R19 count is unmentioned (F4-12).

## 6. AC05: what the text and gates must say for "automatic plus an Approve button"

A source constraint the author must resolve: `site-production.yml` today puts `environment: production` on `authorization` (L64) and `recovery` (L360). These jobs serve the manual publish, rollback and recover paths, which R03 says stay unchanged. A required reviewer on `production` would make rollback and recover wait for Approve too. AC05 must either accept that explicitly, or put automatic publishing behind its own environment (for example `production-release` with the publish secrets) and leave recovery's environment unchanged.

Proposed AC05 pass condition (replaces the "pending the owner decision" text and options a/b/c; dated decision 2026-11-28):

1. **Trigger, with no manual dispatch.** These start the existing freeze (`site-release-candidate.yml`) and the `site-production.yml` publish path automatically:
   - a successful `site-staging-merge` run for a normal merge into main whose merge tree equals the accepted staging candidate;
   - a successful AC04 main restage.

   Nothing starts for a repository-route merge, for a merge whose staging was waived because the output was equal (rows 4 and 5), after a failed owner-merge (AC03 violation) check, or after a failed restage.
2. **One owner action: Approve.** The job that holds production publish credentials declares a GitHub environment whose protection rules are:
   - one required reviewer, the owner;
   - self-review allowed, because the owner is the merge actor;
   - no wait timer;
   - deployment branches limited to `main`;
   - no administrator bypass.

   Every earlier job (freeze, rights check, tag derivation, plan) runs before the approval and holds no production secret. The run summary shown at approval states the main SHA, tree, frozen candidate run, tag and rights digest in plain words.
3. **No other per-release manual step.** No dispatch, comment, variable change or rights record is required per release.
   - The rights acceptance for the edition is the owner's environment approval of that run. The run binds it to the computed `inventoryDigest`, and the deployment-review record (reviewer login, run id and attempt, timestamp) is the retained acceptance. This resolves D01 without a commit-independent digest. It amends SITE-RIGHTS and the issue's rights exclusion, which must be stated as a dated scope decision.
   - Alternatively, option (b): a carried-forward coverage digest, where a changed digest stops the run as `blocked: rights decision required` before the approval request is created.
   - Either way, state which one applies.
4. **Rejection and supersession.**
   - A rejected or expired approval publishes nothing and leaves a visible status. Nothing retries it.
   - A newer accepted merge supersedes an older pending run: a single production concurrency group without cancel-in-progress for started deploys. The publish job re-checks that its main SHA is still main HEAD, or is an ancestor whose tree equals HEAD, so that it never publishes older bytes after approval.
   - A started deploy, rollback or recovery always completes.
5. **Kept checks.** Archive identity, recovery and live acceptance are unchanged. A failed live check runs the existing recovery. The first canonical publication (migration capsule) stays outside the automatic route. The tag is the next unused `prod-YYYY-MM-DD.N` in UTC and is never reused. The owner-actor check is replaced by the AC03 predicate.
6. **Switch.** If `SITE_PRODUCTION_AUTO_ENABLED` is kept, it is a one-time owner setup or kill switch (absent means off), not a per-release step. Otherwise drop it, because the environment approval is the control. Say which.
7. **Trust.** Agents never approve, reject or review pending deployments. Add this to AGENTS and CONTRIBUTING beside "never merge". An approval made with the owner's token is indistinguishable from the owner's, so the TRUST gate must cover approvals as well as merges.

Proposed policy changes:
- **AC05 intent:** "After an accepted merge or restage, production starts automatically and waits only for the owner's Approve on the protected production environment; nothing else is manual."
- **AC05 `automated_scope` (when implemented):** planner tests for:
  - a repository-route or waived-output merge (no run);
  - an AC03 violation (no run);
  - a restage then publish;
  - main advancing after approval (no older bytes);
  - tag derivation (UTC, retry);
  - a rights digest mismatch, under option (b).

  Add a static check that the only job holding publish secrets declares the approval environment, that no earlier job holds secrets, and that no trigger path skips the environment.
- **Replace OWNER** with ENV-PROTECTION: "Owner configures the production approval environment (required reviewer = owner, self-review allowed, main only, no admin bypass, no wait timer) and records the settings." Add FIRST-RELEASE: "One observed automatic run after a real accepted merge reaches the waiting state with no dispatch, the owner approves, and the live verification passes. Record the run, the approval record and the release tag."
- **Extend TRUST** to "merge and deployment approval".
- **Keep REVIEW.**

## 7. Short-form record and the RI bound: judgment

- The short-form record does not satisfy AGENTS step 10, REVIEW-TEMPLATE or CONTRIBUTING's "record separate role/execution, launch parameters, prompt/packet identities … preserve first conclusions". It is an author's digest, not the roles' results, and it contains two false statements (F4-03, F4-01).
- The bound does not justify dropping the evidence: commit-pinned links to the byte-identical first results at `06289f6e` cost no tree bytes and satisfy "exact file/section link".
- The bound itself (an 18 KB hash margin, and a 218-byte per-file text margin on `secrets-reviewed.json`) is a separate, imminent repository-wide problem for the owner (F4-07).

## 8. Trace (intent → AC → check or gate → observed)

| Intent | AC | Check / gate | Observed at 5503e527 |
| --- | --- | --- | --- |
| Staging only when output changes; fail closed on a missing comparison | AC01 | ROUTE, OUTPUT; REVIEW, CI-RUN, REPRO | local pass; hosted not observed |
| Automatic Change admission; the owner merge is the trust decision | AC03 | ADMISSION; REVIEW, CI-RUN, CONTROL, TRUST, VIOLATION | local pass |
| No manual staging trigger | AC02 | later | — |
| `strict` off and restage | AC04 | RULESET (with preconditions) | later |
| Automatic production plus Approve | AC05 | OWNER (stale; section 6) | later; decision unrecorded |
| Guides accurate | AC06 | BASIC, RI-CI, STYLE; REVIEW and guide record | automated pass; **guide-review exit 1** |

## 9. Next gate

Before Ready, with no owner action needed:
1. Fix F4-04, then the guide review and record (F4-01).
2. Rewrite the record with commit-pinned first-result links and template fields (F4-03).
3. Refresh the PR body and the issue anchor, and record the AC05 decision (F4-02, F4-06).
4. Optionally make the text-only fixes F4-05 and F4-08 to F4-13.

Then run a fresh narrow Requirements delta over the record, policy, guide and issue text.

Owner gates, which do not block Ready: TRUST, CONTROL, RULESET, OWNER or ENV-PROTECTION, and the CI-RUN, REPRO and VIOLATION observations after merge. The RI capacity decision (F4-07) is separate.
