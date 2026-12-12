# How the author-site repository works

Vitalii Oborskyi’s author site is a static publication platform with an
interactive reading experience and an agent-assisted development workflow. The
repository separates three decisions: what the change should achieve, which
source and artifacts have been verified, and whether to change the live site.
That lets a maintainer delegate implementation and review, publish an article
without rebuilding an accepted platform, and merge maintenance without moving
the production release. The linked contracts define the active routes and the decisions each route owns.

## Harness and ownership

```mermaid
flowchart TD
    Start["Project bootstrap"] --> Rules["Agent guide, architecture and repository map"]
    Rules --> Issue["Owning issue and acceptance criteria"]
    Issue --> PR["Draft PR and linked commits"]
    PR --> Evidence["Check results and review summary in the PR"]
    Evidence --> Issue
```

| Where | What it controls or records |
| --- | --- |
| [Bootstrap](../PROJECT-BOOTSTRAP.md), [AGENTS](../AGENTS.md), [CONTRIBUTING](../CONTRIBUTING.md) | Start by checking live refs and reading the root and applicable scoped instructions. The task type routes the agent to owners for content (T0), code/template/style/config (T1), research input (T2), release/domain/DNS (T3), or repository management (T4). Mixed work follows all applicable routes. |
| [Repository Intelligence](../.github/REPOSITORY-INTELLIGENCE.md) | One path catalog supplies a short [repository map](../REPOSITORY-MAP.md) and a complete machine-readable inventory. Lookup leads to canonical owners and their checks. Use `context-for-task --scope current` for active work, `history` for prior evidence or `all` for the complete inventory. The producer verifies the full indexed input set. |
| GitHub issue, PR, and [acceptance policy](../.github/ACCEPTANCE.md) | The issue owns intent, scope and stable `ACxx` criteria. The Draft PR and commits carry `Refs #N`. The owning policy maps criteria to checks and explicit human gates. GitHub Actions runs those checks against identifiable source. The [WEB-34 link-back](https://github.com/oborskyivitalii/oborskyivitalii/issues/199#issuecomment-6815453606) is an observed Linear tracking link. |
| [Architecture](../ARCHITECTURE.md), PR summaries and [MEMORY](../MEMORY.md) | ARCHITECTURE.md is the short human map of the site, the editorial agents and the PR-to-production path; a root-layout test fails if it names a missing path or role. Review results go in a PR comment or summary; `review/issue-N/` keeps only decisions that must outlive the merge ([review template](../review/REVIEW-TEMPLATE.md)). Since issue 226, MEMORY only points at the active owning issues, in five sections within 120 lines and 8,192 bytes; live state is the issue checklist and PR. |

This layout keeps durable rules, task-specific decisions, and working context in
their respective owners. Green automated checks establish their mapped results.
Closure also needs the applicable independent review, owner decisions and actual
delivery evidence for the issue’s criteria.

## Agents and orchestration

```mermaid
flowchart TD
    Plan["Plan from issue"] --> Requirements["Requirements review when applicable"]
    Requirements --> Candidate["Implement Draft candidate"]
    Candidate --> Review["Applicable independent role judgments"]
    Review --> Findings{"Blocking findings?"}
    Findings -->|Yes| Correction["Correct and re-review affected scope"]
    Correction --> Review
    Findings -->|No| Advance["Check impact and applicable gates"]
    Advance --> Owner["Request owner decision where required"]
    Candidate -->|Pause or model change| Handoff["Record exact source and next action"]
    Handoff --> Plan
```

The maintainer owns intent and applicable merge, release, and publication
decisions. The coordinating agent plans the work, selects a model when relevant,
and delegates or implements within the owning issue. It assembles the review
packet, reconciles findings against evidence, and routes corrections back to the
implementation. A handoff between models or sessions uses the same issue, PR,
and versioned handoff. The role name describes the work the agent is responsible for.

| Independent role | Responsibility and output |
| --- | --- |
| [Requirements & Acceptance](../agents/reviewers/requirements-acceptance.md) | When intent, requirements, acceptance criteria, test oracles or acceptance rules change, challenge gaps before dependent implementation. On the candidate, trace the result back to the agreed criteria. |
| [Code / Artifact](../agents/reviewers/code-review.md) | Inspect the actual diff, ownership, failure paths and regressions. Report source-located findings and verify applicable corrections. |
| [White-box QA](../agents/reviewers/white-box-qa.md) | Derive structural risks, test scenarios and independent expected outcomes. Map applicable cases to their existing suite or workflow. |
| [Exploratory / Interaction QA](../agents/reviewers/exploratory-interaction-qa.md) | Exercise the applicable reader, operator or workflow surface. Record observations, uncovered limits and regression candidates. |

Since issue 226 review is proportional to risk, as defined in
[CONTRIBUTING](../CONTRIBUTING.md#independent-quality-agents). High-risk changes
(trust, delivery, routing, rights, production, acceptance rules, cross-page
runtime, recovery guards) need one fresh reviewer before Ready, and all four
roles only by explicit decision. Medium-risk changes (engine code, templates,
styles, build or publishing tools, tests and their oracles) need one fresh
reviewer before Ready. Low-risk changes (content on an existing template, guide
prose that changes no rule, copy, metadata, deterministic regeneration) need no
reviewer subagent: build checks and the author's approval are enough. Mixed
changes take the highest class and an unclear class counts as high. A fresh launch uses `fork_turns="none"` or a
verified equivalent; the reviewer gets the role prompt, rules, intent and
diff, never the author's conversation or other verdicts. Its result goes in
the PR as a comment or summary, and a fresh reviewer rechecks substantive
corrections. Explicit owning gates still apply.

Session agents make review judgments. GitHub Actions runs deterministic checks.
The [parent-mediated reviewer admission](WEB-ORCHESTRATION.md#parent-mediated-reviewer-admission)
delivered in [#198](https://github.com/oborskyivitalii/oborskyivitalii/issues/198)
validates role packets and receipts at the repository boundary. The parent
prepares a role-specific packet for the exact source and test oracle, launches
a fresh reviewer with no conversation inheritance, then imports the observed
tool response and result for admission. The retained checkpoint records the
latest attempt. A newer preparation or pending launch holds the gate. The receipt links role, handle,
phase and reviewed source to the observed launch and first judgment. Pending,
missing or stale evidence holds the affected gate. If a reviewer is exposed to
excluded material, retain the excluded result and cause, then launch a fresh
replacement. Parent observation covers arguments and receipts. Provider
internals and shared-context exposure require separate evidence. The
[offline WEB fixture](WEB-ORCHESTRATION.md) models dispatch proposals and
recovery on synthetic inputs. Wider live adapter and pilot work are tracked
in [#167](https://github.com/oborskyivitalii/oborskyivitalii/issues/167) and
[Draft PR #171](https://github.com/oborskyivitalii/oborskyivitalii/pull/171).
See the [review lifecycle](../CONTRIBUTING.md#independent-quality-agents) and
[launch contract](../agents/reviewers/README.md).

Editorial work has its own route. AGENTS.md sends article, PDF, talk and post
authoring to the [editorial workflow skill](../.agents/skills/editorial-workflow/SKILL.md).
Under [editorial orchestration](EDITORIAL-ORCHESTRATION.md)
([#217](https://github.com/oborskyivitalii/oborskyivitalii/issues/217)) the parent
session launches fresh source researcher, problem analyst and hypothesis critic
workers, then search analyst, drafter, editorial reviewer and reference
checker workers, each without forked context. Role
skills and model tiers are declared in `agents/editorial/` and checked by
`tools/orchestration/editorial-roles.cjs`; runners map tiers to models in
`tools/dev/agent-models.json`. These roles supplement the four review roles above.
Each article keeps a [run budget](EDITORIAL-ORCHESTRATION.md#run-budget-and-summary):
one pass per role, at most two retries of a failing step, and one run summary in
the PR instead of evidence commits.
Accepted material continues through the [article workflow](ARTICLE-WORKFLOW.md#authoring-and-publication-sequence)
and its publication gates.

Any runner works from the same sources. The [development environment](DEV-ENVIRONMENT.md)
([#219](https://github.com/oborskyivitalii/oborskyivitalii/issues/219)) is an
open-spec container with pinned optional OpenCode and Codex CLI runners. Both read
AGENTS.md; `tools/dev/cli.cjs agents` generates the four role prompts as OpenCode
subagents outside the checkout with best-effort permission rules (edits and
delegation denied; shell rules allow git inspection commands and exact repository
node test commands by command text, so they are not a sandbox), and no runner-specific
instruction file is tracked. OpenCode's fresh child sessions count as the `fork_turns="none"` equivalent
only after one recorded verification. A second-vendor pass (`tools/dev/cli.cjs review`
or Codex review on the PR, which its documentation says follows the AGENTS.md Code Review
Rules) supplies extra
findings; it never replaces a required role or approves a merge.

## Keeping this guide current

A PR that changes workflows, reusable actions, harness rules or checks, authored
Repository Intelligence, agent contracts, orchestration or delivery controls
must review the affected sections of this guide. Include substantive corrections
in the same PR. Navigation compares the immutable PR base and head. Protected
[Change admission](../.github/workflows/change-admission.yml) runs the controller
from protected main and repeats the check against the merge-base of main and the
PR head, including its final evidence recheck. The scope covers
additions, removals and both sides of renames. Generated RI refreshes, routine
handoffs, ordinary issue-specific acceptance policies and site content use their
existing checks. The shared [issue #122 acceptance policy](../.github/acceptance/issue-122.json)
is a covered control. Protected admission installs the Markdown parser only for
a covered diff or a guide change.

For each covered diff, run
`python3 tools/check_ri_ci.py guide-scope --base-sha BASE --head-sha HEAD`
against the committed candidate. In
`review/issue-N/workflow-guide-evidence.json`, enter the reported `base_sha`,
`scope_sha256` and `paths`, the affected guide `sections` and the recorded
`reviewer_execution` reference. Set `disposition` to `updated` or `unchanged`.
Use `rationale` to explain what the changes document or why the existing guide
already describes the behavior. A change to the base, covered source or guide
bytes requires a fresh record.

For either decision, record the independent guide review against the exact
candidate. Since issue 221 the committed record itself is the binding: protected
Change admission recomputes the guide scope from the merge-base of main and the
PR head and refuses a record whose `base_sha`, `scope_sha256` or `paths`
differ. The guide record needs no dispatch input or PR-body edit. The owner's own manual
merge of the admitted head is the trust decision for the control change.
Navigation validates the record for either disposition and checks that an
update changes the parsed guide. Reviewers verify that the affected sections
describe the actual behavior, including when a formatting edit changes how
Markdown is parsed. HTML comments and empty structure do not supply content.
Code examples retain their literal text. Use Markdown for guide
markup and inline links. Raw HTML elements and link reference definitions are
rejected. Reviewers judge
whether the affected text, diagrams and examples accurately describe the
change. The protected enforcement becomes active when this guard reaches main. During
the documented [App outage recovery](SITE-STAGING.md#ordered-protection-activation-and-recovery),
the original required Navigation check still runs and the owner verifies the
independent review in the full staging and control review.

## Site architecture

```mermaid
flowchart TD
    Content["Content and catalog"] --> Build["Deterministic site assembler"]
    Templates["Semantic HTML templates"] --> Build
    Runtime["Engine, scenes and assets"] --> Build
    Article["Article sources"] --> Publisher["Build-time publishing tools"]
    Publisher --> Build
    Publisher --> Kits["PDF and platform candidates"]
    Build --> Output["Static output and output lock"]
    Output --> Editions["Staging and production editions"]
```

`site/content/` owns validated page data and the publication catalog.
`site/templates/` owns shared semantic HTML and reusable components.
`site/engine/`, `site/scenes/` and `site/effects/` supply navigation, Canvas
rendering and motion. Complete HTML, native links, anchors, and article text
work without JavaScript. The browser runtime enhances that baseline with
persistent navigation, scene transitions and a shared animation lifecycle.

`site/publications/` owns article manuscripts, metadata and profiles.
`tools/publishing/` validates and adapts those sources at build time for the
reader and separate PDF and platform candidates. `tools/site/` validates inputs,
renders affected outputs and updates the output lock with input dependencies
and hashes. `docs/` is generated public output. The staging and production
controllers prepare their respective editions from verified generation. Research
claims and evidence retain their [upstream repository owners](REPOSITORIES.md).

The local build cache accelerates generation. The compatible content route
requires a separately authenticated baseline, and the release archive freezes
the exact edition the publisher may serve. Each has a different trust boundary.

The split lets a manuscript, catalog record or local figure change within the
existing presentation contract. Template, schema, engine, global asset or
toolchain changes can alter shared behavior across routes and require platform
verification. See the [source and engine contract](../site/README.md) and
[article workflow](ARTICLE-WORKFLOW.md).

## Delivery routes and controls

```mermaid
flowchart TD
    Diff["Complete PR diff against the merge-base with protected main"] --> Output{"Public output equal, no unknown or protected input?"}
    Output -->|Yes, no site path| Repo["Source, navigation and owning checks, staging waived"]
    Output -->|Yes, site path changed| Waived["Selected lane with hosting waived"]
    Waived --> AdmitSite
    Output -->|No| Route{"Protected route selection"}
    Route -->|Repository only| Repo
    Route -->|Compatible content or media| Content["Exact baseline reuse and content gate"]
    Route -->|Platform or fallback| Full["Full website staging gate"]
    Content --> Stable["Verified stable staging"]
    Full --> Stable
    Stable --> AdmitSite["Automatic website change admission"]
    AdmitSite --> MergeSite["Owner's manual merge"]
    MergeSite -->|Explicit release request| Release["Freeze, authorize, publish and verify"]
    MergeSite -->|"Automatic route, when switched on"| Auto["Main restage, planner and owner rights acceptance"]
    Auto -->|"Owner's preview and production Approves"| Release
    Repo --> AdmitRepo["Automatic repository change admission"]
    AdmitRepo --> Main["Owner's manual merge"]
```

| Example | What the route checks and who advances it |
| --- | --- |
| Root agent instructions and eligible navigation metadata | The repository route runs applicable source, navigation/RI and owning checks. Automatic change admission precedes the owner's manual merge. Website builds and staging are inapplicable to this route. A new path under `guides/` can take the full route when the protected classifier has no complete disposition for it. |
| `tools/repository_intelligence.py` plus an existing regular RI test edit, with no other changes | The protected selector can use the [R2 technical repository route](SITE-CHECK-PROFILES.md#r2-execution-selection). It retains affected source tests, security, RI and owning acceptance, and the owner's manual merge of the admitted head. Without the issue 221 comparison, a change to test-selection policy, the Change admission workflow or a lock takes the full route. With it, the Change admission workflow is always an unknown-path row and keeps staging, while paths outside the protected groups, such as delivery selection code, the test registry outside hosted rows, the RI/CI map and dependency locks whose effect the compared build sees, take the repository route when the output is equal; a hosted-test toolchain lock (`tools/quality/toolchain/**`) keeps staging. |
| An article update with a compatible platform | The content/media route authenticates an accepted baseline and relevant history, then uses the same assembler to rebuild affected outputs and prove platform bytes stayed exact. The content gate runs current scanners, checks affected hosted bytes and desktop/mobile reading with JavaScript on and off, and records inherited platform evidence. |
| The same article update with a missing or incompatible baseline | The selector falls back to full assembly and staging. A passing preview supplies neither baseline provenance nor platform acceptance. |
| A shared template or engine change | The full route verifies shared behavior, with bounded browser, failure, navigation and performance cases in staging. Mixed or unknown effects also fall back to this route. |
| This guide and its enforcement | The owning policy, checker and admission workflow change controls. When the PR changes the Change admission workflow it is an unknown-path row and the full route applies: finish current-head checks and staging (automatic for an owner Ready PR, `/stage` as retry). A change only to this guide or its checker, with equal public output, takes the repository route. Change admission follows automatically and the owner's manual merge is the control decision. |

Before advancing, review test impact against the full current diff. A failure
stops advancement. Preserve the first failure and its source, diagnose the
smallest useful scope, then verify the correction. Revalidate evidence if source,
base, policy or artifact identity has changed. The observation workflow describes
status and possible next steps. Change admission runs automatically from
protected main when Site basic checks, Local navigation checks, Issue acceptance
evidence or the staging workflow completes for an owner PR. A manual dispatch
with one PR number is only an owner retry. Admission first builds the public
site at the merge-base and at the PR head in a secretless job and compares the
sorted path and SHA-256 manifests. Equal output with no protected input changed
waives website staging and records both digests and the route row. An unknown
path or workflow, a different, failed or timed-out output, a comparison that
never reaches the issuer, or any change to rights, staging, release, edition or
test-oracle inputs keeps staging on the route the selector chooses (full, or
content for a compatible content change). The output job summary shows both
digests and any build failure; the admission summary starts with one line saying
whether staging was waived or required and why, also when admission is blocked. For a website change, Ready and successful current-head
source, navigation and owning checks precede staging (automatic, or an owner `/stage` retry), with
visual approval where applicable. The dedicated GitHub App issues admission for
the selected source. A PR behind main stays admissible as long as the staging
controller lies between the merge-base and current main. Since issue 221 AC04 a
merge whose output differs from the last staged output is restaged on main
automatically by [Site main restage](../.github/workflows/site-main-restage.yml),
which writes an attested eligibility record ([staging guide](SITE-STAGING.md#main-restage-after-merge-issue-221-ac04)).
After that change merged, the owner turned the `strict` up-to-date rule off and
allowed merge commits only (issue 221 RULESET gate, read back on 12 December 2026). The owner's own manual
merge of the admitted head is the control trust decision; agents never merge or
enable auto-merge, and a merge by anyone else is restaged and that merge commit
never becomes eligible for automatic production. Automatic production then stays
blocked until a manual release moves production past that commit.
When a defect in the staging controller blocks the staging of its own fix, the
owner-approved [emergency route](SITE-STAGING.md#emergency-route-for-a-broken-staging-controller)
(issue 257) is the only way to merge without `Change admission`: the owner adds a
temporary pull-request bypass, merges the reviewed head and removes the bypass,
and the ruleset is read back.
Agents act with the owner's GitHub token, so an agent merge would look like the
owner's own to that check; the owner must accept that residual risk, or name
another control, before the first merge under this rule (issue 221 TRUST gate).

Cloudflare Pages serves immutable PR preview versions and a stable staging alias.
An isolated regression run can produce evidence without updating the alias.
Production uses GitHub Pages at the canonical `.ai` origin. The production
candidate authenticates successful staging and the identical merged source tree,
then freezes the production edition and rights inventory. The authorized
publisher consumes that archive, verifies served routes and bytes, and records the
production identity. When both `SITE_PRODUCTION_AUTO_ENABLED` and
`SITE_PRODUCTION_ENABLED` are on, a successful main restage starts the candidate
planner. When the output differs from an existing production release, the planner
starts the same candidate and publisher automatically. The planner and the owner's
rights-coverage acceptance on issue 7 gate it. The owner's Approve on the
`preview` environment (the candidate's publish job) and then on the
`production` environment are the only manual steps
([automatic production](SITE-PRODUCTION.md#automatic-production-after-an-accepted-merge)).
The complete production diagnostic is available separately.
The [staging controller](SITE-STAGING.md), [check profiles](SITE-CHECK-PROFILES.md),
[content release contract](SITE-CONTENT-RELEASE.md), and [release gates](SITE-RELEASE-GATES.md)
own these details. These are the main workflow entry points.

| Stage | Workflow and responsibility |
| --- | --- |
| PR feedback and acceptance | [Source checks](../.github/workflows/site-checks.yml), [navigation](../.github/workflows/navigation.yml) and [owning acceptance](../.github/workflows/issue-acceptance.yml) report applicable results on the PR source. [Delivery observation](../.github/workflows/delivery-observation.yml) reports obligations and evidence state. |
| Preview and staging | [Site PR preview and staging](../.github/workflows/site-color-review.yml) handles Cloudflare previews and staging. Since issue 221 staging starts automatically when an owner Ready PR's checks finish and the output comparison leaves staging required; `/stage` is an owner retry. Deploys wait on a staging alias lock. It calls the [site release checks](../.github/workflows/site-release-checks.yml) and verifies the matching candidate and gate before promotion. It and [Site main restage](../.github/workflows/site-main-restage.yml) (issue 221 AC04) are the only writers of the staging alias, both behind the same lock; issue 221 retired the old separate staging entry ([retired workflows](../review/issue-221/retired-workflows.md)). |
| Repository admission and merge | [Change admission](../.github/workflows/change-admission.yml) runs from protected main for a specific PR and binds the selected obligations to its current source. [Post-merge verification](../.github/workflows/site-staging-merge.yml) records repository or website identity after merge. |
| Production | [Release candidate](../.github/workflows/site-release-candidate.yml) freezes the authenticated edition. [Authorized production](../.github/workflows/site-production.yml) publishes or rolls back a complete admitted package. Both also start by `workflow_run` on the automatic route, where the owner's Approves on `preview` and `production` are the only manual steps. |

For platform staging, the resolved source runs the complete registered source
profile in eight parallel jobs. The controller binds those native receipts to
the same preflight attempt before it uploads a deployable package. Independent
preflight guards still run on shard failure. The authenticated content route
uses its separate source profile. See [bounded staging regression](SITE-CHECK-PROFILES.md#bounded-staging-regression).

## Evidence from shipped changes

- **Platform first.** [#122](https://github.com/oborskyivitalii/oborskyivitalii/issues/122#issuecomment-6453681483)
  delivered the split and the reader runtime to production. The planned essay in
  PR #79 stayed on its own publication path.
- **Article release.** [#169](https://github.com/oborskyivitalii/oborskyivitalii/issues/169#issuecomment-6770507949)
  traces the [authored SDLC essay](../site/publications/sdlc-out-of-balance/manuscript.en.md) through its
  [frozen R12 edition](../site/publications/sdlc-out-of-balance/editions/sdlc-out-of-balance-en-r12-20261110.json),
  [immutable site release](https://github.com/oborskyivitalii/oborskyivitalii/releases/tag/prod-2026-11-10.1),
  [production run](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/42814230443),
  PDF and prepared distribution editions. The acceptance record links the
  served verification. The
  [site-first sequence](ARTICLE-WORKFLOW.md#site-first-distribution)
  verifies the canonical site edition before external publication and records
  observed external URLs after publication.
- **Rules-only delivery.** [PR #144](https://github.com/oborskyivitalii/oborskyivitalii/pull/144)
  shows ordinary repository delivery. Its [post-merge run](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/40131619768)
  records website work as inapplicable.
- **Repository delivery.** [#189](https://github.com/oborskyivitalii/oborskyivitalii/issues/189)
  made the current navigation map smaller and preserved archived evidence
  byte-for-byte. [Post-merge verification](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/42993357348)
  recorded identical reviewed and merged trees and unchanged public bytes. The
  production ref stayed on the earlier [release](https://github.com/oborskyivitalii/oborskyivitalii/releases/tag/prod-2026-11-10.1).

- **Repository-only delivery.** [PR #192](https://github.com/oborskyivitalii/oborskyivitalii/pull/192#issuecomment-6805331637)
  changed the MEMORY protocol. [Owner admission](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/43194792846)
  and [post-merge verification](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/43195181679)
  recorded the reviewed tree and preservation of site, output and production.
- **Full delivery.** [PR #195](https://github.com/oborskyivitalii/oborskyivitalii/pull/195#issuecomment-6793684977)
  added platform-specific image preparation for LinkedIn and Medium copy-ready
  kits. The exact-head [preview smoke](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/43302694504/job/131478920446)
  passed before [owner-requested stable staging](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/43303498877).
  The separate [Change admission](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/43387929041)
  preceded the [protected merge](https://github.com/oborskyivitalii/oborskyivitalii/commit/59085a352405eb8fb4a565c1308d2c75955a9738).
  [Post-merge verification](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/43388137218)
  recorded the resulting source identity. The [article workflow](ARTICLE-WORKFLOW.md)
  owns image sizing and the author’s separate publication handoff.
