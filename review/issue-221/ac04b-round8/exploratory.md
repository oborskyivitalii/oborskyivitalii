# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 8 (final delta)

Role: Exploratory / Interaction QA. This is an independent first judgment, written before peer reconciliation. As inputs I read the common contract, my role prompt, my own round 7 report (git 7dd36638, review/issue-221/ac04b-round7/exploratory.md), fix commit b5e4fc2f and the head sources. I read no round 8 peer output. I treated the claims in the fix commit message as claims to check, not as facts.

## Identities and environment

- **Candidate:** PR 241, branch work/issue-221-drift, head `d99ab4c12829d70a8b77d52634b9ffa8b045b99e`. Base `26afbf03`, which is also the current main tip.
- **Previous reviewed head (round 7):** `a02912c198969adddaceb3124fb9c6f7057e5d44`.
- **Fix under re-check:** `b5e4fc2f`. The commits after it (a2a902a7, 548e91ae, d99ab4c1) change only RI files, the review-rounds record and workflow-guide-evidence.json. No source, workflow, guide or test changed after the fix.
- **Contract blobs:** README.md 68796daa; exploratory-interaction-qa.md 8b07e0a4. Both are unchanged.
- **Source blobs at the head:**
  - tools/staging/main-restage.cjs: a29f78a5
  - tests/main-restage.test.cjs: 69b272cb
  - guides/SITE-STAGING.md: 14de2a37
  - .github/workflows/site-main-restage.yml: 8c7b7332
  - .github/acceptance/issue-221.json: 7779fe70
- **Environment:** a container with a clean clone at the head (`git status` is empty) and read-only `gh api` REST access. For every node run I unset GIT_CONFIG_* and GIT_ASKPASS.
- **Scratch (/tmp/expB-r8):**
  - `prev/` is a `git archive` of a02912c1 (the A side).
  - `scripts/` holds the round 7 scripts unchanged (world, r5, r6, r7, staged), plus the new `r8.cjs` (Q1 to Q5).
  - Each script ran against both trees. Outputs are `*-prev.out` and `*-head.out`.
  - The scripts call the real `evaluate` (and through it `decide`, `clearsViolation` and the other helpers), `outcome`, `statusText`, `stagedHeadEvidence` and `acceptedFromRecord`. They build the check text, conclusion and comment decision the way site-main-restage.yml:836-843 does.
- Nothing was written to the repository or to GitHub.
- **Limits:**
  - These are stubbed module runs plus a tabletop reading of the YAML. They do not prove behaviour on a runner.
  - Not exercised: Sigstore, Cloudflare, real artifact expiry, concurrency scheduling, and the `needs.decide.result` value for a timed-out job.

## Charter and bound

1. Re-walk F7-1 and F7-2 against b5e4fc2f.
2. Re-run every owner journey from rounds 5 to 7 on the round 7 head and on this head, and diff the outputs. This covers:
   - P2;
   - drift after a violation (J2b), chain short (J2c) and build failed (J2d) after a violation;
   - a staged owner PR after a violation (J4b, P1);
   - dispatch (J4c, J4d, J4e, J8, N6, P3, P5);
   - the cancelled-decide matrix (J9, P6).
3. New probes Q1 to Q5 on the changed walk: any unauthenticated record in the walk, at each position.
4. Live CI on the head, and the PR mergeable state.

Bound: 5 scripts (about 50 journeys or matrix rows), each run on both trees, in one session.

## Executed checks

| Check | Expected | Observed |
|---|---|---|
| `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | pass | **120/120 pass** (116 in round 7; the 4 new tests are the round 7 corrections) |
| r5.cjs, prev vs head | identical | identical, including the J9 overtaken/cancelled matrix (21 rows) |
| r6.cjs, prev vs head | identical, apart from the walk change | 1 diff: N6 "dispatch, artifact download fails" (V's record cannot be downloaded) has lost its clearance note. See F8-1. |
| r7.cjs, prev vs head | P2 has no note | P2 has no note; P1 and P3 to P6 are identical |
| staged.cjs | identical | identical |
| r8.cjs, prev vs head | see Q1 to Q5 | see below |

## Round 7 findings: re-walk against b5e4fc2f

| R7 | Verdict | Evidence |
|---|---|---|
| **F7-1:** clearance claimed after an owner record that does not authenticate | **Fixed** | main-restage.cjs:565-569: a listed entry that does not authenticate stops the walk with no note. P2 (r7 diff): on the previous head, M's drift comment still said "This restage cleared an earlier owner-merge violation…". On this head the comment is just "Cause: drift: output differs from the record of …". The decision and production are unchanged. The variants Q2 (a staged-head S after V that does not authenticate) and Q4 (owner dispatch after an R that does not authenticate) also no longer make the false claim. Q3 (an older genesis record that does not authenticate, behind an authentic R) also gives no note, which is correct. A regression test was added at tests/main-restage.test.cjs:2399-2423. It tells the two heads apart: on the previous code the walk continued past P2 to V. |
| **F7-2:** stale comment and stale test title | **Fixed** | main-restage.cjs:828-830 now says "Neutral; a timeout also ends as cancelled, so while M is still main the PR is told (notify) and a dispatch remains if no other run follows". YAML:840-841 also names the notify case. The test title at tests/main-restage.test.cjs:1935 is narrowed to "the range, merge-base and trust lookups". The acceptance text is narrowed to "range-trust … lookup of the decision fails (resolving M itself can still fail it)" (issue-221.json:31). That now matches the YAML `commitInfo` call. In the guide, the supersession row and the comment sentence name the cancelled-on-current-main comment (SITE-STAGING.md:745, :769). |

## What the owner sees on this head (spot-checked texts)

- **Drift after a violation (J2b, Q5):** the comment says "Cause: drift: output differs from the record of L. This restage cleared an earlier owner-merge violation…". This is accurate. Production for M is OK (root = restage run 1002).
- **Equal output after a violation (J4):** the comment says "inherited owner-merge violation; the restage clears it". This is accurate.
- **Staged owner PR branched after V (J4b, P1):** the record is staged-head and quiet, and a later drift gives no clearance sentence. This is accurate, because V was cleared by the earlier restage.
- **Dispatch:**
  - J4c and J4d: "Cause: owner dispatch retry." plus the clearance note. Accurate.
  - J4e (dispatch on V itself): "eligible (owner-merge violation: no automatic production)". Accurate.
  - N6 and P5 (every lookup fails): the dispatch still restages with the correct trust.
- **Cancelled decide (J9, P6):**
  - On current main: neutral, with a comment that says "…a newer run for this commit decides it, or it timed out; dispatch Site main restage if no other run follows".
  - On moved main: neutral and quiet, "cancelled after main moved; the newer main is decided by its own run".
  - A violation adds the AC03 sentence and always comments.
  - All of this matches the guide at :745 and :769.

## Findings

### F8-1. Minor (new, introduced by the F7-1 fix; non-blocking): no clearance note when the violation's own record does not authenticate

**Source:** main-restage.cjs:569, `if (listed && !value) return false;`. This check runs before the `mergeTrust` check at :572, so it also applies when the listed entry is the violation merge V itself.

**Journeys (r8-head.out and r6-head.out):**
- **Q1:** V records a violation, but V's record later fails verification. The next owner merge M drifts.
  - Previous head: "…This restage cleared an earlier owner-merge violation…". This was correct, because M is the first owner restage after V.
  - This head: only "Cause: drift: …". The violation is cleared, but the comment no longer says so.
- **Q1c:** the same with an owner dispatch of M gives the same loss.
- **r6 N6 "artifact download fails":** a single transient download error on V's record has the same effect. `authenticateEligibility` swallows candidate errors (main-restage.cjs:403-408), so the entry looks unauthenticated.
- **Q1b (equal output) is not affected:** that path uses the inherited reason, and statusText still adds the clearance sentence.

**Impact:**
- This is AC03 visibility only, under-disclosure, and it errs toward silence.
- The decision, the record and production are unchanged. Production for M is OK in Q1.
- It falls within the guide's "a lookup error means no note" (SITE-STAGING.md:759-760). The AC text calls the walk "best-effort".
- Likelihood is low to moderate: it needs a transient download or verification failure on the nearest record, or an expired record. A transient failure is more likely than the false-claim case that F7-1 fixed.

**Treatment (optional):** for a listed entry that does not authenticate, check `mergeTrust(entry)` first. If the merge is a violation, return true. Otherwise return false.
- The walk goes newest first, so reaching an unauthenticated V still means that no newer owner record cleared it.
- F7-1 stays fixed, because R's own trust is owner-merge, so the walk still stops at R.
- Regression to add in tests/main-restage.test.cjs: V's record unauthenticated, then M drifts, gives `clearsNote`.
- If the authors prefer the current behaviour, add "or a record that cannot be verified" to the guide sentence at :759-760.

No other findings.

## Observations (not findings)

- **O8-1:** the new test at tests/main-restage.test.cjs:2420 makes every record fail (`stale.runner = () => status 1`). It does not isolate the R record alone. It still tells the two heads apart, so it is adequate.
- **O-1 to O-5 from round 7 are unchanged:**
  - O-1: a cancelled decide comments even for a benign same-SHA cancellation;
  - O-2: dispatch race;
  - O-3: hint precedence;
  - O-4: a dispatch whose record-index lookup fails loses the clearance note;
  - O-5: nested parentheses.
  - All of them are accepted or benign.

## Live CI on the head (REST, read at review time)

- **Change admission:** failure, "blocked". Its only blocking obligation is **Draft-deferred** (digest a4b08001…, lane current-full-route).
- **Staging admission:** failure ("Change admission blocked"). This is a consequence of the change admission result.
- **Deferred by the draft (skipped):** `Owning issue deterministic acceptance mapping`, `checks`, `Local navigation and RI freshness`, and the preview and staging admission observations.
- **Site preview PR #241 (run 46703919079):** in progress. `target` and `candidate` succeeded; `build` was in progress.
- **Non-authoritative delivery observation** and **container:** success.
- **PR state:** `draft: true`, `state: open`, `mergeable: true`, `mergeable_state: blocked`. Head d99ab4c1; base 26afbf03, which equals main.
- **Before readiness:** the required checks still have to run on a ready-for-review head.

## Proposed regressions (owner: tests/main-restage.test.cjs; the profile row is already registered)

1. **F8-1:** V's own record unauthenticated, then an owner M drifts, gives `clearsNote` (if the treatment is taken). Otherwise, pin the "no note" behaviour.
2. **O-2 from round 7, still open as a proposal:** a dispatch after main moved and the newer commit was recorded restages, and status-close gives neutral and quiet.

These are proposals only. The journeys are scratch scripts, not suite cases.

## Verdict

- **Round 7 findings:** F7-1 and F7-2 are fixed. This is verified by A/B journeys on the real modules (a02912c1 vs d99ab4c1) and by 120/120 node tests.
- **Owner journeys:** all other owner journeys produce byte-identical texts, conclusions and comment decisions.
- **New finding:** one Minor finding, F8-1, a side effect of the F7-1 fix. It only removes a true clearance note when the violation's own record cannot be verified. It is within the documented best-effort rule and never makes a false claim or a wrong decision.
- **From my role, the PR is acceptable to leave as Draft.** F8-1 does not block it. The draft-deferred required checks and the preview run still have to complete on a ready-for-review head.
