# Issue 172 — 2026-11-30 article preview package review

Owning issue and dated anchor: [#172](https://github.com/oborskyivitalii/oborskyivitalii/issues/172), 30 November 2026 preview package update.
Owning PR and exact artifact/section permalink: preview PR for branch `work/issue-172-article-preview` (linked from #172).
Reviewer/model role; independent review or self-analysis: independent package reviewer (fresh general-purpose subagent, editorial-reviewer and reviewer contract read); orchestrator self-checks are listed separately.
Iteration/checkpoint and separate reviewer subagent identity (not its implementer): iteration 1; reviewer execution a65a8646d13e948ce, separate from the implementing session.
Inspected commit/tree or explicitly dirty prepared state: 648e7a805dc01cd06fecabcbf768bac8eb8bd9fa.
Base/candidate diff identity and final re-reviewed identity: main 069bd90e...648e7a80; the fixes below were applied after review and were not re-reviewed by a fresh agent.
Materials read, checks actually executed and access limits: AGENTS.md, reviewer contract, editorial-reviewer role, ARTICLE-WORKFLOW, draft-v8 and the accepted search brief (project files), package files, rendered page. The reviewer ran publisher validate (pass) and tests/content.test.cjs (18/18). Cited sources were not rechecked online.
Actual fork/memory mode and requested/accepted launch evidence reference: fresh agent, no fork, no memory.
Common and role prompt identities; explicit source packet identity: brief named the package paths and draft-v8; no conclusions supplied.
First independent result; later reconciliation/correction exposure: "changes needed" (one major, four minor, one info).
Shared-source/provider isolation limits; final inspected-source hash check: same model family as the implementer.

## Intent and acceptance

Issue #172 has no numbered ACs. On 30 November 2026 the author asked to set today's date and prepare the preview PR "by the process". The author accepted the search brief and chose six key figures and Figure 1 as cover/social image earlier the same day.

## Findings and dispositions

| ID | Severity | Evidence/path | Finding and implication | Disposition |
| --- | --- | --- | --- | --- |
| F1 | major | .github/repository-intelligence/agent-context.json | Committed RI context stale against HEAD (rebuilt copy uncommitted). | Fixed: RI rebuilt and committed with this record. |
| F2 | minor | launch-post.en.md | Firmer wording than the article ("can erode", missing trend condition, lag phrasing). | Fixed to "may erode", trend condition and "a lag I estimate at five to ten years"; launch hash rebound. Launch post still awaits the author's decision. |
| F3 | minor | publication.json rights notice; PROVENANCE | "Redraw published figures" could imply derived graphics. | PROVENANCE clarified. The rights notice is part of the frozen semantic edition and states that no third-party graphics are reproduced; left unchanged in this edition. |
| F4 | minor | manuscript footer vs rights notice | Footer line not listed in PROVENANCE changes. | PROVENANCE change list updated. |
| F5 | minor | profile seo.title vs page title | The site page title uses the H1, not the brief's title tag; seo.title feeds platform kits. | Recorded for the author in the PR; renderer behaviour unchanged. |
| F6 | info | §10 | Brief's optional closing internal link absent, as in v8. | Author decision; no change. |

Fidelity result: body byte-identical to draft-v8 after the declared transformations; references 1–44 keep text and URLs; figure alt/caption/hash checks pass.
