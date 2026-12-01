# PR 239 (issue 221 AC04 part 1): Requirements & Acceptance review

Reviewer role: Requirements & Acceptance (nonauthor; I did not write any of this implementation or its tests).
Candidate: branch `work/issue-221-iteration3`, head `39d86fc19d86b86beb836c22dada2ab2f4842f34`. PR 239 is a draft whose head matches this commit.
Scope: `git diff 938184e4..HEAD`: 2 commits (965cafa3, 39d86fc1), 22 files, +189/-1315.
Sources I checked: issue 221 body (AC04 section), owner decision comment 7304245448 (D-1..D-7), /tmp/iter3/prA-body.md, /tmp/iter3/plan-ac04.md ("PR A details"), CONTRIBUTING "Independent quality agents", agents/reviewers/requirements-acceptance.md, and live GitHub REST data (workflow runs, ruleset 24568553).

## Verdict

**Accept, with minor findings.** Nothing blocks.

The diff delivers D-3, D-6 and the D-5 counts, and nothing beyond them except one owned guide-currency paragraph (see finding 6). No workflow, tool, registry, test or guide outside `review/` history still references the six removed workflows, either by file name or by display name. The only remaining mention is the earlier AUTO-RESIDUAL gate text, which is a historical record. The retired-workflows record is accurate: every last-version SHA and every last-run ID matches GitHub. The AC04 policy entry overclaims a little in two places (findings 1 and 2), and one oracle is brittle (finding 3).

## Traceability matrix

| Intent / decision | Delivered by | Check / gate | What I observed |
| --- | --- | --- | --- |
| D-3: remove `site-staging.yml` and its caller in `site-checks.yml` | File deleted. The `staging:` job removed from `site-checks.yml`, and the dispatch input description reworded | RETIRE; staging.test.cjs single-writer test; auto-stage.test.cjs | Pass locally. Only `site-color-review.yml` uses `--branch=staging`, at lines 1033 and 1059. Each follows a "Confirm ... holds the staging alias lock" step (lines 1017 and 1042). The other dynamic deploy (line 729) uses `pr-N` or `candidate-staging-<sha>` (review-flow.cjs:122), never `staging`. |
| D-6: retire 5 probes with linked history; keep cause, writing, control-runner probes | 5 files deleted; review/issue-221/retired-workflows.md | RETIRE (structural) | Files absent. The 3 kept probes are present. Verified by gh api (below). |
| D-5: drop no row; record counts before and after | test-profiles.json loses only workflow input paths | RETIRE (`len == 137`) | 137 rows and 3,186 lines at 938184e4 (blob d09739d3). 137 rows and 3,179 lines at HEAD (blob 58dc82a5). Each of the 6 probe-test rows keeps `diagnostic` and `pr-targeted`, with `surviving_route` set to the local diagnostic profile. |
| Issue AC04 "Probes ... move out with history linked" | same as D-6 | RETIRE | Met. |
| Remaining AC04 parts (strict off, base binding, restage, D08, required-check owners) | out of scope (PR B and owner) | gates REVIEW, RULESET | AC04 checkbox correctly stays unchecked. |
| Coupled registries | repository-paths, ri-ci-map, format-parity-controls, agent-context (RI) | `check_ri_ci.py verify` pass; RI verify "fresh"; `issue_acceptance.py validate` ok | Pass locally. |
| Guide record | workflow-guide-evidence.json | `check_ri_ci.py guide-review` with full SHAs | Returns `reviewed-updated` with scope digest afa9e1f6. `reviewer_execution` is still "pending", which is right while the PR is a draft. |

Retired-workflows record, checked against GitHub:

| File | Last modifying commit before base | Recorded SHA | Blob equal to base | Latest run (API) | Recorded run |
| --- | --- | --- | --- | --- | --- |
| site-staging.yml | 967c06ba | 967c06ba | yes | none (total_count 0; site-checks has 0 workflow_dispatch runs, so its caller never ran) | "—" (correct) |
| site-cause-fix-probe.yml | 967c06ba | 967c06ba | yes | 37505225237 (cancelled) | 37505225237 |
| site-gtk-native-probe.yml | 967c06ba | 967c06ba | yes | 37518167424 | 37518167424 |
| site-gtk-target-probe.yml | 967c06ba | 967c06ba | yes | 37513438968 | 37513438968 |
| site-browser-gate-probe.yml | 967c06ba | 967c06ba | yes | 37473674941 | 37473674941 |
| site-navigation-probe.yml | 3c532d2f | 3c532d2f | yes | 42985864745 | 42985864745 |

## Findings

1. **Minor: the AC04 `automated_scope` claims more than RETIRE checks.**
   - Evidence: .github/acceptance/issue-221.json:31 says RETIRE verifies that each retired workflow "is linked ... with its last version **and last run**", and that "no workflow references them".
   - What the test checks: tests/test_issue221_acceptance.py:116-123 checks only a `/blob/<40hex>/.github/workflows/<name>` link. Nothing checks a run link, so deleting every run link would still pass. Line 128 checks only the substring `workflows/<name>`, so a reference by display name (for example `workflow_run: workflows: [...]`) would not be caught. I grepped for every retired display name and found no such reference today, so this is about the oracle only.
   - Fix (either one):
     - Narrow the wording to "linked with its last version (and last run where one exists)", and say that references are checked by path.
     - Or extend RETIRE: require an `/actions/runs/\d+` link (or an explicit "—" for site-staging), and also reject each retired workflow's `name:` (taken from the record or a literal list).

2. **Minor: "every test-profile row stays consumed by a source profile" is only structurally checked.**
   - Evidence: issue-221.json:31 makes that claim. test_issue221_acceptance.py:136 asserts only that `row["profiles"]` is non-empty.
   - Why it matters: issue AC04 defines "consumed" as "any workflow, local.cjs profile, documented manual diagnostic or documented retained evidence uses it". A non-empty list does not prove that a named profile is actually run by a workflow or by local.cjs. The claim is true today: each row has `pr-targeted` or `diagnostic`, and `surviving_route` names `source-tests.cjs --profile diagnostic`.
   - Fix (either one):
     - Say "every row keeps at least one declared profile".
     - Or assert that every row's profiles are a subset of `source_profiles` ∪ `hosted_profiles` keys, and that the six probe-test rows keep `pr-targeted` and their `surviving_route`.

3. **Minor: RETIRE freezes the registry at exactly 137 rows.**
   - Evidence: test_issue221_acceptance.py:134, `assertEqual(len(profiles["tests"]), 137)`.
   - Why it matters: D-5 says "drop none". It does not say "add none". Any later PR that adds a test file will fail issue 221's acceptance check, possibly including PR B in the same issue, so the oracle checks more than the decision.
   - Fix: pin the 137 row paths from 938184e4, either as a literal set or read with `git show 938184e4:tools/quality/test-profiles.json` when history is available, and assert that they are a subset of the current paths. Keep the 137 count only in the PR and issue record.

4. **Minor: the PR body is inaccurate or incomplete in three places.**
   - (a) /tmp/iter3/prA-body.md:28 says "Changed code is tests and JSON only". The diff also edits a workflow (.github/workflows/site-checks.yml, the job removal and the reworded input description) and three guides. Fix: say "tests, JSON, one workflow job removal and guides".
   - (b) Line 15 records the "after" counts without an exact SHA. The issue requires "Row and line counts are recorded before and after at exact SHAs". Fix: add `39d86fc1` (blob `58dc82a5`) to the PR body and to the issue comment that records D-5.
   - (c) Line 48 says "automatic staging should not be required". The plan says "PR A ... Takes the staging route once" (plan-ac04.md:32). Fix: make the two agree. Either state the route the AC01 comparison actually selected once CI runs, or say why the plan's "once" no longer applies.

5. **Minor: SITE-STAGING still has stale text about the retired writer and the required contexts.**
   - guides/SITE-STAGING.md:539 still tells the owner to keep "Legacy `SITE_STAGING_ENABLED` absent or `false`". Its only consumer was the deleted `site-checks` `staging` job; I grepped and found no remaining reader outside `review/`. Fix: mark it like the `SITE_PAGES_STAGING_ENABLED` note at line 728 ("retired ... has no staging consumer; delete the variable if present").
   - Lines 708 and 724 still describe `Staging admission` as a "required" context and say to "Add `Staging admission` to strict `protect-main`". These contradict the new paragraph at lines 271-276.
   - The issue comment of 29 November says that guide text follows "in a separate PR", so lines 708 and 724 may be deliberately deferred. Fix: either correct them here, since this PR already touches that paragraph, or name the follow-up in the PR body.

6. **Minor: the SITE-STAGING current-state paragraph is a small addition beyond D-3, D-5 and D-6. It is accurate.**
   - Evidence: guides/SITE-STAGING.md:271-276. I compared it with live ruleset 24568553 through gh api. The required checks are `checks`, `Local navigation and RI freshness` and `Owning issue deterministic acceptance mapping` (integration 15368), plus `Change admission` (5453173), with strict true. The paragraph matches.
   - Two gaps: it does not say that strict up-to-date is still on, and it is scope beyond the owner's PR A list (it does follow from the owner's own ruleset change).
   - Fix: add "strict up-to-date stays on until AC04 PR B", and list the paragraph in the PR body as a guide-currency fix outside D-3, D-5 and D-6 (the body already lists SITE-STAGING, so the second part is optional).

7. **Minor: the AC04 policy has no DRIFT-RUN gate.**
   - Evidence: issue-221.json:33 lists gates `["REVIEW","RULESET"]`. Owner comment 7304245448 adds a new human gate, DRIFT-RUN, to AC04.
   - Impact today: AC04 cannot pass while RULESET is open, and DRIFT-RUN belongs to PR B, so nothing is overclaimed yet.
   - Fix: add DRIFT-RUN in PR B at the latest. Adding it now would make the policy match the amended AC.

8. **Informational: nothing runs the retired probes' helper sources any more, but they remain in the repository.**
   - Files: tools/quality/cold-native-probe.cjs, gtk-native-probe.cjs, gtk-target-probe.cjs, browser-gate-diagnostics.cjs, and review/issue-169/r9/reader-runtime-probe.cjs. The last one hardcodes `.github/workflows/site-navigation-probe.yml` at line 15.
   - This is consistent with D-6, which retires workflows rather than tools, and with the record's "restore the file from its commit". Their tests still run under `pr-targeted` and `diagnostic`.
   - Suggestion (not required): add one sentence to retired-workflows.md saying that the helper scripts and tests are kept and can only run once the workflow is restored.

No other issues. The plan named the record `retired-probes.md`. Calling it `retired-workflows.md` is reasonable because it also covers site-staging. The plan's "per-row note for rows whose only runner was a retired probe" is not an owner decision, and every such row keeps a documented `surviving_route`, so I raise no finding for it.

## Tests and tools I ran (GIT_CONFIG_* and GIT_ASKPASS unset)

- `node --test` on staging, auto-stage, gtk-native-probe, gtk-target-probe, cause-fix-probe, the three browser-gate suites and test-profile-selection: 132 pass, 3 fail. The 3 failures are:
  - gtk-target-probe "real clean normal artifact ... lineage"
  - two "source timing diagnoses ..." tests

  All 3 also fail on an extracted tree of base 938184e4, so they existed before this PR.
- `python3 -m unittest tests.test_issue221_acceptance tests.test_browser_archives tests.test_ri_ci`: 46 tests OK. Both policy selectors (RETIRE and BROWSER-ARCHIVES) resolve and pass.
- `check_ri_ci.py verify`: pass (digest edc11722). RI verify: fresh. `issue_acceptance.py validate`: ok (policy sha 66327c69). `check_ri_ci.py guide-review` with full SHAs: reviewed-updated.
- Browser consumer count: the CONSUMERS map now has 17 job entries across 6 workflows (5+4+5+1+1+1), down from 27 across 12. This matches BROWSER-ARCHIVES.md.

## Limits

- I did not run the full `node --test tests/*.test.cjs` suite. The PR body's 1,556 passed and 16 failed is unverified apart from the subset above. I did not run ESLint or the formatter.
- No hosted CI exists yet on this head. I did not observe the route the AC01 comparison selected, or whether staging is required.
- The static single-writer oracles look for the literal `--branch=staging`. They would miss an alias written through a variable or a direct Cloudflare API call. Today there is none: I checked review-flow.cjs branch derivation and every `pages deploy` in the workflows.
- My isolation is an author-launched subagent with a supplied packet. I did not verify that it was launched with `fork_turns="none"`. The launcher must record that.
- I left everything unchanged except this report.
