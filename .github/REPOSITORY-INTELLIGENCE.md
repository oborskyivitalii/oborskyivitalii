# Site Repository Intelligence

## Upstream and adapted scope

This adapter follows Uncertainty Architecture's derived projection, source
identity, instruction scope, artifact roles and validation-route pattern. The
current UA source was compared on 2026-10-07 at
[`345c8f50745e5fde1303d0d7952634f7899220c9`](https://github.com/UncertaintyArchitectureGroup/uncertainty-architecture/tree/345c8f50745e5fde1303d0d7952634f7899220c9):
producer v6 / schema v2,
[producer](https://github.com/UncertaintyArchitectureGroup/uncertainty-architecture/blob/345c8f50745e5fde1303d0d7952634f7899220c9/.github/scripts/repository_intelligence.py),
[architecture](https://github.com/UncertaintyArchitectureGroup/uncertainty-architecture/blob/345c8f50745e5fde1303d0d7952634f7899220c9/.github/REPOSITORY-INTELLIGENCE.md)
and [contract](https://github.com/UncertaintyArchitectureGroup/uncertainty-architecture/blob/345c8f50745e5fde1303d0d7952634f7899220c9/.github/policy/repository-intelligence-contract.json).
Exact upstream paths/blob identities are in
[the site config](repository-intelligence-config.json); license and modification
notices are in [RI-NOTICE](../tools/RI-NOTICE.md).

The existing #4 navigation subset was already pinned to that UA revision. #31
adapts the missing site navigation concerns; it does not pretend an upstream
version changed. Site schema v2 is a separate local contract, not UA schema parity.

| UA pattern | Site adaptation |
| --- | --- |
| One projection, consumer views | One source/catalog projection produces agent JSON and a readable repository map. |
| Concern-based owners and artifact roles | Explicit query aliases plus per-path purpose, role and editing owner; history/drafts/derived files remain distinguishable. |
| Instruction discovery | Root and directory-scoped AGENTS are routed for every file/directory. Archived AGENTS.before is evidence, not an instruction surface. |
| Validation companions | Explicit commands/workflows for RI, site source and release tooling; suggestions never claim execution. |
| Deterministic path identity | Every source, code, asset and historical path is listed and scanned within bounds; the committed identity binds paths and catalog metadata, not bytes (issue 226). Generated RI views are verified as outputs. Live PR/deployment state stays outside the projection. |
| Fail-visible fallback | Missing/stale/unknown paths, unsupported input and bounds fail; direct source reading remains available. |

UA's semantic graph, normative metadata/research-register policy, impact
traversal, trusted accepted/proposed Git comparison, checkpoint contracts and
benchmark machinery remain upstream. There is no remote index/cache, new runtime
dependency, measured productivity claim or replacement for #6's cross-repo harness.

## Layers, repository paths and CI companions

This is the architecture map for the local projection and its working protocol.
The checked [ri-ci-map.json](ri-ci-map.json) records concrete paths, test selectors
and exact workflow command arguments. The table explains their responsibility;
the JSON and [coupling validator](../tools/check_ri_ci.py) enforce the routes.

| Layer | Maintained paths and authority | CI companion and what it proves |
| --- | --- | --- |
| Authority and instructions | Root/scoped `AGENTS.md`; [CONTRIBUTING](../CONTRIBUTING.md); [project bootstrap](../PROJECT-BOOTSTRAP.md). Source owners supply meaning; archived guides supply history. | [navigation](workflows/navigation.yml): `NavigationSafetyTests` verifies scope, historical isolation and guide bounds. Issue acceptance tests exercise the documented task/review protocol. |
| Reviewer prompts | [Common launch contract](../agents/reviewers/README.md) and its four detailed role prompts; CONTRIBUTING retains lifecycle and acceptance authority. | Navigation RI regressions exercise common/role aliases and validation companions. Coupling watches `agents/reviewers/*.md` regardless of catalog presence or owner, including added files and base-side removals/renames. These checks cannot establish actual isolated reviewer execution. |
| Intent and acceptance | Live owning issue with stable AC IDs; [issue templates](ISSUE_TEMPLATE/work-item.md), [research intake](ISSUE_TEMPLATE/research-input.md), [PR template](pull_request_template.md), [acceptance protocol](ACCEPTANCE.md), `.github/acceptance/issue-N.json`; `review/issue-N/` files use [one review format](../review/REVIEW-TEMPLATE.md). | [issue-acceptance](workflows/issue-acceptance.yml): `tools/issue_acceptance.py` executes the selected owning issue policy's named assertions at an exact source, maps evidence back to AC IDs and leaves owner/manual/merge criteria pending. Green automated checks alone cannot close an issue. |
| Path catalog | [repository-paths.json](repository-paths.json): every file/directory's purpose, role and editing owner, including root files. | Navigation's `NavigationSafetyTests` checks unknown/missing paths, kinds, purposes and owners. RI `verify` compares the complete outputs against that catalog. |
| Entry, root and guides | [layout contract](repository-layout.json), [maintained guides](../guides/README.md), [archived originals](../review/root-history-20261007/README.md) and provenance manifest. README owns purpose; AGENTS owns rules; bootstrap only routes. | Navigation runs `RootLayoutTests` for bounded entry points, complete dispositions, exact archive identity, active links and current owners. Issue #33 alone selects its frozen public/history snapshot checks; later site work is not frozen to that base. The enduring-suite selector retains every permanent Python module while task modules stay with their owning policy; its regressions run unconditionally in navigation. |
| Test profiles and dispositions | [profile owner](../guides/SITE-CHECK-PROFILES.md), [complete test registry](../tools/quality/test-profiles.json), conservative source selector and distinct staging runner/gate. The registry declares permanent, targeted diagnostic and owning-policy-only task suites. | Navigation unconditionally runs `node --test tests/test-profile-selection.test.cjs tests/staging-gate.test.cjs tests/staging-regression.test.cjs`: cheap inventory/selection and adversarial completeness, identity and staging-versus-production guard fixtures. The coupling validator watches these explicit control families; conditional hosted matrices still need their own actual run evidence. |
| Conditional admission | [Trusted selection, single-PR action, control review and protected recovery](../guides/SITE-STAGING.md#trusted-change-admission-and-repository-delivery), existing quality modules and selected regressions. | Protected-base selection retains source/RI/owning checks without website work for repository deltas; bounded technical controls retain exact-head review/source/Python/security while other controls remain full route. Actual App-bound ruleset transition and no-website merge are external #122 gates, distinct from source tests. |
| Producer and identity | [producer](../tools/repository_intelligence.py), [config](repository-intelligence-config.json), upstream pin and notices; source bytes are data, not automatically accepted meaning. | Navigation's RI regressions exercise path changes, bounds, exclusions, unsafe inputs and config/producer invalidation; RI `verify` establishes deterministic path and catalog freshness, not current file contents. |
| Generated views | [REPOSITORY-MAP](../REPOSITORY-MAP.md) and [agent context](repository-intelligence/agent-context.json), generated from one source projection. | Navigation's `verify` regenerates both and compares them exactly; mutation/missing-output regressions fail. The workflow records checkout/blob/source identity. |
| Lookup and validation routes | Config owner aliases/routes, this architecture and the checked CI map; `query`, `context-for-task` and `inventory` remain navigation. | RI regressions check unresolved queries, aliases, authority boundaries and scoped owners. `check_ri_ci.py verify` resolves declared test selectors and verifies actual unconditional CI command invocation. `RICICouplingTests` checks broken routes, stale mapping and new controls. |
| Continuity | [MEMORY](../MEMORY.md) points at the active owning issues. [CONTRIBUTING](../CONTRIBUTING.md#repository-navigation-and-session-memory) owns when it changes and [config](repository-intelligence-config.json) owns bounds. Detailed prior state remains in issues, PRs and dated review files. | Navigation checks the five active sections, 120 lines, 8,192 UTF-8 bytes and RI freshness. [Issue #188's policy](acceptance/issue-188.json) maps the handoff and lifecycle to independent review of live evidence. |
| GitHub live overlay and CI boundary | Current issues, refs, reviews, checks and deployment records remain outside RI; `.github/workflows/` defines recorded execution routes. Release/source profiles retain their existing owners. | The map watches every workflow definition and maps the acceptance and [site-basic](workflows/site-checks.yml) entrypoints. Exact-source acceptance reports and artifact checks bind local observations; agents must separately retrieve current GitHub/hosting state. |

Worked mappings include accepted [issue #31](acceptance/issue-31.json) and
[issue #33](acceptance/issue-33.json) and test optimization
[issue #35](acceptance/issue-35.json), with their versioned
[layout analysis](../review/issue-33/2026-10-07-analysis.md) and
[test-profile analysis](../review/issue-35/2026-10-07-analysis.md).
The owning live issue selects the applicable policy; these examples do not
perpetually select an active task.
Each later task keeps its own issue/PR links and dated review artifact; do not
create competing task instructions in AGENTS, memory or a second handoff system.

## Reviewing RI changes with CI

The reviewed `event_scope: ready-pr` mapping defers Draft source/RI/acceptance
jobs while preserving unconditional commands for ready PRs and other enabled
events. Its adapter admits only the literal Draft guard and requires the
`ready_for_review` event. Other conditions, optional steps, filters, matrices
and unknown scopes still fail. Deferred job names cannot supply required main
contexts; actual host/settings/merge acceptance remains separate evidence.

Changes to RI interpretation, catalogs, the agent/acceptance protocol or workflow
routes require checking the dependent layer and CI selection in the same PR:

1. For producer/config/bounds changes, review source identity and unsafe-input
   behavior; update behavioral and negative fixtures and the upstream comparison
   when its interpretation changes. For catalog/scope/output changes, exercise
   missing/new paths, owner/instruction routing and output freshness.
2. For issue/review/continuity changes, keep AC IDs linked to the issue intent;
   update the relevant acceptance policy and protocol tests. Distinguish runnable
   assertions from human decisions, merge and release evidence. Review the CI
   workflow's exact source, failure propagation and test selection.
3. Update this table/config routes and `ri-ci-map.json` where dependencies changed.
   New workflows, catalog-owned RI/acceptance controls and declared test-profile/
   stage-gate and reviewer prompt control families require explicit map entries. Review affected checks before running `check_ri_ci.py refresh`; its
   digest records the mapped paths and map interpretation (issue 226), so a
   refresh is needed when the layer-to-check mapping or a mapped path changes,
   not after every content edit.
4. At issue completion review every new/changed test's PR smoke/targeted AC,
   bounded staging, full production or diagnostic assignment. Record duplicate
   removal, obsolete disabled cases, independent failure surfaces and surviving
   routes/owners in the profile registry and owning issue; update validation
   companions. Historical task snapshots stay with their owning policy.
5. Run coupling regressions/verification, then rebuild and verify both RI views.
   Re-run the issue policy on the final committed source before deciding closure;
   put the AC/result/evidence mapping and remaining decisions in the issue/PR.
   Update the actual issue-body AC checkboxes using the acceptance protocol;
   a table or generated report alone does not update live criterion state.

```sh
python3 tools/check_ri_ci.py refresh
python3 tools/check_ri_ci.py verify
python3 -m unittest discover -s tests -p 'test_ri_ci.py'
```

Coupling verification fails for stale source digests, unmapped control files,
missing test selectors or a declared command that is only mentioned, guarded,
optional or absent in the mapped workflow job. The deliberately narrow workflow
reader accepts this repository's explicit YAML job/step/run shape; unsupported
aliases, folded runs or filtered/matrix/dependent-job routes require a reviewed
adapter. Mapped PR triggers cannot filter paths/branches; explicit `types` must
include both `opened` and `synchronize` (the default PR types are admitted).
Mapped-job `needs` is rejected until dependency reachability is supported.
For a clean committed checkout, optional `--base-sha` and `--head-sha` accept only
full immutable commit IDs, require the exact head and report changed controls.
Ordinary verification is path-bound: content edits to a mapped file keep the
map fresh, while a missing or renamed mapped path fails.

The coupling digest excludes generated RI views and its own digest field, so it
does not recurse. `MEMORY.md` and dated review logs remain RI inventory
paths; their format/protocol controls, rather than each checkpoint's contents,
are CI-coupling inputs. CI invocation/freshness evidence is separate from a live
successful GitHub run, independent review, semantic acceptance or publication.

## Complete path catalog and authority

[repository-paths.json](repository-paths.json) is the maintained description
catalog: every repository file and every ancestor directory, including root,
has a kind, purpose, role and editing owner. Root files have individual purposes;
no unknown-path fallback silently classifies new files. Add/remove entries with
path changes. Missing, stale, blank-purpose and dangling-owner entries fail.

The derived [REPOSITORY-MAP](../REPOSITORY-MAP.md) is a current entry bounded to
32,768 UTF-8 bytes: root routes, current areas, configured concern owners, live
instructions, check entrypoints and retrieval recipes. It omits exhaustive history.
[agent-context.json](repository-intelligence/agent-context.json) adds the path
identity, discovered instructions, configured owner aliases and validation routes.
Both are generated from the same projection; do not edit either by hand.

Roles describe navigation: source/configuration, guide, validator/test/workflow,
generated rendition, history, draft, license and memory. The owning issue and
source remain authoritative; an index entry does not grant scientific, rights,
merge or deployment acceptance. This repository has no source/glossary registry
configured; it does not invent local copies of UA/Subprime research status.

## Agent route

The canonical [independent quality-agent protocol](../CONTRIBUTING.md#independent-quality-agents)
defines separately launched requirements/acceptance, code review, white-box QA and
exploratory/interaction QA. Bilingual owner aliases and validation companions route
each role to its detailed prompt and the common launch contract, alongside the
retained CONTRIBUTING lifecycle protocol, acceptance, review template and existing test
allocation owner. Role executions and original conclusions belong to the owning
issue's review artifact; this derived projection cannot launch an agent or establish
that it ran. Test design follows risk/AC → scenario/oracle → suite/profile/workflow
→ source-bound result, with explicit manual/unobserved dispositions.

The permanent RI regression exercises actual role lookups and context routes in
the existing navigation job. Coupling checks bind the protocol/config/test bytes
and existing workflow invocation. These prove discoverability and mechanical
freshness, not requirement quality, substantive QA, reviewer independence or
acceptance. Each of those remains an actual separately recorded role execution.

Use the T0–T4 routes in [AGENTS](../AGENTS.md) after its common intake. Mixed
work uses the union of applicable owners; missing or uncertain classifications
require source inspection. Routing reduces repeated reading, never source identity,
acceptance checks or existing bounds. Structural assertions and permanent guard
negatives cannot establish semantic preservation or live maintainer decisions.

Start with root/scoped AGENTS and an owning issue; read MEMORY as a dated hint
and revalidate live facts. Known exact owners can be read directly. Prefer explicit `--scope current` for
routine CLI work. With a local runtime, verify before querying. Reuse that verified surface while source state
is unchanged; inspect the full inventory before proposing a competing owner.

```sh
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json build
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json verify
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json query 'ішью' --scope current
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json context-for-task 'session memory' --scope current
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json inventory
python3 -m unittest discover -s tests -p 'test_repository_intelligence.py'
```

A connector-only agent may read the committed map/JSON at a known ref, but must
not claim local verification or CLI execution. Match CI's verified checkout/blob
record (`source_dirty: false`) to that source when relying on freshness; missing or unavailable evidence
requires direct-source fallback. PR checks can run on a synthetic merge, so a run
attached to a head does not prove raw-head JSON freshness. Inspect current issue,
PR, review, checks and deployment state through GitHub separately.

Queries return explainable candidates, including historical matches with their
roles; they do not select authority. Read their sources. A lexical miss or an
untranslated Ukrainian phrase does not establish absence; retry a source-grounded
label/path or use direct search. Validation routes suggest checks, not results.

## Identity, bounds and verification

All non-cache repository files are represented, including untracked additions
so they cannot be forgotten. A Git checkout additionally rejects tracked paths
hidden by exclusions, missing files, symlinks, submodules or unsupported modes.
Local ignored build/cache packages are excluded; exclusions are explicit in the
producer. Empty/untracked directories do not become repository artifacts.

Since issue 226 the committed views bind the path inventory and catalog
metadata, not file contents: `source_identity` lists each path with a `tracked`
or `derived` mode and digests that list (`sha256-path-inventory-v1`). Editing a
file's bytes keeps both views fresh, except a change to a Markdown file's first
`#` title or to a configured glossary heading or registry row, which the views
project; adding, removing or renaming a path, or a
catalog, config or producer change, makes them stale. Read the owning source for
current bytes. The scan still reads every input to enforce the bounds, and a
tracked `review/` file that Git stores without text conversion (issue 224) is
measured through its index blob rather than streamed. Bounds: 5000
files, 32 MB per scanned file, 265 MB total. Parsed navigation text remains bounded at 2 MB per
file / 50 MB total. These site-specific streaming bounds admit the existing large
review bundles without loading/parsing them as policy or silently dropping them.
Unsafe paths, symlinks, unsupported source tables or bounds fail visibly.

The two RI outputs use `derived` identity records to avoid recursive hashing;
`verify` compares exact regenerated UTF-8 bytes (including final LF) of JSON/map,
rejecting whitespace-only edits and CRLF changes as well as semantic mutation. Config, catalog,
producer and path changes invalidate freshness; other content edits do not,
except Markdown `#` titles and configured glossary/registry entries. Root AGENTS is bounded to 100 lines and
MEMORY to 120 with required sections. Ordinary reviewed local/CI execution is
implementation evidence, not a target-owned candidate security comparison.

Upgrade in an owning issue/PR: compare pinned upstream producer, contract and
architecture; document selected/omitted capabilities and retain notices; update
identities, meaningful negative tests, catalog and both outputs; run verification
and review the full diff. Never blindly copy the UA graph/CI or change research
meaning through a tooling upgrade.


## Scoped retrieval contract

Unqualified `query`, `inventory` and the `lookup(surface, query)` API preserve
complete legacy results. `context-for-task` additionally fixes directory-only
instruction/check routing, including descendant instruction scopes. No full
stored inventory or source digest is filtered. Every retrieval CLI still calls
full `verify`; this change makes context smaller, not verification faster.

Any of `--scope`, `--prefix`, `--limit` or `--cursor` opts into paged retrieval.
Omitted scope in that mode means `all`. `current` excludes artifact/directory
roles history/draft/generated; `history` includes history/draft; `all` includes
every role, including generated renditions. Classification is per row and never
inferred from dates or used to prune the complete scan. Canonical editing owners
and applicable instructions/check metadata remain available across role boundaries.

`--prefix PATH` selects an exact file/directory or its component-boundary subtree;
it does not select similarly named siblings. Trailing slashes normalize away,
`.` means root, and empty/absolute/traversal/empty-component paths are refused.
For exact retrieval without lexical matching use `inventory --prefix PATH`.
A no-hit inventory is an explicitly empty page; a lexical query miss retains
`unresolved-use-direct-search` and is never evidence of absence.

Scoped lists order hits by `(kind,path)`, directories before files, and default
to20 hits with an integer `--limit` from1 to100. `pagination` reports offset,
returned/total/remaining, limit, request_fingerprint and next_cursor; top-level
source_digest identifies the complete verified projection. Repeat the same
command/filters with `--cursor OFFSET:FINGERPRINT` from next_cursor. Fingerprints
bind command, normalized casefolded query, scope, normalized exact prefix, limit
and source digest. Malformed/negative/past-end positions and changed requests or
sources fail visibly. An exact end position returns an empty last page. Cursors
are continuation positions, not signed capabilities or stored sessions.

Pagination affects only the file/artifact/directory hit arrays. Editing owners,
explicit owner candidates, source/term metadata and all applicable instructions
and validation routes are computed for the complete matched set before paging.
Directory context includes descendant rows and their canonical editing owners,
including owner-side instructions/checks outside the matched directory.
Configured validation-route prefixes retain their lexical file-family semantics;
only the user path filter uses component boundaries.

`response_bytes` measures the complete printed UTF-8 JSON including metadata and
final LF. It is not a whole-payload byte cap. Above65,536 bytes, response_advisory
recommends narrowing or reading direct owners; no mandatory metadata is dropped.
Even a one-hit page may be large for broad directory/owner requests. Short-map
connector journeys can read owner links directly without downloading full JSON;
no local verification claim is permitted without actual execution/evidence.

Examples (from repository root):

```sh
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json inventory --scope current --prefix site/engine --limit 20
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json inventory --scope history --prefix review/issue-189
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json query 'docs/writing.html' --scope all
python3 tools/repository_intelligence.py --config .github/repository-intelligence-config.json capacity
```

An exact loose AGENTS.md is a live-name instruction surface, not an archive
marker. If its own catalog role or an ancestor directory is history/draft/generated,
build/verify refuses it. Preserve old instructions under an inert name such as
AGENTS.before.md or as an unchanged archive member; role labels cannot silently
activate or suppress live instruction discovery.

## Capacity diagnostics

`capacity` performs the same admitted path walk and tracked-file/mode checks,
with sizes and a one-byte accessibility read per input. It does not hash full
contents, parse policy text, validate catalog coverage or verify generated views.
The result labels these limits explicitly; it is never a freshness certificate.
Traversal/read errors, unsafe/symlink/unsupported inputs and missing tracked files
fail visibly, without an inventory-complete report. Missing derived outputs are
listed with null bytes, not silently treated as present.

The complete metadata walk also runs on over-limit inventories: metrics report
used/limit/margin for all five original bounds, maxima, top10 contributors,
separate derived-output sizes and explicit hard_limit_violations. Exit0 means
metadata within those bounds only; exit1 plus JSON diagnoses a hard-limit breach.
Ordinary build/verify still reject over-limit inputs. No cap is increased and
neither derived output is counted as hash input. Hash headroom below10,000,000
bytes adds an advisory, without creating another hard CI gate. Complete Git
tracked-storage accounting remains distinct from these working-tree input totals.
Git-blob identified review evidence (issue224) is reported separately as
blob_identified_files and blob_identified_bytes. It counts toward files,
hash_file_bytes and largest_hash_input, because the per-file bound still
applies, but not toward hash_total_bytes or top_hash_inputs, which list
content-hashed inputs only.
