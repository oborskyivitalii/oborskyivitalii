# Code Review, round 10b (delta re-review): PR 241 (issue 221 AC04 part 2)

- Role: Code / Artifact Reviewer, fresh execution. I did not see the author conversation, and I read no peer verdicts. From the earlier rounds I read only my own role's round-10 report, `/tmp/r10/code.md`.
- Prompts: `agents/reviewers/README.md` and `agents/reviewers/code-review.md` as they are at the candidate commit.
- Candidate: branch `work/issue-221-drift`, head `d13c10fea62d925e6041fbfb0526f3848fdbf087`. PR 241 is a draft. Its API base is `26afbf031b8a7dc401669429b29adce33c96612a`.
- Delta: `e3f9778837b6e0a00e92966585328e391530f0f9..d13c10fe`, 5 commits (3bc8b4bb, 4476e688, 2988a54c, c85b0d46, d13c10fe), 9 files, +195/-41.
- Workspace:
  - Own clone `/tmp/r10b/code-clone`, detached at d13c10fe.
  - Untracked symlinks to the source checkout's `tools/quality/toolchain/node_modules` and `tools/publishing/toolchain/node_modules`.
  - Scratch scripts in `/tmp/r10b/codescripts`. Build outputs in `/tmp/r10b/codeart` and `/tmp/r10b/codeart2`.
  - Nothing was written to `/home/user/oborskyivitalii`. Nothing was posted to GitHub. GitHub was read only through REST GETs.

## Verdict: accept, no blockers; two nonblocking findings for the owner

The round-10 Medium (F1, missing rendition inputs) is closed. I traced a real rendition at runtime: every repository file the rendition reads or loads is in `renditionInputs()`. The closure fails closed. The typed-violation classification is correct in all three callers. Both Codex threads are addressed in code and tests.

What remains:
- The new closure is far broader than what the rendition actually reads. It turns roughly two thirds of past tooling-only merges into restages (N1, Medium, an owner cost decision; not a correctness issue).
- Low and Nit items follow.

## Checks run

| Check | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs tests/prototype-admission.test.cjs tests/content-baseline.test.cjs tests/staging.test.cjs` | 120 pass, 0 fail |
| ESLint, repo config, `--no-ignore --no-inline-config`, on main-restage.cjs, admission.cjs, staging-policy.cjs and the 2 changed tests | 0 errors, 0 warnings |
| Prettier on the changed JS and the guide | JS clean. `guides/SITE-STAGING.md` warns; it also warned at the round-10 base, so this is not new |
| `node -e "require('./tools/staging/main-restage.cjs').renditionInputs()"` | 110 paths, sorted and unique. It includes `tools/staging/main-restage.cjs` itself, `staging-policy.cjs`, `admission.cjs`, `review-flow.cjs`, `tools/quality/test-profiles.json`, `lighthouse.cjs`, the `delivery-*` modules, and others |
| Static scan of the closure's JS for requires the regex cannot see (double quotes, template literals, variables, `require.resolve`, `import()`), and for relative requires without an extension | Dynamic requires exist only in `tools/site/build.cjs:119,126`, `tools/site/analytics.cjs:71`, `tools/quality/analytics-browser.cjs:537,579-580`, `tools/staging/review-flow.cjs:193` and `lighthouse`/`staging-regression` `import()`. None of these runs during the rendition (see the next row). No relative require lacks an extension |
| Runtime trace (`/tmp/r10b/codescripts/trace.cjs`). Real plain build with `node tools/quality/artifact.cjs build /tmp/r10b/codeart` (exit 0). Then `review-flow.rendition(copy, root)` with `fs.readFileSync/readdirSync/statSync/existsSync/openSync/lstatSync` wrapped, plus `require.cache` | Variant `color`. Repository files read during the rendition: `site/effects/{flight.cjs,flight.css,reading-surfaces.css,ribbons.cjs}`, `site/engine/article-tags.cjs`, `site/retained/manifest.json`, `tools/site/{edition-retention,effects,export,fallback,html,social-image,variants}.cjs`, `tools/staging/color.cjs`. Read or loaded but missing from `renditionInputs()`: none. Every other read in color.cjs goes to the build directory, which the plain manifest covers |
| Over-breadth measurement over `git rev-list --first-parent --since=2026-09-01 origin/main`. Local origin/main is at 8886647e, so this covers 118 first-parent commits | 89/118 touch the 110-file closure; 26/118 touch a runtime-read set (the traced files plus their eager requires). Of the 74 commits that touch no site, publishing or Color source, 48 touch the closure. Top causes: `tools/quality/test-profiles.json` (alone in 15), `color-motion-contract.cjs`, `staging/package.cjs`, `review-flow.cjs`, the `delivery-*` modules |
| `python3 -I tools/check_ri_ci.py verify` | pass (17 checks) |
| `python3 -I tools/check_ri_ci.py guide-review --base-sha 26afbf03… --head-sha d13c10fe…` | `reviewed-updated`. The rebound guide evidence is valid at the real PR base |
| Codex threads 4759585369 and 4759585357 (REST GET) | Both addressed: see "Closure of earlier findings" |
| Hosted check runs on d13c10fe (REST GET) | `Change admission` and `Staging admission` show failure. That is consistent with draft gating; I did not investigate it and it is out of scope |
| `tools/quality/format.cjs --check`, the full hosted CI, the GitHub `workflow_run` `GITHUB_SHA` semantics | Not observed |

## Closure of earlier findings (round 10)

- **F1, Medium, rendition inputs leave out files: CLOSED.**
  - `main-restage.cjs:35-53` walks `effectInputs` plus `tools/staging/color.cjs` and `site/retained/manifest.json`, and follows static single-quoted relative requires transitively.
  - It asserts that every require target exists (`:46`).
  - The runtime trace above shows nothing is missed at this commit.
  - The test at `tests/main-restage.test.cjs:2623-2643` pins the key members and the sort order.
- **F2, Low, ownerMerge message regex: CLOSED.**
  - `main-restage.cjs:88` now matches on `error.code === ownerViolation`.
  - The new test (`tests/main-restage.test.cjs:2654-2673`) shows an untyped "owner lookup failed" error is rethrown.
- **F3, Low, test gaps: CLOSED.**
  - The typed code is asserted at `tests/prototype-admission.test.cjs:388-400`.
  - `identityReport` is tested with ok, auto-merge, non-owner, a null timeline and an untyped error (`:771-811`).
  - The trust-free fallback for an auto-merge violation is tested, and the default reader rejects it (`tests/main-restage.test.cjs:1084-1102`).
  - A null timeline is rethrown for a trust-free reader too.
- **F4, Low, git failure reported as a difference: PARTIALLY CLOSED.**
  - The guide now says a git failure counts as different (`SITE-STAGING.md:758-759`).
  - A carried rendition difference now has its own cause (`main-restage.cjs:233-237`).
  - stderr is still dropped, so a git failure and a real difference still produce the same text. I accept this as disclosed.
- **F5, Low/Info, dependency direction: CLOSED.** It now requires `../site/effects.cjs` directly. The controller-checkout point is re-raised as N2, because the list is now derived from the require graph.
- **F6, Nit, guide prose: PARTIALLY CLOSED.** The `:748` grammar is fixed. A new awkward wrap appears at `:779-782`; see N4.
- **Codex 4759585357 (rendition inputs):** addressed at `main-restage.cjs:640` (staged-head) and `:690-695` (carried). The tests cover both pairs and both causes.
- **Codex 4759585369 (trust-free violation):** addressed at `staging-policy.cjs:110-113`. Production callers still use the default `requireTrust: true`. The `validateRecordPath` assertions are unchanged from round 10.

## Typed-violation classification (checked sound)

`ownerViolation` has three consumers:
- `admission.cjs:272` (identityReport)
- `staging-policy.cjs:110`
- `main-restage.cjs:88`

All three match by code. The two violation throws are built through `violation()` (`admission.cjs:237-249`). Everything else, such as `assert.ok(Array.isArray(events))` or API errors, propagates unchanged. `ownerMerge` still returns false for `pr.auto_merge` without needing an error.

## Findings

### N1: Medium, nonblocking (owner cost decision). The rendition closure is about 8x wider than what the rendition reads, and makes most tooling-only merges restage

- **Evidence:**
  - `tools/staging/main-restage.cjs:35-53` follows every static `require('./…')` in a file, including lazy requires inside functions the rendition never calls.
  - `tools/quality/artifact.cjs` lazily requires `../staging/main-restage.cjs` (:416), `../site/build.cjs` (:463, :520), `./content-baseline.cjs`, `./delivery-observation.cjs` and `../site/content-release.cjs`.
  - Those pull in `review-flow`, `staging-policy`, `admission`, the `delivery-*` modules, `lighthouse`, and `test-profiles.json` (through `content-gate.cjs:11` and `staging-regression.cjs:106`).
  - Result: 110 paths. A real traced rendition reads or loads only 14 repository files, plus their eager module dependencies.
  - Measured on 118 main first-parent commits since 2026-09-01: 48 of the 74 commits with no site or Color source change touch the closure. 15 of them touch only `test-profiles.json`.
- **Failure mechanism:**
  - Any equal-output merge that edits test profiles, quality gates, staging tooling or the decider itself gets carried/staged-head refused with "the Color rendition inputs differ".
  - It then runs a full restage: plain build, staging checks, alias lock, promotion.
  - This is fail-closed, so there is no correctness loss. But it largely undoes the D-7 intent that equal output is not restaged. The guide only says the list "includes build and quality tooling" (`SITE-STAGING.md:756-757`), and the review plan lists these restages as RESIDUAL without saying how often they happen.
- **AC impact:** AC04 (restage only when the delivered output can differ) and the D-7 cost expectation. It is disclosed as RESIDUAL, so this is an owner decision, not a defect.
- **Treatment (pick one):**
  1. Derive the list from what a rendition actually loads. For example, a test runs `color.decoratePublic` on a small fixture and asserts that `require.cache` plus the files read are a subset of an explicit list. That list holds `effectInputs`, the retained manifest, `edition-retention`, `snapshot`, `artifact`, `public-artifact`, `html-budget`, `budgets.json`, `fallback`, `social-image`, `html`, `article-tags`, `standalone`, and the effect modules.
  2. Keep the walk, but follow only top-level requires (not requires inside function bodies), with a test like the one in option 1 as the oracle.
  3. If the owner keeps the broad closure, quantify it in the RESIDUAL entry (about two thirds of tooling-only merges historically).

### N2: Low. The require graph is computed from the controller checkout, not from the two compared commits

- **Evidence:**
  - `renditionInputs(root = path.resolve(__dirname, '../..'))` (`main-restage.cjs:35`) reads the files of the `github.sha` checkout (`site-main-restage.yml:171-174`).
  - It then diffs those paths at commits a and b (`:55-60`).
- **Failure mechanism:**
  - Suppose L or H and M share a dependency edge, e.g. `color.cjs` requires `X`, and `X` differs between them.
  - If the controller's tip has already removed that edge, `X` is not in the list. The requirer's own bytes are equal at a and b, so the diff reports "same", and M gets a carried or staged-head record for bytes M would render differently.
  - This needs a later main commit that changes the rendition graph to land before M's decide runs. That later commit itself restages, because the requirer changed, which limits the impact to M's own record.
  - With the round-10 static list, `effects.cjs` was in the list, so any change to the list itself was caught. A derived graph does not have that property.
- **AC impact:** AC04, a narrow race on the carried and staged-head paths.
- **Treatment:** compute the closure at both a and b (read the files with `git show <sha>:<path>`) and diff the union. Or assert that the controller checkout is M (for a `workflow_run` it normally is the main tip), and restage otherwise.

### N3: Low. A closure failure fails the decide job instead of restaging

- **Evidence:**
  - `renditionInputs()` runs as the default argument of every `sameRendition` call (`main-restage.cjs:55`).
  - It throws on a missing require target (`:46`) and on any read error.
  - `carriedInput` calls it even when the plain output already differs (`:690`). `evaluate` does not catch it, so the decide job fails with no decision and no restage.
  - The guide and the comment at `:54` say "any git failure restages".
- **Mechanism:** this fails closed for production, because no record is written. But a merge whose output plainly differs, which would have restaged, now gets no automatic restage and needs an owner dispatch. In practice it can only happen if the controller checkout itself has a dangling relative require, which would break main anyway.
- **Treatment, optional:** compute the list once before `evaluate` (fail early with a clear message), or catch inside `sameRendition` and return false. Add a test for the missing-target assertion; none exists.

### N4: Nit. Guide wrap and wording

- `guides/SITE-STAGING.md:779-782`: "when …, or when its range holds a direct push, or when its Color rendition inputs differ; these / restages, like the bootstrap one, go beyond the / literal D-7 …" has a doubled "or when" and three short broken lines.
- Line 784 is still a 143-character line.
- Suggested text: "…when the record chain would pass its bound of 50 links, when its range holds a direct push, or when its Color rendition inputs differ. These restages, like the bootstrap one, go beyond the literal D-7…"

## Limits

- The runtime trace covers one commit and this repository's current articles. A rendition branch that is not taken here (for example, no articles) could read other files. The static closure is a superset of every static require, so only dynamic requires could escape it, and none is on the rendition path today.
- I did not observe hosted CI, the full format gate, or GitHub's `workflow_run` `GITHUB_SHA` semantics.
- The over-breadth figures use the local `origin/main`, which stops at 8886647e (2026-11-22). They are an estimate.
- This review does not give owner or release approval.
