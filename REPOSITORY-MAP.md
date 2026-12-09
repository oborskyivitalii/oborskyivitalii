# Repository map

Generated current-repository entry, not an exhaustive history listing.
Read [README.md](README.md), [AGENTS.md](AGENTS.md), the owning issue and
[MEMORY.md](MEMORY.md); revalidate live GitHub refs, checks and delivery.
The [complete JSON inventory](.github/repository-intelligence/agent-context.json) retains every file/directory and source identity.
Edit the catalog/aliases routed by [the config](.github/repository-intelligence-config.json);
regenerate both views with build/verify. Do not paste the full JSON into routine context.
Roles describe navigation, not scientific, rights, merge or publication acceptance.

## Root entry points

| Path | Purpose | Role | Editing owner |
| --- | --- | --- | --- |
| [.gitattributes](.gitattributes) | Cross-platform LF normalization and binary-file exceptions. | configuration | [site/README.md](site/README.md) |
| [.gitignore](.gitignore) | Local dependency, build, cache and staging package exclusions. | configuration | [CONTRIBUTING.md](CONTRIBUTING.md) |
| [AGENTS.md](AGENTS.md) | Compact agent guide: issue-first routes, risk-proportional review, checks, reporting and prohibitions. | guide | [AGENTS.md](AGENTS.md) |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Short human map of the site modules, editorial agent chain and pull-request-to-production path, with mermaid diagrams. | guide | [ARCHITECTURE.md](ARCHITECTURE.md) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Canonical issue-to-PR protocol, risk-proportional independent review, research intake, failure diagnosis and closure. | guide | [CONTRIBUTING.md](CONTRIBUTING.md) |
| [LICENSE-CODE.md](LICENSE-CODE.md) | Apache-2.0 license for original personal-site code within the explicit LICENSING scope; upstream terms remain separate. | license | [LICENSING.md](LICENSING.md) |
| [LICENSE-CONTENT.md](LICENSE-CONTENT.md) | CC BY 4.0 terms for original personal-site content within the explicit LICENSING scope and exclusions. | license | [LICENSING.md](LICENSING.md) |
| [LICENSING.md](LICENSING.md) | Maintainer-approved personal-site code/content licensing boundary, media exclusions and upstream attribution policy. | guide | [LICENSING.md](LICENSING.md) |
| [MEMORY.md](MEMORY.md) | Pointer to the active owning issues; live work state stays in issues and PRs. | memory | [CONTRIBUTING.md](CONTRIBUTING.md) |
| [NOTICE.md](NOTICE.md) | Personal-site attribution and preserved upstream/component notices without relicensing external material. | license | [LICENSING.md](LICENSING.md) |
| [PROJECT-BOOTSTRAP.md](PROJECT-BOOTSTRAP.md) | Short Ukrainian entry router delegating purpose to README, rules to AGENTS and navigation to REPOSITORY-MAP. | guide | [PROJECT-BOOTSTRAP.md](PROJECT-BOOTSTRAP.md) |
| [README.md](README.md) | Author/repository entry point and routes to site sources, work and ownership. | guide | [README.md](README.md) |
| [REPOSITORY-MAP.md](REPOSITORY-MAP.md) | Generated compact current-repository entry, canonical owner/check routes and scoped retrieval recipes; full inventory remains in the catalog and machine projection. | generated | [.github/REPOSITORY-INTELLIGENCE.md](.github/REPOSITORY-INTELLIGENCE.md) |

## Current areas

| Path | Purpose | Role | Editing owner |
| --- | --- | --- | --- |
| [.agents](.agents) | Repository-scoped agent capabilities. | guide | [.agents/skills/editorial-workflow/SKILL.md](.agents/skills/editorial-workflow/SKILL.md) |
| [.devcontainer](.devcontainer) | Open-spec development container used by any devcontainer host, agent and CI. | configuration | [guides/DEV-ENVIRONMENT.md](guides/DEV-ENVIRONMENT.md) |
| [.github](.github) | Contributor templates, RI contracts/views and GitHub Actions controllers. | configuration | [CONTRIBUTING.md](CONTRIBUTING.md) |
| [agents](agents) | Repository agent role prompts and shared launch contracts; not installed skills. | guide | [agents/reviewers/README.md](agents/reviewers/README.md) |
| [guides](guides) | Maintained topic guides for repository boundaries, publication, quality and hosting; root stays an entry surface. | guide | [guides/README.md](guides/README.md) |
| [site](site) | Authoritative curated site source and deterministic engine contract. | source | [site/README.md](site/README.md) |
| [tests](tests) | Behavioral, adversarial and fixture checks for RI, engine, exporters and CI/staging trust. | test | [guides/SITE-CHECK-PROFILES.md](guides/SITE-CHECK-PROFILES.md) |
| [tools](tools) | Repository navigation, public generation and offline review/export entry points. | source | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Concern owners

| Concern | Read owner |
| --- | --- |
| site security, quality, performance and platform release gates | [guides/SITE-RELEASE-GATES.md](guides/SITE-RELEASE-GATES.md) |
| static site source, engine contract and incremental generation | [site/README.md](site/README.md) |
| search discoverability and topic map | [guides/SITE-SEO.md](guides/SITE-SEO.md) |
| agent operation | [AGENTS.md](AGENTS.md) |
| task intake and closure | [CONTRIBUTING.md](CONTRIBUTING.md) |
| independent requirements and acceptance-quality review | [CONTRIBUTING.md](CONTRIBUTING.md) |
| independent code review and correction acceptance | [CONTRIBUTING.md](CONTRIBUTING.md) |
| independent white-box QA and structural test design | [CONTRIBUTING.md](CONTRIBUTING.md) |
| independent exploratory and interaction QA | [CONTRIBUTING.md](CONTRIBUTING.md) |
| author profile entry point | [README.md](README.md) |
| publication priorities and migration issue routes | [guides/SITE-ROADMAP.md](guides/SITE-ROADMAP.md) |
| canonical research ownership | [guides/REPOSITORIES.md](guides/REPOSITORIES.md) |
| complete repository structure and editing routes | [.github/REPOSITORY-INTELLIGENCE.md](.github/REPOSITORY-INTELLIGENCE.md) |
| production visitor analytics and search measurement preparation | [guides/SITE-ANALYTICS.md](guides/SITE-ANALYTICS.md) |
| session continuity and outstanding acceptance | [MEMORY.md](MEMORY.md) |
| acceptance criteria, deterministic policy and source-bound evidence | [.github/ACCEPTANCE.md](.github/ACCEPTANCE.md) |
| review analysis and model-to-model execution handoff | [review/REVIEW-TEMPLATE.md](review/REVIEW-TEMPLATE.md) |
| ChatGPT project bootstrap and stable context | [PROJECT-BOOTSTRAP.md](PROJECT-BOOTSTRAP.md) |
| test allocation, PR smoke, targeted acceptance, staging regression and complete production regression | [guides/SITE-CHECK-PROFILES.md](guides/SITE-CHECK-PROFILES.md) |
| mandatory agent code style, source architecture and refactoring | [guides/CODE-STYLE.md](guides/CODE-STYLE.md) |
| full authored articles and reusable publication workflow | [guides/ARTICLE-WORKFLOW.md](guides/ARTICLE-WORKFLOW.md) |
| independent article catalog and static content release | [guides/SITE-CONTENT-RELEASE.md](guides/SITE-CONTENT-RELEASE.md) |
| GitHub Pages production custom domain and canonical redirect readiness | [guides/SITE-PRODUCTION.md](guides/SITE-PRODUCTION.md) |
| release-bound rights inventory, provenance and site reuse-policy decision | [guides/SITE-RIGHTS.md](guides/SITE-RIGHTS.md) |
| personal-site code and content licensing, exclusions and attribution notices | [LICENSING.md](LICENSING.md) |
| repository workflow, harness and delivery overview | [guides/REPOSITORY-WORKFLOW.md](guides/REPOSITORY-WORKFLOW.md) |
| offline WEB orchestration fixture component | [guides/WEB-ORCHESTRATION.md](guides/WEB-ORCHESTRATION.md) |
| independent requirements and acceptance-quality review detailed prompt | [agents/reviewers/requirements-acceptance.md](agents/reviewers/requirements-acceptance.md) |
| independent code review and correction acceptance detailed prompt | [agents/reviewers/code-review.md](agents/reviewers/code-review.md) |
| independent white-box QA and structural test design detailed prompt | [agents/reviewers/white-box-qa.md](agents/reviewers/white-box-qa.md) |
| independent exploratory and interaction QA detailed prompt | [agents/reviewers/exploratory-interaction-qa.md](agents/reviewers/exploratory-interaction-qa.md) |
| common reviewer launch, source packet, isolation and execution receipts | [agents/reviewers/README.md](agents/reviewers/README.md) |

## Applicable instruction surfaces

- [AGENTS.md](AGENTS.md) — scope `.`.

## Validation entry points

Commands are suggestions, not executed checks; read the owner's contract first.

- repository intelligence and continuity: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 tools/check_ri_ci.py verify`
  - `python3 -m unittest discover -s tests -p 'test_ri_ci.py'`
  - `python3 -m unittest discover -s tests -p 'test_repository_intelligence.py'`
  - `python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json build`
  - `python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json verify`
- entry points, maintained guides and preserved root history: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 -m unittest discover -s tests -p 'test_root_layout.py'`
  - `python3 -m unittest discover -s tests -p 'test_repository_test_selection.py'`
- authored site and generated output: [.github/workflows/site-checks.yml](.github/workflows/site-checks.yml).
  - `node tools/quality/local.cjs`
- hosting and release checks (read configured route).
  - `node tools/quality/local.cjs`
- independent quality-agent protocol and risk-to-test handoff: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 -m unittest discover -s tests -p 'test_repository_intelligence.py'`
  - `python3 tools/check_ri_ci.py verify`
- issue acceptance and anchored analysis/review handoff: [.github/workflows/issue-acceptance.yml](.github/workflows/issue-acceptance.yml).
  - `python3 tools/issue_acceptance.py --help`
- canonical test inventory, changed-source selection and selected staging evidence: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `node --test tests/test-profile-selection.test.cjs tests/staging-gate.test.cjs tests/staging-regression.test.cjs tests/quality-sources.test.cjs`
  - `node tools/quality/source-tests.cjs --profile production --plan`
- mandatory code style and bounded source architecture guard: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 tools/check_code_style.py`
  - `python3 -m unittest discover -s tests -p 'test_code_style.py'`
- authored article publisher and Writing reader: [.github/workflows/issue-acceptance.yml](.github/workflows/issue-acceptance.yml).
  - `node --test tests/publishing.test.cjs tests/publishing-history.test.cjs tests/publishing-profile.test.cjs tests/publishing-safety.test.cjs tests/publishing-print.test.cjs`
  - `node --test tests/site-articles.test.cjs tests/site-transaction.test.cjs tests/article-offline.test.cjs tests/local-catalog-relationships.test.cjs tests/article-budgets.test.cjs tests/article-browser-evidence.test.cjs tests/article-candidate-source.test.cjs tests/article-delivery.test.cjs`
  - `python3 tools/issue_acceptance.py run --policy .github/acceptance/issue-5.json --report /tmp/issue-5-acceptance.json`
- production preparation, canonical Pages migration and release-bound rights inventory: [.github/workflows/site-checks.yml](.github/workflows/site-checks.yml).
  - `node --test tests/executive.test.cjs tests/site-engine.test.cjs tests/edition-retention.test.cjs tests/pages-migration.test.cjs tests/release-rights.test.cjs tests/release-controller.test.cjs tests/release-archive.test.cjs`
  - `node tools/quality/local.cjs`
- fixture-only WEB orchestration state and recovery: [.github/workflows/site-checks.yml](.github/workflows/site-checks.yml).
  - `node --test tests/orchestration.test.cjs`
  - `node tools/quality/local.cjs`
- detailed reviewer prompt requirements-acceptance: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 tools/check_ri_ci.py verify`
  - `python3 -m unittest discover -s tests -p 'test_repository_intelligence.py'`
- detailed reviewer prompt code-review: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 tools/check_ri_ci.py verify`
  - `python3 -m unittest discover -s tests -p 'test_repository_intelligence.py'`
- detailed reviewer prompt white-box-qa: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 tools/check_ri_ci.py verify`
  - `python3 -m unittest discover -s tests -p 'test_repository_intelligence.py'`
- detailed reviewer prompt exploratory-interaction-qa: [.github/workflows/navigation.yml](.github/workflows/navigation.yml).
  - `python3 tools/check_ri_ci.py verify`
  - `python3 -m unittest discover -s tests -p 'test_repository_intelligence.py'`
- parent-mediated independent reviewer admission and recovery: [.github/workflows/site-checks.yml](.github/workflows/site-checks.yml).
  - `node --test tests/reviewer-admission.test.cjs`

## Scoped navigation and direct-source fallback

Use explicit current scope for routine work. Current excludes history/draft/generated hits;
history includes history/draft. All includes generated artifacts. No input is excluded from integrity.
Unqualified query/inventory keep their complete legacy behavior. Scoped lists default to20 hits;
pagination never removes applicable owner/instruction/check metadata. Inspect returned byte counts
and narrow a broad request if advised. Every CLI lookup still verifies all inputs; no speed claim.

```sh
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json verify
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json context-for-task 'якість вимог' --scope current
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json inventory --scope current --prefix site/engine --limit 20
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json inventory --scope history --prefix review/issue-189
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json query 'docs/writing.html' --scope all
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json capacity
```

Continue with the same command/filters and `--cursor` equal to pagination.next_cursor.
Cursor offsets are bound to request/page size/source digest; changed inputs require a new first page.
For exact file/directory retrieval use inventory --prefix PATH (component boundary, not a lexical prefix).
A miss is not evidence of absence: inspect the catalog/config and direct sources.

Connector-only: read this small map at the chosen ref, follow the concern/area owner links above,
then read the relevant source and scoped AGENTS directly. Search exact paths in the catalog when needed.
Keep archived editions/manifests in their owning review index/ZIP; they do not define the active task.
Without a local runtime do not claim CLI verification; bind any CI evidence to its actual checkout/ref.
