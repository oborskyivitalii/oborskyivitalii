# Issue 221 iteration 3 corrections

Reviewed head: `e7c0b243c06c028f78a9dfaa707559a3f1605933` (four fresh nonauthor
roles; reports in this folder: `2026-11-28-iteration3-{code,whitebox,exploratory,requirements}.md`).
Earlier rounds: iteration 1 on `6b1fd63f` and iteration 2 on `ea724283`, each
with the same four fresh roles. The full reviewer reports are not committed:
the repository sits about 20 KB under the Repository Intelligence total hash
bound (265,000,000 bytes), so this record keeps their findings and dispositions
in short form. Iteration 2's only blocker, W2-01, was verified fixed in
iteration 3 against a real `workflow_run` payload.

## Iterations 1 and 2 in short

| Round | Main findings | Disposition |
| --- | --- | --- |
| 1 (`6b1fd63f`) | Oracle list not closed (W01/F01/E01); edition inputs (E02); Python suite skipped for equal output (C02); no owner-merge trust check (C01/W02/F02); digests missing from waived records (C03/E05/F08); issuer on cancelled runs (C04); stale workflow heads (C05); newer controller attempts skipped (C06); timeouts not reported (C07/W06/E04); unreadable failures (E03); equal reports with failed sides (W05); no admission after staging (W03); test gaps W04/W07; policy overclaims F04/F13; missing guide record F11 | Fixed in `ea724283` except F11 (below) |
| 2 (`ea724283`) | `targets()` used `full_name`, absent from real payloads (W2-01, blocker); full route still needed a PR-body edit (C2-01); auto-squash/rebase not refused (C2-02); technical route kept on different output (W2-02/E2-01); edition files unprotected (W2-03); inner timeout without summary (C2-06/E2-02); per-PR concurrency (C2-04); guides stale (F2-09); AC01 obligations unmapped (F2-02); residual risk not a gate (F2-03); guide record missing (F2-01) | Fixed in `e7c0b243`; F2-01 closed by `workflow-guide-evidence.json`; F2-06 carried by the RULESET gate |

## Dispositions of iteration 3 findings

| Finding | Disposition |
| --- | --- |
| C3-01 / W3-01 edition-only modules unprotected | Fixed. `tools/site/analytics.cjs`, `social-image.cjs`, `snapshot.cjs` added to the controller group. A closure test walks every relative `require` of `tools/staging/edition.cjs`, `tools/release/edition.cjs` and `tools/release/edition-archive.cjs` and asserts each target is protected. |
| C3-02 / W3-08 fork run title in the concurrency group | Fixed. The run name is used only for main-owned staging runs of this repository; anything else falls back to the dispatch PR number or `github.run_id`. |
| C3-03 bot comments start admission | Fixed. Configuration and `targets()` require an owner `triggering_actor` and a run that was not skipped. Tested. |
| C3-04 open → `/stage` → admission sequence untested | Partly. The collect test covers the direct staging evidence and the missing PR-event job; the full event sequence is observed under CI-RUN. |
| C3-05 / W3-10 summary wording and unescaped stderr | Fixed. Equal output says admission decides; reasons are one line, at most 300 characters, without code marks, labelled merge-base or PR head. |
| C3-06 `routes[3]` dead | Kept: the export documents the four required checks; only the first three are evidence. |
| C3-07 / E2-08 web-media.py claim | Withdrawn as stated; `web-media.py` runs on preview and article-media paths that the compared build does not exercise with the system Python. Recorded open for AC04 review of publishing inputs. |
| E3-01 / E2-03 owner cannot see the decision | Fixed. The issuer summary starts with `Site staging: waived/required (route row N, reason)` and both digests; the postmerge summary names a waived merge. |
| E3-02 unbounded reasons | Fixed with C3-05. |
| E3-03 / W3-03 / F3-04 timeout with no report kept the older route | Fixed. The output step writes a `failed` report on any nonzero exit, and the issuer treats an absent comparison as `missing`, which becomes a failed report (row 2, staging required). Only callers that pass no comparison at all keep the older selector route. |
| E3-04 / F3-08 guide examples and diagram | Fixed in REPOSITORY-WORKFLOW "Delivery routes and controls". |
| E3-05 waived record without a report | Resolved by E3-03: the issuer always has a report. |
| W3-02 rows 1/3 technical override untested | Fixed: a hosted test with equal output stays on row 3 with staging required. |
| W3-04 latestStage bounds untested | Open; covered by the real-Git collect test only for the in-range controller and the outside-range block. |
| W3-05 manifest and failure tests | Partly: failure first-error versus last line now tested; manifest sort and path-hash mutants remain covered only by the existing manifest test. |
| W3-06 summary CLI untested | Fixed: the `failed` and `summary` CLI forms run in a test. |
| W3-07 single substring static checks | Fixed: all three site-checks conditions, both issuer comparison inputs, the dispatch fallback and the owner trigger filter are asserted. |
| W3-09 repository match halves | Fixed in iteration 2 tests (id and url-only cases). |
| F3-01 violation status not carried | Fixed: new VIOLATION gate on AC03. |
| F3-02 PR body, issue anchor and review records stale | Fixed with this record, the committed reports, the PR body and the issue anchor. |
| F3-03 SITE-STAGING activation section | Fixed. |
| F3-05 TRUST wording | Fixed: the owner must accept the risk, or name another control, in their own words in the project thread before the first merge; CONTRIBUTING and REPOSITORY-WORKFLOW say so. |
| F3-06 strict could be turned off too early | Fixed: RULESET gate requires the AC04 restage and merge-base guide binding first. |
| F3-07 build-twice is a human observation | New REPRO gate; an automated check may replace it. |
| F3-09 protected member fixtures | Fixed: every listed pattern is tested with a concrete member. |
| F3-10 AC06 R19 owner-step count | Open for the AC06 guide pass after AC02/AC04. |
| F3-11 AC02/AC04 gate mapping | Open until those ACs are implemented. |

## Not changed, accepted by the reviewers

C2-05 (mitigated by the per-PR concurrency group), C2-07, C2-08, C2-09 (this PR
widened the exposure by dropping the current-main check; recorded for AC04),
F2-06 (prerequisite of the RULESET gate), W2-06 (REPRO and CI-RUN).
