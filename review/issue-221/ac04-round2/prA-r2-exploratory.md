# PR 239 (issue 221 AC04 part 1): Exploratory / Interaction QA, round 2

Head `9d2d4dee068b8ac89b5a3cfb470482d0f7ec5226`, scope `git diff b9554b0a..HEAD` (23 files).
Reviewer: independent Exploratory / Interaction QA agent, read-only. Observed 2026-12-01 08:37 to 08:45 UTC.

## Charter

From the owner's point of view (iPad, GitHub web UI): can PR 239 now be merged, what does CI show
on the head and why does any check fail; is `review/issue-221/retired-workflows.md` usable and
correct (links, restore recipe walked against the repo); do `guides/SITE-STAGING.md` and
`guides/BROWSER-ARCHIVES.md` read correctly now. Round 1 dispositions checked where they touch these.

## Actions

1. `gh api .../pulls/239`: mergeable_state, mergeable, draft, head sha.
2. Check runs and workflow runs on the head, polled until all finished; ruleset `rules/branches/main`.
3. Read the failing `container` job (Development environment, job 142507926332) log; found the
   failing assertion; reproduced it locally against head and against the base `site-checks.yml`.
4. Retired-workflow record: compared the blob of each "last version" link with the blob deleted
   from `b9554b0a`; listed each workflow's runs via `actions/workflows/<file>/runs` to confirm the
   "last run" ids; walked the four restore steps against the diff (which files lost entries).
5. Read the diffs of SITE-STAGING, BROWSER-ARCHIVES, REPOSITORY-WORKFLOW; grepped guides for
   stale names; recomputed the 17/6 browser declaration counts from the test oracle.

## Observations

- PR: `mergeable: true` (round 1 conflict fixed), `mergeable_state: blocked`, `draft: true`.
- Ruleset requires `checks`, `Local navigation and RI freshness`, `Owning issue deterministic
  acceptance mapping` (Actions) and `Change admission` (App 5453173), strict on. On the head all
  three Actions jobs are `skipped` (Draft deferral) and `Change admission` is absent, so "blocked" is
  expected while Draft.
- Finished runs on the head: Delivery routing observation success; Site preview PR #239 success
  (prototype build/package/HTTP identity, preview comment posted 08:42, admission deferred);
  Site basic checks / Local navigation / Issue acceptance skipped (Draft);
  **Development environment failure**.
- Development environment `container` fails in `node tools/quality/local.cjs` (the `check` command):
  `The input did not match the regular expression /gate_artifact_id: \$\{\{ steps\.gate\.outputs\.artifact-id \}\}/`
  thrown by `tools/quality/workflow-artifacts.cjs:53-56`. Commit `58a60225` (round 1 fix for Code 5 /
  Exploratory 6) removed the `outputs:` block of the `checks` job in `site-checks.yml`, including
  that line. Locally: `check()` throws on head, passes with the `b9554b0a` site-checks.yml. The same
  check failed on the previous head `86f0becb` (Development environment failure) too. Main and other
  PRs pass this workflow.
- Retired-workflow links: every "last version" blob equals the blob deleted from `b9554b0a`
  (967c06ba for five files, 3c532d2f for the navigation probe). Last-run ids match the API:
  cause-fix 37505225237 cancelled, last success 37498536525; gtk-native 37518167424; gtk-target
  37513438968; browser-gate 37473674941; navigation 42985864745; site-staging has 0 own runs (—).
- Restore recipe vs the diff: the PR also removed entries from `tools/quality/format-parity-controls.json`
  (cause-fix and browser-gate probes) and from `.github/repository-intelligence/agent-context.json`
  (derived). The recipe does not name format-parity-controls.json.
- SITE-STAGING: the new "Current state" paragraph matches the live ruleset exactly (contexts, App id,
  strict on). `SITE_STAGING_ENABLED` row and Staging admission wording are consistent. No guide
  outside `review/` still names a retired workflow or `SITE_STAGING_ENABLED` as active.
- BROWSER-ARCHIVES: table and "17 declarations across 6 workflows" agree with the `CONSUMERS`
  oracle (5+4+5+1+1+1). Line 92 still says "Cold/performance/GTK jobs"; no workflow mentions GTK now.
- Check names of skipped jobs show the raw expression (for example
  `github.event_name == 'pull_request' && github.event.pull_request.draft && 'Prototype source admission deferred' || 'checks'`)
  in the PR checks list. Pre-existing behaviour, not introduced here.

## Verdict

**Changes required.** The PR has no conflict and the documentation is correct and usable, but the
head breaks the repository `check` command: Development environment is red now, and the same
`tools/quality/local.cjs` call (Site basic checks step "Minimal source, route, script and size
checks") plus `tests/quality.test.cjs` will fail the required `checks` context as soon as the PR is
marked Ready.

## Findings

1. **High - round 1 fix broke `check`; Development environment red, required `checks` will fail when Ready.**
   `tools/quality/workflow-artifacts.cjs` asserts `gate_artifact_id: ${{ steps.gate.outputs.artifact-id }}`
   in `site-checks.yml`; `58a60225` deleted it with the unused outputs. `tests/quality.test.cjs:319`
   calls the same `check()`. Fix: either keep the `gate_artifact_id` output, or change the assertion
   to what still matters (the immutable gate upload step `id: gate` exists without `overwrite`) and
   update `tests/quality.test.cjs`; run `node tools/dev/cli.cjs check` locally; push only after the
   Development environment run is green; record this as a round 1 disposition regression.
2. **Medium (process) - a red check was pushed past.** `86f0becb` already had the Development
   environment failure and `9d2d4dee` was pushed on top without addressing it. Fix: before asking for
   round 2 sign-off, require every finished check on the head to be green or explicitly deferred.
3. **Low - restore recipe misses format-parity-controls.json.** Restoring `site-cause-fix-probe.yml`
   or `site-browser-gate-probe.yml` also needs their rows back in `tools/quality/format-parity-controls.json`
   (issue 58 install-move normalization). Fix: add it to step 3, and name the two test-profile rows
   (the auto-stage row for `site-staging.yml`, the browser-archives row for the probes) instead of
   "the test-profile inputs that listed it". Optionally mention that `agent-context.json` is
   regenerated by the RI refresh.
4. **Low - stale "GTK" in BROWSER-ARCHIVES line 92.** "Cold/performance/GTK jobs" names jobs that no
   longer exist. Fix: "Cold and performance jobs retain ...".
5. **Info - Draft blocks merge as designed.** `blocked` comes from Draft deferral (three required
   contexts skipped, Change admission absent), not from this diff. Once finding 1 is fixed, the owner
   path is Ready, full Basic/navigation/acceptance run, Change admission.
6. **Info (pre-existing, out of scope) - raw expressions as check names** for skipped jobs are hard
   to read on an iPad; consider a static fallback name in a later issue.

## Limits

- Read-only; no reruns, dispatches or Ready transition, so the Ready-mode route (Basic checks,
  staging auto, Change admission) was not observed; finding 1's effect on `checks` is inferred from
  the shared code path and confirmed only by local reproduction of the assertion.
- Did not open the preview site in a browser or the GitHub UI itself; observations come from REST.
- Did not run the full test suite locally; only the failing `workflow-artifacts` check.
