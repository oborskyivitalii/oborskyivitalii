# Code Review, round 10: PR 241 (issue 221 AC04 part 2)

- Role: Code / Artifact Reviewer, fresh execution, no access to author conversation or peer verdicts.
- Candidate: branch `work/issue-221-drift`, head `e3f9778837b6e0a00e92966585328e391530f0f9`.
- Delta reviewed: `d6794f6a272dfea347df4cf11a0bf323d2b0acf7..e3f97788` (9 files, +132/-35). Focus: `tools/staging/admission.cjs`, `tools/release/staging-policy.cjs`, `tools/staging/main-restage.cjs`, `.github/workflows/site-main-restage.yml`, `tests/main-restage.test.cjs`, `guides/SITE-STAGING.md`.
- Workspace: own clone `/tmp/r10/code-clone` (checked out at e3f97788), plus a base clone `/tmp/r10/base-clone` (d6794f6a) for comparison. Nothing written to `/home/user/oborskyivitalii`; nothing posted to GitHub.

## Verdict: changes required

One Medium finding (F1). The new Color rendition gate leaves out a file that the rendition reads, so the gap the delta is meant to close stays open on the carried path. Everything else is Low or Nit.

## Checks run

| Check | Result |
| --- | --- |
| `node --test tests/main-restage.test.cjs tests/prototype-admission.test.cjs tests/content-baseline.test.cjs tests/staging.test.cjs` | 118 pass, 0 fail |
| ESLint (repo config, `--no-ignore --no-inline-config`) on the 4 changed JS files | 0 errors, 0 warnings |
| Prettier (`tools/quality/prettier.config.json`) on the changed JS and YAML files | clean. `guides/SITE-STAGING.md` warns, and it warns on the base too, so this is not new |
| Scratch: `identityReport` with owner, non-owner, `auto_squash_enabled`, and a null timeline | ok / violation / violation / rethrows `ERR_ASSERTION unavailable PR timeline`. `verifyOwnerMerge` throws `Error` with code `MERGE_OWNER_VIOLATION` |
| Scratch edit of the production record path test (reverted): `requireTrust:false` with a `trust:'violation'` record, sources M and H, and the default options | accepted for M and for H (`record.trust==='violation'`). Default options still reject with `/not made by the owner/` |
| `git diff --quiet` behaviour | an unmatched pathspec gives 0; a bad object gives 128 |
| `tests/delivery-admission`, `quality-sources`, `review-flow`; `pytest tests/test_ri_ci.py` | 4 node failures and 17 pytest failures. The same failures occur at base d6794f6a, so they come from the environment and are not caused by this delta |
| `node tools/quality/format.cjs --check` | not run to completion: no ruff venv in the clone |

## Findings

### F1: Medium (blocking for the claimed guarantee). Rendition inputs leave out files the rendition reads

- Evidence:
  - `tools/staging/main-restage.cjs:30` sets `renditionInputs = review-flow.colorInputs`, which is `tools/site/effects.cjs:18-25` `effectInputs`.
  - The rendition itself is `tools/staging/color.cjs` `decoratePublic`/`build`. It also loads `tools/site/edition-retention.cjs` (`color.cjs:8`; `retention.capture` at :102 and `retention.restore` at :142 rewrite public files), and it reads `site/retained/manifest.json` (:101), `tools/site/snapshot.cjs` and `tools/quality/artifact.cjs` (:6-7).
  - The plain build does not load `edition-retention.cjs`. A grep finds it only in `color.cjs` and `tools/site/edition.cjs`.
  - `guides/SITE-STAGING.md:752-755` says these are "the files that rendition reads (`tools/site/effects.cjs` `effectInputs`)".
- Failure mechanism: a repo-only commit between L and M changes only `tools/site/edition-retention.cjs`, for example which immutable files `capture`/`restore` keep. M's plain manifest equals L's record. `sameRendition(L, M)` diffs only `effectInputs`, so it returns true and the decision is `carried`. Production (`staging-policy.validateRecordPath` compares plain manifests only, :240-267) then reuses Color bytes that were staged at the chain root. M's source would render those bytes differently. That is the problem the delta set out to fix. The staged-head path has the same gap when main changes `edition-retention.cjs` alongside H.
- AC impact: AC04 (reuse only when the staged output is the output M delivers), and the accuracy of the guide statement.
- Treatment: define a rendition input list as `effectInputs` plus the local dependency closure of `tools/staging/color.cjs`: at least `tools/staging/color.cjs`, `tools/site/edition-retention.cjs`, `tools/site/snapshot.cjs`, `tools/quality/artifact.cjs`, `site/retained/manifest.json`. Pin it with a test that derives the closure, for example by walking `require.cache` after loading `color.cjs`, so the list cannot drift. Then update `SITE-STAGING.md:752`. If the owner prefers not to, narrow the guide claim and record the gap as a named residual.

### F2: Low. `ownerMerge` in main-restage still classifies by message regex

- Evidence: `tools/staging/main-restage.cjs:61-69`, `if (/owner|auto-merge/.test(error.message)) return false;`. `identityReport` now matches by code (`admission.cjs:272`), but this second caller of `verifyOwnerMerge` was not updated.
- Mechanism: any other error whose message contains "owner" (a future assertion, or API error text) is silently treated as an owner-merge violation instead of failing. That marks M as a violation, which needs a restage and blocks automatic production of M. If the violation wording changes, the regex stops matching and real violations throw. The failure is safe for production, but it is inconsistent with the typed contract this delta introduces.
- AC impact: AC03/AC04 owner-trust classification (resolve and decide jobs).
- Treatment: `if (error.code === require('./admission.cjs').ownerViolation) return false;`, plus a test with a non-violation error whose message contains "owner".

### F3: Low. Test gaps around the typed violation and the trust-free fallback

- Evidence:
  - No test asserts `code === 'MERGE_OWNER_VIOLATION'`, and no test exercises `identityReport`; a grep of `tests/` finds neither. `tests/prototype-admission.test.cjs:388-392` still asserts only message regexes.
  - The new trust-free case (`tests/main-restage.test.cjs:1075-1082`) reads the `fields()` default record, which has owner-merge trust, with source M. It does not show what the guide claims: a `trust:'violation'` record read with content-baseline's source `pr.head.sha`. My scratch variant shows the code does handle that case. No test shows that `requireTrust:false` still rethrows non-violation, non-drift errors such as `unavailable PR timeline`.
- AC impact: AC04 regression protection only. The behaviour itself was verified correct.
- Treatment: add those three assertions.

### F4: Low. Git failures are reported as rendition differences

- Evidence: `main-restage.cjs:33-38` maps status 1, 128 and null all to `false`, and stderr from `spawnSync` is dropped. `stagedHeadInput` then reports "the Color rendition inputs differ from the staged head" (:615), and carried reports "drift: output differs ...".
- Mechanism: failing closed is correct, since any git failure restages. But a missing object or a missing git binary looks like a real difference in the status, which misleads the operator.
- Treatment, optional: distinguish status 1 from the other statuses in the reason, or log stderr through `core.info`.

### F5: Low / Info. Dependency direction and controller list

- `main-restage.cjs:30` requires `review-flow.cjs` only to get `colorInputs`, which also loads `quality/serve.cjs`, `staging/package.cjs` and `hosted.cjs`. Requiring `../site/effects.cjs` (or the F1 list) directly is narrower. The test at `tests/main-restage.test.cjs:2596` already compares against `effects.cjs`.
- The list comes from the controller checkout (`github.sha`, which on `workflow_run` is the main tip and can be newer than M). Because `tools/site/effects.cjs` is itself in the list, any change to the list between the compared commits is caught. The leftover risk is negligible.

### F6: Nit. Guide prose

- `guides/SITE-STAGING.md:748`: "and L's chain is readable and whose root staging evidence ..." is ungrammatical. Suggest "and L's chain is readable with root staging evidence that outlives seven more days".
- `:795-796`: the rewrapped sentence leaves one very long line.

## Scope items confirmed sound

1. **Typed violation (`admission.cjs:234-254, 272`).** All callers were checked with a grep over `tools/`, `.github/workflows/` and `tests/`:
   - `verifyMerge` in `site-staging-merge.yml:97`: any throw goes to the advisory catch.
   - `identityReport` in `site-staging-merge.yml:105`: matches by code; other errors still rethrow (verified).
   - `staging-policy.authenticate` (:104): matches by code.
   - `main-restage.ownerMerge` (:63): message regex, see F2.
   - `tools/quality` and `tools/release`: nothing depends on `AssertionError`/`ERR_ASSERTION` from these functions. The `ERR_ASSERTION` matches in `writing-variants.cjs` are unrelated.
   - The thrown messages are unchanged, so the existing regex tests still pass.
2. **Trust-free fallback (`staging-policy.cjs:107-113`).**
   - The record path accepts a violation record: `acceptedFromRecord` skips `productionEligible` when `requireTrust` is false (`main-restage.cjs:488`). Verified end to end with a scratch test.
   - Production cannot use it: `actions.publicInputs` (:159) and `site-release-candidate.yml:59` call `authenticate` without options (`requireTrust` defaults to true), and `validateRecordPath` asserts `requireTrust === true` and `productionEligible` (:240-245). `site-production.yml` does not call `authenticate`.
   - `requireTrust:false` appears only in `content-baseline.cjs:567` and `actions.verifyContentBaseline` (:149), which is the same content-baseline path.
   - `verifyMerge` checks merged, base and repository before the owner check (`admission.cjs:295-298`), so the fallback cannot skip PR validity.
3. **Workflow wiring (`site-main-restage.yml` decide, :171-197).**
   - The checkout uses `fetch-depth: 0` and then explicitly fetches `main` and `head`, so H is present. L is a first-parent ancestor of M, so it is present.
   - github-script runs in the workspace, so the `spawnSync` cwd is the repository.
   - Status 0 means same; 1, 128 and null mean restage (fail closed, see F4).
   - A non-SHA argument throws, which makes the decide job fail with no record. That fails closed.
   - Other readers: the production record path and content-baseline inherit the check through the record, because every staged-head or carried record is written only after the gate. The identical-tree direct path has equal inputs by construction. No record predates this check: `origin/main` has no `main-restage.cjs`. They need no separate check, apart from the completeness issue in F1.
4. **Tests.** The new rendition tests check the exact pairs (`[H,M]`, `[L,M]`), both restage reasons, statuses 0/1/128/null, SHA validation, the exact `git diff` argv, and the workflow wiring string. The existing fixtures were updated consistently.

## Limits

- The review isolation was set up by the launcher. This execution did not see author conversation or peer outputs.
- The full format gate, the hosted CI and the GitHub API behaviour (fetch of the PR head by SHA after branch deletion) were not observed.
- The pre-existing local failures in the guide-proof and RI tests also occur at base and were not investigated further.
