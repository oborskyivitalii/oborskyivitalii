# White-box QA: PR 239 (issue 221 AC04 part 1), iteration 3

- Reviewer role: White-box QA, a nonauthor. Prompt: `agents/reviewers/white-box-qa.md`. Contract: CONTRIBUTING.md "Independent quality agents".
- Scope: `git diff 938184e4..HEAD`. Base 938184e438b1. Head 39d86fc19d86 (`work/issue-221-iteration3`). 22 files, +189/−1315.
- Where it ran: scratch worktree `/tmp/wbqa` at HEAD, plus `/tmp/wbqa-base` at 938184e4 to compare failures. Both had the toolchain `node_modules` symlinked in. Both were removed afterwards. Nothing was committed, pushed or posted.
- Environment: `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_0..2`, `GIT_CONFIG_VALUE_0..2` and `GIT_ASKPASS` were unset. Node v22.23.5.

## Baseline runs at HEAD

| Command | Result |
| --- | --- |
| `node --test --test-name-pattern="one writer" tests/staging.test.cjs` | 1/1 pass |
| `node --test tests/auto-stage.test.cjs` | 20/20 pass |
| `cd tests && python3 -m unittest test_browser_archives test_issue221_acceptance` | 18 OK (see note 1) |
| `python3 tools/check_ri_ci.py verify` | pass, digest edc11722… |
| `python3 tools/repository_intelligence.py … verify` | fresh |
| `python3 tools/issue_acceptance.py validate --policy .github/acceptance/issue-221.json` | AC01–AC06 valid |
| `node --test tests/staging.test.cjs tests/review-flow.test.cjs tests/staging-trust.test.cjs tests/quality-sources.test.cjs` | all pass |
| `node --test tests/delivery-observation.test.cjs tests/test-profile-selection.test.cjs` | 114 pass, 2 fail (note 2) |
| `node --test tests/format-parity.test.cjs` | 6 fail (note 2) |

Notes:

1. The first run in a bare worktree failed `test_automatic_change_admission`. The cause was `tools/publishing/toolchain/node_modules` missing from the worktree, which gave a TypeError at `delivery-admission.test.cjs:1398`. With the modules symlinked in, the suite passed. This was the setup, not the PR.
2. Two source-timing tests in `test-profile-selection` fail, and `format-parity` fails with `venv/bin/python ENOENT`. Base 938184e4 fails the same way in the same setup. Neither is caused by this diff.

## Risk → test → mutation → observed result

Check columns:

- **A**: staging.test.cjs "the staging alias has one writer"
- **B**: auto-stage.test.cjs (whole file)
- **C**: test_browser_archives
- **D**: test_issue221_acceptance `test_retired_workflows`
- **E**: `check_ri_ci.py verify`

FAIL means the mutation was detected. E fails on any change to an input it hashes, so an E failure counts only when its message is a real check, not a stale-digest error (see notes under the table). All mutations were applied by `/tmp/wbqa-scripts/mut.py` in the worktree, and the tree was reset after each one.

| # | Risk | Mutation | A | B | C | D | E | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Retired writer comes back | Restore `site-staging.yml` from base | FAIL | FAIL | FAIL | FAIL | FAIL | detected |
| 2 | Retired probe comes back | Restore `site-navigation-probe.yml` | FAIL | pass | FAIL | FAIL | FAIL (unmapped path, survives refresh) | detected |
| 3 | Retired probe comes back | Restore `site-gtk-target-probe.yml` | FAIL | pass | FAIL | FAIL | FAIL | detected |
| 4 | Another workflow writes the alias | `site-release-candidate.yml` `--branch=production-candidate-…` → `--branch=staging` | FAIL | pass | pass | FAIL | stale only | detected |
| 5 | Same, other syntax | → `--branch staging` (space) | pass | pass | pass | pass | stale only, passes after `refresh` | **survives** (F1) |
| 6 | Same, other syntax | → `--branch="staging"` | pass | pass | pass | pass | stale only | **survives** (F1) |
| 7 | Same, other syntax | → `--branch=${{ 'staging' }}` | pass | pass | pass | pass | stale only | **survives** (F1) |
| 8 | Writer in a `.yaml` file | New `site-extra.yaml` with `--branch=staging` | FAIL | pass | pass | pass | stale only | A only (F2) |
| 9 | Staging deploy with no lock | Remove the promotion lock step | FAIL | FAIL | pass | pass | stale | detected |
| 10 | Same | Remove the `rollback-lock` step | FAIL | FAIL | pass | pass | stale | detected |
| 11 | Same | Lock step keeps its name, body becomes `run: echo skipped` | pass | FAIL | pass | pass | stale | B only (F3) |
| 12 | Same | Lock step gets `continue-on-error: true` | pass | FAIL | pass | pass | stale | B only |
| 13 | Same | Lock step gets `if: false` | pass | FAIL | pass | pass | stale | B only |
| 14 | Same | Remove `steps.rollback-lock.outcome == 'success'` from the rollback `if` | pass | FAIL | pass | pass | stale | B only |
| 15 | Same | Move the lock step after the deploy | FAIL | FAIL | pass | pass | stale | detected |
| 16 | Unlocked extra deploy | Add a third `--branch=staging` step | FAIL | pass | pass | pass | stale | detected |
| 17 | Staging job back in site-checks | Restore base `site-checks.yml` | FAIL | FAIL | pass | FAIL | stale | detected |
| 18 | Same | Append an inline `staging:` job | FAIL | FAIL | pass | FAIL | stale | detected |
| 19 | Same, other name | Append `stage:` job with `uses: site-color-review.yml` | pass | pass | pass | pass | stale | survives, harmless (F4) |
| 20 | Test-profile row dropped | Pop one row from `test-profiles.json` | pass | pass | pass | FAIL | stale | detected |
| 21 | Row left with no profile | `profiles: []` on one row | pass | pass | pass | FAIL | stale | detected |
| 22 | Row still reads a retired workflow | Add `site-staging.yml` to a row's `inputs` | pass | pass | pass | FAIL | stale | detected |
| 23 | Retirement record loses an entry | Delete the gtk-native line from `retired-workflows.md` | pass | pass | pass | FAIL | pass | detected |
| 24 | A workflow still references a retired one | Add `# see .github/workflows/site-navigation-probe.yml` to site-production | pass | pass | pass | FAIL | stale | detected |
| 25 | RI/CI map routes a deleted path | Re-add `site-staging.yml` to `ri-ci-map.json` paths | pass | pass | pass | pass | FAIL "Missing mapped path" (survives refresh) | detected |
| 26 | Browser-archive consumer loses coverage | site-color-review: replace `uses: ./.github/actions/browser-archive` with `run: echo none` | pass | pass | FAIL | pass | stale | detected |

How the E results were checked:

- For rows 2, 5 and 25 I ran `check_ri_ci.py refresh`, then `verify`.
- Row 5 then passed, so "stale" in E is not a semantic guard.
- Rows 2 and 25 still failed after the refresh, with "Unmapped RI/CI control paths" and "Missing mapped path". Those are real coupling guards.

B's catches in rows 9–14 and 17–18 all come from the existing test `static policy: the guards around the lock, the comment and the legacy writer stay in place` (auto-stage.test.cjs:485). It checks three things:

- `lock.assertHeld` runs before `- id: deploy`.
- The lock step has no `if:` or `continue-on-error`.
- `rollback` is gated on `steps.rollback-lock.outcome == 'success'`.

### Other risk checks (no mutation needed)

- **Links in the retirement record.** Blob 967c06ba holds the five probe and writer files, and blob 3c532d2f holds `site-navigation-probe.yml`. Each is byte-identical to the file deleted at base, and both commits are ancestors of base. These really are the last versions.
- **Browser-archive inventory.** `CONSUMERS` lists 6 workflows and 17 declarations. That matches the "17 … across 6 workflows" claim in `guides/BROWSER-ARCHIVES.md` and the live `uses: ./.github/actions/browser-archive` count (browser-archives.yml is the producer).
- **Negative cases moved to site-production.** The negative wiring cases that used to target the retired navigation probe now target `site-production.yml`. `test_wiring_oracle_rejects_…` passes, so each injected fault is still rejected.
- **CI path routing.** `delivery-routing.cjs` still lists `.github/workflows/site-staging*.yml` under `controller`. That glob still matches the surviving `site-staging-merge.yml`, so a reintroduced `site-staging.yml` would be routed as a controller input. The fixture at `delivery-observation.test.cjs:1111` (`site-staging.yml` → `controller`) still passes.
- **Routing for this PR itself.** `delivery-observation.selection(base, head)` returns `conservative` and fails closed:
  - output route `website`, "Unknown path fails closed";
  - `unresolved`: D10 for `guides/BROWSER-ARCHIVES.md` and `guides/REPOSITORY-WORKFLOW.md`;
  - the selected obligations include B, R, O, H, ADMISSION, WHITEBOX, `auto-stage` and `staging` tests.
  This is safe, and expected for guide edits.
- **Profiles of the guard tests.** `staging.test.cjs`, `auto-stage.test.cjs` and `test_browser_archives.py` are permanent tests in `pr-targeted`, `staging` and `production`. `test_issue221_acceptance.py` is a task-snapshot in `issue-policy`, and the acceptance map wires it as AC04 checks RETIRE and BROWSER-ARCHIVES.

## Verdict

**Pass with low-severity findings.** No blocking defects.

Every risk the brief named is caught by at least one permanent or acceptance test, and I confirmed each by mutation:

- a retired file restored;
- `--branch=staging` added to another workflow;
- a lock step removed, disabled or emptied, or the rollback gate removed;
- a staging job re-added to site-checks;
- a test-profile row dropped or left without a profile;
- a stale reference;
- a browser consumer losing coverage;
- the RI map routing a deleted path.

The one real gap is that the "one writer" check is a literal text match. Other spellings of the staging branch flag get past all five checks (F1).

## Findings

1. **F1 — Low/Medium. The one-writer guard only matches the `=` spelling.**
   - Evidence: mutations 5–7. A and D both look for `/--branch=staging\b/`. `--branch staging`, `--branch="staging"` and `--branch=${{ 'staging' }}` all pass every check. Wrangler accepts the space and quoted forms.
   - Also not covered: dynamic branches. One is `site-color-review.yml:729` `--branch=${{ needs.target.outputs.branch }}`, which today can only be `pr-N` or `candidate-staging-<sha>` (`review-flow.cjs:122`). Writes by other routes are not covered either, such as a raw Pages API call or `CF_PAGES_BRANCH`.
   - Affects: AC04 "the locked site-color-review promotion is the only staging alias writer".
   - Fix: in both tests, match `--branch(?:=|\s+)["']?staging\b`. Also flag any `--branch=${{` that is not on an explicit allow-list of known dynamic expressions.
2. **F2 — Low. The Python RETIRE check scans only `*.yml`.**
   - Evidence: mutation 8. A new `.yaml` writer is caught only by the Node test, which uses `/\.ya?ml$/`. `test_retired_workflows` uses `workflows.glob("*.yml")`, so the acceptance check RETIRE misses it. That covers both the writer check and the stale-reference check.
   - Fix: glob `*.y*ml`, or `*.yml` plus `*.yaml`.
3. **F3 — Info. The lock check in `staging.test.cjs` goes by step name only.**
   - Evidence: mutations 11–14 pass A and are caught by B.
   - Coverage is adequate in total, but A's message "every staging alias deploy follows a lock confirmation" claims more than it checks.
   - Fix (optional): also require `lock.assertHeld` in that step and no `if:`/`continue-on-error`. Or note in the test that auto-stage.test.cjs:485 owns this.
4. **F4 — Info. The "no staging job in site-checks" check uses the literal job name.**
   - Evidence: mutation 19. A job named `stage:` passes.
   - It does no harm: `site-color-review.yml` has no `workflow_call`, and any real `--branch=staging` deploy is caught by the writer scan.
   - Fix: none needed.
5. **F5 — Info. Leftovers that point at retired workflows.** None of these fail anything. The owner decided to keep these rows (no row dropped, 137 before and after), and the tests still run in `pr-targeted`.
   - `tools/quality/secrets-baseline.json:3993,4529` keeps entries for `site-cause-fix-probe.yml`.
   - `review/issue-169/r9/reader-runtime-probe.cjs:15` hard-codes `site-navigation-probe.yml`. It is a historical script and nothing runs it.
   - `tools/quality/gtk-*-probe.cjs` and the diagnostic tests `cause-fix-probe`, `gtk-native-probe`, `gtk-target-probe` and `browser-gate-*` no longer have a workflow that uses them.
   - Fix (optional): a follow-up cleanup.
6. **F6 — Info, for Requirements. Last-run column for `site-staging.yml`.**
   - `retired-workflows.md` gives `site-staging.yml` no last run ("—", "never run as its own workflow"). It used to run as a reusable workflow under Site basic checks.
   - AC04 asks for "last version and last run". Either cite the last Site basic checks run where the `staging` job executed, or say explicitly that it never executed.
   - I could not check this offline. D only checks the last-version link.
7. **F7 — Info. Stale test names.**
   - auto-stage.test.cjs:485 is still titled "…and the legacy writer stay in place". It now asserts that the writer is absent.
   - Fix: rename it.

## Limits

- All checks here are static and run against source text. I made no live GitHub or Cloudflare calls, and I did not verify ruleset state or the run links (run IDs 37505225237 and the others).
- E (`check_ri_ci verify`) fails on any change to an input it hashes. I counted it as a guard only where it still failed after `refresh` (rows 2 and 25).
- The pre-existing failures are environmental and also occur at base: source-timing (2) and format-parity (6, missing venv). The suites they belong to were not fully observed green here.
- Mutations were hand-picked, one at a time. I used no mutation tool and measured no coverage.
- I ran routing `selection()` for this diff only. I did not mutate routing globs.
