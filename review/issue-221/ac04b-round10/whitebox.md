# White-box QA: PR 241, issue 221 AC04 part 2, review round 10

**Verdict: CHANGES REQUIRED (tests only).** I found no functional defect in the delta. Four mutants of the new typed owner-violation contract survive every relevant suite. That leaves the auto-merge half of the typed contract, the `identityReport` change and the trust-free code filter without any behavioural test.

## Identity and isolation

- Candidate: `e3f9778837b6e0a00e92966585328e391530f0f9`. Delta reviewed: `d6794f6a272dfea347df4cf11a0bf323d2b0acf7..e3f97788`.
- All checks ran in my own clone: `git clone --no-local` into `/tmp/r10/wb-clone`, then checkout of `e3f97788`. Nothing ran in `/home/user/oborskyivitalii`. I made no commits or pushes and posted nothing to GitHub.
- The clone has no installed toolchain dependencies. I added untracked symlinks to the source repo's `tools/quality/toolchain/node_modules` and `tools/publishing/toolchain/node_modules`. Without them, 1 static test and 43 publisher tests fail with MODULE_NOT_FOUND or "Publisher dependencies are missing". Those failures come from the environment, not the candidate.
- Role prompt SHA-256: white-box-qa.md `832762ea…596f`, README.md `725c8432…a0a8`.
- Blobs at the candidate:
  - admission.cjs `c1158d22`
  - staging-policy.cjs `5e9d89ba`
  - main-restage.cjs `7c55b67a`
  - site-main-restage.yml `c91518c5`
  - main-restage.test.cjs `f767e674`
  - prototype-admission.test.cjs `9eeef962`
- I did not read peer reviewer output.

## Baseline (unmutated candidate, node v22.23.5)

| Suite | Result |
| --- | --- |
| main-restage | 69/69 |
| prototype-admission | 15/15 |
| staging | 19/19 |
| auto-stage | 20/20 |
| control-lock | 12/12 |
| delivery-observation | 68/68 |
| delivery-admission | 23/23 |
| release-controller | 33/33 |
| content-delivery | 11/11 |
| publication-records | 25/25 |

## Mutation campaign

Harness: `/tmp/r10/wb-tools/mut.py`. It makes one exact replacement per mutant, runs the suites, then restores the file. The clone was clean after every run, apart from the two symlinks. Raw output is in `mut-run1.txt`, `mut-run2.txt` and `mut-run3.txt`.

- Run 1 used main-restage and prototype-admission.
- Survivors were re-run against staging, delivery-admission, auto-stage, control-lock, delivery-observation, prepublication-reuse and content-delivery.
- M2, M5 and M7 were also run against release-controller.

| ID | Mutation | Result |
| --- | --- | --- |
| M1 | Drop the `requireTrust === false` condition (fall back for every caller) | KILLED (production record path) |
| **M2** | Accept any error code when `requireTrust` is false | **SURVIVED (all suites)** |
| M3 | Treat `!requireTrust` (undefined) as trust-free | KILLED |
| M4 | Remove the typed code from the `merged_by` throw | KILLED |
| **M5** | Remove the typed code from the auto-merge throw | **SURVIVED (all suites)** |
| **M6** | `identityReport` swallows every error as a violation (ignores the code) | **SURVIVED (all suites)** |
| **M7** | `identityReport` rethrows every error (never reports a violation) | **SURVIVED (all suites)** |
| M8 | Drop `sameRendition` from `stagedHeadInput` | KILLED |
| M9 | Drop `sameRendition` from `carriedInput` | KILLED |
| M10 | Staged-head compares L (`parents[0]`) vs H | KILLED |
| M11 | Staged-head compares H vs `parents[0]` | KILLED |
| M12 | Carried compares L vs H | KILLED (14 tests) |
| M13 | `status === null` treated as equal | KILLED |
| M14 | `status` 128 treated as equal (`!== 1`) | KILLED |
| M15 | Diff only a subset of the inputs (call site) | KILLED |
| M16 | `renditionInputs` is a subset (definition) | KILLED |
| M17 | Remove the workflow wiring | KILLED |
| M18 | Workflow wiring always returns true | KILLED |
| M19 | `!sameRendition(...)` instead of `!== true` | SURVIVED: equivalent (the real function and the wiring always return booleans) |
| M20 | Drop the `sha()` validation in `sameRendition` | KILLED |
| M21 | `git diff` without `--quiet` | KILLED |
| M22 | Fallback list loses `mergedUnstaged` (regression check) | KILLED |
| M23 | Rendition hint replaced by null | KILLED |
| M24 | Rendition check moved after the range lookup | SURVIVED: reason-text only, see I-2 |

## Direct probes of current behaviour

Probe: `/tmp/r10/wb-tools/probe.cjs`.

| Call | Case | Result |
| --- | --- | --- |
| `verifyOwnerMerge` | not merged by owner | code `MERGE_OWNER_VIOLATION` |
| `verifyOwnerMerge` | `auto_squash_enabled` event | code `MERGE_OWNER_VIOLATION` |
| `verifyOwnerMerge` | timeline API error | untyped error (correct) |
| `identityReport` | non-owner merge | `violation` |
| `identityReport` | auto-merge | `violation` |
| `identityReport` | clean merge | `ok` |
| `identityReport` | timeline API error | rethrows (correct) |
| `authenticate`, `requireTrust: false` | auto-merge | passes `verifyMerge` and reaches `authenticateRecord`. It then fails in the probe's mock at `listWorkflowRuns`, which is the record path. Correct. |
| `authenticate`, `requireTrust: true` | auto-merge | throws "auto-merge was enabled". Correct. |
| `authenticate`, `requireTrust: false` | timeline error | rethrows and never reads the record. Correct. |

So current behaviour matches the contract. The survivors are missing tests, not bugs.

## Real-git checks of `sameRendition`

Script: `/tmp/r10/wb-tools/real.cjs`, plus inline checks.

- **Project history:** `49af86c81a4b` changed `site/effects/flight.css` (and `flight.cjs`). `sameRendition(parent, commit)` returned **false**.
  - The same commit against itself returned true.
  - Non-rendition commit `1a0e877367d1` against its parent returned true.
  - An unknown object (git status 128) returned false.
  - No project commit changes `flight.css` as the only rendition input.
- **Isolated fixture repo** (`/tmp/r10/wb-scratch`, not the project):
  - A commit changing only `site/effects/flight.css` against its parent returned **false**.
  - A commit changing a non-input file returned true.
  - A pair of commits whose `flight.css` differs returned false.
  - With the working directory outside any repo, it returned false (fails closed).

## Findings

### F-1 (Medium, test gap): the auto-merge throw's typed code is untested (M5 survives)

- **Evidence:** in `tools/staging/admission.cjs` `verifyOwnerMerge`, the line `throw violation('auto-merge was enabled; …')` can become an untyped `new Error` and every suite still passes.
  - `prototype-admission.test.cjs:392` checks only the message.
  - The production record path trust-free case uses only `merged_by: someone-else`.
- **Failure it would let through:** an auto-merge violation, the more common kind, would stop being typed. Then:
  - `identityReport` would throw instead of reporting `violation`, so the advisory identity job fails.
  - Content-baseline reuse (`requireTrust: false`) would lose the record fallback for auto-merged PRs.
  - `main-restage.ownerMerge` still matches on the message, so the restage decision itself is unaffected.
- **AC impact:** AC04 typed fallback, and the advisory identity report.
- **Treatment:** assert `error.code === admission.ownerViolation` for both throws in the existing `verifyMerge` message tests. Add an auto-merge variant of the trust-free `authenticate` case.

### F-2 (Medium, test gap): the trust-free code filter is untested (M2 survives)

- **Evidence:** in `tools/release/staging-policy.cjs` `authenticate`, `trustFree = options.requireTrust === false && error.code === staging.ownerViolation` can drop the code check and every suite still passes.
- **Why nothing catches it:** the "any other error never falls back" assertions (checks API unavailable, AssertionError) run only with default options, where `requireTrust` is true.
- **Failure it would let through:** content-baseline reuse and `verifyContentBaseline` would turn any `verifyMerge` error into a record lookup: unmerged PR, foreign repo, timeline or API failure, wrong base. That breaks the stated "only an owner-merge violation" invariant. The attested-record checks still bound the damage.
- **AC impact:** AC04, the narrow typed fallback for trust-free readers.
- **Treatment:** repeat one of the existing non-fallback assertions with `requireTrust: false`, for example the "checks API unavailable" case with `download: assert.fail`.

### F-3 (Medium, test gap): `identityReport` has no behavioural test (M6 and M7 survive)

- **Evidence:** the delta changes `identityReport` to classify errors by `error.code`. No test calls `identityReport`. The only reference is a static `assertIn("identityReport(")` in `tests/test_issue221_acceptance.py:174`.
- **What survives:** both swallowing every error (M6) and never reporting a violation (M7).
- **Failure it would let through:**
  - M7: every owner-merge violation would crash the merge-identity report instead of recording `ownerMerge: 'violation'` with its reason.
  - M6: a timeline or API outage would be reported as an owner violation.
- **AC impact:** AC04 and AC03, the advisory postmerge identity report.
- **Treatment:** a small unit test covering three cases:
  - non-owner merge gives `violation` with its reason
  - an `auto_*_enabled` event gives `violation`
  - a timeline API error is rethrown

### I-1 (Info, residual risk, not observed): transitive Color dependencies are outside `renditionInputs`

`renditionInputs` equals `effects.effectInputs`, and the test pins that equality. `tools/staging/color.cjs` and `tools/site/export.cjs` also load or read files outside that set:

- `quality/artifact.cjs`
- `site/edition-retention.cjs`
- `site/snapshot.cjs`
- `site/standalone.cjs`
- `build_site_previews.cjs`
- `site/retained/manifest.json`

Most are shared with the plain build, so the plain manifest probably covers them. I did not verify that each one changes the plain manifest whenever it changes the rendition. The owner should confirm the declared set is sufficient.

### I-2 (Info): reason text in two narrow cases

- M24 shows that the order of the rendition check only changes the reason text when the range cannot be resolved. Hints only feed the reason, and the carried path is always evaluated.
- When the carried path fails only on rendition, the reason reads "drift: output differs from the record of …" even though the manifest is equal. That is accurate but not specific. No decision changes.

## Risks examined and protected

- **`requireTrust` gating:** production default, explicit true and undefined are protected (M1, M3 killed).
- **The `merged_by` typed code:** protected (M4).
- **Waived-head (`mergedUnstaged`) fallback:** protected (M22).
- **Staged-head and carried use of `sameRendition`:** both present, correct commit pairs (H vs M, L vs M), hint text, fail-closed status handling (null, 128), the exact input list at the call site and at the definition, SHA validation, `--quiet`, and the workflow wiring. All protected (M8–M18, M20, M21, M23).
- **Real git:** a `flight.css` change is detected.
- **Workflow:** the decide job checks out with `fetch-depth: 0` and runs `git fetch` for main and head. H is a parent of M (two-parent precondition) and L is a first-parent ancestor, so both objects exist for the diff.

## Limits

- No CI or GitHub-hosted execution.
- `tests/test_issue221_acceptance.py` and the other Python suites were not run.
- publication-records was run only at baseline, not against mutants.
- No coverage tool was used.
- The probes use mocks of the GitHub API.
- Proposed tests in F-1 to F-3 have not been written or executed.
