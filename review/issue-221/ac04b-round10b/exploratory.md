# Exploratory / Interaction QA: PR 241, delta re-review (round 10b, issue 221 AC04)

## Verdict

**Acceptable, with one owner decision to make before closure.** The new decisions are safe. They fail closed in every case I ran. Production still refuses an owner-merge violation, and a trust-free content-baseline reader still reuses the violation's restaged record. The round 10 findings EX10-1 and EX10-3 are fixed, and EX10-4 is superseded.

The main operator issue is EX10b-1 (Medium, non-blocking, owner decision). The new list of rendition inputs is a lexical over-approximation of 110 files. It includes the staging and release control plane itself: main-restage.cjs, admission.cjs, staging-policy.cjs, review-flow.cjs, lighthouse.cjs and test-profiles.json. As a result, a large share of equal-output tooling merges now restage under the cause "the Color rendition inputs differ". The RESIDUAL text discloses this only as "including build and quality tooling", which understates it. The remaining findings are Low or Info.

## Identity and setup

- Role: Exploratory / Interaction QA, an independent reviewer who is not an author of the change. This is a first-phase judgment for this delta, written before any reconciliation with other reviewers.
- Candidate: PR 241 (Draft), head d13c10fea62d925e6041fbfb0526f3848fdbf087.
- Delta: e3f97788..d13c10fe. Commits: 3bc8b4bb, 4476e688, 2988a54c, c85b0d46, d13c10fe.
  - Within this delta, the source changes are only in tools/staging/main-restage.cjs and guides/SITE-STAGING.md (plus tests, the plan, acceptance JSON and RI).
  - admission.cjs, staging-policy.cjs and site-main-restage.yml are unchanged in this delta. I read them for integration because the decision paths cross them, and they are now part of the rendition-input list.
- Prompts as found in the clone at the candidate:
  - agents/reviewers/README.md, blob 68796daa
  - agents/reviewers/exploratory-interaction-qa.md, blob 8b07e0a4
- Inspected blobs: tools/staging/main-restage.cjs dd7550d9, guides/SITE-STAGING.md da07b08e.
- Isolation:
  - Own clone at /tmp/r10b/ex-clone (`git clone --no-local`, detached at d13c10fe).
  - Untracked additions only: the harness tests/ex-r10b.test.cjs and a symlink tools/quality/toolchain/node_modules pointing to the original repository's toolchain (read only).
  - Throwaway repositories: /tmp/r10b/ex-git and /tmp/r10b/ex-git2.
  - The original checkout was not modified. Nothing was posted, pushed, merged or approved.
- Environment: Linux, node v22.23.5, git. GitHub was stubbed using the existing test helpers in tests/main-restage.test.cjs.
- Reused from round 10: only the idea of /tmp/r10/ex-sr.cjs. The new probe is /tmp/r10b/ex-sr2.cjs.
- Bound: five journey families (a) to (e), about 30 cases, one session.
- Not observed:
  - A real GitHub Actions run of site-main-restage.yml.
  - Real PR timelines, Sigstore, and the actual Color rendition build.
  - The A2b case (staged-head evidence expiry combined with a rendition difference). My stub returns evidence for every run, so it did not test expiry. I record it as designed but not observed.

## Charter

I walked operator journeys through the main restage:
- (a) What it decides, and what cause text the owner sees, when only a Color rendition input changes:
  - on the staged-head path,
  - on the carried path,
  - for a transitive input (a file reached through a require from color.cjs).
- (b) The common case: nothing relevant changes, and no extra restage happens.
- (c) A tooling-only PR whose head was not staged.
- (d) A git failure, and also a failure to compute the input list.
- (e) An owner-merge violation: content-baseline reuse versus production refusal, and the typed `ownerMerge`.
- (f) Whether the SITE-STAGING wording matches the observed behaviour.

## Actions and evidence

Evidence:
- Harness: /tmp/r10b/ex-clone/tests/ex-r10b.test.cjs. It is a copy of tests/main-restage.test.cjs plus the `EX-*` tests. Run it with `node --test --test-name-pattern='^EX-' tests/ex-r10b.test.cjs`; the observations are on the `EXOUT` lines. Result: 9 EX tests, all pass.
- Real-git probes: /tmp/r10b/ex-sr2.cjs (repository /tmp/r10b/ex-git, SHAs in /tmp/r10b/ex-git-shas.txt) and /tmp/r10b/ex-probe.cjs.
- Existing suites at the candidate:

| Suite | Result |
| --- | --- |
| tests/main-restage.test.cjs | 70/70 pass |
| tests/prototype-admission.test.cjs | 16/16 pass |
| tests/content-baseline.test.cjs | 15/15 pass |

### Rendition input list (computed at the candidate)

- `renditionInputs()` returns 110 files.
- I compared it with what Node actually loads when color.cjs and the effect modules are required. All 14 load-time modules are in the list, so nothing is missed at load time.
- 86 further .cjs files are in the list only because they are reached through requires inside function bodies. They are not loaded when the rendition loads. Examples of how they get in:
  - color.cjs -> tools/quality/artifact.cjs -> tools/staging/main-restage.cjs (lazy, in a record-path function at artifact.cjs:416)
  - color.cjs -> artifact.cjs -> content-baseline.cjs -> tools/release/staging-policy.cjs
  - ... -> staging-gate.cjs -> staging-regression.cjs -> lighthouse.cjs and test-profiles.json

### Real git: `sameRendition` at the candidate code (the controller checkout is M, as in a push run)

| Case | Expected | Observed |
| --- | --- | --- |
| Transitive file tools/quality/artifact.cjs changed | false | false |
| tools/site/edition-retention.cjs (used only by the rendition) changed | false | false |
| README only | true | true |
| Tooling only: a comment added to tools/staging/main-restage.cjs | (design question) | false |
| site/retained/manifest.json reformatted | false | false |
| New module added and required from color.cjs | false | false (list grows to 111) |
| Only the new module changed, controller = M | false | false |
| Only the new module changed, with an older controller | n/a in production | true (not reachable: the workflow checks out `github.sha`) |
| Change under tests/ only | true | true |
| Staged PR (README) behind a main that changed lighthouse.cjs: (H,M) / (C,M) | false / true | false / true, so the merge is carried from C |
| Staged PR (admission.cjs) behind main: (H,M) / (M1,M2) | false / false | false / false, so it restages |
| cwd outside the repository; unknown SHA; spawn ENOENT | false | false, false, false |
| Non-SHA argument | throws | throws "exact commit SHA required" |

Robustness probes on the list computation:
- A comment containing `require('./gone.cjs')` in a listed file makes the computation throw: "missing rendition input tools/quality/gone.cjs".
- A double-quoted relative require is silently not followed (dq.cjs was missing from the list). The repository's prettier config sets `singleQuote: true`, so this is mitigated in practice.
- An extensionless relative require (`require('../site/snapshot')`) also throws. Node itself cannot load that path either, so this case is moot.

### Decisions with stubbed GitHub (`EX-*`)

| Journey | Observed decision and owner-visible text |
| --- | --- |
| A1: staged head refused for its rendition; carried L exists with equal plain output | restage. Calls: (H,M) then (L,M). Status: "needs a restage (the Color rendition inputs differ from the record of cccccccccccc)". Comment: "was restaged and is eligible. Cause: the Color rendition inputs differ from the record of cccccccccccc." |
| A1x: same, but L's plain output also differs | restage, "drift: output differs from the record of cccccccccccc". The staged-head rendition reason is not shown (see EX10b-4). |
| A1y: staged head refused for its rendition; no record | restage, "the Color rendition inputs differ from the staged head" |
| A2: PR updated with main, so (H,M) is equal but (L,M) differs | staged-head record, no restage |
| B: nothing relevant changed | carried with 1 `sameRendition` call; staged-head with 2 calls. No extra restage. |
| C: tooling-only PR, head not staged, touches a listed file (for example main-restage.cjs) | restage, "the Color rendition inputs differ from the record of cccccccccccc" (status and comment) |
| C: tests-only PR | carried |
| D: git exit 128 | restage, with the same text "the Color rendition inputs differ from the record of ..." |
| D: list computation throws | `evaluate` rejects, so the decide job fails (red) |
| D: owner dispatch while it throws | restage, "owner dispatch retry". The force path never calls `sameRendition`, so a dispatch recovers. |
| E: `ownerMerge` with an untyped error whose text contains "auto-merge owner" | rethrown (fails closed; the old regex would have returned false) |
| E: `ownerMerge` with `auto_squash_enabled` (typed) | false (violation) |
| E: `ownerMerge` with `pr.auto_merge` set and a clean timeline | false |

The existing tests "production record path …" and "ownerMerge: a typed violation …" pass, and I read their oracles:
- With a violation, the trust-free authentication (`requireTrust:false`) is accepted with derivation `eligible-main-record`.
- The default production authentication is refused ("auto-merge was enabled" / "not made by the owner").
- A trust-free reader is also refused on an untyped "unavailable PR timeline".
- The identity report records a violation by its code and rethrows everything else.

### How often this triggers in recent history (operator cost estimate)

Over the last 118 first-parent commits on origin/main:

| Measure | Count |
| --- | --- |
| Touch any file in the new 110-file list | 89 |
| Touch the old `effectInputs` list (round 10) | 10 |
| Touch the list but nothing under site/, tools/site/, tools/publishing/ or tools/build_* | 49 |

The 49 are likely equal-output tooling merges. Examples are the merges of PRs 200 to 206. Under this candidate, those whose head was not staged (or that were staged behind a tooling change on main and touch listed files themselves) restage after merge, where previously they carried.

This is an estimate: I did not compute plain output digests for those commits.

## Findings

### EX10b-1 (Medium, non-blocking, owner decision): the rendition input list sweeps in the staging/release control plane, so many equal-output tooling merges restage with a misleading cause

- **Location:** tools/staging/main-restage.cjs, `renditionInputs()`. A regex follows every relative `require('…')` in a file's text, including requires inside function bodies that the Color rendition never runs.
- **Mechanism:**
  - The list (110 files) includes main-restage.cjs, admission.cjs, staging-policy.cjs, review-flow.cjs, package.cjs, hosted.cjs, lighthouse.cjs, test-profiles.json and budgets.json. They are reached through lazy requires in tools/quality/artifact.cjs and content-baseline.cjs.
  - Any merge touching one of them, without a staged head that is up to date with main, restages.
  - Observed: case C, and the ex-git2 PR2 case. In PR2 the owner staged the PR, but because it changed admission.cjs and was behind main, it restages.
  - The owner reads "the Color rendition inputs differ from the record of <L>" for a change to the restage tool or the admission module. No file is named.
- **Why it matters:**
  - The D-7 intent is that an output-equal merge restages nothing once a record exists. The history estimate suggests this exception now covers on the order of 40% of merges (49/118), up from about 8% (10/118).
  - Each restage is a full staging pipeline under the staging alias lock.
  - It is safe (it fails closed) and it is disclosed, but the disclosure undersells it:
    - RESIDUAL and the plan say "a module that tools/staging/color.cjs loads transitively, including build and quality tooling".
    - SITE-STAGING says "every module that … loads through a static relative require, followed transitively (this includes build and quality tooling)".
    - Neither says that the restage, admission and release-policy modules themselves count, nor how often this will fire. An owner accepting residual m-8 cannot gauge the cost.
- **AC impact:** AC04 D-7 (equal-output restages beyond the literal rule) and the RESIDUAL gate (accuracy of the disclosure). The decision itself is correct and safe.
- **Treatment:** Choose one:
  - (1) Narrow the list to modules the rendition actually executes. For example, take load-time requires only, or take the require cache after running `decoratePublic` on a fixture, and keep a test that the list is closed over that set.
  - (2) Keep the over-approximation, but state it plainly in RESIDUAL and SITE-STAGING: it includes the staging, admission and release-policy tooling, and the expected frequency.
  - Either way, consider naming the first differing file in the cause, for example "the Color rendition inputs differ from the record of <L> (tools/staging/admission.cjs …)", so the owner can tell a real Color change from a tooling one.
- **Regression owner:** tests/main-restage.test.cjs, the "rendition: sameRendition …" test (main-restage profile). The case to add: the list does or does not contain the control-plane modules, matching whichever choice is made.

### EX10b-2 (Low): a failure to compute the input list fails the decide job instead of restaging

- **Location:** `renditionInputs()`, the `assert.ok(fs.existsSync(...), 'missing rendition input ...')` check, evaluated through the default parameter of `sameRendition`.
- **Mechanism:**
  - Any text in a listed file that looks like a relative require to a path that does not exist makes the computation throw. A comment or a string is enough, for example `// formerly require('./gone.cjs')`.
  - `evaluate` then rejects and the decide job goes red. The comment above `sameRendition` and the guide both say that a failure counts as "different" and restages.
  - Recovery exists: an owner dispatch takes the force path, which never calls `sameRendition`.
- **AC impact:** AC04 failure treatment (the "a git failure counts as different" wording). It is visible and recoverable.
- **Treatment:** Either treat a list-computation failure like a git failure (return false, so the merge restages with that cause), or ignore matches inside comments. Alternatively, document in the guide that a decide failure of this kind needs a dispatch.

### EX10b-3 (Low, guide/cause text): a git failure and a real difference show the same cause

- **Location:** `sameRendition` returns false for exit codes 1, 128 and null alike. `decide` then words all of them as "the Color rendition inputs differ from …".
- **Mechanism:**
  - A shallow or missing commit makes git exit 128. The owner is then told that the inputs differ, which matches the guide's phrase "a git failure counts as different", but the comment does not say that git failed.
  - The decide job uses `fetch-depth: 0`, so this is unlikely in production.
- **Treatment:** Optionally distinguish exit status 1 (a difference) from other statuses in the cause text.

### EX10b-4 (Info, residual of EX10-2): the staged-head rendition reason is still hidden when L's plain output also differs

- In case A1x the owner sees "drift: output differs from the record of <L>". That is true, but the reason the staged head was not reused is not shown.
- With equal plain output (A1), the new cause now names the rendition, so EX10-2 is mostly resolved.

### Round 10 findings rechecked

| Finding | Status |
| --- | --- |
| EX10-1 | Fixed. A rendition-only carry now says "the Color rendition inputs differ from the record of <L>". A plain drift with a rendition difference keeps the drift cause. |
| EX10-2 | Mostly resolved; see EX10b-4. |
| EX10-3 | Fixed. The restage row lists "Output or Color rendition inputs differ". The carried row's grammar is corrected. The paragraph names the cause text and the git-failure rule. |
| EX10-4 | Superseded: the list now over-covers instead of under-covering. Residual: template-literal and double-quoted requires are not followed (mitigated by prettier `singleQuote`), and neither are non-require file reads other than site/retained/manifest.json. I found no concrete miss. |

## Journeys with no findings

- Common case (b): no extra `sameRendition`-driven restage. Carried makes 1 call and staged-head makes 2.
- A staged PR that is up to date with main records staged-head even when it changes rendition inputs (A2).
- A staged PR behind main, where main changed a listed file and the PR does not, is carried from C (real git, ex-git2 PR1).
- `sameRendition` fails closed on an unknown commit, a cwd outside the repository, a spawn error, and a non-SHA argument (which throws).
- The decide job checks out `github.sha` with `fetch-depth: 0`, the same tree that the list is computed from.
- Typed owner-merge violation:
  - `ownerMerge` returns false only for the typed code and rethrows untyped errors.
  - Production refuses a violation.
  - A trust-free content-baseline reader reuses the violation's restaged record.
  - The identity report records a violation by its code.
- The SITE-STAGING table rows match the observed decisions, apart from the disclosure gap in EX10b-1.

## Proposed regressions (not executed as suite cases)

| Case | Owner |
| --- | --- |
| EX10b-1: assert the chosen scope of `renditionInputs()` (control-plane modules in or out); if kept in, add a guide/RESIDUAL text check | tests/main-restage.test.cjs (main-restage profile) |
| EX10b-2: an unresolvable require-like string in a listed file gives a restage (or a documented failure), never an unexplained red decide | tests/main-restage.test.cjs |
| EX10b-3: exit status 128 versus 1 gives distinct cause text (if adopted) | tests/main-restage.test.cjs |
| A2b: staged-head evidence expiry combined with a rendition difference in (L,M); check which cause wins | tests/main-restage.test.cjs (designed, not observed here) |
