# Issue 221 iteration 2: Requirements & Acceptance delta 2, AC02 plan revision 3

Role: independent Requirements & Acceptance Reviewer, narrow delta, before implementation. I did not write the plan, the preflight or the first delta.

**Verdict: changes required. No blocker remains. Implementation may not start yet.**

- Revision 3 resolves both Q2 blockers, Q2-01 and Q2-03.
- It raises two new majors:
  - Q3-01: "Re-run failed jobs" runs `promote` without the lock.
  - Q3-02: the per-PR pending slot can drop the eligible run for the current head.
- Q2-09 is still partly open.
- All three can be fixed in the plan text.
- Implementation may start once:
  - a revision 3.1 states the treatments for Q3-01 and Q3-02;
  - the missing AC02 amendment items (Q2-09) are posted on issue 221;
  - a fresh narrow check of those three items has run.
- Read-only preparation can go ahead in parallel: the consumer inventory (R3-2) and the fixtures for R3-4, R3-5, R3-6 and R3-8.

## Inspected identities and limits

- **Contract:** `agents/reviewers/README.md` and `agents/reviewers/requirements-acceptance.md`, read at main `349cc1503b64a92ff3e60706d50b3ec34443ea18`. The local HEAD is this commit, and the working tree is clean.
- **Candidate:** `/tmp/iter2/plan-ac02-v3.md`, sha256 `dba7d79a6954a064f6d0214b9f461c1d92ce63f3508b170fc01c6a93cc0be831` (verified). Its "Revision 3" section overrides revision 2.
- **Owner decisions:** D-A and D-B are accepted scope.
- **Prior inputs:** `/tmp/iter2/plan-ac02.md`, `/tmp/iter2/plan-ac02-v2.md` and `/tmp/review-out/iter2/requirements-delta.md` (Q2-01 … Q2-14). I used them as facts plus prior reviewers' conclusions, and re-checked every claim I rely on against the code.
- **Issue 221:** body and comments, read live with `gh api` GET on 2026-11-29. This includes comment 7256876069 of 13:53 UTC, "AC02 scope decisions".
- **Policy:** `.github/acceptance/issue-221.json`. Its AC02 entry has `checks: []`.
- **Repository facts, read with `gh api` GET:**
  - The repository is public.
  - There are two rulesets, both branch rulesets: `protect-main` and `protect-production`. No tag ruleset exists.
  - Tags `prod-YYYY-MM-DD.N` exist, and there are 20 releases.
- **Code read:**
  - workflows: `site-color-review.yml`, `site-staging.yml`, `site-checks.yml` (its `staging` caller), `change-admission.yml`, and the triggers of `site-staging-merge.yml`, `issue-acceptance.yml` and `navigation.yml`;
  - `tools/staging/review-flow.cjs` (`controller`, `lease`, `findRecovery`) and `tools/staging/admission.cjs` (around `:177`);
  - `tools/quality/delivery-admission.cjs` (`latestStage` `:270-330`, `targets` `:680-707`, `stageIdentity` `:709`);
  - `tools/release/controller.cjs` (tag and release handling) and `tools/release/archive.cjs` (`tag()`);
  - a grep for `issue_comment|workflow_dispatch` allow-lists, tag consumers, cache use and `on: push` triggers.
- **Not observed:**
  - Actions variables and settings. The proxy refuses the actions paths with 403.
  - I inferred that `SITE_PR_STAGING_ENABLED` is `true`, because PR staging is in use and `guides/SITE-STAGING.md:494` says so.
  - I ran no workflows or tests.
- **Platform assumptions** (documentation knowledge, not observed here):
  - git ref updates on GitHub compare-and-swap on the old value;
  - pushes made with `GITHUB_TOKEN` start no new workflow runs;
  - a concurrency group keeps one running and one pending run, and a newer pending run replaces the older one;
  - "Re-run failed jobs" reuses the results and outputs of jobs that succeeded.
- **Isolation:** I received no author conversation. I read no current peer output apart from the supplied prior requirements inputs.

## Q2 findings: disposition by revision 3

| ID | Disposition | Evidence |
| --- | --- | --- |
| Q2-01 (blocker) | **Resolved in design**, subject to Q3-01, Q3-04 and Q3-06 | R3-1 replaces the run-id priority with a real compare-and-swap primitive on one ref. Creation with old value zero is the acquire. `--force-with-lease=<ref>:<observed>` is the steal. A lease-guarded delete is the release. An annotated tag object carrying `run_id/attempt` makes each holder's object id unique, so a lease cannot match another holder's lock. Fixtures are listed in R3-12 (acquire, contend, steal-stale, lost-race, timeout, release-only-own). |
| Q2-02 (major) | **Resolved** | Waiting moves to a separate `deploy-lock` job (no environment, no secret, 60 min poll, 70 min job timeout). `promote` (`site-color-review.yml:762-923`, `timeout-minutes: 15`) runs `findRecovery`/`prior` (`:806-836`) and the head/main recheck (`:837-847`) only after it holds the lock, so those values are fresh. The timeout outcome is a visible failure with no deploy. That residual is not yet in issue 221 (Q2-09). |
| Q2-03 (blocker) | **Resolved by obligation** (minor gap) | R3-2 adds `findRecovery` (`review-flow.cjs:451`), `pages/controller.cjs:18,80`, `pages/migration.cjs:93`, `staging-policy.cjs` and `release/controller.cjs`. It also requires a full grep with each site listed in the PR. The grep finds further allow-lists the plan should name now: `admission.cjs:176-177` (`run.actor`, dispatch/comment only), `delivery-admission.cjs:286` (`latestStage`), `:690` (`targets`), `:711` (`stageIdentity`) and `review-flow.cjs:67` (`controller`). Some are already in item 6. The PR list is a one-off; the first delta asked for a static regression test, and it is still worth adding. |
| Q2-04 (major) | **Resolved** | R3-3 keeps one title, `Site staging PR #N`. `change-admission.yml:31` keys main-owned non-`pull_request` runs by `display_title`, and its filter (`:42-47`) already admits `event == workflow_run`. The one-group test is in R3-12. |
| Q2-05 (major) | **Resolved** | R3-4 defines a positive predicate for `workflow_run` runs (`begin-admission` started and not skipped). It ignores jobless, target-failed and in-progress runs, and every listed consumer uses the same rule. One edge case is in Q3-09. |
| Q2-06 (major) | **Resolved** | R3-5: any earlier attempt on the head, from any route and with any outcome, declines the automatic run. After that only an owner `/stage` retries. Tested ("failed head not restaged automatically"). |
| Q2-07 (major) | **Resolved** | R3-6: the `output` job can only waive staging. Failure, timeout or a missing result means "stage". Change admission never consumes this comparison. If the two comparisons disagree, Change admission blocks with "post /stage", and that is named as a residual. The plan does not yet say where the decision is evaluated: it must be an `always()`-evaluated condition after `output`, because `target` runs first. The test "comparison failure → stage" will catch a wrong placement. |
| Q2-08 (minor) | **Resolved** | R3-8: a declined run never writes the status comment. Tested. |
| Q2-09 (major) | **Partly resolved** | Comment 7256876069 (2026-11-29 13:53 UTC) records D-A, D-B and the P2-02 clarification. Its D-A wording now matches R3-7. Not recorded: the replacement no-loop rule from R3-5; the 60-minute lock-timeout residual (D-B says the deploy "waits its turn", but the lock has no FIFO and fails after 60 min); the comparison-disagreement residual (R3-6); and the `strict` known limit (item 5). The AC02 body and `issue-221.json` still contain the cancelled per-PR group and the re-dispatch bullet. Amending them in the implementation PR is acceptable only if the dated comment lists every changed obligation first. |
| Q2-10 (minor) | **Resolved for the Q2 items** | R3-12 covers each Q2 mechanism. The Q3 findings need further fixtures (see below). |
| Q2-11 (minor) | **Resolved** | R3-9 requires both `workflow_run.triggering_actor` and the PR author to be the owner. Also list `admission.cjs:176` (`run.actor`) among the sites in R3-2. |
| Q2-12 (info) | **Mostly resolved** | R3-6 states read-only, no environment, no secrets, no cache, and that the comparison is never evidence. Not stated: `persist-credentials: false`, separate controller and candidate checkout paths (as `change-admission.yml:96-108` does), and the residual that candidate code can use the runtime token to write default-branch cache entries. No workflow uses a cache today (grep for `actions/cache` and `cache:` finds nothing), so this is latent. The static "no caches" check covers it. |
| Q2-13 (info) | **Resolved** | R3-10. |
| Q2-14 (minor) | **Partly resolved** | R3-1 adds lock and unlock jobs to `site-staging.yml` around its alias write. Two problems: its rollback state is computed in the earlier `deploy` job (`state.cjs prepare`, `site-staging.yml:85-104`), so it goes stale while the run waits for the lock; and the reusable workflow cannot get `contents: write` unless its caller (`site-checks.yml:247-261`, `permissions:` lists no `contents: write`) grants it. The path is reachable only when `SITE_PR_STAGING_ENABLED != 'true'`, which is very likely false today. See Q3-10 for the simpler treatment. |

## New findings

### Q3-01: major (AC02 deploy serialization, D-B). "Re-run failed jobs" runs `promote` without holding the lock

**Evidence**

- R3-1 splits the work into three jobs:
  - `deploy-lock` acquires the lock;
  - `promote` (needs `deploy-lock`) writes the alias;
  - `deploy-unlock` (`if: always()`) releases it.
- Suppose `promote` fails, for example on a deploy error or a failed stable check (`:916-923` keeps it red), and the owner clicks "Re-run failed jobs".
  - GitHub re-runs `promote` and the jobs that depend on it.
  - `deploy-lock` succeeded in attempt 1, so it is reused, outputs included, and not run again.
  - `deploy-unlock` of attempt 1 has already released the tag.
  - Attempt 2's `promote` therefore writes and possibly rolls back the staging alias while another PR's run may hold the lock.
- This breaks D-B ("waits its turn on a staging-alias lock") and the AC02 rule that "a started deploy or rollback always completes".
- The global `author-cloudflare-staging-alias` job group that R3-1 keeps narrows this hole but does not close it.
  - The current holder's `promote` may still be queued and not yet inside the group.
  - The group does not stop the re-run promote's `findRecovery`/`prior` values from interleaving with the holder's deploy and rollback.

**Treatment**

- The first step of `promote` must verify that the remote tag currently names this run's `run_id` and `GITHUB_RUN_ATTEMPT`, read from the tag message or object, not from a reused job output. Otherwise it fails with "re-run all jobs or post /stage".
- Repeat this ownership check immediately before each alias write: the deploy at `:857` and the rollback at `:872`.
- Fixture: a re-run of failed jobs after a failed `promote`, with another run holding the lock, must not deploy.

### Q3-02: major (AC02 "no manual trigger", D-A). A late completion can replace the current head's eligible run in the per-PR slot

**Evidence**

- R3-7: the workflow-level group is `site-auto-stage-<PR number>` with `cancel-in-progress: false`. One run is running; one is pending; a newer pending run replaces the older one.
- Revision 2 item 1 evaluates the triggering run's head: exactly one open PR with that head SHA, and the latest exact-head runs of all three workflows succeeded.
- None of the three trigger workflows has a concurrency group: `site-checks.yml`, `navigation.yml` and `issue-acceptance.yml` were grepped. An older head's runs therefore keep running and can complete after the newer head's runs.
- Sequence:
  1. While a run for the PR is running (an H1 attempt waiting at the lock for up to 60 min, or a short declined run), H2's last completion queues the eligible run R(H2).
  2. A later H1 completion arrives, either a slower H1 shard run or a manual re-run of an H1 workflow. It replaces R(H2).
  3. R(H1) then declines, because H1 is no longer the PR head.
  4. No further H2 event arrives, so H2 is never staged automatically. A manual `/stage` is needed, which breaks AC02's "No `/stage`, dispatch or PR-body edit is needed".
- Related gap: a `workflow_run` whose `pull_requests` is empty has an empty PR number. All such runs, across PRs, then share the group `site-auto-stage-`, and the title becomes `Site staging PR #`. The plan has no fallback key.

**Treatment**

- Make every accepted run in the per-PR group re-evaluate the PR's *current* head. Take the PR number from the event, then check the PR's current head for all three latest exact-head successes and for no earlier attempt (R3-5).
  - The pending run that survives is then always correct for the PR, whatever event queued it.
  - Alternatively, return to per-head groups and amend D-A's recorded wording again. This option is less consistent with the 13:53 comment.
- Use `github.run_id` as the group fallback when `pull_requests` is empty, as `change-admission.yml:31` does. Decline such runs in `target`.
- Fixtures:
  - an H1 completion that replaces a pending H2 run still stages H2;
  - a PR-less `workflow_run` gets a unique group and declines.

### Q3-03: minor (AC02 liveness, D-A). `deploy-lock` does not recheck the head lease, so a stale run can hold the per-PR slot and the lock

**Evidence**

- R3-1's `deploy-lock` only polls and acquires.
- The head and main recheck runs in `promote` after the lock is held, and `publish` checks only before the preview deploy (`:592-601`).
- When H2 is pushed after H1's `publish`, the H1 run reaches `deploy-lock` and may poll for up to 60 min. During that time:
  - it occupies the per-PR running slot, so R(H2) waits;
  - it can acquire the lock only for `promote` to fail on `lease`, which delays every other PR.

**Treatment**

- In `deploy-lock`, run `lease(pr, source)` and the controller check before each acquire attempt.
- When the run is stale, end without acquiring the lock and without deploying. This is consistent with D-A: "the old run cannot deploy".
- Fixture: a stale head at the lock exits without acquiring.

### Q3-04: minor (feasibility, assumption to verify). How `GITHUB_TOKEN` tag pushes behave, and when the lock is first exercised

**Evidence and assumptions**

1. **Atomicity.** This holds by git protocol semantics:
   - a creating push sends old value zero, and the server-side ref transaction rejects it if the ref exists;
   - `--force-with-lease` sends the expected old object id.
   - I treat this as sound but unobserved on GitHub.
2. **Workflow-file guard.** GitHub refuses App-token pushes that "create or update workflow" files without the `workflows` permission, and `GITHUB_TOKEN` cannot be granted that permission. Whether this guard applies to a *new tag* that points at a main commit whose tree contains `.github/workflows/*` is not established. This PR itself changes workflow files on main.
3. **Triggers.** Pushes made with `GITHUB_TOKEN` start no `push`, `create` or `delete` workflows. No workflow listens to tag events anyway: `navigation.yml` listens to `push: branches: [main]` only.
4. **First use.** The bootstrap `/stage` of this PR (item 11) runs main's old YAML, which has no lock. The lock is therefore first exercised by the first staging after the merge. Every staging fails closed if acquisition is refused.

**Treatment**

- Name point 2 as a feasibility assumption.
- Make the first postmerge staging run an explicit observation in the AC02 ENV and CI gate: lock acquired, released, and no residual tag.
- State the fail-closed behaviour, and the owner fallback: remove the lock jobs or revert.
- Optionally point the annotated tag at a blob, or at the empty tree, rather than at a commit. That sidesteps any commit-tree guard and keeps the tag out of `git describe`.

### Q3-05: minor (design consistency). "`contents: write` only" removes permissions that the lock jobs need

**Evidence**

- Job-level `permissions` replace the workflow-level set (`site-color-review.yml:14-17`).
- R3-1 gives `deploy-lock` and `deploy-unlock` "`contents: write` only", yet these jobs need more:
  - `deploy-lock` must verify that the holder run, or the holder attempt, is completed, which needs `actions: read`;
  - per Q3-03 it must also read the PR, which needs `pull-requests: read`.
- The repository is public, so some GET calls may succeed without these permissions, but the design should not rely on that.

**Treatment**

- Specify `contents: write`, `actions: read` and `pull-requests: read`, and nothing else.
- Add a static test that pins the permission set of these two jobs.

### Q3-06: minor (AC02 deploy serialization). Steal, release and holder rules are underspecified

**Evidence.** R3-1 says only "after the holder run is verified completed" and "releases only if it still holds the lock". Five cases are not covered:

1. **Run versus attempt.**
   - If attempt 1's unlock failed, the tag names `run/1`. During attempt 2 the run's status is `in_progress`, so nobody can steal the lock.
   - Attempt 2's own `deploy-lock` then waits on itself for 60 min.
   - Treatment: check `GET /actions/runs/{id}/attempts/{n}`. A lock held by an earlier attempt of one's own run is stale, because a re-run starts only after the previous attempt has completed.
2. **Malformed or unknown holder.** A tag created by hand, or a message that does not parse, or a holder run that returns 404, is never stealable under the rule. Every staging would then time out after 60 min. Define the outcome: fail visibly and name the owner action.
3. **Lost acknowledgement.** The push can succeed on the server while the client sees an error, for example from network loss or cancellation. Acquire must re-read the remote tag and treat its own object as acquired.
4. **Release identity.** Release must identify the lock by reading the remote tag and comparing its message with this run and attempt. It must not depend on a `deploy-lock` output, which is missing after a cancellation or a lost acknowledgement.
5. **Simplification.** `git push --force-with-lease=refs/tags/staging-alias-lock:` (empty expected value, meaning "must not exist") and `…:<observed>` give one compare-and-swap command for both acquire and steal.

**Treatment.** Specify all five, and add fixtures for points 1–4.

### Q3-07: minor (AC02 N3, static policy). Hygiene for the write-token jobs, and the lock's trust boundary

**Evidence**

- `deploy-unlock` is `if: always()`. Without further guards it would mint a `contents: write` token on every event of `site-color-review.yml`, including preview `pull_request` runs and declined runs.
- Both write-token jobs run in a workflow whose other jobs execute candidate code.
  - Job tokens and runners are isolated per job, so candidate code cannot reach the write token.
  - The token is still reachable through anything the write-token job *consumes*: candidate job outputs interpolated into `run:` text, downloaded artifacts, or a candidate checkout.
- The tag is a cooperative lock, not a security control. Any of these can create, move or delete it, with no ruleset to stop them:
  - a same-repository branch workflow, whose `pull_request` YAML is defined by the branch;
  - an agent using the owner's token;
  - a manual push.

**Treatment**

- Guard both jobs on default-branch events. Guard `deploy-unlock` on `needs.deploy-lock.result != 'skipped'` as well.
- In these jobs:
  - consume only `target` outputs, and only through `env`;
  - download no artifacts;
  - check out only `github.sha` with no candidate path.
- Extend the item 9 static policy to assert all of this.
- Name the trust residual in the PR.
- Q3-01's check of the holder before each write narrows the window in which an external deletion goes unnoticed.

### Q3-08: info (tag side effects). Checked; nothing blocking

- **Rulesets:** there are no tag rulesets (`protect-main` and `protect-production` are branch rulesets).
- **Triggers:** no workflow triggers on tag `push`, `create` or `delete`, and pushes made with `GITHUB_TOKEN` start no runs (assumption 3 above).
- **Releases:**
  - Release tooling accepts only `^prod-\d{4}-\d{2}-\d{2}\.[1-9]\d*$` (`release/archive.cjs:9-11`).
  - It looks releases up by exact tag name (`release/controller.cjs:371`, `:461-499`).
  - It never lists tags or treats the latest tag as a release, so `staging-alias-lock` cannot change release identity, release immutability (`:383-386`) or `make_latest`.
- **Checkouts:** checkouts with `fetch-depth: 0` fetch the tag, but nothing runs `git describe` or `git tag -l`. A blob target (Q3-04) removes even that coupling.
- **Visible effects:** the tag churns in the repository's Tags list. Each deleted tag leaves a dangling tag object until garbage collection.
- **Treatment:** add a static assertion that the lock name can never match the `prod-` pattern.

### Q3-09: minor (AC02 one attempt per head). R3-4 "started" excludes a queued `begin-admission`, and `/stage` runs in another group

**Evidence**

- R3-4 counts a run once `begin-admission` is `in_progress` or `completed`. A job that is `queued` or `waiting` for a runner does not count.
- `/stage` and dispatch runs use `site-pr-staging`, not the per-PR group (`site-color-review.yml:18-28`).
- An automatic run and a `/stage` run for the same head can therefore each see "no attempt" and start two attempts. They are serialized at the lock, so the damage is only a duplicate deploy.

**Treatment**

- Use the rule the first delta proposed: "`begin-admission` exists and its conclusion is not `skipped`", in any status.
- Fixture: a queued `begin-admission` counts as an attempt.

### Q3-10: info (simpler alternatives). The tag lock is the minimum sound primitive; two simplifications are worth taking

- **Keep only the job concurrency group:** not sufficient. The group still cancels the older pending deploy when a third arrives, which D-B excludes.
- **Use the REST refs API alone:** not sufficient.
  - Creation is atomic: `POST /git/refs` returns 422 if the ref exists.
  - `PATCH` and `DELETE` have no expected-value condition, so two stealers can each delete or overwrite the other's fresh lock.
  - Stealing therefore needs `git push --force-with-lease`, and R3-1 correctly uses git for it.
- **A GitHub-native FIFO queue for concurrency groups:** I did not verify that one exists, and I do not assume it.
- **Simplification 1:** use one compare-and-swap push form for both acquire and steal (Q3-06 point 5).
- **Simplification 2 (Q2-14):** instead of adding lock and unlock jobs to `site-staging.yml`, which would need a `contents: write` grant in the `site-checks.yml` caller and leave its rollback state stale, do the following:
  - assert in a static test that its caller requires `SITE_PR_STAGING_ENABLED != 'true'`;
  - keep the `author-cloudflare-staging-alias` group on both writers;
  - record that the legacy writer is excluded while PR staging is enabled;
  - remove it in AC04's probe and legacy cleanup.
  - If the lock is kept there, `state.cjs prepare` and the rollback download must move after the lock.

## Focus questions

- **Atomicity of create and lease on GitHub:** sound by git protocol semantics (assumed, not observed). Add the lost-acknowledgement handling (Q3-06).
- **`contents: write` in a workflow that runs candidate code:** acceptable with per-job tokens, provided the write jobs:
  - run only on default-branch events;
  - consume no candidate outputs or artifacts;
  - use a trusted checkout only.
  
  These must be asserted statically (Q3-07). The permission set must include `actions: read` and `pull-requests: read` (Q3-05). The lock itself is cooperative, not a security boundary.
- **Stealing a stale lock:** sound in principle. It needs completion at attempt level, handling of a malformed holder and identity read from the remote (Q3-06).
- **Tag side effects:** none found (Q3-08). One feasibility point is open: the workflow-file guard for `GITHUB_TOKEN` (Q3-04).
- **Release correctness:**
  - For the lock: the guarded delete is correct, but a re-run of failed jobs bypasses the lock (Q3-01).
  - For GitHub releases: unaffected (Q3-08).
- **A simpler sound alternative:** none that satisfies D-B. Two simplifications apply (Q3-10).

## Trace matrix (AC02 as amended by D-A, D-B and the 13:53 clarification)

| Obligation | Plan | Check or gate | Status |
| --- | --- | --- | --- |
| Automatic start for an owner same-repository Ready PR after all three workflows | 1, R3-9 | AUTOSTAGE: completion orders, `edited`, fork, Draft, author/actor | Planned; Q3-02 liveness |
| Only when the selection with comparison requires staging; errors mean stage | 2, R3-6 | equal / different / protected, comparison failure | Planned |
| One attempt per head; no loop; `/stage` is the only retry | R3-4, R3-5 | failed head not restaged; jobless, target-failed and in-progress runs | Planned; Q3-09 |
| New head queues per PR; the old run cannot deploy (D-A) | 4, R3-7 | stale head before and during deploy | Planned; Q3-02, Q3-03 |
| Deploy serialized by the lock; deploy and rollback complete (D-B) | R3-1 | lock fixtures, two PRs interleaving | Planned; **Q3-01**, Q3-04–Q3-07 |
| Second alias writer covered | R3-1 | `site-staging.yml` uses the lock | Q2-14 partly; Q3-10 |
| Recovery and production consumers accept automatic runs | R3-2 | promotion after an automatic promotion | Planned; list the extra sites |
| One Change admission group; no-op runs never revoke | R3-3, R3-4 | one-group test, re-run after green | Planned |
| Secretless candidate build; static default-branch checks; write-job hygiene | 2, 9, R3-6 | static policy | Planned; Q2-12 notes; Q3-07 |
| Amended AC text recorded before implementation | R3-11 | issue 221 comment, body, policy | **Q2-09 partly** |
| Four roles; observed automatic run; ENV-STAGING; first lock exercise | 9, 11 | REVIEW, CI-RUN, CONTROL, ENV-STAGING | Gate on a later PR; add Q3-04 observation |

## Unresolved items and next gate

- **Blockers:** none.
- **Majors:**
  - Q3-01: ownership check by run and attempt in `promote`, and before each alias write;
  - Q3-02: re-evaluate the PR's current head, and add the group fallback;
  - Q2-09: post the remaining AC02 amendment items on issue 221 before implementation.
- **Minors to fold into revision 3.1 or the implementation:**
  - Q3-03, Q3-05, Q3-06, Q3-07 and Q3-09;
  - Q2-03: name the extra sites and add a static allow-list test;
  - Q2-12: state the checkout and credential obligations;
  - Q2-14 / Q3-10: choose between asserting the legacy writer is excluded and moving `prepare` after the lock.
- **Info:** Q3-04 (feasibility observation in the gate), Q3-08 and Q3-10.
- **No owner decision is newly required.** One exception: the owner should see the lock-timeout residual and confirm it as part of D-B's "waits its turn" (Q2-09).
- **Next gate:** revision 3.1, followed by a fresh narrow delta limited to Q3-01, Q3-02 and Q2-09. After that, implementation may start.
