# Issue 221 — 2026-11-29 AC02 review rounds on PR 229

Owning issue and dated anchor: https://github.com/oborskyivitalii/oborskyivitalii/issues/221 (owner decisions D-A and D-B, comments 7256876069 and 7256989352)
Owning PR and exact artifact/section permalink: https://github.com/oborskyivitalii/oborskyivitalii/pull/229, this file
Reviewer/model role; independent review or self-analysis: four independent roles per round; this file is the author's reconciliation, not a role result
Iteration/checkpoint and separate reviewer subagent identity (not its implementer): fresh general-purpose subagents, one per role and round, launched by the implementing session with a written packet and no forked conversation
Inspected commit/tree or explicitly dirty prepared state: round 1 `c74a41e2` (implementation `fbff629b`); round 2 is listed below when it ends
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

## Round 1 dispositions (fixed in `dbdf27b9`)

- **Blocker, found by all four roles (C2-01, W2-01, E2-01, R2-01):** a declined automatic staging run completes and started a Change admission in the PR's `cancel-in-progress` group, cancelling the real one. Fixed: automatic staging completions (`workflow_run` event) get an admission group of their own; static test.
- **Missing comparison stages (W2-02, C2-03):** a failed, cancelled or empty `auto-output` job now gives a failed report (`comparisonFor`), so staging stays required; test.
- **Lock (C2-02, R2-06, W2-03, C2-07):** reads retry; a recent unreadable holder is waited out and taken over after two hours (plan 3.1); transient poll errors do not end the wait, three in a row do; the basic auth value is masked. Tests: lost race (kills the `--force` mutation), transient errors, 404/completed/running holder runs, masking.
- **Evidence binding and attempt rule (W2-04, W2-05):** negative `stagingEvidence` tests (other PR, other head, other run, other title, pull_request event) and attempt-rule tests in `latestStage` and `targets()`; each removal mutation now fails.
- **Workflow guards (W2-06, W2-07):** static tests for the unlock `always()`, lock job timeout and checkout, the holder checks before deploy and rollback, no comment from a declined run, the target gate and lease, and the legacy writer guard in Site basic checks.
- **Owner instructions (E2-02, E2-03):** admission next actions say it runs again by itself; "staging required" names automatic staging and `/stage` as retry; a head that moved says the new head stages on its own; the status comment reports a lock that was not taken instead of a failed promotion and names `/stage` after a failed promotion.
- **Guides (C2-05):** re-run wording, the PR-description refresh, "owner staging" and the SITE-CHECK-PROFILES row.
- **Policy and PR (R2-02, R2-03, R2-05):** new human gates AUTO-RUN (an observed automatic run with a lock use and a declined run on a later PR) and AUTO-RESIDUAL (owner acceptance of the residuals); the PR body lists the guide record, owner-step counts and gates; the AC02 issue text is amended.
- **Accepted as residual or later:** R2-07 (rollback needs the lock read; reads now retry); E2-04 to E2-07 (low: no PR mark for a waived head, re-run of an automatic run declines by design, Actions-list noise, the shared stable staging alias); E2-08 is covered by the two-hour rule above; W2-08 (A01, A02, R01 conditions and an owner `/stage` during the comparison window, which the lock still serialises); W2-09 and the end-to-end and recovery fixtures from R2-04 (no hosted fixture exists before merge; AUTO-RUN observes them).
