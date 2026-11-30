# Issue 172 — 2026-11-30 reading PDF review

Owning issue and dated anchor: #172, "2026-11-30 reading PDF" comment.
Owning PR and exact artifact/section permalink: reading-PDF PR from branch work/issue-172-pdf-medium.
Reviewer/model role; independent review or self-analysis: Code Reviewer + White-box QA, independent subagents.
Iteration/checkpoint and separate reviewer subagent identity (not its implementer): pass 1 acaece864bf5fb571 on a8774175; pass 2 a44d321e6756b7ed8 on 68045543; pass 3 ac935cfb0e0df4513 on a954753a (DejaVu fonts and code blocks after the Codex P2 finding); pass 4 aec4eb1383b1383e8 on 686f18a3.
Inspected commit/tree or explicitly dirty prepared state: committed a8774175 and 68045543, clean tree.
Base/candidate diff identity and final re-reviewed identity: base f4405e49; pass 4 at 686f18a3; 37ec5c95 applies pass 4's prescribed ledger rows; a final check runs on the receipt commit.
Materials read, checks actually executed and access limits: AGENTS.md, reviewer rubrics, CODE-STYLE, ARTICLE-MATERIALS, REPOSITORY-WORKFLOW, r13 adapter; producer runs, all 11 pages rendered and inspected, link annotation scan, site build, publishing and materials suites, fault injection, format/ruff/style guard. No network pip-audit.
Actual fork/memory mode and requested/accepted launch evidence reference: fresh general-purpose subagents without the implementer's context, briefed with the request and findings only.
Common and role prompt identities; explicit source packet identity: agents/reviewers/code-review.md and white-box-qa.md at the inspected commits.
First independent result; later reconciliation/correction exposure: pass 1 not ready (F1 blocker, F2 major, F3–F6 minor); pass 2 no blockers.
Shared-source/provider isolation limits; final inspected-source hash check: same model family; final PDF sha256 e0f2d0596bfa66ecc2335150b55dfa6cfc1b640f75057acc44b5e8ad58791a2d (DejaVu fonts) confirmed by pass 3; the earlier Vera-font bytes 147d1573… are superseded and were never released.

## Intent and acceptance

Owner request, 30 November 2026: make the article PDF in the repository's reading-PDF house style, make PDF generation part of website publication with a link on the article page, and fix the article preparation flow. LinkedIn and Medium kits came from the documented publisher `render` and are unchanged.

## Findings

| Role | Separate agent/execution | Inspected source and scope | Completed result / own finding link | Limit or affected recheck |
| --- | --- | --- | --- | --- |
| Code Reviewer + White-box QA | acaece864bf5fb571 | a8774175 full diff | F1 shard venv lacks ReportLab (blocker); F2 stale guide receipt; F3 "optional" wording; F4 prose-only rule; F5 non-atomic write; F6 positional furniture; F7 untagged PDF (as r13) | fixed in 68045543 except F4, F7 |
| Code Reviewer + White-box QA | a44d321e6756b7ed8 | a8774175..68045543 | F1, F3, F5, F6 resolved; N1 byte re-export runs only where ReportLab is installed (not in CI shards); N2 no check enforces the PDF item; L1–L4 low | N1, N2 disclosed to owner as follow-ups |
| Code Reviewer + White-box QA | ac935cfb0e0df4513 | fdac9d57..a954753a (DejaVu fonts, code blocks, figure cap, ledgers) | all 12 articles export; bytes reproducible; B1 stale RI context; M1 licence label; L1 long code lines not wrapped; L2 footer overlap on long titles; L3 nested code unsupported; L4 thinking-systems 1.73 MB; L5 test oracle depth; L6–L8 ledger text | B1, M1, L6–L8 fixed in 686f18a3; L1–L5 deferred |
| Code Reviewer + White-box QA | aec4eb1383b1383e8 | a954753a..686f18a3 | corrections resolved; N1 renamed snapshot folders need 13 ledger rows (11 hex, 2 inventory tuples) | applied in 37ec5c95; local secret triage 0 outstanding |

Resolution: the test always checks the selected PDF identity and all 62 manuscript URLs as link annotations; the byte re-export runs where the pinned ReportLab is present. Workflows are unchanged to avoid a control change; adding ReportLab to the shard venv is an owner follow-up. Low findings L1 (no URL-count floor), L2 (version not checked), L3 (empty-stderr message), L4 (partial file on SIGKILL) are deferred.

CI on fdac9d57 also reported Bandit B406 (xml.sax.saxutils escape import) in reading-pdf.py; 66fa3710's successor replaces it with html.escape, producing identical PDF bytes (sha e0f2d059…). Codex P2 (fenced code unsupported) led to pass 3: code blocks, DejaVu fonts from the pinned publisher toolchain (Cyrillic, Greek, arrows) and tall-figure fitting. Owner visual acceptance of the PDF and the page link remains pending on staging.
