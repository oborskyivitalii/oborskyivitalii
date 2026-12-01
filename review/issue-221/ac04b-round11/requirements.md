# Issue 221 AC04 part 2 (PR 241): Requirements & Acceptance review, round 11 (delta)

## Identity, workspace and sources

- **Role:** Requirements & Acceptance Reviewer. This is a fresh, independent, non-author run under `agents/reviewers/README.md` and `agents/reviewers/requirements-acceptance.md`, as both exist at the candidate.
- **Launch:** I cannot see my own launch parameters (fork or isolation). My context holds only the launch message, not the author's conversation.
- **Candidate:** PR 241. REST confirms it is still Draft: `draft: true`, head `496a053d50ae1bcc18bfc953331af79b8eb171e6`.
- **Delta reviewed:** `d13c10fe..496a053d`. The commits are:
  - 74c7fe76: narrows the Color rendition inputs;
  - f385d39c: keeps the AC04 `automated_scope` within the 4000-character bound;
  - f56a361b, 7d839ba2, 2c66395a and 496a053d: RI refresh and rebuilds;
  - 5ff6d4fb and 81cff16c: rebind the guide review record.
- **Workspace:** `/tmp/r11/req-clone`, made with `git clone --no-local` and detached at 496a053d.
  - I added untracked symlinks to the quality and publishing toolchain `node_modules`.
  - I fetched GitHub `main` read-only into the clone as `refs/remotes/gh/main` (26afbf03), to measure the history.
  - I ran some mutation probes as temporary edits in the clone and reverted each one with `git checkout`. The clone's tracked tree is clean.
  - I modified, committed, pushed or posted nothing. I only read the source checkout.
- **Sources read:**
  - issue 221 comments, through REST (read only). There is no owner comment after round 9 at 19:13Z.
  - the PR 241 body and draft state, through REST;
  - review-thread state, through the ccr endpoint (GET only);
  - Codex comments 4759585369 and 4759585357;
  - `.github/acceptance/issue-221.json`;
  - the plan `review/issue-221/2026-12-01-ac04-drift-plan.md`;
  - `guides/SITE-STAGING.md`;
  - `review/issue-221/workflow-guide-evidence.json`;
  - `tools/quality/test-profiles.json`, for how the new test is selected;
  - the delta's code and tests;
  - my previous-round report `/tmp/r10b/requirements.md`.
- **Not read:**
  - `review/issue-221/2026-12-01-ac04b-review-rounds.md`. Rounds 10 and 10b are not recorded in it yet, which is expected.
  - No other file under `/tmp/r10`, `/tmp/r10b` or `/tmp/r11`, and no peer reports.

## Verdict

**No requirement defect blocks. The PR is ready to leave Draft once the planned record update lands. Counts: 0 blocking, 0 major, 3 minor, 3 nits.**

- **R10b-M1 is resolved by narrowing.** The rendition input list went from 110 files to 21.
  - A real traced rendition test pins the list.
  - The plan records why the narrower list is enough, with a measured rate.
  - Over main's first parents since 2026-09-01, the narrowed list adds restages beyond D-7 on about 8 of 132 commits. The old list did so on about three quarters of commits. D-7 ("keep equal-output merges quiet") holds again in the normal case.
- **The guarantee holds at this head.** Reused staging evidence matches M's Color rendition:
  - the list covers every file the rendition runs or reads;
  - a failure to list the inputs, or a git failure, counts as different and causes a restage.
- **Three items must land before leaving Draft.** Two are carried over: the stale PR body (R10b-m1) and the undisposed Codex threads (R10b-m2). Both are expected to land with the round record. The third is new:
  - **R11-m1:** the oracle has a narrow blind spot, and the guide states the test's power slightly too strongly. It affects only future changes, not this head.
- **Nothing regressed** in trust, production or publication.

## Closure of earlier findings

| ID | Status | Evidence |
| --- | --- | --- |
| R10b-M1 (the transitive closure makes most equal-output merges restage) | **Resolved (treatment b: narrowed and justified)** | `main-restage.cjs:41-47` and `:50-80`: the list is now the modules the rendition runs plus their load-time children, taken in a fresh node process, plus the effect inputs, `site/retained/manifest.json` and `tools/staging/review-flow.cjs`. I computed 21 files, which matches the plan (`:616`). `tools/quality/test-profiles.json`, `main-restage.cjs`, `admission.cjs`, `staging-policy.cjs` and `build_site_previews.cjs` are now excluded (test `main-restage.test.cjs:2643-2652`). My measurement of main since 2026-09-01: 32 of 132 commits touch the list, 8 of them touch no `site/` file, and 5 of those 8 touch only `review-flow.cjs`. The plan says 33, 8 and 6 (see R11-n2). |
| R10b-m1 (the PR body's owner lists are stale) | **Open, minor (expected with the record)** | At head 496a053d the PR body still has the old wording. Line 32 lists the RESIDUAL restages beyond D-7 as "(bootstrap, evidence lifetime, chain bound, direct push)", without the rendition-input or listing/git-failure restages. Line 15 still says production falls back only on the two typed errors, and does not mention the trust-free fallback for content-baseline reuse. The test counts are stale too ("main-restage (67)"; the suite now has more). |
| R10b-m2 (Codex threads unresolved, with no reply) | **Open, minor (expected with the record)** | `GET pulls/241/ccr/review_threads` returns four threads, all `resolved: false`. The launch message says the replies will be posted with the record. |
| R10-n1 (the AC04 `automated_scope` omits the trust-free reuse and the rendition rule) | **Closed as disclosed** | 74c7fe76 added the clause. f385d39c removed it again because the scope grew from 3928 to 4263 characters, past the runner's 4000-character bound (I measured both lengths). The plan's deviation list carries both items instead (`plan:612-628`). That is an acceptable place given the hard bound. |
| R10b-n1 (plan §1 does not mention the rendition condition) | **Closed** | The deviation now says "staged-head and carried reuse (§1) also require identical rendition inputs" (`plan:613-614`). §1 itself is unchanged, which fits the plan's own deviation convention. |
| R10b-n2 (a closure error fails the decide job instead of counting as different) | **Resolved** | `main-restage.cjs:87-97`: a listing failure is caught and returns false, so the decision restages without running git. Test `main-restage.test.cjs:2661-2667`. The guide states this at `SITE-STAGING.md:763-764`. |
| Codex 4759585357 (rendition inputs) and 4759585369 (trust-free reuse) | **Fixed in code.** The threads are not yet disposed (R10b-m2). | The rendition check is now narrowed, as described above. The trust-free fallback is unchanged since round 10. |

## The two questions: guarantee and D-7

**Guarantee: does reused staging evidence match M's Color rendition?**

- **Static coverage at this head is complete.** `node_modules` is not involved: the rendition modules load no package, which I checked through the require cache.
- **The trace test passes**, and four mutation probes showed it detects new dependencies:
  - a lazy JSON require inside `color.build`: detected;
  - dropping `review-flow.cjs` from the list: detected;
  - a lazily loaded, top-level-only `.cjs` module: detected;
  - a lazy require of a release module whose functions run: detected.
- **A dependency-graph change is caught at the moment it is made.** Adding a dependency requires editing a listed importer. Because the list is taken from the controller checkout, the diff over that list also covers files that exist at only one of the two commits.
- **The decision fails closed.** A listing failure, a non-zero git exit or a null git status all count as different (`main-restage.cjs:87-97`, test `:2654-2667`).
- **The listing also gates carried.** `const rendition = plain && …` (`:728`) only skips the git call when the plain output already differs, and it keeps the `renditionDiffers` cause wording.

**D-7: are equal-output tooling merges kept quiet?**

- Mostly, yes. Quality and release tooling outside the rendition graph is no longer listed.
- The remaining exceptions are:
  - `review-flow.cjs`, which is listed as a whole file: 5 or 6 of 132 commits;
  - `tools/quality/artifact.cjs`, `budgets.json` and `html-budget.cjs`.
- The plan discloses all of these with numbers. The guide's categorical wording is slightly too strong (R11-n1).

## Findings

### R11-m1 (minor, oracle limit and slight overclaim): values read from review-flow's load-time dependencies escape the trace test

**Evidence:**
- The trace test clears `seen` after `require('./tools/staging/review-flow.cjs')` (`main-restage.test.cjs:2714`).
- It counts coverage only for named functions that ran (`:2739`).
- It notes that review-flow's load-time imports are "not the rendition" (`:2743`).
- `renditionInputs()` does not walk the children of `review-flow.cjs`. That file is listed as a plain file (`main-restage.cjs:47`).

**Mechanism.** Suppose a future rendition change reads a value from a module that review-flow has already loaded, without calling one of its named functions. Examples are `tools/staging/package.cjs`, `hosted.cjs`, `tools/quality/serve.cjs` or `site/content/catalog.json`. The file read happened before the clear, and coverage sees no named function. Then:
- the list omits the module;
- the test passes;
- a later merge that changes only that module would reuse staged-head or carried evidence whose rendition differs from M's.

I confirmed this with two probes in `color.build`: reading `Object.keys(require('./package.cjs'))`, and reading `require('../../site/content/catalog.json')`. The test passed in both cases. The same blind spot covers code that runs only inside anonymous functions.

**Scope.**
- No such use exists at this head, so the guarantee holds now. The risk is a future silent gap in a fail-closed design.
- The edit that introduces such a use changes a listed file (`color.cjs`). That one merge restages; only later merges could wrongly reuse evidence.
- The guide sentence "fails when it runs or reads a file outside this list" (`SITE-STAGING.md:759-761`) states the test's power slightly too strongly.

**AC impact:** D-1/D-2 (staged-head and carried bind the rendition that M delivers); the owner-facing guide.

**Treatment (any one is enough):**
- Run the traced rendition in a process that loads review-flow without clearing the reads first, and subtract only a fixed allowlist of the startup files. Or walk `review-flow.cjs`'s load-time children into the list.
- Or count module-level execution (the anonymous wrapper ranges) for modules first required after the clear.
- Or narrow the guide sentence: "fails when it runs a named function in, or newly reads, a file outside this list (modules review-flow loads at startup are not traced)". Also record the limit in the plan deviation.

### R10b-m1 (minor, carried over): the PR body is stale

See the closure table. Before leaving Draft, update:
- the RESIDUAL list in "Known open items": add the rendition-input restages (21 files including `review-flow.cjs`, with the plan's rate) and the listing/git-failure restage;
- a clause on the trust-free content-baseline fallback;
- the test counts.

### R10b-m2 (minor, carried over): the Codex threads 4759585357 and 4759585369 are not disposed

Before leaving Draft:
- reply on each thread with the fixing commits: bbcb7fcf and 3bc8b4bb, plus 74c7fe76 for the rendition thread;
- name the tests;
- resolve both threads, or link the round-10/10b record.

The launch message says this is planned.

### R11-n1 (nit): the guide says "a quality or release tooling merge with equal output is still carried", which is too broad

**Evidence:**
- `SITE-STAGING.md:758-759`.
- Three quality files are in the list: `tools/quality/artifact.cjs`, `tools/quality/budgets.json` and `tools/quality/html-budget.cjs`. Commit f97a4fa2 on main, for example, touches no `site/` file and would restage.

**Treatment:** say "most quality or release tooling merges", or name the listed quality files.

### R11-n2 (nit): the plan's history figures do not reproduce exactly

**Evidence:**
- `plan:619-621` says "33 of 132 commits touch the list, and 8 of those touch no `site/` file (6 of the 8 only through `tools/staging/review-flow.cjs`)".
- On `gh/main` 26afbf03, using `git rev-list --first-parent --since=2026-09-01` and `diff-tree -m --first-parent` against the 21-file list, I get 32, 8 and 5. The extra commits are c4ed3dad (`artifact.cjs` plus `review-flow.cjs`) and 1490f7d9 (`budgets.json`, `color.cjs` and `review-flow.cjs`).
- The difference is probably the counting method. It does not change the conclusion.

**Treatment:** state the counting method, or correct the figures.

### R11-n3 (nit): the pr-targeted profile does not select the trace test for a change to a rendition module

**Evidence:**
- The `test-profiles.json` row for `tests/main-restage.test.cjs` lists these inputs: `tools/staging/**`, `staging-policy.cjs`, `artifact.cjs`, `delivery-git.cjs`, `output-digest.cjs` and `.github/workflows/**`.
- It does not list `tools/site/**`, `site/effects/**` or `site/engine/article-tags.cjs`.
- The staging profile runs all permanent JavaScript, both in Color review and in the main restage. So the oracle still runs before an owner-staged merge, but the PR profile gives no early signal.

**Treatment:** optionally add the rendition modules to the row's inputs. Otherwise leave it as is.

## Intent and AC trace (delta)

| Intent / decision | Check or gate | Observed |
| --- | --- | --- |
| D-1/D-2: staged-head and carried bind the rendition M delivers | `renditionInputs` and `sameRendition` (`main-restage.cjs:41-97`); tests `main-restage.test.cjs:2627-2750` | Pass at this head. The oracle has a future blind spot (R11-m1) |
| D-7: equal-output merges stay quiet | Narrowed list; history measurement | Restored for the common case: about 8 of 132 extra restages, disclosed in the plan |
| AC04: each restage names its cause; failures fail closed | `:87-97`, `:728`; tests `:2654-2667`, `:1767-1775` | Pass. Carried compares L with M (test added) |
| RESIDUAL gate completeness | `issue-221.json:150` | Names `review-flow.cjs`, the runtime modules and the listing/git failure. The scale is only in the plan, which is acceptable now that it is small |
| DRIFT-RUN gate | `issue-221.json:114` | Unchanged and still accurate ("unless its Color rendition inputs differ") |
| AC04 `automated_scope` within the runner bound | `issue-221.json` criteria[3]: 3928 characters | Pass. The omitted clauses are in the plan (R10-n1 closed) |
| Guide review record | `check_ri_ci.py guide-review` (base 26afbf03, head 496a053d) | `reviewed-updated`, `scope_sha256` fb92c79e… matches the receipt. `reviewer_execution` does not claim rounds 10 or 10b, which is correct |
| Owner-facing status | PR body; Codex threads | Stale or undisposed (R10b-m1, R10b-m2) |

## Checks I ran (Node v22.23.5, in `/tmp/r11/req-clone` at 496a053d)

| Check | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs tests/prototype-admission.test.cjs tests/content-baseline.test.cjs` | 102 of 102 pass |
| `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 8 of 8 pass |
| `check_ri_ci.py verify` | Pass |
| `check_ri_ci.py guide-review` | `reviewed-updated`; the scope matches the receipt |
| `renditionInputs()` | 21 files, no `node_modules` |
| Mutation probes M1-M7 on the trace test | M1, M2, M4 and M6 detected. M3 is benign: a cached module with nothing used. M5 and M7 not detected (R11-m1). All probes reverted |
| History rate on `gh/main` since 2026-09-01 | 32 of 132 touch the list; 8 of them have no `site/` change; 5 of those 8 touch only `review-flow.cjs` |

## Limits

- I ran no live workflows, so DRIFT-RUN is not observed.
- The history rate is a proxy:
  - it uses the current list for past commits;
  - it treats any `site/` change as changing the output.
- The mutation probes were targeted, not exhaustive.
- I did not check whether the PR-side Color staging runs the same `review-flow.cjs` revision as `H`. That is for Code review.

## Open items and next gate

- **Before leaving Draft:**
  - R10b-m1: update the PR body;
  - R10b-m2: reply to and resolve the Codex threads;
  - R11-m1: close the oracle gap or narrow the guide sentence;
  - record rounds 10 and 10b.
- **Optional:** R11-n1, R11-n2, R11-n3.
- **Unchanged for the owner at AC04 closure:**
  - RESIDUAL: m-8; the equal-output restages beyond D-7, including the rendition class; the refused identical-tree limitation;
  - then RULESET and DRIFT-RUN.
