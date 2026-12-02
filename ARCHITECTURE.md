# Architecture

A short map of how this repository works: the site, the editorial agents, and the path
from a pull request to production. [AGENTS.md](AGENTS.md) says how agents work here;
[REPOSITORY-MAP.md](REPOSITORY-MAP.md) lists every area and its owner.

## The site

The site is static and has its own small engine, with no framework. Authored sources
live in `site/`; the build turns them into the published files in `docs/`, which are
generated and never edited by hand.

```mermaid
flowchart LR
  subgraph site["site/ (authored)"]
    content["content/<br>catalog, pages, events"]
    pubs["publications/<br>manuscripts, editions, materials"]
    templates["templates/"]
    engine["engine/ + scenes/<br>renderer, reader, navigation"]
    assets["assets/"]
  end
  build["tools/site/build.cjs"]
  publishing["tools/publishing/<br>platform kits, reading PDF"]
  docs["docs/ (generated site)"]
  pubs --> publishing
  content --> build
  pubs --> build
  templates --> build
  engine --> build
  assets --> build
  build --> docs
  publishing --> pubs
```

- `site/publications/<id>/` holds one article: the manuscript, frozen editions,
  `materials.json` (downloads such as the reading PDF), rights and provenance.
- `tools/publishing/` renders platform kits for LinkedIn and Medium and the reading PDF
  from a frozen edition ([article materials](guides/ARTICLE-MATERIALS.md)).
- `tools/quality/` holds the local checks; `node tools/quality/local.cjs` runs the basic set.

## Editorial agents

Articles, PDFs, talks and posts are prepared by role agents launched from a parent
session. Each role is a prompt in `agents/editorial/` that declares its skills (from
`.agents/skills/`) and a model tier. Reviewing roles ask for a different model from the
role whose work they check, and the author is warned when that is not met: the critic differs from the analyst, and the editor and
reference checker differ from the drafter. The author decides at each gate.

```mermaid
flowchart LR
  researcher["source-researcher"] --> analyst["problem-analyst"]
  analyst --> critic["hypothesis-critic"]
  critic --> r1{"Author: thesis and brief"}
  r1 -->|accept| search["search-analyst"]
  r1 -->|stop or narrow| stop(["Stop or return"])
  search --> rs{"Author: search brief"}
  rs --> drafter["article-drafter"]
  drafter --> editor["editorial-reviewer"]
  editor --> refs["reference-checker"]
  refs --> r2{"Author: manuscript"}
  r2 --> outputs(["HTML, reading PDF, platform kits"])
```

- The workflow is in the [editorial-workflow skill](.agents/skills/editorial-workflow/SKILL.md)
  and the [editorial orchestration guide](guides/EDITORIAL-ORCHESTRATION.md), including
  the per-article run budget.
- Code and process changes are reviewed by the roles in `agents/reviewers/`, in
  proportion to risk ([CONTRIBUTING.md](CONTRIBUTING.md#independent-quality-agents)).

## From pull request to production

```mermaid
flowchart LR
  pr["Pull request"] --> checks["Site basic checks, navigation<br>and issue acceptance<br>site-checks.yml, navigation.yml,<br>issue-acceptance.yml"]
  checks --> staging["PR preview and staging<br>site-color-review.yml"]
  staging --> admission["Change admission<br>change-admission.yml"]
  checks --> admission
  admission --> merge{"Owner merges"}
  merge --> candidate["Frozen production candidate<br>site-release-candidate.yml"]
  candidate --> prod["Authorized production<br>site-production.yml"]
  prod --> pages["GitHub Pages: vitaliioborskyi.ai"]
```

- Preview and staging start automatically once the checks finish; change admission
  waits for both before the owner can merge.
- Agents never merge or start production; the owner does both.
- Each production release is an immutable `prod-YYYY-MM-DD.N` GitHub release with the
  published archive and its rights inventory.
- Staging and release rules: [staging](guides/SITE-STAGING.md),
  [release gates](guides/SITE-RELEASE-GATES.md), [production](guides/SITE-PRODUCTION.md).

## Where things are recorded

Issues hold intent, acceptance criteria and dated decisions. PRs hold the work and its
review summary. `review/issue-N/` keeps only decisions that must outlive a merge.
[MEMORY.md](MEMORY.md) points at the active issues.
