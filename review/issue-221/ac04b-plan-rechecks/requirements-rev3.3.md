# Issue 221 AC04 part 2: Requirements & Acceptance delta re-check of plan revision 3.3

## 1. Verdict, identities, limits

**Verdict: ready to implement once the fixes below are adopted.**

There is no blocker. Revision 3.3 settles the two 3.2 blockers in direction:

- B-A: the byte binding now uses comparable bytes, the plain manifest taken before rendition.
- B-B: the production path now has a controller fallback, a restage evidence set, an actor rule, a `release_pr` rule, and a build/bind alternative.

Checked against the code, the production record path does hold together end to end, with five medium gaps:

- the staged bytes are never bound to the record (M-1);
- the platform-fingerprint guard blocks carried production (M-2);
- the field-level rules for the record derivation are vague (M-3);
- the content-baseline record branch cannot run as written (M-4);
- the §1 staged-head trust range lets a violation slip through (M-5).

Each has a fix with no open design question. For M-2 I recommend option (a). If the author adopts the fixes as written, no further plan re-check is needed. The completed candidate's Requirements pass checks them through the named tests. If the author picks M-2 option (b) instead, a narrow re-check of §6.4 is needed. One owner acknowledgement is noted in §4. It does not block implementation.

| Item | Identity |
| --- | --- |
| Reviewed | `/tmp/iter3/plan-ac04-rev3.3.md`, sha256 `2d44297ce442448e…`, 96 lines |
| Earlier revisions | rev 3, rev 3.1, rev 3.2 (`c2fa7bba198ae401…`) |
| Earlier re-check | `/tmp/review-out/iter3/requirements-rev3.2.md` (B-A, B-B, M-A, M-B, m-a to m-h) |
| Owner decisions | Comment 7304245448, `updated_at` 2026-12-01T07:35:33Z. Unchanged. Issue 221 `updated_at` 09:04:23Z, also unchanged. |
| Branch | `work/issue-221-iteration3` at `0bd90871`, clean, the same head as the 3.2 re-check |

**Limits.**

- This was a read-only review. I ran no builds, tests or workflows, and no PR B code exists yet.
- I did not run a composed (content-mode) generation against a plain build, so the content-mode equality in M-1 is not known either way.
- I did not observe whether `gh attestation verify` inside Actions needs `attestations: read` when the workflow narrows its `permissions` (m-4).
- I did not measure how long `artifact.cjs build` takes inside the 10-minute production `build` job (m-6).
- I cannot verify launch isolation from inside this run.

## 2. Resolution table (3.2 findings)

| ID | Status in 3.3 | Evidence / residue |
| --- | --- | --- |
| **B-A** byte equality could never pass | **Resolved in direction**, residue M-1, m-1 | 3.3 §4 compares the plain `output-digest` manifest from the restage `build` job before rendition with the manifest from the `output` job. That is feasible. Residues: <ul><li>The comparison trusts a number the build job reports. It does not hash the generation that was actually staged (M-1).</li><li>Rev 3 §4 builds the restage with "content baseline **L**". In content mode `artifact.cjs build` composes the output (`artifact.cjs:332-401`), so the output is not plain (M-1).</li><li>The package field is wrong: there is no `artifact.json` in the package; it is `staging-package.json` `.source` (`package.cjs:222, 254-263`) (m-1).</li><li>The restage-side tests that 3.2 asked for are not listed (m-1).</li><li>The comment at `output-digest.cjs:3-4` is not updated (m-1).</li></ul> |
| **B-B** production derivation | **Mostly resolved**, residues M-1, M-2, M-3 | Done:<ul><li>a controller fallback;</li><li>chain resolution;</li><li>`names()` reused, with a static test;</li><li>the actor rule;</li><li>the `release_pr` rule;</li><li>a `stagedGeneration` alternative;</li><li>`bind`/`validate`/`publicInputs` named.</li></ul>Residues:<ul><li>the staged generation is copied without its own bytes being compared (M-1);</li><li>the platform-fingerprint guard `artifact.cjs:426-437` is left in place (M-2);</li><li>"the same conditions" in `validate` is not specified field by field, and neither are the restage run's job table or `checkpointCheck` (M-3).</li></ul> |
| **M-A** offline readers | **Resolved** | Sigstore is verified only in controller steps. `verifyHistory` and `validate` check the embedded record against git. Residue: `selectAccepted` runs from the **candidate** checkout (`site-color-review.yml:336-337, 376`), so it is not a trust boundary. The actual boundary for content baselines is `actions.cjs publicInputs:152-160` (M-4). |
| **M-B** reader record branches | **Partly**, residue M-4 | §6.6 sets the order (identical tree, else record) for `selectAccepted` and `authenticateHistory`, and makes the fallback visible. Not covered:<ul><li>the identity asserts in `inspect` (`content-baseline.cjs:98-101`);</li><li>the tree asserts in `verifyHistory` (`:470-471`);</li><li>the conflict between "trust not required for reuse" and the shared `authenticate`, which requires `productionEligible`.</li></ul> |
| m-a exact identity | Resolved, small residue (m-2) | `--cert-identity` with the full SAN, `--deny-self-hosted-runners`, `runInvocationURI` and the trigger are all there. A check that Build Config URI equals the SAN is not stated. |
| m-b other signers | Resolved, small residue (m-2) | The static tests are listed. "`record` runs no candidate-produced executable" is not stated: only "no cache" is. |
| m-c name and attempt | Resolved, small residue (m-3) | The name includes the attempt. The success check must use the attempt's job list (`listJobsForWorkflowRunAttempt`). |
| m-d run versus record job | Resolved | The `record` job's success is enough. |
| m-e trust wording | **Changed, and the new wording is wrong → M-5** | The new `L'` rule drops a violation that sits between H's merge-base and M. |
| m-f duplicate records | **Not addressed** → m-5 | This matters more now: `publicInputs` checks the re-authentication by deep equality (`actions.cjs:138-145`), so chain resolution must be deterministic. |
| m-g manual production after a violation | Addressed as a note | It is written down as an "accepted consequence in the D-2 residual gate". The owner has not accepted that residual (§4). |
| m-h leftovers | Not mentioned (they stand as before) → m-7 | Still open:<ul><li>the interleaved promote-order test;</li><li>`mirror-recovery` parity;</li><li>the lock rollout note;</li><li>`GH_TOKEN` (now covered by §5).</li></ul> |

## 3. Does the production record path hold together against the code?

**Does reusing a staged generation from a different tree produce the right bytes?**

`stagedGeneration` copies `trusted.publicDir`, which is the staged artifact's `generation/public` (`artifact.cjs:439-447`, `generationPaths:234-238`). That copy is digest-checked against the staged record's declaration (`:285-286`). The production bytes therefore equal M's plain output only when **the staged generation's bytes** equal the plain build. 3.3 §6.4 compares the plain manifest of HEAD with the *record's* manifest. Nothing compares the copied directory itself. The gap is real:

- H's PR staging, and per rev 3 §4 the restage too, may build in content mode: `site-color-review.yml:401-405`, then `composeContentGeneration`. That adds the baseline's immutable final snapshots (`retainFinalSnapshots`, `artifact.cjs:290-309`) on top of `content-release`.
- A plain build is `build({check:true})` followed by a copy of `docs/` (`artifact.cjs:487-506`).

Whether these coincide is not established. The fix is M-1.

**The platform-fingerprint guard (`artifact.cjs:426-437`)** compares the staged generation's `components` with fingerprints of the current source. Those cover `tools/site/*`, `tools/publishing/*`, `package(-lock).json`, `site/engine`, `site/scenes`, `site/assets` and the templates (`site/build.cjs:285-330`). Consider a drift between L (or H) and M that touches any of those but leaves the output equal, such as a dependency lock bump or a refactor. It is carried under D-1, yet production throws "Staged generation platform differs from current source" (M-2).

**Downstream assertions on tree and commit.** The production `artifact.json` takes `sourceCommit` and `sourceTree` from git HEAD, which is M (`artifact.cjs:465-470`). So most checks pass unchanged:

| Site | Assertion | Record path |
| --- | --- | --- |
| `rights.cjs:505-513` | record commit/tree == HEAD | passes (M) |
| `archive.cjs:15-18` | clean; commit == candidate | passes (`SITE_CANDIDATE_SHA` = M = `context.sha`, `site-release-candidate.yml:51`) |
| `archive.cjs:24-28` → `staging-policy.validate` | full `validate` | needs the record derivation (M-3) |
| `release/edition.cjs build/verify`, `color.cjs` | only `components` | pass |
| `package.cjs` production preview (`:135-156`) | writes M commit/tree | passes |
| `controller.cjs sourcePR:213-238` (site-production) | `release_pr` head or merge == source; tree == record tree; source is main history | passes, **provided** `release_pr` = PR whose `merge_commit_sha` is M, which is what 3.3 §6.3 says |
| `pages/controller.cjs:54` | payload commit == deployment sha | passes (M) |
| `staging-policy.validate:141` | `manifest.sourceCommit ∈ {testedSource, mergedSource}` | holds only if the record authentication sets `mergedSource = M` (M-3) |
| `staging-policy.validate:144-146` | auth tree == manifest tree; **tested tree == manifest tree**; tested commit == `testedSource` | `:145` must be replaced for the record path; `:146` must name the chain staging source (M-3) |
| `staging-policy.validate:137` | `checkpointCheck` positive | a restage run has no PR checkpoint check (M-3) |
| `staging-policy.validate:149-151` | content gate → `manifest.contentRelease` deep-equal tested | holds with reuse; must be redefined under M-2 (a) (M-3) |
| `staging-policy.validate:182-188` | `theme`/`space`/`archive`/`navigation` digests equal | passes when the bytes are equal |
| `staging-policy.validate:189`, `bind:220` | derivation string hard-coded | must accept the new derivation (named in 3.3) |
| `staging-policy.authenticate:65-84` | PR-staging job table | the restage run has different job names (M-3) |
| `actions.cjs publicInputs:138-145` | deep-equal re-authentication | needs deterministic chain resolution (m-5) and `gh` with `GH_TOKEN` in `site-production.yml` (m-4) |
| `actions.cjs publicInputs:152-160` | re-authenticates the content baseline's PR through `authenticate` | conflicts with §6.6 "trust not required" (M-4) |

**Can the build job compute the plain manifest before rendition?**

- **Plain mode: yes.** `artifact.cjs build` writes `color-artifact/public` and `generation/public` with the same bytes (`storeGeneration:256-264`). `review-flow rendition` and `staging/edition.cjs` run afterwards (`site-color-review.yml:409-413`), and `generation/public` stays intact (it is verified at `:285`). The environment must match `buildAt`: `SITE_PR_SOCIAL_ORIGIN=''`, no article preview candidates, and `TZ`/`LANG` (`output-digest.cjs:50-62`). `SITE_CANDIDATE_SHA` affects only `artifact.json`.
- **Content mode: no.** The output is composed, not plain (M-1).

## 4. Owner decision?

**None required for implementation.**

**Acknowledgement needed (m-8).** 3.3 says that manual production being impossible after a drifted violation (until a later owner merge is restaged) is "recorded as an accepted consequence in the D-2 residual gate". The residuals that D-2 accepts are specific: stale registries, and no revocation of old admissions. A new residual cannot be marked accepted by the plan's author. One of the following must happen:

- the owner acknowledges it before AC04 is closed (this is low-cost);
- or the plan records it as an open residual.

No AC is weakened, because AC03 forbids only automatic production.

## 5. Findings

### M-1: bind the record to the generation bytes actually staged, and fix the content-mode restage

**Evidence.**

- 3.3 §4 compares the build job's *reported* manifest with the `output` job's manifest.
- 3.3 §6.4 compares HEAD's plain manifest with the *record's* manifest.
- Neither one hashes the `generation/public` that is promoted (restage) or copied into production (`artifact.cjs:439-447`).
- Rev 3 §4 builds the restage with content baseline L. Content mode composes the output (`artifact.cjs:332-401`, including retained snapshots at `:290-309`), so in that case "the plain manifest from the build output" is not plain at all.
- H's PR staging can also be content mode (`site-color-review.yml:401-405`).

**Fix.**

1. **Record job.** It downloads the promoted run's `site-public-review-<run>-<attempt>` artifact by digest. That digest comes from `staging-package.json` `.gate.githubArtifact` and from the recovery state. The job then computes `output-digest.manifest(<artifact>/generation/public)` itself, parsing the artifact as data only. It requires that value to equal the `output` job's plain manifest of M. The build-job output becomes a cross-check only.
2. **Restage build mode.** State that the restage builds **plain**, with no content baseline (rev 3 §4 changed accordingly). Alternatively, accept that a content-mode restage whose composition differs from plain produces no record and ends `failure`. Then D-7 owner retries would fail the same way, so this needs a stated way out. Plain is recommended.
3. **Production (§6.4).** Require `output-digest.manifest(<staged dir>/generation/public) == record manifest == plain manifest of HEAD`. A content-mode staged-head staging then simply fails closed, with a message.
4. **Tests.** Add these to §6.7:
   - a staged generation whose bytes differ from the record is refused;
   - a content-mode staged-head staging is refused with a message;
   - a restage whose package source is not M writes no record;
   - a genuine restage writes a record.

### M-2: the platform-fingerprint guard blocks carried and staged-head production after a platform-only, equal-output drift

**Evidence.**

- `stagedGeneration` throws unless the staged `components` deep-equal the fingerprints of the current source (`artifact.cjs:426-437`).
- Those fingerprints cover producer, engine, scene, asset and template sources, plus `package(-lock).json` (`site/build.cjs:285-330`).
- 3.3 §6.4 relaxes only the tree check at `:415-422`.
- D-1: "A later merge whose public output is equal carries that eligibility forward". Production of such a carried M therefore fails.

**Fix.** Choose one option and state it.

**(a) Recommended.** On the record path, do **not** reuse the staged generation:

- Build M plain in the production `build` job: the existing `artifact.cjs build` with no `--accepted-generation`, under the fixed `buildAt` environment.
- Require `manifest(fresh public) == record manifest == manifest(staged generation/public)` (M-1).
- Then run `color` and edition as today.

Effects:

- The output lock and `components` describe M's own source.
- `stagedGeneration` and `--accepted-record` are not changed at all.
- The identical-tree path stays byte-for-byte as it is.
- The fresh build has no `contentRelease`. On the record path, `validate:149-151` replaces the `contentRelease` deep-equality with the byte equality above, and keeps the `publicationBase` requirement.

**(b)** Keep reuse, and on the record path replace the fingerprint check with the byte equality. The production output lock then carries H's or L's platform components under M's commit. If chosen, state why that is acceptable for `snapshot.verify`, `rights` and edition.

**Tests.** A carried production run after a drift that touches only `package-lock.json` or `tools/site`, with equal output.

### M-3: specify the record derivation in `authenticate`/`validate` field by field

**Evidence.** 3.3 §6.5 says "accept the record derivation with the same conditions". But several conditions cannot hold, or are undefined, for the chain:

- `validate:141` and `:144-146`: the tested tree must equal the production tree, and the tested commit must equal `testedSource`;
- `:137`: `checkpointCheck`;
- `:189`: the derivation string;
- `authenticate:65-84`: the job table of site-color-review;
- `:53-55`: `stagingEvidence(pr)` and the checkpoint.

§6.2 and §6.3 cover the artifact names and the actor. They do not cover the restage run's job table or its checkpoint.

**Fix.** Add a table for `production-edition-from-eligible-main-record`:

| Field | Value |
| --- | --- |
| `sourceCommit`, `mergedSource` | M |
| `sourceTree` | tree(M) |
| `testedSource` | the chain staging run's tested commit (H, or the restaged commit) |
| `stagingTree` | its tree |

Then:

- **Replace** `:145` with `tested.sourceTree == authentication.stagingTree`. Keep `:146` against `testedSource`.
- **Add** the record and chain checks (the M-A structural checks).
- For a restage run, define:
  - the expected job table (with a static test, as for `names()`);
  - what stands in for `checkpointCheck`: for example the restage's `Main staging` check-run id, or the Rekor log index together with `record.run` and `record.attempt`.
- **Fallback trigger.** Branch on the tree-differs reason from `identityReport` (3.2 §3). Do not catch every `verifyMerge` error: a missing owner merge or missing staging must keep its own message.
- **Workflow input.** Update the description of the `release_pr` input (`site-release-candidate.yml:10`; `site-production.yml:19`) to cover a merged PR whose merge commit has an eligible record.

### M-4: the content-baseline record branch cannot run as written

**Evidence.**

- **`selectAccepted`** calls `staging-policy.authenticate(pr.number, pr.head.sha)` (`content-baseline.cjs:546-551`). Through §6.1 that requires `productionEligible`, which contradicts §6.6 "trust not required for reuse".
- **`inspectAccepted` → `inspect`** asserts that the downloaded staging artifact's `sourceCommit`, `candidateCommit` and `sourceTree` equal the authentication's (`:98-101`, `:314-321`). On the record path the artifact belongs to the chain (H or L), so it throws. The `catch` at `:606-609` then turns every record branch into a platform fallback. That is visible under §6.6, but the record branch is dead in practice.
- **`verifyHistory`** requires `accepted-repository-merge` proofs whose merge tree and second-parent tree both equal `proof.sourceTree` (`:461-479`). A drifted intervening repository merge never satisfies that.
- **`publicInputs`** re-authenticates `contentRelease.admission.authentication` through `authenticate` (`actions.cjs:152-160`). Production therefore *does* require trust for the content baseline, while the PR build did not.

**Fix.**

- Add a separate controller function, `authenticateAccepted(M, {requireTrust})`:
  - `selectAccepted` and `authenticateHistory` call it with `requireTrust: false`;
  - production `authenticate` and the `publicInputs` baseline re-authentication call it with `requireTrust: true`.
  - State that a content PR built on a violation-trust baseline can be staged but not produced until the taint clears.
- `inspectAccepted` compares the artifact against the chain staging source (`testedSource`/`stagingTree`), not against M.
- Define the record-proof shape that `authenticateHistory` emits for an intervening merge, and the git checks that `verifyHistory` runs on it:
  - first-parent position;
  - M's tree;
  - the record's run and attempt.
- **Tests:**
  - reuse after a carried merge, end to end through `composeContentGeneration` (`artifact.cjs:343-357`);
  - production of a content release whose baseline is a record.

### M-5: the §1 staged-head range drops a violation that lies between H's merge-base and M

**Evidence.**

- 3.3 §1 sets the range to M plus the first-parent commits in `(L', M]`, where L' is "the last main commit with an attested record or the merge-base used by H's accepted staging, whichever is nearer M".
- Suppose X is a violation merge in `(merge-base, M]`. X was restaged with `trust: violation`, so it is the nearest attested record, and L' = X.
- X is then outside `(X, M]`.
- A staged-head record inherits no source-record trust. Rev 3.1 sets `from` to `{kind: staging}`, and there is no record to inherit from.
- So M gets `owner-merge` trust and becomes production-eligible, with X's unreviewed tree changes inside it.
- This contradicts rev 3 §5 ("taint clears only when a later merge is **restaged** with owner trust"). It also contradicts the reasoning in 3.2 m-e, which covers only violations *before* the merge-base.

**Fix.** Make the staged-head range M plus the first-parent commits in `(mb, M]`, where `mb = merge-base(H, M^1)` (single, fail closed). Taint any commit in that range that is a violation or carries a violation record. If a bounded walk is wanted, inherit the trust of the nearest record inside the range instead of cutting the range there. Test: a violation merge between `mb` and M, under a staged-head M, must give `violation`.

### Minor

- **m-1 (§4 wording and tests).**
  - Say "the promoted package's `staging-package.json` `source.sourceCommit` / `source.sourceTree`" (`package.cjs:254-263`). The package has no `artifact.json`.
  - Add the restage-side tests from M-1.
  - Update the comment at `output-digest.cjs:3-4` ("can only waive staging, never publish") and its contract, because D-1 now lets the digest carry production eligibility.
- **m-2 (reader identity residue).**
  - The reader also checks that Build Config URI equals the SAN.
  - The `record` job runs no executable produced by a candidate job, and parses candidate artifacts as data only.
- **m-3 (attempt-scoped success).** Check that the `record` job succeeded in the job list of the attempt named in the certificate (`listJobsForWorkflowRunAttempt`), not at run level.
- **m-4 (permissions for `gh attestation verify`).**
  - `site-release-candidate.yml:13-17` narrows `permissions`, and so does `site-production.yml`. `site-color-review`'s build job, if `selectAccepted` verifies there, may do the same.
  - Confirm whether `attestations: read` is needed and add it. Also add `GH_TOKEN` to the `publicInputs` step (`site-production.yml:189-193`), which has none today.
- **m-5 (deterministic chain and duplicates, carried from 3.2 m-f).**
  - Define a single rule for choosing among several valid records for one M, for example the lowest run id with a successful `record` job.
  - Define how the "nearest restaged/staged-head record" of a chain is chosen.
  - The deep-equal re-authentication in `publicInputs` (`actions.cjs:144`) otherwise fails spuriously when a second record appears between the candidate and the release.
- **m-6 (time budget).** M-2 (a), or the §6.4 "computed in this step", adds a plain build to the production `build` job, which has `timeout-minutes: 10` (`site-release-candidate.yml:24`). Measure it and raise the limit if needed.
- **m-7 (leftovers from 3.2 m-h).** Still open:
  - the interleaved promote-order test;
  - `mirror-recovery` parity in `findRecovery` for the restage;
  - the rollout note for PR runs on old code that see a main lock holder (`lock.cjs:15-40`).
- **m-8 (residual wording).** See §4. Either the owner acknowledges it, or the plan records it as open.

## 6. Next gate

Fold M-1 to M-5 and m-1 to m-8 into the PR B plan as written, then implement.

- If M-2 (a) is adopted, no further plan re-check is required.
- If M-2 (b) is chosen, a narrow re-check of §6.4 is needed.

The completed candidate's Requirements pass will check these tests:

- M-1 to M-5;
- the restage-side tests;
- a carried production run after a platform-only drift;
- reuse of a content baseline over a record;
- a violation between `mb` and M.
