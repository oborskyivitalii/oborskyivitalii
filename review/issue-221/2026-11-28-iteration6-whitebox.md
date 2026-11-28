# Issue 221 / PR 222 round 6: White-box QA (first result)

- **Role:** White-box QA, fresh nonauthor reviewer. I made no edits, commits or pushes in `/home/user/oborskyivitalii`, created no worktree there, and made no GitHub writes. GitHub use was one read-only `gh api repos/...` call to read the allowed merge methods.
- **Prompts read:** `agents/reviewers/README.md`, `agents/reviewers/white-box-qa.md` and `AGENTS.md`, all at the candidate head.
- **Candidate:** `work/issue-221-simplify-delivery` at `9639975da39399036b719226d1e3f4b70268da85`. The merge-base with main is `14b73ac095b411bdee281182f84e8cbe9399efa2`.
- **Delta reviewed:** `5503e527..9639975d`, first-parent commits only (`686867b1`, `344ef1c1`, `efb6337a`, `9639975d` and the RI/record commits). Changes that came from main through `7663edf4^2` are excluded: `serve.cjs`, `secrets-publication.json`, issue-219 files and `dev/cli`.
- **Prior input:** `git show a6cd1246:review/issue-221/2026-11-28-iteration4-whitebox.md`. That report is from round 4; round 5 ran no White-box pass.
- **Isolation:**
  - The scratch clone is `/tmp/wb6/repo` (`git clone --no-checkout`, detached at the candidate, `refs/remotes/origin/main` set to `14b73ac0`). The parser `node_modules` is symlinked from the main checkout.
  - The fixtures are in `/tmp/wb6/fx{A..F}`, `/tmp/wb6/shallow2` and `/tmp/wb6/mut/*`.
  - The scripts are in `/tmp/wb6/{probe.cjs,tests/adv.sh,tests/issuer-route.test.cjs,tests/mut.sh}`.
  - Before every node, python and git command I unset `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_0..2`, `GIT_CONFIG_VALUE_0..2` and `GIT_ASKPASS`.

## Verdict

**Accept with non-blocking findings. No blockers.** I found 3 Minor and 5 Nit findings.

- **Focus 1 (merged guide-record proof):** I could not get an arbitrary hex value admitted by shaping data. Every probed attack fails closed. That covers record shape, duplicate hex, a merge, a squash or direct edit, an evil merge, an octopus merge, replace objects, a shallow history and a side-branch merge-base. The remaining issues are about durability and diagnostics (W6-01, W6-02), plus provenance nits (W6-07).
- **Focus 2 (blocked records keep the route):** no path lets a failed admission reach success. A blocked record can carry the route of a snapshot that publish itself rejected (W6-03).
- **Focus 3 (`plain()`):** links, images and HTML are now neutralised. `www.` and e-mail autolinks, emphasis and bidi/control characters still get through, and the code comment overstates the guarantee (W6-05).

## Focus 1: why no arbitrary hex value can be admitted (source analysis plus fixtures)

**Which spans can be admitted.** `proveGuideRecord` approves only two spans: the whole `base_sha` value (span `{1}`) and the whole `scope_sha256` value (`bind`, 64 hex). Both values must equal the checker's own output (`jsonSpans` checks `expected.value === value`).
- `base_sha` must be an existing local commit (`check_ri_ci.py` calls `cat-file -t`).
- `scope_sha256` is the SHA-256 of the checker's scope JSON.

Neither value can be chosen without a preimage. So the admitted values are always genuine public identifiers.

**Hex that appears elsewhere is not admitted.**
- `approvedValues` drops a value if any occurrence is outside an approved span. Fixture A copied the scope hex into `rationale`: only `base_sha` was admitted.
- With duplicate keys or `\u` escapes, the `jsonSpans` token-identity and coverage asserts throw (fail closed). An escape also moves the hex off span 1.

**The merged-record bytes are fixed by main.**
- Files that the PR changes are excluded from the merged set.
- The clean-status check plus `reviewed.toString() !== text` bind the working-tree bytes to the second-parent blob.
- An evil merge that changes the record is rejected by the existing test (mutant M1 is killed).

**Squash, direct edit and octopus merges are not proved.** Fixture C (octopus): `%P` gives 4 fields, so the record is not proved. A direct commit gives 2 fields and is not proved either (existing test).

**Replace objects are disabled.** `--no-replace-objects` and `GIT_NO_REPLACE_OBJECTS` are applied consistently in `publicationGit`, the ancestor check and `guide_scope`. Fixture D: a `refs/replace` object that makes a direct commit look like a two-parent merge is ignored, and the record is not proved. Grafts are a different case (W6-07).

**Symlinks and gitlinks fail closed.** A symlink or gitlink record in main makes `readRegular` assert (the scan crashes, fail closed). The checker also refuses any mode other than 100644/100755.

**The stderr diagnostic is safe.** It contains:
- a path that matched the anchored `guideRecordPattern` (ls-tree quotes unusual names, so they never match);
- one of four fixed reason strings.

It includes no record values and no checker stderr, and it cannot start a `::` workflow command.

**The remaining trust is unchanged.** In the PR run, the scanner, `check_ri_ci.py` and the Markdown parser are candidate code, so a PR that edits the checker could make it echo values. For merged records this only re-admits bytes that are already in main. The PR's own single-record path already had this exposure before this delta, and a checker edit is guide-scope controlled.

**Cost per scan (executed).**
- `collectGuideChecksumFields` on 6 merged records took 2.3 to 2.8 s (`probe.cjs`, five runs).
- One checker call per record took 342, 361, 437, 514, 423 and 342 ms.
- The cost grows linearly with the number of records. Each call has a 15 s timeout, and a timeout fails closed.

## Findings

| ID | Sev | Location | Evidence → mechanism → impact | Recommendation |
|---|---|---|---|---|
| W6-01 | Minor | `tools/quality/generated-checksums.cjs:712-775` (merged path); `.github/workflows/site-gtk-native-probe.yml:118`, `site-gtk-target-probe.yml:110`, `site-cause-fix-probe.yml:140` (depth-1 checkouts that run `scanners.cjs security`); repository settings | The merged proof replaces ledger rows for future guide records (AC06 scope decision; `SITE-RELEASE-GATES.md`). It holds only under four conditions:<br>1. the owner used a two-parent merge;<br>2. full history and `refs/remotes/origin/main` are present;<br>3. the current checker's scope rules are unchanged;<br>4. the parser toolchain is installed.<br>Read-only `gh api`: `allow_squash_merge: true` and `allow_rebase_merge: true`.<br>Executed:<br>• a depth-2 fixture (`/tmp/wb6/shallow2`) proved 1 of 6 records;<br>• a missing `node_modules` proved 0 of 6;<br>• a PR based on a side-branch commit (fixture B) left the issue-219 record unproved.<br>All of these fail closed, so no secret is admitted. But once a future record relies only on this proof, one squash merge, one scope-rule edit or one depth-1 probe makes **every later security scan fail** on an unrelated record. Today all six records still have ledger rows (`secrets-publication.json`, `secrets-reviewed-checksums.json`), so nothing fails yet. | Choose one of two options:<br>• keep adding ledger rows at merge time as the fallback;<br>• require merge commits for PRs that carry a guide record (ruleset or guide text), and state the depth and origin preconditions for the probe workflows.<br>Add a test that a squash-merged record is not proved and that the reason is named. |
| W6-02 | Minor | `generated-checksums.cjs:733-737, 750, 773` | The diagnostic misattributes causes (executed):<br>• a missing parser toolchain is reported as "the guide checker no longer reproduces its scope at the tested head";<br>• a shallow boundary, and a side-branch merge-base, are reported as "last changed outside a two-parent merge".<br>`proveGuideRecord` turns every failure into `null`: non-zero exit, timeout (`status === null`) and scope mismatch alike. The owner would be told to repair the checker or add ledger rows when the real fix is to the environment. | Report checker exit, signal or timeout separately, with the first line of the checker's stderr (bounded and public: it prints only the expected scope JSON). Check `git rev-parse --is-shallow-repository` and name it. |
| W6-03 | Minor | `tools/quality/delivery-admission-issuer.cjs:191-200, 213-215`; test `tests/delivery-admission.test.cjs` ("a blocked publish keeps the route decision…") | The route is taken from `result` even when publish itself rejected that snapshot:<br>• **R1:** `first.candidate.commit !== source` (head moved). The retained record says `candidate: {commit: source}` but carries the route of the other commit. The job summary then reads "PR N: Admission snapshot blocked" followed by "Site staging: waived (route row 4, equal public output)…". The existing test asserts this on purpose, with `moved.candidate = c…`.<br>• **R3:** `validateSnapshot` fails (wrong controller), and the invalid snapshot's route is still retained (`state: blocked`, `stagingInapplicable: true`).<br>**No leak into success:**<br>• `finalize` runs only when `pending == 'true'`, which is returned only for an eligible snapshot;<br>• R2 (controller failure after an eligible retain) issues no success write;<br>• the aggregate needs `evaluate`, `snapshot` and `finalize` to all succeed;<br>• no code consumes retained blocked records (grep).<br>The impact is a misleading owner-visible decision line for a commit it was not computed for. | Retain `result`'s route only if `validateSnapshot` passed and `result.candidate.commit === source`. Otherwise either drop the route, or store `route.candidate` and print that commit in `stagingDecision`. Change the test so that the moved-head case expects no route, or the other commit named. |
| W6-04 | Nit | `delivery-admission-issuer.cjs:227` | **R5 (executed):** a block thrown by `collect` with `error.route` gives a check-run summary of "Lane: unclassified", while the retained record has `lane: 'repository'`. The summary uses `result?.lane` and the record uses `route.lane`. | Use the same `route.lane || result?.lane || 'unclassified'` expression in both places. |
| W6-05 | Nit | `tools/quality/output-digest.cjs:154-166` | Executed with `plain()` on crafted reasons:<br>• `www.evil.example/login` and `admin@evil.example` pass unchanged, and GFM autolinks both;<br>• `**Site staging: waived (route row 4)**` passes and renders bold, which imitates the decision line;<br>• U+202E (bidi override) and `\f` are kept;<br>• a leading `\v` is trimmed, which is harmless because the reason always follows a list prefix.<br>The comment "so build output cannot imitate the route decision" is stronger than the code. A hostile candidate build also runs in the same `output` job with write access to `controller/` and to the runner's summary file, so `plain()` is hygiene for benign stderr, not a boundary. The authoritative decision stays in the issuer job. | After the backticks are stripped, wrap the whole reason in a single code span. Code spans render literally: no autolinks and no emphasis. Strip Unicode `Cc`/`Cf` characters. Soften the comment. |
| W6-06 | Nit | `tests/quality-sources.test.cjs` (merged-record test) | Executed mutants on `generated-checksums.cjs`, each run against both guide tests (NOOP control N00: 0 failures):<br>• **M1** (bytes check removed): killed;<br>• **M5** (`--first-parent` removed): killed;<br>• **M2** (accept `merge.length >= 2`, which would admit an octopus merge): survived;<br>• **M3** (ancestor check disabled): survived;<br>• **M4** (prove at the PR head instead of the tested head): survived;<br>• **M6** (PR-changed records also go through the merged path): survived. M6 is about equivalent to the original, because the bytes check rejects them. | Add three fixtures: an octopus merge, a record whose `base_sha` is not an ancestor of the first parent, and a HEAD whose control scope differs from the tested head (this kills M4). |
| W6-07 | Nit | `generated-checksums.cjs:184-193` (`gitEnvironment`), `:635-649` (`guideBase`) | **Fixture E (executed):** `.git/info/grafts` is honoured despite `--no-replace-objects`. A direct commit grafted as a merge of the tested head was proved. Only provenance is forged: the admitted values are still the checker's genuine outputs, and grafts cannot be pushed, so this is local-only.<br>Two related gaps:<br>• `gitEnvironment` does not strip `GIT_GRAFT_FILE` or `GIT_SHALLOW_FILE`;<br>• `guideBase` spawns git without `env: gitEnvironment()`, so `GIT_DIR` and `GIT_CONFIG_*` still reach it. This partly contradicts the C5-07 claim of a "sanitized Git environment". | Pass `env: gitEnvironment()` in `guideBase`, and strip `GIT_GRAFT_FILE`. Optionally refuse the proof when `info/grafts` exists. |
| W6-08 | Nit | `generated-checksums.cjs:716-728` | `ls-tree -r --name-only <ancestor> -- review` returns 104,320 bytes today (1,898 paths). That is about 10% of the 1 MiB `maxBuffer`. When the buffer is exceeded, `spawnSync` fails and the scan crashes (fail closed). | Use a pathspec such as `'review/*/workflow-guide-evidence.json'`, or raise the buffer. |

## Risk to test matrix (delta)

| Risk | Independent oracle | Check | Result |
|---|---|---|---|
| A data-shaped record admits arbitrary hex | Only checker-computed `base_sha` and `scope_sha256` values in approved spans | Fixture A; source analysis | Not admitted |
| Evil merge, squash or direct edit | Bytes must equal the second parent of a two-parent first-parent merge | Existing test (M1 killed); fixture C (octopus) | Not proved |
| Replace objects or grafts | Git provenance must be immutable | Fixtures D and E | Replace objects ignored. Grafts honoured, provenance only (W6-07) |
| Shallow, side-branch or no toolchain | Fail closed with an accurate cause | `shallow2`, fixtures B and F | Fails closed; cause misreported (W6-01, W6-02) |
| A blocked record looks waived or reaches success | Success requires an eligible snapshot bound to the source | R1 to R5 (`issuer-route.test.cjs`); workflow analysis | No success. Misattribution (W6-03, W6-04) |
| Stderr in the summary | One literal, inert line | `plain()` probes | Residual autolinks and emphasis (W6-05) |

## Executed (all on candidate `9639975d` in `/tmp/wb6/repo`)

| Command | Result |
|---|---|
| `node --test tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs` | 90 tests: 90 pass, 0 fail (46.9 s) |
| `node --test --test-name-pattern=guide tests/quality-sources.test.cjs` | 2 tests: 2 pass (21.0 s) |
| `python3 -m unittest tests.test_issue221_acceptance` | `Ran 4 tests`, `OK` (56.9 s). The `concurrency.group` value parses with PyYAML. |
| `node /tmp/wb6/probe.cjs .` | All 6 merged records proved, about 2.6 s. Without `node_modules`, 0 of 6 proved, with the misleading reason. |
| `/tmp/wb6/tests/adv.sh` | Fixtures A to F as described above |
| `node --test /tmp/wb6/tests/issuer-route.test.cjs` (`WB6_ROOT=/tmp/wb6/repo`) | 5 of 5 pass. These record the observed behaviour, not the intended behaviour. |
| `/tmp/wb6/tests/mut.sh` | N00: 0 failures. M1 and M5 killed. M2, M3, M4 and M6 survived. |

## Limits

- The work was source analysis, local execution and hand-designed mutants on the pinned head. I observed no Actions run, no App issuance and no full `scanners.cjs security` run. That scan needs the full detect-secrets toolchain and the site build, and I ran only `collectGuideChecksumFields`.
- The GFM rendering of `plain()` output is reasoned from the GFM spec. I did not render it on GitHub.
- I did not re-run the round-4 open items (W4-04 to W4-10) beyond what the delta touched. Not reviewed: guides, ACs, gates and RI registry text.
- The scratch fixtures under `/tmp/wb6` remain. I touched no other `/tmp` worktrees (`rev-base`, `rev-head`, `wb5`, `wtb`).
