# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 5

- Role: Requirements & Acceptance Reviewer (agents/reviewers/requirements-acceptance.md; common contract agents/reviewers/README.md), both read at head.
- Candidate: Draft PR 241, branch `work/issue-221-drift`, head `09e5688a80f0e578079ee788a1f2f21500c9a6fe` (PR API: head 09e5688a, base 26afbf03, draft, open). Merge-base `26afbf031b8a7dc401669429b29adce33c96612a` (= origin/main). Round 4 correction `68523c3b`; main merge `4f68d31f`.
- Sources: issue 221 comments 7304245448, 7313881110, 7315122167 (REST GET); PR 241 body (REST GET); `.github/acceptance/issue-221.json` (AC04, DRIFT, BASE, DRIFT-RUN, RESIDUAL); plan `review/issue-221/2026-12-01-ac04-drift-plan.md` ("Implementation deviations"); round record (Round 4 section); round 4 Requirements report at `6c2a37c3:review/issue-221/ac04b-round4/requirements.md` (other round 4 reports only through the round record's dispositions); `git show 68523c3b`; merge `4f68d31f`; `guides/SITE-STAGING.md`, `guides/REPOSITORY-WORKFLOW.md`, `tools/staging/main-restage.cjs`, `tools/release/{actions,staging-policy}.cjs`, `.github/workflows/site-main-restage.yml`, `tests/main-restage.test.cjs`, `review/issue-221/workflow-guide-evidence.json`.
- Isolation: fresh launch, no author conversation. Peer worktrees (e.g. /tmp/wbqa5) were visible in `git worktree list` and were not opened. No commits, no GitHub writes. All runs and mutations in my own worktree `/tmp/r5req` (detached 09e5688a), removed afterwards; GIT_CONFIG_* and GIT_ASKPASS unset.
- Limits: the owner's project-thread decision card was not visible to me; I rely on the issue comment 7315122167 and the repository texts that report it. No full node suite, no CI, no live DRIFT-RUN behaviour observed.

## 1. Verdict

**Changes required: 0 blocking, 1 major, 4 minor (plus 2 nits).**

Every round 4 disposition I checked holds at head, the merge of main introduces no regression in this PR's scope, the owner's acceptance of the inherited-violation restage is consistently recorded, and the RESIDUAL gate, guides and PR body are mostly accurate. The major is a behavioural regression introduced by the round 4 correction itself: an owner dispatch no longer "always restages" (DRIFT, D-7) because it now runs the whole evaluation first, and any exception there fails the dispatch.

## 2. Findings

### Blocking

None.

### Major

**R5-M1. An owner dispatch no longer always restages; an evaluation error now fails the D-7 retry.**
- Location: `tools/staging/main-restage.cjs:631-651` (the `if (force)` check moved after `decide`), with new throw surfaces in `:577` (`git.mergeBase`, which in the workflow is an unguarded `execFileSync`, `.github/workflows/site-main-restage.yml:195`), `:585-596` (`evidenceLasts` API call, `trustEntries` → `mergeTrust` → `ownerMerge`, which rethrows any error that is not about owner/auto-merge, `:49-56`), `:602-626` (`firstParents`, `trustEntries`, `cleared`).
- Before `68523c3b`, `force` returned right after the supersession walk (`257cc8b1` `evaluate`). The commit moved it to the end so that a dispatch can say it clears an inherited violation (E4-2/R4-m1).
- Observed: a probe in my scratch worktree (`evaluateArgs(..., {force:true})` with a two-commit range and `listPullRequestsAssociatedWithCommit` throwing) gives **`THREW API 502`** at head and **`{action:'restage', reason:'owner dispatch retry'}`** with `257cc8b1`'s `main-restage.cjs`.
- Why it matters: DRIFT claims "an owner dispatch always restages"; D-7 says "a failed main restage is retried by one owner dispatch". Since round 4, `decide` is a gate and a decide failure says "Retry by dispatching Site main restage with this SHA" (`:752`). If the decide failure came from a deterministic exception in range/trust gathering, the dispatch fails in the same place, so the advertised retry cannot recover it. The only test (`tests/main-restage.test.cjs:807-812`) covers the happy path. The change is not named in the commit message, round record, plan or PR body.
- Treatment: in `evaluate`, when `force` is set, gather the staged-head/carry inputs inside try/catch (best effort, only to choose the "clears an inherited violation" wording) and always return the dispatch restage; or compute the inherited flag separately and fall back to `'owner dispatch retry'` on error. Add a test: `force:true` with a throwing trust lookup (and a throwing `git.mergeBase`) still restages. Record the fix in the round record.

### Minor

**R5-m1. "Each restage names its cause" is false when git cannot list a carried range: an equal output is reported as drift.**
- Location: `tools/staging/main-restage.cjs:618-626` sets `equal: range !== null && ...`, so a null range makes `equal` false; `decide` then reports `'drift: output differs from the record of <L>'` (`:198-199`).
- Observed probe: same manifest, `firstParentRange: () => null` → reason `drift: output differs from the record of cccccccccccc`. The existing test (`tests/main-restage.test.cjs:798-806`) asserts only `action`.
- Affected claim: DRIFT "each restage names its cause"; guide "a restage (with its cause, also when the output was equal)"; issue comment 7315122167.
- Treatment: keep `equal` as the manifest comparison and treat a null range as `unresolvedReason` (it already maps to `trust: null`), or give it its own reason; assert the reason in the test.

**R5-m2. The direct-push reason on the carried path is untested.**
- Mutation: `else if (!trust) cause = unresolvedReason;` → `cause = null` in the carried branch (`:181`). **Survives** `tests/main-restage.test.cjs`; the reason silently becomes the bootstrap hint "no record to carry (bootstrap, or none within the walk)", because `hint ||=` at `:602` is set before any record is found. Only the staged-head direct-push reason is asserted (`:1272-1276`). A probe at head shows the correct text, so the code is right today.
- Treatment: assert `reason: restage.unresolvedReason` for a carried range with a direct push.

**R5-m3. RESIDUAL and the plan list three equal-output restages beyond D-7 but omit the chain-bound restage.**
- `walkLimit = 50` (`main-restage.cjs:19`): when a carried chain reaches the bound, `chainFollows` returns false and an equal-output merge restages ("cannot be followed (bound or staging evidence lifetime)"). The plan has this as designed behaviour (`plan:172` "walk limit → restage"), but RESIDUAL (`issue-221.json:148-150`), the plan deviation bullet (`plan:606-610`) and `guides/SITE-STAGING.md:758-762` list only bootstrap, evidence lifetime and direct push as equal-output restages beyond the literal D-7. Practical impact is small: the 7-day evidence margin on 30-day artifacts usually forces a restage first.
- Treatment: add "a record chain at the 50-link bound (or unreadable)" to the RESIDUAL list, the plan bullet and the guide sentence; or state there why it is subsumed by the evidence-lifetime item.

**R5-m4. The guide review record's rationale still describes the round 1 wording of REPOSITORY-WORKFLOW.**
- `review/issue-221/workflow-guide-evidence.json:38` "a merge by anyone else is restaged and never eligible for automatic production". Since `68523c3b` the guide says "that merge commit never becomes eligible ... (its changes can, through a later owner-staged main)" (`guides/REPOSITORY-WORKFLOW.md:267-269`). The record also says "The text after round 4 has not yet been re-reviewed; round 5 covers it", which is accurate.
- Treatment: when rebinding after this round, update the rationale clause to the current wording.

### Nits

- n-1: `tools/staging/main-restage.cjs:759-760`: the `outcome()` comment lists the gates without `decide`.
- n-2: PR body "Test profiles (D-5): 137 rows and 3,181 lines at base `6dbe29db`". The merge-base is now `26afbf03`; the blob is the same there (`76c62fd7`, 3,181 lines), so the numbers are true. Optionally say "(unchanged at `26afbf03`)".

## 3. Round 4 dispositions verified at head

| Round 4 item | Claimed disposition | Verified at 09e5688a |
| --- | --- | --- |
| Code M-1, m-3 (green record production refuses) | `output` dropped from `restageJobs`; `stagedHeadEvidence` requires owner trigger and `prStagingJobs` | **Holds.** `main-restage.cjs:416-430`, `:700-710`; workflow `:205` uses it. Matches `staging-policy.authenticateRecord` (`:175-176`, `:186-193`). Mutations (drop owner assert; drop `requireJobs`; re-add `'output'`) all **killed**. |
| WB4-1 (carried range from the first parent) | Fixture with record on an older L | Accepted from round record; suite passes (not separately mutated). |
| WB4-2/3/5/6/7/8, R4-m2, R4-m3 | Tests per artifact, attempt, seconds, assertion error, gate wiring, `verifyContentBaseline` | **Holds.** RT mutation (`requireTrust: baseline...?? true`) **killed**; WG (rename `record` key) **killed**; renaming `decide` key **killed**. |
| E4-1, E4-2, R4-m1, Code m-2 (every fallthrough said "drift") | Distinct causes; dispatch says what it cleared | **Mostly holds.** Hints for bootstrap, evidence lifetime, unreadable chain, failed build, output drift, direct push exist and are tested (`tests:1649-1777`); dropping the evidence hint and the dispatch-cleared wording are **killed**. Gaps: R5-m1 (null range → "drift"), R5-m2 (carried direct-push reason untested). The dispatch reorder causes R5-M1. |
| E4-4, Code m-1, n-1, n-2 | `decide` joins the gates; recording failure text; moved-main hint | **Holds** (`site-main-restage.yml:828`, `main-restage.cjs:745-753`, `:762-802`). |
| R4-M1 (other equal-output restages) | Listed in plan, guide, RESIDUAL | **Holds** for bootstrap, evidence lifetime, direct push (`plan:606-610`, `SITE-STAGING.md:758-762`, RESIDUAL). Chain bound omitted (R5-m3). |
| E4-3 (expired identical-tree evidence) | Open limitation in guide, plan, RESIDUAL | **Holds** (`SITE-STAGING.md:771-774`, `plan:611-613`, RESIDUAL). |
| R4-m4 (local acceptance counts) | 8/8; test 23 passes with config unset | **Holds.** I observed 8/8 (115 s). PR body wording is consistent. |
| R4-m5 (owner answer before merge) | Owner accepted 2026-12-01 | **Holds as recorded**: guide `:752-756`, plan `:604-605`, RESIDUAL parenthesis, round record, PR body, issue comment 7315122167 all say accepted; none still says pending. Not independently observed (thread card not visible). |
| R4-m6 (guide wording) | Staged-head row, failure text, REPOSITORY-WORKFLOW | **Holds.** Staged-head row (`SITE-STAGING.md:742`) names the owner-triggered job table and the 7-day margin; overtaken text names decide/candidate/shard/build/full/record; REPOSITORY-WORKFLOW `:267-269` qualified. |
| Code m-4 (concurrency comment) | Comment rewritten | **Holds** (`site-main-restage.yml:21-24`). |
| Merge of main | RI/CI map, RI regenerated; guide record rebound | **Holds.** Files changed by both sides are only the generated `.github/repository-intelligence/agent-context.json`, `.github/repository-paths.json`, `.github/ri-ci-map.json`; combined diff of `4f68d31f` has no hand-resolved hunks in PR scope; `issue-acceptance.yml` keeps issue 221 and adds 236. `workflow-guide-evidence.json` `base_sha` = 26afbf03. `node tools/dev/cli.cjs check` passes ("Repository Intelligence context is fresh"). |
| Accepted, not changed (Code n-3..n-6, R4-m7) | — | Reasonable; no AC impact. |

Lock paragraph (`SITE-STAGING.md:447-467`): neither `68523c3b` nor the merge touched `tools/staging/lock.cjs` or the lock jobs; round 4's verification still applies, and the main-restage lock throw text (`site-main-restage.yml:531`) matches the paragraph's 60-minute and retry claims.

## 4. Intent / AC → check or gate → observed

| Element | Check / gate | Observed at 09e5688a |
| --- | --- | --- |
| D-1 eligibility and carry | DRIFT; DRIFT-RUN | Fixtures pass; live pending. |
| D-2 equal quiet / differing restages | DRIFT; RESIDUAL | Holds; equal-output exceptions: inherited (owner accepted), bootstrap, evidence lifetime, direct push (RESIDUAL), chain bound (not listed, R5-m3). |
| D-4 violation restage, own reason, never eligible | DRIFT | Holds. |
| D-7 one owner dispatch, no loop | DRIFT | **Weakened**: dispatch fails if evaluation throws (R5-M1). |
| Readers (production, content baseline) | DRIFT | `verifyContentBaseline` tested; history deviation recorded. |
| Merge-base binding | BASE | `test_base_binding` passes. |
| Acceptance | `pytest -p no:cacheprovider tests/test_issue221_acceptance.py` | 8 passed (115 s). |
| Targeted node suites | main-restage, staging, review-flow, content-baseline | 103/103 (48+19+21+15, matches PR body). release-controller + control-lock 45/45. |
| D-5 counts | `tools/quality/test-profiles.json` | 3,200 lines, blob a0a82ad8 at head; base 76c62fd7, 3,181 lines (same at 6dbe29db and 26afbf03). |
| Repository check | `node tools/dev/cli.cjs check` | pass. |
| PR body | REST | Accurate (head, counts, owner decision, open items, round tables); does not mention the dispatch reorder (R5-M1); n-2. |
| REVIEW, RULESET, DRIFT-RUN, RESIDUAL | human gates | Pending. |

## 5. Unresolved items and next gate

- Fix R5-M1 (dispatch always restages, with test) before REVIEW acceptance; it changes `main-restage.cjs`, so a fresh delta review of that change is needed.
- Minor R5-m1..m4: fix or disposition in the round record; rebind the guide record after any guide edit.
- Owner at AC04 closure: RESIDUAL items (m-8, equal-output restages beyond D-7, expired identical-tree limitation; chain bound if added).
- After REVIEW: RULESET, then DRIFT-RUN, then RESIDUAL.

## 6. Commands

- `git worktree add --detach /tmp/r5req HEAD`; symlinked `tools/{quality,publishing}/toolchain/node_modules` and `tools/quality/toolchain/venv`; unset GIT_CONFIG_COUNT/KEY_*/VALUE_* and GIT_ASKPASS.
- `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs` → 103 pass.
- `node --test tests/release-controller.test.cjs tests/control-lock.test.cjs` → 45 pass.
- `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` → 8 passed.
- `node tools/dev/cli.cjs check` → pass.
- Mutations (single exact replacement, suite run, restore): killed: RT (actions.cjs requireTrust), WG-record and WG-decide (workflow gate keys), stagedHeadEvidence owner assert, stagedHeadEvidence requireJobs, re-add `'output'` to restageJobs, evidence-lifetime hint, dispatch inherited wording. Survived: carried `unresolvedReason` → null (R5-m2).
- Probes (temporary test file, deleted): force + throwing trust lookup (head: throws; 257cc8b1: restages); null carried range reason; carried direct-push reason.
- REST: `gh api repos/oborskyivitalii/oborskyivitalii/issues/comments/{7304245448,7313881110,7315122167}`, `.../pulls/241`.
- Worktree removed; main clone `git status` clean.
