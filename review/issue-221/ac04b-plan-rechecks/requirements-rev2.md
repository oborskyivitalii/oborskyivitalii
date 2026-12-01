# Issue 221 AC04 part 2: Requirements & Acceptance re-check of plan revision 2

## 1. Verdict, identities and limits

**Verdict: revise first.** Revision 2 is a real improvement. DL-01, DL-03, DL-09 and
DL-10 are resolved. DL-06 and DL-07 are mostly resolved. DL-08 was closed in PR A.
DL-02, DL-04 and DL-05 are only partly resolved. Two new findings block
implementation: N-01 (the concurrency design loses merge decisions) and N-02 (the
trusted job can still be fed a forged digest). Five medium findings leave the
central comparison, the error handling, the reader contracts, the lookup of L, the
pre-RULESET merge methods and the restage mode underspecified. Each one has a fix
that stays inside D-1 to D-7.

**No new owner decision is needed.** Every fix follows from D-1, D-2, D-4, D-7, D-A,
D-B, merged AC01 to AC03, or GitHub platform behaviour.

| Item | Identity |
| --- | --- |
| Plan rev 2 (reviewed) | `/tmp/iter3/plan-ac04-rev2.md` sha256 `8a8c8a0e…8c73` (148 lines) |
| Plan rev 1 | `/tmp/iter3/plan-ac04.md` sha256 `058ad3f7…38c1` |
| Delta review DL-01..DL-10 | `/tmp/review-out/iter3/requirements-delta.md` sha256 `50c6407c…6419` |
| Issue 221 | REST, `updated_at` 2026-12-01T09:04:23Z. Comment 7304245448 (D-1..D-7) unchanged since 07:35:33Z. Comment 7306174166 (PR A counts) read |
| Branch | `work/issue-221-iteration3` at `0bd90871`. Blobs: `site-color-review.yml` d48c7646, `site-staging-merge.yml` 5d1e3fc3, `change-admission.yml` 508e2bfa, `admission.cjs` 5167c4d4, `lock.cjs` 5df27e92, `auto-stage.cjs` 08ea0888, `review-flow.cjs` 99797f23, `staging-policy.cjs` ea234f61, `content-baseline.cjs` 25068b2d, `delivery-admission.cjs` 3feb878c, `output-digest.cjs` bf2d162e |
| Contract | CONTRIBUTING "Independent quality agents"; `agents/reviewers/requirements-acceptance.md` |

**Limits.**

- I read the delta review because it is an explicit input for checking what DL-xx
  means. I read no other peer output for revision 2.
- I cannot verify launch isolation from inside this run.
- I ran no tests or workflows. No implementation exists for PR B.
- The GitHub platform statements below are documented behaviour (concurrency
  pending replacement, run-name contexts, the workflow_run chain limit, the
  commit-to-PR endpoint). I did not observe them live in this pass, except where the
  delta review cites run 46591649791.
- My sha256 of comment 7304245448 differs from the one in the delta review. Its
  `updated_at` is unchanged, so this is probably a difference in how the body was
  serialised before hashing, not an edit.

## 2. DL resolution table

| ID | Status | Evidence in rev 2 / residue |
| --- | --- | --- |
| DL-01 carry from unrecorded parent | **Resolved** | §1: carry only from "last main SHA L that has a success record"; absent → `restage-required`; newer restage supersedes; race → at most one redundant restage. §6 has all three DL-01 fixtures plus expiry. Residue: "last" and the lookup are undefined (N-06). |
| DL-02 payload / spoofing | **Partly** | Done: source check (§3.1), PR by `GET /commits/{H}/pulls` (§3.2), records written only by the restage-mode job (§4), authentication by producing run (§4), fixed run-name (§3.5), static and forged-artifact tests (§6). Open: the adopted `site-main-restage` group loses runs (N-01). "Re-verified (digest recomputed **or bound to M**)" still lets a forged advisory digest through (N-02). |
| DL-03 violation eligibility | **Resolved** | §3.3 outcome, not thrown, also on identity `failure`; §4 `trust`, inheritance, `productionEligible`; §6 fixtures. Minor schema residue (N-10). |
| DL-04 AC02/AC03 trigger chains | **Partly** | §3.5 covers admission writes, the `Staging admission` check, the PR comment, run-name, `auto`, `earlierAttempt`. I verified the `auto` and `earlierAttempt` claims against the code (`auto-stage.cjs:43` declines non-source paths; `earlierAttempt` counts only `Staging admission` checks, `:21-35`). Not covered: lock holder and `stillWanted` (both PR-keyed), the promote recheck step, dispatch input, concurrency and run-name branches (N-08). |
| DL-05 terminal status | **Partly** | §5 defines the owner job, the `Main staging` conclusions and the no-issue rule. Open: the group can cancel a pending decision, so a merge gets no terminal check (N-01). "Identity error → failure, no record" contradicts fail-to-stage (N-04). Check lifecycle, retries and comment volume are unspecified (N-09). |
| DL-06 merge-base definition | **Mostly resolved** | §2 gives one definition per context, fail-closed criss-cross, and the accepted PR block. Missing: the rule and test for two contexts that each have a single but different merge-base (N-11). |
| DL-07 retention | **Resolved for AC04 evaluation** | §4: self-contained record; unreadable source → `restage-required`; §6 expiry test. Overclaim: "an expired source artifact does not break verification" is false for production, which still needs the unexpired staging artifacts (`staging-policy.cjs` `item()` asserts `expired === false`) (N-05). |
| DL-08 PR A details | **Resolved (PR A)** | Comment 7306174166: 137 rows / 3,181 lines at `c794fb52` (blob `76c62fd7`). The blob is unchanged at `0bd90871`. §7 re-records the counts at PR B's head. |
| DL-09 named leftovers | **Resolved** | §7 names the `Staging admission` check runs (kept, guide text to AC06), production while main is red (AC05), and the `state.cjs`/`hosted.cjs` CLI modes. |
| DL-10 overridden AC text | **Resolved as planned** | §7: rewrite in place before final acceptance and cite D-1..D-7 and DRIFT-RUN. Also update the policy `intent` for AC04 in `.github/acceptance/issue-221.json`. It still says "unconsumed profile rows are dropped" (N-13). |

## 3. New findings

### N-01 (B): the single `site-main-restage` group cancels pending merge decisions

- **Evidence.**
  - Plan §3: the "new job set in restage mode … in a dedicated non-cancelling
    concurrency group `site-main-restage`".
  - GitHub concurrency allows one running and **one pending** run per group. A newly
    queued run cancels the pending one whatever `cancel-in-progress` says.
  - The workflow-level group expression can use only the event payload
    (`site-color-review.yml:23-33`). So every completion of "Accepted staging merge
    identity" lands in that group, including runs from closed **unmerged** PRs.
    The plan ignores those only later, after the API lookup.
- **Mechanism.**
  1. M1 is restaging, which takes about an hour with the build, full checks, lock
     and promote.
  2. M2 merges, and its decision run is pending.
  3. M3 merges, or any unmerged PR is closed. The new run cancels M2's pending run.
- **Effect.**
  - M2 gets no `Main staging` conclusion, which breaks §5 "one terminal check per
    merge".
  - If M2 was an owner-merge violation, the AC03-required visible status on the PR
    and issue is never written. That breaks D-4 and merged AC03.
  - The cheap carried and staged-head decisions also wait behind an hour-long
    restage.
- **Fix.**
  - **Per-merge group.** Give the decision run its own group, keyed to the merge:
    `site-main-merge-${{ github.event.workflow_run.head_sha }}`, or `run_id` for
    dispatch. That is the delta review's own DL-02 warning ("a pending run in the
    same group replaces an older pending one") applied to the new group.
  - **Deploys use the lock.** Serialise only the deploy, through the existing D-B
    compare-and-swap alias lock. That lock already replaced groups for exactly this
    reason (AC02 amendment). Its `stillWanted` becomes `main HEAD == M` (N-08).
  - **Idempotent decisions.** If an authenticated record or a terminal `Main staging`
    already exists for M, end the run. A second trigger for M (an unmerged PR with
    the same head, or a re-run) is then harmless.
  - **Tests.**
    - Three merges in quick succession each get a terminal check.
    - Closing an unmerged PR cancels nothing.
    - A violation during a running restage still posts its status.

### N-02 (B): "bound to M" lets a forged advisory digest waive the restage

- **Evidence.**
  - Plan §3.2: "Advisory artifacts are read only after this check and re-verified
    (digest recomputed or bound to M)".
  - The check proves that a merged PR with head H exists. It does not prove that
    *this* workflow run belongs to that merge.
  - A `pull_request: closed` run for an unmerged PR runs that PR's own YAML.
  - A second PR can exist with the same head H, from the same branch to another
    base, or from another branch name. When it is closed after PR A merged, it
    produces a run with `head_sha == H`. `GET /commits/H/pulls` still returns
    exactly one merged PR, A, so the §3.2 check passes. The forged run's
    `head_branch` can also equal A's head ref.
  - Binding the digest's `commit` field to M is a string check on attacker-written
    JSON.
- **Effect.**
  - A forged `equal` digest yields a `carried` or `staged-head` record. AC05 then
    publishes output that was never staged.
  - This breaks the AC01 rule that "the digest can only waive" when it is produced
    in a trusted secretless job of the deciding workflow. It breaks AC02 N3, under
    which authority comes only from artifacts produced by the default-branch job.
  - It is the same class of hole as DL-02.
- **Fix.**
  - **Remove the option.** The restage-mode run computes every digest it decides
    on in its **own** secretless build job: `output-digest.cjs` builds of M, and of
    H for staged-head. That job checks out the SHAs the trusted step resolved by API
    and has no secrets and no write token, the same pattern as `auto-output` in
    `site-color-review.yml:122-170`.
  - **Advisory artifacts stay advisory.** `site-staging-merge` artifacts are kept
    for humans only and never read for eligibility.
  - **Test.** An unmerged PR with the same head and a forged `equal` digest
    artifact leads to a recomputation and the correct basis.

### N-03 (M): "output digest of M equals that staging's digest" has no comparable staging digest

- **Evidence.**
  - Accepted PR stagings carry no output-manifest digest.
    - The `build` job exports `public_digest = staging-package.source.artifactDigest`
      (`site-color-review.yml:660-666`). That is a different digest from
      `output-digest.cjs` `sha256-sorted-public-path-manifest-v1`
      (`output-digest.cjs:16-43`).
    - The AC01 comparison of an automatic staging lives only in a job output
      (`auto-output.outputs.comparison`). It is never uploaded.
    - `/stage` and dispatch stagings never compute it.
  - Restaged records have the same gap: the restage builds a staging package, not
    an output manifest.
  - The §4 schema has `outputDigest` but no `algorithm` or `version`.
- **Fix.**
  - **staged-head.** Define staged-head as "AC01 `compare(H, M)` is `equal`, built
    in the trusted run (N-02), and H has an accepted staging".
  - **Recorded digest.** Every record's `outputDigest` is the
    `output-digest.cjs` manifest of M, recorded with `algorithm` and `version`.
  - **Mismatch.** An algorithm or version mismatch with L means
    `restage-required`.
  - **Failed build.** A failed or timed-out digest build means `restage-required`.
- **Tests.** Algorithm mismatch leads to a restage. A failed digest build leads to a
  restage.

### N-04 (M): "identity error → failure, no record" contradicts fail-to-stage, and identity normally throws on drift

- **Evidence.**
  - Plan §5: "An identity run that fails before writing its report gives `failure`
    and no record". The table maps "identity error" to `failure`.
  - Today `verifyMerge` throws on tree inequality (`admission.cjs:259-263`) and on
    a violation (`verifyOwnerMerge`, `:231-245`). The identity job rethrows
    (`site-staging-merge.yml:96-99`).
  - So a run that "fails" is the **normal** case for every behind-main merge and
    every violation, not an infrastructure error.
  - Rev 2 does not say whether the identity job keeps throwing.
  - AC01 and the current code say a missing comparison means staging is required
    (`site-staging-merge.yml:58-63`, R3-6). D-2 says "if it differs, main is
    restaged". A `failure` with no restage leaves main ineligible. D-7 retry is then
    allowed only while HEAD is M.
- **Fix.**
  - **No dependency on the identity run.** The trusted decision does not depend on
    the identity run's conclusion or report: it resolves PR and M by API (§3.2),
    checks the owner merge itself (§3.3), and builds the digests itself (N-02).
  - **Outcome mapping.**
    - Missing or failed digest: `restage-required`.
    - Inability to resolve the PR or M (API error, `GET /commits/H/pulls` not
      exactly one): `failure`, retried with D-7.
  - **Identity job.** State what it does on drift. Recommended: it writes an
    outcome and does not throw, so closed PRs do not show a red run for an expected
    case.
  - **`verifyMerge`.** Split it: a non-throwing classifier for the identity job,
    and the strict form for production consumers (N-05).
- **Tests.** An identity run that failed, plus a drift, leads to a restage. A PR
  that cannot be resolved leads to `failure`.

### N-05 (M): the reader changes (`staging-policy`, `verifyMerge`, `verifyHistory`) are claimed but neither specified nor tested

- **Evidence.**
  - §4: "`verifyHistory` and `staging-policy` accept an authenticated `carried` or
    `restaged` record instead of requiring equal H and M trees".
  - `staging-policy.authenticate` (`staging-policy.cjs:44-114`):
    - is keyed to a PR number;
    - calls `verifyMerge` (tree equality and the owner merge throw);
    - requires the job dispositions `begin-admission: success` and
      `merge-admission: success`, which restage mode skips by design (§3.5);
    - requires the staging run found by PR title (`stagingEvidence`);
    - requires artifacts with `expired === false`.
  - `verifyHistory` (`content-baseline.cjs:446-481`) requires
    `tree(merge) == tree(second parent)` for each repository merge. It is a pure
    function: authentication would have to happen in `authenticateHistory`.
  - §6 has no test for either reader. The issue comment says "Restage then publish
    stays in AC05".
- **Fix.** Pick one option and write it down.
  - (a) **Defer.** AC04 delivers `authenticateEligibility(github, M)` and
    `productionEligible(record)` with tests. `staging-policy.authenticate` stays
    strict, and its relaxation moves to AC05. Behind-main merges then cannot reach
    production through the existing manual path until AC05. Say so.
  - (b) **Specify now.**
    - The restage-mode job-disposition table.
    - How evidence resolves for `carried` and `staged-head`: the root staging run,
      and an unexpired-artifact requirement at publication time.
    - Where `authenticateHistory` fetches records.
    - Tests: production from a restaged M, from a carried M, from an expired root,
      and from a `trust: violation` record.
  - **Recommendation: (a)**, which keeps AC04 inside D-1 to D-7 and the issue
    comment.

### N-06 (M): "last main SHA L that has a success record" needs an order, a lookup and a bound

- **Evidence.**
  - §1 does not say whether "last" means by time or by ancestry.
  - Decisions can finish out of order, because each merge has its own run (N-01).
    So the latest record by time can belong to a **descendant** of M.
  - Records are run artifacts, found through `GET /actions/artifacts?name=…`. That
    endpoint also returns artifacts from PR-event runs, which is why §4
    authenticates by producing run.
  - Retention is 90 days. The plan states no bound for the walk.
- **Fix.**
  - **Definition.** L is the nearest **first-parent ancestor** of M on main that has
    an authenticated success record.
  - **Walk.** Walk at most N commits or the retention window. If no L is found, the
    outcome is `restage-required`.
  - **Descendant record.** If an authenticated record already exists for a
    descendant of M, M ends `superseded`.
  - **Lookup.** Specify the API lookup by name, then authentication of each
    candidate artifact's run (§4 rules). Tests cover these points.

### N-07 (M): merges that are not two-parent merge commits are undefined between PR B and RULESET

- **Evidence.**
  - §8 order: PR B is merged (CONTROL), then the owner edits the ruleset (merge
    commits only).
  - Squash and rebase merges stay possible in between.
    - Today's output job just notes "not a two-parent merge" and exits 0
      (`site-staging-merge.yml:49-52`).
    - For a rebase merge, `merge_commit_sha` is the last rebased commit. Its first
      parent is an intermediate commit that was never main's HEAD.
  - §3.4 uses "base = M's first parent for selection and content baseline", which
    under-selects the change after a rebase merge.
- **Fix.**
  - **Non-two-parent merges.** No `staged-head`: compare with L or restage.
  - **Restage base.** Use **L**, the last eligible main SHA, as the restage base
    for selection and content baseline, not `M^1`. L is what staging actually holds.
    It equals `M^1` in the ordinary case.
  - **Alternative.** Keep the restage path disabled by variable until RULESET is
    recorded.
- **Test.** A squash merge and a rebase merge with drift both restage, and both use
  base L.

### N-08 (M): restage mode still misses PR-keyed pieces (DL-04 residue)

- **Lock identity.** `lock.holderOf(context, pr, source)` and
  `stillWanted: headCurrent(PR, source)` (`lock.cjs:236-256`,
  `site-color-review.yml:907-917`) need a PR.
  - Define a restage holder `{run, attempt, main: M}`.
  - Its `stillWanted` is `main HEAD == M`, ending `superseded` with neutral.
- **Promote recheck.** The promote step "Recheck PR and protected main" calls
  `lease` and `requireAdmission(pr)` (`:1005-1015`). The step "Confirm this attempt
  holds the staging alias lock" and the rollback lock check use the PR holder. All
  of them need restage variants.
- **Dispatch input.** `workflow_dispatch.inputs.pr_number` is `required: true`
  (`:14-18`). A `main_sha` retry needs `pr_number` made optional, and validation
  that exactly one of the two inputs is present.
- **Dispatch concurrency.** The dispatch branch currently maps to `site-pr-staging`
  (`:27-30`), where a restage retry could replace a pending PR dispatch. Route it to
  the per-merge group (N-01).
- **Run name.** The run-name must branch on `inputs.main_sha` and on
  `github.event.workflow_run.path`. Both are allowed in run-name, because they are
  in the `github` and `inputs` contexts.
- **Ref check.** Require `github.ref == 'refs/heads/main'` for the dispatch, as
  `deploy-lock` does.
- **Deliverable.** A per-job restage-mode table for `target`, `begin-admission`,
  `candidate`, `build`, `publish`, `full`, `deploy-lock`, `promote`,
  `deploy-unlock`, `merge-admission`, `status-comment` and
  `change-admission-receipt`, plus tests for:
  - the lock holder;
  - a dispatch on a non-main ref, which is refused;
  - a dispatch while HEAD is not M, which is refused;
  - a non-owner dispatch, which is refused.
- **Change admission.** Its claim to "ignore" a restage holds only because
  `targets()` throws and `configuration` catches the error
  (`delivery-admission.cjs:725-728`, `change-admission.yml:68-74`). Keep a test
  pinning this.

### N-09 (m): the `Main staging` check lifecycle and the comment volume

- **When created.** §5 does not say when the check is created.
  - Create it `in_progress` in the first trusted job.
  - Finish it in an `always()` finalizer, so a cancelled or failed run still ends
    `failure` and never stays in progress.
- **Retries.** A D-7 retry or a re-run creates a second `Main staging` on M. State
  "latest by `started_at` is authoritative" and test it.
- **Comment volume.** D-2 says "if equal, nothing runs". Commenting on the PR and
  the issue for every carried or staged-head success is noise. Comment only on
  `restaged`, `violation`, `failure` and `superseded`. The check covers the rest.

### N-10 (m): schema and wording

- **`reason` enum.** `reason: drift|carried|violation` has no value for staged-head.
  It also cannot express drift and violation together, and duplicates `basis`.
  Keep `basis` (`staged-head`, `carried`, `restaged`) and `trust`. Drop `reason`, or
  make it a list.
- **Violation always restages.** State in §3.4, not only in §6, that a violation
  always restages, even when the output is equal (AC03 "must be restaged"). The
  violating merge never takes the staged-head or carried basis.
- **Clearing the taint.** Say how the taint is cleared. Carries inherit it forever.
  Production then needs the unchanged manual owner path (AC05 R03) until a later
  merge restages different output.

### N-11 (m): two different single merge-bases (DL-06 residue)

- **Evidence.** The PR-event job uses `merge-base(pull_request.base.sha, H)`. The
  controller uses `merge-base(context.sha, H)`. These can differ with exactly one
  base each, for example when an upstream commit that H contains is merged into
  main later. The guide-scope digest then differs, so Navigation passes and
  admission fails.
- **Fix.** Add the rule: the controller recomputes, and a difference is a
  fail-closed mismatch with a message telling the owner to rebind the record. Add
  the fixture.

### N-12 (m): `SITE_PR_STAGING_ENABLED` off

- **Evidence.** When the variable is off, both `site-staging-merge` jobs are skipped
  (`:15-18`, `:67-71`), but the run still completes and triggers the restage
  workflow. Rev 2 does not define the outcome.
- **Fix.** Recommended: no record, and a `neutral` `Main staging` check saying
  "staging disabled".

### N-13 (m): traceability and AC05 hand-off

- **Acceptance check.** Name the acceptance check ID(s) that PR B adds to
  `issue-221.json` AC04 for the §6 tests. Update the AC04 `intent`, which still says
  rows are dropped.
- **AC05 trigger.** AC05 trigger bullet 1 ("a successful `site-staging-merge` run
  … merge tree equals the accepted staging candidate") would bypass the record.
  State that AC05's single trigger is the authenticated record or `Main staging`
  success (AC05 risk 2, exactly one trigger).
- **Platform limit.** `workflow_run` chains stop at three levels. Today's chain is
  identity (1) → restage (2) → Change admission (3). An AC05 production workflow
  started by `workflow_run` from the restage run is level 3. Anything it triggers by
  `workflow_run` would not run. Record this for AC05.

## 4. Conformance

- **Owner decisions.**
  - D-1 and D-2: met by §1, once N-03 and N-06 make the comparison well defined.
    Staged-head is the existing AC03/AC05 path, generalised from tree to output
    equality. That matches D-2's "compared with the last staged output".
  - D-3, D-5 and D-6: done in PR A.
  - D-4: met by §3.3 and §4, but N-01 can lose the visible violation status.
  - D-7: met by §3.6. N-08 covers its mechanics.
  - D-A and D-B: §2 keeps them, but the restage's lock use is unspecified (N-08)
    and the new group partly bypasses D-B (N-01).
- **Merged AC01–AC03.**
  - AC01 ("the digest can only waive", a failed comparison means stage): N-02 and
    N-04.
  - AC02 N3 (authority only from default-branch artifacts): N-02.
  - AC03 (violation means no automatic production, a visible status and a restage):
    met by DL-03, except for N-01.
  - The deploy runs only from main-ref events, which satisfies the `staging`
    environment limit to main.
- **AC05 needs.** `productionEligible` and authenticated records are supplied.
  N-05 and N-13 settle what AC05 must still do (staging-policy relaxation, the
  single trigger, the chain depth).
- **Implementable and testable.** It will be, after the fixes. As written, the
  implementer would have to invent the digest comparison (N-03), the lock holder
  (N-08), the base for non-merge commits (N-07) and the reader contract (N-05).

## 5. Intent → check → status (rev 2)

| Obligation | Check / gate | Status |
| --- | --- | --- |
| Carry only from L with a record, else restage (D-1, D-2) | §6 eligibility fixtures plus N-06 | planned; definition incomplete |
| Comparable digest, algorithm-tagged | N-03 tests | missing |
| Trusted trigger, no forged waiver | §6 trust tests plus N-02 | partly |
| Every merge gets one terminal status, violations visible | §6 status plus N-01 and N-09 tests | partly |
| Restage isolated from PR admission, lock and dispatch | §6 isolation plus N-08 | partly |
| Reader contracts | N-05 | missing (or defer to AC05) |
| Merge-base per context, fail closed | §6 base binding plus N-11 | mostly |
| Counts, AC text and policy rewrite | §7, N-13 | planned |
| RULESET, DRIFT-RUN, REVIEW | owner and role gates | pending |

## 6. Next gate

Plan revision 3 must fix N-01 and N-02 and specify N-03 to N-08. The minor findings
(N-09 to N-13) may be folded in. A focused delta re-check then follows. PR B
implementation should not start before that. No owner decision is required.
