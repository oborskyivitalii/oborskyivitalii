'use strict';
// CI controller, identity checks and HTTP tests. Deployment is exclusively Wrangler Action.
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { performance } = require('node:perf_hooks');
const { assertContentType } = require('../quality/serve.cjs');
const pkg = require('./package.cjs'),
  hosted = require('./hosted.cjs'),
  { digest } = require('../quality/artifact.cjs');
const repository = 'oborskyivitalii/oborskyivitalii',
  project = 'oborskyi-author-ci-staging';
const workflow = '.github/workflows/site-color-review.yml',
  marker = '<!-- site-review-deployment -->';
const pendingResponses = new WeakSet();
function positive(value) {
  assert.ok(
    typeof value === 'string' || typeof value === 'number',
    'expected a decimal string or number'
  );
  assert.match(String(value), /^[1-9][0-9]*$/);
  assert.ok(Number.isSafeInteger(Number(value)));
  return Number(value);
}
function sha(value) {
  assert.match(value, /^[a-f0-9]{40}$/);
  return value;
}
function stageComment(context) {
  assert.equal(context.eventName, 'issue_comment');
  assert.equal(
    context.payload?.action,
    'created',
    'only newly created stage commands are accepted'
  );
  assert.ok(context.payload.issue?.pull_request, 'stage command must be on a PR');
  assert.equal(
    context.payload.comment?.body,
    '/stage',
    'only the exact /stage command is accepted'
  );
  assert.equal(
    context.payload.comment.user?.login,
    context.repo.owner,
    'only the repository owner can request staging'
  );
  assert.equal(context.actor, context.repo.owner, 'stage event actor must be the repository owner');
  return positive(context.payload.issue.number);
}
function previewEvidence(context) {
  if (context.eventName !== 'pull_request' || context.payload?.action !== 'labeled') return false;
  assert.equal(
    context.payload.label?.name,
    'staging-regression',
    'only the explicit staging-regression evidence label is accepted'
  );
  assert.equal(
    context.payload.sender?.login,
    context.repo.owner,
    'only the owner can request stage evidence'
  );
  assert.equal(context.actor, context.repo.owner, 'stage evidence actor must be the owner');
  return true;
}
function controller(context, main, options = {}) {
  // Issue 221 AC02: workflow_run is the automatic route; tools/staging/auto-stage.cjs
  // decides eligibility before target resolves it.
  assert.ok(
    ['workflow_dispatch', 'issue_comment', 'workflow_run'].includes(context.eventName),
    'staging requires the automatic route, workflow dispatch or owner /stage command'
  );
  if (context.eventName === 'issue_comment') stageComment(context);
  if (context.eventName === 'workflow_run')
    assert.equal(
      context.payload.workflow_run?.triggering_actor?.login,
      context.repo.owner,
      'automatic staging needs an owner-triggered source run'
    );
  assert.equal(context.ref, 'refs/heads/main', 'staging controller must run from main');
  assert.equal(main?.protected, true, 'protect main before enabling staging');
  if (!options.history)
    assert.equal(
      main.commit.sha,
      context.sha,
      'main moved during this run; post /stage to stage this head from the new main'
    );
  sha(context.sha);
}
// Issue 221 AC04: with strict status checks off main may advance while a PR
// staging runs. Later phases accept a controller that is protected main
// history (an ancestor of current main) instead of the exact main tip.
async function inMainHistory(github, context, commit) {
  sha(commit);
  const { data } = await github.rest.repos.compareCommitsWithBasehead({
    ...context.repo,
    basehead: commit + '...main',
    per_page: 1,
  });
  return data.status === 'ahead' || data.status === 'identical';
}
async function controllerInHistory(github, context, main) {
  controller(context, main, { history: true });
  assert.ok(
    await inMainHistory(github, context, context.sha),
    'staging controller is not protected main history'
  );
}
// Issue 221 AC04: the controller rule of the main restage. No owner-trigger
// rule on the source run, so an owner-merge violation still restages (AC03);
// a dispatch retry is owner-only and allowed only while main is that commit.
function mainController(context, main, target) {
  assert.ok(
    ['workflow_run', 'workflow_dispatch'].includes(context.eventName),
    'a main restage starts from a merge or an owner dispatch'
  );
  if (context.eventName === 'workflow_dispatch') {
    assert.equal(context.actor, context.repo.owner, 'only the owner can retry a main restage');
    // A re-run attempt is started by its triggering actor, not the original one.
    const triggering = process.env.GITHUB_TRIGGERING_ACTOR;
    if (triggering)
      assert.equal(triggering, context.repo.owner, 'only the owner can retry a main restage');
  }
  assert.equal(context.ref, 'refs/heads/main', 'the main restage controller must run from main');
  assert.equal(main?.protected, true, 'protect main before enabling staging');
  sha(target);
  if (context.eventName === 'workflow_dispatch')
    assert.equal(main.commit.sha, target, 'retry only while main is still this commit');
  return true;
}
function lease(pr, source) {
  assert.equal(pr.state, 'open', 'PR is no longer open');
  assert.equal(
    pr.head.repo?.full_name,
    repository,
    'fork previews cannot access deployment credentials'
  );
  assert.equal(pr.head.sha, source, 'PR head moved: this run ends without deploying');
  sha(source);
  return true;
}
function resolve(context, pr, main) {
  assert.equal(context.repo.owner + '/' + context.repo.repo, repository);
  positive(pr.number);
  lease(pr, pr.head.sha);
  const mode = context.eventName === 'pull_request' ? 'preview' : 'staging';
  if (mode === 'preview') {
    previewEvidence(context);
    assert.equal(context.payload.pull_request.number, pr.number);
    lease(pr, context.payload.pull_request.head.sha);
  } else {
    controller(context, main);
    if (context.eventName === 'issue_comment')
      assert.equal(
        stageComment(context),
        pr.number,
        'stage command PR differs from resolved source'
      );
  }
  return {
    mode,
    prototype: mode === 'preview' && pr.draft === true && !previewEvidence(context),
    number: String(pr.number),
    source: pr.head.sha,
    branch: mode === 'preview' ? 'pr-' + pr.number : 'candidate-staging-' + pr.head.sha,
  };
}
function configuration(account, name, token) {
  assert.match(account || '', /^[a-f0-9]{32}$/, 'set CLOUDFLARE_ACCOUNT_ID');
  assert.equal(name, project, 'use the existing Direct Upload project');
  assert.ok(token, 'set CLOUDFLARE_API_TOKEN');
}
function variant(record) {
  const declared = record.variant || record.components?.variant;
  const value = declared || { id: 'base', contract: 1, fingerprint: record.components?.engine };
  assert.ok(['base', 'color'].includes(value.id), 'unsupported public rendition');
  assert.equal(value.contract, 1, 'unsupported visual contract');
  assert.match(value.fingerprint, /^[a-f0-9]{64}$/, 'missing visual fingerprint');
  assert.equal(
    value.fingerprint,
    record.components?.engine,
    'visual fingerprint differs from served engine'
  );
  if (record.variant && record.components?.variant)
    assert.deepEqual(record.variant, record.components.variant, 'conflicting visual identity');
  return value;
}
const colorInputs = require('../site/effects.cjs').effectInputs;
function supportedRendition(root = path.resolve(__dirname, '../..')) {
  return colorInputs.every((file) => fs.existsSync(path.join(root, file))) ? 'color' : 'base';
}
function rendition(dir, root = path.resolve(__dirname, '../..')) {
  const selected = supportedRendition(root);
  if (selected === 'color') require(path.join(root, 'tools/staging/color.cjs')).build(dir);
  const file = path.join(dir, 'artifact.json'),
    record = JSON.parse(fs.readFileSync(file));
  const identity = variant(record);
  assert.equal(identity.id, selected, 'built public rendition differs from the supported source');
  record.variant = identity;
  record.components = { ...record.components, variant: identity };
  require('../quality/artifact.cjs').verify(path.join(dir, 'public'), record);
  fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
  return identity;
}
function fullGate(gate, record, url) {
  if (['staging-gate', 'content-staging-gate'].includes(gate.kind)) {
    require('../quality/staging-gate.cjs').validateGate(record.source, gate, url);
    assert.equal(
      String(gate.githubArtifact.id),
      String(record.gate.githubArtifact.id),
      'staging gate public artifact ID'
    );
    assert.equal(
      gate.githubArtifact.uploadDigest,
      record.gate.githubArtifact.uploadDigest,
      'staging gate public upload digest'
    );
    return true;
  }
  assert.equal(gate.kind, 'hosted-gate', 'a preview smoke cannot authorize staging');
  assert.equal(gate.profile, 'staging');
  assert.equal(gate.pass, true);
  for (const key of ['sourceCommit', 'sourceTree', 'candidateCommit', 'artifactDigest'])
    assert.equal(gate[key], record.source[key], 'full gate ' + key);
  assert.equal(gate.hostedOrigin, url);
  const sourceVariant = variant(record.source),
    testedVariant = variant(gate);
  assert.deepEqual(testedVariant, sourceVariant, 'full gate tested a different visual rendition');
  assert.equal(String(gate.githubArtifact.id), String(record.gate.githubArtifact.id));
  assert.equal(gate.githubArtifact.uploadDigest, record.gate.githubArtifact.uploadDigest);
  for (const key of ['build', 'static', 'linux', 'native', 'performance', 'captures', 'host'])
    assert.equal(gate.jobs[key]?.result, 'success', 'missing full job ' + key);
  const reports = [
    'lint',
    'security',
    'advisories',
    'functional',
    'lighthouse',
    'motion',
    'captures',
    'hosted',
  ];
  if (sourceVariant.id === 'color') reports.push('color-functional');
  for (const kind of reports)
    assert.ok(
      gate.checkedReports.some((x) => x.kind === kind),
      'missing full report ' + kind
    );
  return true;
}
function readPackage(dir, expected = {}) {
  const record = JSON.parse(fs.readFileSync(path.join(dir, 'staging-package.json')));
  pkg.verify(dir, record, expected);
  return record;
}
function sameBytes(actual, expected, file) {
  try {
    assert.equal(actual, expected, 'wrong served bytes ' + file);
  } catch (error) {
    error.code = 'ALIAS_BYTES_PENDING';
    pendingResponses.add(error);
    throw error;
  }
}
function available(status, file) {
  try {
    assert.equal(status, 200, file);
  } catch (error) {
    if (status === 404) {
      error.code = 'ALIAS_FILE_PENDING';
      pendingResponses.add(error);
    }
    throw error;
  }
}
function httpObservation(file, result, expected) {
  return {
    file,
    url: result.url,
    status: result.response.status,
    redirects: result.redirects,
    sha256: digest(result.bytes),
    expectedSha256: expected,
    headers: Object.fromEntries(
      ['x-robots-tag', 'x-content-type-options', 'cache-control', 'content-type'].map((key) => [
        key,
        result.response.headers.get(key),
      ])
    ),
  };
}
async function quickHttp(base, record, fetcher = fetch, observation) {
  const runtime = record.source.components.engine;
  const identity = variant(record.source);
  const names = [
    'index.html',
    'research.html',
    'writing.html',
    'talks.html',
    'credits.html',
    'site-revision.json',
    '_staging/revision.json',
    ...['space.js', 'navigation.js', 'styles.css'].map((x) => 'runtime/' + runtime + '/' + x),
    ...(record.hostPolicy === pkg.hostPolicies.snapshotProxy
      ? Object.keys(record.source.files).filter((file) => file.startsWith('snapshots/'))
      : []),
    ...Object.keys(record.source.files).filter(
      (file) =>
        /^(?:articles|article-media|article-snapshots)\//.test(file) ||
        file === 'publication-index.json'
    ),
  ];
  const work = names.map(async (file) => {
    try {
      const result = await hosted.request(base + '/' + file, base, fetcher);
      if (observation)
        observation.rows.push(httpObservation(file, result, record.files[file].sha256));
      available(result.response.status, file);
      if (record.hostPolicy === pkg.hostPolicies.snapshotProxy && file.startsWith('snapshots/'))
        assert.equal(result.redirects, 0, 'immutable snapshot proxy redirected ' + file);
      hosted.responseHeaders(
        result.response.headers,
        require('../site/snapshot.cjs').immutable(file)
      );
      assertContentType(file, result.response.headers.get('content-type'));
      sameBytes(digest(result.bytes), record.files[file].sha256, file);
      return { file, sha256: digest(result.bytes), status: 200, redirects: result.redirects };
    } catch (error) {
      if (observation) observation.failed(error, file);
      throw error;
    }
  });
  let rows;
  try {
    rows = await Promise.all(work);
  } catch (error) {
    if (observation) {
      await Promise.allSettled(work);
      throw observation.fatal || error;
    }
    throw error;
  }
  const root = await hosted.request(base + '/', base, fetcher);
  if (observation)
    observation.rows.push(httpObservation('/', root, record.files['index.html'].sha256));
  available(root.response.status, '/');
  hosted.responseHeaders(root.response.headers);
  assertContentType('index.html', root.response.headers.get('content-type'));
  sameBytes(digest(root.bytes), record.files['index.html'].sha256, '/');
  const missing = await hosted.request(
    base + '/__pr_preview_missing_' + record.source.sourceCommit,
    base,
    fetcher
  );
  if (observation)
    observation.rows.push(httpObservation('404.html', missing, record.files['404.html'].sha256));
  assert.equal(missing.response.status, 404);
  hosted.responseHeaders(missing.response.headers);
  assertContentType('404.html', missing.response.headers.get('content-type'));
  sameBytes(digest(missing.bytes), record.files['404.html'].sha256, '404.html');
  return {
    rows,
    root: true,
    actual404: true,
    noindex: true,
    sourceCommit: record.source.sourceCommit,
    publicDigest: record.source.artifactDigest,
    variant: identity,
  };
}
async function readyHttp(base, record, fetcher = fetch, options = {}) {
  const deadlineMs = options.deadlineMs ?? 60000,
    pollMs = options.pollMs ?? 2000;
  assert.ok(Number.isInteger(deadlineMs) && deadlineMs > 0 && deadlineMs <= 60000);
  assert.ok(Number.isInteger(pollMs) && pollMs > 0 && pollMs <= 2000);
  const clock = options.clock || (() => performance.now()),
    wait = options.wait || ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    retain = options.retain || (() => {});
  const started = clock(),
    deadline = started + deadlineMs;
  const result = {
    schema: 1,
    kind: 'pr-preview-http',
    pass: false,
    origin: base,
    sourceCommit: record.source.sourceCommit,
    publicDigest: record.source.artifactDigest,
    packageDigest: record.packageDigest,
    readiness: { deadlineMs, pollMs, requestTimeoutMs: 20000, attempts: [] },
  };
  const expired = () =>
    Object.assign(Error('staging alias did not converge within ' + deadlineMs + 'ms'), {
      code: 'ALIAS_READINESS_DEADLINE',
    });
  const save = () => {
    result.readiness.elapsedMs = Math.max(0, clock() - started);
    retain(structuredClone(result));
  };
  save();
  while (
    clock() < deadline &&
    result.readiness.attempts.length < Math.ceil(deadlineMs / pollMs) + 1
  ) {
    const abort = new AbortController(),
      began = clock(),
      startedAt = new Date().toISOString(),
      observed = { rows: [], errors: [] };
    const observation = {
      rows: observed.rows,
      failed(error, file) {
        observed.errors.push({ file, message: error.message, code: error.code || null });
        if (!pendingResponses.has(error) && !observation.fatal) {
          observation.fatal = error;
          abort.abort(error);
        }
      },
    };
    const boundedFetcher = (url, init) => {
      abort.signal.throwIfAborted();
      if (clock() >= deadline) throw expired();
      return fetcher(url, { ...init, signal: AbortSignal.any([init.signal, abort.signal]) });
    };
    let timer, error, value;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(
        () => {
          const e = expired();
          abort.abort(e);
          reject(e);
        },
        Math.max(1, deadline - clock())
      );
    });
    try {
      value = await Promise.race([
        (async () => {
          // Wait for this edition before requesting its new immutable runtime paths.
          const file = '_staging/revision.json',
            revision = await hosted.request(base + '/' + file, base, boundedFetcher);
          observed.revision = httpObservation(file, revision, record.files[file].sha256);
          available(revision.response.status, file);
          hosted.responseHeaders(revision.response.headers);
          sameBytes(digest(revision.bytes), record.files[file].sha256, file);
          abort.signal.throwIfAborted();
          if (clock() >= deadline) throw expired();
          return quickHttp(base, record, boundedFetcher, observation);
        })(),
        timeout,
      ]);
      if (clock() >= deadline) throw expired();
    } catch (e) {
      error = e;
      abort.abort(e);
    } finally {
      clearTimeout(timer);
    }
    const attempt = {
      number: result.readiness.attempts.length + 1,
      startedAt,
      elapsedMs: Math.max(0, clock() - began),
      pass: !error,
      ...structuredClone(observed),
    };
    if (error)
      Object.assign(attempt, {
        error: error.message,
        code: error.code || null,
        retryable: pendingResponses.has(error),
      });
    result.readiness.attempts.push(attempt);
    if (!error) {
      Object.assign(result, value, { pass: true });
      delete result.error;
      save();
      return result;
    }
    result.error = error.message;
    save();
    if (!pendingResponses.has(error)) {
      if (error.code === 'ALIAS_READINESS_DEADLINE') {
        result.readiness.deadlineExceeded = true;
        save();
      }
      return result;
    }
    const remaining = deadline - clock();
    if (remaining <= 0) break;
    await wait(Math.min(pollMs, remaining));
  }
  result.error = expired().message;
  result.readiness.deadlineExceeded = true;
  save();
  return result;
}
// Issue 221 AC04: PR staging (this workflow) and the main restage
// (site-main-restage.yml) share one staging alias and one recovery chain. The
// latest successful promote job of either workflow is the live package. A run
// still in progress counts once its promote job succeeded, because the alias
// lock is released before the run ends.
const mainWorkflow = '.github/workflows/site-main-restage.yml';
// Issue 221: recovery records GitHub deleted while their package was still the
// live staging package (Re-run all jobs deletes the artifacts of a run's earlier
// attempts). Only an owner-merged change adds an entry. While an entry is the
// newest promotion, the next promotion has no automatic rollback, and
// priorStable binds the served revision to the entry's source and public digest.
const lostRecoveries = Object.freeze([
  Object.freeze({
    workflow: mainWorkflow,
    runId: '48755058427',
    attempt: '1',
    sourceCommit: '28856f02f2370aae8536454108d6f731721504a9',
    publicDigest: '0a0237bc8e7045b1fbd30583674a819781150b77fa2b993205f5321a4df4316d',
  }),
]);
function missingRecovery(workflowPath, run, attempt, finished, lost) {
  const entry = lost.find(
    (x) =>
      x.workflow === workflowPath && x.runId === String(run.id) && x.attempt === String(attempt)
  );
  if (entry) return { finished, lost: entry };
  return {
    finished,
    error: 'previous successful staging recovery expired; reconcile before promotion',
  };
}
const recoveryWorkflows = [workflow, mainWorkflow];
const recoveryEvents = {
  [workflow]: ['workflow_dispatch', 'issue_comment', 'workflow_run'],
  [mainWorkflow]: ['workflow_dispatch', 'workflow_run'],
};
function currentAttempt(context) {
  return positive(context.runAttempt ?? process.env.GITHUB_RUN_ATTEMPT ?? 1);
}
function successfulPromote(jobs, attempt) {
  return jobs.find(
    (job) =>
      job.name === 'promote' && job.conclusion === 'success' && Number(job.run_attempt) === attempt
  );
}
async function attemptJobs(github, context, run, attempt) {
  return github.paginate(github.rest.actions.listJobsForWorkflowRunAttempt, {
    ...context.repo,
    run_id: run.id,
    attempt_number: attempt,
    per_page: 100,
  });
}
// Issue 221: Re-run failed jobs relabels a reused successful promote with the
// new attempt, while its recovery artifact keeps the attempt that ran it. Walk
// back while the previous attempt has the same successful promote (identical
// start and end) and return the earliest such attempt.
async function promoteOrigin(github, context, run, promote, attempt) {
  let origin = attempt;
  for (let earlier = attempt - 1; earlier >= 1; earlier--) {
    const jobs = await attemptJobs(github, context, run, earlier);
    const same = jobs.find(
      (job) =>
        job.name === 'promote' &&
        job.conclusion === 'success' &&
        Boolean(job.started_at) &&
        Boolean(job.completed_at) &&
        job.started_at === promote.started_at &&
        job.completed_at === promote.completed_at
    );
    if (!same) break;
    origin = earlier;
  }
  return origin;
}
// The newest attempt at or below top whose promote succeeded, with its jobs.
// The latest attempt of another run reads the latest job list.
async function newestPromote(github, context, run, top, latestListed) {
  for (let attempt = top; attempt >= 1; attempt--) {
    const jobs =
      latestListed && attempt === positive(run.run_attempt)
        ? await github.paginate(github.rest.actions.listJobsForWorkflowRun, {
            ...context.repo,
            run_id: run.id,
            filter: 'latest',
            per_page: 100,
          })
        : await attemptJobs(github, context, run, attempt);
    const promote = successfulPromote(jobs, attempt);
    if (promote) return { jobs, promote, attempt };
  }
  return null;
}
async function latestRecovery(github, context, path, lost) {
  const runs = await github.paginate(github.rest.actions.listWorkflowRuns, {
    ...context.repo,
    workflow_id: path.split('/').pop(),
    branch: 'main',
    per_page: 100,
  });
  for (const run of runs) {
    if (!recoveryEvents[path].includes(run.event)) continue;
    // Issue 221: the newest successful promote of a run can belong to an
    // earlier attempt (a later attempt failed or is running), and this run's
    // own earlier attempts can hold the live package. The current attempt
    // itself never counts.
    const self = String(run.id) === String(context.runId);
    const latestAttempt = positive(run.run_attempt);
    const top = self ? Math.min(latestAttempt, currentAttempt(context) - 1) : latestAttempt;
    if (top < 1) continue;
    assert.equal(run.path, path);
    assert.equal(run.head_branch, 'main');
    sha(run.head_sha);
    // Ordinary PR comments and disabled staging requests can finish successfully
    // without promotion; they never replace the last accepted recovery record.
    const newest = await newestPromote(github, context, run, top, !self);
    if (!newest) continue;
    const { jobs, promote } = newest;
    let { attempt } = newest;
    const finished = Date.parse(promote.completed_at || '') || 0;
    const mirrorRecovery = jobs.find((job) => job.name === 'mirror-recovery');
    if (mirrorRecovery && mirrorRecovery.conclusion !== 'skipped') {
      if (mirrorRecovery.conclusion !== 'success')
        return { finished, error: 'failed mirror recovery requires reconciliation' };
      continue;
    }
    const artifacts = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, {
      ...context.repo,
      run_id: run.id,
    });
    const named = (value) =>
      artifacts.find(
        (x) => x.name === 'site-staging-recovery-' + run.id + '-' + value && !x.expired
      );
    // Resolve the attempt that actually ran promote first, so an artifact a
    // re-run job uploaded under the reusing attempt's name cannot shadow it.
    attempt = await promoteOrigin(github, context, run, promote, attempt);
    const state = named(attempt);
    // Issue 221 AC04: an expired record blocks only if it is the newest promotion
    // of both writers; findRecovery decides after comparing them. An owner-listed
    // lost record is reported as such instead.
    if (!state) return missingRecovery(path, run, attempt, finished, lost);
    return {
      found: {
        runId: String(run.id),
        attempt: String(attempt),
        controller: run.head_sha,
        stateId: String(state.id),
        workflow: path,
      },
      finished,
    };
  }
  return null;
}
async function findRecovery(github, context, lost = lostRecoveries) {
  let best = null;
  for (const path of recoveryWorkflows) {
    const candidate = await latestRecovery(github, context, path, lost);
    if (candidate && (!best || candidate.finished > best.finished)) best = candidate;
  }
  // Only the newest promotion across both writers is the live package; an
  // obsolete writer's expired or unreconciled history does not block staging.
  assert.ok(!best?.error, best?.error);
  // A lost record has nothing to restore: no stateId, so the workflow skips the
  // rollback steps, and priorStable checks the served revision against the entry.
  if (best?.lost) return { lostRecovery: best.lost.runId + '-' + best.lost.attempt };
  return best ? best.found : null;
}
function recoveryState(state, previous) {
  assert.equal(state.schema, 1);
  assert.equal(state.kind, 'ci-staging-recovery');
  assert.equal(state.project, project);
  assert.ok(recoveryWorkflows.includes(state.workflow), 'unknown recovery workflow');
  // The record must come from the workflow it was found in (older callers pass none).
  if (previous.workflow) assert.equal(state.workflow, previous.workflow);
  assert.equal(state.runId, previous.runId);
  assert.equal(state.attempt, previous.attempt);
  assert.equal(state.controller, previous.controller);
  sha(state.sourceCommit);
  assert.match(state.publicDigest, /^[a-f0-9]{64}$/);
  assert.match(state.packageDigest, /^[a-f0-9]{64}$/);
  assert.match(state.packageUploadDigest, /^(?:sha256:)?[a-f0-9]{64}$/);
  positive(state.packageArtifactId);
  packageAttempt(state);
  return true;
}
function packageAttempt(state) {
  const value = positive(state.packageAttempt === undefined ? state.attempt : state.packageAttempt);
  assert.ok(value <= positive(state.attempt), 'package producer attempt exceeds promotion attempt');
  return value;
}
function recoveryArtifact(state, previous, artifact) {
  recoveryState(state, previous);
  assert.equal(String(artifact.id), String(state.packageArtifactId));
  assert.equal(artifact.expired, false);
  assert.equal(artifact.workflow_run.id, Number(previous.runId));
  assert.equal(artifact.workflow_run.head_sha, previous.controller);
  assert.equal(
    artifact.name,
    'site-review-package-' + previous.runId + '-' + packageAttempt(state)
  );
  assert.equal(
    artifact.digest.replace(/^sha256:/, ''),
    state.packageUploadDigest.replace(/^sha256:/, '')
  );
  return true;
}
// The served revision equals an owner-listed lost record exactly.
function servedLost(result, lost) {
  if (result.response.status !== 200) return false;
  let current;
  try {
    current = JSON.parse(result.bytes);
  } catch {
    return false;
  }
  return lost.some(
    (x) => x.sourceCommit === current?.sourceCommit && x.publicDigest === current?.publicDigest
  );
}
async function priorStable(base, state, fetcher = fetch, lost = lostRecoveries) {
  let result;
  try {
    result = await hosted.request(base + '/_staging/revision.json', base, fetcher);
  } catch (error) {
    if (!state && error.cause?.code === 'ENOTFOUND') return { firstPromotion: true };
    throw error;
  }
  if (state) {
    assert.equal(result.response.status, 200, 'previous stable revision unavailable');
    const current = JSON.parse(result.bytes);
    assert.equal(current.sourceCommit, state.sourceCommit);
    assert.equal(
      current.publicDigest,
      state.publicDigest,
      'stable differs from retained CI recovery'
    );
    return { firstPromotion: false };
  }
  // Without a record, the alias may serve only the exact revision of a listed lost
  // record or nothing at all. The prior command sees only whether a record file
  // exists, not which entry findRecovery reported; with one entry, and its run
  // still listed by GitHub, a missing file with that revision served means that
  // entry was the newest promotion.
  if (servedLost(result, lost)) return { firstPromotion: false, lostRecovery: true };
  assert.equal(result.response.status, 404, 'untracked staging alias; reconcile before promotion');
  const root = await hosted.request(base + '/', base, fetcher);
  assert.equal(root.response.status, 404, 'untracked site already serves the staging alias');
  return { firstPromotion: true };
}
function commentBody(state) {
  const lines = [marker, '### Site review'];
  for (const [key, label] of [
    ['preview', 'PR preview'],
    ['staging', 'Staging'],
  ]) {
    const entry = state[key];
    if (!entry) continue;
    lines.push('', `**${label}** · source \`${entry.source}\``, entry.status);
    if (entry.alias)
      lines.push(
        `[${key === 'preview' ? 'Latest PR preview' : 'Verified staging'}](${entry.alias})`
      );
    if (entry.url) lines.push(`[Exact tested candidate](${entry.url})`);
    lines.push(`[GitHub Actions run](${entry.run})`);
  }
  lines.push(
    '',
    'Draft prototypes defer source/browser admission. Stable staging requires the exact-head admission and staging gate.',
    '<!-- site-review-state:' + JSON.stringify(state) + ' -->'
  );
  return lines.join('\n');
}
async function updateComment(github, context, entry) {
  const number = positive(process.env.REVIEW_PR),
    { data: pr } = await github.rest.pulls.get({ ...context.repo, pull_number: number });
  if (pr.head.sha !== entry.source || pr.state !== 'open') return;
  lease(pr, entry.source);
  const comments = await github.paginate(github.rest.issues.listComments, {
    ...context.repo,
    issue_number: number,
  });
  const old = comments.find(
    (x) => x.user?.login === 'github-actions[bot]' && x.body.includes(marker)
  );
  const state = old?.body.match(/<!-- site-review-state:(.*?) -->/)?.[1];
  const values = state ? JSON.parse(state) : {};
  values[process.env.REVIEW_MODE] = entry;
  const body = commentBody(values);
  if (old) await github.rest.issues.updateComment({ ...context.repo, comment_id: old.id, body });
  else await github.rest.issues.createComment({ ...context.repo, issue_number: number, body });
}
async function main() {
  const [mode, dir, url, out] = process.argv.slice(2),
    expected = pkg.expectedEnvironment();
  if (mode === 'rendition') {
    const identity = rendition(path.resolve(dir));
    if (process.env.GITHUB_OUTPUT)
      fs.appendFileSync(process.env.GITHUB_OUTPUT, 'variant=' + identity.id + '\n');
    console.log(JSON.stringify(identity));
    return;
  }
  if (mode === 'variant') {
    console.log(supportedRendition(dir ? path.resolve(dir) : undefined));
    return;
  }
  if (mode === 'verify') {
    variant(readPackage(dir, expected).source);
    return;
  }
  if (mode === 'gate') {
    fullGate(
      JSON.parse(fs.readFileSync(url)),
      readPackage(dir, expected),
      process.env.SITE_TEST_BASE_URL
    );
    return;
  }
  if (mode === 'recovery') {
    const state = JSON.parse(fs.readFileSync(url)),
      record = readPackage(dir);
    assert.equal(record.source.sourceCommit, state.sourceCommit);
    assert.equal(record.source.artifactDigest, state.publicDigest);
    assert.equal(record.packageDigest, state.packageDigest);
    return;
  }
  if (mode === 'prior') {
    const state = url && fs.existsSync(url) ? JSON.parse(fs.readFileSync(url)) : null;
    const prior = await priorStable(hosted.origin(dir, project, true), state);
    if (prior.lostRecovery)
      console.log(
        '::warning::Staging serves a lost recovery record; this promotion has no automatic rollback.'
      );
    return;
  }
  assert.ok(
    ['http', 'http-ready'].includes(mode),
    'usage: review-flow.cjs verify DIR | gate DIR GATE | recovery DIR STATE | prior URL [STATE] | http[-ready] DIR URL REPORT'
  );
  const record = readPackage(dir, expected),
    base = hosted.origin(url, project, process.env.SITE_STAGING_STABLE === 'true');
  if (mode === 'http-ready') {
    assert.equal(
      process.env.SITE_STAGING_STABLE,
      'true',
      'alias readiness is for post-deployment staging only'
    );
    const retain = (result) => {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
    };
    const result = await readyHttp(base, record, fetch, { retain });
    if (!result.pass) throw Error(result.error);
    return;
  }
  const result = { schema: 1, kind: 'pr-preview-http', pass: false, origin: base };
  try {
    Object.assign(result, await quickHttp(base, record));
    result.pass = true;
  } catch (error) {
    result.error = error.message;
    throw error;
  } finally {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
  }
}
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = {
  inMainHistory,
  controllerInHistory,
  repository,
  project,
  workflow,
  mainWorkflow,
  recoveryWorkflows,
  positive,
  stageComment,
  previewEvidence,
  controller,
  mainController,
  lease,
  resolve,
  configuration,
  variant,
  colorInputs,
  supportedRendition,
  rendition,
  fullGate,
  quickHttp,
  readyHttp,
  findRecovery,
  lostRecoveries,
  recoveryState,
  packageAttempt,
  recoveryArtifact,
  priorStable,
  commentBody,
  updateComment,
};
