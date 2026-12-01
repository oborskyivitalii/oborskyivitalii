# Workflows retired by issue 221 AC04 (2026-12-01)

Owner decisions D-3 and D-6 (issue 221 comment 7304245448) retired these workflows.
Each link opens the last version of the file; the run link is its last hosted run.

| Workflow | Purpose | Last version | Last run |
| --- | --- | --- | --- |
| `site-staging.yml` | Legacy unlocked staging writer called from Site basic checks (D-3); never run as its own workflow | [967c06ba](https://github.com/oborskyivitalii/oborskyivitalii/blob/967c06bad074120c769e45a6b5b3261e805335bc/.github/workflows/site-staging.yml) | — |
| `site-cause-fix-probe.yml` | WebKit native cause-fix diagnostic | [967c06ba](https://github.com/oborskyivitalii/oborskyivitalii/blob/967c06bad074120c769e45a6b5b3261e805335bc/.github/workflows/site-cause-fix-probe.yml) | [37505225237](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/37505225237) (cancelled; last successful run [37498536525](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/37498536525)) |
| `site-gtk-native-probe.yml` | GTK native WebKit diagnostic | [967c06ba](https://github.com/oborskyivitalii/oborskyivitalii/blob/967c06bad074120c769e45a6b5b3261e805335bc/.github/workflows/site-gtk-native-probe.yml) | [37518167424](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/37518167424) |
| `site-gtk-target-probe.yml` | GTK target WebKit diagnostic | [967c06ba](https://github.com/oborskyivitalii/oborskyivitalii/blob/967c06bad074120c769e45a6b5b3261e805335bc/.github/workflows/site-gtk-target-probe.yml) | [37513438968](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/37513438968) |
| `site-browser-gate-probe.yml` | Chromium/Firefox/WebKit browser-gate diagnostic | [967c06ba](https://github.com/oborskyivitalii/oborskyivitalii/blob/967c06bad074120c769e45a6b5b3261e805335bc/.github/workflows/site-browser-gate-probe.yml) | [37473674941](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/37473674941) |
| `site-navigation-probe.yml` | Issue 169 bounded R9 Ubuntu Chromium diagnostic | [3c532d2f](https://github.com/oborskyivitalii/oborskyivitalii/blob/3c532d2f23e9568e5d88b9b50139d45a4867829e/.github/workflows/site-navigation-probe.yml) | [42985864745](https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/42985864745) |

GitHub keeps listing a deleted workflow that has run history in the Actions tab, without a
Run workflow button, so the five probe names stay visible there after this change.

The probes' helper scripts and source tests stay in the repository: owner decision D-6 retires
only the workflows, and D-5 drops no test row. Those rows still run in the `diagnostic` source
profile and, as `pr-targeted` rows, in the `pr` profile when their inputs change. Some, such as
`review/issue-169/r9/reader-runtime-probe.cjs`, still name a retired workflow path as history.

## Restoring a retired workflow

Restore the file from its last-version commit in a new PR under an owning issue, and in the same PR:

1. remove its name from the retired lists in `tests/test_issue221_acceptance.py`
   (`test_retired_workflows`) and `tests/staging.test.cjs`, and remove its row here;
2. add its browser jobs back to `CONSUMERS` in `tests/test_browser_archives.py` and to the
   consumer table and counts in `guides/BROWSER-ARCHIVES.md`;
3. add it to `.github/repository-paths.json` and `.github/ri-ci-map.json`
   (`python3 tools/check_ri_ci.py refresh`), and to the inputs of the `tests/auto-stage.test.cjs`
   (site-staging only) and `tests/test_browser_archives.py` rows in
   `tools/quality/test-profiles.json`;
4. for `site-browser-gate-probe.yml` and `site-cause-fix-probe.yml`, restore their entries in
   `tools/quality/format-parity-controls.json`;
5. for `site-staging.yml` only: it must not come back as a second staging alias writer
   (see SITE-STAGING).

The diff of the PR that retired these files (issue 221 AC04 part 1) is the reverse recipe.
