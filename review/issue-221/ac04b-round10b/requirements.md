# Issue 221 AC04 part 2 (PR 241): Requirements & Acceptance review, round 10b (delta)

## Identity, workspace and sources

- **Role:** Requirements & Acceptance Reviewer. This is a fresh, independent, non-author execution under `agents/reviewers/README.md` and `agents/reviewers/requirements-acceptance.md`, as both exist at the candidate.
- **Launch:** I cannot observe my own launch parameters (fork or isolation). My context holds only the launch message, not the author's conversation.
- **Candidate:** PR 241, still Draft (confirmed by REST: `draft: true`, head `d13c10fea62d925e6041fbfb0526f3848fdbf087`).
- **Delta reviewed:** `e3f97788..d13c10fe`. Commits:
  - 3bc8b4bb: round-10 fixes
  - 4476e688: RESIDUAL disclosure
  - 2988a54c: RI refresh
  - c85b0d46: guide record rebind
  - d13c10fe: RI rebuild
- **Workspace:** `/tmp/r10b/req-clone`, made with `git clone --no-local` and detached at d13c10fe. The only untracked addition is a symlink to `tools/quality/toolchain/node_modules`. I modified, committed, pushed or posted nothing. The source checkout was only read.
- **Sources read:**
  - issue 221 comments, via REST, read only; no owner comment was posted after round 9 at 19:13Z;
  - the PR 241 body and draft state, via REST;
  - the review-thread state, via the ccr REST endpoint, GET only;
  - Codex comments 4759585369 and 4759585357;
  - `.github/acceptance/issue-221.json`;
  - plan `review/issue-221/2026-12-01-ac04-drift-plan.md`;
  - `guides/SITE-STAGING.md`;
  - `review/issue-221/workflow-guide-evidence.json`;
  - the delta's code and tests;
  - my previous-round report `/tmp/r10/requirements.md`, used for its factual findings only.
- **Not read:** no other `/tmp/r10` or `/tmp/r10b` files, and no peer reports.

## Verdict

**Changes required before leaving Draft, with 0 blocking, 1 major, 2 minor and 3 nits.**

- All five round-10 findings of my role and both Codex findings are fixed in code, tests and the in-repo records, except nit R10-n1, which is still open.
- The delta introduces no trust or publication regression.
- The rendition-input closure, however, makes equal-output restages the common case rather than an edge case. The owner records disclose this only qualitatively (finding R10b-M1). That is an owner-relevant departure from D-7 ("keep equal-output merges quiet") and should reach the owner with its scale before the PR leaves Draft.

## Closure of earlier findings

| ID | Status | Evidence |
| --- | --- | --- |
| R10-m1 (rendition restage not in the owner's D-7 list) | **Resolved in the repository; the PR body is stale** (see R10b-m1) | `guides/SITE-STAGING.md:778-782` adds "or when its Color rendition inputs differ" to the beyond-D-7 list. Plan deviation `2026-12-01-ac04-drift-plan.md:612-617`. The RESIDUAL gate (`issue-221.json:150`) lists the rendition restages, including git failure. The DRIFT-RUN gate (`issue-221.json:114`) adds "unless its Color rendition inputs differ from the staged head or record". |
| R10-m2 (rendition-only restage reported as "output differs") | **Resolved** | `main-restage.cjs:233-236` uses `carried.renditionDiffers`, set at `main-restage.cjs:695` only when the plain output is equal and the rendition differs. A plain drift keeps the drift wording. Test `main-restage.test.cjs:2609-2621` pins both cases. The guide now names the cause (`SITE-STAGING.md:757-759`). |
| R10-n1 (AC04 automated_scope omits the trust-free reuse and the rendition rule) | **Open, nit** | The AC04 `automated_scope` (`issue-221.json:31`) still says only "Content-baseline reuse of a drifted or waived-head merge reads the same record (wiring only ...)". It names neither the policy-level trust-free violation fallback, now tested for both violation kinds, nor the rendition condition on staged-head and carried. |
| R10-n2 ("any git failure restages" too broad) | **Resolved** | `SITE-STAGING.md:759`: "a git failure counts as different". |
| R10-n3 (grammar in the carried row) | **Resolved** | `SITE-STAGING.md:748`. |
| Codex 4759585369 (trust-free reuse of a violation record) | **Resolved in code** (fixed in round 9). Round 10 adds the auto-merge kind and a negative case. **GitHub thread unresolved, no reply** (R10b-m2). | `staging-policy.cjs:109-113`: the fallback applies only to `requireTrust === false` together with `ownerViolation`. Test `main-restage.test.cjs:1084-1102` covers four cases: auto-merge rejected under default trust; auto-merge accepted trust-free; an untyped timeline error never falls back; the merged-by case shown earlier in the same test. The typed code is checked in `prototype-admission.test.cjs:388-400`. |
| Codex 4759585357 (rendition inputs in staging equivalence) | **Resolved in code**, and widened in round 10 to the transitive closure. **GitHub thread unresolved, no reply** (R10b-m2). | `main-restage.cjs:30-60`; staged-head check at `main-restage.cjs:641`; carried check at `main-restage.cjs:690-695`. |

## Question: does the delta regress a requirement?

**No trust or publication regression.**

**ownerMerge and identityReport:**

- They now classify by the typed `ownerViolation` code (`main-restage.cjs:88`) instead of matching message text. This is equal or stricter: an untyped error whatever its text is rethrown, so the decision fails visibly rather than recording a violation.
- Tests: `main-restage.test.cjs:2654-2673` and `prototype-admission.test.cjs:773-811`.

**The rendition closure only adds restages.**

- `sameRendition` is still fail-closed. Any non-zero or null status means "different" (test at `main-restage.test.cjs:2640-2643`).
- staged-head and carried can only become rarer.
- D-1, D-2, AC03, D-4 and m-8 are unaffected.

**Production paths are unchanged:**

- the default `requireTrust` is true;
- `validateRecordPath` and `acceptedFromRecord` are untouched in this delta;
- the AC04 `automated_scope` claim "production falls back to the record only on the typed tree-differs or waived-head errors" stays true for production.

**Records are truthful:**

- The guide rationale's round-10 sentence (`workflow-guide-evidence.json`) describes what changed.
- `reviewer_execution` does not claim that round 10 reviewed it, which is correct: this round is that review.
- `check_ri_ci.py verify` passes with source digest `28d46b25...`, matching `ri-ci-map.json`.

## Findings

### R10b-M1 (major, owner-relevant residual whose scale is not disclosed): the transitive rendition closure makes most equal-output merges restage

**Evidence:**

- `main-restage.cjs:30-52`: `renditionInputs()` follows every `require('./...')` from `tools/staging/color.cjs`, the effect modules and the retained manifest.
- At d13c10fe this resolves to **110 paths** (I computed it with the module itself). They include:
  - `tools/quality/test-profiles.json`
  - `tools/quality/color-motion-contract.cjs`
  - `tools/quality/delivery-*.cjs`
  - `tools/release/staging-policy.cjs`
  - `tools/staging/admission.cjs`
  - `tools/staging/main-restage.cjs` itself
  - `tools/staging/review-flow.cjs`
  - `site/content/catalog.json`
- Most of these do not change the bytes the Color rendition produces. They are in the list only because `color.cjs` requires `tools/quality/artifact.cjs` (line 6), which pulls in much of the build and quality graph.

**Measured on the last 60 first-parent commits of `origin/main`** (2026-10-22 to 2026-11-22), counting how many touch a path in the closure:

- **45 of 60** touch the closure, and 27 of them touch `tools/quality/test-profiles.json`, which almost every PR edits;
- only **5 of 60** touch the effect inputs, the retained manifest or `color.cjs` directly.

So the transitive part multiplies the trigger rate by about nine.

**Mechanism:**

- After RULESET turns strict off, a PR staged at head H that falls behind main is compared with `sameRendition(H, M)`. That check fails whenever any intervening main commit touched one of the 110 paths, which is likely after even one intervening commit.
- carried (`sameRendition(L, M)`) fails whenever the range `(L, M]` touches one of them, which most PRs do through `test-profiles.json`.
- Each such merge then:
  - runs a full plain build, the staging checks, the staging alias lock and promotion;
  - posts a restage comment, because a restage always comments with its cause (`SITE-STAGING.md:784`).

**Gap against the owner decision:**

- D-7 ("An output-equal drift does not restage"; PR body: "keep equal-output merges quiet") would in practice hold only for a minority of drifted merges.
- The disclosure is accurate but only qualitative:
  - RESIDUAL (`issue-221.json:150`): "any change to ... a module that tools/staging/color.cjs loads transitively, including build and quality tooling";
  - guide (`SITE-STAGING.md:756`): "this includes build and quality tooling".
- It sits in a list with bootstrap, evidence lifetime, the 50-link bound and direct push, which are all rare. An owner reading it cannot tell that this item turns the D-7 exception into the norm.
- Under the established pattern, RESIDUAL is decided at AC04 closure, so after this behaviour ships and runs.

**AC impact:**

- D-7 and the AC04 intent.
- RESIDUAL completeness: the item is named, but its scale is not.
- DRIFT-RUN: observing "an output-equal merge restages nothing" now needs a merge whose range avoids all 110 paths, and the gate text does not say so.
- Fail-closed. No trust effect.

**Treatment (owner's choice; either one is enough before leaving Draft):**

- **(a) Disclose the scale.** Put the scale where the owner decides: the PR body known-open-items, the RESIDUAL text, and a sentence in the guide. Name the path count, that it includes `tools/quality/test-profiles.json` and the restage controller itself, and the measured rate of about three quarters of recent main commits against about one in twelve for direct rendition inputs. Optionally ask the owner now, because this materially changes a decided behaviour.
- **(b) Narrow the comparison to what affects the delivered rendition.** Examples: compare the rendered Color output of M over the staged generation with the staged bytes, or limit the closure to modules whose code `color.cjs` actually executes in the rendition. Then record why the narrower set is sufficient.

### R10b-m1 (minor, status truthfulness): the PR body's owner lists are stale against the candidate

**Evidence:** at d13c10fe the PR body (REST) still has two stale statements.

- Line 33, the RESIDUAL list, gives the equal-output restages beyond D-7 as "(bootstrap, evidence lifetime, chain bound, direct push)". The repository's RESIDUAL gate and guide now add the rendition-input and git-failure restages.
- Line 16 says production falls back "only for the typed tree-differs error or ... MERGED_HEAD_UNSTAGED". That is true for production, but the body does not mention the new trust-free fallback for content-baseline reuse of a violation record (`staging-policy.cjs:109-113`).

**Mechanism:** the PR body is the owner's summary when deciding the merge. The round record for round 10 is expected later, so the body may be planned for the same update. At this head it is not truthful about RESIDUAL.

**Treatment:**

- Update the PR body's RESIDUAL list, including the scale from R10b-M1.
- Add one clause on the trust-free content-baseline fallback.

### R10b-m2 (minor, review disposition): both Codex threads are unresolved and have no reply

**Evidence:**

- `GET pulls/241/ccr/review_threads` shows four threads. Both threads on Codex comments 4759585357 (`main-restage.cjs:637`) and 4759585369 (`staging-policy.cjs:113`) are `resolved: false` with only the bot comment.
- The two earlier Codex threads (comments 4759514569 and 4759515031) carry author replies naming the fixing commit.

**Mechanism:** AGENTS.md:36-37 asks PR work to account for unresolved review. Without a disposition, the owner sees two open P2 findings that are in fact fixed (in bbcb7fcf and its follow-up, and in 3bc8b4bb).

**Treatment:**

- Reply on each thread with the fixing commits and tests, and resolve them.
- Or record the disposition in the round-10 record and link it.

I did not post anything.

### R10-n1 (nit, carried over): the AC04 automated_scope is incomplete

See the closure table. Add one clause for each:

- the policy-level trust-free violation fallback, with its fixture;
- the rendition-input condition on staged-head and carried, with the cause wording.

### R10b-n1 (nit): the plan's §1 invariant does not mention the rendition condition

- `2026-12-01-ac04-drift-plan.md:46-52` still defines staged-head and carried by the output comparison alone.
- The rendition condition appears only in the deviation list (`:612-617`).
- Consistent with the plan's own deviation convention, but a short cross-reference in §1 would prevent misreading.

### R10b-n2 (nit): a closure-computation error fails the decide job instead of "counting as different"

- `renditionInputs()` asserts that every matched relative require exists (`main-restage.cjs:45-47`).
- The regex also matches requires inside comments or strings.
- A dangling match therefore throws from `sameRendition`'s default parameter, and the decision fails visibly. It does not restage.
- The guide sentence "a git failure counts as different" (`SITE-STAGING.md:759`) is about git, so it is not false. But the owner-visible result is a failure plus a dispatch, not an automatic restage.
- This is acceptable fail-closed behaviour. Either mention it, or leave it to Code review.

## Intent and AC trace (delta)

| Intent or decision | Check or gate | Observed |
| --- | --- | --- |
| AC03/D-4: a violation means no automatic production | `main-restage.test.cjs:1084-1102`; `staging-policy.cjs:109-113` | Pass. Default trust rejects both violation kinds; trust-free accepts; an untyped error never falls back |
| Plan M-4/§6.6: content-baseline reuse is trust-free | Policy fixture as above | Pass at policy level. The end-to-end content-baseline path is still wiring only (R10-n1) |
| D-1/D-2: staged-head and carried bind the rendition M delivers | `main-restage.test.cjs:2589-2652` | Pass, conservatively over-inclusive |
| D-7: an output-equal drift does not restage | RESIDUAL `issue-221.json:150`; guide `:778-782`; plan `:612-617` | Disclosed qualitatively; scale not disclosed (R10b-M1) |
| AC04: each restage names its cause | `main-restage.cjs:233-236`; test `:2609-2621` | Pass (R10-m2 closed) |
| Owner decision 2026-12-01 (inherited violation restages) | Unchanged `decide` inherited branch (`main-restage.cjs:230-231`) | Not affected by the delta |
| Codex 4759585369 and 4759585357 | Code and tests as above; GitHub threads | Fixed; threads undisposed (R10b-m2) |
| Owner-facing status | PR body | Stale RESIDUAL list (R10b-m1) |

## Checks I ran (in `/tmp/r10b/req-clone` at d13c10fe, Node v22.23.5)

| Check | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs tests/prototype-admission.test.cjs tests/content-baseline.test.cjs` | 101 of 101 pass |
| `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 7 pass, 1 fail. `test_automatic_change_admission` fails at `delivery-admission.test.cjs` test 23 (guide admission). That fixture symlinks `tools/publishing/toolchain/node_modules`, which my clone lacks because I linked only the quality toolchain. This is environmental, not a delta regression: the delta touches neither that test nor its subject |
| `python3 -I tools/check_ri_ci.py verify` | pass; source digest `28d46b25...` matches `ri-ci-map.json` |
| `check_ri_ci.py guide-review` (base 26afbf03, head d13c10fe) | Not completed: it needs the publishing toolchain `node_modules`. So I did not independently confirm whether `scope_sha256` `3894e0c0...` is fresh |
| Closure size and main-history rate | 110 paths. 45 of the last 60 first-parent main commits touch the closure; 5 of 60 touch the direct rendition inputs |

## Limits

- I ran no live GitHub workflows. DRIFT-RUN behaviour, including the real `git diff` in decide, is not observed.
- The rate measurement is a proxy:
  - it uses the current closure over historical commits;
  - real triggering depends on the range `H..M` or `(L, M]`;
  - those ranges will look different once strict is off.
- I ran no mutation testing.

## Open items and next gate

- **Before leaving Draft:**
  - R10b-M1: disclose the scale to the owner, or narrow the comparison;
  - R10b-m1: update the PR body;
  - R10b-m2: dispose of the Codex threads.
- **Optional:** R10-n1, R10b-n1, R10b-n2.
- **Unchanged for the owner at AC04 closure:** RESIDUAL (m-8, the equal-output restages beyond D-7 including the rendition class, the refused identical-tree limitation), then RULESET and DRIFT-RUN.
