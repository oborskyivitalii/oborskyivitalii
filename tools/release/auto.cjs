'use strict';
// Issue 221 AC05: the automatic production planner. After a successful "Site
// main restage" run it decides whether main's accepted output may go to
// production without a manual dispatch. It never deploys: publishing still
// needs the owner's Approve on the production environment, and the rights
// acceptance and main HEAD are checked again after that Approve.
const assert = require('node:assert/strict');
const restage = require('../staging/main-restage.cjs');

const upstreamPath = '.github/workflows/site-main-restage.yml';

// The triggering "Site main restage" run, from github.event.workflow_run.
// Only a workflow on main of this repository can be the upstream: workflow_run
// always runs the default-branch definition, and the head repository check
// keeps a fork branch named main out.
function upstream(event, repository, path = upstreamPath) {
  const run = event?.workflow_run;
  assert.ok(run, 'workflow_run payload required');
  assert.equal(run.path, path, 'unexpected upstream workflow');
  assert.equal(run.head_branch, 'main', 'upstream is not on main');
  assert.equal(run.repository?.full_name, repository, 'upstream repository differs');
  assert.equal(run.head_repository?.full_name, repository, 'upstream head repository differs');
  assert.ok(['workflow_run', 'workflow_dispatch'].includes(run.event), 'unexpected upstream event');
  assert.equal(run.conclusion, 'success', 'upstream did not succeed');
  return {
    id: run.id,
    attempt: run.run_attempt,
    path: run.path,
    headBranch: run.head_branch,
    headRepository: run.head_repository.full_name,
    event: run.event,
    headSha: run.head_sha,
  };
}

const outcome = (action, reason, fields = {}) => ({ action, reason, ...fields });

// Pure decision. Inputs:
// - enabled: SITE_PRODUCTION_AUTO_ENABLED and SITE_PRODUCTION_ENABLED both 'true';
// - record: the authenticated attested record for main HEAD, or null;
// - mainHead: main HEAD read through the API;
// - production: the active accepted-production payload, or null (first release);
// - range: [{sha, trust}] for first-parent commits after production's source
//   (exclusive) up to the record's main (inclusive), or null past walkLimit.
function plan({ enabled, record, mainHead, production, range }) {
  if (!enabled) return outcome('skip', 'automatic production is switched off');
  if (!record) return outcome('skip', 'no record: nothing to publish');
  restage.validateRecord(record);
  if (record.main !== mainHead)
    return outcome('skip', 'superseded: main moved past ' + record.main.slice(0, 12));
  if (!restage.productionEligible(record))
    return outcome('blocked', 'owner-merge violation record: manual release required');
  if (!production) return outcome('blocked', 'first release: manual publication required');
  if (production.sourceCommit === record.main)
    return outcome('skip', 'main is already in production');
  if (!range) return outcome('blocked', 'range exceeds the walk bound: manual release required');
  assert.equal(range[0]?.sha, record.main, 'range must start at the record commit');
  for (const entry of range)
    if (entry.trust !== 'owner-merge')
      return outcome(
        'blocked',
        (entry.trust === 'violation' ? 'violation' : 'direct push or unresolved commit') +
          ' at ' +
          entry.sha.slice(0, 12) +
          ': manual release required'
      );
  const plain = production.plainManifest;
  if (
    plain &&
    plain.algorithm === record.digest.algorithm &&
    plain.version === record.digest.version &&
    plain.sha256 === record.digest.manifestSha256
  )
    return outcome('skip', 'no site output change since production');
  return outcome('publish', 'accepted merge ' + record.main.slice(0, 12), {
    main: record.main,
    releasePR: record.pr.number,
    plainManifest: {
      algorithm: record.digest.algorithm,
      version: record.digest.version,
      sha256: record.digest.manifestSha256,
    },
  });
}

// First-parent commits after `source` (exclusive) up to `main` (inclusive),
// each with its owner-merge trust from the API (never expires). null when the
// source is not reached within walkLimit.
async function range(github, context, main, source) {
  const chain = await restage.firstParents(github, context, main, restage.walkLimit + 1);
  const index = chain.findIndex((item) => item.sha === source);
  if (index < 0) return null;
  const entries = [];
  for (const item of chain.slice(0, index))
    entries.push({ sha: item.sha, trust: await restage.mergeTrust(github, context, item.sha) });
  return entries;
}

// The next unused prod-YYYY-MM-DD.N for the UTC date of `now`, counting tags
// and releases (drafts included). Called while holding the publication lock.
function nextTag(names, now) {
  const day = new Date(now).toISOString().slice(0, 10);
  const prefix = 'prod-' + day + '.';
  let highest = 0;
  for (const name of names)
    if (name.startsWith(prefix)) {
      const n = Number(name.slice(prefix.length));
      if (Number.isSafeInteger(n) && n > highest) highest = n;
    }
  return prefix + (highest + 1);
}

async function usedTags(github, context) {
  const refs = await github.paginate(github.rest.git.listMatchingRefs, {
    ...context.repo,
    ref: 'tags/prod-',
    per_page: 100,
  });
  const releases = await github.paginate(github.rest.repos.listReleases, {
    ...context.repo,
    per_page: 100,
  });
  return [
    ...refs.map((ref) => ref.ref.replace(/^refs\/tags\//, '')),
    ...releases.map((release) => release.tag_name),
  ];
}

// N5: a manual production run that is queued, waiting or running takes
// precedence; the automatic run defers instead of entering the shared
// publication group, where it could replace a pending manual run.
async function manualPending(github, context) {
  for (const status of ['queued', 'waiting', 'in_progress', 'requested', 'pending']) {
    const { data } = await github.rest.actions.listWorkflowRuns({
      ...context.repo,
      workflow_id: 'site-production.yml',
      status,
      event: 'workflow_dispatch',
      per_page: 100,
    });
    // Only owner dispatches count; this automatic run itself is never one.
    if (
      data.workflow_runs.some(
        (run) => run.id !== context.runId && run.event === 'workflow_dispatch'
      )
    )
      return status;
  }
  return null;
}

const candidatePath = '.github/workflows/site-release-candidate.yml';

// The Pages controller check for a candidate or production job: an owner
// dispatch keeps the manual route; a workflow_run binds its upstream.
function controllerRoute(context, main, upstreamWorkflow) {
  const pages = require('../pages/controller.cjs');
  if (context.eventName === 'workflow_run')
    return pages.controller(context, main, 'auto', upstreamWorkflow);
  return pages.controller(context, main);
}

// The candidate workflow's resolve job. Dispatch: the owner's inputs, as before.
// workflow_run: the planner decides from main HEAD's authenticated record.
async function candidateResolve(github, context, core, inputs = {}) {
  const set = (values) => {
    for (const [key, value] of Object.entries(values)) core.setOutput(key, String(value));
  };
  if (context.eventName === 'workflow_dispatch') {
    set({
      proceed: true,
      route: 'manual',
      candidate_sha: inputs.candidateSha,
      release_pr: inputs.releasePR,
    });
    return { action: 'publish', reason: 'owner dispatch' };
  }
  const restage = require('../staging/main-restage.cjs');
  const pages = require('../pages/controller.cjs');
  const main = (await github.rest.repos.getBranch({ ...context.repo, branch: 'main' })).data;
  const mainHead = main.commit.sha;
  let decision;
  if (context.sha !== mainHead)
    decision = outcome('skip', 'superseded: main moved past ' + context.sha.slice(0, 12));
  else {
    controllerRoute(context, main, upstreamPath);
    let record = null;
    try {
      record = (
        await restage.acceptedFromRecord({
          github,
          context,
          main: mainHead,
          requireTrust: false,
          download: restage.downloader(github, context, process.env.RUNNER_TEMP),
        })
      ).record;
    } catch (error) {
      if (!/no attested main eligibility record/.test(error.message)) throw error;
    }
    const production = await pages.activeProduction(github, context);
    decision = plan({
      enabled:
        process.env.SITE_PRODUCTION_AUTO_ENABLED === 'true' &&
        process.env.SITE_PRODUCTION_ENABLED === 'true',
      record,
      mainHead,
      production,
      range:
        production && record
          ? await range(github, context, mainHead, production.sourceCommit)
          : null,
    });
  }
  core.summary.addRaw('Automatic production: ' + decision.action + ' (' + decision.reason + ')\n');
  await core.summary.write();
  set({
    proceed: decision.action === 'publish',
    route: 'auto',
    candidate_sha: decision.main || '',
    release_pr: decision.releasePR || '',
    plain_manifest: decision.plainManifest ? JSON.stringify(decision.plainManifest) : '',
  });
  // Issue 264: before `publish` waits for the preview Approve, show what it releases.
  if (decision.action === 'publish')
    await approvalSummary(core, github, context, 'preview', {
      main: decision.main,
      releasePR: decision.releasePR,
    });
  if (decision.action === 'blocked')
    core.setFailed('Automatic production blocked: ' + decision.reason);
  return decision;
}

// Candidate build, automatic route only: the owner's rights-coverage acceptance
// for the frozen report must exist, or nothing is published.
async function candidateRights(github, context, directory, core = null) {
  const fs = require('node:fs');
  const path = require('node:path');
  const coverage = require('./rights-coverage.cjs');
  const acceptance = require('./rights-acceptance.cjs');
  const report = JSON.parse(fs.readFileSync(path.join(directory, 'rights.json')));
  const manifest = JSON.parse(fs.readFileSync('site/rights.json'));
  const digest = coverage.digest(report, manifest);
  // The owner needs the digest to accept it: always show it, before any block.
  if (core) {
    core.info('rights coverageDigest ' + digest);
    core.summary.addRaw('Rights coverageDigest: `' + digest + '`\n');
    await core.summary.write();
  }
  const found = await acceptance.find(github, context, digest);
  assert.equal(
    found.status,
    'accepted',
    'blocked: ' + (found.reason || 'rights decision required')
  );
  // The source-bound identity that archive admission checks against the frozen
  // public record (validate.sourceReport), as an owner's manual evidence holds.
  const record = JSON.parse(fs.readFileSync(path.join(directory, 'artifact.json')));
  const identity = {
    schema: 1,
    pass: true,
    kind: 'automatic-release-evidence',
    sourceCommit: record.sourceCommit,
    sourceTree: record.sourceTree,
    candidateCommit: record.candidateCommit,
    artifactDigest: record.artifactDigest,
    variant: require('../quality/common.cjs').variant(record),
  };
  return { binding: { ...found.binding, inventoryDigest: report.inventoryDigest }, identity };
}

// Production, before the Approve (no environment): proceed only for a frozen
// candidate started by workflow_run whose build, publish and http jobs passed.
// A planner skip leaves those jobs skipped, so the owner is never asked to
// approve a run that would publish nothing.
async function productionPlan(github, context, core) {
  const run = context.payload.workflow_run;
  upstream(context.payload, context.repo.owner + '/' + context.repo.repo, candidatePath);
  const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRunAttempt, {
    ...context.repo,
    run_id: run.id,
    attempt_number: run.run_attempt,
    per_page: 100,
  });
  const passed = (name) => jobs.some((job) => job.name === name && job.conclusion === 'success');
  const proceed = ['resolve', 'build', 'publish', 'http'].every(passed);
  core.setOutput('proceed', String(proceed));
  core.setOutput('candidate_run', String(run.id));
  if (!proceed) core.notice('Automatic production: the candidate planned no publication.');
  // Issue 264: before `authorization` waits for the production Approve, show
  // the candidate page and what it releases.
  else await approvalSummary(core, github, context, 'production', { main: run.head_sha, run });
  return proceed;
}

// Informational only: no error here may change a planner decision or output.
async function approvalSummary(core, github, context, approve, fields) {
  try {
    return await require('./approval-summary.cjs').write(core, github, context, approve, fields);
  } catch {
    return null;
  }
}

async function rightsBinding(github, context, runId, attempt, download) {
  const items = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, {
    ...context.repo,
    run_id: runId,
    per_page: 100,
  });
  const name = 'site-production-rights-acceptance-' + runId + '-' + attempt;
  const selected = items.filter((item) => item.name === name && !item.expired);
  assert.equal(selected.length, 1, 'missing/ambiguous rights acceptance binding');
  const { value } = await download(selected[0].id);
  assert.equal(value.kind, 'rights-coverage-binding');
  return value;
}

// Production authorization, after the Approve: the automatic request. The
// kill switch, main HEAD, the rights acceptance and pending manual runs are all
// re-read now; the tag is the next unused one of today (UTC).
async function productionRequest(github, context, options = {}) {
  const acceptance = require('./rights-acceptance.cjs');
  const controller = require('./controller.cjs');
  const flow = require('../staging/review-flow.cjs');
  assert.equal(
    process.env.SITE_PRODUCTION_AUTO_ENABLED,
    'true',
    'automatic production switched off'
  );
  const pending = await manualPending(github, context);
  assert.equal(pending, null, 'deferred to manual operation: a production run is ' + pending);
  const run = context.payload.workflow_run;
  // Re-plan against production as it is now: a manual release or rollback
  // during the wait changes the range and the output comparison.
  const restage = require('../staging/main-restage.cjs');
  const pages = require('../pages/controller.cjs');
  const download = options.download || restage.downloader(github, context, process.env.RUNNER_TEMP);
  const production = await pages.activeProduction(github, context);
  const record = (
    await restage.acceptedFromRecord({
      github,
      context,
      main: context.sha,
      requireTrust: false,
      download,
    })
  ).record;
  const decision = plan({
    enabled: true,
    record,
    mainHead: context.sha,
    production,
    range: production ? await range(github, context, context.sha, production.sourceCommit) : null,
  });
  assert.equal(
    decision.action,
    'publish',
    'automatic release no longer applies: ' + decision.reason
  );
  const validation = await controller.stagingValidation(github, context, run.id, 'auto');
  assert.equal(validation.run.head_sha, context.sha, 'superseded: candidate is not main HEAD');
  const bound = await rightsBinding(github, context, run.id, run.run_attempt, download);
  const binding = await acceptance.recheck(github, context, bound.binding);
  const { data: prs } = await github.rest.repos.listPullRequestsAssociatedWithCommit({
    ...context.repo,
    commit_sha: context.sha,
    per_page: 100,
  });
  const merged = prs.filter((pr) => pr.merged_at && pr.merge_commit_sha === context.sha);
  assert.equal(merged.length, 1, 'automatic release needs exactly one merged PR for main');
  const tag = nextTag(await usedTags(github, context), options.now ?? Date.now());
  return {
    tag,
    validation,
    releasePR: flow.positive(merged[0].number),
    plainManifest: bound.plainManifest,
    evidence: {
      ...bound.identity,
      rights: {
        pass: true,
        reviewer: context.repo.owner,
        record: binding.url,
        inventoryDigest: bound.binding.inventoryDigest,
        coverage: binding,
      },
    },
  };
}

// Publish job, immediately before deploy: nothing may have moved since the
// Approve. Reads the request saved by the authorization job.
async function beforeDeploy(github, context, request) {
  const acceptance = require('./rights-acceptance.cjs');
  assert.equal(
    process.env.SITE_PRODUCTION_AUTO_ENABLED,
    'true',
    'automatic production switched off'
  );
  assert.equal(process.env.SITE_PRODUCTION_ENABLED, 'true', 'production switched off');
  const main = (await github.rest.repos.getBranch({ ...context.repo, branch: 'main' })).data;
  assert.equal(main.commit.sha, context.sha, 'superseded: main moved after the Approve');
  await acceptance.recheck(github, context, request.evidence.rights.coverage);
  return true;
}

module.exports = {
  productionPlan,
  productionRequest,
  beforeDeploy,
  candidatePath,
  controllerRoute,
  candidateResolve,
  candidateRights,
  upstreamPath,
  upstream,
  plan,
  range,
  nextTag,
  usedTags,
  manualPending,
};
