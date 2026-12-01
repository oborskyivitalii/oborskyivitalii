# Exploratory / Interaction QA: PR 241, review round 10 (issue 221 AC04 part 2)

## Verdict

**Acceptable.** There are no blocking findings. The new decisions are correct and fail closed in every scenario I ran. Production still refuses an owner-merge violation. Three Low findings concern what the operator reads (status cause text and the guide), plus one informational residual. None of them breaks an AC04 requirement. The plan (section 7) requires a cause in the restage comment but does not fix its wording.

## Identity and setup

- Candidate: head e3f9778837b6e0a00e92966585328e391530f0f9 on branch work/issue-221-drift. Delta reviewed: d6794f6a..e3f97788 (commits bbcb7fcf, a3155093, 615fcff6, 2804cf96, e3f97788).
- Isolation: my own clone at /tmp/r10/ex-clone (`git clone --no-local`, checkout e3f97788). The original repository was not modified and nothing was posted to GitHub.
- Prompts followed: agents/reviewers/exploratory-interaction-qa.md and agents/reviewers/README.md, as found in the clone at e3f97788.
- Environment: Linux, the system node, git. To get past a missing module, the clone's `tools/quality/toolchain/node_modules` is a symlink to the original repository's installed toolchain (read only).
- Bound: three scenario families (a) to (c), about 15 cases. GitHub APIs were stubbed.
- Not observed: a real GitHub Actions run of site-main-restage.yml, real PR timelines and Sigstore. I checked the workflow wiring by reading it and through the existing static test.

## Charter

I explored the delta as operator journeys:
- (a) What the main restage decides, and what text the owner sees, when only a Color rendition input changes, both for a staged head and for a carry. Also: the common case adds no restages.
- (b) Content-baseline reuse of a violation merge's restaged record, while production still refuses that merge.
- (c) Whether the SITE-STAGING wording matches the behaviour.

## Actions and evidence

Evidence files:
- Scenario harness: /tmp/r10/ex-clone/tests/ex-r10.test.cjs. It is a copy of tests/main-restage.test.cjs plus the `EX-*` tests. Run it with `node --test --test-name-pattern='^EX-' tests/ex-r10.test.cjs`; its output lines start with `EXOUT`.
- Real-git probe: /tmp/r10/ex-sr.cjs, run against the throwaway repository /tmp/r10/ex-git.

### Real git: `sameRendition`

Repository /tmp/r10/ex-git: base B, PR head H (content only), main C (adds a line to site/effects/flight.css), M = `--no-ff` merge of H into C, H2 = the PR branch updated with main, M2 = merge of H2, D = a content-only commit.

| Case | Expected | Observed |
| --- | --- | --- |
| H vs M (flight.css changed on main) | false | false |
| C vs M (no rendition change) | true | true |
| B vs C (flight.css only) | false | false |
| H2 vs M2 (branch updated with main) | true | true |
| M2 vs D (content only) | true | true |
| Unknown commit | false (fails closed) | false |
| Run from a cwd outside the repository | false (fails closed) | false for every pair |

### (a) Restage decision with stubbed GitHub (`EX-A*`)

| Case | Observed decision and status text |
| --- | --- |
| A1: staged H, main C changed flight.css and is recorded, owner merge, compare(H,M) equal | restage. Status: "needs a restage (drift: output differs from the record of cccccccccccc)". Comment after the restage: "was restaged and is eligible. Cause: drift: output differs from the record of cccccccccccc." |
| A1b: same, but C has no record | restage. Status: "needs a restage (the Color rendition inputs differ from the staged head)" |
| A1c: PR branch updated with main, so H contains C | staged-head record, no restage |
| A2: carry where the plain manifest equals L's record but rendition inputs differ | restage. Status: "drift: output differs from the record of cccccccccccc" (see EX10-1) |
| A2b: staged PR that itself changes only flight.css (rendition H = M) | staged-head record |
| A3: nothing in `effectInputs` changed | carried: 1 `sameRendition` call (L, M). Staged-head: 2 calls ((H, M), then (L, M)). Same action and basis as before the delta, so no extra restages. |
| A3: `sameRendition` throws | `evaluate` rejects, so the decide job fails and the check is red with a dispatch retry. This cannot happen in production: the workflow passes exact SHAs, and git failures return false rather than throw. |

### (b) Owner-merge violation (`EX-B`)

The record is restaged with trust "violation" and the PR timeline has `auto_merge_enabled`.

| Case | Observed |
| --- | --- |
| Content-baseline reuse: `authenticate(..., H, {requireTrust:false})` | Accepted: derivation `eligible-main-record`, requireTrust false, record.trust `violation`, testedSource = M |
| Same, PR merged by a non-owner | Accepted (record.trust `violation`) |
| Production: `authenticate(..., M)` with the default options | Refused: code `MERGE_OWNER_VIOLATION`, "auto-merge was enabled; the owner merge must be manual" |
| Production: explicit requireTrust true | Refused (same error) |
| `validateRecordPath` given the trust-free authentication | Refused: "production requires an owner-trust record" |
| Owner-merged PR whose record is a violation (inherited) | Refused: "owner-merge violation record: no automatic production" |
| actions.cjs `verifyContentBaseline` replays the reuse authentication (requireTrust:false) | Equal, as designed: the baseline is accepted, but M itself must still pass the owner-trust path |

Other checks:
- In admission.cjs `verifyMerge`, `verifyOwnerMerge` runs before the tree comparison. A violation therefore always produces the typed code, never `treeDiffers`.
- `identityReport` now matches on the code instead of the message. The prototype-admission tests pass 15/15.
- Existing suites: tests/main-restage.test.cjs passes 69/69, tests/content-baseline.test.cjs passes 15/15, tests/prototype-admission.test.cjs passes 15/15.

## Findings

### EX10-1 (Low): a rendition-only carry restage reports "output differs" when the plain output is equal

- **Location:** tools/staging/main-restage.cjs. In `carriedInput`, the rendition comparison is folded into `equal`. `decide` then sets the cause to `'drift: output differs from the record of ' + L`. The new test only asserts this prefix.
- **Mechanism:** The plain manifest equals L's record. Only the `effectInputs` differ. The status and the PR/issue comment still say the output differs.
- **Why it matters:** SITE-STAGING says a restage comments "with its cause, also when the output was equal", and defines output as the plain manifest. An owner who compares the plain manifests finds them equal, and the comment does not point at flight.css or any other Color input.
- **AC impact:** AC04 restage comment (plan section 7), cause clarity only. The decision itself is correct and safe.
- **Treatment:** Report the reason separately, for example "the Color rendition inputs differ from the record of <L>", when the manifest is equal but `sameRendition` is false. Update the test oracle to match.
- **Regression owner:** tests/main-restage.test.cjs ("rendition: …" test).

### EX10-2 (Low): when a carriable record exists, the drift cause hides why the staged head was refused

- **Location:** `evaluate` and `decide`. The cause wins over the hint: `reason: cause || hint`.
- **Mechanism:** Case A1: the owner staged H, then merged it with equal output, but main had meanwhile changed flight.css. The owner reads "drift: output differs from the record of <C>". The real reason the staged head was refused, "the Color rendition inputs differ from the staged head", appears only when no record exists (A1b).
- **AC impact:** Understandability only. The outcome is correct: a restage.
- **Treatment:** When `stagedHeadInput` refused because of the rendition, append its hint to the drift cause. Alternatively, document the cause text in the guide.

### EX10-3 (Low, guide): the guide wording is incomplete and the carried row is ungrammatical

The file is guides/SITE-STAGING.md, in the section "Main restage after merge".
- The restage row's "When" column ("Output differs, no usable record …") does not list "Color rendition inputs differ". Only the paragraph after the table says it.
- The carried row reads "… and L's chain is readable and whose root staging evidence outlives …". The "whose" is left over from the old sentence.
- An operator is not told what cause text a rendition-caused restage shows (see EX10-1 and EX10-2). They are also not told that this restage is expected after any change to a `effectInputs` file on main, and that a PR updated with main and restaged is reused (staged-head).
- The new content-baseline sentence ("… and so does reuse of an owner-merge violation's restaged record, because reuse does not require owner trust. A violation merge itself never reaches production") matches the behaviour I observed. It does not say that reuse falls back to a platform build until the violation's restage has written its record. That follows from the existing fallback, so it is a nit.

Its source line is also much longer than its neighbours (wrapping nit).

- **AC impact:** AC04 guide accuracy, minor.
- **Treatment:** Add "Color rendition inputs differ" to the restage row and fix the carried row's grammar. Optionally name the cause text.

### EX10-4 (Info, residual): the rendition input list covers direct files only

- **Mechanism:** `renditionInputs` is `effectInputs` (8 files). The Color rendition also loads modules and data that are not in that list:
  - tools/staging/color.cjs loads tools/site/edition-retention.cjs, tools/site/snapshot.cjs and tools/quality/artifact.cjs, and reads site/retained/manifest.json.
  - tools/site/export.cjs loads tools/site/standalone.cjs and tools/build_site_previews.cjs.
- **Why it is only informational:** Most of these also feed the plain build (build.cjs and artifact.cjs use snapshot.cjs and site/retained/manifest.json), so a change to them normally changes the plain manifest. edition-retention.cjs is used only by the Color rendition and by release. I could not show a concrete case where only the rendition changes.
- **Treatment:** Record this as a residual of the `effectInputs` contract (owned by tools/site/effects.cjs and shared with review-flow), or add a test that the list is closed over the rendition's dependencies.

## Journeys with no findings

- Common case, no `effectInputs` change: carried and staged-head decisions are unchanged and no extra restages occur.
- `sameRendition` fails closed on an unknown commit, a missing repository or cwd, and a non-SHA argument.
- The decide job checks out full history (`fetch-depth: 0`) and uses the same cwd as `mergeBase`.
- A violation record is reused by the trust-free content-baseline reader and refused on every production path.
- The identity report still records the violation.

## Proposed regressions (not executed as suite cases)

| Case | Owner |
| --- | --- |
| EX10-1: rendition-only carry produces a distinct cause | tests/main-restage.test.cjs (main-restage profile) |
| EX10-2: staged-head refused for rendition while a carriable record exists; the cause names the rendition | tests/main-restage.test.cjs |
| `verifyContentBaseline` with a violation-record baseline is accepted, while `validateRecordPath` on the same release refuses | tests/main-restage.test.cjs or the release actions tests |
