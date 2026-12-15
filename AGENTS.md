# Agent guide

How agents work in this repository. [ARCHITECTURE.md](ARCHITECTURE.md) explains what
the parts are; [CONTRIBUTING.md](CONTRIBUTING.md) holds the full protocol. Issues own
intent, PRs own execution.

## Start from an issue

1. Check the live repository, target branch and working tree. Read [README.md](README.md),
   this file and any nested `AGENTS.md` that applies.
2. Find or create the owning issue before implementing. Read its intent, scope, dated
   decisions and acceptance criteria (stable `AC` IDs). Reuse an existing owner; a
   maintainer-provided issue stays bound across phases and handoffs.
3. [MEMORY.md](MEMORY.md) only points at the active issues. Live state is the issue
   checklist and the PR; revalidate it when resuming.
4. Find sources, owners and checks through [REPOSITORY-MAP.md](REPOSITORY-MAP.md) or
   [RI](.github/REPOSITORY-INTELLIGENCE.md) (`--scope current`). A search miss does not
   prove absence.
5. Add the reading for your route. Mixed work uses the union.

| Type | Additional reading |
| --- | --- |
| T0 Content only | [site source contract](site/README.md), [acceptance](.github/ACCEPTANCE.md), [check profiles](guides/SITE-CHECK-PROFILES.md); relevant [editorial](guides/SITE-CONTENT-REVIEW.md), [provenance](guides/SITE-SOURCE-AUDIT.md) and [SEO](guides/SITE-SEO.md) owners |
| T1 Code/template/style/config | Site source contract, acceptance, check profiles, [CODE-STYLE.md](guides/CODE-STYLE.md) and the affected component contract |
| T2 Research input | CONTRIBUTING research-intake section, [repository ownership](guides/REPOSITORIES.md), the original input and affected registries |
| T3 Release/domain/DNS | Acceptance, [release gates](guides/SITE-RELEASE-GATES.md), [staging](guides/SITE-STAGING.md), check profiles, edition and domain owners |
| T4 Repository management/harness | Acceptance, [RI contract](.github/REPOSITORY-INTELLIGENCE.md), the affected protocol; CODE-STYLE before code/config changes |

## Implement and verify

6. Edit authored sources, never generated output. Regenerate `docs/`, output locks and
   previews after source changes. Articles, PDFs, talks and posts go through the
   [editorial workflow](.agents/skills/editorial-workflow/SKILL.md); distribution follows
   the [site-first sequence](guides/ARTICLE-WORKFLOW.md#site-first-distribution).
   Preserve provenance and edition rights. Green CI is not scientific acceptance.
7. For code, template, style or config changes, follow CODE-STYLE and run its guard.
8. Cite the issue as `Refs #N` in the PR and every commit. Keep substantive PRs Draft
   while iterating. Append dated scope decisions to the issue instead of rewriting intent.
9. Review in proportion to risk ([details](CONTRIBUTING.md#independent-quality-agents)).
   Mixed changes take the highest class; an unclear class counts as high; a PR cannot
   lower its own class.

| Risk class | Examples | Independent review |
| --- | --- | --- |
| High | trust, delivery, routing, rights, production, acceptance rules, cross-page runtime, recovery guards | Required before Ready: one fresh reviewer subagent by default, all four roles only by explicit decision |
| Medium | engine code, templates, styles, build or publishing tools, tests and their oracles | One fresh reviewer before Ready |
| Low | T0 content on an existing template, guide prose that changes no rule, copy, metadata, deterministic regeneration | None. Build checks and the author's approval are enough |

   Self-review is never independent review. Post the result as a PR comment or summary;
   add a `review/issue-N/` file only for a decision that must outlive the merge.
10. Before Ready, run the checks that cover the change: `node tools/quality/local.cjs`
    for site changes, `node tools/test.cjs` for all source tests, and RI `build` and
    `verify` after path or Markdown title changes. If a check
    fails, find out why before changing or rerunning anything
    ([failure diagnosis](CONTRIBUTING.md#diagnose-failures-before-changing-or-rerunning)).
    Check test impact first ([test-impact review](CONTRIBUTING.md#review-test-impact-before-advancing));
    RI changes also run `tests/test_repository_intelligence.py`.
11. Editorial runs keep a budget: see the
    [editorial orchestration guide](guides/EDITORIAL-ORCHESTRATION.md#run-budget-and-summary).

## Report and close

12. Report in plain language: what was done, what was checked, what remains. Map each AC
    to its check and result, and tick an issue checkbox only when the whole criterion passed.
13. Draft, merged, staged and published are separate facts. Close an issue only when its
    accepted work is merged, checked and every gate passed; keep umbrella issues open
    while dependencies remain.
14. Write issues, PRs and comments in clear English. Describe the maintainer's intent in
    your own words; do not paste their messages.

## Never

- Merge, enable auto-merge, approve or review deployments, or bypass a ruleset. The owner's
  own merge of the admitted head is the trust decision.
- Post, edit or delete a rights-coverage acceptance or revocation comment on the rights
  issue. Only the maintainer accepts rights; the comment is checked by author, and an
  agent working with the maintainer's token is a recorded residual risk (issue 221 AC05).
- Activate production, change domains or DNS, or post on external platforms without the
  maintainer's decision for that exact action.
- Rewrite Git history or delete archives without a separate owner decision.
- Add vendor-specific agent files (CLAUDE.md, `.opencode/`, `.cursor/` …); runner wiring
  lives in `tools/dev/`.

## Code Review Rules

Runners and PR review bots apply the [Code Reviewer](agents/reviewers/code-review.md) rubric:
check the issue's ACs and report severity, evidence and AC impact; never approve or merge.
Flag generated `docs/`, RI views or locks edited without their owner, and vendor-specific
agent files. Supporting references: [CONTRIBUTING.md](CONTRIBUTING.md),
[REPOSITORY-MAP.md](REPOSITORY-MAP.md), [RI](.github/REPOSITORY-INTELLIGENCE.md),
[acceptance](.github/ACCEPTANCE.md), [MEMORY.md](MEMORY.md).
