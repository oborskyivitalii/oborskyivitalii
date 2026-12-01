# Code Review, round 9: PR 241 (issue 221 AC04 part 2)

- Role: Code / Artifact Reviewer. Fresh, independent, nonauthor execution. No author conversation and no peer verdicts were read.
- Contracts read: agents/reviewers/code-review.md, agents/reviewers/README.md, guides/CODE-STYLE.md.
- Repository: /home/user/oborskyivitalii, branch work/issue-221-drift, HEAD 57a2e1e609804b23b4b76dba2a9492b2e19a999f. The working tree is clean.
- Scope: the delta 0e051b10b3b2cb220340d8186d73db807066e809..57a2e1e6, which is 13 commits (20ef34bf..57a2e1e6). Earlier rounds covered everything up to 0e051b10.
- Nothing was modified, committed, pushed or posted.

## Verdict: ACCEPT

There are no blocking or major findings. Two minor findings and four nits are listed below. None of them needs a change before merge.

## Checks run

| Check | Result |
|---|---|
| `node --test tests/prototype-admission.test.cjs tests/review-flow.test.cjs tests/main-restage.test.cjs` | 104/104 pass, 0 fail, about 17 s. Log: /tmp/r9/code-tests.log |
| ESLint (pinned toolchain, repository config, `--no-ignore --no-inline-config`) on admission.cjs, review-flow.cjs and the 3 test files | 0 errors, 0 warnings in all 5 files |
| Bandit row bindings | Recomputed with the verifier's own algorithm (`sha256` of the whole file; `sha256` of line N after splitting on `\r?\n`). All 13 tools/check_ri_ci.py rows and all 16 tools/issue_acceptance.py rows match the current bytes. The B105 row is now at line 762, and its line hash is unchanged. |
| Secrets ledger IDs | `sha1("f2229e70…a104") = 3aaac947…be21` and `sha1(line_sha256 of the line-744 rows, "ab29d7dc…79b7") = edc5abd3…c7df`. Both match the two new rows. |
| Bandit raw report | Not run: bandit is not installed here. The claim that the raw report matches was not observed. Only the bindings were checked. |

## 1. admission.cjs: controller() moves to the main-history rule

- **Source.** At tools/staging/admission.cjs:58-66, controller() is now async and calls `flow.controllerInHistory`. That function still runs `controller(context, main, {history:true})`, so these checks remain:
  - the event allowlist;
  - the stage comment and owner trigger rules;
  - `ref == refs/heads/main`;
  - `main.protected`.

  It then adds `compare(context.sha...main)` and requires status `ahead` or `identical` (review-flow.cjs:91-107). The tip-equality check is the only thing dropped. This is the same rule the promote job already uses at site-color-review.yml:1024 and that publish uses at line 731.
- **Callers.** Both call sites in the repository await the result:
  - site-color-review.yml:306 (`begin-admission`);
  - site-color-review.yml:1163 (`merge-admission`).

  There are no other callers (grep over *.cjs, *.yml and *.md). Both jobs have `contents: read`, which the compare API needs.
- **Error paths.**
  - begin: the check runs before `checks.create`. A history or compare failure therefore creates no check, the job fails, and `candidate` and `promote` are skipped. This fails closed, as before.
  - merge-admission: a throw goes to the existing catch, which calls `finishMergeAdmission(..., 'failure')`. This also fails closed.
  - The new test asserts `api.writes.length === 0` on rejection.
- **Did anything else rely on the strict tip?** `requireAdmission`, `lease`, the `pr.base` checks and `stagingEvidence`/`identityReport` do not use `main.commit.sha`. The only remaining use is the human-readable summary at admission.cjs:145-146 (see N1). Nothing parses that summary: a grep for "Protected main" finds only prose.
- **Tests.** In tests/prototype-admission.test.cjs:204-243:
  - accept: `ahead` and `identical`, each with a moved main tip;
  - reject: `diverged` and `behind`, for both begin and publish;
  - the exact compare basehead is asserted.

  Against the old code, the moved-main accept case would throw "main moved during this run", so the test detects the regression. The test at line 185 also pins that the PR head is never compared with current main.
- **Documentation.** The SITE-STAGING.md:429-431 wording matches the code.

## 2. review-flow.cjs: latestRecovery / findRecovery

- **What changed.** A writer's newest promoted run now returns `{finished, error}` instead of throwing. This covers two cases:
  - a failed legacy mirror-recovery;
  - an expired recovery artifact.

  findRecovery picks the largest `finished` across the two writers and raises only if the winner carries an error (review-flow.cjs:533-576).
- **Correctness.** Within one writer the loop still stops at the first promoted run, as before. Across writers, the newest promotion is the one the shared `author-cloudflare-staging-alias` concurrency group serialized last; both workflows' promote jobs use that group. An error in the newest promotion is still raised. An error in an older writer's history is ignored, which is the intended fix (Codex finding).
- **Safety is not weakened.** Both promote jobs then run `review-flow.cjs prior "$REVIEW_STABLE" previous/recovery.json` (site-color-review.yml:1013, site-main-restage.yml:~616). In priorStable (review-flow.cjs:617-640), the served `sourceCommit` and `publicDigest` must equal the selected record. A wrong selection therefore fails closed, whatever its cause:
  - an ordering anomaly;
  - a missing `completed_at` (M1);
  - a tie (N2);
  - run-creation order differing from promote order inside one writer (pre-existing).

  The live package must still have valid, unexpired recovery that matches what is served.
- **In-progress runs.** The current run is excluded by `runId`. A queued or running promote has no `success` conclusion and is skipped. A finished promote in a still-running run counts, as documented. The mirror-recovery job no longer exists in any workflow (tests/prototype-admission.test.cjs:464 asserts it is absent), so that branch only judges historical runs. Behaviour there is unchanged: a pending or failed mirror on the newest run still blocks.
- **Tests.** tests/review-flow.test.cjs:1277-1355 covers:
  - an older PR writer that is expired or has a failed mirror, beside a newer main writer: newer main is returned;
  - a newest main writer that is expired: rejects with /recovery expired/;
  - a newest main writer with a failed mirror: rejects with /requires reconciliation/;
  - a newer PR writer beside an older, expired main writer: the PR record is returned.

  Against the old code, the "older expired PR record" case throws, so the test detects the regression.

## 3. tests/main-restage.test.cjs WB4-3

- The stand-in `npm` is `#!/bin/sh` + `exec sleep 30`, with mode 0755, prepended to PATH. Because of `exec`, spawnSync's SIGTERM on timeout reaches `sleep` directly, and no orphan keeps the pipes open.
- output-digest.cjs:48-69 passes `PATH` through and resolves `'npm'` by name (line 95). The exact reason `npm timed out after 1000 ms` and `durationMs < 30000` are asserted. The outcome no longer depends on how fast the npm cache or the network is.
- The test assumes `tools/publishing/toolchain/package-lock.json` exists at HEAD. It does today. If it is removed, the assertion fails explicitly rather than passing silently.

## 4. Triage rows

- **bandit-policy.json.** The rows were stale at 0e051b10 because tools/check_ri_ci.py changed in 03aec95f, before this delta. They are now rebound:
  - source `b1e84510…` becomes `f2229e70…`;
  - B105 moves from 752 to 762, with the same line hash;
  - B607 and B603 rows are added at line 744 for `single_merge_base`.

  The rationales are accurate. `single_merge_base` uses a fixed argv with no shell. Its only caller (check_ri_ci.py:740) passes the event base SHA and a head already checked against HEAD. A result with more than one merge-base raises. See N3 for a small precision point. `reviewBy` stays at 2026-12-06, which is the policy-wide value the verifier requires.
- **secrets-publication.json.** There are two appended false-positive rows with the correct sha1 IDs, and the scope sentence is appended. See N4 on the wording of the second reason.

## Findings

### M1 (minor): a missing `completed_at` is treated as time 0, which can hide an error on the newest promotion

- **Where:** tools/staging/review-flow.cjs:533 and 573-575.
- **Mechanism:** `Date.parse(promote.completed_at || '') || 0`. If the API omits or garbles `completed_at` on the newest promotion and that promotion carries an error, any record from the other writer wins and the error is never raised. Before this change the error threw regardless of its timestamp.
- **Impact:** low. priorStable still rejects the run when the served revision differs from the record it selected. So this weakens the diagnostic ("recovery expired" turns into "stable differs from retained CI recovery"), not safety. AC04: recovery selection.
- **Treatment (optional):** treat a successful promote with an unparsable `completed_at` as an error, or fail closed on it.

### M2 (minor): test gaps in the cross-writer selection

- **Where:** tests/review-flow.test.cjs:1277-1355.
- **Gaps:** these cases have no test:
  - the PR writer (evaluated first) newest and erroring while main is older and valid;
  - equal `finished` values;
  - a missing `completed_at`;
  - an in-progress run whose promote succeeded, in the two-writer setting.

  The code is symmetric, so the risk is low. AC04: test oracle completeness.
- **Treatment (optional):** add the PR-newest-error case and a tie case.

### N1 (nit): the admission summary names the current main tip, not the controller

- **Where:** tools/staging/admission.cjs:145-146.
- **Detail:** "Protected main: <main.commit.sha>" now records the tip at merge-admission time, which can differ from the controller `context.sha` that was actually checked to be in history. It would be more precise to state both, for example "controller X in protected main Y". Nothing parses this text.

### N2 (nit): a tie prefers a found record over an error

- **Where:** tools/staging/review-flow.cjs:573.
- **Detail:** `>` keeps the first writer on a tie. If the PR writer is found and main errors with the same timestamp, the error is dropped. If the PR writer errors and main is found, the error is raised. `completed_at` has one-second resolution, but the alias concurrency group makes two promote completions in the same second practically impossible, and priorStable is the backstop.
- **Suggestion:** on a tie, prefer the error.

### N3 (nit): the Bandit rationale slightly understates the source change

- **Where:** tools/quality/bandit-policy.json, the rebound check_ri_ci.py rows.
- **Detail:** "the source changed only by adding single_merge_base". The 03aec95f diff also changes the `pull_request_guide_review` return line so that it calls `single_merge_base`. That line is not a finding line, so the claim is materially accurate.
- **Policy scope:** the policy-level `scope` text records issue199's rebinding but has no matching issue221 sentence. Issue199 set the precedent of adding one.

### N4 (nit): the second secrets reason describes the line loosely

- **Where:** tools/quality/secrets-publication.json, row edc5abd3….
- **Detail:** the reason says "the reviewed single_merge_base git merge-base line". The hashed line is check_ri_ci.py:744, `bases = subprocess.check_output(`, which is the start of that call. The meaning is clear.

## Limits

- No provider or GitHub API calls were made.
- The compare-API semantics (`ahead`/`identical` meaning the controller is an ancestor of main) were taken from GitHub's documented behaviour.
- The Bandit raw report and a full security run were not reproduced.
- Workflow YAML was inspected statically, not executed.
- Mutation-style regression detection was established by reading the old code paths against the new tests. The old code was not executed.

This review is not owner or release approval.
