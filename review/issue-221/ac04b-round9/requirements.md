# PR 241 (issue 221 AC04 part 2): Requirements & Acceptance review, round 9 (delta)

- Role: Requirements & Acceptance Reviewer. A fresh, nonauthor run. No author conversation was given to me; only the task packet.
- Contracts read: agents/reviewers/requirements-acceptance.md and agents/reviewers/README.md, at 57a2e1e6.
- Scope: the delta 0e051b10..57a2e1e6 (14 commits, 10 files, +251/-56). Head 57a2e1e609804b23b4b76dba2a9492b2e19a999f. PR base and current main are both 26afbf03.
- Sources:
  - issue 221 and its comments (gh api), and the PR 241 review comments (the two Codex P2 comments, 2026-12-01T18:02:55Z)
  - .github/acceptance/issue-221.json (AC04 text, the DRIFT, BASE and RETIRE checks, and the REVIEW, RULESET and DRIFT-RUN gates)
  - review/issue-221/2026-12-01-ac04-drift-plan.md (rev 3 to 3.4, owner decisions D-1 to D-7)
  - review/issue-221/2026-12-01-ac04b-review-rounds.md (rounds 1 to 8)
- Verdict: **PASS**. 0 blocking, 0 major, 1 minor, 3 nits. From a requirements view the delta may leave Draft. CI on the exact head is still unobserved: every full job was Draft-deferred or skipped. That CI run, and the round 9 record, are the next gates. They are listed below.

## Checks I ran

- **Isolation incident.** The shared working tree at /home/user/oborskyivitalii was modified while I reviewed it, by something other than me. At the time of checking, `git status` showed ` M tools/staging/review-flow.cjs`. The change was two mutant edits in `latestRecovery`: the error returns became `continue`. This looks like a concurrent mutation-testing reviewer. An issue221 DRIFT run against that tree failed on the new recovery test, which is the expected result for a mutant. I discarded every result taken from the shared tree. I then re-ran everything in my own clean clone /tmp/r9/req-clone, checked out at 57a2e1e6 with a clean `git status`. Toolchain node_modules are symlinked in; a missing publishing node_modules link caused one environment-only failure until I added it.
- **Second disclosure.** Before making my own clone, I ran `git checkout -q 57a2e1e6` once inside /tmp/r9/clone, a directory created by someone else. It was already at that SHA, so it was a no-op. I did not read the peer output files in /tmp/r9.
- **Results in the clean clone at 57a2e1e6:**
  - `python3 -m unittest test_issue221_acceptance` (8 tests: ROUTE, OUTPUT, ADMISSION, AUTOSTAGE, RETIRE, DRIFT, BASE, workflow parse): **OK**.
  - `node --test tests/prototype-admission.test.cjs tests/review-flow.test.cjs`: 37/37 pass. These two runs were done before I noticed the mutation, and the same suites then passed again inside the clean acceptance run (ADMISSION and DRIFT).
  - main-restage WB4-3: pass.
  - `check_ri_ci.py verify`: exit 0.
  - `check_ri_ci.py guide-scope --base-sha 26afbf03 --head-sha 57a2e1e6` returns `693f4cb2…a630c`. This equals `scope_sha256` in review/issue-221/workflow-guide-evidence.json, and the path list is identical.
- **Not observed:** the CI security job (Bandit and secret scan) and the CI acceptance job at 57a2e1e6. The PR is Draft (`draft: true`, mergeable_state blocked). Site basic checks, Local navigation and Issue acceptance evidence are `skipped`, and Change admission says "Draft-deferred". So the claim that CI failures 1 and 2 are fixed is backed only by local runs and code reading.

## Findings

### R9-m1 (minor): no round 9 or Codex disposition in the review record yet; the guide record names no review of the new guide sentences
- **Evidence:**
  - review/issue-221/workflow-guide-evidence.json `reviewer_execution` ends at round 8 (d99ab4c1).
  - The `rationale` says honestly that the triage rows "were added after round 8 and were not part of that review". It describes the SITE-STAGING additions as made "After the Codex review of the ready PR" (guides/SITE-STAGING.md:429-431 and :630-633), but does not say outright that no reviewer has checked them yet.
  - review/issue-221/2026-12-01-ac04b-review-rounds.md has no Codex or round 9 section.
  - Round 8's CI note ("rechecked when the PR leaves Draft") is still open.
- **AC impact:** the AC04/AC06 REVIEW gate. The guide accuracy of the two new sentences is backed only once this round is recorded. Nothing currently claims a review that did not happen, so this is truthful, but incomplete.
- **Treatment:** after round 9, add a round 9 section with the Codex P2 dispositions and the CI fixes to the rounds record. Extend `reviewer_execution`, or the rationale, to name the round 9 reviewers of the SITE-STAGING sentences. Then rebind the record only if its scope changes. Record the CI result when the PR leaves Draft.

### R9-n1 (nit): the BASE oracle does not exercise the final-admission history rule
- **Evidence:**
  - AC04 BASE automated_scope claims "staging identity and later staging phases accept a controller in protected main history and refuse a diverged one".
  - test_base_binding (tests/test_issue221_acceptance.py:181-201) runs main-restage and content-baseline. It pins `flow.controllerInHistory(` twice in site-color-review.yml (deploy and promote).
  - The new admission rule (tools/staging/admission.cjs:55-60, 80, 130) is tested only by tests/prototype-admission.test.cjs:204-243, which runs under the AC03 ADMISSION check (test_issue221_acceptance.py:55-60).
- **AC impact:** none on the result. The claim is now true; before this delta it was partly overbroad for the admission phase. It is backed by an executed acceptance test, just under another AC's check.
- **Treatment (optional):** add prototype-admission.test.cjs to the BASE node run, or pin `await flow.controllerInHistory(github, context, main)` in admission.cjs as text.

### R9-n2 (nit): the rationale does not say the Codex guide sentences are unreviewed
- **Evidence:** workflow-guide-evidence.json `rationale` (last two sentences).
- **AC impact:** none on the result; R9-m1 covers the substance.
- **Treatment:** add the same "not part of that review" phrase for the Codex-driven guide sentences, or resolve it through R9-m1.

### R9-n3 (nit, outside the delta's intent): the new Bandit rows expire before the remaining gates
- **Evidence:** the new Bandit rows (B603/B607 at check_ri_ci.py:744) copy `reviewBy: 2026-12-06`, like the existing check_ri_ci.py rows. That is five days after this review.
- **AC impact:** none now. If the merge or the RULESET/DRIFT-RUN work slips past 2026-12-06, the security job will fail on expiry.
- **Treatment:** awareness only.

## Delta item by item

1. **Bandit and secret ledger** (tools/quality/bandit-policy.json, secrets-publication.json)
   - The source_sha256 rebinds cover the existing check_ri_ci.py rows. B105 moved from line 752 to 762, and its bytes are unchanged (line 762 is `"pass": True,`).
   - Two new rows (B607, B603) cover `subprocess.check_output(["git", "-C", root, "merge-base", "--all", base, head])` at check_ri_ci.py:744-746.
   - Two ledger rows cover the new public hashes.
   - The rationale's description of the call checks out: fixed argv, no shell, the head is checked to equal the checkout at :737-738, and more than one base fails closed at :747-748.
   - "Its only caller" holds for production code. The acceptance test also calls it.
   - No behavior change. This stays within scope (AC06 BASIC and security subset).
2. **WB4-3 test** (tests/main-restage.test.cjs:1916-1938)
   - A stand-in `npm` (`exec sleep 30`) is put first on PATH. The test now asserts the exact reason `npm timed out after 1000 ms` and `durationMs < 30000`.
   - The oracle is stronger: an exact string instead of a regex, plus a duration bound. It no longer depends on how fast npm or its cache is.
   - Within scope. AC04 DRIFT-RUN still holds the real-runner plain-build-limit observation as a human gate.
3. **Codex P2, final admission** (tools/staging/admission.cjs)
   - `controller()` now awaits `flow.controllerInHistory`. The owner-actor, PR lease (moved head refused), base-ref and other checks are unchanged.
   - This is consistent with:
     - plan §2: "the controller requires its own commit to be an ancestor of current main"
     - AC03 ADMISSION: "older-controller acceptance"
     - AC04 BASE: "later staging phases"
   - It fixes exactly the failure Codex described: a successful promote whose merge-admission was rejected because the main tip had moved.
   - Test: ahead or identical is accepted for begin and publish. Diverged or behind is rejected for both, with no writes.
   - No new owner decision is needed; this is not new scope.
4. **Codex P2, recovery selection** (tools/staging/review-flow.cjs:533-576)
   - `latestRecovery` returns `{finished, error}` instead of throwing. `findRecovery` compares writers by `finished` and asserts only the newest promotion's error.
   - This matches plan rev 3.1 (R3-01): "takes the one whose successful promote job finished last". The pre-delta code broke that rule whenever the older writer's newest run was expired or unreconciled.
   - Within one writer, the order is unchanged: a successful mirror recovery still continues to that writer's older run.
   - Test (tests/review-flow.test.cjs:1277-1355) covers all of these:
     - an older expired PR record does not block
     - an older failed mirror does not block
     - the newest expired record blocks
     - the newest failed mirror blocks
     - the reverse direction
   - AC02 AUTO-RUN and AC04 DRIFT-RUN ("a PR staging after a main restage reads its recovery state across the two workflows") still carry the live observation, as plan rev 3.1 already noted.
5. **Guide and record**
   - SITE-STAGING:429-431 is accurate to the code: deploy, promotion and final admission accept protected main history, and a moved PR head still stops the run.
   - SITE-STAGING:630-633 is accurate: the newest promotion of either writer is the live package, its expired or unreconciled recovery blocks, and an older writer's history does not. "Unreconciled" maps to the failed mirror-recovery case.
   - workflow-guide-evidence.json adds prototype-admission.test.cjs, bandit-policy.json and secrets-publication.json to the paths, and the scope hash verifies.
   - No document claims a review or owner decision that did not happen. The owner decisions cited (D-1, D-2, D-4, D-7) are unchanged. See R9-m1 and R9-n2 for what is still to be recorded.

## Intent / AC to evidence

| Claim | Check or gate | Observed |
| --- | --- | --- |
| AC04 BASE: later staging phases accept a controller in protected main history and refuse a diverged one | BASE (yml pins) + ADMISSION (prototype-admission test) | pass in the clean clone; final admission is covered under ADMISSION (R9-n1) |
| AC04 DRIFT: one recovery chain across both writers (plan R3-01) | DRIFT (review-flow.test.cjs) | pass in the clean clone; live run is DRIFT-RUN, a human gate, still open |
| AC04 DRIFT-RUN: plain-build limit | WB4-3 locally; real runner at DRIFT-RUN | pass locally; gate open |
| AC06 security subset (Bandit, secrets) | CI security job | not observed at head (Draft-deferred) |
| AC04/AC06 REVIEW: guide accuracy | workflow guide record + review rounds | scope hash verified; round 9 not yet recorded (R9-m1) |
| RULESET, DRIFT-RUN, RESIDUAL, CONTROL | human or merge | open, as before; unaffected by the delta |

## Open items and next gate

- Record round 9 and the Codex dispositions, and extend the guide record's review attribution (R9-m1).
- Leave Draft, then confirm the security job, Site basic checks, Issue acceptance evidence (the issue 221 AC04 job) and Change admission pass on the exact head. This also closes round 8's admission 404 note.
- After merge, unchanged: the owner RULESET edit, DRIFT-RUN (including the cross-workflow recovery observation), and D-2 residual acceptance.
- Owner decisions: none new are required by this delta.

## Reused evidence

Rounds 1 to 8 cover everything up to 0e051b10. The delta touches no AC text, no workflow YAML, no plan and no owner decision, so their conclusions still hold. The affected checks (ADMISSION, DRIFT, BASE, RETIRE) were re-run here at the final head.
