# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 6 (delta)

Role: Exploratory / Interaction QA. This is an independent first judgment, written before peer reconciliation. I read no round 6 peer outputs. As my input I read only my own role's round 5 report (git 46ae8720, review/issue-221/ac04b-round5/exploratory.md). I treated the claims in the fix commit message (20d29bf6) as claims to verify, not as facts.

## Identities and environment

- **Candidate:** PR 241, branch work/issue-221-drift, head `05fe444644f9f76f4d5fc7680a159538e47ed46e`. The base is main `26afbf03`, which is the current main.
- **Fix under re-check:** `20d29bf6`. Between 20d29bf6 and the head, only RI files changed (`.github/repository-intelligence/agent-context.json`, `.github/ri-ci-map.json`). Nothing changed in tools, workflows, the guide or the tests.
- **Contract blobs:**
  - agents/reviewers/README.md: 68796daa
  - exploratory-interaction-qa.md: 8b07e0a4
- **Source blobs at the head:**
  - tools/staging/main-restage.cjs: cf614f36
  - .github/workflows/site-main-restage.yml: 9de7948a
  - guides/SITE-STAGING.md: 4d0c95d9
  - tests/main-restage.test.cjs: dc09d226
  - .github/acceptance/issue-221.json: 802621af
  - tools/release/staging-policy.cjs: 99915942
- **Environment:** a container with read-only `gh api` REST access. The clone is clean at the head. The node runs had GIT_CONFIG_* and GIT_ASKPASS unset.
- **Scratch (/tmp/expB-r6):**
  - scripts/world.cjs: the round 5 GitHub/Sigstore stub world.
  - scripts/r5.cjs: the round 5 journeys and the status-close matrix, rerun on the head. Output: r5-on-head.out.
  - scripts/r6.cjs: new journeys N1 to N7. Output: r6.out.
  - scripts/staged.cjs: the real `stagedHeadEvidence`. Output: staged.out.
  - These scripts call the real `evaluate`, `decide` (through `evaluate`), `outcome`, `statusText`, `stagedHeadEvidence` and `acceptedFromRecord`. They compose the check text, conclusion and comment decision the same way as site-main-restage.yml:830-846.
- Nothing was written to the repository or to GitHub.
- **Limits:**
  - These are tabletop traces of the YAML plus stubbed module runs, not runner proof.
  - Not exercised: Sigstore, Cloudflare, real artifact expiry, GitHub concurrency scheduling, the exact `needs.*.result` value GitHub gives a timed-out job, and rerun-attempt job lists.

## Charter and bound

1. Re-walk E5-1, E5-2 and E5-3 against 20d29bf6.
2. Rerun every round 5 owner journey on the head:
   - equal output;
   - drift;
   - violation;
   - inherited violation;
   - drift, chain or build failure after a violation;
   - dispatch, plain and over a violation;
   - overtaken runs with and without a real failure;
   - decide failed or cancelled;
   - short evidence;
   - bootstrap;
   - direct push.
3. New journeys that probe the clearance walk added by the fix (N1 to N5), dispatch with failing lookups (N6) and the cancelled-decide wording (N7).
4. Live CI on the head and the PR mergeable state.

Bound: 22 rerun journeys, a 21-row status matrix, 13 new journey steps, 5 `stagedHeadEvidence` cases, one session.

## Executed checks

| Check | Expected | Observed |
|---|---|---|
| `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` | pass | **112/112 pass** (103 in round 5; the new cases were added by 20d29bf6) |
| r5.cjs on the head | E5-1 and E5-3 rows change, everything else unchanged | Matches; see below |
| r6.cjs | See N1 to N7 | r6.out |
| staged.cjs | Only an owner-triggered staging that passed the production job table gives a staged head | Unchanged and correct. The refusal reason is still only `core.info` in the decide log. |
| pytest acceptance | — | Not rerun. The acceptance JSON changed only in its scope and residual prose; no fixture changed. |

## Live CI on the head (REST, read at review time)

- **Change admission:** failure, title "blocked". The only blocking obligation is **Draft-deferred** (digest eea60b7c…).
- **Staging admission:** failure ("Change admission blocked"). This follows from the change admission result.
- **Deferred by the draft:** `Owning issue deterministic acceptance mapping`, `checks`, Local navigation and RI freshness, and the staging admission observation were all skipped.
- **Site preview:** run 46685394861 has `target`, `candidate` and `build` succeeded. **`publish` was still in progress**, so I did not see `smoke` or the comment jobs finish.
- **Delivery observation** and **container:** success.
- **PR state:** `draft: true`, `state: open`, `mergeable: true`, `mergeable_state: blocked`. Head 05fe4446; base 26afbf03, which equals the main tip.
- **Before readiness:** the required checks still have to run on a ready-for-review head.

## Round 5 findings: re-walk against 20d29bf6

| R5 | Verdict | Evidence |
|---|---|---|
| **E5-1:** a clearance is announced only for equal output | **Fixed** | main-restage.cjs:559-573 adds the `clearsViolation` walk; :669-677 appends `clearsNote` to any owner-trust restage; :762-768 shows the Cause without the note plus the clearance sentence. In J2b (drift after V), J2c (V's chain short), J2d (build failed) and J4d (dispatch with different output), the comment now gives the Cause *and* "This restage cleared an earlier owner-merge violation … eligible for production". In N3 (direct push after V) it also appears. In N4 (V never recorded) the timeline is used. In N2 (an inherited restage R between V and M) the walk stops at R and M gets no sentence, which is correct. Production for M and M2 is OK (restage root). One wording edge case is in F6-1. |
| **E5-2:** quiet "eligible (carried)" when production refuses an identical tree that someone other than the owner triggered | **Addressed by option (b)** | SITE-STAGING.md:776-780 and residual m-8 (issue-221.json, RESIDUAL) now name "a staging not triggered by the owner". The decide summary still does not say why the staging was refused (O-4 remains; the reason is only logged). This is acceptable as an owner-visible residual. |
| **E5-3:** a decide cancelled by its group turns the check red | **Fixed** | main-restage.cjs:797-808. With main current, a cancelled decide is neutral and quiet: "the decision was cancelled (a newer run for this commit decides it, or it timed out; dispatch Site main restage if no other run follows)". A failed decide now reads "decision failed: the decision did not finish" (O-2 fixed). One wording edge case is in F6-2. |
| R5 O-1: dispatch runs the full evaluate | **Fixed** | `force` now returns at :578-583, before `trustEntries`/`mergeTrust`/carry. The note is best effort (try/catch). N6 confirms: with timeline/listPRs 502, getCommit 502 or a failed artifact download, the dispatch still restages. See F6-3 for the lookups that still run first. |
| R5 O-3: nested parentheses | Unchanged, cosmetic | For example "needs a restage (no record to carry (bootstrap, …))" in the decide summary. |

## Journeys on the head: what the owner sees

All rows end with the restage record succeeding unless noted. "Comment" means a comment on the PR and on its owning issue.

| # | Journey | Main staging conclusion / comment text (abridged) |
|---|---|---|
| J1 | Equal output, PR staged | success, quiet, "eligible (staged-head)" |
| J2 | Drift | success, comment "restaged and is eligible. Cause: drift: output differs from the record of L." |
| J3 | Violation | success, comment "(owner-merge violation: no automatic production). Cause: owner-merge violation always restages." |
| J4 | Inherited violation, equal output | success, comment with the clearance sentence and no Cause |
| J4b | PR branched after V, staged | success, quiet, staged-head |
| J4c | Inherited restage fails (lock), then dispatch | run 1: failure, comment "restage failed: the restage did not reach promotion (skipped). Retry by dispatching …". Dispatch: success, "Cause: owner dispatch retry." plus the clearance sentence. The next merge carries quietly. |
| J5 / J5b / J5c | Short evidence | carried (quiet) / "Cause: the staged head evidence expires within the margin." / "Cause: the record chain of L cannot be followed (bound or staging evidence lifetime)." |
| J6 / J6b | Bootstrap | staged-head (quiet) / "Cause: no record to carry (bootstrap, or none within the walk)." |
| J7 | Direct push | "Cause: a direct push or unresolved commit in the range; restaged instead of carrying." ("fails closed" was removed, which is clearer) |
| J8 | Dispatch on current main | "Cause: owner dispatch retry." |
| J2b/c/d, J4d | Owner-trust restage after V | Cause plus the clearance sentence (E5-1 fixed) |
| J4e | Dispatch of V itself | "(owner-merge violation: no automatic production). Cause: owner dispatch retry." with no clearance sentence (correct) |
| N1 | V, then a staged PR S branched after V, then M drift | S: quiet staged-head, production OK (root = PR staging). M: "Cause: drift … This restage cleared an earlier owner-merge violation …". See **F6-1**. |
| N6 | Dispatch when listWorkflowRuns or getBranch returns 502 | decide throws. Status: failure, comment "decision failed: the decision did not finish. Retry by dispatching …". See **F6-3**. |

### Status matrix (unchanged rows omitted)

- **Overtaken restage** (publish guard, lock, promote re-check, cancelled build): neutral, quiet.
- **Overtaken plus a full, shard or record failure:** failure, comment, naming the job, with "the newer main is decided by its own run. If that run fails the same way, fix the cause in a new PR."
- **Decide failed:**
  - main current: failure, "decision failed … Retry by dispatching";
  - main moved: failure, "decision failed … Main has moved on, so a dispatch for this SHA is refused".
- **Decide cancelled**, main current or moved: neutral, quiet, with the same text either way (F6-2).
- **Record decision, record failed:** "recording failed: the record job failed." **Record cancelled:** "recording failed: the record job did not finish." (red)
- **Violation rows** (overtaken, record failed, disabled): the AC03 sentence is present in each.

## Findings (all Minor; nothing fails open, deadlocks or blocks merges)

### F6-1. Minor: the clearance sentence can claim to clear a violation that a staged-head owner record already made eligible

**Source:** main-restage.cjs:559-573, mainly :565. The walk stops only at a *restaged* owner-trust record. It walks past staged-head and carried owner-trust records and then returns true when it reaches V's record or V's timeline. The guide states the same rule at SITE-STAGING.md:756-759.

**Journey N1 (r6.out):**
1. V is merged.
2. Owner PR S, branched after V and owner-staged, records staged-head. The guide (:759-761) and residual m-8 accept this. `acceptedFromRecord(S)` is production OK with the PR staging as root. So V's changes already reach production through S.
3. The next owner merge M drifts. Its comment says "This restage cleared an earlier owner-merge violation in main history: the changes of that violation are now part of an owner-staged main and eligible for production."

**Why it misleads:** the owner reads this as M being the moment V's changes became production-eligible. In fact S made them eligible earlier and quietly. For the m-8 decision at closure, the owner may then underestimate the staged-head path, which is exactly the residual being decided. A similar false positive happens when a restaged owner record between V and M fails to authenticate (for example, its artifact expired): `authentic` returns null and the walk continues to V.

**Affected:** AC03 visibility (accuracy of the status); the information behind RESIDUAL m-8.

**Treatment:** stop the walk at any authentic owner-trust record (`value.trust === 'owner-merge'`, whatever its basis). An owner-trust staged-head or carried record also means V's changes were already owner-staged. Then update SITE-STAGING.md:758-759 ("back to the newest owner-trust record").

**Regression (tests/main-restage.test.cjs):** V, then staged-head S, then drift M must give no `clearsNote`.

### F6-2. Minor/cosmetic: a cancelled decide after main moved suggests a dispatch that the workflow refuses

**Source:** main-restage.cjs:797-808. The cancelled-decide branch runs before any `mainMoved` handling, so the text is the same for current and moved main: "… dispatch Site main restage if no other run follows".

**Journey:** N7, "cancelled, main moved". For a SHA that is no longer main, a dispatch is refused (`flow.mainController`, YAML:67, and SITE-STAGING.md "a dispatch is refused"). The status is quiet (check only), so the impact is low. Every other moved-main text says that a dispatch is refused.

**Treatment:** when `mainMoved` is true, reuse the superseded wording ("main moved past this commit before the run finished; the newer main is decided by its own run").

**Regression:** an `outcome` row with decide cancelled and `mainMoved: true` must not mention dispatching.

### F6-3. Minor (wording/claim): "an owner dispatch restages even when every lookup fails" is broader than the code

**Source:**
- main-restage.cjs:535 runs `recordIndex` and :546 runs `getBranch` (plus the supersession walk when the tip differs) before the `force` return at :578.
- Test title tests/main-restage.test.cjs:1935: "even when every lookup fails". The test fails only listPullRequestsAssociatedWithCommit and git.
- The acceptance DRIFT scope (issue-221.json:31) says the same.

**Journey N6:** with listWorkflowRuns or getBranch returning 502, a dispatch decide throws. The owner then sees a red "decision failed … Retry by dispatching", so the retry path itself can loop on the same transient error.

**Practical impact:** small. The resolve job of a dispatch already calls getBranch and listPRs (YAML:66-68), so an API outage usually fails earlier. This ordering also predates round 4. But the stated invariant is an overclaim.

**Treatment:** either
- narrow the wording ("even when every lookup after the record index and main tip fails"); or
- move the `force` return before `recordIndex`/`getBranch` when the dispatch target equals the main tip that resolve already checked, and keep the supersession walk only when the tip moved.

**Regression:** a dispatch with a failing `listWorkflowRuns` must restage, or the test title must be narrowed.

## Observations (not findings)

- **O-1:** the clearance walk fetches up to 50 commits (`firstParents`), even when the stop record is the parent. It also calls `mergeTrust` (PR list, PR, timeline) for each commit until it stops. This runs for every owner-trust restage. Usually it ends at the previous restage, so the cost is bounded but non-trivial. It is best effort and cannot fail the decision.
- **O-2:** "restage failed: the restage did not reach promotion (skipped)" is shown when the build was cancelled or timed out with main current. It is accurate, but it does not name the job. This predates the fix.
- **O-3:** nested parentheses in the reason strings (cosmetic, as in round 5).
- **O-4:** the reason for a refused staged head (not triggered by the owner, preview/label route, missing promote) is still only in the decide log. E5-2 was closed through the widened guide and residual.

## Proposed regressions (owner: tests/main-restage.test.cjs; the profile row is already registered)

1. **F6-1:** V, then staged-head S, then drift M must give no `clearsNote`. Also: V, then a restaged owner R that fails authentication, then M (document the expected behaviour).
2. **F6-2:** `outcome` with decide cancelled and `mainMoved: true` must give text without a dispatch hint.
3. **F6-3:** a dispatch with a failing `listWorkflowRuns` must restage, or narrow the test title and acceptance wording.

These are proposals. The journeys ran as scratch scripts only and are not suite cases.

## Verdict

**Round 5 findings:**
- E5-1 and E5-3: fixed. Verified by journeys on the real modules and by 112/112 node tests.
- E5-2: closed through the documented limitation and the widened residual.

**New findings:** three Minor ones (F6-1 to F6-3), all about wording or accuracy of owner-visible status or of claims. None affects which records are written or what production accepts. I found nothing that blocks this PR from moving to ready-for-review. The required checks deferred by the draft (and the preview `publish`, which was still running) still have to complete on a ready-for-review head.
