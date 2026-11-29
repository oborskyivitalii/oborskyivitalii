# Issue 221 / PR 222: round 9 Code review (delta + workflow guide verdict)

- Role: Code / changed-artifact Reviewer, a separate reviewer that did not write this code. This is my first result, written before any reconciliation.
- Candidate head: `c202ffcf728047ac0103bb0907892787f02ed05c`. Merge-base with main: `61dcabdc29a1c1c39d7ff7a9f327ec36a4f72dba`.
- Prior Code verdict: round 8 at `a1c84425` (`/tmp/review-out/iter8/code.md`, approved, guide accurate).
- Delta reviewed: `938dde6b` (records), `397f2764` (unused test parameter), `c202ffcf` (300 s security deadline).
- Prompts read at head: `agents/reviewers/README.md`, `agents/reviewers/code-review.md`, `AGENTS.md`.
- Limits:
  - Read-only on GitHub (`gh run view` of 46239359511 only).
  - Experiments ran in a local clone at `/tmp/r9clone`, with toolchain `node_modules` and the venv symlinked and git-excluded.
  - The real checkout was not modified. Its `git status` was clean.
  - The git env vars were unset for all node and python runs.
  - I did not run the full security scanner, because the delta does not touch the scanner or the ledger.

## Checks run (at c202ffcf)

| Check | Result |
| --- | --- |
| `node --test` on prepublication-reuse, publication-records, delivery-observation | 99/99 pass |
| Mutation: security deadline back to 180 s | prepublication-reuse #4 and publication-records #17 fail |
| Mutation: `lint` also given 300 s | publication-records #17 fails, so the "only security" assertion has teeth |
| ESLint (`tools/quality/eslint.config.cjs`, `--max-warnings 0`) on the 4 changed JS files | pass |
| Prettier (`tools/quality/prettier.config.json`) `--check` on the same files | pass |
| `python3 tools/check_ri_ci.py verify` | pass, 17 checks, source_digest `3da173ba…fa59` |
| `guide-scope` at 61dcabdc..c202ffcf | `review-required`, `scope_sha256 6c5bf47655ecd8e57a33b789b6e4432be9110b910fb47d000bbe8f8a28054efd`, 29 paths. This matches the author's value. |
| `guide-review` at c202ffcf | refuses the stale record (`ad114ee2…`, 26 paths). This is expected before the record commit. |
| Simulated record commit (record base, scope and paths rewritten from guide-scope, then committed) | `reviewed-updated`. Scope stays `6c5bf476…` with 29 paths. |

## Delta

### 938dde6b: records only

- Changed files:
  - `review/issue-221` round records and the guide record;
  - removal of the iteration 7 and 8 report copies (the record cites the pinned copy at 884c92fd);
  - the `.github/repository-paths.json` purpose line;
  - the RI digests.
- No code or control changed.

### 397f2764: unused parameter removed

- `(t) =>` became `() =>` in one `delivery-observation` test.
- No behaviour change. ESLint now passes.
- The commit carries `Refs #221`.

### c202ffcf: 300 s security deadline

- Where: `tools/quality/local.cjs:557-564`, the `execution.timeout` of `preparePrepublication`.
- What it does:
  - `task.id === 'security'` gets `300000`.
  - `source-tests` (without shards) keeps `wrapperTimeout` (630 s).
  - Every other task keeps `180000`.
- The change is correct and minimal:
  - The id `security` is unique. It comes from the `['lint','security','advisories']` scanner loop, so only `scanners.cjs security` is affected.
  - `lint` and `advisories` stay at 180 s.
  - The runner fallbacks `{ timeout: 180000 }` in `prepublication-runner.cjs:99,124` only apply when `execution()` throws, and the change correctly leaves them alone.
  - No consumer pins `timeoutMs`. `prepublication.cjs` reuse and authentication do not compare deadlines (grep for `timeoutMs`, `180000` and `300000` over `tools/` and the workflows).
- Tests:
  - `prepublication-reuse` pins security at 300000.
  - `publication-records` now records `[command, timeout]` pairs. It asserts 300000 for `scanners.cjs security` and 180000 for every other non-source task.
  - Both tests are proven sensitive by mutation.
- Evidence for the cause, from run 46239359511 (Site PR preview and staging, `issue_comment`, head 61dcabdc), `build` job:
  - The security row shows `signal SIGTERM`, `timeoutMs 180000`, `elapsedMs 180027`.
  - Every other row passed well inside 180 s. The longest was `python-tests` at 81 s.
- Job budget:
  - The calling `build` job (`site-color-review.yml:385`) has `timeout-minutes: 20`. It took about 6 min in that run (07:52:48 to 07:58:56), and the preflight step took about 5 min.
  - The `build` job of `site-release-checks.yml:152` also has `timeout-minutes: 20`.
  - The extra 120 s at most still leaves about 12 min of headroom.
  - Security is exclusive, so its deadline adds to the critical path. Even so, the worst case of the new deadline fits.
- Routing: `tools/quality/local.cjs` is in the protected `tools/quality/**` oracle group, so this PR keeps staging. The guide's "test-oracle inputs keep staging" covers it.
- Guides:
  - `grep -rn 180 guides/` finds only a run id (`SITE-STAGING.md:470`).
  - No guide states the 180 s scanner deadline, so none is now wrong. See C9-02 for one generic sentence.

## Findings

### C9-01: Low (nonblocking). The code comment's cause wording is inaccurate

- Location: `tools/quality/local.cjs:560-561`, "the security scan ran past 180 s next to the other prepublication tasks". The c202ffcf commit message says the same.
- Evidence: `local.cjs:417` marks `security` as `exclusive`. In `prepublication-runner.cjs` `advance()`, an exclusive task starts only when nothing else is running, and blocks new starts while it runs. In run 46239359511 the scan therefore ran alone for its 180 s.
- Mechanism: the comment suggests contention with other tasks as the cause. A later reader may then try "fixing" the slot scheduling, or may expect the deadline to fall back when slots change.
- The actual difference from Site basic checks (116 s) is the environment, the scan target and the prepublication context, not concurrent guards.
- Treatment (optional): reword the comment to something like "ran past 180 s in staging prepublication (116 s in Site basic checks)". The behaviour is unaffected.

### C9-02: Info (nonblocking). A generic guide sentence now reads slightly stale

- Location: `guides/SITE-STAGING.md:618`, "Commands, per-process time/output bounds, failure retention and the overall controller budget stay unchanged."
- This line predates the PR (commits 3a0b20b3 and e24168ea). It describes the two-slot change relative to the serial runner, and it states no number.
- Read as a present-tense statement, "per-process time bounds stay unchanged" no longer holds for the security scan.
- `guides/SITE-STAGING.md` is a covered path, so editing it would change the guide scope.
- Treatment (optional): either leave it as is, since it is historical context and not a contract number, or add one clause in a later control change, for example "the security scan has a 300-second process deadline (issue 221)". It is not required for this PR.

### C9-03: Info. The guide record is stale at this head (expected, fixed by the record commit)

- `review/issue-221/workflow-guide-evidence.json` still has `scope_sha256 ad114ee2…` and 26 paths, and `guide-review` refuses it.
- The simulated record commit with the guide-scope output is `reviewed-updated`, with the same `6c5bf476…` and 29 paths.
- The three new paths are:
  - `tests/prepublication-reuse.test.cjs`
  - `tests/publication-records.test.cjs`
  - `tools/quality/local.cjs`
- The record commit must take `scope_sha256` and `paths` from guide-scope run at its own final head. This repeats C8-01: `.github/repository-paths.json` and `.github/ri-ci-map.json` are covered, so editing their bytes changes the scope.
- The rationale's delta list should mention the 300 s security deadline.

## Workflow guide verdict

- Command: `python3 tools/check_ri_ci.py guide-scope --base-sha 61dcabdc29a1c1c39d7ff7a9f327ec36a4f72dba --head-sha c202ffcf728047ac0103bb0907892787f02ed05c`.
  - Output: `decision: review-required`, `parser_required: true`, `scope_sha256: 6c5bf47655ecd8e57a33b789b6e4432be9110b910fb47d000bbe8f8a28054efd`, 29 paths. This confirms the author's 6c5bf476… and 29 paths.
  - The 29 paths are the round 8 set of 26 plus `tests/prepublication-reuse.test.cjs`, `tests/publication-records.test.cjs` and `tools/quality/local.cjs`.
- Sections reviewed (`guides/REPOSITORY-WORKFLOW.md`): **"Keeping this guide current"** and **"Delivery routes and controls"**.
- Unchanged since a1c84425: the guide, every workflow, `tools/check_ri_ci.py`, the `delivery-*` tools, `output-digest`, `generated-checksums` and `tools/staging` (`git diff --stat a1c84425 c202ffcf` on these is empty).
- Accuracy at c202ffcf: **accurate**.
  - "Keeping this guide current":
    - The procedure (run guide-scope, enter base, scope, paths, sections, reviewer_execution, disposition and rationale) matches the checker.
    - The admission recompute against the merge-base and the refusal of mismatched records match: the stale record is refused, and the fresh simulated record is `reviewed-updated`.
    - "A change to the base, covered source or guide bytes requires a fresh record" is shown by this very delta: `local.cjs` and the two tests entered the scope.
  - "Delivery routes and controls":
    - The routes, the automatic admission with dispatch as an owner retry, the secretless output comparison, staging kept for test-oracle inputs (which covers `tools/quality/local.cjs`), the strict rule and postmerge identity, the owner merge as trust decision and the TRUST gate are all unchanged in the code and match it.
    - The guide gives no prepublication per-task deadline, so the 300 s change makes nothing in these sections wrong.
    - "Independent preflight guards still run on shard failure" still holds: the shards path is unchanged.
- Disposition: **updated**. `guides/REPOSITORY-WORKFLOW.md` differs from main (`git diff 61dcabdc c202ffcf`, 46+/26-), and the updated sections describe the code at this head.
- Suggested rationale:

  > "The guide describes the in-tree record that protected Change admission recomputes against the merge-base of main and the PR head, the secretless public output comparison whose route rows decide when staging is waived, Change admission starting automatically with dispatch only as an owner retry, and the owner's manual merge as the trust decision. The later deltas (owner-merge fixtures, the pinned media interpreter, the hosted review oracles and their recording helper, the merge of PR 225, and the 300-second prepublication security deadline in the protected tools/quality oracle group) are covered by that wording; oracle and deadline details are in their owners. The round 9 Code Reviewer checked both sections against the code at c202ffcf and found them accurate."

- Condition: the verdict carries to the record head only if the record commit changes nothing but `review/issue-221` files, `.github/repository-paths.json` metadata and RI/RI-CI digests, with no change to any guide or covered control logic. `scope_sha256` and `paths` must come from guide-scope at that final head.

## Verdict

**Approve the round 9 delta at c202ffcf.** There are no blockers.
- The 300 s security deadline is correct and minimal:
  - Only the `security` task changes. `lint`, `advisories` and the other tasks stay at 180 s, and `source-tests` keeps its wrapper deadline.
  - Both tests pin the change, and mutation shows they catch it.
  - The 20 min build jobs have ample room.
  - No guide states the old 180 s value.
- 397f2764 and 938dde6b are clean.
- Nonblocking: C9-01 (comment wording: the scan runs exclusively, not beside other tasks) and C9-02 (the generic "per-process bounds stay unchanged" sentence in SITE-STAGING).
- Required for record acceptance (not a code blocker): C9-03, a fresh guide record from guide-scope at the final record head.
- This review supplies no owner, merge or release approval.
