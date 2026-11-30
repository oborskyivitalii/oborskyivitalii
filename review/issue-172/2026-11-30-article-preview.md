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

Issue #172 section 8 defines AC01–AC05 (mapped in `.github/acceptance/issue-172.json` since the Ready iteration; the earlier statement that it had no numbered ACs was wrong). On 30 November 2026 the author asked to set today's date and prepare the preview PR "by the process". The author accepted the search brief and chose six key figures and Figure 1 as cover/social image earlier the same day.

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

## Iteration: external link re-check (editions r3 and r4)

Reviewer/model role: independent changed-artifact and reference reviewer. It was a fresh general-purpose subagent with no conversation history, and it read the reviewer contract and the reference-check skill. Execution af2a2784227fab1fc, separate from the implementing session. Same model family as the implementer. The launch did not use the `fork_turns` parameter; isolation is "fresh agent, no inherited conversation".
Inspected identity: d218c9e2...de0016d1 (edition r3). After the review, the fix below produced edition r4 at 4175301e/f4d6a784. That fix was not re-reviewed by a fresh agent.
Checks the reviewer actually ran: git diff and identity checks, the release-rights and content tests (41/41), and online source checks for refs 5, 13, 15, 31, 33, 38, 43 and 44. Unreachable: tandfonline (ref 24), the DOI page for ref 28, and LinkedIn.
First independent result: "changes needed" (two minor findings and one evidence question).

| ID | Severity | Evidence/path | Finding | Disposition |
| --- | --- | --- | --- | --- |
| R1 | minor | manuscript ref 15 | "first published in *Generative AI*" conflicts with the author's page: LinkedIn is dated 27 Aug 2026, and *Generative AI* is the source edition. | Fixed in r4: "source edition in *Generative AI*". |
| R2 | medium (evidence) | manuscript §5 and ref 24 | The reviewer could not open the abstract. | Retained. The orchestrator read the abstract via Semantic Scholar: "Dependencies also led to heightened workload, which was not mitigated by the level of information abstraction." Recorded in PROVENANCE. |
| R3 | low | fig03 SVG master | The re-rendered master lacks the earlier embedded content-credential manifest. | Accepted: that manifest bound the previous bytes. Recorded in PROVENANCE. |

## Test-impact review before Ready

Base main 069bd90e; candidate head is the commit that carries this record.
Affected behaviour: one native article package (manuscript, publication.json references and fig03 asset, editions, rights hash), the catalog entry and archive order, and generated docs/previews.
Test disposition:
- `tests/content.test.cjs`: the archive-order expectation was updated earlier in this PR (workflow-guide receipt `reviewed-unchanged`).
- `tests/release-rights.test.cjs`: retained unchanged; its oracle covers the new rights hash.
- No test changed in this iteration.
Source checks: the full local check (`node tools/dev/cli.cjs check`) passes, and so do the release-rights and content tests (41/41).
Hosted checks: the PR preview and the exact candidate build pass, and a local candidate rendition was reproduced. The selector's full or content staging route, owning-issue admission and production admission remain native gates after Ready.

## Owner visual approval

On 30 November 2026 at 14:54 Europe/Warsaw, after reviewing the r3 preview and the link report, the author wrote in the project thread: "Ок, веди тепер в стейбл стейджинг" ("OK, now take it to stable staging"). This is recorded as visual approval of the preview and as the request to mark the PR Ready for automatic staging. Merge and production remain the owner's decision.

## Iteration: full source profile after Ready

After the PR was marked Ready at 0b849b5c, the full source profile failed in three places. The local Basic profile does not run these suites.

| Check | Cause | Disposition |
| --- | --- | --- |
| `tests/color-motion-contract.test.cjs` (reading batch, platform runtime tuples) and `tests/release-controller.test.cjs` (explicit production Color) | The production edition identity includes the sitemap. The new native article adds a sitemap entry, so the production Color fingerprint changes to `228e4556…`. Runtime bytes and behaviour are unchanged. | Registered `families.issue172CheaperCode` in `tools/quality/color-motion-contract.cjs`. It follows the `issue169Sdlc` precedent: it inherits the reviewed issue183 family, sets plain and staging to null, and changes only the production identity. The three production expectations were updated. The previous production identities remain asserted. |
| `tests/local-catalog-relationships.test.cjs` (historical platform editions) | The catalog record count is 31 with the new article. | Updated the expected count from 30 to 31. The historical edition assertions are unchanged. |
| Owning issue deterministic acceptance mapping | `.github/acceptance/issue-172.json` was missing. | Added a policy mapping the existing issue ACs AC01–AC05 to the RI, RI-CI and style unittests, plus explicit human gates. The issue body gained a dated scope decision for the AC04 NASA-TLX item. |

Test disposition:
- Updated: three production-identity expectations and one catalog count. Each reflects an intended content change.
- Retained: all earlier identity assertions, including `issue159-reading-paths-production` and plain/staging `issue183-long-article`.
- No tests were removed.

Independent review of this iteration: a fresh nonauthor subagent (a73ebd7aec17aae90) reviewed 0b849b5c..f03b578c. Its first result was "changes needed".

| ID | Severity | Finding | Disposition |
| --- | --- | --- | --- |
| F1 | high | The workflow-guide record was stale for the new covered scope. | Refreshed: scope 010f591e…, six paths, disposition unchanged, reviewer a73ebd7aec17aae90. |
| F2 | medium | The AC04 NASA-TLX item was superseded without a Requirements review or owner approval. | Resolved. On 30 November 2026 at 15:59 Europe/Warsaw, the owner confirmed the change on a decision card in the project thread ("Так, підтверджую"). |
| F3 | low | This record said the issue had no numbered ACs. | Corrected above. |
| F4 | low | No CODE-STYLE rule IDs were recorded for the contract edit. | CS04: one owner per concern; the identity is registered in the existing contract owner. CS05: readable code; a commented family entry mirrors the precedent. CS08: verification is proportional; the three affected suites and the bounded guard pass. CS10: issue and PR evidence are in this record. |

The reviewer verified that runtime file hashes, behaviour, baseEngine, and the plain/staging identities are unchanged, and that `select()` still rejects changed bytes. All affected suites passed: 3/3 and 33/33.

## Iteration: secret scanner after Ready

At 84804b32 the repository security stage failed with "27 untriaged secret candidates". The local reproduction found that every candidate is a public identifier:
- four Base64-typed snapshot directory names in the path inventories;
- nine `data-article-rights` digests;
- one cover-social.jpg output-lock digest;
- two print title-block identities;
- seven figure and cover asset hashes in site/rights.json;
- the new production Color fingerprint;
- the public Cloudflare beacon token in the regenerated analytics loader.

The general checksum ledger on main is at its 2 MB bound (1,999,780 bytes). So, following the issue213 pattern, the tuples go to a new closed, checksum-only ledger, `tools/quality/secrets-issue172.json`. That ledger is index 5 in `secretReviewInputs`. The four Base64 IDs are also added to `reviewedInventoryPaths`. The existing ledgers are byte-identical to main.

Independent review by aa7d3a7c423064b72 matched all 27 tuples to detect-secrets output and found none is a credential. It found one finding: F1, a wrong reason on the analytics tuple. That has been fixed with issue177/issue39-style wording and an accurate ledger scope. The secret tests in quality-sources pass, 10/10. CODE-STYLE: CS04, the ledger list stays in its single owner; CS08, the focused tests and a local scanner reproduction.
