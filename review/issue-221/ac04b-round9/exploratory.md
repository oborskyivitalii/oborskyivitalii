# Review round 9: Exploratory / Interaction QA (PR 241, issue 221 AC04 part 2)

## Verdict

**Acceptable. No blocking or major findings in the delta.** There are 3 minor findings, 2 nits and 1 observation about older code outside the delta. None of them needs a change before acceptance. The two operating fixes work as intended:

- (a) A PR staging run now completes after main moves on.
- (b) The history of an older staging writer no longer blocks the newer one.

## Identity and bounds

- Repository: /home/user/oborskyivitalii, branch work/issue-221-drift.
- Head: 57a2e1e609804b23b4b76dba2a9492b2e19a999f. Delta base: 0e051b10b3b2cb220340d8186d73db807066e809.
- Role contracts read: agents/reviewers/exploratory-interaction-qa.md and agents/reviewers/README.md, both at HEAD.
- I made no changes to the repository. All work ran in scratch clones:
  - /tmp/r9/clone (head)
  - /tmp/r9/base (delta base)
  - toolchain node_modules were symlinked read-only from the repository.
- Harness: /tmp/r9/scripts/harness.cjs. Raw output: /tmp/r9/harness-head.txt and /tmp/r9/harness-base.txt.
- Surface: tooling (CLI/library). There is no browser surface. The workflow YAML was walked as an operator would read it. No real GitHub Actions run or Cloudflare deploy was observed, so live behaviour is **not observed** and stays with DRIFT-RUN.
- Limit: about 30 scenarios in total, run against stubbed GitHub APIs.

## Charter

1. (a) Main moves on during a PR staging run. Walk each phase in order: target, begin-admission, deploy, promote and merge-admission. Record which phases accept the move and which refuse it, and what the operator sees in each case: an ancestor of main, a rewritten main, an API failure, or main moving before the target job.
2. (b) The two staging writers alternate. For each case, which package does findRecovery select, which errors block, and can the operator act on the messages? Cases: one writer's newest or older record expired or missing, mirror recovery failed or cancelled, equal finish times, ordering inside one writer.
3. (c) Does the wording in guides/SITE-STAGING.md match the behaviour seen in (a) and (b)?
4. Check that the WB4-3 test change is sound.

## Executed checks: expected vs observed

### Test suites (head clone)

`node --test tests/main-restage.test.cjs tests/review-flow.test.cjs tests/prototype-admission.test.cjs`: 104 tests, 104 pass.

The first attempt had one failure, `MODULE_NOT_FOUND yaml`. That was my clone's missing toolchain node_modules, not the code. After symlinking them, the test passes.

### (a) Controller history (harness, head vs base)

| Case | Expected | Head | Base |
| --- | --- | --- | --- |
| controllerInHistory, compare status ahead/identical | accept | OK | OK |
| status behind/diverged (main rewritten) | reject | "staging controller is not protected main history" | same |
| compare API 404 | fail closed | raw "Not Found" | same |
| main unprotected | reject | "protect main before enabling staging" | same |
| beginMergeAdmission, main moved on (ahead) | accept (new) | OK, check created | refused: "main moved during this run..." |
| beginMergeAdmission, main rewritten | reject | "not protected main history", no write | refused (other message) |
| resolve (target job), main moved on, dispatch/workflow_run | still exact tip (by design) | "main moved during this run; post /stage to stage this head from the new main" | same |

The workflow walk shows every check after target now uses history:

- begin-admission: through `admission.controller`.
- deploy: L731 `controllerInHistory`.
- promote recheck: L1024.
- merge-admission: L1163 `publishMergeAdmission`, which calls `controllerInHistory`.

A moved PR head still stops the run: `lease` runs at L307, L730 and L1023, and in `publishMergeAdmission` through `expectedSource`.

If merge-admission fails, the operator sees two things:

- The check ends "Staging admission failed", with error.message as its summary.
- The status comment reads "Cloudflare staging promoted, but exact-head merge admission failed or is incomplete."

Result: a staging run that starts on the main tip now gets through deploy, promote and the final Staging admission check while main moves on.

### (b) Recovery selection (harness, head vs base)

| Case | Expected | Head | Base |
| --- | --- | --- | --- |
| B1 PR@10, main@11, both valid | main 200 | main 200 | main 200 |
| B2 newest (main) expired | block | "expired; reconcile" | block |
| B3 newest (PR) expired | block | block | block |
| B4 older PR expired, newer main valid | main 200 (fixed) | main 200 | blocked |
| B5 newest PR mirror failed | block | "failed mirror recovery requires reconciliation" | block |
| B6 older PR mirror failed, newer main valid | main 200 (fixed) | main 200 | blocked |
| B7 newest PR mirror recovered, older PR@9, main@11 | main 200 | main 200 | main 200 |
| B8 newest mirror cancelled | block | block ("failed mirror recovery") | block |
| B9 newest artifact missing (not expired) | block | block, message says "expired" | same |
| B10 only main writer, expired | block | block | block |
| B11 no promotion at all | null (first promotion) | null | null |
| B12 equal finish times, main expired | (tie) | PR 100 selected | blocked |
| B13 equal finish times, PR expired | (tie) | block | block |
| B14 PR runs: newer-created 101 promoted @9, older-created 100 @12; main @11 | live is PR 100 | main 200 (wrong record, older code) | main 200 (same) |
| B15 newest PR (created and promoted) expired, older PR @11, main @10 | block | block | block |

Result: the package restored is the newest promotion across both writers. An older writer's expired or unreconciled record no longer blocks staging, while the newest one's still does. This matches the delta's intent and its new test. When the wrong record is chosen, the `prior` step ("stable differs from retained CI recovery") still stops the run.

### (c) Guide

- **L428–431** ("deploy, promotion and final Staging admission re-checks accept... protected main history; a moved PR head still stops the run"): matches the code. Begin-admission also accepts history but is not named. See N9-1 and F9-1.
- **L630–633** ("The newest promotion of either staging writer ... is the live package; expired or unreconciled recovery of that newest promotion blocks promotion, while an older writer's history does not"): matches B2–B6 and B10. Within one writer, "newest" means newest-created; see O-1.

### WB4-3 test

- The test passes in 3.5 s.
- The stand-in `npm` (`exec sleep 30`) is found through PATH, because `run()` passes `process.env.PATH` on to the child.
- `exec` makes sleep take over the shell's process, so the SIGTERM from the timeout kills it and leaves no orphan.
- The exact reason `'npm timed out after 1000 ms'` pins both the npm step and the unit conversion from seconds to milliseconds.
- A change that ignored the limit would let npm finish (exit 0 after 30 s) and the real build run, so the asserted reason would differ and the test would fail. The `durationMs < 30000` check is a redundant guard.
- The test no longer depends on how fast the cache or the build is. Sound.
- Caveat, older code outside the delta: `--timeout-seconds` limits each step separately (npm ci and the build each get the full limit), not the total. Reviewers accepted this before (WB5-8).

## Findings

### F9-1 (minor): main moving before the target job still fails the automatic run; the guide sentence overstates

- **Source:** guides/SITE-STAGING.md L428 ("Main may advance during a staging run"); tools/staging/review-flow.cjs `resolve` → `controller(context, main)` with an exact-tip check; workflow `auto` → `auto-output` (up to 15 min) → `target`.
- **What happens:** with strict checks off, main can move between the `workflow_run` event (GITHUB_SHA is fixed then) and the target job. That window includes the auto-output build, which can take up to 15 minutes. Target then refuses the run with "main moved during this run; post /stage to stage this head from the new main" (harness: resolve, workflow_run, main moved).
- **Why it matters:** the guide says a failed automatic attempt is never retried and that a head with any earlier attempt is not auto-staged again. So the head needs an owner `/stage`. The message is actionable and the behaviour fails closed. The plan says only "main advances between target and promote", so this is by design.
- **AC impact:** AC04 base binding is intact, and AC02 automatic staging is not broken. The guide just reads as a broader promise than the code keeps.
- **Treatment:** add "after the target job binds the run" to the guide sentence, or note that a move before target ends the attempt and needs `/stage`. Optional: let target use history for `workflow_run` too, binding the merge-base to GITHUB_SHA as it does now. Regression owner: tests/review-flow.test.cjs (`resolve` with moved main), already pinned.

### F9-2 (minor): recovery-block messages do not say which writer or run blocks, and the guide gives no way to unblock

- **Source:** tools/staging/review-flow.cjs `latestRecovery` returns the error strings "previous successful staging recovery expired; reconcile before promotion" and "failed mirror recovery requires reconciliation". `findRecovery` asserts with that text only.
- **What happens:** with two writers, the operator of a PR staging run can now be blocked by a main restage's record, or the other way round. The message names neither the workflow nor the run ID. In B9 the artifact was simply missing (never uploaded), but the message still says "expired". SITE-STAGING.md says only that expired or unreconciled recovery "blocks promotion". It gives no reconcile procedure.
- **Why it matters:** both writers call findRecovery, so an expired newest record (for example, after 90 idle days) blocks every staging run of both writers until someone acts by hand. The block itself is older behaviour; the delta only narrowed it, correctly.
- **AC impact:** none on correctness, because it fails closed. It affects how easily the operator can act on the message.
- **Treatment:** add `path` and `run.id/run_attempt` to both error strings, and say "expired or missing". Add one guide sentence on how to reconcile, or point to where that is owned. Regression: extend the review-flow recovery test to assert that the message contains the run ID.

### F9-3 (minor): "not protected main history" and raw API errors give no next step

- **Source:** review-flow.cjs `controllerInHistory`, used by deploy, promote and Staging admission.
- **What happens:** the exact-tip message tells the operator to post /stage. The history message only states the fact. The compare API can also fail, for example with a 404 on an unreachable commit or a 5xx, and then only the raw "Not Found" reaches the check summary. The history message appears only after a main rewrite, which is rare because main is protected.
- **Treatment:** add a hint to the message, for example "main was rewritten; reconcile, then post /stage". Optionally prefix API errors with "main history comparison failed:".

### N9-1 (nit): the guide does not name begin-admission

The guide lists "deploy, promotion and final Staging admission re-checks". Begin-admission (`beginMergeAdmission`) also accepts history now: in the harness, the base refused it and the head accepted it. Wording only.

### N9-2 (nit): the Staging admission summary names the current main tip, not the controller

`publishMergeAdmission` writes "Protected main: <main.commit.sha>". Here `main` is fetched fresh at L1160, so after main moves on, the summary shows the new tip, while the run's controller and merge-base are GITHUB_SHA. It is display-only (nothing parses it), but it can mislead. Suggest "Controller: <context.sha>; protected main: <tip>".

Related: B12 shows that equal promote finish times pick the PR writer first. This cannot happen in practice, because the alias lock runs promotions one at a time and timestamps have one-second resolution.

### O-1 (observation, older code outside the delta, previously accepted as Code n-3 "recovery ordering from before this PR")

Within one writer, `latestRecovery` takes the newest-*created* run that has a successful promote. It does not take the newest *promotion*. PR runs for different PRs run concurrently, and the alias lock goes to whichever run reaches it first. So an older-created run can promote last (B14). The wrong record is then selected, and the `prior` check stops the run with "stable differs from retained CI recovery".

Every later run of both writers would stop there too, so the system stays blocked until someone reconciles by hand. The base behaves the same. The guide's "newest promotion of either staging writer" is exact across writers but not within one.

Suggested owner: a follow-up issue or DRIFT-RUN observation. Pick, per writer, the run whose promote completed last, scanning a bounded window, not the first run found. A regression for B14 would belong in tests/review-flow.test.cjs. It is not counted as executed here.

## AC impact summary

- AC04 part 2 (drift tolerance): met for both scenarios.
  - (a) A run that started on the main tip completes all phases after target while main moves on, and a rewritten main or a moved PR head fails closed.
  - (b) The newest promotion across both writers decides recovery, and older history no longer blocks.
- Nothing in the delta blocks acceptance. F9-1 to F9-3 are improvements to wording and messages.

## Existing coverage reused, and proposed regressions (not executed)

| Case | Status | Owner |
| --- | --- | --- |
| History accept/reject in admission | existing: prototype-admission.test.cjs "merge admission accepts a controller that main has moved past" | PR site-checks |
| Older writer does not block, newest does | existing: review-flow.test.cjs "recovery: an obsolete writer..." | PR site-checks |
| Message contains workflow/run ID (F9-2) | proposed | tests/review-flow.test.cjs |
| B14 ordering within one writer (O-1) | proposed, deferred | follow-up / DRIFT-RUN |
| Live move of main during a real run, cross-writer recovery | not observed | DRIFT-RUN gate |
