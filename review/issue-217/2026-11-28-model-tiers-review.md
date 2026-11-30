# Issue 217 — 2026-11-28 review: role declarations and model tiers (AC09)

Owner: [#217](https://github.com/oborskyivitalii/oborskyivitalii/issues/217) scope decision of 28 November; [Draft PR #218](https://github.com/oborskyivitalii/oborskyivitalii/pull/218).
Base `2bb85980` (main `2fee1a33` merged). Reviewed `266386e2`, corrections `edeae82b` and `36cdc027`; the next commit edits one guide row named in the final review.
Reviewers: seven fresh nonauthor subagents without the author's conversation. The runner exposes no `fork_turns`, so isolation is claimed, not verified. Prompts: `README.md` `68796daa`, `requirements-acceptance.md` `3e6330fc`, `code-review.md` `2363340a`, `white-box-qa.md` `f3d5e777`. One reviewer wrote a probe outside the repository; no repository file changed.

## Results

| Role | Passes | First result | Final |
| --- | --- | --- | --- |
| Requirements & Acceptance | first, correction | changes required | fixed or mostly fixed |
| Code | first, correction, final delta | changes required | held-verdict warning, tools and tests fixed |
| White-box QA | first, correction | changes required | fixed; tools then rejected |
| Exploratory / Interaction | not applicable | no UI or rendered output | — |

| ID | Finding | Disposition |
| --- | --- | --- |
| F01 | No inputs/output in declarations | fixed, bound to stage contracts |
| F02 | No author-visible diversity warning | fixed: `modelChecks` for every verdict and blueprint lines |
| F03 | Critic always requested on the analyst's model | fixed: per-runner alternates, `conflict` |
| F04 | Requested model outside the digest | fixed |
| F05 | Extra skills, conditional skills, tools ignored | fixed or rejected |
| F06 | Critic/editor without `diverse_from` | fixed by name rule |
| F07 | Crash on unstaged role; mixed comparison | fixed |
| F08 | Substitution unflagged; literal IDs in tests | fixed |
| F09 | Alias and full ID differ as strings | documented limit |
| F10 | Claude `deep` alternate is the standard-tier model | maintainer decision |
| F11 | Stage tables stay in code as a check | maintainer interpretation |
| F12 | Multi-skill packet shape untested | open |

## Evidence and remaining gates

On `36cdc027`: `node tools/dev/cli.cjs check` pass; orchestration, article-delivery and dev-environment suites 56/56; RI/CI, RI, acceptance and style tests pass; policy validates AC01–AC09. Native CI, NATIVE and MODELS (actual runner models per role, maintainer-confirmed map) remain. AC09 stays open. Diversity is warn-only.

Workflow guide (2026-11-29, after merging main 349cc150): a fresh nonauthor reviewer found `guides/REPOSITORY-WORKFLOW.md` lacked the editorial route; the suggested paragraph was added under Agents and orchestration (receipt `workflow-guide-evidence.json`).

Drafting wave (2026-11-29): added copywriting, copy-editing, humanizer, ai-seo and schema-markup adaptations (MIT, pinned upstreams), an independent reference-check skill and the article-drafter, editorial-reviewer and reference-checker declarations. A fresh nonauthor reviewer found no blocking issue and raised 10 should-fix and 5 nit findings: conditional-skill rule for drafting, output fields for search and structured data, page metadata input, no invented credentials, SITE-SEO governance and no review or rating schema, schema.org property names, qualifier and scope preservation in humanizer, reviewer constraints input, reference finding field, missing roles.md section, and inventory wording. All were applied. Orchestration tests 21/21 and acceptance-217 automation pass locally.

Drafter humanizer (2026-11-30): the #172 pilot showed that drafts written with copywriting alone read as stilted until a humanizer pass. At the author's request, article-drafter now declares `humanizer` and applies it to its own draft before review; editorial-reviewer keeps its independent humanizer pass.

Search analyst (2026-11-30): at the author's request, a `search-analyst` role (standard tier, web-read) with an independently authored `search-landscape` skill maps the topic's search problem space after the thesis decision and before drafting: dated query clusters and intent, ranking-page gaps, expected entities, and title, heading and metadata proposals that fit existing claims. The accepted result reaches the drafter as `searchBrief`; `ai-seo` remains the drafter's conditional page-readiness pass.
