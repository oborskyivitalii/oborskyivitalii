# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 7 (delta)

Role: Exploratory / Interaction QA. This is an independent first judgment, written before peer reconciliation. As input I read only my own role's round 6 report (git 05fe79fe, review/issue-221/ac04b-round6/exploratory.md), the fix commit 3bed3a39 and the head sources. I read no round 7 peer outputs. I treated the claims in the fix commit message as claims to verify.

## Identities and environment

- **Candidate:** PR 241, branch work/issue-221-drift, head `a02912c198969adddaceb3124fb9c6f7057e5d44`. Base `26afbf03`, which equals the current main tip.
- **Previous reviewed head:** `05fe444644f9f76f4d5fc7680a159538e47ed46e` (round 6).
- **Fix under re-check:** `3bed3a39`. After it, only RI files, the review-rounds record and workflow-guide-evidence.json changed. No tool, workflow, guide or test changed after 3bed3a39.
- **Contract blobs:** agents/reviewers/README.md 68796daa; exploratory-interaction-qa.md 8b07e0a4. Both are unchanged since round 6.
- **Source blobs at the head:**
  - tools/staging/main-restage.cjs: e000c2c9 (round 6: cf614f36)
  - .github/workflows/site-main-restage.yml: 75f0563e (round 6: 9de7948a)
  - guides/SITE-STAGING.md: 2a60cda2 (round 6: 4d0c95d9)
  - tests/main-restage.test.cjs: 10510d4a (round 6: dc09d226)
  - .github/acceptance/issue-221.json: c0ffe3cf (round 6: 802621af)
- **Environment:** a container with read-only `gh api` REST access, and a clean clone at the head. GIT_CONFIG_* and GIT_ASKPASS were unset for every node run.
- **Scratch (/tmp/expB-r7):**
  - `prev/` is a `git archive` of 05fe4446, used as the A side of an A/B comparison.
  - `scripts/` holds the round 6 world/r5/r6/staged scripts. The only change to them is that the loudness formula now includes `outcome.notify === true`, which mirrors YAML:841 at the head. On the previous head `notify` is undefined, so the formula behaves the same there.
  - `scripts/r7.cjs` adds the new journeys P1 to P6.
  - Every script runs against both trees. Outputs: `*-prev.out` and `*-head.out`.
  - The scripts call the real `evaluate` (and through it `decide` and the new helpers), `outcome`, `statusText`, `stagedHeadEvidence` and `acceptedFromRecord`. They build the check text, conclusion and comment decision the same way as site-main-restage.yml:830-846.
- Nothing was written to the repository or to GitHub.
- **Limits:**
  - These are stubbed module runs plus tabletop reading of the YAML. They are not runner proof.
  - Not exercised: Sigstore, Cloudflare, real artifact expiry, GitHub concurrency scheduling, the actual `needs.decide.result` for a timed-out job (the fix assumes it is `cancelled`), and rerun-attempt job lists.

## Charter and bound

1. Re-walk F6-1, F6-2 and F6-3 against 3bed3a39.
2. Regression-check the refactor of `evaluate` into helpers (`evaluationContext`, `supersededBy`, `clearsViolation`, `rangeInputs`, `stagedHeadInput`, `carriedInput`). Run every round 5 and round 6 owner journey on the previous head and on this head, and diff the outputs:
   - equal output;
   - drift;
   - violation;
   - inherited violation;
   - drift, chain or build failure after a violation;
   - staged owner PR after a violation;
   - dispatch with failing lookups;
   - overtaken runs with and without a failure;
   - cancelled decide on current and on moved main;
   - short evidence;
   - bootstrap;
   - direct push.
3. New probes P1 to P6 on the changed behaviour: walk stops, the authentication gap, the dispatch/supersession race, hint precedence, dispatch with every lookup failing, and the cancelled-decide comment matrix.
4. Live CI on the head and the PR mergeable state.

Bound: 3 scripts from round 6 (22 journeys, a 21-row matrix, 13 N-steps, 5 staged cases) and 6 new probes, each run on both trees, in one session.

## Executed checks

| Check | Expected | Observed |
|---|---|---|
| `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | pass | **116/116 pass** (112 in round 6) |
| r5.cjs, prev vs head | Only intended rows differ | 2 diffs: the direct-push wording ("instead of carrying" became "instead of recording"), and the cancelled-decide rows (F6-2 and notify). All other rows are byte-identical, including the 21-row matrix. |
| r6.cjs, prev vs head | N1 note removed; N6 dispatch restages; N7 wording | Exactly these, plus the direct-push wording in N3 |
| staged.cjs, prev vs head | identical | identical (`stagedHeadEvidence` is unchanged) |
| r7.cjs, prev vs head | see P1 to P6 | see below |

## Round 6 findings: re-walk against 3bed3a39

| R6 | Verdict | Evidence |
|---|---|---|
| **F6-1:** clearance claimed after a staged-head owner record | **Fixed** | main-restage.cjs:560-575 (`clearsViolation`), :566: `value?.trust === 'owner-merge'` stops the walk for any basis. Journey N1: M's drift comment no longer carries the clearance sentence, and the previous head still had it (r6 diff). P1 (V, staged-head S, carried C, then M drift): no sentence, and production for C is OK with root = PR staging run 80. The guide wording is updated at SITE-STAGING.md:756-760. The secondary case (an owner record between V and M that fails to authenticate) is **not** addressed; see F7-1. |
| **F6-2:** a cancelled decide on moved main suggests a refused dispatch | **Fixed** | main-restage.cjs:826-838. On moved main the text is now "the decision was cancelled after main moved; the newer main is decided by its own run.", neutral and quiet (or with the AC03 sentence, loud, for a violation). On current main the old text is kept and it now comments (`notify: !mainMoved`; YAML:841). This is a deliberate behaviour change; see O-1. |
| **F6-3:** a dispatch still fails on the record-index and getBranch lookups | **Fixed** | main-restage.cjs:668-680. A dispatch builds `evaluationContext` (record index) only inside try/catch, for the note, and skips `supersededBy`. N6: with listWorkflowRuns 502 or getBranch 502 the dispatch now restages ("Cause: owner dispatch retry."). On the previous head it threw ("decision failed"). P5: with listWorkflowRuns, getBranch, getCommit, listPRs and timeline all failing, both an owner dispatch and a violation dispatch restage with the correct trust. The acceptance wording (issue-221.json:31) is narrowed to "every range, merge-base, trust, chain or record lookup". This is accurate for `evaluate`. The YAML decide step still calls `commitInfo`/getCommit before `evaluate` (YAML:209), and that call is outside the claim. Test titles: tests/main-restage.test.cjs:1935 still says "even when every lookup fails", and :2238 now really covers the index and getBranch. |

## Refactor equivalence: what the owner sees

Apart from the rows listed below, every owner journey gives the same `evaluate` decision, decide summary, Main staging conclusion, comment decision and production result on both heads:

- J1 to J8;
- J2b, J2c, J2d, J4b, J4c, J4d, J4e;
- N2 to N5;
- the overtaken/failure matrix;
- the 5 `stagedHeadEvidence` cases.

Intended differences:

- N1 and P1: no clearance sentence (F6-1).
- N6 and P5: a dispatch restages instead of "decision failed" (F6-3).
- Cancelled decide rows (F6-2 and notify).
- The direct-push Cause now ends "restaged instead of recording" instead of "carrying" (main-restage.cjs:151). This is not mentioned in the commit message. It is more accurate, because a staged-head record is also refused.

Two behaviour changes that are not called out in the commit or tests (both benign, see O-2 and O-3):

- **P3, dispatch race:** M is dispatched while it is main, but main moves to N, and N gets a record, before decide runs.
  - Previous head: decide returned `superseded by N`.
  - This head: the dispatch restages.
  - At status-close, `mainMoved` makes it "neutral, quiet: main moved past this commit before the run finished; the newer main is decided by its own run". The publish guard, lock and promote refuse once main has moved, so nothing is deployed or recorded. The cost is wasted build/full compute; the owner-visible result is equivalent.
- **P4, hint precedence:** the staged-head evidence is short *and* the carry chain cannot be followed.
  - Previous head: the Cause named the chain, because the chain hint overwrote the staged hint.
  - This head: the Cause is "the staged head evidence expires within the margin" (`fromHead.hint || fromRecord.hint`, :695).
  - Both causes are true and the action is the same.

### Cancelled-decide matrix at the head (P6)

| decide | main | owner/violation | Main staging | comment |
|---|---|---|---|---|
| cancelled | current | owner | neutral, "the decision was cancelled (a newer run for this commit decides it, or it timed out; dispatch Site main restage if no other run follows)" | **yes** (new) |
| cancelled | moved | owner | neutral, "...cancelled after main moved; the newer main is decided by its own run" | no |
| cancelled | current | violation | neutral, the same plus the AC03 sentence | yes |
| cancelled | moved | violation | neutral, the moved-main text plus the AC03 sentence | yes |
| failure | current | owner | failure, "decision failed: the decision did not finish. Retry by dispatching…" | yes |

## Findings (all Minor; nothing fails open, writes a wrong record or blocks a merge)

### F7-1. Minor (carried from the F6-1 secondary case): the clearance sentence is still claimed when the owner record that cleared the violation no longer authenticates

**Source:** main-restage.cjs:565. `authentic()` returns null for an index entry whose attestation or artifact cannot be verified. The walk then treats the entry as unrecorded, falls through to `mergeTrust`, and keeps walking until it reaches V's record (:567). It then returns true.

**Journey P2 (r7-head.out):**
1. V is merged and records a violation.
2. R inherits the violation, restages and records owner trust. Its comment says it cleared the violation, which is correct.
3. R's record later fails verification (in the stub, `gh attestation verify` exits 1 for R's run; in practice the artifact expired or was deleted).
4. The next owner merge M drifts. Its comment says again: "This restage cleared an earlier owner-merge violation in main history…".

**Why it matters:** the owner is told twice that the same violation was cleared, and the second claim is false because R already cleared it. The likelihood is low (it needs an unverifiable owner record within 50 first parents). It affects only status accuracy (AC03 visibility). The decision and production are not affected. The guide says "a lookup error means no note" (SITE-STAGING.md:758-760), but here an unverifiable record produces a note instead of no note.

**Treatment (either):**
- In the walk, stop with no note at an index entry that does not authenticate. This is consistent with "a lookup error means no note", and errs toward silence.
- Or record the limitation in the guide sentence.

**Regression (tests/main-restage.test.cjs):** V, then a restaged owner R whose verification fails, then a drifting M must give no `clearsNote`.

### F7-2. Minor/cosmetic: a stale comment and a stale test title after the fix

- main-restage.cjs:824-825 still says "Neutral and quiet; a dispatch remains if no other run follows". The next line and the code (:831 `notify: !mainMoved`) now comment while M is main.
- tests/main-restage.test.cjs:1935: "an owner dispatch always restages, even when every lookup fails". The acceptance text was narrowed to the evaluate lookups; `commitInfo` in the YAML can still fail a dispatch decide.

**Treatment:** update the comment, and narrow the title to match issue-221.json:31.

## Observations (not findings)

- **O-1:** the new comment for a cancelled decide on current main is also posted when the decide group cancels a queued older run because a newer run for the same SHA is pending. This needs at least two pending runs for one SHA, for example two dispatches behind a running push decide. The comment hedges ("a newer run for this commit decides it, or it timed out; dispatch … if no other run follows"), so it is honest but noisy in that rare case. The fix accepts this trade-off to surface timeouts. Whether GitHub reports a decide timeout as `needs.decide.result == 'cancelled'` was not observed. If it reports `failure` instead, the red "decision failed … Retry by dispatching" row applies, which is also correct.
- **O-2:** a dispatch no longer checks supersession at decide (P3). The resolve job already refuses a dispatch for a non-tip SHA, and the later guards refuse once main has moved, so only a narrow race spends a build. The guide's "superseded" row (SITE-STAGING.md:745) still holds for the final status.
- **O-3:** the hint precedence changed (P4); both causes are true.
- **O-4:** a dispatch whose record-index lookup fails loses the clearance note even when V exists (N6, "listWorkflowRuns 502"). This is the intended best-effort behaviour, and it is documented.
- **O-5 (unchanged from round 6):** nested parentheses in the decide-summary reasons. The reason a staged head was refused is still only in the decide log.

## Live CI on the head (REST, read at review time)

- **Change admission:** failure, title "blocked". Its only blocking obligation is **Draft-deferred** (digest fe86b87d…, lane current-full-route).
- **Staging admission:** failure ("Change admission blocked"). This follows from the change admission result.
- **Deferred by the draft (skipped):** `Owning issue deterministic acceptance mapping`, `checks`, Local navigation and RI freshness, and the preview/staging admission observations.
- **Site preview:** run 46695266636 has `target`, `candidate` and `build` succeeded. **`publish` was still in progress**, so the later jobs were not observed.
- **Delivery observation** and **container:** success.
- **PR state:** `draft: true`, `state: open`, `mergeable: true`, `mergeable_state: blocked`. Head a02912c1; base 26afbf03, which equals the main tip.
- **Before readiness:** the required checks still have to run on a ready-for-review head.

## Proposed regressions (owner: tests/main-restage.test.cjs; the profile row is already registered)

1. **F7-1:** V, then a restaged owner R whose record fails verification, then a drifting M must give no `clearsNote` (or the documented behaviour).
2. **O-2:** a dispatch when main has moved and the newer commit is recorded: assert restage, and that status-close gives neutral/quiet through `mainMoved`, so the change is pinned rather than accidental.
3. **F7-2:** narrow the title of the test at :1935.

These are proposals. The journeys ran as scratch scripts only and are not suite cases.

## Verdict

**Round 6 findings:** F6-1, F6-2 and F6-3 are fixed. This is verified by A/B journeys on the real modules (prev 05fe4446 vs head) and by 116/116 node tests.

**Refactor of `evaluate`:** it preserves every owner-visible result except the intended changes and two benign, unannounced ones (the dispatch race and the hint precedence).

**New findings:** two Minor ones (F7-1, the F6-1 authentication edge case that remains; F7-2, a stale comment and test title). Nothing blocks moving to ready-for-review. The draft-deferred required checks and the preview `publish` still have to complete on a ready head.
