# Issue 221 AC04 part 2: Requirements & Acceptance delta re-check of plan revision 3.2

## 1. Verdict, identities, limits

**Verdict: revise first.**

Revision 3.2 fixes the two 3.1 blockers in principle:

- B-1: the record now lives in an artifact with a Sigstore attestation, and only one job can sign.
- B-2: the readers that already exist keep their throwing owner-merge check.

M-1 and most of the minor items are also resolved.

Two blockers remain, both in the byte binding:

- **B-A (new; the M-3 fix cannot work).** Section 4 requires the output-digest manifest of the promoted staging package to equal the `output` job's manifest of M. That can never be true. The staging edition writes the source SHA into every HTML page. The package also adds host files, and one of them is a file that holds the commit and tree. So no restaged record would ever be written.
- **B-B (M-2 is still open; the production derivation does not hold together).** Three problems:
  - The production build step refuses any staged package whose tree differs from M's tree (`artifact.cjs stagedGeneration`).
  - The plan compares the record's digest with "the output digest of the production build of M". Those are two different byte sets.
  - The restage run produces only three of the eleven artifacts that production asks for, and it does not give the job and actor contract.

The attestation design is sound for this repository, with a few corrections (M-A, m-a to m-d). One medium gap stays open in the readers (M-B). No owner decision is required. One optional confirmation is noted in §4.

| Item | Identity |
| --- | --- |
| Reviewed | `/tmp/iter3/plan-ac04-rev3.2.md`, sha256 `c2fa7bba198ae401…`, 89 lines |
| Earlier revisions | rev 3 `dcf5919f30b720da…`; rev 3.1 `0c2adf7070182516…` |
| Earlier re-check | `/tmp/review-out/iter3/requirements-rev3.1.md` (B-1, B-2, M-1 to M-3, m-1 to m-7) |
| Owner decisions | Comment 7304245448, `updated_at` 2026-12-01T07:35:33Z. Unchanged. Issue 221 `updated_at` 09:04:23Z, also unchanged. |
| Branch | `work/issue-221-iteration3` at `0bd90871` |
| Blobs (unchanged since the 3.1 re-check) | `admission` 5167c4d4, `review-flow` 99797f23, `lock` 5df27e92, `staging-policy` ea234f61, `content-baseline` 25068b2d, `output-digest` bf2d162e, `site-color-review` d48c7646, `site-staging-merge` 5d1e3fc3, `site-release-candidate` 9c09432b, `site-release-checks` 2a6dbef0 |
| Repository | Public, user-owned. Observed through REST. |
| Attestations endpoint | `GET /repos/{o}/{r}/attestations/sha256:0…0` returns 404 Not Found, so the feature is enabled and no attestation exists for that digest. Observed. |
| `gh` | 2.89.0 is installed here, and I read its `attestation verify` and `trusted-root` help text. |

**Limits.**

- This was a read-only review. I ran no tests or workflows, and no PR B code exists yet.
- The Sigstore and Fulcio certificate fields and the permissions for `actions/attest-build-provenance` are documented behaviour. I did not observe them in this repository, because no attestation exists here yet. Sources:
  - GitHub Docs, "Using artifact attestations to establish provenance for builds";
  - the Fulcio `docs/oid-info.md` GitHub Actions extensions;
  - the `gh attestation verify --help` text, which I did observe.
- I could not check two things:
  - `actions/permissions` returns 403 through this proxy, so I could not see the repository's allowed-actions policy. It may restrict which actions can run, and this would be the first use of `actions/attest-build-provenance` in the repository: `grep` finds no `attest` in the workflows.
  - I did not run `gh attestation verify --bundle` without a token, so I have not confirmed whether it needs GitHub authentication.
- I cannot verify launch isolation from inside this run.

## 2. Resolution table (3.1 findings)

| ID | Status in 3.2 | Evidence / residue |
| --- | --- | --- |
| **B-1** check-run carrier | **Resolved in design**, residues M-A, m-a to m-d | The record is now an artifact plus an attestation, signed by one controller-only `record` job. A reader binds the workflow path, the ref and the run (§3 below has the details). Residues: <ul><li>exact identity matching;</li><li>a ban on `workflow_call`;</li><li>a name that includes the attempt;</li><li>run-level versus job-level success;</li><li>the offline design for `verifyHistory` and `validate` (M-A).</li></ul> |
| **B-2** non-throwing `verifyMerge` | **Resolved** for the existing callers, residue M-B | `identityReport` is a separate function used only by `site-staging-merge.yml` (it replaces the call at `:97`). `verifyMerge` and `verifyOwnerMerge` still throw. The tests `prototype-admission.test.cjs:334-346` stay. Residue: the record branches of `authenticate` and of `selectAccepted`/`authenticateHistory` must skip `verifyMerge`, because the tree differs by definition, and they get owner trust from the record instead. 3.2 does not say this (M-B). |
| **M-1** trust range | **Resolved**, minor residues (m-e) | Section 1 now covers staged-head and carried. An unresolvable commit fails closed, and a restaged owner merge clears the taint, with tests. Residues:<ul><li>"that has no restaged owner-trust record of its own" can never be satisfied: a violation merge's own restage always records `violation` under the new rule, so the clause adds nothing;</li><li>"H's staging base" is not defined.</li></ul> |
| **M-2** production readers | **Partly; still blocking → B-B, M-B** | Done:<ul><li>a second derivation in `validate`/`bind`;</li><li>package selection along the chain;</li><li>an expiry rule;</li><li>tests.</li></ul>Not done:<ul><li>`artifact.cjs stagedGeneration` identical-tree guard;</li><li>which bytes the digest is compared on;</li><li>the restage evidence contract (public, gate and report artifacts, the job table, the actor rule);</li><li>`actions.cjs publicInputs`;</li><li>the `release_pr` input;</li><li>the record path in content-baseline.</li></ul> |
| **M-3** staged bytes | **Not resolved: the fix is infeasible → B-A** | The equality in §4 compares a plain `artifact.cjs build` manifest with the promoted package after the staging edition and the host additions. |
| m-1 recovery | **Resolved**, small residue | Section 6 names the restage artifacts. 3.1 §0 already let `recoveryState` accept both workflows. In-progress runs whose `promote` succeeded are now considered. Still missing: an interleaved promote-order test (3.1 m-1(c)) and parity for the `mirror-recovery` job (`review-flow.cjs:484-492`). |
| m-2, m-3 | **Resolved**, residue (m-f) | After it takes the lock, the run re-checks for an attested record for M or a descendant. No early exit uses a check run. Residue: what readers do when two records exist for the same M. |
| m-4 | **Partly** | The new code's wait message and its documentation are given. The rollout note on old-code PR runs that are in flight when the restage first holds the lock (`lock.cjs:15-40`) is not given. |
| m-5 | Resolved | DRIFT-RUN includes a PR staging after a main restage. |
| m-6 | Resolved | The static test covers the `site-release-checks.yml` call. No `id-token`, `attestations` or `checks` write. |
| m-7 | Resolved | The `resolve` failure path, the RETIRE `automated_scope` text and `check_ri_ci verify` are covered. |

## 3. Does the attestation design work here?

**Yes, as a carrier, with the corrections in M-A and m-a to m-d.** Point by point:

1. **Eligibility and permissions (documented).**
   - Artifact attestations work for public repositories on every plan, including user-owned ones. They are signed by the Sigstore public-good Fulcio instance and logged in Rekor. The log entry exposes the repository, workflow and run, all of which are public already.
   - The signing job needs `id-token: write` and `attestations: write`, plus `contents: read` for checkout.
   - OIDC is available for `workflow_run` and `workflow_dispatch` events in the base repository. Fork `pull_request` runs get no OIDC token.
   - Pin the action by SHA. Re-read that tag's README for any extra permission: recent `actions/attest` releases document an optional `artifact-metadata: write`.
2. **What the certificate binds.** These are Fulcio extensions taken from the OIDC token, so the workflow cannot forge them:

   | Extension | Field | Value here |
   | --- | --- | --- |
   | SAN / 1.3.6.1.4.1.57264.1.9 | Build Signer URI (`job_workflow_ref`) | `https://github.com/<repo>/.github/workflows/site-main-restage.yml@refs/heads/main` |
   | .18 | Build Config URI (top-level `workflow_ref`) | Same as the SAN when the job is not in a reusable workflow |
   | .14 | Source Repository Ref | `refs/heads/main` |
   | .13 | Source Repository Digest | The controller SHA |
   | .20 | Build Trigger | The event name |
   | .21 | Run Invocation URI | `https://github.com/<repo>/actions/runs/<id>/attempts/<n>` |

   So a reader **can** bind run id and attempt, through `verificationResult.signature.certificate.runInvocationURI` in `gh attestation verify --format json`. There is no CLI flag for this: the reader must parse that field. The `gh` help confirms that only `signature.certificate` and `verifiedTimestamps` cannot be forged, and that the predicate can.
3. **Who else could sign under that identity?**
   - A **reusable workflow** called from the restage signs with *its own* path in the SAN, so an exact identity check rejects it. The `gh` help: "if your attestation was generated via a reusable workflow then that reusable workflow is the signer".
   - The reverse case is not closed: if `site-main-restage.yml` ever declared `on: workflow_call`, another workflow on main could call it. The SAN would still be `site-main-restage.yml@refs/heads/main`, and only Build Config URI would show the caller. This needs a static ban plus a check that Build Config URI equals the SAN (m-b).
   - **Another job in the same workflow** gets an OIDC token only if it has `id-token: write`. The plan's static test covers this, provided the workflow-level `permissions` grant neither `id-token` nor `attestations` (m-b).
   - **PR workflows** run with ref `refs/pull/N/merge` or a branch ref, so `--source-ref refs/heads/main` rejects them.
   - A `workflow_dispatch` of a modified copy on another branch has a different ref and is rejected.
   - A candidate-code job in the restage run can upload a *genuine earlier* attested record under the record's name. The record's digest verifies, but the run in its certificate does not match this run, so it is rejected. The plan's run binding is essential here and is present. Candidate jobs can only cause denial of service: an upload collision makes the run produce no record.
4. **`--signer-workflow`** takes `[host/]owner/repo/path` and matches the workflow path. It does not match the exact SAN. Use `--cert-identity` with the full SAN including `@refs/heads/main`, or verify the parsed SAN equals that string. In addition, check `buildTrigger ∈ {workflow_run, workflow_dispatch}`, add `--deny-self-hosted-runners`, and keep `--source-ref` (m-a).
5. **Offline bundle verification.**
   - By default `gh attestation verify --bundle` fetches the Sigstore trusted root over TUF. Truly offline use needs `--custom-trusted-root` with a `trusted_root.jsonl`, which `gh attestation trusted-root` produces. That file must be kept fresh across key rotations.
   - It also needs the `gh` binary.
   - Where readers run:

     | Reader | Where | `gh` available? |
     | --- | --- | --- |
     | `authenticateEligibility` in the restage, `site-release-candidate.yml` (`ubuntu-24.04`, already calls `gh api`) and `selectAccepted` in `site-color-review` | Hosted runners | Yes. The `github-script` steps must export `GH_TOKEN` (the `source_identity` step has no such env today) and shell out. Each call also needs the record file on disk. |
     | `content-baseline.verifyHistory` | Called synchronously from `artifact.cjs:348` inside candidate builds and local `artifact.cjs build` runs | Not guaranteed on contributors' machines |
     | `staging-policy.validate` | Also called from `archive.cjs:25` | Same |

   - Verifying the bundle in those offline readers adds a binary and a network or trusted-root dependency. It buys no security, because those readers run candidate code. The trust boundary is the online controller reader (M-A).

## 4. Owner decision?

**None required.** B-A, B-B, M-A and M-B are design corrections inside D-1, D-4 and the AC04 site list in the decision comment (`verifyMerge` tree equality, `content-baseline.verifyHistory`).

**Optional confirmation (m-g):** AC03 forbids only *automatic* production for a violation. With strict off, a drifted violation merge has no manual path:

- the legacy identical-tree check fails;
- the plan's record derivation needs `productionEligible`.

So production stays blocked until a later owner merge is restaged. That is stricter than the AC requires. The plan should state it explicitly, or let an owner dispatch publish a restaged `violation` record.

## 5. Findings

### B-A: the record job's byte-equality check can never pass, so no restaged record is ever written

**Evidence.**

- `output-digest.buildAt` runs only `node tools/quality/artifact.cjs build` and hashes `public/` (`output-digest.cjs:82-103`).
- The staging route then changes those bytes twice before promotion:
  1. `tools/staging/edition.cjs` (`site-color-review.yml:409-413`) rewrites every HTML page. Its `render()` strips analytics, adds robots and `site-environment` meta tags, and inserts `STAGING · <sourceCommit[0:8]>` (`edition.cjs:9-27`).
  2. `package.cjs build` adds host files into `public/`: `_headers`, `404.html` if it is missing, `_staging/revision.json` with `sourceCommit`, `sourceTree` and `publicDigest`, and `_redirects` under the snapshot policy (`package.cjs:135-156, 243-249`).
- The manifest of the promoted `staging-package/public` therefore always differs from the `output` job's manifest. It even embeds M's SHA. Section 4 then means "failure, no record" on every restage.
- The 3.1 re-check's suggested fix had the same flaw. I withdraw it.

**Fix.** Bind on comparable bytes:

- **(a) Preferred.** The restage `build` job computes `output-digest.manifest()` of the `artifact.cjs build` output *before* `rendition`/`edition` (the same command and fixed environment as `buildAt`) and puts it in its outputs. The record job requires it to equal the `output` job's manifest of M. The record job also checks, from the promoted package's `staging-package.json` and the recovery state, that the package's `sourceCommit == M` and `sourceTree == tree(M)`, and that the package artifact was built in this run and attempt. The record holds both:
  - the plain manifest, which is the carry basis;
  - `publicDigest`, which identifies what was promoted.
- **(b) Alternative.** Define a normalised manifest that excludes the `hostFiles` listed in `staging-package.json` and undoes the edition. This is fragile; I do not recommend it.

State the residual: both manifests are computed by candidate-code jobs. Equality proves the two jobs agree, not that either is honest. `output-digest.cjs:3-6` says a digest "can only waive staging, never publish". D-1 now lets it carry production eligibility, so update that comment and the contract.

Tests:

- a content-mode restage, where `composeContentGeneration` may differ from a plain build: state whether the plain manifest is still the basis;
- a package whose source is not M produces no record;
- a genuine restage produces a record (this test would catch the current defect).

### B-B: the production derivation for carried and staged-head records cannot run as specified

**Evidence.**

1. **The identical-tree guard in the build step.** `site-release-candidate.yml` runs `artifact.cjs build quality-artifact --accepted-generation quality-reports/staging/public`. `stagedGeneration` throws "Accepted generation requires the identical staged source tree" unless `staged.sourceTree === HEAD^{tree}` (`artifact.cjs:415-422`).
   - For a carried record, the chain's package is L's tree or an older one.
   - For staged-head, it is H's tree.
   - Both differ from M's tree, so the build fails before `bind` and `validate` are reached. Section 6 changes only `validate` and `bind`.
2. **The digest comparison mixes byte sets.** "The record's output digest equals the output digest of the production build of M": the record holds the plain staging-mode manifest, while the production build is `artifact.cjs build` followed by `color.cjs` and `release/edition.cjs build` (`site-release-candidate.yml:75-80`). These never match. The plan must name which bytes are compared, for example "the plain `artifact.cjs build` manifest of M, computed in the production `build` job before color and edition".
3. **The restage evidence contract is incomplete.**
   - `authenticate`/`validate` need `names()` (`staging-policy.cjs:14-26`):
     - `site-public-review-*`;
     - `site-gate-full-staging-*`, whose `release-manifest.json` `bind` consumes (`site-release-candidate.yml:63-70, 88`);
     - six report artifacts.
   - They also need a job table (`:63-85`) and `triggering_actor == owner` (`:56`).
   - Section 6 names only `site-review-package-*`, `site-staging-recovery-*` and the record.
   - For a `workflow_run` restage, `triggering_actor` is whoever triggered the upstream run. For a violation that is a non-owner, so the actor rule must be redefined: the record's trust replaces it.
   - `validate` also requires `tested.sourceCommit == authentication.testedSource` and `contentRelease` equality (`staging-policy.cjs:144-160`). The new derivation must say which of these change.
4. **Other callers of `authenticate` are unspecified.**
   - `actions.cjs publicInputs` re-authenticates `authenticate(proof.releasePR, gate.sourceCommit)` and compares it deep-equal to the stored authentication (`actions.cjs:135-162`).
   - The `release_pr` input of `site-release-candidate.yml` ("Merged PR with successful unchanged staging source") has no meaning for a carried or restaged record.

**Fix.** Add a production-derivation subsection that states:

- **(a) Generation reuse.** For the record derivation, either build M fresh (no `--accepted-generation`), or allow generation reuse when the record's plain manifest equals the plain manifest of M built in this job. Then `color` and `edition`. Content releases need a stated rule for `contentRelease`.
- **(b) The exact bytes compared.**
- **(c) The restage artifact set.** Reuse `names()` (the restage already runs the full gate through `site-release-checks.yml`), plus the restage job table and the actor or trust rule.
- **(d) Re-authentication.** `publicInputs` and `bind` re-authenticate through `authenticateEligibility(M)`, and the inputs of `site-release-candidate.yml` gain a record or `main_sha` mode.

Tests: a carried and a staged-head production run end to end (build, then `bind`, then `validate`), with a tree that differs from the package's tree.

### M-A: offline readers should check embedded facts; only the online controller should verify Sigstore

**Evidence.**

- Section 5: "Offline `verifyHistory` takes the record plus its saved attestation bundle and verifies the bundle the same way."
- `verifyHistory` is synchronous and offline. It runs in candidate builds (`artifact.cjs:348`) and in local builds. `validate` is offline too (`archive.cjs:25`).
- Bundle verification there needs:
  - the `gh` binary, which is not a repository dependency;
  - network access for TUF, or a pinned `--custom-trusted-root` that has to be kept current;
  - possibly a token (not verified).
- It adds no trust, because candidate code runs those readers.
- The bundle also has to travel with the record. The plan does not say that `attest-build-provenance`'s `bundle-path` output is uploaded.

**Fix.**

- `authenticateEligibility` runs in controller steps only: the restage, `selectAccepted`/`authenticateHistory`, `staging-policy.authenticate`/`publicInputs`. It verifies the attestation and returns a proof object with these fields:
  - the record;
  - the record's sha256;
  - the certificate SAN, Run Invocation URI, Source Repository Ref, Build Trigger and Source Repository Digest;
  - the Rekor log index.
- `verifyHistory` and `validate` check that proof structurally, against git (`main`, tree) and against the embedded digests, as `verifyHistory` already does for `accepted-repository-merge` proofs (`content-baseline.cjs:461-479`).
- If offline cryptographic verification is still wanted, say how `gh` and a pinned trusted root are provided, and what happens when they are missing (fail or skip, and where).

### M-B: the record branches of the readers are not specified after B-2

**Evidence.**

- Section 3 of 3.2 keeps `verifyMerge` throwing for `authenticate` and `authenticateHistory`.
- But the record path cannot call it: `verifyMerge` throws "merged source tree differs" for every drifted merge (`admission.cjs:259-263`).
- `selectAccepted` calls `staging-policy.authenticate(pr.number, pr.head.sha)` for each recent merged PR (`content-baseline.cjs:546-551`). `authenticateHistory` calls `verifyMerge(..., parents[0])` for each intervening repository merge (`:420-425`).
- After RULESET (strict off), most merges behind main differ in tree. The content-baseline route then falls back to platform builds without anyone noticing. That is safe, but the decision comment lists `content-baseline.verifyHistory` and `verifyMerge` tree equality as AC04 sites.
- 3.1 §6 said `verifyHistory`/`selectAccepted` accept records. 3.2 says "Sections not named here stand as in 3.1" but rewrites §6 without those bullets, so it is ambiguous whether they still stand.

**Fix.** State the reader table explicitly:

| Reader | Legacy branch | Record branch |
| --- | --- | --- |
| `authenticate` | strict `verifyMerge` | `authenticateEligibility(M)`, `productionEligible`; no `verifyMerge` |
| `selectAccepted` | — | accepts a record for the accepted merge |
| `authenticateHistory` | — | accepts a record (or the existing App proof) for intervening repository merges |
| `verifyHistory` | — | checks the embedded proof per M-A |

Tests:

- content-baseline reuse after a carried drift merge;
- a non-owner or auto-merged record branch is refused because of `trust: violation`.

### Minor

- **m-a (exact identity).** Use `--cert-identity https://github.com/<repo>/.github/workflows/site-main-restage.yml@refs/heads/main`, or an equality check on the SAN, instead of `--signer-workflow`. Also:
  - keep `--source-ref refs/heads/main`;
  - add `--deny-self-hosted-runners`;
  - require Build Trigger ∈ {`workflow_run`, `workflow_dispatch`};
  - parse `runInvocationURI` for the run id and attempt (there is no flag for it).
- **m-b (other signers).**
  - Add static tests:
    - `site-main-restage.yml` has no `workflow_call` trigger;
    - the workflow-level `permissions` grant neither `id-token` nor `attestations`;
    - only `record` has them.
  - The reader checks Build Config URI == SAN.
  - The `record` job uses no `actions/cache` and runs no executable produced by a candidate job. It only parses candidate artifacts as data. This closes cache poisoning into the signing job.
- **m-c (artifact name and attempts).**
  - `main-eligibility-<M>` has no run or attempt suffix. A re-run of a failed attempt would collide, or leave two artifacts in one run. The repository convention is `<name>-<run>-<attempt>`.
  - Name it `main-eligibility-<M>-<run>-<attempt>`, and take the attempt from the certificate.
  - The artifacts API returns `workflow_run.id` but no attempt. So "completed, successful" must be checked on that attempt (`GET /runs/{id}/attempts/{n}`).
- **m-d (run success versus record job).** If a display or comment job fails after `record`, the run concludes failure and a genuinely attested record is rejected, so the next merge restages needlessly. Either make `record` the last job, with no failing jobs after it, or accept the record when the `record` job of that attempt succeeded.
- **m-e (trust wording).**
  - Drop the clause "that has no restaged owner-trust record of its own". A violation merge's own restage always records `violation`, so the clause can never be met.
  - Define the staged-head range as the first-parent commits in `(merge-base(H, M^1), M]`.
  - State that a violation *before* that merge-base is covered because H's owner merge and accepted staging contain it. This is the same reasoning as "restaged clears".
- **m-f (duplicate records).** The post-lock re-check can still restage M twice if the lock is released before the first run's `record` job attests. Either keep the lock until the record is written, or define how readers choose among several valid records for M (any valid one, or the newest), and test it.
- **m-g (manual production after a violation).** See §4.
- **m-h (leftovers).** Still open:
  - the interleaved promote-order test;
  - `mirror-recovery` parity in `findRecovery` for the restage;
  - the rollout note for PR runs on old code that see a main lock holder (`lock.cjs:15-40`);
  - `GH_TOKEN` in the `github-script` steps that shell out to `gh`.

## 6. Next gate

Revision 3.3 must:

- rebind the restaged digest on comparable bytes (B-A);
- specify the production derivation end to end, covering generation reuse, the compared bytes, the restage artifact and job contract, `publicInputs` and the inputs (B-B);
- move cryptographic verification to the controller readers (M-A);
- specify the record branches of the readers (M-B).

The minor items can be folded in. After that, a narrow delta re-check.

Library work that these findings do not touch can start now:

- the recovery union with in-progress promote;
- the lock union;
- `identityReport`;
- the trust-range function;
- the attestation reader (with m-a to m-c).
