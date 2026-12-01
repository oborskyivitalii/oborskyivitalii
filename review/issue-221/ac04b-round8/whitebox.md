# PR 241 round 8: White-box QA final delta review (issue 221 AC04 part 2, DRIFT and BASE)

- Role: White-box QA. First judgment for round 8 (delta). Prompts read at the candidate: agents/reviewers/README.md (sha256 725c8432ec1f2fea...) and agents/reviewers/white-box-qa.md (sha256 832762ea95a540fd...).
- Candidate: `d99ab4c12829d70a8b77d52634b9ffa8b045b99e` (work/issue-221-drift). Fix commit under test: `b5e4fc2f`. Against round 7's a02912c1, the code delta is tools/staging/main-restage.cjs (clearsViolation stops at a listed record that does not authenticate; comment change in outcome), tests/main-restage.test.cjs (+4 tests, +2 assertions in test 57), a comment line in .github/workflows/site-main-restage.yml (the `loud` expression and the status-close `needs` are byte-unchanged), one guide sentence, the AC04 DRIFT dispatch sentence and a plan deviation. The other commits (a2a902a7, 548e91ae, d99ab4c1) change only review records and repository intelligence.
- Prior input: my role's round 7 report (git 7dd36638, review/issue-221/ac04b-round7/whitebox.md) and its mutant definitions (/tmp/review-out/iter7/prB-r7-whitebox-mutants/m7.json). I read no round 7 or round 8 peer report. The round 7 rows in the rounds file were read only as claims to check.
- Isolation: detached worktree `/tmp/wbqa8` at the candidate, with node_modules symlinked for tools/quality/toolchain and tools/publishing/toolchain. GIT_CONFIG_* and GIT_ASKPASS were unset for every run. Nothing was edited in /home/user/oborskyivitalii. No commits and no GitHub writes. The worktree was removed at the end (`git worktree remove --force /tmp/wbqa8`, `git worktree prune`). Other worktrees that are listed were not created by this review.
- Material: /tmp/review-out/iter8/prB-r8-whitebox-mutants/. It holds mut.py (the round 7 harness pointed at /tmp/wbqa8), mut2.py (the same, but it logs the output tail), m8.py, m8.json, r8.json and r8.log (main run), m8-confirm.json and r8-confirm.log (probe confirmation), m8-wide.json and r8-wide.log (the wider suites), zz-wb8-probe.test.cjs (probes P5 and P6), and base-*.log.

## Verdict

**Accept: no blocking, major or minor findings; 2 nits.** Every round 7 survivor named in the request now fails the suite: AR14, AR22, SB2, SB3, W4, W6, W7, AR25, AR26 and CV9. The Round 7 disposition ("Each listed mutant (AR14, AR22, SB2, SB3, W6, AR25, AR26, CV9) now fails the suite") is true. W4 and W7 were not in that list, and they are killed too. The new stop at a listed record that does not authenticate is pinned against removal, inversion and skipping (CV12, CV14, CV17). Two non-equivalent survivors remain in the clearing walk, which only produces a best-effort disclosure. One survivor outside the delta, in status-close, is recorded below with no finding.

| Rank | ID | Severity | Location | Surviving mutant | Written claim contradicted |
|---|---|---|---|---|---|
| 1 | WB8-1 | Nit | tools/staging/main-restage.cjs:565-569 | **CV15**: the `if (listed && !value) return false;` check moves after the `mergeTrust(entry.sha) === 'violation'` check | The code comment at :566-567, the commit message and the Round 7 disposition for F7-1: "the clearing walk stops without a note at a listed record that does not authenticate" |
| 2 | WB8-2 | Nit | tools/staging/main-restage.cjs:564 (and :19 `walkLimit`) | **CV9-4, CV9-5, CV9-49**: the walk is limited to 4, 5 or 49 commits instead of 50 | Guide SITE-STAGING.md:759: "within 50 commits" (the round 7 nit WB7-5 asked for a test with a violation three or more commits back; that test was added and kills CV9 at a limit of 2 or 3) |

## Executed checks (unmodified candidate)

| Command | Result |
|---|---|
| `node --test tests/main-restage.test.cjs` | 65 pass, 0 fail (4.4 s), base-main-restage.log |
| `node --test tests/staging.test.cjs` | exit 0, base-staging.log |
| `node --test tests/review-flow.test.cjs` | exit 0, base-review-flow.log |
| `python3 -m pytest -q -x test_issue221_acceptance.py` (in tests/) | 8 passed (104 s). This includes test_merge_drift and test_base_binding |
| Probes P5 and P6 (`node --test --test-name-pattern PROBE`, a scratch copy of the suite plus 2 probes) | 2 ok on the candidate |

A harness note on the record: if a scratch `tests/zz-*.test.cjs` file is in the tree, staging test 19 fails, because a new test file has no test-profile row. The probe confirmation therefore ran with the probe file present, and the wider runs ran only after it was moved out and the clean baselines were re-taken. The first wider run had a path bug: the pytest path was resolved from tests/, so pytest found no file and reported "file not found". Those false "killed" results for W12 and W13 were discarded and both were re-run. The final result is in r8-wide.log.

## Accounting

- m8.json has 37 mutants, all run against tests/main-restage.test.cjs: 31 killed, 6 survived, 0 bad matches.
- Round 7 survivors re-run (the same text as m7.json): AR14, AR22, SB2, SB3, W4, W6, W7, AR25 and AR26 are all killed. The killing tests are 57, 62, 64 and 65 (see r8.log).
- CV9 had to be re-expressed, because its round 7 text no longer matches. The walk limit was tried at 2, 3, 4, 5 and 49. Limits 2 and 3 are killed by test 63. Limits 4, 5 and 49 survive the suite and are killed by probe P6 (WB8-2).
- New clearsViolation delta mutants:
  - CV12 (the new check removed): killed by 63.
  - CV13 (`!value`, so an unlisted commit also stops the walk): killed by 50 and 63.
  - CV14 (an unauthenticated record returns true): killed by 63.
  - CV16 (`listed = true`): killed by 50 and 63.
  - CV17 (`continue` in place of `return false`): killed by 63.
  - CV18 (the stop at an owner record removed): killed by 50 and 59.
  - CV19 (a violation record ignored): killed by 43.
  - CV20 (the walk skips the first parent): killed by 43, 50 and 59.
  - CV15 (the check reordered): survived the suite and was killed by probe P5 (WB8-1).
- Status-close loud and needs mutants:
  - W8 (`||violation` dropped), W9 (the notify term dropped), W10 (the failed term dropped) and W11 (`notify===true` becomes truthy `notify`): killed by 64, and W9 and W11 also by 60.
  - W4 with each other needs entry dropped (resolve, status-open, decide, candidate, staging-source-shard, build, full, record): each is killed by 53 or 64.
  - W12 (`always() &&` dropped from status-close `if`) and W13 (`==='false'` becomes `!=='true'` for `violation`) survived main-restage, staging, review-flow and test_issue221_acceptance.py (r8-wide.log). They are classified below.

### Survivors classified with no finding

- **W13** is equivalent. RESTAGE_OWNER_MERGE comes from `resolve`'s `owner_merge: String(merge.ownerMerge)` (site-main-restage.yml:82). `ownerMerge()` (main-restage.cjs:50-58) returns a boolean or throws. status-close runs only when status-open succeeded, and status-open needs `resolve` with `proceed == 'true'`, which is set in the same output object. The value is therefore always `'true'` or `'false'` when status-close runs.
- **W12** (status-close `if: always() && ...` becomes `if: needs.status-open.result == 'success'`) is outside the requested delta. That line did not change in b5e4fc2f, and no earlier round's mutation set touched it. It is not equivalent under GitHub semantics: without `always()`, a job whose needs failed is skipped. A failed decide, candidate, shard, build, full, promote or record job would then leave the `Main staging` check in progress, with no red conclusion, no named job and no comment. That conflicts with the guide (SITE-STAGING.md:770-772, "that failure stays red and names the job") and with DRIFT's "then names the failed job". The DRIFT qualifier "(gate wiring checked as text)" covers the gate placeholders, which test 53 checks, but no text assertion covers `always()`. I record it here for the orchestrator, not as a delta finding. The treatment would be a one-line assertion in test 64 or 53 that the status-close `if:` starts with `always()`. No actionlint or GitHub run was used.

## Findings

### WB8-1 (Nit): the "stop at an unauthenticated record" rule is pinned only where that commit's own merge is an owner merge

- Location: tools/staging/main-restage.cjs:565-571. Test: tests/main-restage.test.cjs, test 63 ("clearing walk: ... an unauthenticated record stops it (WB7-5, F7-1)"), second half.
- Mutant CV15 moves `if (listed && !value) return false;` after `if ((await mergeTrust(github, context, entry.sha)) === 'violation') return true;`.
- Why it survives: in test 63 the unauthenticated record sits on P2, whose own PR is an owner merge. The mutant still reaches `return false` there.
- Proof that it is not equivalent: probe P5 has the same fixture, except that P2's PR has `auto_merge_enabled` on its timeline. It expects a restage with no "clears an earlier" note. P5 passes on the candidate and kills CV15.
- Claim contradicted: the code comment ("stop without a note rather than claim a clearing"), the b5e4fc2f message and the Round 7 F7-1 disposition all say the walk stops without a note at a listed record that does not authenticate. Under the mutant, a note is emitted when that record's commit is itself a violation.
- Impact: disclosure only, because clearsViolation never decides anything. The mutant's note would arguably be true in that case: a violation at P2 with nothing cleared between P2 and M is cleared by M. So the candidate is the conservative behaviour, and the risk is regression of a stated rule, not a wrong decision.
- Treatment (optional): add P5's case to test 63.

### WB8-2 (Nit): the walk bound of 50 is not pinned at the bound

- Location: tools/staging/main-restage.cjs:564 (`firstParents(..., head.parents[0])` with the default `walkLimit` of 50).
- Mutants: limits of 4, 5 and 49 survive. Test 63 places the violation 4 commits back, so any limit of 4 or more passes.
- Proof: probe P6 builds 51 owner merges plus one violation. A violation at index 49 (the 50th commit) must give the note, and one at index 50 must not. P6 passes on the candidate and kills CV9-4, CV9-5 and CV9-49.
- Claim: guide line 759, "within 50 commits". The round 7 disposition claim, "CV9 now fails", is literally true for the CV9 mutant (a limit of 2).
- Impact: best-effort disclosure only.
- Treatment (optional): add P6, or accept it as a best-effort bound.

## Round 7 disposition check (rounds file lines 169-174)

| Disposition | Check | Result |
|---|---|---|
| WB7-1 to WB7-5: "Each listed mutant (AR14, AR22, SB2, SB3, W6, AR25, AR26, CV9) now fails the suite" | Re-ran the exact round 7 mutant texts. CV9 was re-expressed at limits 2 and 3 | True. W4 and W7 (also part of WB7-3) are killed too |
| F7-1: the walk stops without a note at a listed record that does not authenticate | CV12, CV14, CV16, CV17 and CV15 | Pinned for removal, inversion and skipping. Reordering survives (WB8-1, nit) |
| F7-2, R7-m1: the dispatch claim names only the decision's lookups | The AC04 text and the test 58 title were read. The dispatch mutants (D1 to D6) were killed in round 7 and that code did not change in b5e4fc2f | Consistent. Round 7 evidence reused, not re-executed |
| R7-n1, R7-n3: comments in outcome and the workflow, the guide's cancelled-decision exception, the plan's terminal-status deviation | Read main-restage.cjs:828-841, site-main-restage.yml:840-842, SITE-STAGING.md:769-770 and the drift plan | Consistent with `notify: !mainMoved` and the `loud` expression, which W9, W11 and test 60 pin |
| R7-n2: the moved-main text says "the newer main is decided by its own run" | main-restage.cjs:837 and :857 | True |
| Accepted n7-1, n7-2 | Not mutated (accepted, unchanged) | n/a |

## Risk to test matrix (delta)

| Risk | Structural fault | Oracle | Check |
|---|---|---|---|
| A clearing claim over unverified history | The stop at an unauthenticated listed record is removed, inverted, skipped or reordered | F7-1 rule, guide | Test 63 (CV12, CV14, CV17); P5 proposed (CV15) |
| A disclosure misses a violation deep in history | Walk bound lowered | Guide "within 50" | Test 63 (limits 2 and 3); P6 proposed (4, 5, 49) |
| Supersession by an older or unattested record | SB2, SB3 | Guide table "newer main commit" and Sigstore trust | Test 62 |
| The cancelled-on-main or failed run is quiet | `loud` terms dropped or weakened | DRIFT cancelled-decision sentence, guide | Tests 64 and 60 (W6 to W11) |
| The status-close outcome lacks a job result | A `needs` entry is dropped | DRIFT gate wiring, round 6 PROMOTE wiring | Tests 53 and 64 (W4 and every per-job variant) |
| Production refuses valid staged-head or carried records | AR14, AR22, AR25, AR26 | WB5-1 claim, DRIFT production text | Tests 57 and 65 |
| status-close skipped after a failure | `always()` dropped | Guide "stays red and names the job" | Not covered (W12, outside the delta, recorded above) |

## Uncovered or not executed

- No actionlint and no GitHub load-time validation of the workflow mutants. No live GitHub or Sigstore behaviour was observed; that remains DRIFT-RUN.
- BASE helpers did not change in this delta and were not mutated. test_base_binding passed on the clean candidate.
- staging-policy.cjs did not change in b5e4fc2f. Only the round 7 AR mutants were re-run against it, not a fresh pass.
- Probes P5 and P6 are proposals kept in the mutants folder. They are not tests in the candidate.
