# Exploratory / Interaction QA: PR 239 (issue 221 AC04 part 1)

Role: Exploratory / Interaction QA (agents/reviewers/exploratory-interaction-qa.md). Nonauthor, read-only.
Candidate: branch work/issue-221-iteration3, HEAD 39d86fc19d86b86beb836c22dada2ab2f4842f34. Scope: `git diff 938184e4..HEAD` (22 files, +189/-1315).
Environment: Linux container, local clone, `gh api` REST through the agent proxy (GraphQL and gh porcelain unavailable; the Actions variables endpoint returned 403). No browser and no iPad, so the GitHub web UI was inferred from REST data, not looked at directly.
Date: 2026-12-01. No commits, pushes, comments, dispatches or setting changes were made. No worktree was created.

## Charter

Take the owner's view (iPad, GitHub web UI) of what changes after merge:
1. Actions tab: what the workflow list and Run workflow buttons look like.
2. Owner-facing docs (guides/, docs/, README.md, REPOSITORY-MAP.md, AGENTS.md, CONTRIBUTING.md, .github/ISSUE_TEMPLATE): any instruction that still tells the owner to run a deleted workflow or set a dispatch input or variable it used.
3. Site basic checks manual dispatch without its staging job: inputs, jobs, downstream workflow_run consumers.
4. Live CI state of the PR head on GitHub.
5. Using review/issue-221/retired-workflows.md to restore a probe: links, accuracy, and whether a restore would actually work.

## Actions and observations

| # | Action | Expected | Observed |
|---|---|---|---|
| A1 | `gh api .../commits/39d86fc1/check-runs`, `/status`, `/actions/runs?head_sha=` | Site basic checks, navigation and acceptance runs on the head | **0 check runs, 0 statuses, 0 workflow runs.** The PR is `draft: true` with `mergeable_state: dirty` |
| A2 | `git fetch origin main`, `git merge-tree origin/main HEAD` | Merges cleanly | main moved to b9554b0a (PR #238, issue 237). **Content conflicts in `.github/repository-intelligence/agent-context.json` and `.github/ri-ci-map.json`.** When a PR has a conflict, GitHub creates no merge ref and pull_request workflows do not start, which matches the 0 runs |
| A3 | `gh api .../actions/workflows` | — | GitHub lists 44 workflows, all `active`. That includes about 20 whose files are already gone from main (`pr170-*`, `pmday-*`, `home-lcp-remote`, `issue106-*`, and others; for example `pr170-r4-import-once.yml` has 1 historical run and no file on main). The six retired workflows are listed too, `site-staging.yml` among them with 0 runs of its own |
| A4 | grep for the deleted names, `SITE_STAGING_ENABLED`, "staging entry", "manual staging" and `candidate_sha` in owner-facing docs | Nothing tells the owner to run a deleted workflow | No instruction to run a deleted workflow or use one of its inputs. The remaining mentions are the new retirement notes (BROWSER-ARCHIVES, REPOSITORY-WORKFLOW) and frozen historical records under review/. One item is now dead: guides/SITE-STAGING.md:539 still lists "Legacy `SITE_STAGING_ENABLED` — absent or `false`" as a one-time owner setting, but nothing reads that variable any more (grep of .github, tools, tests finds no match) |
| A5 | Read site-checks.yml (inputs, jobs, `if:` conditions) | Manual dispatch still makes sense | Input `candidate_sha` (required, string, "Exact commit to check (manual run)"). The jobs are `source_shards` and then `checks`, and both run for a dispatch. The `checks` job enforces a 40-hex SHA, but only after the 8 shards have run; shards use `--profile staging`. Nothing is deployed any more. Result: a manual run is now a check-only run of any exact commit, and its result means nothing for staging. The `checks` job still exports five outputs (`artifact_id`, `public_digest`, ...) that only the deleted job used. It is a cosmetic leftover with no effect for the owner |
| A6 | Downstream consumers of Site basic checks | No consumer depended on the staging job | `site-color-review.yml` and `change-admission.yml` start on workflow_run of "Site basic checks". This PR does not change either one. A dispatch run has no PR, so those consumers behave as before. No workflow used `workflow_call` on site-checks |
| A7 | `gh api .../rulesets/24568553` | Matches the new SITE-STAGING "Current state" paragraph | Matches: `checks`, `Local navigation and RI freshness`, `Owning issue deterministic acceptance mapping` (15368), `Change admission` (5453173), strict true |
| A8 | Opened every run link in retired-workflows.md (`actions/runs/<id> --jq name,path,head_sha`) | Each run belongs to the named workflow and is its latest | All 5 runs resolve and have the right `.path`. A per-workflow runs list confirms each one is the newest run. cause-fix 37505225237 is **cancelled**; its newest successful run is 37498536525. The other four succeeded |
| A9 | Checked the "Last version" commits 967c06ba and 3c532d2f on GitHub (`commits/`, `contents?ref=`) and compared blobs locally | The file at that commit equals the deleted file | Both commits exist on GitHub. All six blobs equal the base 938184e4 blobs, so the links show exactly the deleted bytes |
| A10 | Walked a restore: checked every tools/tests/review path each retired workflow references at HEAD | A restore works as the record says ("restore the file from its commit in a new PR") | Every referenced script still exists. But a restored file would **fail two permanent tests**. `tests/test_issue221_acceptance.py::test_retired_workflows` asserts each file is absent. `tests/test_browser_archives.py` requires the observed consumers to equal `CONSUMERS` exactly, and the BROWSER-ARCHIVES table and counts guard the same mapping. The path catalog (`.github/repository-paths.json`) and the RI/CI map entries were also removed. The record mentions none of this |
| A11 | Read the PR body | — | It links the record through `../blob/work/issue-221-iteration3/...`. That link breaks once the branch is deleted after merge (minor). The CI cell says "CI pending", which agrees with A1 (no CI) but does not say why |

## Verdict

**Changes required.** The content is mostly right from the owner's side. But the PR cannot get CI and cannot merge as it stands (F1). The restore guidance, the one tool this PR gives someone who wants a probe back, is incomplete (F2).

## Findings

1. **High: the PR conflicts with main, so no CI runs.** Source: mergeable_state `dirty`. A merge-tree run shows conflicts in `.github/repository-intelligence/agent-context.json` and `.github/ri-ci-map.json` after #238 (b9554b0a). Mechanism: GitHub does not start pull_request workflows while a PR has a merge conflict. The head therefore has 0 check runs, and the required `checks`, navigation, acceptance and Change admission results can never appear. On the iPad the owner sees "This branch has conflicts that must be resolved" and an empty checks list. Affected: AC04 evidence, merge. Fix: rebase on current main, regenerate both generated files (RI and RI/CI map) rather than hand-merging them, refresh the `scope_sha256` and base in workflow-guide-evidence.json if the scope changes, then mark Ready and confirm the check runs appear on the new head.
2. **Medium: retired-workflows.md says "restore the file from its commit in a new PR", which is not enough.** Mechanism: a restored file fails `test_retired_workflows`, which asserts the file is absent, and `test_browser_archives`, which requires an exact consumer map. It also needs the BROWSER-ARCHIVES table and counts, the repository-paths and RI/CI map entries, and test-profile inputs. A restorer who follows the record gets red checks with no explanation. Fix: add one short paragraph listing what to restore alongside the file: remove the name from the `retired` tuple in tests/test_issue221_acceptance.py and the staging.test.cjs list, re-add its `CONSUMERS` row in tests/test_browser_archives.py and the BROWSER-ARCHIVES row and counts, the path-catalog entry, and RI refresh. Or link the diff of this PR as the reverse recipe.
3. **Low: the cause-fix "Last run" is a cancelled run and the table does not say so.** Someone who wants the last evidence the probe produced would open a cancelled run. Fix: add the result to the column ("cancelled; last success 37498536525"), or add a Last successful run column.
4. **Low: the Actions tab list will not get shorter.** GitHub keeps listing deleted workflows that have run history (A3: about 20 files deleted earlier still show as active entries). After merge the owner will still see "Browser gate causal diagnostic", "Site navigation diagnostic" and the others, without a Run workflow button, and may think the retirement failed. Fix: add one sentence to retired-workflows.md (or the PR body) saying the names stay in the Actions list with their runs, and can be hidden only by deleting their runs, which is optional and not required.
5. **Low: guides/SITE-STAGING.md:539 still lists the legacy `SITE_STAGING_ENABLED` variable as a one-time owner setting.** Nothing reads it now. Fix: say it is no longer read and the owner may delete the repository variable. I could not check whether it exists (variables API 403).
6. **Informational: Site basic checks keeps five unused job outputs** (`artifact_id`, `artifact_upload_digest`, `public_digest`, `gate_artifact_id`, `gate_upload_digest`) and the dispatch path still uses `--profile staging` naming. Behaviour is fine: a manual run is check-only. Removing the outputs is optional cleanup. Before that, confirm nothing reads them via the run API (I found no consumer).
7. **Informational: the PR body links the record through the branch name**, which breaks after the branch is deleted. Fix: link the record on main after merge, or use a commit permalink.

## Journeys examined with no finding

- The owner-facing guides, README, REPOSITORY-MAP, AGENTS, CONTRIBUTING and ISSUE_TEMPLATE give no instruction to run a deleted workflow or use one of its inputs.
- The REPOSITORY-WORKFLOW "Preview and staging" row now names site-color-review as the only staging writer and links the record correctly. The relative path resolves.
- The SITE-STAGING "Current state" paragraph matches the live ruleset (A7).
- The manual dispatch of Site basic checks is coherent without staging (A5, A6).
- Every run link and version link in the record resolves to the right workflow and exact bytes (A8, A9).

## Proposed regressions (not executed)

- F2: a test or a short doc check that the record states the restore steps, owned by test_issue221_acceptance. Optional.

## Limits

- I did not look at the GitHub web UI on an iPad or in a browser. The Actions list and conflict banner come from REST data plus known GitHub behaviour.
- I could not read Actions variables (403), so I do not know whether `SITE_STAGING_ENABLED` exists.
- I ran no tests and dispatched no workflow. The PR body's local test claims were not re-checked; that belongs to White-box QA.
- No peer verdicts or author conversation were consulted.
