'use strict';

// Trusted-main admission; candidate code is inspected as immutable Git data.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const git = require('./delivery-git.cjs');
const json = require('./delivery-json.cjs');
const routing = require('./delivery-routing.cjs');
const observation = require('./delivery-observation.cjs');
const repository = 'oborskyivitalii/oborskyivitalii';
const owner = 'oborskyivitalii';
const workflow = '.github/workflows/change-admission.yml';
const stageWorkflow = '.github/workflows/site-color-review.yml';
const routes = [
  ['site-checks.yml', 'checks'],
  ['navigation.yml', 'Local navigation and RI freshness'],
  ['issue-acceptance.yml', 'Owning issue deterministic acceptance mapping'],
];
// Issue 221 AC02: an automatic (workflow_run) staging run is an attempt only
// once its begin-admission job exists and is not skipped; declined runs never
// revoke an earlier result.
function automaticAttempt(jobs) {
  const begins = jobs.filter((job) => job.name === 'begin-admission');
  assert.ok(begins.length <= 1, 'ambiguous begin-admission job');
  return (
    begins.length === 1 && !(begins[0].status === 'completed' && begins[0].conclusion === 'skipped')
  );
}
const stageJobs = [
  'target',
  'begin-admission',
  'build',
  'publish',
  'full / build',
  'full / static',
  'full / host',
  'full / staging',
  'full / gate',
  'deploy-lock',
  'promote',
  'merge-admission',
  'change-admission-receipt',
];
const receiptStep = 'Retain independently produced staging identity';
class AdmissionBlocked extends Error {
  constructor(message, nextAction) {
    super(message);
    this.name = 'AdmissionBlocked';
    this.nextAction = nextAction;
  }
}
function requireEvidence(condition, message, nextAction) {
  if (!condition) throw new AdmissionBlocked(message, nextAction);
}
function completed(item, description, actions = checkActions) {
  assert.ok(
    ['queued', 'in_progress', 'waiting', 'pending', 'requested', 'completed'].includes(item.status),
    'unknown ' + description + ' status'
  );
  assert.ok(
    [
      null,
      'success',
      'failure',
      'neutral',
      'cancelled',
      'skipped',
      'timed_out',
      'action_required',
      'stale',
      'startup_failure',
    ].includes(item.conclusion),
    'unknown ' + description + ' conclusion'
  );
  requireEvidence(item.status === 'completed', description + ' is running', actions.running);
  requireEvidence(item.conclusion === 'success', description + ' failed', actions.failed);
}
const checkActions = {
  running: 'Wait for the selected checks; admission runs again when they complete.',
  failed: 'Repair the selected checks and push; admission runs again when they complete.',
};
// Issue 221 AC02: a failed staging run is retried only by an owner /stage.
const stagingActions = {
  running: 'Staging is running for this head; admission runs again when it completes.',
  failed:
    'Staging failed for this head: post /stage to retry (a newer head stages on its own); admission runs again when staging completes.',
};
function positive(value) {
  assert.match(String(value), /^[1-9][0-9]*$/, 'positive decimal identity required');
  assert.ok(Number.isSafeInteger(Number(value)), 'identity exceeds safe integer range');
  return Number(value);
}
function sha(value) {
  assert.match(value || '', /^[a-f0-9]{40}$/, 'full immutable commit required');
  return value;
}
function executionPath(file) {
  return routing.control(file);
}
function definitions(before, after, contentOnly = false) {
  const names = [...new Set([...before.keys(), ...after.keys()])].sort();
  const inventory = [],
    changed = [];
  for (const file of names) {
    for (const entry of [before.get(file), after.get(file)].filter(Boolean)) {
      assert.ok(['100644', '100755'].includes(entry.mode), 'unsupported source mode: ' + file);
    }
    if (!executionPath(file)) continue;
    const old = before.get(file),
      next = after.get(file);
    if (old) inventory.push([file, old.mode, old.object]);
    if (
      (!old || !next || old.mode !== next.mode || old.object !== next.object) &&
      !(contentOnly && ['site/output-lock.json', '.github/ri-ci-map.json'].includes(file))
    )
      changed.push(file);
  }
  assert.ok(inventory.length, 'empty pre-change execution inventory');
  return { digest: json.digest(json.canonical(inventory)), inventory, changed };
}
function completeJobs(run, jobs, names) {
  positive(run.id);
  positive(run.run_attempt);
  const actions = run.path === stageWorkflow ? stagingActions : checkActions;
  completed(run, 'required workflow', actions);
  assert.ok(Array.isArray(jobs), 'invalid required job inventory');
  const ids = new Set();
  for (const job of jobs) {
    positive(job.id);
    assert.ok(!ids.has(job.id), 'duplicate job identity');
    ids.add(job.id);
    assert.equal(job.run_id, run.id, 'foreign job run');
    if (job.run_attempt !== undefined)
      assert.equal(job.run_attempt, run.run_attempt, 'mixed job attempts');
  }
  return names.map((name) => {
    const matches = jobs.filter((job) => job.name === name);
    assert.ok(matches.length <= 1, 'ambiguous required job: ' + name);
    requireEvidence(
      matches.length === 1,
      'missing required job: ' + name,
      'Wait for the required workflow to complete; admission runs again then.'
    );
    const job = matches[0];
    completed(job, 'required job ' + name, actions);
    return {
      name,
      id: job.id,
      run: run.id,
      attempt: run.run_attempt,
      state: 'passed',
    };
  });
}
function receiptName(pr, source, base, run, attempt) {
  return [
    'change-stage',
    positive(pr),
    sha(source),
    sha(base),
    positive(run),
    positive(attempt),
  ].join('-');
}
function stageReceipt(artifacts, run, jobs, pr, base) {
  const expected = receiptName(pr.number, pr.head.sha, base, run.id, run.run_attempt);
  const matches = artifacts.filter((item) => item.name === expected);
  assert.ok(matches.length <= 1, 'ambiguous independent staging receipt');
  requireEvidence(
    matches.length === 1,
    'missing independent staging receipt',
    'Staging required: it starts automatically for an owner Ready PR. If that attempt failed or no staging run started for this head, post /stage. Admission runs again when staging completes.'
  );
  const artifact = matches[0];
  positive(artifact.id);
  assert.equal(typeof artifact.expired, 'boolean', 'invalid receipt expiry');
  requireEvidence(
    !artifact.expired,
    'staging receipt expired',
    'Post /stage to stage this head again; admission runs again when staging completes.'
  );
  assert.match(artifact.digest || '', /^sha256:[a-f0-9]{64}$/, 'missing native receipt digest');
  assert.equal(artifact.workflow_run?.id, run.id, 'receipt belongs to another run');
  assert.equal(artifact.workflow_run?.head_sha, base, 'receipt controller differs');
  const job = jobs.find((item) => item.name === 'change-admission-receipt');
  assert.ok(job, 'missing independent receipt job');
  assert.equal(job.status, 'completed');
  assert.equal(job.conclusion, 'success', 'independent receipt job did not pass');
  const steps = (job.steps || []).filter((step) => step.name === receiptStep);
  assert.equal(steps.length, 1, 'missing or ambiguous receipt upload step');
  assert.equal(steps[0].status, 'completed');
  assert.equal(steps[0].conclusion, 'success', 'receipt upload did not pass');
  return {
    id: artifact.id,
    name: expected,
    digest: artifact.digest,
    producerJob: job.id,
  };
}
async function pages(method, args, key) {
  const rows = [],
    identities = new Set();
  let expectedCount;
  for (let page = 1; page <= 10; page += 1) {
    const { data } = await method({ ...args, per_page: 100, page });
    assert.ok(Array.isArray(data[key]), 'invalid paginated API response');
    const count = data.total_count;
    if (expectedCount === undefined) expectedCount = count;
    assert.equal(count, expectedCount, 'moving API inventory count');
    assert.ok(
      Number.isSafeInteger(count) && count >= 0 && count <= 1000,
      'API inventory exceeds bound'
    );
    for (const row of data[key]) {
      positive(row.id);
      assert.ok(!identities.has(row.id), 'duplicate or moving API pagination');
      identities.add(row.id);
      rows.push(row);
    }
    if (rows.length === count) return rows;
    assert.ok(rows.length < count && data[key].length === 100, 'truncated or moving API inventory');
  }
  assert.fail('incomplete API pagination');
}
async function selectedRun(github, repo, pr, file, names) {
  const definition = (await github.rest.actions.getWorkflow({ ...repo, workflow_id: file })).data;
  positive(definition.id);
  assert.equal(definition.path, '.github/workflows/' + file, 'wrong workflow definition');
  const runs = await pages(
    github.rest.actions.listWorkflowRuns,
    {
      ...repo,
      workflow_id: definition.id,
      head_sha: pr.head.sha,
      event: 'pull_request',
    },
    'workflow_runs'
  );
  const run = runs
    .filter((item) => item.pull_requests?.some((p) => p.number === pr.number))
    .sort((a, b) => b.id - a.id)[0];
  requireEvidence(
    run,
    'missing required workflow: ' + file,
    'Wait for the required checks on this head; admission runs again when they complete.'
  );
  assert.equal(run.workflow_id, definition.id, 'wrong workflow identity');
  assert.equal(run.path, definition.path, 'wrong workflow path');
  assert.equal(run.head_sha, pr.head.sha, 'stale workflow source');
  assert.equal(run.head_repository?.full_name, repository, 'foreign workflow repository');
  assert.equal(run.event, 'pull_request', 'wrong workflow event');
  const jobs = await pages(
    github.rest.actions.listJobsForWorkflowRunAttempt,
    {
      ...repo,
      run_id: run.id,
      attempt_number: positive(run.run_attempt),
    },
    'jobs'
  );
  return {
    workflow: definition.path,
    run: run.id,
    attempt: run.run_attempt,
    jobs: completeJobs(run, jobs, names),
  };
}
// Issue 221: staging stays valid when main advances. A controller is
// accepted when accept(controllerSha) holds (default: exactly base).
async function latestStage(
  github,
  repo,
  base,
  pr,
  accept = (controller) => controller === base,
  older = () => true
) {
  const definition = (
    await github.rest.actions.getWorkflow({
      ...repo,
      workflow_id: 'site-color-review.yml',
    })
  ).data;
  positive(definition.id);
  assert.equal(definition.path, stageWorkflow);
  const runs = await pages(
    github.rest.actions.listWorkflowRuns,
    {
      ...repo,
      workflow_id: definition.id,
      branch: 'main',
      created: '>=' + String(pr.created_at || '1970-01-01').slice(0, 10),
    },
    'workflow_runs'
  );
  for (const run of runs.sort((a, b) => b.id - a.id)) {
    if (
      !['issue_comment', 'workflow_dispatch', 'workflow_run'].includes(run.event) ||
      run.head_branch !== 'main' ||
      run.actor?.login !== owner ||
      run.display_title !== 'Site staging PR #' + positive(pr.number)
    )
      continue;
    // An attempt for this PR outside the accepted controllers is either older
    // than the PR merge-base (stale, skipped) or from a newer controller,
    // which blocks an older green result.
    if (!accept(run.head_sha)) {
      requireEvidence(
        older(run.head_sha),
        'staging attempt from a controller outside the merge-base..main range',
        'Admission runs again after staging from current main completes.'
      );
      continue;
    }
    assert.equal(run.path, stageWorkflow);
    assert.equal(run.workflow_id, definition.id);
    sha(run.head_sha);
    assert.equal(run.head_repository?.full_name, repository);
    assert.equal(run.triggering_actor?.login, owner);
    const jobs = await pages(
      github.rest.actions.listJobsForWorkflowRunAttempt,
      {
        ...repo,
        run_id: run.id,
        attempt_number: positive(run.run_attempt),
      },
      'jobs'
    );
    if (run.event === 'workflow_run' && !automaticAttempt(jobs)) continue;
    const targets = jobs.filter((job) => job.name === 'target');
    assert.ok(targets.length <= 1, 'latest owner workflow has ambiguous target jobs');
    // Only a completed harmless comment with no executed work is inapplicable.
    // A cancelled /stage or dispatch may skip target; it must still block older green.
    if (
      run.event === 'issue_comment' &&
      run.status === 'completed' &&
      ['success', 'skipped'].includes(run.conclusion) &&
      jobs.every((job) => job.status === 'completed' && job.conclusion === 'skipped')
    )
      continue;
    const artifacts = await pages(
      github.rest.actions.listWorkflowRunArtifacts,
      { ...repo, run_id: run.id },
      'artifacts'
    );
    const target = targets[0];
    if (target?.status === 'completed' && target.conclusion === 'success') {
      assert.equal(target.run_id, run.id);
      if (target.run_attempt !== undefined) assert.equal(target.run_attempt, run.run_attempt);
      const response = await github.rest.actions.downloadJobLogsForWorkflowRun({
        ...repo,
        job_id: positive(target.id),
      });
      const logs =
        typeof response.data === 'string' ? response.data : git.text(Buffer.from(response.data));
      assert.ok(Buffer.byteLength(logs) <= 2 * 1024 * 1024, 'oversized trusted target log');
      const lines = logs
        .split(/\r?\n/)
        .map((line) => line.match(/(?:^| )change-stage-target-v1 (\{.*\})$/))
        .filter(Boolean);
      requireEvidence(
        lines.length === 1,
        'unavailable unique trusted staging target',
        'Run fresh owner staging; target logs cannot prove this attempt inapplicable.'
      );
      const binding = json.parse(Buffer.from(lines[0][1]));
      assert.equal(binding.pr, pr.number);
      assert.equal(binding.base, run.head_sha);
      assert.equal(binding.run, run.id);
      assert.equal(binding.attempt, run.run_attempt);
      sha(binding.source);
      // Only the completed protected-main job log can establish an older head.
      // Early artifacts remain diagnostics: candidate jobs can replace them.
      if (binding.source !== pr.head.sha) continue;
    }
    // An unresolved same-PR attempt blocks old green conservatively.
    return { run, jobs, artifacts };
  }
  throw new AdmissionBlocked(
    'missing genuine owner staging execution',
    'Staging required: it starts automatically for an owner Ready PR. If that attempt failed or no staging run started for this head, post /stage. Admission runs again when staging completes.'
  );
}
function runtime(context) {
  assert.equal(context.repo.owner + '/' + context.repo.repo, repository);
  assert.equal(context.ref, 'refs/heads/main', 'controller must execute from main');
  assert.ok(
    ['workflow_run', 'workflow_dispatch', 'issue_comment', 'push'].includes(context.eventName)
  );
  sha(context.sha);
}
function workflowGuideReview(root, base, head) {
  // The rollout PR is checked by Navigation. A protected base owns subsequent evaluations.
  const checker = 'tools/check_ri_ci.py';
  const result = spawnSync(
    'python3',
    [path.join(root, checker), 'guide-review', '--base-sha', base, '--head-sha', head],
    { cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 }
  );
  if (result.status !== 0)
    return {
      blocker: 'workflow-guide-review',
      nextAction:
        result.stderr?.trim() || 'Restore the protected workflow guide checker and dispatch again.',
    };
  const report = JSON.parse(result.stdout);
  assert.equal(report.base_sha, base);
  assert.equal(report.head_sha, head);
  assert.ok(['inapplicable', 'reviewed-updated', 'reviewed-unchanged'].includes(report.decision));
  // Issue 221: the checker already binds the in-tree record to this base and
  // the guide-scope digest; no dispatch attestation is required.
  return { report };
}
function ancestor(root, older, newer) {
  return git.invoke(root, ['merge-base', '--is-ancestor', older, newer]).status === 0;
}
// Issue 221: the PR is bound to its merge-base with protected main, not to the
// current main tip. Merge-time drift is handled after the merge.
async function collect(
  github,
  context,
  number,
  root = path.resolve(__dirname, '../..'),
  comparison = null
) {
  const route = {};
  try {
    return await collectRoute(route, github, context, number, root, comparison);
  } catch (error) {
    // A blocked snapshot still tells the owner whether staging is required.
    if (error instanceof AdmissionBlocked && route.output) error.route = { ...route };
    throw error;
  }
}
async function collectRoute(route, github, context, number, root, comparison) {
  runtime(context);
  const repo = context.repo;
  const main = (await github.rest.repos.getBranch({ ...repo, branch: 'main' })).data;
  assert.equal(main.protected, true, 'main is unprotected');
  sha(main.commit.sha);
  git.clean(root, context.sha);
  const pr = (await github.rest.pulls.get({ ...repo, pull_number: positive(number) })).data;
  assert.ok(['open', 'closed'].includes(pr.state), 'unknown PR state');
  assert.equal(typeof pr.draft, 'boolean', 'invalid PR draft state');
  requireEvidence(pr.state === 'open', 'PR is closed', 'Select an open PR.');
  assert.equal(pr.base.ref, 'main');
  for (const side of [pr.head, pr.base])
    assert.equal(side.repo?.full_name, repository, 'foreign PR repository');
  sha(pr.head.sha);
  sha(pr.base.sha);
  if (git.invoke(root, ['cat-file', '-e', pr.head.sha + '^{commit}']).status !== 0) {
    const remote = git.text(git.git(root, ['remote', 'get-url', 'origin'])).trim();
    assert.ok(
      [`https://github.com/${repository}`, `https://github.com/${repository}.git`].includes(remote)
    );
    git.git(root, ['fetch', '--no-tags', 'origin', pr.head.sha]);
  }
  // Issue 221 AC04: one merge-base or fail closed (criss-cross history).
  const base = git.mergeBase(root, context.sha, pr.head.sha);
  sha(base);
  const candidate = git.resolve(root, pr.head.sha),
    controller = git.resolve(root, context.sha);
  // 'missing': the output job ran no comparison that reached the issuer, so
  // staging stays required (issue 221 AC01 row 2) instead of the older route.
  if (comparison === 'missing')
    comparison = require('./output-digest.cjs').failedReport(
      base,
      pr.head.sha,
      'no output comparison reached the issuer'
    );
  const selection = observation.selection(root, base, pr.head.sha, comparison);
  route.output = selection.output;
  route.stagingInapplicable = selection.stagingInapplicable;
  route.lane = selection.repositoryOnly
    ? 'repository'
    : selection.contentOnly
      ? 'content'
      : 'current-full-route';
  const baseTree = git.tree(root, base);
  const policy = definitions(baseTree, git.tree(root, pr.head.sha), selection.contentOnly);
  const result = {
    kind: 'change-admission-snapshot',
    version: 2,
    authority: { merge: false, deploy: false, reuseEvidence: false },
    controller,
    mergeBase: base,
    candidate,
    policy,
    // The owner's own merge of this exact head is the control trust decision.
    controlReview: policy.changed.length
      ? { decision: 'owner-merge', changed: policy.changed }
      : null,
    pr: pr.number,
    state: 'blocked',
    lane: route.lane,
    stagingInapplicable: selection.stagingInapplicable,
    output: selection.output,
    selection,
    nextAction: 'Resolve the listed blockers; admission runs again when the checks finish.',
    evidence: [],
    blockers: [],
    freshness:
      'Snapshot and final lease only; asynchronous invalidation is not a synchronous merge guarantee.',
  };
  if (pr.draft) result.blockers.push('Draft-deferred');
  if (result.blockers.length) return result;
  if (baseTree.has('guides/REPOSITORY-WORKFLOW.md')) {
    const guide = workflowGuideReview(root, base, pr.head.sha);
    if (guide.report) result.workflowGuideReview = guide.report;
    if (guide.blocker) {
      result.blockers.push(guide.blocker);
      result.nextAction = guide.nextAction;
      return result;
    }
  }
  // Issue 221: the PR-event Staging admission job is not evidence. It fails
  // before staging exists, and this issuer re-posts that check itself; the
  // staging run is verified directly below.
  for (const [file, name] of routes)
    result.evidence.push(await selectedRun(github, repo, pr, file, [name]));
  if (!selection.stagingInapplicable) {
    // A candidate-created Actions check cannot choose the authoritative staging run.
    // Any protected controller from the merge-base up to this controller is accepted.
    const known = (controllerSha) => /^[a-f0-9]{40}$/.test(controllerSha || '');
    const accept = (controllerSha) =>
      known(controllerSha) &&
      ancestor(root, base, controllerSha) &&
      ancestor(root, controllerSha, context.sha);
    const older = (controllerSha) => known(controllerSha) && ancestor(root, controllerSha, base);
    const { run, jobs, artifacts } = await latestStage(
      github,
      repo,
      context.sha,
      pr,
      accept,
      older
    );
    const required = completeJobs(run, jobs, stageJobs);
    const receipt = stageReceipt(artifacts, run, jobs, pr, run.head_sha);
    result.evidence.push({
      workflow: stageWorkflow,
      run: run.id,
      attempt: run.run_attempt,
      controller: run.head_sha,
      jobs: required,
      receipt,
      unselected: jobs
        .filter((job) => !stageJobs.includes(job.name))
        .map((job) => ({
          name: job.name,
          conclusion: job.conclusion,
          reason:
            'Not a selected admission obligation in the unchanged trusted workflow; actual conclusion retained.',
        })),
    });
  }
  const currentPR = (await github.rest.pulls.get({ ...repo, pull_number: pr.number })).data;
  sha(currentPR.head.sha);
  assert.ok(['open', 'closed'].includes(currentPR.state), 'unknown PR state');
  assert.equal(typeof currentPR.draft, 'boolean', 'invalid PR draft state');
  requireEvidence(
    currentPR.state === 'open' && currentPR.draft === false,
    'PR is no longer ready',
    'Finish the open PR and mark it ready; admission runs again automatically.'
  );
  requireEvidence(
    currentPR.head.sha === pr.head.sha,
    'PR head moved during collection',
    'Admission runs again when the checks on the new head finish.'
  );
  result.state = 'eligible-snapshot';
  result.nextAction = 'Continue protected merge with this exact head; no deployment is authorized.';
  return result;
}
function sameSnapshot(first, last) {
  assert.ok(['eligible-snapshot', 'blocked'].includes(last.state), 'unknown snapshot state');
  requireEvidence(
    last.state === 'eligible-snapshot',
    'latest evidence no longer passes',
    last.nextAction ||
      'Resolve the blockers; admission runs again when the next PR workflow or staging run completes.'
  );
  requireEvidence(
    json.canonical(first) === json.canonical(last),
    'source, policy or selected evidence moved',
    'Dispatch this PR again from current main.'
  );
}
async function issuedCheck(github, repo, pr, base) {
  const checks = await pages(
    github.rest.checks.listForRef,
    { ...repo, ref: sha(pr.head.sha), check_name: 'Change admission', filter: 'all' },
    'check_runs'
  );
  const check = checks
    .filter((item) => item.name === 'Change admission' && item.app?.id === 5453173)
    .sort((a, b) => b.id - a.id)[0];
  requireEvidence(
    check,
    'missing dedicated App admission',
    'Dispatch Change admission for this PR, then refresh its PR checks.'
  );
  assert.equal(check.head_sha, pr.head.sha);
  completed(check, 'dedicated App admission');
  const identity = (check.external_id || '').match(/^([1-9][0-9]*)\/([1-9][0-9]*)\/([1-9][0-9]*)$/);
  assert.ok(identity, 'malformed dedicated check identity');
  assert.equal(Number(identity[3]), pr.number);
  const run = (await github.rest.actions.getWorkflowRun({ ...repo, run_id: positive(identity[1]) }))
    .data;
  assert.equal(run.path, workflow);
  sha(run.head_sha);
  sha(base);
  // Issue 221: the issuer controller may be any protected main at or before base.
  if (run.head_sha !== base) {
    const relation = (
      await github.rest.repos.compareCommitsWithBasehead({
        ...repo,
        basehead: run.head_sha + '...' + base,
      })
    ).data;
    assert.ok(
      ['identical', 'ahead'].includes(relation.status) && relation.behind_by === 0,
      'admission controller is not protected main history'
    );
  }
  assert.equal(run.head_branch, 'main');
  assert.equal(run.head_repository?.full_name, repository);
  assert.ok(['workflow_dispatch', 'workflow_run'].includes(run.event), 'unexpected issuer event');
  if (run.event === 'workflow_dispatch') {
    assert.equal(run.actor?.login, owner);
    assert.equal(run.triggering_actor?.login, owner);
  }
  assert.equal(run.run_attempt, positive(identity[2]), 'admission attempt moved');
  completed(run, 'dedicated issuer workflow');
  return {
    check: check.id,
    run: run.id,
    attempt: run.run_attempt,
    controller: run.head_sha,
    protectedMain: base,
  };
}
// Issue 221: one plain sentence for the owner on whether site staging was
// waived, taken from the retained snapshot.
function stagingDecision(snapshot) {
  const output = snapshot?.output;
  if (!output) return 'Site staging: no route decision was recorded.';
  const digests =
    output.digests?.base && output.digests?.head
      ? ' Merge-base ' + output.digests.base + ', PR head ' + output.digests.head + '.'
      : '';
  if (snapshot.stagingInapplicable)
    return (
      'Site staging: waived (route row ' +
      output.row +
      (output.waived ? ', equal public output' : ', existing technical route') +
      ').' +
      digests
    );
  const why =
    {
      1: 'an unknown path or workflow changed',
      2:
        output.digests?.base && output.digests?.head
          ? 'the public output differs'
          : 'the public output could not be compared (build failure, timeout or no report)',
      3:
        'a protected input changed: ' +
        (output.paths || []).slice(0, 5).join(', ') +
        ((output.paths || []).length > 5 ? ' and ' + (output.paths.length - 5) + ' more' : ''),
    }[output.row] || 'the selected route needs it';
  return 'Site staging: required (route row ' + output.row + ', ' + why + ').' + digests;
}
// Issue 221: admission starts automatically when a required PR workflow
// completes. A manual dispatch remains only as an owner retry.
async function targets(github, context) {
  runtime(context);
  if (context.eventName === 'workflow_dispatch') {
    assert.equal(context.actor, owner, 'only owner dispatch can request refresh');
    return [positive(context.payload.inputs?.pr_number)];
  }
  assert.equal(context.eventName, 'workflow_run', 'automatic admission requires workflow_run');
  const source = context.payload.workflow_run;
  assert.equal(source?.head_repository?.full_name, repository, 'foreign PR repository');
  sha(source.head_sha);
  let numbers,
    expectedHead = null;
  if (source.event === 'pull_request') {
    numbers = (source.pull_requests || [])
      // workflow_run carries a minimal repository object ({id, url, name}).
      .filter(
        (item) =>
          ((Number.isInteger(item.base?.repo?.id) &&
            item.base.repo.id === context.payload.repository?.id) ||
            item.base?.repo?.url === 'https://api.github.com/repos/' + repository) &&
          item.head?.sha === source.head_sha
      )
      .map((item) => positive(item.number));
    expectedHead = source.head_sha;
  } else {
    // A completed main-owned staging run names its PR in its trusted run name.
    assert.ok(
      source.path === stageWorkflow &&
        source.head_branch === 'main' &&
        ['issue_comment', 'workflow_dispatch', 'workflow_run'].includes(source.event),
      'admission follows pull_request workflows or main-owned staging only'
    );
    if (source.event === 'workflow_run') {
      const jobs = await pages(
        github.rest.actions.listJobsForWorkflowRunAttempt,
        {
          ...context.repo,
          run_id: positive(source.id),
          attempt_number: positive(source.run_attempt),
        },
        'jobs'
      );
      assert.ok(automaticAttempt(jobs), 'declined automatic staging run');
    }
    // A comment by anyone else, or a skipped run, starts no admission.
    assert.ok(
      source.triggering_actor?.login === owner && source.conclusion !== 'skipped',
      'staging run was not an owner attempt'
    );
    const match = String(source.display_title || '').match(/^Site staging PR #([1-9][0-9]*)$/);
    numbers = match ? [positive(match[1])] : [];
  }
  assert.equal(numbers.length, 1, 'automatic admission needs exactly one same-repository PR');
  const pr = (await github.rest.pulls.get({ ...context.repo, pull_number: numbers[0] })).data;
  assert.equal(pr.user?.login, owner, 'automatic admission covers owner PRs only');
  assert.equal(pr.head.repo?.full_name, repository, 'foreign PR repository');
  // A superseded head is evaluated when the workflows of the newer head finish.
  if (expectedHead) assert.equal(pr.head.sha, expectedHead, 'stale workflow head');
  return numbers;
}
async function stageIdentity(github, context, number, expectedSource) {
  runtime(context);
  assert.ok(['issue_comment', 'workflow_dispatch', 'workflow_run'].includes(context.eventName));
  assert.equal(context.actor, owner);
  const main = (await github.rest.repos.getBranch({ ...context.repo, branch: 'main' })).data;
  assert.equal(main.protected, true);
  // Issue 221 AC04: main may advance during the run; the controller must stay
  // protected main history.
  assert.ok(
    await require('../staging/review-flow.cjs').inMainHistory(github, context, context.sha),
    'staging controller is not protected main history'
  );
  const pr = (
    await github.rest.pulls.get({
      ...context.repo,
      pull_number: positive(number),
    })
  ).data;
  assert.equal(pr.state, 'open');
  assert.equal(pr.draft, false);
  assert.equal(pr.head.repo?.full_name, repository);
  assert.equal(pr.base.repo?.full_name, repository);
  assert.equal(pr.base.ref, 'main');
  assert.equal(pr.head.sha, sha(expectedSource));
  return {
    kind: 'independent-stage-identity',
    version: 1,
    repository,
    pr: pr.number,
    source: pr.head.sha,
    protectedMain: context.sha,
    run: positive(context.runId),
    attempt: positive(process.env.GITHUB_RUN_ATTEMPT),
    artifactName: receiptName(
      pr.number,
      pr.head.sha,
      context.sha,
      context.runId,
      process.env.GITHUB_RUN_ATTEMPT
    ),
  };
}

module.exports = {
  AdmissionBlocked,
  repository,
  workflow,
  routes,
  automaticAttempt,
  stagingDecision,
  stageJobs,
  receiptStep,
  positive,
  executionPath,
  workflowGuideReview,
  issuedCheck,
  definitions,
  completeJobs,
  receiptName,
  stageReceipt,
  pages,
  selectedRun,
  latestStage,
  collect,
  sameSnapshot,
  targets,
  stageIdentity,
};
