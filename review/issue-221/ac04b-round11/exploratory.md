# Exploratory / Interaction QA: PR 241, delta re-review (round 11, issue 221 AC04)

## Verdict

**Acceptable. No blocking findings.** The narrowed list of Color rendition inputs behaves as the guide describes. Tooling-only merges are now carried. Real rendition inputs still restage with a clear cause. A broken module or a git failure fails closed by restaging. Round 10b findings EX10b-1 (list too broad) and EX10b-2 (a listing failure turned the decide job red) are fixed. EX10b-3 remains, now with a slightly wider scope (EX11-1, Low). There is one Low guide-wording inaccuracy (EX11-2) and two Info items.

## Identity and setup

- **Role:** Exploratory / Interaction QA. I am an independent reviewer and not an author of this change. This is my first judgment on this delta, written before any reconciliation with other reviewers.
- **Candidate:** PR 241 (Draft), head 496a053d50ae1bcc18bfc953331af79b8eb171e6.
- **Delta:** d13c10fe..496a053d. Changed files: tools/staging/main-restage.cjs, tests/main-restage.test.cjs, guides/SITE-STAGING.md, review/issue-221/2026-12-01-ac04-drift-plan.md, .github/acceptance/issue-221.json, and the regenerated repository-intelligence records.
- **Prompts used, as they exist at the candidate:**
  - agents/reviewers/README.md, blob 68796daaf4313f64da381b1628866267fd9e263b
  - agents/reviewers/exploratory-interaction-qa.md, blob 8b07e0a4c59c81b4efc8806c1043c631775eed32
  - Both are unchanged since round 10b.
- **Isolation:**
  - My own clone is /tmp/r11/ex-clone, detached at the candidate. The only untracked additions are symlinks to the toolchain node_modules folders and my harness tests/ex-r11.test.cjs.
  - I added a worktree of d13c10fe at /tmp/r11/ex-old so I could compute the old input list.
  - Throwaway repository: /tmp/r11/ex-git. Its commit SHAs are in /tmp/r11/ex-git-shas.txt and /tmp/r11/ex-git-shas2.txt.
  - The original checkout was not modified.
  - I fetched current GitHub main read-only into the clone as refs/remotes/gh/main (head 26afbf03), because the local origin/main stopped at 8886647e.
  - Nothing was posted, pushed, merged or approved.
- **Previous-round input:** I read only /tmp/r10b/exploratory.md, as instructed.
- **Environment:** Linux, node v22.23.5, git, strace. GitHub was stubbed with the existing helpers in tests/main-restage.test.cjs.
- **Bounds:** five journey families, about 45 cases, one session.
- **Not observed:**
  - A real GitHub Actions run of the decide job. In particular I did not see the github-script `process.execPath` spawn on a real runner.
  - Real PR timelines and Sigstore.
  - Plain output digests of historical commits. Because of that, the history counts below are counts of commits that touch the list, not counts of actual restages.

## Charter

1. History: which recent main merges would restage only because of rendition inputs, under the new 21-file list compared with the old 110-file list.
2. A tooling-only merge (test-profiles.json, admission.cjs, main-restage.cjs, staging-policy.cjs, build_site_previews.cjs, serve.cjs, content-baseline.cjs) is carried.
3. A change to a real rendition input restages with a clear cause. Inputs tried: an effect CSS file, color.cjs, a module color.cjs loads at load time (html.cjs, budgets.json, snapshot.cjs), review-flow.cjs, and the retained manifest.
4. Failure paths: a broken module (listing fails), a syntax error, an unknown SHA, and a working directory outside the repository.
5. Completeness of the list:
   - an independent strace trace of a real rendition;
   - whether the new traced test catches a module that is added to the rendition path but not listed.
6. Whether the guide, RESIDUAL and plan wording matches the behaviour, and whether the owner can understand it.

## Actions and evidence

### Existing suites at the candidate

| Suite | Result |
| --- | --- |
| tests/main-restage.test.cjs | 71/71 pass, including the new traced-rendition test (about 24 s) |
| tests/prototype-admission.test.cjs | 16/16 pass |
| tests/content-baseline.test.cjs | 15/15 pass |

Running the last two suites together once gave 1 failure. Two reruns, one separate and one combined (/tmp/r11/ex-combined.log), passed 31/31. I did not keep the log of that first run, so the failure was not diagnosed. See EX11-4.

### The input list

- `renditionInputs()` now returns **21 files**. The new list is a strict subset of the old 110-file list (`comm` shows no file that is only in the new list).
- The list: the 4 effect files; site/engine/article-tags.cjs; site/retained/manifest.json; tools/quality/artifact.cjs, budgets.json and html-budget.cjs; tools/site/edition-retention, effects, export, fallback, html, public-artifact, snapshot, social-image, standalone and variants (.cjs); tools/staging/color.cjs and review-flow.cjs.
- No listed module requires an npm package, so the decide job needs no `npm ci`.
- Listing spawns a fresh node process. It takes about 0.2 s per call, and is called up to 2 times per decision.

### Independent completeness trace (strace)

- Setup: I built the plain site, loaded review-flow.cjs, wrote a marker, then ran `flow.rendition()` under `strace -f` (open, stat and execve calls). Raw output is in /tmp/r11/ex-trace/strace.txt and after.txt.
- Result: every repository file the rendition opens after the marker is in the list. Nothing outside the list was opened, and no child process was started.
- The listed files that the rendition did not open (artifact.cjs, budgets.json, html-budget.cjs, public-artifact.cjs, snapshot.cjs, standalone.cjs, review-flow.cjs) were already loaded when review-flow.cjs loaded, before the marker. The rendition runs code from them (for example `artifact.verify` and `snapshot.verify`).

### Real git: `sameRendition(B, X)`, with the controller checkout at X (as in a push run)

B is the candidate. The new code is compared with the old 110-file list (d13c10fe). Probe script: /tmp/r11/ex-sr3.cjs.

| Change in X | New (list size) | Old |
| --- | --- | --- |
| test-profiles.json, admission.cjs, main-restage.cjs, staging-policy.cjs, build_site_previews.cjs, serve.cjs, content-baseline.cjs | true (21), so **carried** | false |
| README only | true | true |
| site/effects/flight.css, color.cjs, tools/site/html.cjs, tools/quality/budgets.json, review-flow.cjs, snapshot.cjs, site/retained/manifest.json | false, so restage | false |

Failure and boundary probes (script: /tmp/r11/ex-sr4.cjs):

| Case | Expected | Observed |
| --- | --- | --- |
| color.cjs requires ./gone.cjs at load time | false | false ("rendition inputs could not be listed: …") |
| Syntax error in html.cjs | false | false (listing fails) |
| `// formerly require('./gone.cjs')` comment (round 10b threw here) | true | true (no regex any more) |
| New module required at load time from color.cjs | false; list grows | false; list is 22 and includes probe-new.cjs |
| Only that new module changed | false | false |
| New module required lazily inside `decoratePublic` | false | false (color.cjs changed) |
| Only that lazy module changed | (miss by design) | **true**: the list does not include it |
| The traced test at the lazy-module commit, after regenerating outputs | fails | fails, naming `tools/site/probe-lazy.cjs`. The guard works. |
| `rendition()` calls an anonymous helper added to the unlisted tools/staging/package.cjs | fails | fails, naming `tools/staging/package.cjs` |
| Unknown SHA; working directory outside the repository | false | false, false |

Note on the lazy-module row: before regenerating outputs, the traced test failed earlier, in the plain build ("Generated-only output is stale"). That is normal repository discipline, not a defect.

Staged-head pairs, real git:

| H | M | Result |
| --- | --- | --- |
| test-profiles change | admission change | true, so staged-head is kept |
| effect CSS change | admission change | false |

### Decisions with stubbed GitHub (carried path, real git, list taken at M)

Harness: tests/ex-r11.test.cjs, run with `--test-name-pattern='^EX-'`. 19 EX tests, all pass. The observations are on the `EXOUT` lines.

| M changes | Decision and the text the owner sees |
| --- | --- |
| Any of the 7 tooling files, or README | record, carried: "Main `…` is eligible (carried)." |
| effect CSS, color.cjs, html.cjs, budgets.json, review-flow.cjs, snapshot.cjs, retained manifest, a new load-time module | restage. Status: "needs a restage (the Color rendition inputs differ from the record of cccccccccccc)". Comment after the restage: "was restaged and is eligible. Cause: the Color rendition inputs differ from the record of cccccccccccc." |
| Broken require or syntax error (listing fails) | restage, with **the same text** |
| Unknown SHA (git exit 128) | restage, with **the same text** |

### How often this triggers in recent history

The list used is the current 21-file list compared with the old 110-file list. The history is GitHub main first parents since 2026-09-01: 132 commits.

| Measure | Count |
| --- | --- |
| Touch the old 110-file list | 98 |
| Touch the new 21-file list | 32 |
| Touch the new list but no `site/` file | 8 |

- Merges that touched only the old list are now carried when their output is equal. Examples include 6dbe29db (#239, test-profiles.json), 7ec947b3 (#218), 2fee1a33 (#220), 349cc150 (#222), 14b73ac0 (#223) and 938184e4 (#233). 66 commits are in this group.
- The 8 commits that touch the list but no `site/` file:
  - 5 touch only review-flow.cjs: 6d39f893 (#229), eb3cbb50, 9b82f382, c4539ad1 and 8cea728b.
  - c4ed3dad touches artifact.cjs and review-flow.cjs.
  - 1490f7d9 touches budgets.json, color.cjs and review-flow.cjs.
  - f97a4fa2 touches artifact.cjs and budgets.json.
- Comparison with the plan, which states "33 of 132", "8 of those touch no site/ file" and "6 of the 8 only through review-flow.cjs":
  - I get 32 rather than 33.
  - I get 5 commits that touch review-flow.cjs alone, while 6 involve it. See EX11-3.

### Guide, RESIDUAL and plan wording, read as the owner

- **SITE-STAGING table and paragraph:** the decision rows match what I observed. These statements are accurate:
  - "A failure to list the inputs, or a git failure, counts as different."
  - "A test runs a real Color rendition … and fails when it runs or reads a file outside this list."
- **SITE-STAGING overstatement:** the sentence "so a quality or release tooling merge with equal output is still carried" goes too far. See EX11-2.
- **SITE-STAGING jargon:** "The list is taken from the controller checkout" uses the guide's internal term. "From M's checkout" would be plainer for the owner.
- **RESIDUAL:** "…tools/staging/review-flow.cjs or a module the rendition runs or loads at load time, or a failure to list the inputs or of git". This is accurate and adequate. The phrase "or of git" is slightly awkward.

## Findings

### EX11-1 (Low; carried over from EX10b-3, now wider): a listing failure, a git failure and a real difference all show the same cause, and the listing error is swallowed

- **Location:** tools/staging/main-restage.cjs, `sameRendition`. It uses `try { files = … inputs() } catch { return false; }`, and treats a git status other than 0 as false.
- **Mechanism:**
  - A broken module on main, an unknown SHA or a real input change all produce "the Color rendition inputs differ from the record of <L>".
  - The listing error text ("rendition inputs could not be listed: …") is thrown away. It is not written to the decide log either.
  - Recovery is natural: the restage runs, and a genuinely broken module then fails visibly in the build or rendition step. So this is safe and fails closed. The cost is only diagnosis: the owner is told the inputs "differ" when the tool could not tell.
- **Affected requirement:** AC04 failure treatment and the clarity of the cause text. The decision itself is correct.
- **Treatment (optional):**
  - Write the listing error to the decide log, for example with `core.info`.
  - Or distinguish the cause: "could not compare the Color rendition inputs (…)" versus "… differ …".
- **Regression owner:** tests/main-restage.test.cjs (main-restage profile). Add a case where a listing failure yields a distinct reason or a logged message, if the change is adopted.

### EX11-2 (Low, guide wording): "a quality or release tooling merge with equal output is still carried" is broader than the behaviour

- **Location:** guides/SITE-STAGING.md, the paragraph after the decision table (blob at the candidate).
- **Mechanism:**
  - Some quality and staging tooling files are rendition inputs: tools/quality/artifact.cjs, tools/quality/budgets.json, tools/quality/html-budget.cjs and tools/staging/review-flow.cjs.
  - An equal-output merge that touches only these restages. Observed for budgets.json and review-flow.cjs.
  - In history, 6 of the 8 commits that touch the list but no `site/` file are exactly such tooling merges.
  - The paragraph does name review-flow.cjs and "the modules they load", so a careful reader can work this out. But the summarising sentence tells the owner the opposite for these files.
- **Affected requirement:** AC04 RESIDUAL and guide accuracy. The RESIDUAL text itself is accurate.
- **Treatment:** Reword, for example: "Lazy requires the rendition never runs stay out, so most quality or release tooling merges with equal output are still carried; a change to review-flow.cjs, artifact.cjs, the budgets or another listed module restages."

### EX11-3 (Info): the plan's history counts are slightly off from my reproduction

- **Location:** review/issue-221/2026-12-01-ac04-drift-plan.md, the "Color rendition inputs" deviation.
- **Observed:**
  - I measured 32 of 132 commits touching the list, against the plan's 33. My method: the current list, compared with each commit's diff against its first parent.
  - Of the 8 commits that touch no `site/` file, 5 touch review-flow.cjs alone and 6 involve it. The plan says "6 of the 8 only through review-flow.cjs".
- **Possible cause:** a different counting method. This does not affect any decision.
- **Treatment:** Optionally state how the numbers were counted, or correct them.

### EX11-4 (Info): one unexplained failure in a combined suite run

- One combined run of the prototype-admission and content-baseline suites reported 1 failure.
- It did not reproduce in two further runs (separate: 16/16 and 15/15; combined: 31/31).
- I did not keep that first log, so the failure is undiagnosed. It is probably unrelated to this delta, but it is recorded so that it is not lost.

### Round 10b findings rechecked

| Finding | Status |
| --- | --- |
| EX10b-1 (over-breadth) | **Fixed.** The list went from 110 files to 21. Control-plane modules (main-restage, admission, staging-policy, test-profiles, serve, content-baseline, build_site_previews) are out and are carried, both in real git and in the stubbed decisions. The new test asserts that several of them are absent. |
| EX10b-2 (listing failure turned the decide job red) | **Fixed.** A listing failure now returns false, so the merge restages. Observed with a broken require and with a syntax error. The comment-require false positive is gone. |
| EX10b-3 (same cause for a git failure) | **Open, Low.** It now also covers listing failures; see EX11-1. |
| EX10b-4 (staged-head rendition reason hidden by a drift cause) | Unchanged, Info. Code reading: the carried path now skips the rendition check when the plain output differs (`plain && …`). The drift cause therefore still wins, as before. Not re-executed. |

## Journeys with no findings

- Tooling-only merges are carried, and the staged-head path is kept when H and M differ only in tooling.
- Real rendition inputs restage: the effect CSS, color.cjs, the load-time dependencies html.cjs, budgets.json and snapshot.cjs, review-flow.cjs, and the retained manifest.
- A new load-time module is picked up automatically, and a change to it alone restages.
- A new lazily-required module on the rendition path is not listed. The traced test catches it, naming the file. An anonymous helper in an unlisted, already-loaded module that `rendition()` starts calling is also caught.
- The strace trace of a real rendition shows no repository file outside the list.
- Listing executes repository code from M inside the decide job. This adds no new trust exposure, because decide already loads main-restage.cjs from the same M checkout with the same token.

## Proposed regressions (not executed as suite cases)

| Case | Owner |
| --- | --- |
| EX11-1: a listing failure produces a distinct or logged cause, if adopted | tests/main-restage.test.cjs (main-restage profile) |
| EX11-2: if the guide sentence is reworded, a text check in the existing guide-wording tests, if any | review/issue-221 workflow-guide evidence, or manual |
| A real-git end-to-end of the carried decision with the list taken at M (as in tests/ex-r11.test.cjs) | tests/main-restage.test.cjs, optional |

## Evidence locations

- /tmp/r11/ex-clone/tests/ex-r11.test.cjs (EX harness, untracked)
- /tmp/r11/ex-sr3.cjs and /tmp/r11/ex-sr4.cjs (real-git probes)
- /tmp/r11/ex-git (throwaway repository), with SHAs in /tmp/r11/ex-git-shas.txt and /tmp/r11/ex-git-shas2.txt
- /tmp/r11/ex-trace/strace.txt and after.txt (completeness trace)
- /tmp/r11/ex-history.txt, /tmp/r11/ex-old-list.txt and /tmp/r11/ex-new-list.txt (history and lists)
