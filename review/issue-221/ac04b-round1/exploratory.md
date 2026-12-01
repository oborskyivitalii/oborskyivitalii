# PR 241 (issue 221 AC04 part 2): Exploratory / Interaction QA, round 1

Reviewer role: Exploratory / Interaction QA. Independent first judgment, written before any peer reconciliation.

## Identities and environment

- Candidate: PR 241, branch work/issue-221-drift, head `ee93f6067a4b1855821ee3cc9edc9f708dc134f6`. Base (merge-base) `6dbe29db084d729a61a049a8d5bd0e65e0514383`. Live PR: draft, `mergeable_state: blocked`, base sha 6dbe29db.
- Contract: agents/reviewers/README.md (blob 68796daa) and agents/reviewers/exploratory-interaction-qa.md (blob 8b07e0a4), both at the candidate head. Packet: /tmp/iter3/prB-packet.md. PR body: /tmp/iter3/prB-body.md.
- Environment: container, read-only `gh api` REST. Scratch clone /tmp/expB-r1/wt (shared clone, checked out at base and head). Scratch scripts /tmp/expB-r1/chain.cjs and /tmp/expB-r1/taint.cjs. Nothing was written to the repository or to GitHub.
- Limits: I could not run GitHub Actions. Every workflow journey below is a trace of the YAML and the code paths at the head, plus a scratch run of the pure Node modules (`main-restage.cjs`, `delivery-git.cjs`, `delivery-observation.cjs`) with GitHub stubs. A tabletop trace does not prove runner behaviour. Cloudflare, Sigstore and environment protection are not exercised.

## Charter

Walk the owner-visible end-to-end sequences of the new main restage and its readers. For each one, check what runs, what the owner sees (checks, comments, run failures), and whether anything fails open, deadlocks, or blocks merges unexpectedly. Bound: the 13 journeys the caller named plus the live CI state. Time bound: one session.

## Live CI on PR 241 head (read-only `gh api`)

`commits/ee93f606/check-runs`:
- Site basic checks, Local navigation checks, Issue acceptance evidence: every job **skipped** (draft deferral). `checks`, `Local navigation and RI freshness` and `Owning issue deterministic acceptance mapping` have not run on this head.
- Site preview PR #241 (run 46635216866, `pull_request`): job `target` **failure**. Log: `TypeError: require(...).mergeBase is not a function` (2026-12-01T11:19:33Z). Every downstream job is skipped.
- Change admission: failure, title "blocked", blocker "Draft-deferred". Staging admission: failure ("Change admission blocked"). Both are expected for a draft.
- Development environment `container`: success. Delivery routing observation: success.
- Ruleset on main (`rules/branches/main`): required contexts `checks`, `Local navigation and RI freshness`, `Change admission`, `Owning issue deterministic acceptance mapping`. `strict_required_status_checks_policy: true`.

So CI shows no executed evidence for this head yet. The only real execution failed (finding B3).

Local: `node --test tests/main-restage.test.cjs` at the head in the scratch clone: 14/14 pass (after linking the toolchain node_modules; without them test 14 fails with MODULE_NOT_FOUND `yaml`, which is environment only).

## Journeys (expected and observed)

| # | Journey | Result |
|---|---|---|
| J1 | Equal-output merge, tree identical | Pass (trace). Identity job passes. Restage `decide` → staged-head (compareEqual, two parents, accepted PR staging) → `record` → `Main staging` success. No comment (`loud` false). Production uses the unchanged identical-tree path. |
| J2 | Equal-output drifted merge (staging was waived) | Pass with a caveat. No PR staging evidence, so staged-head is not possible. It carries from the nearest recorded ancestor if the digest is equal. Quiet. Until records exist (bootstrap), or after a 90-day gap, it restages instead and posts a "restaged" comment. That is fail-safe, but noisy. The caveat is B1. |
| J3 | Drifted merge, different output | Pass (trace). Restage → candidate → 8 shards → build → publish → full → lock → promote → record. `Main staging` success. A comment goes to the PR and the owning issue. |
| J4 | Two merges in quick succession (M1, then M2) | **Fail (owner-facing).** See M1. The M1 run is rejected at `publish` or `deploy-lock` because main moved, and is reported as a red failure that tells the owner to retry by dispatch. That retry is impossible. |
| J5 | Merge while a PR staging holds the lock | Pass (trace). `deploy-lock` waits up to 60 minutes (`stillWanted` = main still M; `isStale` = holder run completed). `lock.identity` reads both holder kinds. Promotion is serialized. A PR staging that promotes after the restage overwrites the alias with PR content. That is the same as before. The record and production bind artifacts by run id, not the live alias. |
| J6 | Owner-merge violation | Pass (trace). The identity job no longer fails. Restage always runs with trust violation. The record is not production-eligible. A comment is posted. Production stops at `verifyOwnerMerge` (untyped error, so no record fallback). Residual m-8 is acknowledged in the PR. See B2 for the spread of the taint. |
| J7 | Direct push to main | Pass, fails closed. No PR, so no identity run and no restage run for that commit. The next merge's range has a `mergeTrust` of null, so no staged-head or carried: it restages with trust owner-merge. Observation: the restage makes the pushed content eligible, but nothing tells the owner that a direct push was found. |
| J8 | Dispatch retry while main has moved | Pass. `mainController` throws "retry only while main is still this commit" in `resolve`. No check is updated. |
| J9 | Staging disabled | Pass. The identity jobs are skipped, but `workflow_run` still fires. `resolve` sets disabled, so `output` and `decide` are skipped. `Main staging` is neutral "staging is disabled; no record". No comment. A drifted merge has no record, so production is blocked. That is closed. |
| J10 | Expired artifacts | **Fail (deadlock).** See B1. |
| J11 | Production candidate, drifted merge | Pass for a single-hop chain (trace plus unit). Fails after 50 hops or with an expired root (B1). A violation in the staged-head range blocks it even after a clean restage (B2). |
| J12 | Production candidate, identical-tree merge | Pass for a staged PR (unchanged path). Minor m2 for a waived PR. |
| J13 | PR behind main, and a criss-cross PR, in Basic checks and Navigation | Pass after bootstrap. `delivery-git.cjs merge-base` and `check_ri_ci.single_merge_base` use `merge-base --all`. Behind main, the PR's own fork point is used. Criss-cross gives a red required check with "PR has 2 merge-bases with main; merge main into the PR". Checkouts use fetch-depth 0, so both SHAs are present. **Fails for PR 241 itself** (B3). |

## Findings

### B1. Major (blocking): a carried chain becomes unusable for production, and neither the next merge nor a D-7 dispatch can recover it

- Source: tools/staging/main-restage.cjs:560-580 (`evaluate` carries from the nearest recorded ancestor L and authenticates only L's own record). tools/staging/main-restage.cjs:448-464 (`acceptedFromRecord` walks the chain: `chain.length < walkLimit` with `walkLimit = 50`, and "carried record source is missing or expired"). tools/staging/main-restage.cjs:260 (`recordIndex` drops expired artifacts). The record artifacts use retention-days 90 (site-main-restage.yml record job).
- Mechanism: every equal-output merge produces a carried record whose `from` is the previous main record, not the chain root. So the chain grows by one with each consecutive equal-output merge, including every repository-only merge. `evaluate` never checks that L's chain still resolves. Production does (`acceptedFromRecord`) and fails if:
  (a) there are more than 50 consecutive carries, or
  (b) the root restaged or staged-head record, or any link, is older than 90 days.
  Meanwhile `Main staging` is green "eligible (carried)". A dispatch for the same M re-runs `evaluate`, which carries from L again. The plan (§6 M-2, "Expired → not publishable (reported), restage by D-7 dispatch") promises that recovery, but no input forces a restage. Production for current main stays blocked until a merge changes the output.
- Evidence (scratch, /tmp/expB-r1/chain.cjs, real module with GitHub stubs):
  ```
  N=50 production reader OK chain 50
    next merge decision: record carried
  N=51 production reader FAILS: carried record chain exceeds its bound
    next merge decision: record carried
  expired root: production FAILS: carried record source is missing or expired: 000…001
  expired root: next merge / dispatch decision: record carried
  ```
- AC impact: AC04 D-4 (production eligibility carried through an attested record) and D-7 (the owner retry cannot repair it). It fails closed, but it deadlocks with a green signal.
- Treatment: make a carry point at the chain root (flatten `from` to the restaged or staged-head source), or have `evaluate` authenticate L's chain (`acceptedFromRecord` with `requireTrust: false`) and restage when that fails. Add regressions: 51 consecutive carries, and an expired root, each restaging on the next decision or dispatch.

### B2. Major (blocking): the owner-merge taint in a staged-head range never clears, and it beats a clean carried path

- Source: tools/staging/main-restage.cjs:122-129 (`rangeTrust` clears a violation entry only if `cleared.has(entry.sha)`). Lines 533-541 (`cleared` adds a commit only when that commit's own record is restaged with owner-merge trust). Lines 145-159 (staged-head is chosen before carried whenever `trust` is non-null, including 'violation').
- Mechanism: a violation merge V always gets a record with trust violation (`decide` returns `trust: 'violation'` for it). So V can never be in `cleared`, and the "a restaged owner record clears" rule is unreachable for V. The unit test passes `cleared: new Set([X])` for the violation commit itself (tests/main-restage.test.cjs:125-131), a state production never reaches. Example: PR P forks before V, a later merge R is restaged with owner trust (the plan says this clears the taint, §1 M-1), then P merges with equal output. P gets a staged-head record with trust violation, even though a clean carried record from R exists. Every later equal-output merge carries the violation forward.
- Evidence (/tmp/expB-r1/taint.cjs; range M, R (restaged owner), V (violation); carried from R is clean and equal):
  `{"action":"record","basis":"staged-head","trust":"violation",…}`
- AC impact: AC04 D-4 and the AC03 interaction. Production is wrongly refused, and the taint spreads beyond residual m-8 to merges after a clean restage.
- Treatment: clear the range taint at the latest restaged owner-trust commit in the range (only consider violations after it). Or prefer a clean carried decision over a tainted staged-head. Add a regression that uses the record shapes production actually writes.

### B3. Major (blocks this PR): bootstrap failure. Jobs that check out the base run base tools that lack the new merge-base helper

- Source: .github/workflows/site-checks.yml:92 (the `checks` job checks out `github.event.pull_request.base.sha`) and :99-103 (`node tools/quality/delivery-git.cjs merge-base …`). .github/workflows/site-color-review.yml target job (checkout `pull_request.base.sha || github.sha`; calls `require('./tools/quality/delivery-git.cjs').mergeBase`).
- Mechanism: on `pull_request` events the YAML comes from the PR, but these jobs run tools from the base. At base 6dbe29db, `delivery-git.cjs` has no CLI block and no `mergeBase` export.
  - Basic checks: `node … merge-base` exits 0 with no output, so `SITE_BASE_SHA=""`, and the selection throws.
  - Preview: TypeError.
- Evidence:
  - Live: run 46635216866 job `target`: `TypeError: require(...).mergeBase is not a function`.
  - Scratch at base: `exit=0 base=''`, then `selection throws: full immutable commit ID required`.
  - Basic checks has not run yet because the PR is a draft. Once the PR is marked ready, the required context `checks` will fail.
- AC impact: blocks merging PR 241 under the current ruleset (`checks` is required). The PR body's known open items list only the Navigation guide-record rebind. After merge, other PRs are unaffected, because main then has the helper. Staging and other `workflow_run` routes use main's definition and are unaffected now.
- Treatment: fall back to `git merge-base --all` inline in the YAML, or tolerate a missing helper at base during bootstrap. Or record an explicit owner bypass plan in the PR's known open items.

### M1. Medium: a restage overtaken by a newer merge is reported as a red failure with retry advice that cannot work

- Source: site-main-restage.yml `publish` "Reject a moved main before deployment" (throws), `deploy-lock` (`result.reason==='head moved'` throws "Superseded…"), promote recheck. `status-close` puts everything except `superseded`, `record` and `restaged` into `failed`, with reason `'restage '+promote result`. `statusText` for failed adds "Retry by dispatching Site main restage with this SHA while it is still main."
- Mechanism: M1 decides restage, and M2 merges before M1's publish, lock or promote. The M1 run ends red. `Main staging` on M1 shows a failure. A comment goes to M1's PR and its owning issue: "Main `…` restage failed: restage skipped. Retry by dispatching…". A dispatch for M1 is then refused (J8). The outcome is "superseded" only if M2's record had already landed before M1's `decide`. So the same race gives either a neutral or a red failure, depending on timing. With strict status checks off (the RULESET gate), quick successive merges are the normal case.
- AC impact: AC04 D-2 and D-7 (owner signal and noise). It is not fail-open.
- Treatment: in `status-close`, map "main moved" outcomes to superseded or neutral (for example, check `mainCurrent` there), and drop the retry hint when M is no longer main.

### m1. Minor: misleading status when the record job fails after promotion

If the secretless `output` job fails (`output.status` failed, `RESTAGE_MANIFEST` empty), `decide` restages and promote succeeds. Then the record assertion `staged === RESTAGE_MANIFEST` fails. The owner reads "restage failed: restage success." Staging now serves M, but there is no record. A dispatch repeats the work. Treatment: report "record not written: <reason>". Optionally, skip promotion when there is no usable manifest.

### m2. Minor: an identical-tree merge of a waived PR cannot use its carried record for production

`staging-policy.authenticate` falls back to the record only on `MERGED_TREE_DIFFERS`. The same equal-output PR is production-eligible (carried) when merged behind main, but not when merged up to date, because `verifyMerge` then fails on missing PR staging with an untyped error. This existed before the PR, but the change makes the inconsistency visible. Treatment: owner note, or extend the fallback to an authenticated owner-trust record of M.

### m3. Minor: record lookups grow linearly with history

`recordIndex` paginates every completed `site-main-restage` run on main. Those runs include one for every closed PR, merged or not, because the identity workflow fires on `closed`. It lists each run's artifacts, on every `decide`, under-lock re-check, production candidate and content-baseline read. `evaluate` also walks up to 2 × 50 `getCommit` calls plus 2 calls per range commit. This is within GITHUB_TOKEN limits today, but grows without bound. Treatment: filter runs by `created` (90-day retention) or stop at the first hit.

### Observations (not findings)

- The ruleset is currently `strict_required_status_checks_policy: true`, so drifted merges cannot happen until the RULESET gate flips it. J2, J3, J4, J11 and J13 are latent until then.
- In-flight runs that started from the old controller and meet a main lock holder (old `identity` requires `pr`) or a recovery record from the main workflow (old `recoveryState` requires `workflow === workflow`) will fail closed once. This is transitional.
- Designed, not executed: a staged-head root from a content-mode PR staging (composed generation) must have a generation manifest byte-equal to M's plain build, or the production bind fails with "Staged generation differs from the eligibility record". I did not verify that composed and plain generations are equal.

## Proposed regressions (owner: tests/main-restage.test.cjs, profile row already registered for that file)

1. 51 consecutive carried records: the next `evaluate` must restage, not carry (B1).
2. Expired chain root: `evaluate` and dispatch restage (B1).
3. Staged-head range [M, R restaged owner, V violation] with a clean carried from R: trust owner-merge (B2).
4. Static check: no `pull_request` job that checks out the base calls a helper absent from the base. Or a bootstrap fallback test (B3).
5. `status-close` mapping: a "main moved" failure is neutral or superseded, with no retry hint (M1).

None of these were executed as product tests. They are proposals.

## Verdict

**Changes requested.** Blocking: B1 (carried-chain deadlock that the D-7 retry cannot repair), B2 (the taint never clears in a staged-head range and overrides a clean carry), B3 (bootstrap: PR 241's required `checks` and its preview fail at the base tools). Non-blocking: M1, m1 to m3.

Examined journeys with no findings: J1, J3, J5, J6 (apart from B2), J7, J8, J9, J13 (after bootstrap).
