# Issue 221 AC02 — Requirements & Acceptance review, round 2 (delta)

Role: independent nonauthor Requirements & Acceptance Reviewer (`agents/reviewers/requirements-acceptance.md` and `agents/reviewers/README.md`, both read at head `4f9aa46d`). Phase: correction delta after round 1.
Inspected: base `349cc1503b64a92ff3e60706d50b3ec34443ea18`, head `4f9aa46da20b3d8b3f3735706142c84d25b172ee`. Full diff `349cc150..4f9aa46d` (24 files). Round 2 delta `c74a41e2..4f9aa46d` (15 files; fix commit `dbdf27b9`, record commit `4f9aa46d`).
Sources:
- packet `/tmp/iter2/packet-r2.md`;
- issue 221 body (gh api GET, `updated_at` 2026-11-29T16:45:12Z) and all 7 comments, especially 7256876069 (D-A, D-B, P2-02 clarification) and 7256989352 (plan 3.1 limits);
- plan `/tmp/iter2/plan-ac02-v3.md` (lock sections only);
- `.github/acceptance/issue-221.json` at head;
- round record `review/issue-221/2026-11-29-ac02-review-rounds.md`;
- PR body draft `/tmp/pr-iter2.md`, which matches the live PR 229 body (Draft, head `4f9aa46d`) apart from the footer;
- round 1 requirements report `/tmp/review-out/iter2/requirements-final.md` (prior input, used for its finding IDs; I rechecked each finding against source).

I did not read the other round 1 role reports beyond the finding IDs the round record cites. I read no round 2 peer output.

## Checks I ran

All in the scratch clone `/tmp/rq2-clone` at `4f9aa46d`, with the git env vars unset and both toolchains installed with `npm ci --ignore-scripts`. Node is v22.23.5.

- `node --test tests/auto-stage.test.cjs tests/delivery-admission.test.cjs tests/prototype-admission.test.cjs tests/release-controller.test.cjs`: **85/85 pass**. `auto-stage` has 15 tests, including the new ones: #6 missing comparison, #13 the Change admission group, #14 the guards and #15 the negative `stagingEvidence` bindings.
- `python3 -m unittest test_issue221_acceptance` (from `tests/`): 5/5 OK, AUTOSTAGE included.
- `python3 tools/check_ri_ci.py guide-scope --base 349cc150… --head 4f9aa46d…`:
  - decision `review-required`, scope `aedadd9305cabdd015f426eeece588c590125a3ca16a338387fec154c23106dc`, 19 paths;
  - `review/issue-221/workflow-guide-evidence.json` was last changed in `5c5074bd` (iteration 1), so there is still no guide record for this iteration.
- Hosted: not observed. The automatic route uses the workflow on main through `workflow_run`, so it cannot run before merge. No automatic staging run, lock use or declined-run admission has been observed.

## Verdict: changes required (no blocking findings)

The round 1 blocker (R2-01) is resolved structurally and has a static test. R2-02 (missing gate) is mostly resolved by AUTO-RUN and AUTO-RESIDUAL.

What remains is in the acceptance record and the gate definitions:
- AUTO-RESIDUAL leaves out residuals that AC02's own text requires the owner to accept (R3-01);
- AUTO-RUN does not cover the central AC02 claim of "no `/stage`, dispatch or PR-body edit", and does not cover what the round record says it covers (R3-02);
- the AC02 body amendment is incomplete (R3-03);
- the round record says the PR body already does things it does not do (R3-04).

None of these blocks a Draft. R3-01 and R3-02 must be fixed before AC02 can be ticked.

## Round 1 findings rechecked

| ID | Round 1 | Status at `4f9aa46d` | Evidence |
| --- | --- | --- | --- |
| R2-01 | Blocking: a declined automatic run cancels the real Change admission | **Resolved** (residual, see R3-05) | `change-admission.yml` group: the first alternative is `workflow_run.event == 'workflow_run' && format('automatic-staging-{0}', github.run_id)`. Test #13 pins it as the first alternative. |
| R2-02 | Major: no gate for the observed automatic run or first lock use | **Mostly resolved** | AUTO-RUN and AUTO-RESIDUAL added to AC02. Gaps are in R3-01 and R3-02. |
| R2-03 | Major: PR body leaves out gates, the guide record and R19 counts | **Open** | The PR body still lists gates "REVIEW, CI-RUN, CONTROL, ENV-STAGING", names no guide record and gives no owner-step counts. The round record says the opposite (R3-04). |
| R2-04 | Major: planned tests missing | **Partly resolved** | Added: negative `stagingEvidence` (#15), attempt rule (#10), lock race / transient / holder (#3–#5), head moved (#2), workflow guards (#14), missing comparison (#6). Still absent: end-to-end target → receipt → issuer → `verifyMerge`; recovery after an automatic promotion. The round record defers both to AUTO-RUN, but AUTO-RUN's text does not cover them (R3-02). |
| R2-05 | Minor: AC02 body not amended | **Partly resolved** | The "New head" and "Re-dispatch" bullets are amended, but the test list and the pass condition are not (R3-03). |
| R2-06 | Minor: deviations from plan 3.1 | **Partly resolved** | The unreadable holder is now waited out and taken over after 2 h (`lock.cjs:16,124`; SITE-STAGING 437–443), which matches plan 3.1. Not yet stated as deviations anywhere: the empty-tree commit instead of a blob, `stillWanted` checking only the PR head, the weak `site-staging.yml` static check, and the cache residual. |
| R2-07 | Minor: the rollback precondition can skip a rollback | **Dispositioned by the author as a residual.** This needs the owner (R3-01). | `rollback` still requires `steps.rollback-lock.outcome == 'success'` (`site-color-review.yml:1051`). Reads now retry. |

## New and remaining findings

### R3-01 — Major — AUTO-RESIDUAL leaves out residuals that AC02 requires the owner to accept, including one the author self-accepted against AC02 text

Evidence:
- The AC02 human gate (issue body) says: "Candidate-defined YAML reaching the preview secret is an existing residual risk that the owner accepts explicitly". No policy gate covers this.
  - AUTO-RESIDUAL lists three items, and the preview secret is not one of them.
  - TRUST (comment 7246101996) covers only the merge and deployment-approval token residual.
  - Round 1 R2-02 already asked for it.
- AC02 says "A started deploy or rollback always completes". The rollback now depends on a successful lock read (R2-07). The round record "accepts" this as a residual, but a deviation from AC text needs an owner decision, not an author disposition.
- Residuals the PR body names but AUTO-RESIDUAL leaves out:
  - the lock is cooperative (any `contents: write` token can delete the tag);
  - the legacy `site-staging.yml` writer is not locked and must stay off until AC04.

Wording: "a declined run's comparison can only waive and never authorize" describes a safety property. The actual residual is that an untrusted head build can waive staging. AC01 already accepted that, so this item is harmless but unclear.

Implication: the owner could tick AUTO-RESIDUAL without having accepted the preview-secret risk or the rollback deviation.

Treatment: extend the AUTO-RESIDUAL description, or add a gate, to cover:
- (a) the preview-secret residual;
- (b) a rollback that is skipped when the lock cannot be confirmed (or retry the confirmation until the job timeout);
- (c) the cooperative lock and the legacy writer that must stay off;
- (d) a clearer wording of the waiver item.

### R3-02 — Major — AUTO-RUN does not observe AC02's main outcome, and the round record overstates its coverage

Evidence:
- AUTO-RUN covers "one observed automatic staging run that deploys, its staging alias lock acquire and release, and one observed declined automatic run whose Change admission did not cancel the real one".
- AC02's outcome is: "No `/stage`, dispatch or PR-body edit is needed", and `Change admission` carries the staging verdict. AUTO-RUN does not require recording that `Change admission` (App 5453173) reached success bound to the automatic run, with no `/stage` comment, no dispatch and no body edit on that head.
- CI-RUN covers "one observed automatic Change admission after merge". That is AC03 and postmerge, not the pre-merge admission of an automatic staging run.
- The round record says "W2-09 and the end-to-end and recovery fixtures from R2-04 (no hosted fixture exists before merge; AUTO-RUN observes them)". AUTO-RUN as written observes neither the end-to-end merge identity (`verifyMerge` / `stagingEvidence` on the automatic run) nor any recovery.

Implication: AC02 could pass on a deploying automatic run while admission still needed a manual step. The deferral of the end-to-end and recovery tests also has no gate that holds it.

Treatment: extend AUTO-RUN to require:
- the Change admission check run ID showing success for that head, with no owner `/stage`, dispatch or PR-body edit;
- the postmerge `Accepted staging merge identity` success that binds to the automatic run.

Then either state that recovery after an automatic promotion stays unobserved and is covered only by the shared recovery code (add it to AUTO-RESIDUAL), or add a unit fixture for `findRecovery` with a `workflow_run` run. Correct the round record accordingly.

### R3-03 — Minor — The AC02 body amendment is incomplete

Evidence (issue body, 16:45 UTC):
- The deterministic test list still requires "two PRs (including the re-dispatch), a failing promote that is not re-dispatched". After D-B, both of these refer to the dropped re-dispatch rule.
- The pass condition still says staging starts "on the website or content route". It does not carry the owner's P2-02 clarification from comment 7256876069: staging starts only when the AC01 selection with the comparison leaves staging required, which is rows 1–3. Read literally, the body would require staging on row 4 (content route, `inapplicable`). The policy `automated_scope` and the code follow the clarification.
- The plan 3.1 limits from comment 7256989352 are not referenced from AC02: one automatic attempt per head, a 60-minute lock wait that then fails visibly, and the comparison disagreement that requires `/stage`. The policy records only the first.

Treatment:
- amend the test list (strike the re-dispatch items, or replace them with "two PRs serialize on the lock", "a failed promote is not retried automatically");
- add the rows 1–3 clarification to the pass condition;
- link comment 7256989352 from AC02.

### R3-04 — Minor — The round record says the PR body already lists items it does not

Evidence: the round record says "the PR body lists the guide record, owner-step counts and gates". The live PR body, which matches `/tmp/pr-iter2.md`:
- maps AC02 to "REVIEW, CI-RUN, CONTROL, ENV-STAGING" in two places, without AUTO-RUN or AUTO-RESIDUAL;
- names no guide record, while `guide-scope` is `review-required` with 19 paths and scope `aedadd93…`;
- gives no R19 owner-step counts;
- gives the tested head as `c74a41e2`;
- shows the review table as "pending" for three roles.

The packet says the body has not been updated for round 2 yet. The round record, however, is committed and states this as done.

Treatment: update the PR body (see "What the PR body must say" below), or change the round record's wording to "will list".

### R3-05 — Minor / Info — The R2-01 fix gives up the cancellation that used to order admissions

Evidence: an accepted automatic staging run's admission now runs in its own per-run group. It no longer cancels a PR-group admission that is still in flight. Such an admission can come from a `pull_request` preview completion or a re-run, and may have collected its evidence before the staging receipt existed. If that older admission finishes last, its "staging required" result could be the latest check on the head. The fix comment relies on timing: "an accepted one finishes long after the PR workflow admission". No test covers the ordering.

Implication: possible AC02/AC03 regression to a manual retry in a rare interleaving. Later admissions re-evaluate and self-heal, so this is not blocking.

Treatment: Code and White-box should confirm whether the issuer orders check writes (for example, by snapshot or by latest event). AUTO-RUN should record the final Change admission state on the head after every admission for it has finished. Otherwise list it as a residual.

## Policy mapping (AC02) — examined

- Checks AUTOSTAGE, BASIC, RI-CI and STYLE. AUTOSTAGE maps to `test_issue221_acceptance.test_automatic_staging`, which passes locally.
- Gates REVIEW, CI-RUN, CONTROL, ENV-STAGING, AUTO-RUN and AUTO-RESIDUAL are all defined as `human`. RI-CI and the acceptance test load them without error.
- AUTO-RUN is assessable: it names a later PR, exact head SHA and run IDs, the lock acquire/release, and one declined run that does not cancel admission. Its gaps are in R3-02.
- AUTO-RESIDUAL is assessable as an owner record. Its gaps are in R3-01.
- `automated_scope` is consistent with D-A, D-B and P2-02, and with "one automatic attempt per head".

## Intent/AC → check/gate → observed

| Obligation | Check / gate | Observed at `4f9aa46d` |
| --- | --- | --- |
| Auto start for an owner Ready same-repo PR after exact-head checks; rows 1–3 only | AUTOSTAGE (#7, #9) | local pass; hosted not observed (AUTO-RUN) |
| Main-only definition; candidate code only in a secretless job | AUTOSTAGE static (#11) | local pass |
| D-A: an old head never deploys | #2 (head moved), #8, #14 holder re-check, promote lease | local pass; no live observation |
| D-B: deploys serialize, no re-dispatch | #1–#5 | local pass; first lock use waits on AUTO-RUN |
| A declined run never cancels or revokes admission | #13 (static group) | local pass; ordering residual R3-05; live check waits on AUTO-RUN |
| Staging proof bound to PR, head and run | #15 and updated fixtures | local pass |
| No `/stage`, dispatch or PR-body edit needed | none observable before merge | **no gate requires it** (R3-02) |
| Recovery after an automatic promotion | none | not covered (R3-02) |
| Rollback always completes | rollback-lock gate | deviation; needs the owner (R3-01) |
| Preview-secret residual accepted explicitly | none | **no gate** (R3-01) |
| Staging environment limited to main | ENV-STAGING | pending, owner |
| AC06 guide subset and guide record | REVIEW and guide record | `review-required`, no record yet |
| Four roles | REVIEW | round 2 in progress |

## What the PR body must say for round 2

- Tested head `4f9aa46d`. Local checks I reproduced: 85/85 across auto-stage, delivery-admission, prototype-admission and release-controller (auto-stage has 15 tests), and `test_issue221_acceptance` 5/5. Keep any wider count the author claims marked as local.
- AC02 policy mapping and remaining gates: REVIEW, CI-RUN, CONTROL, ENV-STAGING, **AUTO-RUN, AUTO-RESIDUAL**, in both the prose line and the table.
- The guide record is still to be bound at the final head (`guide-scope` `review-required`, 19 paths, currently scope `aedadd93…`), and the R19 owner-step counts are still to be recorded at exact SHAs. Alternatively, state where they are recorded.
- Review table:
  - round 1 links and agent IDs (from the round record), all "changes required", with the R2-01 blocker fixed in `dbdf27b9`;
  - round 2 results once they are in;
  - a link to the round record file.
- Residuals: add the R2-07 rollback-lock dependency and the per-PR queue held by an old head. Keep the cooperative lock, the legacy writer, the comparison disagreement and candidate code without a per-run decision. Name the preview-secret residual and the owner gate that accepts it.
- The R2-06 deviations: the empty-tree commit lock object, `stillWanted` checking only the head, the `site-staging.yml` static check that only asserts no `workflow_run:`, and the cache residual.
- The end-to-end and recovery tests are deferred, and the PR body must name the gate that holds them (R3-02).

## Unresolved and next gate

- **Owner decisions needed:**
  - the preview-secret residual;
  - the rollback deviation from "always completes";
  - the AUTO-RESIDUAL content;
  - ENV-STAGING.
- **Author:**
  - R3-01 to R3-04 (policy text, issue body test list and pass condition, round record wording, PR body);
  - a response on R3-05 together with the Code and White-box roles.
- **Next gates:**
  - the other three round 2 roles;
  - CI on a Ready head;
  - the guide record at the final head;
  - after merge, AUTO-RUN on a later owner PR.

Limits:
- No hosted automatic route was observed.
- I did not mutation-test the new tests.
- I did not check the ordering of the issuer's check writes (R3-05).
- Same model provider as the author, and the runner's memory isolation is not provable from inside it.
