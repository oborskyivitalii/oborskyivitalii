# Issue 221 — 2026-12-09 review of the owner `/stage` retry fix

Owning issue and dated anchor: #221, AC02 defect found during the AC04 DRIFT-RUN (2026-12-09).
Owning PR and exact artifact/section permalink: the PR from branch `work/issue-221-stage-retry` (this file).
Reviewer/model role; independent review or self-analysis: independent role reviews (three fresh general-purpose agents without this conversation), reconciled here by the implementer.
Iteration/checkpoint and separate reviewer subagent identity (not its implementer): iteration 1: Requirements & Acceptance `abc1516424a9a5845`, Code Reviewer `adc95aaf646b0930c`, White-box QA `a6e06f25d785a4b59`. Iteration 2 (after the Codex P1 finding that the correction was not re-reviewed): Code Reviewer `ad0f9a63f8ee0bff3`, White-box QA `af2ec6be449c98588`.
Inspected commit/tree or explicitly dirty prepared state: `96c4f41d` (base `173be596`).
Base/candidate diff identity and final re-reviewed identity: `173be596..96c4f41d` (iteration 1); the WB-1 test-parser correction was re-reviewed at `737d04a3` (iteration 2).
Materials read, checks actually executed and access limits: each reviewer read the diff, `.github/workflows/site-color-review.yml`, `tools/staging/review-flow.cjs`, `tools/quality/delivery-admission.cjs` and ran `node --test tests/auto-stage.test.cjs` against the candidate and against the base workflow in a temporary copy. No reviewer ran GitHub Actions; the scheduling behaviour is GitHub's documented implicit `success()` semantics plus the observed runs.
Actual fork/memory mode and requested/accepted launch evidence reference: fresh launches, no fork, no memory.
Common and role prompt identities; explicit source packet identity: role rubrics in `agents/reviewers/` at `96c4f41d`.
First independent result; later reconciliation/correction exposure: all three passed or accepted on their first result.
Shared-source/provider isolation limits; final inspected-source hash check: same model provider for all roles.

## Intent and acceptance

AC02 of #221 says staging starts automatically for an owner Ready PR and that "`/stage` and dispatch remain only as retries (D05)". `guides/SITE-STAGING.md` and `guides/REPOSITORY-WORKFLOW.md` ("Delivery routes and controls") describe `/stage` as the owner retry.

Observed defect: owner `/stage` comments on PRs #247 and #248 (2026-12-02, and again 2026-12-09, runs 48286612552 and 48286661106) started a staging run in which `target` succeeded with mode `staging` and every later job was skipped. `target` needs `auto` and `auto-output`, which a `/stage` or dispatch run skips. `begin-admission` had no status function in its condition, so GitHub's implicit `success()` skipped it because of those skipped ancestors, and `candidate` requires `begin-admission` to succeed. Owner retries have therefore not staged since AC02 merged in `fbff629b` (2026-11-29). No `/stage` run from that window counts as a passing retry.

Fix: `begin-admission` now runs on `always() && !cancelled() && needs.target.result == 'success' && needs.target.outputs.mode == 'staging'`. A static test requires `always()` on every job below `target` and pins the new condition.

## Findings

| Role | Separate agent/execution | Inspected source and scope | Completed result / own finding link | Limit or affected recheck |
| --- | --- | --- | --- | --- |
| Requirements & Acceptance Reviewer | `abc1516424a9a5845` | `96c4f41d`; issue 221, acceptance registry, both guides | pass: in-scope AC02 defect fix; guide disposition unchanged under "Delivery routes and controls"; requires a live owner `/stage` run after merge as evidence | live run pending |
| Code Reviewer | `adc95aaf646b0930c` | `96c4f41d` full diff and consumers | accept: diagnosis correct; no other job has the defect; `automaticAttempt` and `staging-policy` unaffected; low: test misses multi-line `needs` | WB-1 fix below |
| White-box QA | `a6e06f25d785a4b59` | `96c4f41d`; 12 event routes; 8 test mutations | pass: no route now stages work that must not run; owner `/stage` and dispatch now stage; low WB-1: `status-comment` and `change-admission-receipt` escaped the test because their `needs` span several lines | WB-1 fix below |
| Exploratory / Interaction QA | not applicable | no user-facing surface changes | not applicable | |

Named behaviour change (Requirements, Code, White-box): an eligible automatic run whose `auto-output` comparison job failed or was cancelled now stages instead of silently stopping. This matches the accepted rule that a failed, cancelled or empty comparison stages (`guides/SITE-STAGING.md`, Deployment flow).

WB-1 correction: the test now reads multi-line `needs` lists and asserts that `begin-admission`, `candidate`, `status-comment` and `change-admission-receipt` are below `target`. Removing `always()` from `status-comment`, `change-admission-receipt` or `publish`, or restoring the old `begin-admission` condition, now fails the test.

## Iteration 2: re-review of the WB-1 correction at `737d04a3`

| Role | Separate agent/execution | Inspected source and scope | Completed result | Limit |
| --- | --- | --- | --- | --- |
| Code Reviewer | `ad0f9a63f8ee0bff3` | `96c4f41d..737d04a3` test change; whole candidate otherwise unchanged in behaviour | accept: the parser reads all 20 jobs' needs correctly, including both multi-line lists; removing `always()` from `status-comment`, `change-admission-receipt` or `deploy-unlock` now fails | did not check RI digest freshness (the local check did) |
| White-box QA | `af2ec6be449c98588` | `737d04a3`; 14 mutations | pass: M1–M5 and M8 fail as intended; valid reformatting (M6, M7) passes | low findings below |

Accepted low findings, not changed in this PR (no workflow in the repository uses these forms today):
- A YAML comment inside or after a `needs:` value is read as part of a job name. For the four named jobs this fails loudly; for other jobs the check is skipped.
- A block-list `needs:` (`- target`) is read as one entry, so such a job would leave the checked set silently.
- The `always()` match is textual and would also match a comment.

## Staging observations on this PR

- `7e99339a` (main `4ca4a3fc` merged in): automatic staging run 48309293627 passed; Change admission passed at 13:45 UTC.
- `5b6e98fd` (main `7da1e2e9` merged in): automatic staging run 48348320967 passed the regression and the gate, then `promote` failed. Cloudflare reported the deployment complete at 16:57:50 UTC, but `http-ready` did not see the new `_staging/revision.json` on the stable alias within its 60-second deadline. The stable alias was rolled back and `deploy-unlock` passed. This PR does not touch the promotion path. An owner `/stage` cannot retry this head until this PR is on main, so this record is the next head.
- `f01300e3` (record only): automatic staging run 48360053870 failed in `full / staging` on a performance budget only: `writing smoke total-blocking-time: 293 > 200` (Lighthouse, mobile). The same page bytes passed on `7e99339a`. On 2026-12-09 the owner chose a new head over a manual job rerun; this record is that head.

## Remaining evidence

After the owner merges this PR: one owner `/stage` run on a real PR, recorded in #221 with run ID, head SHA, `begin-admission`, `candidate`, `deploy-lock`, `promote` and `deploy-unlock` results, and the following Change admission result.
