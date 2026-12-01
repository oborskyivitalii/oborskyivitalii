# Issue 221 AC04 part 2 (PR 241): Requirements & Acceptance review, round 10 (delta)

- Role: Requirements & Acceptance Reviewer. Fresh, independent execution under agents/reviewers/requirements-acceptance.md and agents/reviewers/README.md.
- Candidate: branch work/issue-221-drift, head `e3f9778837b6e0a00e92966585328e391530f0f9`. Delta reviewed: `d6794f6a..e3f97788` (bbcb7fcf, a3155093, 615fcff6, 2804cf96, e3f97788).
- Workspace: my own clone `/tmp/r10/req-clone` (git clone --no-local, detached at e3f97788). The only thing copied from the original is `tools/quality/toolchain/node_modules`. Nothing was modified, committed, pushed or posted.
- Sources read: issue 221 body and all comments (gh api, read only), `.github/acceptance/issue-221.json`, plan `review/issue-221/2026-12-01-ac04-drift-plan.md` (rev 3 to 3.4 plus the deviation list), round record `review/issue-221/2026-12-01-ac04b-review-rounds.md`, the PR 241 body (read only, still Draft, head e3f97788), and the delta's code, tests, workflow and guide.
- Peer outputs for round 10 were not read.

## Verdict

**Pass, with 0 blocking, 0 major, 2 minor and 3 nits.** From a requirements view the PR is ready to leave Draft. I recommend applying R10-m1 (disclosure) before the owner decides the merge, because the owner's RESIDUAL list should be complete when they decide.

## Question 1: does change 1 let a violation reach production in a way the owner decisions forbid?

**No. The change is limited to the trust-free readers.**

What the code does:

- `tools/staging/admission.cjs:234-253`: `verifyOwnerMerge` now throws `code: MERGE_OWNER_VIOLATION`. It throws for both owner-rule failures, a merge by someone else and an `auto_*_enabled` event.
- `identityReport` (`admission.cjs:269-275`) now classifies by that code instead of matching `/owner|auto-merge/` against the message. That is the same or stricter: an untyped error that mentions "owner" is no longer turned into a violation.
- `verifyMerge` (`admission.cjs:299`) still runs the owner check first, so every violation raises this error before the tree check runs.
- `tools/release/staging-policy.cjs:110-113`: the fallback to `authenticateRecord` happens for this code only when `options.requireTrust === false`.

Who passes `requireTrust: false`:

- `tools/quality/content-baseline.cjs:567`, for content-baseline reuse.
- `tools/release/actions.cjs:149` `verifyContentBaseline`, which re-authenticates the baseline that the candidate recorded and requires `deepEqual`.

Production's own release authentication keeps owner trust in three places:

- `.github/workflows/site-release-candidate.yml:59` and `actions.cjs:159` `publicInputs` call `authenticate` with the default, so `requireTrust` is `true`. For a violation the error is rethrown.
- If a drifted violation ever reached the record path, `acceptedFromRecord` (`main-restage.cjs:488`) refuses it because `productionEligible` is false.
- `validateRecordPath` (`staging-policy.cjs:240-244`) asserts `requireTrust === true` and `productionEligible`.

The test `tests/main-restage.test.cjs:1068-1082` covers the split: the default trust still rejects with "not made by the owner", and `requireTrust: false` returns `derivation: eligible-main-record` with `requireTrust: false`.

What can reach production after this change:

- A later owner PR P, branched after a violation V, may reuse V's **restaged** generation as its content baseline. The violation itself always restages, per AC03, D-4 and `decide`.
- P is still staged under the owner (automatic owner staging of the composed output). P is merged by the owner, and its release authenticates P with owner trust.
- So V's changes reach production only through a later owner-staged change. That matches:
  - the guide record rationale: "that merge commit is never eligible for automatic production (its changes can be, through a later owner-staged main)";
  - the owner decision of 2026-12-01: "That restage makes the violation's changes eligible for production";
  - AC03: no automatic production after a violation. Production stays a manual owner dispatch, and AC05 is not implemented.
- The bytes reused are those of the trusted main restage run of V's tree, which passed the full restage job table. `inspectAccepted` still binds platform fingerprints to the candidate.

Plan traceability:

- Plan rev 3.3 §6.6 ("trust not required for reuse") and rev 3.4 "Content baseline (M-4)" (`acceptedFromRecord(..., {requireTrust})`, content baseline with `false`) already asked for exactly this. Before bbcb7fcf it was not reachable: the untyped owner assertion came before the tree check, so the reuse failed and P fell back to the platform build.
- Change 1 therefore completes planned behaviour; it is not new scope.
- m-8 ("a violation merge itself never reaches production") still holds.
- m-g, the plan note that a drifted violation has no manual production path until a later owner merge restages, is unchanged.

## Question 2: does change 2 change owner-decided behaviour?

**Partly.** The direction is right, but it adds an equal-digest restage class that is not disclosed like the earlier ones. See R10-m1.

- `main-restage.cjs:28-38` `sameRendition`: `git diff --quiet a b -- effectInputs`. Any non-zero or null status means "different".
- Staged-head (`main-restage.cjs:613-616`) now needs `sameRendition(H, M)`.
- Carried (`main-restage.cjs:663-668`) needs `sameRendition(L, M)` on top of the equal plain manifest.
- It is wired in `.github/workflows/site-main-restage.yml:197`. The decide checkout uses `fetch-depth: 0` at `github.sha`, so L, H and M are present and a missing-object failure should not occur in normal runs.

Why this is correct against D-1 and D-2:

- The plain manifest is taken before the Color rendition (plan rev 3.3 §4).
- The staged and production generations do carry the rendition, and the record path reuses the staged generation.
- Without this check, a carry or staged-head record could bind M to a staged rendition that M does not deliver. That contradicts D-1 ("production may follow a successful staging of a main commit") and D-2 ("the merged output is compared with the last staged output").
- Transitivity holds along a chain: every record written after this change checks its link. No pre-change records exist on main, because the restage workflow is new.

Effect on D-7:

- In the project's AC01 terminology, "output" is the plain digest, as in the DRIFT-RUN gate text "an output-equal merge restages nothing once a first record exists".
- Under that reading, change 2 adds restages that D-7 ("An output-equal drift does not restage") excludes:
  - (a) equal plain digest but different rendition inputs, for example a Color-only merge on main after H's merge-base;
  - (b) a git failure of the diff.
- These cases are rare and fail closed, but they belong to the same class that R4-M1 and R5-m3 required to be listed in the plan deviations, the guide and RESIDUAL.

## Findings

### R10-m1 (minor, disclosure): the rendition-input restage is not in the owner's list of equal-output restages beyond D-7

- **Evidence:**
  - `guides/SITE-STAGING.md:772-778` lists bootstrap, evidence lifetime, chain bound and direct push as "beyond the literal D-7 ... open for the owner at closure (RESIDUAL)". It does not list the rendition-input difference or the git-failure restage. The rendition rule appears only in the table and in the paragraph at lines 752-755.
  - The `restage` row's "When" column (`SITE-STAGING.md:749`) does not name it either.
  - Plan deviation "Other equal-output restages (round 4 R4-M1)" (`2026-12-01-ac04-drift-plan.md:606-611`) was not updated. The delta does not touch the plan.
  - The PR body's RESIDUAL list ("bootstrap, evidence lifetime, chain bound, direct push") was not updated.
  - The DRIFT-RUN gate in `.github/acceptance/issue-221.json` still promises "an output-equal merge restages nothing once a first record exists", with no qualification.
- **Mechanism:** The owner decides RESIDUAL at AC04 closure from these lists. A restage with an equal plain digest caused by rendition inputs or a git failure would look like an undisclosed D-7 deviation, or like a DRIFT-RUN contradiction.
- **AC impact:** AC04 RESIDUAL and DRIFT-RUN gate completeness. Behaviour is not affected.
- **Treatment:** Two options:
  - either add "Color rendition inputs differ (or cannot be compared)" to the guide list, the plan deviation entry, the PR body RESIDUAL list and the DRIFT-RUN wording;
  - or state explicitly in the guide and plan that a rendition-input difference counts as an output difference under D-2 (delivered bytes), not as an equal-output restage, and still list the git-failure case.

### R10-m2 (minor, status truthfulness): a restage caused only by rendition inputs is reported as "output differs"

- **Evidence:**
  - `main-restage.cjs:211-213`: if `carried.record` exists and `!carried.equal`, the reason is `drift: output differs from the record of <L>`.
  - That reason takes precedence over the staged-head hint "the Color rendition inputs differ from the staged head" (`main-restage.cjs:615`, `evaluate` passes `fromHead.hint || fromRecord.hint` only as a fallback).
  - The new test pins this wording: `tests/main-restage.test.cjs:2591-2593` asserts `/^drift: output differs from the record of /` for a carried case where the plain manifests are equal.
- **Mechanism:** The guide says a restage comments "with its cause, also when the output was equal" (`SITE-STAGING.md:781`), and the AC04 DRIFT scope says "each restage names its cause". Here the plain output is equal, but the comment says the output differs.
- **AC impact:** AC04 DRIFT, the claim that each restage names its cause, and the owner-visible status. It fails closed and has no trust or publication effect.
- **Treatment:** Two options:
  - give the carried rendition mismatch its own reason, for example "the Color rendition inputs differ from the record of <L>", by keeping a separate flag next to `equal`;
  - or state in the guide that "output differs" includes the rendition inputs.

### R10-n1 (nit): the AC04 automated_scope does not mention either new rule

- `.github/acceptance/issue-221.json` AC04 still reads "Content-baseline reuse of a drifted or waived-head merge reads the same record (wiring only; no fixture runs that path)".
- It does not mention the trust-free reuse of a violation's restaged record. That reuse now has a policy-level fixture, while the end-to-end content-baseline path is still wiring only.
- It does not mention the rendition-input condition on staged-head and carried.
- The text is not false, only incomplete. Consider one clause for each.

### R10-n2 (nit): the "any git failure restages" sentence is slightly too broad

- `SITE-STAGING.md:755`: if `sameRendition(H, M)` fails but `sameRendition(L, M)` succeeds and the manifests match, the merge records `carried` and does not restage.
- More precise wording: "any git failure makes that evidence unusable".

### R10-n3 (nit): grammar in the carried row

- `SITE-STAGING.md:748`: "and L's chain is readable and whose root staging evidence outlives ..." mixes two constructions.
- Suggested: "L's chain is readable and its root staging evidence outlives seven more days".

## Documents: are they truthful?

| Statement | Location | Result |
| --- | --- | --- |
| staged-head needs the Color rendition inputs of H and M to be equal | SITE-STAGING.md:747; main-restage.cjs:615 | True |
| carried needs the rendition inputs of L and M to be equal | SITE-STAGING.md:748; main-restage.cjs:668 (`entry.sha`, `main`) | True |
| `effectInputs` from `tools/site/effects.cjs`, compared by `git diff` | SITE-STAGING.md:752-754; main-restage.cjs:30 (`review-flow.colorInputs` = `effects.effectInputs`); test 2597 | True |
| any git failure restages | SITE-STAGING.md:755 | Broadly true; see R10-n2 |
| content-baseline reuse reads an owner-merge violation's restaged record because reuse does not require owner trust | SITE-STAGING.md:794-796; staging-policy.cjs:110; content-baseline.cjs:567 | True |
| a violation merge itself never reaches production | SITE-STAGING.md:796 | True (see Question 1) |
| production falls back only for tree-differs and waived-head (PR body) | PR body; staging-policy.cjs:110 | True for production. The trust-free fallback is not named in the PR body; optional |
| Guide record rationale: round 9 addition | workflow-guide-evidence.json | True. `scope_sha256` was not recomputed by me (see Limits) |

## Intent and AC trace matrix (delta)

| Intent or decision | Check or gate | Observed |
| --- | --- | --- |
| AC03/D-4: violation means no automatic production | `main-restage.test.cjs:1068-1082`; `validateRecordPath`; `acceptedFromRecord` | Pass. Production rejects, the trust-free reader accepts |
| Plan M-4/§6.6: content-baseline reuse is trust-free | staging-policy.cjs:110; test 1075-1082 | Implemented at policy level; the end-to-end content-baseline path for a violation is not run by a fixture (R10-n1) |
| D-1/D-2: carried and staged-head bind the staged bytes M delivers | rendition tests at `main-restage.test.cjs:2568-2610` | Pass |
| D-7: an output-equal drift does not restage | guide list, plan deviations, RESIDUAL | New equal-digest class not disclosed (R10-m1) |
| AC04: each restage names its cause | decide reason | Carried rendition mismatch is reported as "output differs" (R10-m2) |
| m-8 | guide 796; production paths | Unchanged and true |
| Owner decision 2026-12-01 (inherited violation) | unchanged code | Not affected by the delta |

## Checks I ran (in /tmp/r10/req-clone at e3f97788)

| Check | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs` (Node 22.23.5) | 69 of 69 pass, after copying the quality toolchain `node_modules`. Without them, test 14 cannot load `yaml` |
| `node --test tests/prototype-admission.test.cjs` | 15 of 15 pass |
| `node --test tests/content-baseline.test.cjs` | 15 of 15 pass |
| `python3 -m unittest tests.test_issue221_acceptance.Issue221AcceptanceTests.test_merge_drift` | OK |

## Limits

- I could not run `check_ri_ci.py guide-review`, because the publishing toolchain `node_modules` are absent in the clone and copying them is outside my allowed actions. So `scope_sha256` freshness was not independently confirmed.
- I ran no mutation testing; that belongs to White-box QA.
- I made no live GitHub runs. DRIFT-RUN behaviour, including the real `git diff` inside the decide job, is not observed.

## Open items and next gate

- Before the owner's merge decision: R10-m1 (RESIDUAL and DRIFT-RUN disclosure), and optionally R10-m2.
- Unchanged open items for the owner at AC04 closure: RESIDUAL (m-8, the equal-output restages beyond D-7, the refused identical-tree limitation), then RULESET and DRIFT-RUN.
