# Requirements & Acceptance delta review: issue #221 (revised ACs)

## 1. Verdict, identities and limits

**Verdict: CHANGES REQUIRED.** The revision resolves most of R01–R21 as written. Nine new defects (D01–D09) remain, three of them blocking:

- **D01 blocks AC05.** The proposed rights predicate cannot pass on any new merge, because the rights inventory digest is bound to the source commit.
- **D02 blocks AC01.** AC01 contradicts its own PR #220 fixture.
- **D03 is major for AC01.** The controller and oracle path lists leave out real publishing and oracle files.

AC01–AC03 can be built independently of AC05 once D02–D06 are fixed in the AC text. AC04 is coupled to AC05 through the restage-to-production handoff (D07). AC06 can be built for the staging, admission and ruleset guides, but its SITE-PRODUCTION and SITE-RELEASE-GATES parts wait on the AC05 decision.

| Item | Identity |
| --- | --- |
| Original issue | `/tmp/issue-221-body.md` sha256 `47764e00…98b0` (verified) |
| Revised issue | `/tmp/issue-221-v2-live.md` sha256 `efcd4451…0acc` (verified) |
| Prior preflight (review subject) | `/tmp/review-out/requirements-preflight.md` sha256 `7f45fa58…fe9` |
| Base | `/tmp/rev-base` HEAD `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9` (verified). This is the merge of PR #220; its parents are `8886647e` and `82c845e0` |
| Common contract / role prompt | Git blobs `68796daa…` and `3e6330fc…` (verified, unchanged from the preflight) |
| Launch | The caller describes a fresh launch with no inherited conversation. I saw no author history and cannot verify the runner's memory injection. I read only the supplied packet and the repository sources. |

Limits:
- Read-only review. I ran no tests and no workflows.
- I did not observe the live ruleset, environment protection, repository variables, collaborators or bypass actors, the App configuration, or GitHub docs.
- The `workflow_run` and concurrency semantics below are documented GitHub behaviour, stated from knowledge and not observed here.
- I ran the classifier only for single paths (`classify()`); I did not run the full `selection()`.

## 2. Status of R01–R21

| ID | Status | Evidence / residual |
| --- | --- | --- |
| R01 | **Partially resolved; superseded by D01** | AC05 adds the `inventoryDigest` equality and the `blocked: rights decision required` stop. The predicate is well-formed but in practice can never pass (D01). It also does not say where an "existing owner-accepted rights record" lives: today it is the `release_evidence` dispatch input (`site-production.yml:22-23`). |
| R02 | Resolved in text (pending owner) | It names the freeze (`site-release-candidate.yml`), the next-unused `prod-YYYY-MM-DD.N` tag (not reused on retry) and the `merged_by` predicate. Residuals: the tag's date timezone is unspecified (UTC?). The trigger wording "site-staging-merge on main" needs care: `site-staging-merge.yml` runs on `pull_request: closed`, so a `workflow_run` branch filter matches the PR head branch, not main. Restaging is not covered (D07). |
| R03 | Resolved | A distinct `SITE_PRODUCTION_AUTO_ENABLED` (absent means off) gates only the automatic trigger; manual paths are unchanged; the migration capsule is excluded. |
| R04 | Resolved in text | Covered: the default-branch definition, controllers at main, secretless build, bytes only from that job's artifact, a static policy check, and owner review of the environment branch policy. The required-check mechanism is missing (D05). |
| R05 | **Partially resolved** | Covered: `merged_by == owner`, auto-merge never used, no bypass, and an AGENTS/CONTRIBUTING rule. Residuals: (a) "no bypass actor for production" mixes up two things, since bypass actors belong to the `protect-main` ruleset; (b) nothing says what a postmerge violation does (control code is already authoritative on main); (c) `merged_by` cannot tell the owner from an agent using the owner's token (D06). |
| R06 | Mostly resolved | Covered: a secretless, write-free job, the same pinned toolchain, an untrusted head digest that can only waive staging, and a 10-minute "target". Residuals: "non-reproducible build" is listed as an outcome but no detection method is named (e.g. build twice); "target" is not a pass bound (D09). |
| R07 | Resolved | One canonical digest: a sorted `path<TAB>sha256` manifest of the staging-mode public root, fixed env, no baseline, from a named producer. `artifact.json` and `rights.json` sit outside `public/` (`SITE-RIGHTS.md:71-73`), so commit identity appears not to enter the public root. This is unverified, and D09 asks for a check. |
| R08 | **Partially resolved; see D03** | Oracle and controller clauses were added, but the lists are incomplete, and "browser and staging test files" and "hosted profiles" are not given as paths. |
| R09 | **Partially resolved; see D07, D08** | Strict off, a visible status and automatic restaging are specified. Two gaps: the repository-route predicate behind main conflicts with today's `verifyMerge`, and base drift still invalidates the AC01 equality. |
| R10 | **Partially resolved; see D04** | 14 manual-diagnostic rows verified (`grep -c` gives 14; 135 rows; 3,130 lines). Five other retained-history rows would still be dropped. |
| R11 | **Partially resolved; see D04b** | Deploy-safe cancellation and per-PR authentication were added. "Runs across PRs queue" cannot be built with one native concurrency group. |
| R12 | **Open; infeasible as written; see D04c** | An in-tree `review/issue-N/` record cannot name its own head SHA. |
| R13 | Resolved | Authoritative consumers are named; `delivery-observation.yml` stays non-authoritative. |
| R14 | Resolved | "keeps the route the existing selector chooses, website or content". |
| R15 | **Resolved in form; contradicted, see D02** | The PR #220 fixture is listed, but the AC01 rules route it to website. |
| R16 | **Partially resolved; see D03** | The list is given, but it leaves out `LICENSING.md`, the rights-manifest provenance set (D07 rule), `site/publication-evidence/**` and `tools/release/rights*.cjs`. "Unknown member fails closed" cannot help with a fixed list. |
| R17 | Resolved | PR author is the owner, head repo equals base repo, Ready and non-Draft. The suggested pusher-identity clause was not adopted. That is acceptable because staging grants no publication. |
| R18 | Resolved as an owner gate | Recorded as an owner decision plus the observed `production` protection. |
| R19 | Mostly resolved | Before/after counts at exact SHAs. "Numbered owner step" still has no counting rule (e.g. ordered-list items that name an owner action). |
| R20 | Resolved | The four-roles statement is given at issue level and repeated in each AC gate. |
| R21 | Resolved | "New triggers and exemptions take effect only from main after merge." |

## 3. New findings

| ID | Sev | AC | Evidence | Failure mechanism | Treatment |
| --- | --- | --- | --- | --- | --- |
| D01 | **Blocking (AC05)** | AC05 rights | `guides/SITE-RIGHTS.md:62-64`: "`rights.json` binds source commit/tree, candidate commit and public artifact digest. `inventoryDigest` hashes the report"; `SITE-RIGHTS.md:91-92`: acceptance must "reference the same source/artifact" | Every new merge commit gives a new `inventoryDigest`. An *existing* owner record cannot equal it, so every automatic run stops at `blocked: rights decision required`. Automatic production then never publishes without a fresh owner rights action, and the goal is not met. Changing the digest to be commit-independent would change rights semantics, which the issue excludes. | The owner must choose one: (a) accept that a per-edition rights acceptance stays a manual owner step, and change the AC05 goal and guides to "automatic after the owner records the rights acceptance for that edition" (e.g. a committed record or a comment that the planner reads); (b) authorize a separate, commit-independent rights-coverage digest (amend the Exclusions and SITE-RIGHTS); or (c) drop AC05. In every case, name where the record is stored and how its owner provenance is verified. |
| D02 | **Blocking (AC01)** | AC01 | PR #220 paths (base merge `8886647e..82c845e0`) include `guides/DEV-ENVIRONMENT.md`, `guides/README.md`, `guides/REPOSITORY-WORKFLOW.md` and `.gitignore`; `classify()` returns **D10:website** for each (checked). AC01: "unknown … path keeps the route the existing selector chooses". PR #220 also adds a `test-profiles.json` row with `"profiles": ["pr-targeted","staging","production"]` and changes `tools/quality/serve.cjs`. | Read literally, AC01 sends PR #220 to the website route, yet the AC requires the PR #220 fixture to select the repository route. The goal "guides outside D01 fall to D10" (original findings) has no AC that fixes it. If "hosted profiles" means rows tagged `staging`/`production`, PR #220 also changes the oracle. | Add a rule: when the output digests are equal, D10 paths outside `site/` and outside the controller and oracle sets (e.g. `guides/**` except named workflow guides, dotfiles) are waived, or gain an explicit repository disposition. Define "hosted profiles" exactly (the `hosted_profiles` object vs rows whose `profiles` intersect `staging`/`production`/`preview`). Then confirm the PR #220 fixture's expected route, or change the fixture's expectation. |
| D03 | Major | AC01 (R08, R16) | Real files missing from the lists: `.github/workflows/site-pages-migration.yml` (publishing, group `author-pages-publication`, has an environment); `.github/actions/{browser-archive,publication-media}` (used by staging, freeze and production); `tools/release/**` (`staging-policy.cjs`, `live.cjs`, `rights.cjs`, `rights-record.cjs`); `tools/pages/**`; `.github/workflows/browser-archives.yml` and `tools/quality/browser-archives.json`; `tools/quality/toolchain/{package.json,package-lock.json}` (pins `playwright 1.63.0`); the hosted-gate implementations in `tools/quality/` (`hosted.cjs`, `staging-gate.cjs`, `functional.cjs`, `color-browser.cjs`, `lighthouse.cjs`, `motion.cjs`, …); `LICENSING.md` (a legal source in `rights-record.cjs:9`, not matched by `LICENSE*`); `site/publication-evidence/**`; `site/output-lock.json`. Globs checked: `site-staging*.yml` matches `site-staging.yml` and `site-staging-merge.yml`; `site-release-*.yml` matches `site-release-candidate.yml` and `site-release-checks.yml`; the rest exist. | With equal output, a change to the production publisher, the release controllers, the pinned browser or the hosted gate code would skip the staging that exercises it. This is the R08 overreach again. | Replace the hand lists with base-owned, enumerated predicates: the existing D06/D07/D08 rules for rights, plus a named "staging/publishing controller" and "hosted oracle" path set kept in one registry (e.g. in `test-profiles.json` or the routing policy), with a fixture per member. Include everything above. Any `.github/workflows/*.yml` not explicitly classified repository-only fails closed. |
| D04 | Major | AC04, AC02, AC03 | (a) Retained-history rows beyond the 14: `tests/ribbons.test.cjs` ("retired … retained for explicit historical comparisons"); `tests/test_issue31_acceptance.py` and `test_issue33_acceptance.py` ("preserve accepted source-pinned evidence"); `content-migration.test.cjs` and `phase-checkpoint.test.cjs` ("fixed issue58 R2 checkpoint … preserve as migration evidence"). (b) `site-color-review.yml:18-28` uses one global group `site-pr-staging`. (c) In-tree evidence today binds by `scope_sha256` (`review/issue-219/workflow-guide-evidence.json`), not by head SHA. | (a) The "consumed" definition drops five rows whose accepted dispositions say keep, which reverses decisions with no decision. (b) GitHub concurrency keeps one running and one pending run per group, and a newer pending run cancels the older one. "Runs across PRs queue" is therefore not achievable with that group. (c) A committed record cannot name the commit that contains it (hash cycle), so AC03's guide-binding cannot be built as written. | (a) Add "documented retained historical/migration evidence" to "consumed", or require a per-row reason for those five. (b) Specify the queue: per-PR groups plus a serialized deploy job (a separate global group only around deploy, with a stale-head re-check), or explicit "latest pending wins" semantics with a test. (c) Bind the guide review to the guide-scope digest (`check_ri_ci.py guide-scope`) and the head tree, or to a record whose own commit is exempt from the scope. Test: a scope change after review means fail. |
| D05 | Major | AC02 | `Staging admission` is the `pr-admission` job of a `pull_request` run (`site-color-review.yml:33-37`). A `workflow_run` job's own check runs attach to the default-branch SHA. | "Resolves from that run without … a PR-body edit" has no mechanism. Nothing re-runs `pr-admission` after the `workflow_run` staging completes, and a check posted from `workflow_run` lands on main's SHA. Also, the `pull_request` YAML is head-controlled, so `pr-admission` on its own is not protected-base. | State the mechanism: the default-branch run posts a `Staging admission` check run or status on the exact PR head through the Checks API (`checks: write`), and the ruleset binds the required context to the expected integration. Alternatively, have the automatic Change admission verify staging. Add a test: a check posted for a stale head is ignored. |
| D06 | Major (security) | AC03, AC05, Assumption 1 | Agent sessions use GitHub tools that include `merge_pull_request` and `enable_pr_auto_merge`. The live credential identity was not observed. | If agents act with the owner's token, `merged_by == owner` holds for an agent merge, so the trust decision is enforced only by the AGENTS rule. AC03 also gives no consequence for a postmerge violation: with AC05 off, nothing happens, and merged control changes are already authoritative. | Record as an explicit owner-accepted residual risk, or require a technical distinction (agent-only token or identity that is not a merge actor; ruleset restricting merge to the owner; reject merges with `auto_merge` set; the planner checks the PR timeline for an `auto_merge_enabled` event). Define the violation outcome: no automatic production, a visible status on the PR and issue, and a mandatory restage or review. Add a list of writers and bypass actors to the AC04 owner gate. |
| D07 | Major | AC04 ↔ AC05 | AC04: on mismatch "automatically stages main's merged tree … Production can only follow that new staging". AC05 triggers only on a successful `site-staging-merge`. The staging state is PR-based (`verifyPR`, PR number), and AC02 authenticates candidates "by head, base and attempt". | After a website PR merges behind main, `site-staging-merge` fails and main is restaged. No AC defines what starts production after that restage, or how a candidate with no PR is identified. The result is either a permanent manual step or an undefined trigger. Main can also advance during the restage. | Define a main-restage candidate identity (main SHA, tree, attempt) and an AC05 trigger on a successful restage whose tree still equals main HEAD. Supersede the restage when main advances. Fixtures: restage then publish; main advances during restage. |
| D08 | Minor/Major | AC04, AC01 | `site-staging-merge.yml` selects only when `parents.length===3` (a true merge commit) and `verifyMerge` (`admission.cjs:207-220`) requires head tree == merge tree **for every route**. | "A repository-route merge behind main needs no restaging" needs a new postmerge predicate, and the AC does not give one. Base drift can also make an output-equal PR change the output once combined with a newer main (R09 residual). Squash or rebase merges fall to the website path. | Specify the repository-route postmerge check: re-run the AC01 selection and digest at merge vs first parent; if output differs, restage. Specify that only merge commits are allowed, or handle squash. Add fixtures. |
| D09 | Minor | AC01, AC02, AC05 | `pr-admission` and `site-staging-merge` jobs have a 5-minute timeout. AC01 says "target: under 10 minutes". | "Target" is not a pass condition. A double build inside a 5-minute job may not fit, and a timeout keeps the route (safe, but the intent fails silently). Reproducibility is untested. The tag's date timezone is unspecified. | Set a measured pass bound (e.g. p95 ≤ N min over M runs at exact SHAs) and job timeouts that fit it. Require a run-twice equality fixture. Use UTC for the tag. |

Risks examined with no defect found:
- "inapplicable, never passed" and recording both digests.
- An untrusted head digest whose only effect is waiving staging. A forged waiver is caught by AC05 tree equality plus the next staging of main.
- Controller scripts checked out at main.
- The default-branch YAML for `workflow_run`. This is documented GitHub behaviour: the workflow file must exist on the default branch and runs at its latest commit, so a `staging` environment branch policy limited to main is compatible.
- Owner-only same-repo staging.
- Manual rollback and recover unchanged.
- The migration capsule excluded.
- No overreach beyond intent, apart from D03 and D04a.

## 4. AC → check / gate matrix

| Intent / AC | Planned check or owner gate | Observed now | Implementable independently of AC05? | Open |
| --- | --- | --- | --- | --- |
| No staging when output and tests unchanged: AC01 | routing fixtures (equal, byte change, rights, staging test, build failure, unknown path, PR #220); authoritative consumers at base | not implemented | Yes | D02, D03, D09 |
| No manual staging trigger: AC02 | admission tests (auto, stale before and during deploy, two PRs, non-owner, fork); static secret/head check; one real run; owner environment review | not implemented | Yes | D04b, D05 |
| No manual change admission: AC03 | issuer tests (exact or stale head, guide record); `merged_by` tests; one observed admission | not implemented | Yes; the `merged_by` consequence matters mainly for AC05 | D04c, D06 |
| Ruleset and cleanup: AC04 | merge-mismatch fixtures; `check_ri_ci verify`; RI verify; registry tests; owner ruleset edit | not implemented | Partly: strict-off and restage can be built, but the production handoff needs AC05 | D04a, D07, D08 |
| Automatic production: AC05 | planner tests; owner decision; first-run approval; `production` protection | not implemented; **owner decision pending** | n/a | D01 (blocking), D07, R02 residual |
| Fewer documented steps: AC06 | guide-review; RI verify; format; before/after counts | not implemented | Partly: SITE-STAGING, CHECK-PROFILES and REPOSITORY-WORKFLOW can proceed; SITE-PRODUCTION and RELEASE-GATES wait on AC05 | R19 counting rule |

## 5. Open owner decisions, blockers and next gate

1. **Production approval model (AC05).** The decision must address D01: is a per-edition rights acceptance kept as a manual step (a), a commit-independent coverage digest authorized (b), or AC05 dropped (c)? It must also name where the rights record is stored and the target `production` protection (R18).
2. Accept or mitigate D06: whether `merged_by == owner` can be an agent acting with the owner's token, plus the list of writers and bypass actors.
3. Re-dispose or keep the five retained-history rows (D04a).
4. The default choices announced for R05, R08, R09 and R10 stand. They have not been confirmed by the maintainer, and silence is not approval under CONTRIBUTING.

Blocking: D01 blocks AC05; D02 blocks AC01. D03–D08 should be fixed in the AC text before the affected implementation starts.

Next gate: revise the AC text for D02–D09 (AC01–AC04 can then proceed per plan), record the owner's AC05 decision, then run a fresh Requirements delta on the changed ACs.

## 6. Correction scope

Rechecked: all of AC01–AC06 against the base `2fee1a33` sources and the PR #220 path list. I reused no prior evidence. The preflight's findings were treated as subjects and re-verified (e.g. 14 rows, the line count, and the `verifyMerge` and `site-production` inputs).
