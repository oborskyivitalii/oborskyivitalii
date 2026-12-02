'use strict';
// Only real current-source jobs admit stable staging; skipped Draft jobs cannot.
const assert = require('node:assert/strict');
const routes = [
  ['site-checks.yml', 'checks'],
  ['navigation.yml', 'Local navigation and RI freshness'],
  ['issue-acceptance.yml', 'Owning issue deterministic acceptance mapping'],
];

function validateRun(run, jobs, source, number, name) {
  assert.equal(run.head_sha, source, 'admission source differs');
  assert.equal(run.event, 'pull_request', 'admission must be PR evidence');
  assert.equal(run.head_repository?.full_name, 'oborskyivitalii/oborskyivitalii');
  assert.ok(
    run.pull_requests.some((pr) => pr.number === number),
    'wrong admission PR'
  );
  assert.equal(run.status, 'completed', 'admission still running');
  assert.equal(run.conclusion, 'success', 'admission workflow failed');
  const matches = jobs.filter((job) => job.name === name);
  assert.equal(matches.length, 1, 'missing or ambiguous admission job: ' + name);
  assert.equal(matches[0].status, 'completed', 'admission job incomplete');
  assert.equal(matches[0].conclusion, 'success', 'skipped/failed admission job: ' + name);
  return { workflowRun: run.id, attempt: run.run_attempt, job: matches[0].id, source };
}

async function requireAdmission(github, context, pr) {
  assert.equal(pr.draft, false, 'approve the prototype and mark the PR ready before /stage');
  const evidence = [];
  for (const [workflow, name] of routes) {
    const { data } = await github.rest.actions.listWorkflowRuns({
      ...context.repo,
      workflow_id: workflow,
      head_sha: pr.head.sha,
      event: 'pull_request',
      per_page: 100,
    });
    const run = data.workflow_runs
      .filter((item) => item.pull_requests.some((itemPr) => itemPr.number === pr.number))
      .sort((left, right) => right.id - left.id)[0];
    assert.ok(run, 'missing admission workflow: ' + workflow);
    assert.equal(run.status, 'completed', 'admission still running');
    assert.equal(run.conclusion, 'success', 'admission workflow failed');
    const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRun, {
      ...context.repo,
      run_id: run.id,
      filter: 'latest',
      per_page: 100,
    });
    evidence.push(validateRun(run, jobs, pr.head.sha, pr.number, name));
  }
  return evidence;
}

// Issue 221 AC04: with strict status checks off main may advance during the
// staging run, so admission accepts a controller that is protected main
// history, as the promote job does.
async function controller(github, context, pr, main, expectedSource) {
  const flow = require('./review-flow.cjs');
  await flow.controllerInHistory(github, context, main);
  assert.equal(context.actor, context.repo.owner);
  flow.lease(pr, expectedSource);
  assert.equal(pr.base.ref, 'main');
  assert.equal(pr.base.repo.full_name, flow.repository);
  return flow;
}

function executionIdentity(context, attempt) {
  const flow = require('./review-flow.cjs');
  return String(flow.positive(context.runId)) + '/' + String(flow.positive(attempt));
}

async function beginMergeAdmission(
  github,
  context,
  pr,
  main,
  attempt = process.env.GITHUB_RUN_ATTEMPT
) {
  const flow = await controller(github, context, pr, main, pr.head.sha);
  const identity = executionIdentity(context, attempt);
  const { data } = await github.rest.checks.create({
    ...context.repo,
    name: 'Staging admission',
    head_sha: pr.head.sha,
    status: 'in_progress',
    external_id: identity,
    details_url: 'https://github.com/' + flow.repository + '/actions/runs/' + context.runId,
    output: {
      title: 'Cloudflare staging must accept this attempt',
      summary: 'A previous successful staging attempt cannot admit this new attempt.',
    },
  });
  return data.id;
}

async function finishMergeAdmission(
  github,
  context,
  source,
  id,
  conclusion,
  output,
  attempt = process.env.GITHUB_RUN_ATTEMPT
) {
  const identity = executionIdentity(context, attempt);
  const { data } = await github.rest.checks.get({ ...context.repo, check_run_id: Number(id) });
  assert.equal(data.name, 'Staging admission');
  assert.equal(data.head_sha, source);
  assert.equal(data.external_id, identity);
  return github.rest.checks.update({
    ...context.repo,
    check_run_id: data.id,
    status: 'completed',
    conclusion,
    output,
  });
}

async function publishMergeAdmission(
  github,
  context,
  pr,
  main,
  expectedSource,
  outcomes,
  id,
  attempt = process.env.GITHUB_RUN_ATTEMPT
) {
  await controller(github, context, pr, main, expectedSource);
  const evidence = await requireAdmission(github, context, pr);
  // Issue 221: a PR behind main stays admissible; merge drift is checked postmerge.
  assert.equal(outcomes.promote, 'success', 'stable Cloudflare verification failed');
  return finishMergeAdmission(
    github,
    context,
    expectedSource,
    id,
    'success',
    {
      title: 'Exact PR source accepted on Cloudflare staging',
      summary:
        'Source admission: ' +
        evidence.map((item) => item.workflowRun + '/' + item.attempt).join(', ') +
        '. Protected main: ' +
        main.commit.sha +
        '. This result does not authorize production.',
    },
    attempt
  );
}

// Issue 221 AC02 (P2-08): a Staging admission check is evidence only when the
// main-owned staging run it names is bound to this PR and head by its trusted
// target log. A candidate-created check naming another PR's run is skipped.
async function targetBinding(github, context, runId, attempt, jobs) {
  const targets = jobs.filter((job) => job.name === 'target');
  if (targets.length !== 1 || targets[0].conclusion !== 'success') return null;
  const response = await github.rest.actions.downloadJobLogsForWorkflowRun({
    ...context.repo,
    job_id: targets[0].id,
  });
  const logs =
    typeof response.data === 'string' ? response.data : Buffer.from(response.data).toString('utf8');
  assert.ok(Buffer.byteLength(logs) <= 2 * 1024 * 1024, 'oversized trusted target log');
  const lines = logs
    .split(/\r?\n/)
    .map((line) => line.match(/(?:^| )change-stage-target-v1 (\{.*\})$/))
    .filter(Boolean);
  if (lines.length !== 1) return null;
  const binding = JSON.parse(lines[0][1]);
  return binding.run === runId && binding.attempt === attempt ? binding : null;
}

async function stagingEvidence(github, context, pr) {
  const flow = require('./review-flow.cjs');
  const checks = await github.paginate(github.rest.checks.listForRef, {
    ...context.repo,
    ref: pr.head.sha,
    check_name: 'Staging admission',
    filter: 'all',
    per_page: 100,
  });
  const candidates = checks
    .filter(
      (item) =>
        item.name === 'Staging admission' &&
        item.app?.id === 15368 &&
        /^[1-9]\d*\/[1-9]\d*$/.test(item.external_id)
    )
    .sort((left, right) => right.id - left.id);
  for (const check of candidates) {
    const [runId, attempt] = check.external_id.split('/').map(flow.positive);
    const run = (await github.rest.actions.getWorkflowRun({ ...context.repo, run_id: runId })).data;
    if (
      run.id !== runId ||
      run.path !== flow.workflow ||
      run.head_branch !== 'main' ||
      run.head_repository?.full_name !== flow.repository ||
      run.display_title !== 'Site staging PR #' + pr.number ||
      run.run_attempt !== attempt
    )
      continue;
    const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRunAttempt, {
      ...context.repo,
      run_id: runId,
      attempt_number: attempt,
      per_page: 100,
    });
    const binding = await targetBinding(github, context, runId, attempt, jobs);
    if (!binding || binding.pr !== pr.number || binding.source !== pr.head.sha) continue;
    // The newest bound attempt decides; an older green cannot replace it.
    assert.equal(check.head_sha, pr.head.sha);
    assert.equal(check.status, 'completed');
    assert.equal(check.conclusion, 'success');
    assert.equal(run.actor.login, context.repo.owner);
    assert.ok(['workflow_dispatch', 'issue_comment', 'workflow_run'].includes(run.event));
    assert.equal(run.status, 'completed');
    assert.equal(run.conclusion, 'success');
    for (const name of ['promote', 'merge-admission']) {
      const matches = jobs.filter((job) => job.name === name);
      assert.equal(matches.length, 1, 'missing/ambiguous merged staging job: ' + name);
      assert.equal(matches[0].status, 'completed');
      assert.equal(matches[0].conclusion, 'success');
    }
    return { check, run, runId, attempt };
  }
  throw new Error('missing staging admission');
}

// Issue 221: the owner's own manual merge is the control trust decision.
// Auto-merge or a merge by anyone else is a violation, reported as a failed
// postmerge identity, and the merged tree must be reviewed and restaged.
const ownerViolation = 'MERGE_OWNER_VIOLATION';
// Issue 221 AC04: a typed owner-merge violation, so trust-free readers (content
// baseline reuse) can fall back to the attested record of the restaged merge.
function violation(message) {
  return Object.assign(new Error(message), { code: ownerViolation });
}
async function verifyOwnerMerge(github, context, pr) {
  if (pr.merged_by?.login !== context.repo.owner)
    throw violation('merge was not made by the owner');
  const events = await github.paginate(github.rest.issues.listEventsForTimeline, {
    ...context.repo,
    issue_number: pr.number,
    per_page: 100,
  });
  assert.ok(Array.isArray(events), 'unavailable PR timeline');
  // GitHub records the merge method: auto_merge_enabled, auto_squash_enabled
  // or auto_rebase_enabled. Any auto_*_enabled event is refused.
  if (events.some((event) => /^auto_[a-z]+_enabled$/.test(String(event.event))))
    throw violation('auto-merge was enabled; the owner merge must be manual');
  return { mergedBy: pr.merged_by.login, autoMerge: false };
}

const treeDiffers = 'MERGED_TREE_DIFFERS';
const mergedUnstaged = 'MERGED_HEAD_UNSTAGED';

// Issue 221 AC04: the advisory identity report for site-staging-merge.yml. It
// never throws on drift or an owner-merge violation; the trusted main restage
// decides. verifyMerge and verifyOwnerMerge keep throwing for every other caller.
async function identityReport(github, context, pr) {
  const flow = require('./review-flow.cjs');
  assert.equal(pr.merged, true);
  assert.equal(pr.base.ref, 'main');
  for (const endpoint of [pr.base, pr.head]) assert.equal(endpoint.repo.full_name, flow.repository);
  let ownerMerge = 'ok',
    ownerReason = null;
  try {
    await verifyOwnerMerge(github, context, pr);
  } catch (error) {
    if (error.code !== ownerViolation) throw error;
    ownerMerge = 'violation';
    ownerReason = error.message;
  }
  const commits = await Promise.all(
    [pr.head.sha, pr.merge_commit_sha].map(
      async (ref) => (await github.rest.repos.getCommit({ ...context.repo, ref })).data
    )
  );
  return {
    schema: 1,
    kind: 'merge-identity-report',
    advisory: true,
    pr: pr.number,
    testedSource: pr.head.sha,
    mergedSource: pr.merge_commit_sha,
    tree: commits[0].commit.tree.sha === commits[1].commit.tree.sha ? 'equal' : 'different',
    ownerMerge,
    ownerReason,
  };
}

async function verifyMerge(github, context, pr, repositoryBase = null) {
  const flow = require('./review-flow.cjs');
  assert.equal(pr.merged, true);
  assert.equal(pr.base.ref, 'main');
  for (const endpoint of [pr.base, pr.head]) assert.equal(endpoint.repo.full_name, flow.repository);
  const ownerMerge = await verifyOwnerMerge(github, context, pr);
  const commits = await Promise.all(
    [pr.head.sha, pr.merge_commit_sha].map(
      async (ref) => (await github.rest.repos.getCommit({ ...context.repo, ref })).data
    )
  );
  // Issue 221 AC04: a typed error, so production readers fall back to an
  // attested main eligibility record only for this reason.
  if (commits[0].commit.tree.sha !== commits[1].commit.tree.sha)
    throw Object.assign(
      new Error('merged source tree differs from the tested PR; stage the changed source'),
      { code: treeDiffers }
    );
  let appFailure;
  if (repositoryBase) {
    try {
      const proof = await require('../quality/delivery-admission.cjs').issuedCheck(
        github,
        context.repo,
        pr,
        repositoryBase
      );
      return {
        kind: 'accepted-repository-merge',
        pass: true,
        pr: pr.number,
        testedSource: pr.head.sha,
        mergedSource: pr.merge_commit_sha,
        sourceTree: commits[0].commit.tree.sha,
        protectedMain: repositoryBase,
        ownerMerge,
        admission: proof,
        website: 'not-applicable',
        acceptedSite:
          'Unchanged; retain its original source/artifact without relabeling at this merge.',
      };
    } catch (error) {
      appFailure = error.message;
    }
  }
  let evidence;
  try {
    evidence = await stagingEvidence(github, context, pr);
  } catch (error) {
    // Issue 221 AC04 (D-1): a head whose staging was waived (equal output) has no
    // staging run; production then reads the attested record of the merge commit.
    if (error.message !== 'missing staging admission') throw error;
    throw Object.assign(new Error('missing staging admission'), { code: mergedUnstaged });
  }
  const { runId, attempt } = evidence;
  return {
    schema: 1,
    kind: 'accepted-staging-merge',
    pass: true,
    pr: pr.number,
    testedSource: pr.head.sha,
    mergedSource: pr.merge_commit_sha,
    sourceTree: commits[0].commit.tree.sha,
    stagingRun: runId,
    attempt,
    ownerMerge,
    publicBytesUnchanged: true,
    ...(appFailure ? { admissionMode: 'full-route-recovery', dedicatedApp: appFailure } : {}),
    method: 'Identical complete source trees; preserve the tested package without rebuilding',
  };
}

// PR body edits may start a fresh owning-policy run on the same source.
// Wait only for actual in-progress source admission, never missing/failed proof.
async function waitForAdmission(github, context, pr, runtime = {}) {
  const now = runtime.now || Date.now,
    delay = runtime.delay || ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    deadline = now() + 240000;
  while (true) {
    try {
      return await requireAdmission(github, context, pr);
    } catch (error) {
      if (!error.message.includes('admission still running') || now() >= deadline) throw error;
      await delay(Math.min(5000, deadline - now()));
    }
  }
}

async function verifyPR(github, context, pr, main) {
  const flow = require('./review-flow.cjs');
  assert.equal(context.eventName, 'pull_request', 'eligible PR event required');
  assert.equal(context.actor, context.repo.owner, 'owner PR refresh required');
  assert.equal(context.payload.sender.login, context.repo.owner);
  assert.equal(context.payload.pull_request.number, pr.number);
  flow.lease(pr, context.payload.pull_request.head.sha);
  assert.equal(pr.base.ref, 'main');
  assert.equal(pr.base.repo.full_name, flow.repository);
  assert.equal(main.protected, true);
  const proof = await stagingEvidence(github, context, pr);
  assert.equal(proof.run.triggering_actor.login, context.repo.owner);
  // Issue 221: bind to the merge-base. The staging controller must be protected
  // main history between the PR's merge-base and current main.
  const comparison = (
    await github.rest.repos.compareCommitsWithBasehead({
      ...context.repo,
      basehead: main.commit.sha + '...' + pr.head.sha,
    })
  ).data;
  const mergeBase = comparison.merge_base_commit.sha;
  assert.match(mergeBase || '', /^[a-f0-9]{40}$/, 'merge-base not calculated');
  for (const [older, newer] of [
    [mergeBase, proof.run.head_sha],
    [proof.run.head_sha, main.commit.sha],
  ])
    if (older !== newer) {
      const relation = (
        await github.rest.repos.compareCommitsWithBasehead({
          ...context.repo,
          basehead: older + '...' + newer,
        })
      ).data;
      assert.ok(
        relation.status === 'ahead' && relation.behind_by === 0,
        'staging controller is outside the PR merge-base to main history'
      );
    }
  const sourceAdmission = await waitForAdmission(github, context, pr);
  const head = (await github.rest.repos.getCommit({ ...context.repo, ref: pr.head.sha })).data;
  const currentPR = (await github.rest.pulls.get({ ...context.repo, pull_number: pr.number })).data;
  flow.lease(currentPR, pr.head.sha);
  assert.equal((await stagingEvidence(github, context, currentPR)).check.id, proof.check.id);
  return {
    schema: 1,
    kind: 'accepted-pr-staging',
    pass: true,
    pr: pr.number,
    testedSource: pr.head.sha,
    sourceTree: head.commit.tree.sha,
    mergeBase,
    protectedMain: main.commit.sha,
    stagingRun: proof.runId,
    attempt: proof.attempt,
    checkpointCheck: proof.check.id,
    sourceAdmission,
    fullGate: false,
    productionEligible: false,
    deploymentAuthorized: false,
  };
}

async function verifyRepositoryPR(github, context, pr, main) {
  const flow = require('./review-flow.cjs');
  assert.equal(context.eventName, 'pull_request');
  assert.equal(context.actor, context.repo.owner);
  assert.equal(context.payload.sender.login, context.repo.owner);
  assert.equal(context.payload.pull_request.number, pr.number);
  flow.lease(pr, context.payload.pull_request.head.sha);
  assert.equal(pr.draft, false);
  assert.equal(main.protected, true);
  try {
    const sourceAdmission = await waitForAdmission(github, context, pr);
    const proof = await require('../quality/delivery-admission.cjs').issuedCheck(
      github,
      context.repo,
      pr,
      main.commit.sha
    );
    return {
      kind: 'accepted-repository-pr',
      website: 'covered-by-app-admission',
      sourceAdmission,
      ...proof,
    };
  } catch (error) {
    // Recovery remains protected by the complete original route. A failed App
    // never becomes cheap success; the required App still blocks until the
    // maintainer restores the old requirement set in the documented order.
    const proof = await verifyPR(github, context, pr, main);
    return { ...proof, admissionMode: 'full-route-recovery', dedicatedApp: error.message };
  }
}

function changeIdentity(context, number, source) {
  const flow = require('./review-flow.cjs');
  assert.equal(context.repo.owner + '/' + context.repo.repo, flow.repository);
  assert.equal(context.ref, 'refs/heads/main');
  assert.ok(['workflow_dispatch', 'workflow_run'].includes(context.eventName));
  if (context.eventName === 'workflow_dispatch') assert.equal(context.actor, context.repo.owner);
  assert.match(source, /^[a-f0-9]{40}$/);
  assert.match(context.sha, /^[a-f0-9]{40}$/);
  return [
    'change-admission',
    executionIdentity(context, process.env.GITHUB_RUN_ATTEMPT),
    flow.positive(number),
    context.sha,
  ].join('/');
}
async function beginChangeAdmission(github, context, pr) {
  const identity = changeIdentity(context, pr.number, pr.head.sha);
  assert.equal(pr.head.repo.full_name, require('./review-flow.cjs').repository);
  const { data } = await github.rest.checks.create({
    ...context.repo,
    name: 'Staging admission',
    head_sha: pr.head.sha,
    status: 'in_progress',
    external_id: identity,
    details_url:
      'https://github.com/' +
      require('./review-flow.cjs').repository +
      '/actions/runs/' +
      context.runId,
    output: {
      title: 'Change admission evaluation in progress',
      summary: 'This bound request must finish evaluation, durable reporting and issuer cleanup.',
    },
  });
  assert.equal(data.app?.id, 15368);
  return data.id;
}
async function finishChangeAdmission(github, context, number, source, id, passed) {
  const identity = changeIdentity(context, number, source);
  const { data: check } = await github.rest.checks.get({
    ...context.repo,
    check_run_id: Number(id),
  });
  assert.equal(check.id, Number(id));
  assert.equal(check.name, 'Staging admission');
  assert.equal(check.app?.id, 15368);
  assert.equal(check.head_sha, source);
  assert.equal(check.external_id, identity);
  let failure = 'Evaluation, snapshot upload, App finalization or credential cleanup did not pass.';
  if (passed) {
    const pr = (await github.rest.pulls.get({ ...context.repo, pull_number: number })).data;
    const main = (await github.rest.repos.getBranch({ ...context.repo, branch: 'main' })).data;
    // Issue 221: main may advance; only the PR head and readiness are bound.
    passed =
      pr.state === 'open' &&
      pr.draft === false &&
      pr.head.sha === source &&
      main.protected === true;
    failure = 'PR head or readiness moved; admission runs again on the new head.';
  }
  // Last explicit operation: no report, upload or credential cleanup follows green.
  return github.rest.checks.update({
    ...context.repo,
    check_run_id: check.id,
    status: 'completed',
    conclusion: passed ? 'success' : 'failure',
    output: {
      title: passed ? 'Bound change admission completed' : 'Change admission blocked',
      summary: passed
        ? 'Exact-source evaluation, durable reporting and issuer cleanup passed. Current protected requirements remain mandatory.'
        : failure,
    },
  });
}

module.exports = {
  ownerViolation,
  treeDiffers,
  mergedUnstaged,
  identityReport,
  routes,
  validateRun,
  requireAdmission,
  beginMergeAdmission,
  finishMergeAdmission,
  publishMergeAdmission,
  verifyMerge,
  verifyOwnerMerge,
  stagingEvidence,
  waitForAdmission,
  verifyPR,
  verifyRepositoryPR,
  beginChangeAdmission,
  finishChangeAdmission,
};
