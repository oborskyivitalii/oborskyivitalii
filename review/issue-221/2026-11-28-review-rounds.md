# Issue 221 — 2026-11-28 review rounds on PR 222

Owning issue and dated anchor: https://github.com/oborskyivitalii/oborskyivitalii/issues/221 (2026-11-28 implementation comment)
Owning PR and exact artifact/section permalink: https://github.com/oborskyivitalii/oborskyivitalii/pull/222, this file
Reviewer/model role; independent review or self-analysis: four independent roles per round; this file is the author's reconciliation, not a role result
Iteration/checkpoint and separate reviewer subagent identity (not its implementer): fresh general-purpose subagents, one per role and round, launched by the implementing session with a written packet and no forked conversation
Inspected commit/tree or explicitly dirty prepared state: round 1 `6b1fd63f`, round 2 `ea724283`, round 3 `e7c0b243`, round 4 `5503e527`, round 5 `b8d19784`, round 6 `9639975d`, round 7 `6fdd6cef`, round 8 `a1c84425`, round 9 `c202ffcf` (all clean commits)
Base/candidate diff identity and final re-reviewed identity: base `2fee1a3377c5f6c2afabb999c4749d5ce9946ac9` for rounds 1–5; merge `7663edf4` brought main (PR 223) in, so round 6 used base `14b73ac095b411bdee281182f84e8cbe9399efa2`; merge `a1c84425` brought in main with PR 225, so rounds 8–9 and the guide record use base `61dcabdc29a1c1c39d7ff7a9f327ec36a4f72dba`; rounds 3–6 reviewed the delta from the previous round's head. If main moves again before the merge, the guide record is bound again
Materials read, checks actually executed and access limits: see each role report; none observed hosted runs, the ruleset or environment settings (proxy limits)
Actual fork/memory mode and requested/accepted launch evidence reference: every execution is a Claude Code Agent tool launch with `subagent_type: general-purpose`, no model override, no worktree option and no fork. The runner documents that such a fresh agent knows only its prompt, while only the `fork` type inherits the conversation; identities are in the execution table. Isolation from the launching session's memory cannot be proven from inside the runner
Common and role prompt identities; explicit source packet identity: `agents/reviewers/README.md` and the role file at the reviewed head; packets named the head, base, prior reports and the author's dispositions
First independent result; later reconciliation/correction exposure: the role reports linked below are the first results, byte-identical to the reviewer output
Shared-source/provider isolation limits; final inspected-source hash check: same model provider for author and reviewers

The role reports are pinned to commits on this PR's history (`06289f6e` holds
rounds 1–3, `a6cd1246` round 4, `bb3eb2c0` rounds 5–6 `884c92fd` rounds 7–8 and `3b7ba82c` round 9) and are not kept in the final tree: the
repository sits close to the Repository Intelligence total hash bound
(265,000,000 bytes: 27 bytes of margin at `b8d19784`). PR 225 (issue 224) fixed
the bound for unchanged binaries; after merging it the margin is about 154 MB. The pre-implementation requirements reviews are pinned the same way at
`06289f6e`: [preflight](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-requirements-preflight.md), [delta](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-requirements-delta.md),
[delta 2](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-requirements-delta2.md), [delta 3](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-requirements-delta3.md) and
[delta 4](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-requirements-delta4.md).

| Round | Head | Role reports (first results) | Verdicts |
| --- | --- | --- | --- |
| 1 | `6b1fd63f` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration1-requirements.md), [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration1-code.md), [whitebox](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration1-whitebox.md), [exploratory](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration1-exploratory.md) | changes required in all four |
| 2 | `ea724283` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration2-requirements.md), [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration2-code.md), [whitebox](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration2-whitebox.md), [exploratory](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration2-exploratory.md) | changes required; one blocker (W2-01) |
| 3 | `e7c0b243` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration3-requirements.md), [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration3-code.md), [whitebox](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration3-whitebox.md), [exploratory](https://github.com/oborskyivitalii/oborskyivitalii/blob/06289f6e78fcb9f1620d5950321002e2366aeaf7/review/issue-221/2026-11-28-iteration3-exploratory.md) | changes required, no blocker; Exploratory approved |
| 4 | `5503e527` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/a6cd1246b81627084c28e27be797c6cabb608646/review/issue-221/2026-11-28-iteration4-requirements.md), [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/a6cd1246b81627084c28e27be797c6cabb608646/review/issue-221/2026-11-28-iteration4-code.md), [whitebox](https://github.com/oborskyivitalii/oborskyivitalii/blob/a6cd1246b81627084c28e27be797c6cabb608646/review/issue-221/2026-11-28-iteration4-whitebox.md), [exploratory](https://github.com/oborskyivitalii/oborskyivitalii/blob/a6cd1246b81627084c28e27be797c6cabb608646/review/issue-221/2026-11-28-iteration4-exploratory.md) | changes required; one blocker (E4-01) |
| 5 | `b8d19784` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/bb3eb2c0622dd605253f26742faa7fee74928461/review/issue-221/2026-11-28-iteration5-requirements.md), [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/bb3eb2c0622dd605253f26742faa7fee74928461/review/issue-221/2026-11-28-iteration5-code.md), [exploratory](https://github.com/oborskyivitalii/oborskyivitalii/blob/bb3eb2c0622dd605253f26742faa7fee74928461/review/issue-221/2026-11-28-iteration5-exploratory.md); no White-box | no blocker; F5-01 blocked Ready; Exploratory approved |
| 6 | `9639975d` | [requirements](https://github.com/oborskyivitalii/oborskyivitalii/blob/bb3eb2c0622dd605253f26742faa7fee74928461/review/issue-221/2026-11-28-iteration6-requirements.md), [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/bb3eb2c0622dd605253f26742faa7fee74928461/review/issue-221/2026-11-28-iteration6-code.md), [whitebox](https://github.com/oborskyivitalii/oborskyivitalii/blob/bb3eb2c0622dd605253f26742faa7fee74928461/review/issue-221/2026-11-28-iteration6-whitebox.md); Exploratory not rerun (approved in round 5) | no blocker; Code approves with nits and judges the guide accurate |
| 7 | `6fdd6cef` | Code only (delta after Codex and fixture fixes): [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/884c92fdf14b2a3a44e867be78bbc0a8bdfed057/review/issue-221/2026-11-28-iteration7-code.md) | approved; C7-01 low |
| 8 | `a1c84425` | Code only (C7-01 fix and main merge, guide verdict): [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/884c92fdf14b2a3a44e867be78bbc0a8bdfed057/review/issue-221/2026-11-29-iteration8-code.md) | approved; guide accurate at base `61dcabdc` |
| 9 | `c202ffcf` | Code only (ESLint fix and 300 s security deadline, guide verdict): [code](https://github.com/oborskyivitalii/oborskyivitalii/blob/3b7ba82ccdacd3868fc7484a650cda8ac110a579/review/issue-221/2026-11-29-iteration9-code.md) | approved; C9-01 low; guide accurate at base `61dcabdc` |

## Intent and acceptance

Issue 221 makes site delivery one automatic path: staging only when the built
public output differs (AC01), automatic staging and admission (AC02, AC03),
no `strict` requirement (AC04), automatic production with one owner Approve
(AC05) and guides that describe this path (AC06). This PR implements AC01, AC03
and the AC06 subset for them; AC02, AC04 and AC05 follow in later iterations.

## Independent role executions

All launches: Agent tool, `subagent_type: general-purpose`, a written packet
naming the head, base, prior reports and the author's dispositions. Round 1
handles were not kept.

| Round (head) | Requirements | Code | White-box | Exploratory |
| --- | --- | --- | --- | --- |
| 2 (`ea724283`) | `aa9822f6315edc261` | `ad91b117fde62f09d` | `a35a23dfed946d3ad` | `a72b9ba78a1b52b95` |
| 3 (`e7c0b243`) | `a0bb674ee6dd26f94` | `a6e5cd8ec24a89d37` | `a323a29165ab46b6a` | `adf1ece56b78d6021` |
| 4 (`5503e527`) | `ad0828aa11975c170` | `af052fd2cedee447c` | `a2cee7f8e14f8573e` | `a79392cea13aa91da` |
| 5 (`b8d19784`) | `a1c8bab105cd6d231` | `a3963882ed01e3889` | not run | `a6624010a3bae46cd` |
| 6 (`9639975d`) | `ab49801339dad83ee` | `adc91b05f03fb215e` | `afed07a2c8bf89231` | not run |
| 7 (`6fdd6cef`) | not run | `a8dc8707fa4776126` | not run | not run |
| 8 (`a1c84425`) | not run | `ad7ac65407e6b63c5` (the guide verdict) | not run | not run |
| 9 (`c202ffcf`) | not run | `a759b8c04438b7275` (the guide verdict) | not run | not run |

The requirements preflight was `a8401a41039131eab`.

## Iterations 1 and 2 in short

| Round | Main findings | Disposition |
| --- | --- | --- |
| 1 (`6b1fd63f`) | Oracle list not closed (W01/F01/E01); edition inputs (E02); Python suite skipped for equal output (C02); no owner-merge trust check (C01/W02/F02); digests missing from waived records (C03/E05/F08); issuer on cancelled runs (C04); stale workflow heads (C05); newer controller attempts skipped (C06); timeouts not reported (C07/W06/E04); unreadable failures (E03); equal reports with failed sides (W05); no admission after staging (W03); test gaps W04/W07; policy overclaims F04/F13; missing guide record F11 | Fixed in `ea724283` except F11 (below) |
| 2 (`ea724283`) | `targets()` used `full_name`, absent from real payloads (W2-01, blocker); full route still needed a PR-body edit (C2-01); auto-squash/rebase not refused (C2-02); technical route kept on different output (W2-02/E2-01); edition files unprotected (W2-03); inner timeout without summary (C2-06/E2-02); per-PR concurrency (C2-04); guides stale (F2-09); AC01 obligations unmapped (F2-02); residual risk not a gate (F2-03); guide record missing (F2-01) | Fixed in `e7c0b243`; F2-01 stays open until the guide record is written after round 5; F2-06 is carried by the RULESET gate |

## Dispositions of round 3 findings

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
| W3-09 repository match halves | Url-only was tested in round 3; the id-only case was added after round 4 (W4-08). |
| F3-01 violation status not carried | Fixed: new VIOLATION gate on AC03. |
| F3-02 PR body, issue anchor and review records stale | Not fixed in round 3 (F4-02, F4-03); this record and the pinned reports fix the record part after round 4; the PR body and issue anchor follow round 5. |
| F3-03 SITE-STAGING activation section | Fixed. |
| F3-05 TRUST wording | Fixed: the owner must accept the risk, or name another control, in their own words in the project thread before the first merge; CONTRIBUTING and REPOSITORY-WORKFLOW say so. |
| F3-06 strict could be turned off too early | Fixed: RULESET gate requires the AC04 restage and merge-base guide binding first. |
| F3-07 build-twice is a human observation | New REPRO gate; an automated check may replace it. |
| F3-09 protected member fixtures | Fixed: every listed pattern is tested with a concrete member. |
| F3-10 AC06 R19 owner-step count | Open for the AC06 guide pass after AC02/AC04. |
| F3-11 AC02/AC04 gate mapping | Open until those ACs are implemented. |

## Dispositions of round 4 findings

| Finding | Disposition |
| --- | --- |
| E4-01 change-admission.yml invalid YAML (unquoted ` #` in the concurrency group; GitHub runs 46176415591 and 46179487769 failed with 0 jobs) | Fixed: the group is quoted. A new test rejects any unquoted ` #` inside an expression in every workflow and, where PyYAML is present, parses the group. To confirm on the next push: no failed `change-admission.yml` run. |
| C4-01 / W4-01 / E4-02 comments cancel an owner admission | Fixed: the staging branch of the group now also requires a not-skipped, owner-triggered, non-PR run; everything else falls back to `github.run_id`. Asserted statically. |
| C4-02 / W4-03 / E4-03 no decision line while blocked | Fixed: `collect` attaches the route to `AdmissionBlocked`, the issuer retains it, and `stagingDecision` reads it. Tested. |
| C4-03 / E4-06 / F4-04 REPOSITORY-WORKFLOW lock and test-policy claims | Fixed: the examples row now says which paths take the repository route with equal output. |
| C4-04 / F4-03 record | Fixed: this record, template header and pinned first results. |
| C4-05 / E4-04 null digests, row-2 wording, dropped paths | Fixed. |
| C4-06 / W4-09 / E4-08 shared reason label, Markdown in reasons | Fixed: one "both sides" line; `[ ] < > !`, U+2028 and U+2029 are neutralised. |
| C4-07 stale comments | Fixed. |
| C4-08 / W4-07 direct requires only | Accepted: the policy text now says "directly"; the transitive closure includes the build itself, whose effect the digest observes. |
| W4-02 missing test could not catch a revert | Fixed: the technical-route head with `'missing'` requests staging evidence. |
| W4-04 pattern test derived from the module | Fixed: a fixed member list. |
| W4-05 wiring without assertions | Partly: the group clauses are asserted; the identity fallback and summary lines remain asserted only by substring tests. |
| W4-06 row-1 technical override | Open: a row-1 path is never technical-eligible today. |
| W4-08 id-only fixture | Fixed. |
| W4-10 `failed` CLI argument validation | Open (Nit). |
| E4-05 output summary defers to admission | Accepted: the admission summary carries the decision. |
| E4-07 / F4-13 SITE-STAGING activation step and caveats | Fixed. |
| F4-01 guide record | Open: written only after a fresh Code Reviewer has judged the guides at the final head (round 5), with that verdict as its reviewer execution. |
| F4-02 PR body and issue | Open: updated after round 5. |
| F4-05 VIOLATION wording | Fixed: "PR and issue". |
| F4-06 AC05 decision | Recorded: AC05 intent, scope, ENV-PROTECTION and FIRST-RELEASE gates; AGENTS says agents never review deployments. The production-environment/recovery conflict is an open AC05 question. |
| F4-07 RI hash bound | Reported to the owner as a separate problem. |
| F4-08 / F4-09 / F4-10 policy wording | Fixed. |
| F4-11 owner filter vs AC02 re-dispatch | Open for AC02. |
| F4-12 R19 owner-step count | Open for AC06. |

## Not changed, accepted by the reviewers

C2-05 (mitigated by the per-PR concurrency group), C2-07, C2-08, C2-09 (this PR
widened the exposure by dropping the current-main check; recorded for AC04),
F2-06 (prerequisite of the RULESET gate), W2-06 (REPRO and CI-RUN).

## Dispositions of round 5 findings

| Finding | Disposition |
| --- | --- |
| F5-01 RI margin | Fixed in `0750206d`: the five requirements reports are pinned at `06289f6e`. |
| C5-01 merged-record proof coupling | Option (b): the scan names the unproved record and its reason on stderr and still fails closed. The note beside `CONTROL_FILES` was dropped, because `tools/check_ri_ci.py` has a bandit-pinned source hash. |
| C5-02, C5-03, C5-08, F5-07 guide wording | Fixed. |
| C5-04 / C5-05 route and lane of a blocked publish | Fixed and tested. |
| C5-06, C5-07, C5-09 | Fixed. |
| F5-02 record | Fixed in this file: execution table, isolation basis, template sections. The anchor is the issue comment linked from the PR. |
| F5-03, F5-04, F5-06 policy and trust | Fixed: ENV-PROTECTION, FIRST-RELEASE, AC05 intent and TRUST gate; CONTRIBUTING forbids agent deployment reviews. |
| F5-05 checksum scope | Scope decision below and in the issue; AC06 names it. |
| F5-08 R19 baseline | Recorded below. |
| E5-01 stale-head runs share the group | Open for AC02, which changes when admission starts. |
| E5-02, E5-04 App check text and `plain()` residuals | Partly fixed (lane and `://`); the rest is carried with C6-01 and C6-04. |
| E5-03, E5-05 wording | E5-05 fixed with C5-03 and C5-08; E5-03 open (cosmetic). |

## Dispositions of round 6 findings

The nits below are carried to the next iteration (AC02). Changes after round 6
were reviewed in rounds 7 and 8.

| Finding | Disposition |
| --- | --- |
| W6-01 merged-record proof needs a two-parent merge and full history | Accepted for now: the six merged records still have ledger rows, and the owner merges with a merge commit, which the postmerge identity check expects. Restricting merge methods is an owner setting, recorded for AC04. |
| W6-02 / C6-03 diagnostic causes and test | Carried to AC02. |
| W6-03 route kept for a rejected snapshot | Carried to AC02: the check still fails, and only the summary text is affected. |
| W6-04 / C6-01 "Lane: unclassified" in the check text | Carried to AC02. |
| W6-05 / C6-04 `plain()` residuals | Carried to AC02 (wrap the reason in a code span). |
| W6-06 / C6-02 test gaps | Carried to AC02. |
| W6-07, W6-08 grafts, buffer | Carried to AC02 (Nit). |
| F6-01 margin | Fixed above. |
| F6-02 new base | Fixed: the header and the guide record use `14b73ac0`. |
| F6-03 "its checker" | Kept: the Code verdict judged the row accurate; `generated-checksums.cjs` is listed as an oracle input in SITE-CHECK-PROFILES. |

## Decisions

- 2026-11-28, maintainer: production publishes automatically after an accepted
  merge and waits for one Approve click (AC05). Agents never approve, reject or
  review deployments.
- TRUST covers both the owner merge and the deployment approval. The owner
  accepts the residual risk in their own words before the first merge.
- Scope decision 2026-11-28: the secrets scan proves workflow guide records
  already merged into main, so a guide record needs no ledger row. This changes
  a secret-scanning exemption and is covered by CONTROL.

## Acceptance evidence

At `9639975d`: delivery-admission, observation and prototype suites 104/104,
quality-sources 44/44, `test_issue221_acceptance` 4/4, RI and RI/CI verify fresh,
repository-only security scan exit 0 (108 s locally), and the issue policy run
automated-pass for AC01, AC03 and AC06. Hosted runs, the ruleset and
environments were not observed by the reviewers.

R19 baseline (F5-08): numbered list items in the five delivery guides at
`2fee1a33` are 35 (SITE-STAGING 20, SITE-PRODUCTION 11, SITE-RELEASE-GATES 4,
REPOSITORY-WORKFLOW and SITE-CHECK-PROFILES 0), unchanged at `14b73ac0` and at
this head. The count is mechanical; the AC06 guide pass decides which of them
are owner steps.

## Issue synopsis

AC01 and AC03 are implemented and reviewed; their human gates stay open. AC02,
AC04 and AC05 are later iterations. Owner steps: TRUST, CONTROL, the merge,
RULESET, ENV-PROTECTION and FIRST-RELEASE.

## After round 6: hosted checks, Codex review and rounds 7–9

| Item | Disposition |
| --- | --- |
| Hosted Site basic checks at `aed2b05c`: content-baseline and release-controller fixtures lacked the owner merge | Fixed in `5d707401`; round 7 judged the owner rule correct for all three callers. |
| Codex code review P1: output jobs lacked the pinned media interpreter | Fixed in `dfb98dca`. |
| Codex code review P2: hosted review scripts outside `tools/quality` unprotected | Fixed in `dfb98dca`, with a closure test. |
| Codex security review | Completed with no findings. |
| C7-01 recording helper unprotected | Fixed in `285bd1af`. |
| C7-02 closure test reads literal paths one level deep | Carried to AC02. |
| C7-03 main's media pin versus an older merge-base | Accepted: it fails closed (staging required until rebase). |
| C8-01 / C8-02 record binding | Done in the round 8 record commit `938dde6b`. |
| Hosted ESLint at `938dde6b`: unused test parameter | Fixed in `397f2764`. |
| Staging run 46239359511: the prepublication security scan stopped at its 180 s deadline | The owner chose a 300 s deadline for that task only (decision card in the project thread, 2026-11-29); done in `c202ffcf`. |
| C9-01 comment says the scan ran "next to the other prepublication tasks", but it runs exclusively | Accepted as wording only; changing it would touch a covered file again. Carried to AC02. |
| C9-02 SITE-STAGING says per-process bounds "stay unchanged" | Carried to AC02 (pre-existing sentence, no number). |
| C9-03 record binding | Done in this record commit. |

TRUST: the owner accepted the residual risk in the project thread on
2026-11-28 at 21:24 UTC («Погоджую …»), recorded in the issue.

Acceptance evidence at `a1c84425`: 196/196 node tests across the delivery,
content-baseline, release-controller and quality-sources suites,
`test_issue221_acceptance` and `test_repository_intelligence` pass, RI and RI/CI
verify fresh.
