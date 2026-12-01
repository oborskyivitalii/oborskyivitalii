# PR 241 code review, round 5

- Role: Code Reviewer (independent, not the author).
- Repository: oborskyivitalii/oborskyivitalii, branch work/issue-221-drift.
- Head: 09e5688a80f0e578079ee788a1f2f21500c9a6fe. Merge-base: 26afbf031b8a7dc401669429b29adce33c96612a (main 26afbf03 merged in at 4f68d31f).
- Scope: the whole PR diff against the merge-base (34 files). I looked most closely at the round 4 correction 68523c3b and at the merge resolution 4f68d31f / e3493e5d.
- Prompts (sha256):
  - agents/reviewers/README.md 725c8432…a0ea8
  - agents/reviewers/code-review.md 26b3fba1…a0697
  - guides/CODE-STYLE.md cdef8775…87ee40
- Isolation: I did not read any peer round 4 or round 5 output. To avoid re-raising settled items I read only:
  - my role's round 4 report (6c2a37c3:review/issue-221/ac04b-round4/code.md);
  - the disposition record (review/issue-221/2026-12-01-ac04b-review-rounds.md).

## Verdict

**Pass with one major finding. No blocking findings.**

- Production cannot publish beyond an attested owner-trust record.
- No fail-open path found.
- The round 4 major (M-1) is fixed, and so is m-3: the writer no longer writes a green record that production's job tables refuse.

The one major finding is about visibility (AC03/AC04). Several kinds of owner-trust restage clear an earlier owner-merge violation without saying so. In one case the status even says "fails closed" when it does not.

## Checks run

Test environment: a scratch worktree at /tmp/r5wt, now removed. The injected GIT_CONFIG_* and GIT_ASKPASS were unset. Toolchain node_modules were symlinked from the clone.

| Check | Result |
| --- | --- |
| tests/main-restage.test.cjs | 48/48. In the first run, test 14 failed with MODULE_NOT_FOUND for yaml. The cause was the bare worktree, not the code; it passes once node_modules is present. |
| tests/staging.test.cjs | 19/19 |
| tests/review-flow.test.cjs | 21/21 |
| tests/content-baseline.test.cjs | 15/15 |
| tests/release-controller.test.cjs | 33/33 |
| tests/test_issue221_acceptance.py | 8 passed |
| tools/check_ri_ci.py verify | pass. Source digest c38803b0… matches the map. sha256 values for site-main-restage.yml, repository-paths.json and test-profiles.json match the map entries. |
| format() emulation of RESTAGE_GATES | Ran on the parsed YAML. The output is valid JSON with six keys (decide, candidate, staging-source-shard, build, full, record). `{{`/`}}` escaping and `{5}"}}` close correctly, and every `needs.X` is in status-close `needs`. |
| Direct calls | `decide`, `outcome` and `statusText` for the cases cited below. |

Not done: actionlint, any live GitHub run, and fixtures for the content-baseline record path.

## Findings

### Major

**M5-1. An owner-trust restage clears a range or source violation without saying so. With an unresolved commit in the range, the status claims "fails closed".**

- Where:
  - tools/staging/main-restage.cjs:134-141 (`rangeTrust` returns null at the first unresolved entry, before it looks further for a violation);
  - main-restage.cjs:161-200 (range taint is evaluated only inside the `equal` branches);
  - main-restage.cjs:642-650 (dispatch keeps the clearing text only when `decision.reason === inheritedReason`);
  - main-restage.cjs:735-740 (`statusText`);
  - main-restage.cjs:563-569 (`cleared`: any restaged owner-trust record clears older taint).
- Mechanism (reproduced with direct calls):
  1. Range `[M owner, X unresolved, V violation]` with an equal carry. `rangeTrust` returns null at X, so decide returns `restage`, reason `a direct push or unresolved commit in the range (fails closed)`, trust owner-merge.
     After promotion the status and comment read: "Main … was restaged and is eligible. Cause: a direct push or unresolved commit in the range (fails closed)."
     M's restaged owner record then clears V (`cleared`). V's changes become production-eligible, but the text says the opposite of what happened and does not mention the violation.
  2. Range `[M owner, V violation]`, or a carried source with `trust: violation`, when output differs (`equal:false`). The range is never evaluated. The reason is "drift: output differs from the record of L…", and the restage again clears V without disclosure.
     The same happens for every other non-inherited cause: plain build failed (the range is not even computed when `usable` is false), evidence lifetime, bootstrap, unreadable chain, and an owner dispatch whose underlying decision was not exactly `inheritedReason`.
- Why it matters:
  - The owner accepted, on 2026-12-01, that a restage may clear an inherited violation. The guide (SITE-STAGING.md:753-756) and the AC04 DRIFT scope (.github/acceptance/issue-221.json: "a violation in the range … makes an owner merge restage, which clears the taint and says so in its status") make disclosure part of that contract.
  - Case 1 directly contradicts the DRIFT claim, and its "(fails closed)" text is false once the restage succeeds.
  - Case 2 is the common drift path, so most clearings go unannounced.
  - Production safety is unchanged: the record is still owner-staged and attested. What is lost is the AC03 visibility of which violation was released.
- Treatment:
  - Compute taint separately from the decision: walk the range newest first up to the first cleared entry, record any violation, and do not stop at null. Do this for the carried source too, whether or not output is equal.
  - When the restage trust is owner-merge and taint is present, append `inheritedReason` (or a "this restage clears violation <sha>" clause) to any restage reason, including dispatch.
  - Either compute the range even when the plain build failed, or say "the violation state of the range was not checked".
  - Drop "(fails closed)" from `unresolvedReason` on the restaged outcome, or reword it as "restaged; the restage makes it eligible".
  - Add tests for cases 1 and 2.

### Minor

**m5-1. An owner dispatch (the D-7 escape hatch) now depends on the whole evaluation succeeding.**

- Where: main-restage.cjs:631-650. Before 68523c3b, `if (force) return …` ran before the range and walk work (old line 548). Now evaluate first runs `trustEntries` → `mergeTrust` → `ownerMerge`, which rethrows any timeline or API error that does not match /owner|auto-merge/. It also runs `firstParents`, `chainFollows` and `git.mergeBase`, all before it checks `force`.
- Mechanism: a transient or persistent API failure on one range commit, or a slow walk hitting the 20-minute decide limit, now fails the owner's retry with "the decision did not finish". The round 4 report and the disposition rely on "every stuck state clears with an owner dispatch on current main". That guarantee now holds only when the full evaluation succeeds, yet its result is used for nothing but the reason text.
- Safety: fails closed (no record is written). It weakens the escape from stuck states.
- Treatment: compute the reason best-effort under `force`. Wrap the evaluation in try/catch and fall back to `'owner dispatch retry'`. Or compute only the taint walk and return before the carry walk. Add a test where `force: true` and `mergeTrust` throws.

### Nits

- **n5-1.** main-restage.cjs:783 and 747. When decide fails, `action` is empty, so `step: ''` and the text reads "Main … restage failed: the decision did not finish". Nothing was restaged. Round 4 n-1 fixed only the record branch. Suggest "decision failed" when `step` is empty.
- **n5-2.** main-restage.cjs:684 and 702, staging-policy.cjs:146 and 234 (CS01). There are function-scoped back references in both directions between tools/staging/main-restage.cjs and tools/release/staging-policy.cjs. The new `requireJobs` import adds another. I checked initialization: neither module requires the other at top level, and admission/review-flow do not require main-restage, so loading is safe. CS01 asks for this to be recorded as an explicit review item, so I record it here. Longer term, the job tables and names() could live in one owner that both modules import.
- **n5-3.** Round 4 m-1, `cancelled` part. The disposition deliberately keeps a cancelled job out of the gates. I accept the rationale for supersession cancellations. Note that a job that hits `timeout-minutes` also reports `cancelled` (from platform knowledge, not observed here). A timed-out build, shard or full check after main moved therefore still shows neutral. This is not re-raised as a finding. It is a DRIFT-RUN observation item.
- **n5-4.** The decide, record and status-close inline scripts stay hand-minified (CS05). Round 4 n-6 accepted this; still debt.

## Round 4 corrections (68523c3b) verified

- **M-1 (restageJobs had `output`).** `output` is removed from `restageJobs` (main-restage.cjs:416-430). Production builds its table from this list (staging-policy.cjs:187-193), so a restage whose secretless build failed now yields a record production accepts.
  - The record job still binds staged == candidate plain manifest, and checks against the secretless manifest when one exists (site-main-restage.yml:774-778). Production re-proves plain(M) == record == staged generation (validateRecordPath).
  - Dropping `output` loses no assurance: that job runs candidate code without secrets and only feeds the decision.
  - Shards are not listed, but `build` requires `needs.staging-source-shard.result == success` (yml:390-393), and build is in the table.
- **m-3 (staged-head vs production predicate).** `stagedHeadEvidence` (main-restage.cjs:700-710) applies the same three checks as production's `pr` branch (staging-policy.cjs:172-176): `stagingEvidence`, `triggering_actor.login === owner` and `requireJobs(prStagingJobs)`.
  - Production's remaining checks are also met: `stagedPR.head.sha == staging.head` (the writer uses `merge.pr.head`, which resolveMerge checks against `pr.head.sha`) and `stagingArtifacts`, whose count == 1 and not-expired checks `evidenceLasts` mirrors with its margin.
  - A missing `triggering_actor` fails the assertion, and decide catches any error into `stagedHead = null` → restage. This fails closed.
  - The workflow wiring is checked by a test (main-restage.test.cjs:1884).
- **decide() causes and hint.**
  - `cause` precedence is: unresolved range > output drift from L > evaluate hint > 'drift'.
  - Inherited still wins over everything (line 197). The action and trust results are unchanged from round 4; only the reason text changed. See M5-1 for the disclosure gap.
- **Dispatch reason.** Correct for the inherited case. For a violation M it keeps trust `violation` (test 1340). See m5-1 and M5-1.
- **decide in RESTAGE_GATES.**
  - The format() escaping is correct (emulated), and the key matches `outcome()`'s `gates` lookup.
  - decide failures cannot be caused by main moving: evaluate only reads the tip for supersession, and `mainController` runs in resolve. So keeping a decide failure red is correct.
  - A decide that is skipped (disabled) or cancelled is not counted as failed.
- **outcome `step` and statusText.** "recording failed" appears only when `action === 'record'`. "promotion failed" appears when promote itself failed. The moved-main text no longer promises a refused dispatch.
- **verifyContentBaseline (actions.cjs:135-153).** Same behaviour as the inlined round 4 code: production passes `requireTrust:false` itself, and `deepEqual` against the whole stored authentication refuses any candidate-chosen value or a changed record choice. If a newer record for M appears between baseline and production, the result is "content platform admission changed", which fails closed. The default `authenticate` is resolved at call time, and the function is tested with an injected authenticate.
- **Merge resolution.**
  - Against main, .github/ri-ci-map.json adds only site-main-restage.yml to the workflow layer, plus refreshed input hashes.
  - .github/repository-paths.json adds only four PR entries (workflow, plan, rounds record, test, source).
  - The hashes match the files on disk, and `check_ri_ci.py verify` passes.
  - The issue-236 entries from main are kept (merge stat shows them; check passes).

## Risks examined with no new defect

- **Production beyond an attested record.** `validateRecordPath` is unchanged. It requires an owner-trust record, source == M == record.main, record.tree == manifest tree, and three equal plain manifests. The chain is authenticated link by link with equal digests. The fallback is limited to the typed `MERGED_TREE_DIFFERS` / `MERGED_HEAD_UNSTAGED` errors, and verifyOwnerMerge runs before both.
- **Green record production refuses.** After the M-1 and m-3 fixes I found no remaining writer/reader mismatch in the job tables, triggering actor, artifact names, counts or the retention margin. Partial re-runs (C2-5) remain accepted and do not spread through carries.
- **Fail-open.** Unverifiable candidates are ignored. An API error in decide fails the job, which now stays red even when main moved. An error in stagedHeadEvidence downgrades to a restage. A criss-cross merge-base yields null, so there is no staged-head and the run restages.
- **Deadlock.** The deploy-lock gives up when main moves or after 60 minutes. Carries stop at the bound or when evidence is short-lived. The dispatch escape is weakened only as described in m5-1.
- **Real failure reported neutral.** decide, candidate, shard, build, full and record now stay red. Remaining neutral cases: publish, deploy-lock and promote failures after main moved (by design), and cancelled or timed-out jobs (n5-3).

## Limits

- No live workflow run, no actionlint, no content-baseline record-path fixture.
- The claim that a timed-out job reports as cancelled comes from platform knowledge.
- No commits and no GitHub writes. My scratch worktree /tmp/r5wt was removed. The other /tmp worktrees listed by `git worktree list` are not mine and were left untouched.
