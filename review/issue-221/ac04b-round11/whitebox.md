# White-box QA: PR 241, issue 221 AC04, review round 11 (delta re-review)

**Verdict: ACCEPT WITH MINOR TEST GAPS (no blocking finding).**

- All five earlier survivors are now killed: C5 (F-1), O2 (L-1), O4 (L-2), W2 and W3 (L-4).
- L-3 has been replaced by new code. Its current form (N8n) still survives, but it is close to equivalent.
- The real traced Color rendition test does what it claims for runtime reads and code. If you drop any listed rendition module or file from `main-restage.cjs`, and also delete the matching name from the static include list, the traced test alone fails.
- No functional defect found in the delta.
- Two Low test gaps and a few Info notes remain.

## Identity and isolation

- **Candidate:** PR 241 (Draft), head `496a053d50ae1bcc18bfc953331af79b8eb171e6`.
- **Delta:** `d13c10fea62d925e6041fbfb0526f3848fdbf087..496a053d`. Changed paths: `tools/staging/main-restage.cjs`, `tests/main-restage.test.cjs`, the guide, the plan, acceptance and RI files.
- **Workspace:** `git clone --no-local` into `/tmp/r11/wb-clone`, detached at 496a053d.
  - Nothing ran in `/home/user/oborskyivitalii`.
  - No commits, pushes or GitHub writes.
  - I added untracked symlinks to the two toolchain `node_modules` directories for the run, then removed them.
  - At the end the clone is clean: no tracked or untracked changes, and the blobs below were checked again.
- **Prompt identities (SHA-256), unchanged:**
  - `agents/reviewers/README.md`: `725c8432ec1f2fea9a61cdbaba01d32676778b3e83b7a73fe2faea422b4ea0a8`
  - `agents/reviewers/white-box-qa.md`: `832762ea95a540fd6fce09d9ca75084ac3573ee100dd67081d99ba7ac528596f`
- **Blobs at the candidate:**
  - `main-restage.cjs`: `258dd4ca`
  - `main-restage.test.cjs`: `f5cef8dd`
  - `site-main-restage.yml`: `c91518c5` (unchanged)
  - `review-flow.cjs`: `a28edc0a`
- **Read:** the role contract and prompt, the candidate sources and tests, and my own previous report `/tmp/r10b/whitebox.md`. I read no peer output and no other `/tmp/r10*` or `/tmp/r11` files.
- **Scratch:** `/tmp/r11/wb-tools`, containing `mut.py`, `mk.py`, `mutants*.json`, `probe.js` and raw output `run1.txt` to `run5.txt`.

## Baseline (unmutated candidate, node v22.23.5)

| Suite | Result |
| --- | --- |
| main-restage | 71/71 (about 26 s, including the traced build) |
| prototype-admission | 16/16 |
| staging | 19/19 |
| review-flow | 22/22 |
| auto-stage | 20/20 |
| pytest `tests/test_issue221_acceptance.py -p no:cacheprovider` | 8 passed (160 s) |

## What the new code produces (source analysis plus executed probes)

- **The list:** `renditionInputs()` at the candidate returns 21 files.
  - effect inputs: `flight.cjs`/`.css`, `ribbons.cjs`, `reading-surfaces.css`, `effects.cjs`, `variants.cjs`, `export.cjs`, `color.cjs`
  - the retained manifest and `review-flow.cjs`
  - `article-tags`, `fallback`, `social-image`, `html`
  - `artifact.cjs`, `budgets.json`, `html-budget.cjs`
  - `edition-retention`, `public-artifact`, `snapshot`, `standalone`
- **No packages:** loading the roots pulls in no `node_modules` and nothing outside the repository. That is why R8 and R9 below are equivalent.
- **Trace probe** (`probe.js`, the same tracing as the test, with every category kept):
  - Every file read after `seen.clear()` is listed. So is every file that runs named functions.
  - Listed but never observed: `budgets.json` and `standalone.cjs`. That over-inclusion is conservative.
  - The patched `fs.readFileSync` does see CommonJS `require` loads, so lazily required modules show up as reads.
- **Startup reads:** files read before `seen.clear()` (review-flow's own startup) are `site/content/catalog.json`, `serve.cjs`, `package.cjs`, `hosted.cjs`, `artifact.cjs`, `budgets.json`, `html-budget.cjs`, `public-artifact.cjs`, `snapshot.cjs`, `effects.cjs`, `variants.cjs`, `ribbons.cjs` and `flight.cjs`. `catalog.json` is used only by `hosted.archive`, not by the rendition.
- **Lazy requires:** I followed them by hand along the rendition call graph:
  - `color.build` calls `effects.cjs`.
  - `artifact.verify` calls `snapshot.verify`.
  - `snapshot.verify` calls `article-tags`, `fallback` and `social-image`.
  - All of these are listed.
  - `export.exportArticle`, which requires `build_site_previews`, is not called by the rendition.

### Real-git checks (each commit against its parent, run in my clone)

| Commit | What it changes | `sameRendition` |
| --- | --- | --- |
| 2a378c6f | `fallback.cjs` | false |
| bd7f1934 | `article-tags.cjs` | false |
| a9b33dc2 | `review-flow.cjs` | false |
| 83e3162c | `social-image.cjs` | false |
| 49af86c8 | `flight.css` | false |
| ee93f606 | includes `artifact.cjs` | false |
| 15c59367 | retained manifest | false |
| **3bc8b4bb** | `main-restage.cjs` only | **true** (round 10b gave false) |
| 4476e688 | | true |
| d13c10fe, 496a053d | RI only | true |

- The 3bc8b4bb result shows the new list no longer restages for a tooling change that leaves the output equal (D-7).
- The range `e3f97788..HEAD` gives true. A commit against itself gives true. An unknown object gives false.
- Run from a working directory outside the repository, the result is false: listing or git fails, so the check fails closed.

## Mutation campaign

- **Harness:** each mutant is one or more exact unique string replacements. The harness runs the suites, restores the files in `finally`, and checks `git status`.
- **Suites:** every mutant ran against main-restage. Survivors were also run against `staging.test.cjs`, which is the only other node suite that references main-restage. R11 and N8n were also run against the pytest 221 file.
- **One hiccup:** the first R10a definition was not unique. The run aborted after R9 with the files restored, and the remaining mutants were re-run with fixed context in `run2.txt`.
- **Accounting:** 42 mutants, 27 killed, 15 survived.
- **Test oracle:** the X and T rows are higher-order mutants. They pair a fault in the source with a weakened test, to check the test itself.

### Earlier survivors (re-run)

| ID | Mutation | Result |
| --- | --- | --- |
| C5 | Carried compares `head.parents[0]` with M | **KILLED**: "range starts at the recorded ancestor L" (new pairs assertion) |
| O2 | `ownerMerge`: any coded error is a violation | **KILLED**: ownerMerge test (new `ERR_ASSERTION` case) |
| O4 | `ownerMerge` ignores `pr.auto_merge` | **KILLED**: ownerMerge test (new `auto_merge: {}` case) |
| W2 | Decide job `fetch-depth: 1` | **KILLED**: new decide-job pin |
| W3 | Decide job `git fetch` of main and head removed | **KILLED**: new decide-job pin |
| N8n | Missing non-JS rendition input no longer throws (successor of L-3) | SURVIVED (main-restage, staging, pytest 221), see I-1 |

### List entries and the walk

| ID | Mutation | Result and killing tests |
| --- | --- | --- |
| R1 | Drop `color.cjs` from renditionModules | SURVIVED: equivalent, because it is also in effectInputs |
| R2 | Drop `fallback.cjs` | KILLED: static list and **traced test** |
| R3 | Drop `social-image.cjs` | KILLED: static and traced |
| R4 | Drop `article-tags.cjs` | KILLED: static and traced |
| R5 | Drop the retained manifest from renditionFiles | KILLED: static and traced |
| R6 | Drop `review-flow.cjs` from renditionFiles | KILLED: static and traced |
| R7 | Skip the `module.children` walk | KILLED: static and traced |
| R8 | Walk includes `node_modules` | SURVIVED: equivalent (none reachable) |
| R9 | Walk includes files outside the root | SURVIVED: equivalent (none reachable) |
| R14 | effectInputs not walked | KILLED: static and traced |
| R15 | Walk without the visited check | SURVIVED: equivalent today (no cycle). A future cycle would make listing fail, which fails closed. |
| R18 | renditionFiles not seeded | KILLED: static and traced |
| R19 | Roots added without walking their children | KILLED: static and traced |
| R20 | List not sorted | KILLED: static |
| R22 | Add the whole `require.cache` of the listing process | SURVIVED: equivalent (the same set) |
| R23 | `review-flow.cjs` walked as a module, adding `serve`, `package`, `hosted` and `catalog.json` | SURVIVED: over-inclusion, see I-3 |
| R24 | `admission.cjs` added as a root | KILLED: negative list |
| R25 | Walk skips JSON modules, so `budgets.json` is dropped | **SURVIVED**, see L-2 |

### `renditionInputs` guards and `sameRendition`

| ID | Mutation | Result |
| --- | --- | --- |
| R10a | Listing failure counts as "same" | KILLED: new "broken" case |
| R10b | Listing failure falls back to renditionFiles | KILLED: new "broken" case |
| R12 | No status assertion on the listing child | SURVIVED: equivalent fail-closed (`JSON.parse('')` throws), see I-2 |
| R13 | No non-empty assertion | SURVIVED: unreachable today (the set is seeded with renditionFiles), see I-2 |
| R16 | The inputs function passed as the file list | KILLED |
| R21 | Default inputs are renditionFiles only | KILLED |

### Carried

| ID | Mutation | Result |
| --- | --- | --- |
| R11 | Drop `plain &&` in `const rendition = plain && git.sameRendition(...)` | SURVIVED (main-restage, staging, pytest 221), see L-1 |

### Traced test strength (source fault plus weakened test)

| ID | Mutation | Result |
| --- | --- | --- |
| X1 | Drop `fallback.cjs` from the source **and** from the static include list | KILLED by the traced test alone |
| X2 | The same for the retained manifest | KILLED by the traced test alone |
| X3 | The same for `review-flow.cjs` | KILLED by the traced test alone |
| X4 | X1, with the trace keeping file reads only | KILLED |
| X5 | X1, with the trace keeping coverage only | KILLED |
| X6 | X2, with the trace keeping coverage only | SURVIVED: the manifest is seen only through reads |
| X7 | X3, with the trace keeping reads only | SURVIVED: `review-flow` is cleared from reads and seen only through coverage |
| T1 | X1, with `assert.deepEqual(missing, [])` removed | SURVIVED: that assertion is the only oracle, as expected |
| T3 | X1, with `tools/site/*` filtered out of `missing` | SURVIVED: as expected |
| T4 | X1, with only `readFileSync` patched | KILLED |
| T5 | X1, with reads cleared after the rendition | KILLED: coverage still catches it |

**What X6 and X7 show:** both halves of the trace, reads and V8 coverage, are needed. Neither is redundant. To answer the question in the brief directly: yes. Removing any listed entry makes the traced test fail, even when the static include list is changed to match.

### Totals

42 mutants: 27 killed and 15 survived. Of the 15 survivors:

- **8 equivalent or unreachable:** R1, R8, R9, R12, R13, R15, R22, N8n.
- **4 expected test-oracle survivors:** X6 and X7 show that each half of the trace is needed. T1 and T3 show that the `missing` assertion is the only oracle.
- **3 that count as gaps:**
  - R11 (L-1)
  - R25 (L-2)
  - R23, which is conservative over-inclusion (I-3)

## Findings

### L-1 (Low, test gap): the new `plain &&` short-circuit in `carriedInput` is untested (R11)

- **Evidence:** in `tools/staging/main-restage.cjs`, in `carriedInput`, `const rendition = plain && git.sameRendition(entry.sha, main) === true;` can lose `plain &&` and every suite passes, including staging and pytest 221.
- **Mechanism:** `equal` and `renditionDiffers` are both already ANDed with `plain`, so the decision is unchanged. What `plain &&` saves is a fresh `node` listing process and a `git diff` whenever the plain output already differs.
  - The only behaviour difference: `sameRendition`'s `sha()` assertion could throw on a malformed ancestor SHA when the decision would restage anyway.
- **Affected:** AC04 or D-7 efficiency only. No wrong decision.
- **Treatment:** in the rendition test, record `sameRendition` calls for a carried case where the manifest differs, and assert that no call is made. Or accept the code as an unpinned optimisation.

### L-2 (Low, test blind spot): the traced test cannot see data loaded during review-flow's own startup (R25)

- **Evidence:**
  - The traced script requires `review-flow.cjs` and then calls `seen.clear()`.
  - `tools/quality/budgets.json` is loaded during that startup through `artifact.cjs` and `html-budget.cjs`. The probe's `pre` set shows this.
  - `html-budget.cjs`'s named functions run during the rendition (the probe's `named` set). So `htmlRawLimit`, and the values that came from `budgets.json`, take part in the Color build or verify.
  - A mutant that makes the listing walk skip JSON modules drops `budgets.json` from `renditionInputs()`, and all 71 tests pass.
- **Mechanism:**
  - JSON has no V8 coverage, and its read happened before the clear. A module whose only role in the rendition is top-level state built at startup is invisible in the same way. Coverage keeps only named functions with a count above 0. `variants.cjs` and `ribbons.cjs` are in that state; they are listed today only because they are effect inputs.
  - The test name and the code comment ("fails when the rendition starts to run or read a file that is not listed") therefore claim more than the test checks. Today `budgets.json` is correctly listed, but only because the module-children walk happens to reach it.
- **Affected:** AC04, staged reuse only for an identical rendition. A future change could move a budget or config file out of the walk's reach. For example, `html-budget` could start reading budgets lazily with `fs`, or `artifact` could drop its static require. The test would not notice. An M that tightens a Color-only budget could then carry L's record without the verification at M ever running.
- **Treatment:** do not discard review-flow's startup reads. Keep them, and compare them against the inputs plus a small explicit allow-list of startup-only files (`serve.cjs`, `package.cjs`, `hosted.cjs`, `site/content/catalog.json`). Alternatively, add `budgets.json` to the static include list. The first option closes the blind spot. The second only pins today's case.

### I-1 (Info): the missing-input throw for non-JS effect inputs is untested (N8n, the successor of L-3)

Removing `if (!fs.existsSync(absolute)) throw ...` changes nothing observable:

- A missing CSS effect input would still be listed. `git diff` with a pathspec that matches nothing is not an error, so a change at that path is still detected.
- `supportedRendition` would pick `base` anyway.
- A missing `.cjs` input still throws, from `require`.

This is effectively equivalent. No action needed beyond an optional fixture test.

### I-2 (Info): defensive assertions that cannot be reached today (R12, R13)

- **R12:** a non-zero listing status already fails, because `JSON.parse('')` throws.
- **R13:** the result cannot be empty, because the set is seeded with renditionFiles. The check `list.length > renditionFiles.length` only trips if no module is found.
- **Either way:** `sameRendition` catches the throw and returns false, which restages. That is fail-closed, so no action is needed.

### I-3 (Info): over-inclusion is not pinned beyond five named files (R23)

- **What the negative list catches:** `test-profiles.json`, `main-restage.cjs`, `admission.cjs`, `staging-policy.cjs` and `build_site_previews.cjs`. Adding `admission.cjs` as a root was caught (R24).
- **What it misses:** walking `review-flow.cjs` as a module would add `serve`, `package`, `hosted` and `catalog.json` with no test failing.
- **Why it is Info only:** the effect is conservative. Some equal-output merges restage, which matters only for D-7 efficiency.

### I-4 (Info, residual, carried from round 10b I-3)

- **Which tree:** the list is computed from the controller checkout (`github.sha`), not from L or M. That is unchanged from round 10b.
- **New dependency:** the listing now executes the controller's modules in a fresh `process.execPath` child. In the decide job that is github-script's Node (pin `ed597411`), not node 22.
  - No `node_modules` are loaded.
  - I did not run the listing under that Node version.
  - A load failure there would make every equal-output decision restage. That fails closed, but it would silently defeat reuse.
- **Data coverage of the trace:** the trace exercises only the current content. Branches that depend on the data (for example social images or fallback routes) are listed statically by hand, and I confirmed by reading that they are complete.

## Risks examined and protected

- **Earlier findings closed:** F-1 (C5), L-1 (O2), L-2 (O4) and L-4 (W2 and W3) are now killed.
- **List contents:** every hand-listed module and file is guarded twice, by the static list and by the traced test, independently. Seeding, the children walk, effectInputs, sorting and the negative list for delivery and tooling files are all protected.
- **Fail-closed paths:** a listing failure is protected against both "same" and "fallback list" mutants, with no git run. Status 1, 128 and null, SHA validation and the decide-job history pin are all protected.
- **Carried pair:** the carried check compares (L, M), not (first parent, M).
- **Typed `ownerMerge`:** the typed handling, rethrow of coded and uncoded non-violation errors, and auto-merge are all protected.

## Limits

- No CI run and no run under github-script's Node version.
- No coverage measurement beyond the probe's V8 data for one rendition run.
- release-controller, publication-records and the other Python suites were not run. None of them references main-restage, apart from pytest 221, which was run for R11 and N8n.
- The proposed tests (L-1, L-2) have not been written or run.
