# Issue 221 — 2026-11-29 AC02 review rounds on PR 229

Owning issue and dated anchor: https://github.com/oborskyivitalii/oborskyivitalii/issues/221 (owner decisions D-A and D-B, comments 7256876069 and 7256989352)
Owning PR and exact artifact/section permalink: https://github.com/oborskyivitalii/oborskyivitalii/pull/229, this file
Reviewer/model role; independent review or self-analysis: four independent roles per round; this file is the author's reconciliation, not a role result
Iteration/checkpoint and separate reviewer subagent identity (not its implementer): fresh general-purpose subagents, one per role and round, launched by the implementing session with a written packet and no forked conversation
Inspected commit/tree or explicitly dirty prepared state: round 1 `c74a41e2` (implementation `fbff629b`), round 2 `4f9aa46d`, round 3 `7f09fc42` (all clean commits)
Base/candidate diff identity and final re-reviewed identity: base `349cc1503b64a92ff3e60706d50b3ec34443ea18` (merge of PR 222)
Materials read, checks actually executed and access limits: see each role report; the automatic route cannot run on hosted CI before merge (`workflow_run` uses the workflow on main), so no role observed an automatic run or a lock use
Actual fork/memory mode and requested/accepted launch evidence reference: every execution is a Claude Code Agent tool launch with `subagent_type: general-purpose`, no model override, no worktree option and no fork; identities are in the table. Isolation from the launching session's memory cannot be proven from inside the runner
Common and role prompt identities; explicit source packet identity: `agents/reviewers/README.md` and the role file at the reviewed head; the packet named the head, base, plan revisions and owner decisions
First independent result; later reconciliation/correction exposure: the linked reports are the first results, byte-identical to the reviewer output
Shared-source/provider isolation limits; final inspected-source hash check: same model provider for author and reviewers

The reports are pinned to commits on this PR's history and are not kept in the final tree.

## Plan and requirements reviews (pinned at `b1c76739`)

[preflight](https://github.com/oborskyivitalii/oborskyivitalii/blob/b1c7673900e1fa1064fddee371fd5e7992e84e9d/review/issue-221/2026-11-29-iteration2-requirements-preflight.md) (a684dec78b6fdd6e6),
[delta](https://github.com/oborskyivitalii/oborskyivitalii/blob/b1c7673900e1fa1064fddee371fd5e7992e84e9d/review/issue-221/2026-11-29-iteration2-requirements-delta.md) (a11829c181be089fb),
[delta 2](https://github.com/oborskyivitalii/oborskyivitalii/blob/b1c7673900e1fa1064fddee371fd5e7992e84e9d/review/issue-221/2026-11-29-iteration2-requirements-delta2.md) (a7bb1f8ab99be351f),
[delta 3](https://github.com/oborskyivitalii/oborskyivitalii/blob/b1c7673900e1fa1064fddee371fd5e7992e84e9d/review/issue-221/2026-11-29-iteration2-requirements-delta3.md) (a6694ec7feff897ac);
plans [v1](https://github.com/oborskyivitalii/oborskyivitalii/blob/b1c7673900e1fa1064fddee371fd5e7992e84e9d/review/issue-221/2026-11-29-iteration2-plan-ac02.md), [v2](https://github.com/oborskyivitalii/oborskyivitalii/blob/b1c7673900e1fa1064fddee371fd5e7992e84e9d/review/issue-221/2026-11-29-iteration2-plan-ac02-v2.md), [v3](https://github.com/oborskyivitalii/oborskyivitalii/blob/b1c7673900e1fa1064fddee371fd5e7992e84e9d/review/issue-221/2026-11-29-iteration2-plan-ac02-v3.md).

## Rounds

| Round | Head | Role reports (first results) and execution identity | Verdicts |
| --- | --- | --- | --- |
| 1 | `c74a41e2` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/6db769e7a541ced614f31f518d70a3cad56bcf95/review/issue-221/2026-11-29-ac02-round1-requirements-final.md) a31d68421c3f78a7f, [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/6db769e7a541ced614f31f518d70a3cad56bcf95/review/issue-221/2026-11-29-ac02-round1-code.md) ad54070e5f19a984d, [whitebox](https://github.com/oborskyivitalii/oborskyivitalii/blob/6db769e7a541ced614f31f518d70a3cad56bcf95/review/issue-221/2026-11-29-ac02-round1-whitebox.md) a303ae5161525c0f7, [exploratory](https://github.com/oborskyivitalii/oborskyivitalii/blob/6db769e7a541ced614f31f518d70a3cad56bcf95/review/issue-221/2026-11-29-ac02-round1-exploratory.md) ab87920167f5028d2 | changes required in all four; one shared blocker |
| 2 | `4f9aa46d` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/42b87801860b6ab4f207631105b9f6eeb5585183/review/issue-221/2026-11-29-ac02-round2-requirements.md) a8e90ccdcdb626365, [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/42b87801860b6ab4f207631105b9f6eeb5585183/review/issue-221/2026-11-29-ac02-round2-code.md) a0147de27dbd94f46, [whitebox](https://github.com/oborskyivitalii/oborskyivitalii/blob/42b87801860b6ab4f207631105b9f6eeb5585183/review/issue-221/2026-11-29-ac02-round2-whitebox.md) a6ec82104ebe457b0, [exploratory](https://github.com/oborskyivitalii/oborskyivitalii/blob/42b87801860b6ab4f207631105b9f6eeb5585183/review/issue-221/2026-11-29-ac02-round2-exploratory.md) a038341fe29c6cc76 | no blocker; Code and White-box acceptable with minor findings; Requirements and Exploratory changes required (minor/medium) |
| 3 | `7f09fc42` | Code only (delta and guide verdict): [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/42b87801860b6ab4f207631105b9f6eeb5585183/review/issue-221/2026-11-29-ac02-round3-code.md) a7fbf4f1ef8d66dc4 | acceptable, no blocker; guide accurate at base `349cc150` |

## Round 1 dispositions (fixed in `dbdf27b9`)

- **Blocker, found by all four roles (C2-01, W2-01, E2-01, R2-01):** a declined automatic staging run completes and started a Change admission in the PR's `cancel-in-progress` group, cancelling the real one. Fixed: automatic staging completions (`workflow_run` event) get an admission group of their own; static test.
- **Missing comparison stages (W2-02, C2-03):** a failed, cancelled or empty `auto-output` job now gives a failed report (`comparisonFor`), so staging stays required; test.
- **Lock (C2-02, R2-06, W2-03, C2-07):** reads retry; a recent unreadable holder is waited out and taken over after two hours (plan 3.1); transient poll errors do not end the wait, three in a row do; the basic auth value is masked. Tests: lost race (kills the `--force` mutation), transient errors, 404/completed/running holder runs, masking.
- **Evidence binding and attempt rule (W2-04, W2-05):** negative `stagingEvidence` tests (other PR, other head, other run, other title, pull_request event) and attempt-rule tests in `latestStage` and `targets()`; each removal mutation now fails.
- **Workflow guards (W2-06, W2-07):** static tests for the unlock `always()`, lock job timeout and checkout, the holder checks before deploy and rollback, no comment from a declined run, the target gate and lease, and the legacy writer guard in Site basic checks.
- **Owner instructions (E2-02, E2-03):** admission next actions say it runs again by itself; "staging required" names automatic staging and `/stage` as retry; a head that moved says the new head stages on its own; the status comment reports a lock that was not taken instead of a failed promotion and names `/stage` after a failed promotion.
- **Guides (C2-05):** re-run wording, the PR-description refresh, "owner staging" and the SITE-CHECK-PROFILES row.
- **Policy and PR (R2-02, R2-03, R2-05):** new human gates AUTO-RUN (an observed automatic run with a lock use and a declined run on a later PR) and AUTO-RESIDUAL (owner acceptance of the residuals); the AC02 issue text is amended (2026-11-29 16:45 UTC). The PR body was updated after round 3.
- **Accepted as residual or later:** R2-07 (rollback needs the lock read; reads now retry); E2-04 to E2-07 (low: no PR mark for a waived head, re-run of an automatic run declines by design, Actions-list noise, the shared stable staging alias); E2-08 is covered by the two-hour rule above; W2-08 (A01, A02, R01 conditions and an owner `/stage` during the comparison window, which the lock still serialises); W2-09 and the end-to-end and recovery fixtures from R2-04 (no hosted fixture exists before merge; AUTO-RUN observes them).

## Round 2 dispositions (fixed in `7f09fc42`)

- **Owner messages (E3-01 to E3-04, E3-06):** a failed or running staging run or job names staging and `/stage` in Change admission; "staging required" also covers a head where no staging run started; a moved head ends the run without deploying; the repository-only status line no longer asks for a dispatch; the lock timeout names a stuck tag.
- **Lock (E3-05, E3-07, C3-02):** a non-commit lock object is aged by its creation time (annotated tags wait out two hours, objects without a time are never taken over); a head-check error counts as a transient poll failure. Tests for both.
- **Guides (C3-01):** the re-run sentences, the two write-token jobs, the unreadable holder rule and the observation paragraph.
- **Tests (WB3-01 to WB3-03, C3-03):** the comparison data flow into `selection()`, the anchored lock timeout and the unconditional pre-deploy holder check; the auto-stage test row lists every guarded input.
- **Gates (R3-01, R3-02, E3-08):** AUTO-RUN now records an automatic Change admission without `/stage`, dispatch or body edit, the final check states and the postmerge identity and recovery; AUTO-RESIDUAL names the preview-secret residual, the rollback that needs the lock read (R2-07), the cooperative lock, the legacy writer, the per-PR queue and the unserialized admissions (R3-05, C3-05).
- **Issue text (R3-03):** the re-dispatch rule is struck; the remaining AC02 test list and route wording stay as dated amendments in the issue comments.
- **Accepted:** WB3-04 surviving mutants (L02, L07, L11, S05, S07, N16, W05, W08, W13, W15, W20, N06, N07, N10, N11), the release `--force`, controller actor and lost-ack mutants named by Code round 2 (each fails closed or is defensive; AUTO-RUN observes the real path); C3-04 runner and API load; E3-08's re-run note is now in SITE-STAGING.

## Round 3 dispositions (fixed in `e0eedb73`)

- **C4-01:** the shared lease message no longer promises that the new head stages.
- **C4-03:** tests for an object without a readable time and for a failed staging job naming `/stage`; both mutants (M3, M5) now fail.
- **C4-04:** `site-staging.yml` and the two Pages consumers are in the auto-stage test row.
- **C4-02 accepted:** the "if the PR head moved" status clauses rarely show, because the comment is not written for a moved head; the run log carries the message.
- The guide record purpose text in `.github/repository-paths.json` names this PR. None of these changes touch guide text, so the round 3 guide verdict stands; the record is bound at the final head.
