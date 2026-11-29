# Issue 224 — 2026-11-28 review

Owning issue and dated anchor: [#224](https://github.com/oborskyivitalii/oborskyivitalii/issues/224), Scope decisions 2026-11-28.
Owning PR: [#225](https://github.com/oborskyivitalii/oborskyivitalii/pull/225).
Reviewer roles: fresh nonauthor subagents per role and pass (Claude Code, `fork_turns: none` equivalent: brief-only context); author is the orchestrating session.
Base/candidate: main 2fee1a33 → 73e4a9c0, 4a0fe042, d132ae5d, 2c62fd07, merge d96b6fb3 (main 14b73ac0), correction b6fd0f36; final re-reviewed identity b6fd0f36.
Checks executed by reviewers: `tests.test_repository_intelligence`, RI `verify`/`capacity`, `check_ri_ci.py verify`, /tmp probes and mutations (deleted).
Limits: Linux and this Git version only; no live CI observed by reviewers; Git stat-cache racy-entry limit is documented, not tested.

## Intent and acceptance

Keep RI within its 265 MB content-hash budget without raising bounds. AC01: unchanged tracked binary review evidence is identified by index blob ID. AC02: capacity margin at least 10,000,000 bytes, blob files reported separately. AC01 wording aligned with Git's binary/no-conversion test (issue Scope decisions, 2026-11-28).

## Findings

| Role | Source | Result | Limit or recheck |
| --- | --- | --- | --- |
| Code Reviewer, pass 1 | 73e4a9c0 | H1–H6: index flags, text conversion, no-Git message, racy entries, per-file bound, tests | fixed 4a0fe042 |
| Code Reviewer, pass 2 | 4a0fe042 | no blockers; N1 filter/ident, N2 subdirectory root, N3 unconditional hint, N4 capacity docs | fixed d132ae5d |
| Code Reviewer, pass 3 | d132ae5d | NEW-1 medium working-tree-encoding; NEW-2 ident untested | fixed 2c62fd07 |
| Code Reviewer, pass 4 | 2c62fd07, d96b6fb3 | no blockers; merge carries only #224 plus regenerated views | nit: line wrapping |
| Requirements & Acceptance | d96b6fb3 | no blockers; AC01 pass, AC02 pass (margin 154,565,777) | F1 AC01 wording amended; F3 CI pending |
| White-box QA | d96b6fb3 | no blockers; 23 mutations | F1 empty attribute value shifted check-attr parsing, fixed b6fd0f36; F2 tests added; Code Reviewer pass 5 on b6fd0f36: no blockers |
| Code Reviewer, pass 6 (scanners) | adedf34d | no blockers: blob admission sound (verify proves each blob); Bandit rows match; low: rationale wording, copied history | rationale rewritten |
| Workflow-guide reviewer | 428d77aa, adedf34d | guides/REPOSITORY-WORKFLOW.md unchanged and accurate | receipt workflow-guide-evidence.json |
| Exploratory / Interaction QA | n/a | no user interface or rendered output changes | not applicable |

| ID | Severity | Finding | AC | Disposition |
| --- | --- | --- | --- | --- |
| WB-F1 | Low | `filter=` empty value dropped by `git_lines`, shifting triples | AC01 | fixed b6fd0f36: keep empty fields (mutation-checked), path check (defence in depth, untested) |
| WB-F2 | Low | no test for binary `.json`, `blob_identified_bytes`, files count | AC01/02 | tests added |
| RA-F1 | Low | AC01 said suffix-only, code uses Git binary test | AC01 | AC wording amended |
| CR5-N1–N3 | Low/Info | b6fd0f36 recheck: no blockers; wording, untested path check, record fields | — | wording fixed; rest accepted |
| CX-P2 | Low | Codex review of b6fd0f36: a filter driver named `unset`/`unspecified` reads as an absent attribute | AC01 | fixed: such a configured driver disables blob identity; test added |
| WB-F3–F5 | Info | non-UTF-8 paths, `GIT_DIR` env, stat-cache limit | — | accepted, visible or documented |
