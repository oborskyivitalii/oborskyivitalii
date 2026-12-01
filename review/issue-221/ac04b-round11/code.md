# Code Review, round 11 (delta re-review): PR 241 (issue 221 AC04 part 2)

## Identity and inputs

- **Role and isolation:** Code / Artifact Reviewer, a fresh execution. I did not see the author conversation and read no peer verdicts. From earlier rounds I read only my own role's round-10b report, `/tmp/r10b/code.md`.
- **Prompts:** `agents/reviewers/README.md` and `agents/reviewers/code-review.md`, as they are at the candidate commit.
- **Candidate:** PR 241 (Draft), head `496a053d50ae1bcc18bfc953331af79b8eb171e6`.
- **Delta:** `d13c10fea62d925e6041fbfb0526f3848fdbf087..496a053d`, 8 commits, 8 files, +208/-57. The code change is 74c7fe76. The other commits rebind the guide record and rebuild repository intelligence.
- **Workspace:**
  - My own clone is `/tmp/r11/code-clone`, detached at 496a053d.
  - It has untracked symlinks to the source checkout's `tools/quality/toolchain/node_modules` and `tools/publishing/toolchain/node_modules`.
  - My scratch scripts are in `/tmp/r11/codescripts`.
- **What I did not do:** I wrote nothing to `/home/user/oborskyivitalii` and posted nothing to GitHub.

## Verdict: accept, no blockers; three Low findings and two Nits

**What the change does:**
- The narrowed list (21 files) is correct for the code at this head. Every repository file that a real rendition reads, or whose functions it runs, is in the list.
- The fresh-process `module.children` walk is deterministic.
- The embedded child script is escaped correctly.
- Fail-closed behaviour is now complete. A listing failure counts as different, and the list is computed only when the plain output is equal.
- Round-10b N1 (the list was too broad) is resolved. Over main first-parents since 2026-09-01, the list is touched by 30 of 119 commits, down from 89 of 118.
- The traced test is real. It caught 9 of the 11 dependency mutations I injected that were not on the list (control M7 aside).

**What is left:**
- The test and the list share one blind spot: a lazy use of a module that `review-flow.cjs` has already loaded. I demonstrated it (R11-1).
- The test does not run in the PR-targeted profile when the rendition modules outside `tools/staging` change (R11-2).
- The round-10b N2 race on the controller checkout is now disclosed but not fixed (R11-3).

## Checks run

| Check | Result |
| --- | --- |
| `node --test` on main-restage, prototype-admission, content-baseline, staging and review-flow tests | 143 pass, 0 fail |
| `node --test --test-name-pattern=rendition tests/main-restage.test.cjs` | 3 pass. The traced test takes about 28 s (21 to 28 s across runs) |
| ESLint, repo config, `--no-ignore --no-inline-config`, on `tools/staging/main-restage.cjs` and `tests/main-restage.test.cjs` | 0 errors, 0 warnings |
| Prettier with `tools/quality/prettier.config.json` | The JS is clean. `guides/SITE-STAGING.md` warns, but it warns at d13c10fe too, so this is not new. `format.cjs --check` could not run (ruff venv missing): not observed |
| `python3 -I tools/check_ri_ci.py verify` | pass (17 checks) |
| `check_ri_ci.py guide-review --base-sha 26afbf03 --head-sha 496a053d` | `reviewed-updated`. scope_sha256 `fb92c79e…` matches the receipt |
| `pytest tests/test_issue221_acceptance.py` | 8 passed |
| `renditionInputs()` from a clean checkout with no `node_modules` (the situation in the decide job) | Works. 21 paths |
| `renditionInputs()` run 5 times | One identical sha256 (determinism) |
| Static review of `review-flow.rendition`, `color.build/decoratePublic`, `edition-retention`, `effects.readDescriptor` and `export.cjs` | The only repository reads are the effect CSS (`effectInputs`) and `site/retained/manifest.json`. `export.exportVariants`, which reads `review/site-v1-…html`, and `export.exportArticle` (`build_site_previews.cjs`) are not run by the rendition |
| Over-breadth on local `origin/main` (8886647e), first-parent since 2026-09-01 | 30 of 119 commits touch the list. 7 of them touch no `site/` path, and 4 of those only through `review-flow.cjs`. 6 touch nothing that the plain producer or engine fingerprint covers. This is consistent with the plan's 33/132, 8 and 6 on a longer main |
| Traced test without the publishing toolchain `node_modules` | Fails: "Publisher dependencies are missing". This matches existing tests such as `tests/color-motion-contract.test.cjs:295`, so it is an established CI dependency |

### Mutation runs of the traced test

`/tmp/r11/codescripts/mut.sh` adds a lazy dependency inside `color.decoratePublic` that is not on the list. All mutation files sit in `tools/staging/`. A change under `tools/site/` changes the plain producer fingerprint (`tools/site/build.cjs:285-296`), so the build check fails before the rendition runs.

| ID | Mutation | Test result |
| --- | --- | --- |
| M1 | lazy require of a new module plus a named function call | caught |
| M2 | lazy `require` of a new JSON file | caught (read trace) |
| M3 | lazy require of a constant-only module | caught (the read trace sees the loader's `readFileSync`) |
| M4 | module whose top level runs an anonymous callback | caught |
| M6 | `module.exports = (v) => v` called | caught |
| M7 (control) | eager top-level require of a new module | passes, correctly, because the module joins the list through children |
| M8 | `fs.readFileSync` of a new repository text file | caught |
| M9 | `fs.readFileSync(Buffer path)` | **missed** |
| M11 | `fs.copyFileSync(repo file, tmp)` | **missed** |
| M12 | lazy `require('./package.cjs').notFound`, used as a constant (package.cjs is already loaded by review-flow) | **missed** |
| M13 | lazy `require('../quality/serve.cjs').canonicalType()` (already loaded by review-flow) | caught (coverage) |

## Closure of round-10b findings

- **N1 (Medium, list far too broad): CLOSED.**
  - Load-time children replace the static require regex.
  - Lazy requires stay out. `tests/main-restage.test.cjs:2645-2652` asserts that `test-profiles.json`, `main-restage.cjs`, `admission.cjs`, `staging-policy.cjs` and `build_site_previews.cjs` are absent.
  - The remaining cost is disclosed in RESIDUAL and in the plan, with figures.
- **N2 (Low, list taken from the controller checkout): DISCLOSED, NOT FIXED.**
  - `SITE-STAGING.md:764` now says "The list is taken from the controller checkout."
  - The code is unchanged (`main-restage.cjs:50`; workflow `ref: ${{ github.sha }}`). See R11-3.
- **N3 (Low, a listing failure failed the decide job): CLOSED.**
  - `sameRendition` computes the list lazily inside `try` and returns false on a throw (`main-restage.cjs:87-98`).
  - `renditionInputs` asserts exit status 0 and a non-trivial list (`:80-84`).
  - `carriedInput` calls it only when `plain` is true (`:728`). `stagedHeadInput` calls it only after `compareEqual === true` (`:678`).
  - Tested at `tests/main-restage.test.cjs:2661-2667`, with a thrown lister and no git call.
- **N4 (Nit, guide wording): PARTLY CLOSED.** The doubled "or when" is gone, but the new text still reads oddly. See R11-5.
- **F4 (git error text):** unchanged, and accepted as disclosed. A listing failure now also yields "the Color rendition inputs differ …", and the guide discloses this (`:763-764`).

## Points checked and found sound

- **Determinism.** Node's CJS loader calls `updateChildren(parent, cached, true)` on cache hits. So every load-time edge is recorded, whichever module loaded the child first. The output is sorted. The child process loads nothing except effects.cjs and the listed modules. I observed 5 identical runs.
- **Escaping.** The template literal holds no `${` and no backtick. `\\.c?js$` becomes `\.c?js$` in the child. The arguments go through `JSON.stringify` as one argv element to `spawnSync`, with no shell. `process.argv[1]` is the first extra argument under `node -e`.
- **Workflow wiring.**
  - `site-main-restage.yml:197` passes `restage.sameRendition(a,b)` with default arguments, and the test pins this (`:2673`).
  - Inside github-script, `process.execPath` is the action's node. The child needs no `node_modules`, which I verified.
  - `fetch-depth: 0` and the explicit fetch of main and head are pinned (`:2675-2681`).
  - The decide job calls the lister at most twice per run.
- **Trust.** The child executes the top level of about 20 repository modules from the `github.sha` checkout. The parent already requires `main-restage.cjs` from that same checkout, so this adds no new trust boundary. The child does inherit the step's environment (GH_TOKEN, read-only permissions).
- **Fail-closed paths.** These all mean "different", which leads to a restage: the lister throws, exits non-zero or prints a bad list; git fails; git exits 1, 128 or null. All are tested except a real non-zero lister exit (see R11-4).

## Findings

### R11-1: Low. The list and the traced test both miss a lazy, function-free use of a module that review-flow already loaded

- **Evidence:**
  - `renditionFiles` puts `tools/staging/review-flow.cjs` on the list as a data file (`main-restage.cjs:47`). Its load-time children are not walked: `tools/quality/serve.cjs`, `tools/staging/package.cjs`, `tools/staging/hosted.cjs` and `site/content/catalog.json`. I computed these by walking `review-flow`'s `module.children`.
  - The traced test loads review-flow before `seen.clear()` (`tests/main-restage.test.cjs:2716-2717`). A later lazy `require` of one of those modules is served from cache. That means no file read is recorded, and V8 coverage records nothing unless a named function runs (`:2735-2741`).
  - Mutation M12 adds `if (typeof require('./package.cjs').notFound !== 'string') throw …` inside `decoratePublic`. The test passes, and `package.cjs` is not on the list.
- **Failure mechanism:** the rendition comes to depend on a constant such as `package.publicFiles` or `notFound` through a lazy require. A later main merge changes that constant, and the plain output stays equal. Staged-head or carried reuse then publishes a record for a rendition M would produce differently.
- **Guide overclaim:** `SITE-STAGING.md:758-760` says the test "fails when it runs or reads a file outside this list". The same overclaim applies to Buffer-path and copy, stream or async reads (M9, M11).
- **Affected AC:** AC04, the carried and staged-head paths. This is a future-change risk; nothing is wrong at this head.
- **Treatment:**
  - Move `tools/staging/review-flow.cjs` from `renditionFiles` to `renditionModules`, so its load-time children are walked. This adds the 4 files above.
  - In the test, record the files of review-flow's own module tree as rendition-visible. Or fail on any module in `require.cache` that is not listed at the end of the rendition.
  - Soften the guide sentence to "reads through the traced fs calls or runs named functions".

### R11-2: Low. The traced oracle does not run in the PR-targeted profile for most rendition modules

- **Evidence:** the test-profile row for `tests/main-restage.test.cjs` (`tools/quality/test-profiles.json:945-961`) lists as inputs `tools/staging/**`, `tools/release/staging-policy.cjs`, `tools/quality/artifact.cjs`, `delivery-git.cjs`, `output-digest.cjs` and `.github/workflows/**`. It does not list `site/effects/**`, `site/engine/article-tags.cjs`, `site/retained/manifest.json`, `tools/site/**`, `tools/quality/budgets.json` or `tools/quality/html-budget.cjs`.
- **Failure mechanism:**
  - A PR that adds a lazy dependency to an effect module or `snapshot.cjs` does not run the test in the `pr-targeted` selection (`source-tests.cjs:289-293`). It runs only in the staging and production profiles.
  - A file that `tools/site/**` or `site/engine/**` depends on is also covered by the plain producer and engine fingerprints. A new dependency outside those trees, required from `site/effects/*` or `color.cjs`, could reach main unchecked when no staging profile runs.
- **Affected AC:** AC04, the strength of the drift oracle.
- **Treatment:** add the rendition modules, the effect directory and the retained manifest to that row's `inputs`, or reference `renditionInputs()` paths in the row. Note the 28 s cost of the test; see the evidence question below.

### R11-3: Low (disclosed). The list still comes from the controller checkout, not from commits a and b

- **Evidence:** `renditionInputs(root = path.resolve(__dirname, '../..'))` (`main-restage.cjs:50`) runs in the decide job's `github.sha` checkout (`site-main-restage.yml:171-174`).
- **Failure mechanism:** the round-10b N2 mechanism is unchanged. If the rendition graph at the controller differs from the graph at L/H and M, a dependency changed between a and b can be off the list.
- **Disclosure:** the guide now states this at `:764`. The RESIDUAL text does not name it.
- **Affected AC:** AC04, a narrow race.
- **Treatment:** either run the lister at both a and b (for example in `git worktree`s), or check that the controller sha equals M and restage otherwise. Failing that, name the race in RESIDUAL.

### R11-4: Nit. Test gaps in the lister

- The injectable `spawn` parameter of `renditionInputs` (`main-restage.cjs:50`) is never used by a test.
- The non-zero-exit assertion and the empty-list assertion (`:80-84`) are therefore untested. They are only reached through `sameRendition`'s catch, which is tested with a throwing function.
- **Treatment:** one test with `spawn` returning `{status: 1, stderr: 'x'}` and one returning `{status: 0, stdout: '[]'}`.

### R11-5: Nit. Guide prose

- `guides/SITE-STAGING.md:784-785` reads: "…seven days or less left, when the record chain would pass its bound of 50 links, or when its range holds a direct push, and when its Color rendition inputs differ; these / restages, like the bootstrap one, go beyond the / literal D-7…". The series is "A, B, or C, and D", and the lines still break short.
- The 143-character line at `:789` remains.
- **Suggested text:** "…when the record chain would pass its bound of 50 links, when its range holds a direct push, or when its Color rendition inputs differ. These restages, like the bootstrap one, go beyond the literal D-7…"

## Evidence question for the owner

The traced test adds about 28 s (a full plain build plus the rendition) to the main-restage test file in every profile that runs it. I did not observe hosted shard timing against the 10 and 15 minute job budgets.

## Limits

- I did not observe hosted CI, the full format gate (ruff missing), or GitHub's `workflow_run` `GITHUB_SHA` semantics.
- The mutations cover sync code inside `decoratePublic` only. Async fs, streams and `child_process` reads are untraced by design. None is used by the rendition today.
- The over-breadth figures use local `origin/main`, which stops at 8886647e (2026-11-22).
- This review gives no owner or release approval.
