# Contributing

This repository owns personal publications and distribution. Start with [AGENTS](AGENTS.md);
read [repository ownership](guides/REPOSITORIES.md) before coordinated edits.

## Issue intake and durable intent

Use an owning issue for every substantive research, publication, repository or tooling
task, including mechanical fixes. Find/create it before implementation; reuse existing
ownership. Triage incomplete contributor issues with a comment, not a duplicate or
replacement of their original message. Issues own intent; PRs/commits own execution.

A maintainer-provided issue and its active PR stay bound across planning, implementation,
fixes and model handoffs. Technical phases, larger diffs or another model do not create
another owner. Append overlapping instructions as dated scope decisions; create another
issue only on the maintainer's explicit request. For authorized consolidation, transfer
original ACs, accepted evidence and open gates before closing the former owner as
superseded. Link merged PRs as delivery history; continue execution in one active PR.

When asked to create an issue, recover the request and clarify outcome, reason, boundaries
and acceptance. Ask about unclear material choices before asserting agreement or starting
dependent implementation. Preserve the original request and label provisional assumptions
and open questions. Continue independent inspection/reversible preparation; do not ask
again about routine work or decisions already authorized.

Before creating an implementation PR or implementing, record:

- **Original intent:** problem/question, reason, initial request and public source or decision.
- **Owner and type:** research/publication/repository task, owning paths, ref and relevant IDs.
- **Scope:** outcome, exclusions, dependencies and unresolved choices.
- **Acceptance:** stable `AC01`, `AC02`, … IDs, observable pass conditions and required decisions.
- **Plan:** next step, linked PRs and full issue URLs for cross-repository work.

For high-risk work that sets or changes ACs, obtain a separate requirements review
(see [independent quality agents](#independent-quality-agents)) before dependent
implementation. Resolve material ambiguity against the original request; continue independent
inspection/preparation while a dependent decision remains open.

Compare execution with intent before editing, during review and before closure. Correct
divergence or append the maintainer's dated change with reason/decision reference; never
rewrite intent to excuse results. Issues do not replace canonical registries or decisions.

### Research-input report before integration

For new reports, expert discussion, hypotheses, test data, changed sources or material
critique, inspect the original input and all plausibly affected research/source uses.
Before substantive claim, protocol or framework edits, record a bounded issue report or
linked review artifact. Safe acquisition, inventory and provisional review may proceed.

The report contains:

1. Exact input/version, access limits and public/private provenance.
2. Methods/findings/limits, separate from repository interpretation.
3. Existing source/research IDs, corroboration/conflicts and complete searched use/impact
   scope, including a reasoned no-change result.
4. Affected claims/numbers/diagrams/maps/protocols/publications/framework owners, paths and treatment.
5. Recommendation: include, exclude, narrow, defer or request evidence.
6. Proposed ACs, open decisions and maintainer-review request.

Wait for required substantive-integration decisions; cite existing explicit authorization
for that exact treatment instead of asking again. Silence/time is not approval. Preserve
private correspondence boundaries; link public evidence or a bounded authorized summary.

### Implementation, review and closure

Before code/template/style/config changes follow [CODE-STYLE.md](guides/CODE-STYLE.md).
Include a style AC/subcondition and matching PR mapping: applicable rule IDs, owner paths,
bounded guard, relevant checks, review of unautomated rules and exact owned exceptions.
Guard success does not establish full architecture, formatting or performance compliance.

1. Give the PR one complete local `Refs #N` or full local issue URL line for policy selection;
   list other issues as dependencies. Every implementation commit, including final squash,
   cites `Refs #N`; cross-repository references use full URLs. Link the PR and exact commits
   from the issue as soon as available; refresh after rebase/squash. Prefer non-closing
   references while review/deployment/publication/sibling work remains; merging code alone
   does not justify `Closes`/`Fixes`.
2. Follow accepted scope and existing review, synchronization, validation and source/research
   procedures. Keep substantive PRs Draft during iteration and apply the
   [risk-proportional independent review](#independent-quality-agents).
3. Run the mapped checks and reconcile human/live gates through
   [ACCEPTANCE.md](.github/ACCEPTANCE.md), including session-end issue checkbox updates.
4. Before readiness fetch current issue/PR/commits/reviews/CI and match evidence to the exact
   source. Report `AC | check | result | source/run | remaining decision`; link PR/CI logs.
   Tick only whole criteria with all checks/gates verified; clear invalidated ticks.
5. Summarize original intent versus outcome in both issue and PR: exact merged ref/edition,
   acceptance/review/decision evidence, deviations, remaining and cross-repository work.
   Separate merged commit from tested head; state `not merged`/`not deployed` when true.
6. Close completed only after accepted work is merged, checked and all applicable gates pass.
   Rejection/duplication/supersession/deferral needs explicit disposition and surviving links,
   never an implementation-complete claim. Keep umbrella issues open for required dependencies.

Draft, implemented, merged, reviewed, staged, published and deployed remain separate.
Green CI/issue closure cannot change scientific/source-verification state. Merge,
production activation, domain/DNS and public release retain their maintainer decisions.
The owner's own manual merge of the exact admitted head is the control trust
decision: agents never merge, enable auto-merge, bypass a ruleset, or approve, reject or
review pending deployments, and the postmerge identity check fails any other merge.
Agents act with the owner's GitHub token, so a merge or deployment approval an
agent made with it would look like the owner's own; the postmerge check and the
environment cannot tell them apart. The owner must accept that residual risk,
or name another control, in their own words before the first merge under this rule
(issue 221 TRUST gate).

### Archive completed production work

After verified production delivery, record the exact source, release/run and
served verification in the owning issue/PR. Then inventory completed transient
review exports and remove redundant loose copies through a normal reviewed
maintenance PR. Reuse an existing archive when it contains the exact originals;
otherwise create a lossless archive with a path/size/SHA256 manifest. Extract and
compare every original before removing its loose copy. Keep useful original-path
locators with archive/member, original digest/size and an extraction command.

Preserve raw failures, first reviewer results and their actual status. Historical
manifests continue describing original bytes; locators must identify themselves.
Do not archive active authoring inputs, unfinished work, executable fixtures or
required public/rights/rollback resources merely because an issue is closed or a
PR merged. Production eligibility needs actual delivery or documented supersession.
Keep unresolved exceptions with their owner. Update path ownership and RI/CI,
verify recovery and the complete RI inventory, and record before/after bytes and
remaining headroom under the existing limits. Use the trusted route selected for
the complete maintenance diff; archive cleanup never authorizes host deletion,
Git-history rewriting or a release-gate exemption.

### Review test impact before advancing

Before marking Ready, requesting a new workflow stage, promoting or handing off
an implementation, review the complete current PR delta against its verified
base and the intended behavior. Follow the [test-impact allocation](guides/SITE-CHECK-PROFILES.md#test-impact-review-before-advancement).
Do this before expensive execution, rather than discovering stale expectations
one failed campaign at a time. Automatic PR feedback may already be running;
it does not replace this review or authorize advancement.

Record the base/head (or prepared byte manifest), affected behavior and dependency
owners, applicable source/hosted/staging/production-admission checks, independent
contract/oracle and each test disposition in the existing owning review artifact.
Inspect both endpoints of deletions/renames and producer/consumer, fixture,
selection, environment and evidence-format changes. Retain justified unchanged
checks, historical fixtures and diagnostics with their reasons. Update obsolete
expectations and missing coverage against accepted intent before advancing;
never rewrite tests merely to match implementation or weaken refusal cases,
budgets, scanners or release gates. Resolve ambiguous intended behavior first.

Run the cheap affected checks before expensive staging, then retain all required
current-source native and hosted gates. Missing required updates or unresolved
blocking findings stop advancement. Refresh affected allocations when base/head,
behavior, dependencies, oracle or selection changes; verify unchanged evidence
identities instead of repeating an unaffected audit. Keep failed results and
actual execution separate from plans and review. This is part of the existing
four-role protocol, not another pipeline or a mandatory new test for every edit.

### Run all source tests with one command

`node tools/test.cjs` runs every permanent source test on Node 24.19.0, the version
`site-checks.yml` pins. It first installs the locked Node toolchains and, when it is
missing, the locked Python venv, so a clean checkout needs no manual setup. It then runs the baseline suites, all
other permanent JavaScript modules in the eight CI shards and the enduring Python suites,
and prints which step failed. It does not replace hosted, staging or acceptance checks.

### Diagnose failures before changing or rerunning

Apply this flow after any failed test, check or campaign, including infrastructure
and timeout failures. Retry controls and runbooks describe mechanics; they do not
authorize another attempt or a speculative fix.

1. Stop advancement and preserve the first failure: exact source/tree and dirty
   state, command/selector, environment, run/attempt, raw logs/artifacts, exit/signal,
   elapsed time, limits and complete or partial test accounting. Retain later
   failures separately; an eventual pass never erases them.
2. Inspect what failed and where: assertion/behavior, collection/setup, tool or
   environment, deadline/resources, or evidence/reporting. Check actual inputs,
   affected owners and comparison evidence before assigning a cause. Partial
   output, emitted passes and missing final accounting cannot establish success.
3. In the existing owning issue/review, distinguish observed facts, supported
   explanations, open hypotheses and unknowns. State the question to resolve;
   identify what observation would support or contradict each candidate cause.
4. Choose the smallest bounded diagnostic action that answers that question.
   Reuse retained evidence first; record scope, instrumentation/comparison,
   expected evidence and a stopping condition before new execution. A targeted
   diagnostic run needs a stated information gain and supplies no full acceptance.
5. Do not rerun an unchanged failed campaign, retry until green or patch by guess.
   If the cause is unresolved, continue diagnosis. Propose a fix only with evidence
   linking it to the failure, expected behavior/resource effect and preservation
   checks. Implement within authorized scope and obtain the applicable review.
6. Verify the resulting correction in the affected scope, then run required
   acceptance on the exact candidate. Record what changed and why verification
   is informative. Preserve scenarios, refusals, limits and gates; documentation
   or receipt-only changes cannot reset a failed source's eligibility.

## Acceptance criteria and session evidence

[ACCEPTANCE.md](.github/ACCEPTANCE.md) owns schema, runner, exact-source evidence and checkbox
rules. Give issue criteria stable headings such as `### AC01 — Exact snapshot identity` and
observable checkbox conditions before implementation. Preserve IDs/intent; append dated
scope decisions; never renumber or weaken criteria to fit convenient results. Map every AC
in `.github/acceptance/issue-N.json` to named reproducible checks, workflows and explicit
human gates; this does not replace intent. Define checks early; finish/refresh before handoff.
Tests exercise promised outcomes and meaningful failures; existence/keywords prove structure
only. Missing/partial/skipped/failed/unmapped/stale/wrong-source/pending is never a pass.
Update actual issue checkboxes alongside evidence; tables alone are insufficient.

## Review, analysis and model handoff

### Independent quality agents

Review is proportional to risk. Classify the full base-to-head change; mixed changes
take the highest class that applies, and an unclear classification counts as high.
A PR cannot lower its own class by editing this policy or by calling a diff small.

| Risk class | Affected scope | Independent review |
| --- | --- | --- |
| High | Trust, delivery, routing, rights, production, acceptance rules, cross-page runtime or recovery guards | Required before Ready. One fresh reviewer by default; all four roles only by explicit maintainer or issue decision |
| Medium | Engine code, templates, styles, build or publishing tools, tests and their oracles | One fresh reviewer before Ready |
| Low | T0 content on an existing template, guide prose that changes no rule, copy, metadata, deterministic regeneration | No reviewer subagent. Build checks and the author's approval are enough |

A fresh reviewer is a separate subagent that did not author the change. Launch it with
explicit `fork_turns="none"` or a verified equivalent, give it the issue and ACs, the
applicable instructions, the base and candidate identities and the actual diff, and do
not pass it the author's conversation or earlier verdicts.
[agents/reviewers/README.md](agents/reviewers/README.md) owns the launch contract.
The parent-mediated adapter in `tools/orchestration/reviewer-admission.cjs` follows
these classes: one fitting role per medium- or high-risk surface, none for a low-risk
one, and all four only when the owning issue names them.
Choose the role prompt that fits the risk:

| Independent role | Canonical detailed prompt |
| --- | --- |
| Requirements & Acceptance | [requirements-acceptance.md](agents/reviewers/requirements-acceptance.md) |
| Code / changed artifact | [code-review.md](agents/reviewers/code-review.md) |
| White-box QA | [white-box-qa.md](agents/reviewers/white-box-qa.md) |
| Exploratory / Interaction QA | [exploratory-interaction-qa.md](agents/reviewers/exploratory-interaction-qa.md) |

Use Requirements when intent, ACs or test oracles change; Code for implementation;
White-box for tests and generators; Exploratory for visible behaviour on a real preview.

Post the reviewer's result as a PR comment or summary: what it examined, findings with
severity and location, and how each was resolved. Blocking findings prevent Ready; a
fresh reviewer rechecks substantive corrections. Add a `review/issue-N/` file only for a
decision that must outlive the merge. Self-review, green tests or a different model name
are not independent review. If a reviewer is unavailable, say so; that gap blocks Ready
for high and medium changes. Human, editorial, rights, device, merge and release
decisions stay separate from agent review.

### Independent review after every iteration

Superseded on 2 December 2026 by the risk classes in
[independent quality agents](#independent-quality-agents) (issue 226). An iteration of a
low-risk change needs no reviewer subagent; medium and high changes need one before
Ready, not after every internal step. Receipts, digest bindings of review evidence and
"rebind" commits are no longer required for low and medium changes.

## Repository navigation and session memory

AGENTS.md is the router (at most 100 lines). MEMORY.md is only a pointer to the active
owning issues, kept in the five sections the RI guard expects (`## Snapshot`,
`## Decisions`, `## Open work`, `## Next session`, `## Maintenance`), within 120 lines
and 8,192 bytes. Update it only when the set of active issues changes. Work state,
checkpoints and decisions live in the owning issue and PR; secrets and private
correspondence never enter the repository.

Every file and directory needs a purpose, role and owner in
[the path catalog](.github/repository-paths.json); add or remove entries with path
changes. After path, catalog, RI config or Markdown title changes, rebuild and verify RI under the
[RI contract](.github/REPOSITORY-INTELLIGENCE.md), and keep the
[RI/CI map](.github/ri-ci-map.json) current when RI changes. Canonical sources, live
issues and Git/GitHub prevail over searchable history.

## Publication and licensing checks

Preserve published editions, identities, URLs and third-party credits; visually inspect
HTML/PDF/deck exports against accepted editions. Keep drafts separate; link upstream owners.
Conceptual corrections need their own reviewed issue/PR. [Rights #7](https://github.com/oborskyivitalii/oborskyivitalii/issues/7)
owns the selected [licensing map](LICENSING.md) and per-edition rights acceptance.
Original engineering, including site CSS/templates/rendering, is Apache-2.0;
original editorial text and non-brand diagrams are CC BY 4.0. Preserve portrait,
identity, third-party, historical-edition and upstream exceptions and notices.
Before contributing, identify the contribution's scope and its applicable
license; preserve provenance and do not submit material you cannot authorize.
Code contributions follow [LICENSE-CODE.md](LICENSE-CODE.md), original editorial
contributions follow [LICENSE-CONTENT.md](LICENSE-CONTENT.md), and separately
licensed imports retain their own terms. Disclose a different proposed license
before integration so the maintainer can review compatibility and attribution.
Local navigation/freshness checks do not grant publishing/deployment approval.
