# Issue 172 — 2026-11-30 reading PDF review

Owning issue and dated anchor: #172, "2026-11-30 reading PDF" comment.
Owning PR and exact artifact/section permalink: reading-PDF PR from branch work/issue-172-pdf-medium.
Reviewer/model role; independent review or self-analysis: Code Reviewer + White-box QA, independent subagents.
Iteration/checkpoint and separate reviewer subagent identity (not its implementer): pass 1 acaece864bf5fb571 on a8774175; pass 2 (corrections) a44d321e6756b7ed8 on 68045543.
Inspected commit/tree or explicitly dirty prepared state: committed a8774175 and 68045543, clean tree.
Base/candidate diff identity and final re-reviewed identity: base f4405e49; final 68045543 (later commits add only this record and the guide receipt).
Materials read, checks actually executed and access limits: AGENTS.md, reviewer rubrics, CODE-STYLE, ARTICLE-MATERIALS, REPOSITORY-WORKFLOW, r13 adapter; producer runs, all 11 pages rendered and inspected, link annotation scan, site build, publishing and materials suites, fault injection, format/ruff/style guard. No network pip-audit.
Actual fork/memory mode and requested/accepted launch evidence reference: fresh general-purpose subagents without the implementer's context, briefed with the request and findings only.
Common and role prompt identities; explicit source packet identity: agents/reviewers/code-review.md and white-box-qa.md at the inspected commits.
First independent result; later reconciliation/correction exposure: pass 1 not ready (F1 blocker, F2 major, F3–F6 minor); pass 2 no blockers.
Shared-source/provider isolation limits; final inspected-source hash check: same model family; PDF sha256 147d157387dc40510e243341b74a450a658186d76c9f540e10793dc31b460c8f confirmed by both reviewers.

## Intent and acceptance

Owner request, 30 November 2026: make the article PDF in the repository's reading-PDF house style, make PDF generation part of website publication with a link on the article page, and fix the article preparation flow. LinkedIn and Medium kits came from the documented publisher `render` and are unchanged.

## Findings

| Role | Separate agent/execution | Inspected source and scope | Completed result / own finding link | Limit or affected recheck |
| --- | --- | --- | --- | --- |
| Code Reviewer + White-box QA | acaece864bf5fb571 | a8774175 full diff | F1 shard venv lacks ReportLab (blocker); F2 stale guide receipt; F3 "optional" wording; F4 prose-only rule; F5 non-atomic write; F6 positional furniture; F7 untagged PDF (as r13) | fixed in 68045543 except F4, F7 |
| Code Reviewer + White-box QA | a44d321e6756b7ed8 | a8774175..68045543 | F1, F3, F5, F6 resolved; N1 byte re-export runs only where ReportLab is installed (not in CI shards); N2 no check enforces the PDF item; L1–L4 low | N1, N2 disclosed to owner as follow-ups |

Resolution: the test always checks the selected PDF identity and all 62 manuscript URLs as link annotations; the byte re-export runs where the pinned ReportLab is present. Workflows are unchanged to avoid a control change; adding ReportLab to the shard venv is an owner follow-up. Low findings L1 (no URL-count floor), L2 (version not checked), L3 (empty-stderr message), L4 (partial file on SIGKILL) are deferred.

Owner visual acceptance of the PDF and the page link remains pending on staging.
