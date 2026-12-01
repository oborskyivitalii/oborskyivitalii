# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 8 (final delta)

- Role: Requirements & Acceptance Reviewer. Followed `agents/reviewers/README.md` and `agents/reviewers/requirements-acceptance.md`, read at head.
- Candidate: Draft PR 241, branch `work/issue-221-drift`, head `d99ab4c12829d70a8b77d52634b9ffa8b045b99e`; merge-base `26afbf031b8a7dc401669429b29adce33c96612a`. PR REST GET: head d99ab4c1, base 26afbf03, draft, open, mergeable_state `blocked`.
- Delta `a02912c1..d99ab4c1`: fix commit `b5e4fc2f`. The rest only keeps records: `83b7ff9a` and `d99ab4c1` regenerate RI, `7dd36638` pins the round 7 reports, `a2a902a7` writes the round 7 record, `548e91ae` rebinds the guide record.
- Sources read: the full delta diff; the round 7 reports at `7dd36638:review/issue-221/ac04b-round7/` (requirements, white-box, exploratory, code; prior-round outputs, read only for their finding IDs and claimed mutants); the "Round 7" section of `review/issue-221/2026-12-01-ac04b-review-rounds.md`; AC04 in `.github/acceptance/issue-221.json`; `guides/SITE-STAGING.md` "Main restage after merge"; plan §7 and "Implementation deviations"; `review/issue-221/workflow-guide-evidence.json`; `tools/staging/main-restage.cjs` (`supersededBy`, `clearsViolation`, `outcome`); `tools/release/staging-policy.cjs` (record path); the PR body and issue comment 7319408083 (REST GET); check-runs on d99ab4c1 (REST GET).
- Isolation: fresh launch, no author conversation. No current (round 8) peer outputs read. No commits, no GitHub writes. Scratch worktree `/tmp/r8req` (detached d99ab4c1) and mutation scripts in `/tmp/r8mut`, both removed. GIT_CONFIG_* and GIT_ASKPASS unset for every run.
- Limits: owner decision card not seen (relied on repository texts). Not run: CI, live DRIFT-RUN behaviour, actionlint, GitHub load-time validation.

## 1. Verdict

**Pass: 0 blocking, 0 major, 0 minor, 3 nits.**

Every round 7 disposition holds at d99ab4c1. Each mutant the round record says now fails the suite (AR14, AR22, SB2, SB3, W6, AR25, AR26, CV9), plus W4 and a revert of the F7-1 guard, is killed by a named new test. The text fixes for R7-m1, R7-n1, R7-n2, R7-n3 and F7-2 are in place and accurate.

**Ready to leave Draft from a requirements view: yes.** The nits are wording only and need no further round.

Leaving Draft is not acceptance. Remaining, in order: REVIEW acceptance across all four round 8 roles; the draft-deferred required checks on the ready head (note: `Change admission` on d99ab4c1 currently reports "Admission controller failed: App API request failed: HTTP 404", unlike "blocked" at a02912c1; not attributable from this review, must be green once ready); RULESET (owner turns strict off); DRIFT-RUN; RESIDUAL (owner at AC04 closure).

## 2. Findings

### Nits

**n8-1. "A timeout also ends as cancelled" is stated as fact, but nobody has observed it.**
- Locations: `guides/SITE-STAGING.md:745` ("or a timeout"), `review/issue-221/2026-12-01-ac04-drift-plan.md:623`, `tools/staging/main-restage.cjs:829`.
- Round 7 Exploratory O-1 recorded that GitHub reporting `needs.decide.result == 'cancelled'` for a decide timeout was not observed. If it reports `failure`, the red "decision failed ... retry by dispatching" row applies, which is also correct. So the decision does not change either way; only the text is too sure.
- Treatment: optional. Hedge the wording ("a timeout, if GitHub reports it as cancelled"), or observe it at DRIFT-RUN.

**n8-2. The guide's best-effort sentence does not name the new stop at an unauthenticated record.**
- Location: `guides/SITE-STAGING.md:756-760` ("... a lookup error means no note"). Code at `tools/staging/main-restage.cjs:565-569` now stops without a note at any listed record that does not authenticate (F7-1). That includes a listed violation record, which before this change fell through to `mergeTrust`.
- "Lookup error" reasonably covers a failed verification, and the change errs toward silence, so this is not a contradiction.
- Treatment: optional. Add "or a record that no longer verifies".

**n8-3. "Every surviving mutant fails closed" is a little broad for SB3.**
- Locations: issue comment 7319408083 ("all surviving mutants failed closed"); round record `review/issue-221/2026-12-01-ac04b-review-rounds.md:166`.
- The white-box report's own consequence for SB3 was that "an unattested artifact can silence a decision": a drifted M would end neutral as superseded and not restage. Production still fails closed, but drift visibility does not. This quotes the white-box summary, and SB3 is now killed by test 62.
- Treatment: none needed. It is historical summary wording.

### Examined, no finding
- **F7-1 guard scope.** `if (listed && !value) return false` also stops at a listed violation record that fails verification. Silence is the documented best-effort direction, and the guard never affects a decision.
- **R7-m1 claim.** The AC text now reads "... range-trust, chain or record lookup of the decision fails (resolving M itself can still fail it)". The issue comment names M's PR, owner trust and tree. Together they cover the resolve job and the decide job's `commitInfo`. The test title at `tests/main-restage.test.cjs:1935` is narrowed to "range, merge-base and trust lookups". Index and getBranch failures are covered by the separate dispatch test.
- **R7-n2.** The round 6 line `:155` still says "names the newer run". It is corrected by a note in the round 7 dispositions (`:173`), not edited in place. That is acceptable for an append-only record, and the correction is accurate to the code.
- **R7-n3.** The plan deviation bullet "Terminal status (§7; rounds 2 to 6)" matches §7's two departures: a cancelled run is not a failure, and a supersession is quiet except a cancelled decision on current main.
- **Guide record.** `scope_sha256` is rebound. `reviewer_execution` adds the round 7 agent ids (they match the round record), says truthfully that the exception sentence was added after round 7, and says round 8 covers it. `node tools/dev/cli.cjs check` passes, guide-review included.
- **Code n7-1 and n7-2 accepted, not changed.** Reasonable: same decision, different reason text. On the dispatch race, resolve refuses a dispatch unless its commit is main, and publish, deploy-lock and promote refuse once main moves.

## 3. Round 7 dispositions verified at d99ab4c1

| Round 7 item | Claimed disposition | Verified |
| --- | --- | --- |
| WB7-1 (AR14, AR22) | test 57 asserts `testedSource` H and `stagingTree` X | Holds. AR14 killed (tests 57, 65), AR22 killed (57). |
| WB7-2 (SB2, SB3) | only a newer authenticated record supersedes | Holds. Both killed by test 62. |
| WB7-3 (W6, W4) | exact `loud` expression; status-close needs include promote | Holds. W6 and W4 both killed by test 64. Text check only, as DRIFT's "checked as text" says. |
| WB7-4 (AR25, AR26) | carry rooted at another PR's staged head reads that PR | Holds. Both killed by test 65. |
| WB7-5 (CV9) | violation several commits back | Holds. A walk limit of 2 in `clearsViolation` is killed by test 63. |
| F7-1 | walk stops without a note at an unauthenticated listed record | Holds. Removing the guard is killed by test 63. |
| F7-2, R7-m1, R7-n1, R7-n3 | claim narrowed; test title, comments, guide and plan updated | Holds. Text matches the code (`main-restage.cjs:828-830`, workflow `:840-841`, guide `:768`, plan `:621-625`). |
| R7-n2 | round 6 wording corrected | Holds, by note (see above). |
| Accepted: Code n7-1, n7-2, Exploratory note | not changed | Reasonable. |

## 4. Intent / AC to check or gate to observed (at d99ab4c1)

| Element | Check / gate | Observed |
| --- | --- | --- |
| D-1 eligibility and carry | DRIFT; DRIFT-RUN | Fixtures pass. Production staged-head and other-PR carry paths are now executed. Live run pending. |
| D-2 equal output quiet | DRIFT; RESIDUAL | Holds. Inherited-violation exception is owner-accepted. Bootstrap, evidence-lifetime, chain-bound and direct-push restages stay open in RESIDUAL. |
| D-4 violation restages, never eligible; clearing visible | DRIFT | Holds. Clearing note is best-effort and errs toward silence. |
| D-7 owner dispatch | DRIFT | Holds within the decision. Claim correctly excludes resolving M. |
| Superseded / terminal status | DRIFT; guide | Holds. Only a newer authenticated record supersedes. Cancelled decision on current main comments. |
| Acceptance pytest | `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` | 8 passed (119 s). |
| Targeted node | main-restage, staging, review-flow, content-baseline, release-controller | 153/153 (main-restage 65, matching the PR body). |
| Other node suites in PR body | auto-stage, content-delivery, delivery-admission, delivery-observation | 122/122 (20+11+23+68, matching the PR body). |
| Repo check | `node tools/dev/cli.cjs check` | pass |
| ESLint | repo config on the 16 changed JS files since merge-base | exit 0 |
| PR body | REST | Accurate: head d99ab4c1, counts, round 7 table, "Round 8: next", open items. |
| Issue comment 7319408083 | REST | Accurate, including the correction of the round 6 dispatch claim. n8-3 is minor wording. |
| CI on d99ab4c1 | check-runs REST | `Change admission` failure "App API request failed: HTTP 404" (controller failure; was "blocked" at a02912c1). Other required checks are draft-deferred or skipped. |
| REVIEW, RULESET, DRIFT-RUN, RESIDUAL | human gates | Pending. |

## 5. Unresolved items and next gate
- n8-1, n8-2, n8-3: optional text-only changes. Accepting them in the round record is fine. Any change to `SITE-STAGING.md` requires rebinding the guide record's `scope_sha256`.
- Owner at AC04 closure (RESIDUAL): m-8; staged-head after a violation; the four equal-output restages beyond D-7; the refused identical-tree limitation.
- Order: REVIEW (round 8, all four roles) → leave Draft → required checks green on the ready head (investigate the Change admission controller 404 if it persists) → RULESET → DRIFT-RUN → RESIDUAL.

## 6. Correction scope
- Rechecked: the whole `b5e4fc2f` diff; the walk guard; the supersession and production record paths, by mutation; the workflow comment and guide sentence; the AC04 sentence; plan deviations; the guide record; PR body; issue comment; CI state.
- Reused from round 7: the RESIDUAL gate text and the rest of AC04. Only the dispatch clause of AC04 changed in this delta (verified by diff).

## 7. Commands
- `git worktree add --detach /tmp/r8req d99ab4c1`, with toolchain `node_modules`/`venv` symlinked from the main clone.
- `node --test tests/main-restage.test.cjs tests/staging.test.cjs tests/review-flow.test.cjs tests/content-baseline.test.cjs tests/release-controller.test.cjs` → 153 pass.
- `node --test tests/auto-stage.test.cjs tests/content-delivery.test.cjs tests/delivery-admission.test.cjs tests/delivery-observation.test.cjs` → 122 pass.
- `node tools/dev/cli.cjs check` → pass. `python3 -m pytest -p no:cacheprovider -q tests/test_issue221_acceptance.py` → 8 passed. `eslint --config tools/quality/eslint.config.cjs --no-ignore --no-inline-config` on the changed JS → exit 0.
- Mutations: each was a single replacement, followed by `node --test tests/main-restage.test.cjs` and a restore. All were killed: AR14 (2 failures), AR22, AR25, AR26, SB2, SB3, CV9 (in `clearsViolation` only), F7-1 guard removed, W6, W4.
- REST GET: `pulls/241`, `issues/comments/7319408083`, `commits/d99ab4c1.../check-runs`, `commits/a02912c1.../check-runs`.
- Cleanup: worktree removed and pruned; `/tmp/r8mut` removed; main clone clean.
