'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const admission = require('../tools/quality/delivery-admission.cjs');
const issuing = require('../tools/quality/delivery-admission-issuer.cjs');
const base = 'a'.repeat(40),
  source = 'b'.repeat(40);
const stagePR = { number: 122, head: { sha: source } };
function targetArtifacts(id, main = base, head = source) {
  return [
    {
      id: id + 9000,
      name: ['change-stage-target', 122, head, main, id, 2].join('-'),
      digest: 'sha256:' + 'f'.repeat(64),
      workflow_run: { id, head_sha: main },
    },
  ];
}
function targetLog(id, main = base, head = source) {
  return {
    data:
      '2026-10-24T18:00:00Z change-stage-target-v1 ' +
      JSON.stringify({ pr: 122, source: head, base: main, run: id, attempt: 2 }) +
      '\n',
  };
}

function run(id = 20) {
  return {
    id,
    workflow_id: 9,
    path: '.github/workflows/site-color-review.yml',
    display_title: 'Site staging PR #122',
    run_attempt: 2,
    head_sha: base,
    head_branch: 'main',
    head_repository: { full_name: admission.repository },
    event: 'issue_comment',
    actor: { login: 'oborskyivitalii' },
    triggering_actor: { login: 'oborskyivitalii' },
    status: 'completed',
    conclusion: 'success',
    pull_requests: [{ number: 122 }],
  };
}
function job(name, id = 30, runId = 20) {
  return {
    name,
    id,
    run_id: runId,
    run_attempt: 2,
    status: 'completed',
    conclusion: 'success',
  };
}
function proof() {
  const r = run(),
    j = job('change-admission-receipt');
  j.steps = [{ name: admission.receiptStep, status: 'completed', conclusion: 'success' }];
  const artifact = {
    id: 40,
    name: admission.receiptName(122, source, base, 20, 2),
    expired: false,
    digest: 'sha256:' + 'c'.repeat(64),
    workflow_run: { id: 20, head_sha: base },
  };
  return { r, j, artifact, pr: { number: 122, head: { sha: source } } };
}
function snapshot() {
  return {
    state: 'eligible-snapshot',
    lane: 'repository',
    candidate: { commit: source },
    controller: { commit: base },
    policy: { digest: 'd'.repeat(64) },
    evidence: [{ run: 20, attempt: 2 }],
    authority: { merge: false },
    freshness: 'Observed snapshot only.',
  };
}
test('closed execution definitions reject no-op wrappers, changed modes and both rename endpoints', () => {
  const entry = { mode: '100644', object: base };
  const before = new Map([
    ['tools/quality/local.cjs', entry],
    ['README.md', entry],
  ]);
  assert.deepEqual(admission.definitions(before, before).changed, []);
  for (const file of [
    'tools/quality/local.cjs',
    'tests/guard.test.cjs',
    '.github/workflows/site-checks.yml',
    '.github/actions/run/action.yml',
    '.github/acceptance/issue-122.json',
    '.github/code-style.json',
    '.github/ri-ci-map.json',
    '.npmrc',
    'requirements-ci.txt',
    'eslint.config.cjs',
  ]) {
    const after = new Map(before);
    after.set(file, { ...entry, object: source });
    assert.ok(admission.definitions(before, after).changed.includes(file), file);
  }
  const renamed = new Map(before);
  renamed.delete('tools/quality/local.cjs');
  renamed.set('tools/quality/renamed.cjs', entry);
  assert.deepEqual(admission.definitions(before, renamed).changed, [
    'tools/quality/local.cjs',
    'tools/quality/renamed.cjs',
  ]);
  const mode = new Map(before);
  mode.set('tools/quality/local.cjs', { ...entry, mode: '100755' });
  assert.equal(admission.definitions(before, mode).changed.length, 1);
  const docs = new Map(before);
  docs.set('README.md', { ...entry, object: source });
  assert.deepEqual(admission.definitions(before, docs).changed, []);
  docs.set('site/link', { ...entry, mode: '120000' });
  assert.throws(() => admission.definitions(before, docs), /unsupported source mode/);
});
test('empty execution inventory is never trusted', () => {
  assert.throws(() => admission.definitions(new Map(), new Map()), /empty/);
});
test('required job accounting rejects incomplete, unsuccessful, foreign and mixed attempts', () => {
  assert.equal(admission.completeJobs(run(), [job('checks')], ['checks']).length, 1);
  const cases = [
    (r) => {
      r.status = 'in_progress';
    },
    (r) => {
      r.conclusion = 'failure';
    },
    (r, jobs) => {
      jobs.pop();
    },
    (r, jobs) => {
      jobs.push({ ...jobs[0], id: 31 });
    },
    (r, jobs) => {
      jobs.push({ ...jobs[0] });
    },
    (r, jobs) => {
      jobs[0].run_id = 21;
    },
    (r, jobs) => {
      jobs[0].run_attempt = 1;
    },
    ...['skipped', 'cancelled', 'neutral', 'failure', 'timed_out'].map((state) => (r, jobs) => {
      jobs[0].conclusion = state;
    }),
  ];
  for (const mutate of cases) {
    const r = run(),
      jobs = [job('checks')];
    mutate(r, jobs);
    assert.throws(() => admission.completeJobs(r, jobs, ['checks']));
  }
  assert.throws(() => admission.completeJobs(run(), [job('A')], ['A', 'B']), /missing/);
});
test('a copied receipt name cannot replace its successful independent producer and upload', () => {
  const { r, j, artifact, pr } = proof();
  assert.equal(admission.stageReceipt([artifact], r, [j], pr, base).id, 40);
  for (const mutate of [
    (a) => {
      a.name = a.name.replace(source, 'd'.repeat(40));
    },
    (a) => {
      a.expired = true;
    },
    (a) => {
      a.digest = null;
    },
    (a) => {
      a.workflow_run.id += 1;
    },
    (a) => {
      a.workflow_run.head_sha = source;
    },
    (a, item) => {
      item.steps = [];
    },
    (a, item) => {
      item.steps[0].conclusion = 'failure';
    },
    (a, item) => {
      item.steps.push({ ...item.steps[0] });
    },
  ]) {
    const p = proof();
    mutate(p.artifact, p.j);
    assert.throws(() => admission.stageReceipt([p.artifact], p.r, [p.j], p.pr, base));
  }
  assert.throws(
    () => admission.stageReceipt([artifact, { ...artifact, id: 41 }], r, [j], pr, base),
    /ambiguous/
  );
  assert.throws(
    () => admission.stageReceipt([artifact], { ...r, run_attempt: 3 }, [j], pr, base),
    /missing/
  );
  // Collision cannot become accepted by ignoring the producer's failed upload.
  const failed = { ...r, conclusion: 'failure' };
  assert.throws(() => admission.completeJobs(failed, [j], ['change-admission-receipt']), /failed/);
});
test('pagination is complete, bounded and rejects duplicates or truncated results', async () => {
  const rows = Array.from({ length: 101 }, (_, i) => ({ id: i + 1 }));
  const calls = [];
  const method = async ({ page, per_page }) => {
    calls.push(page);
    assert.equal(per_page, 100);
    return {
      data: {
        jobs: rows.slice((page - 1) * 100, page * 100),
        total_count: rows.length,
      },
    };
  };
  assert.equal((await admission.pages(method, {}, 'jobs')).length, 101);
  assert.deepEqual(calls, [1, 2]);
  for (const data of [
    { jobs: [], total_count: 1 },
    { jobs: rows, total_count: 1001 },
    { jobs: [{ id: 1 }, { id: 1 }], total_count: 2 },
    { jobs: [], total_count: undefined },
  ]) {
    await assert.rejects(admission.pages(async () => ({ data }), {}, 'jobs'));
  }
});
test('selected source evidence uses workflow identity and exact attempt endpoint', async () => {
  const r = {
    ...run(),
    workflow_id: 9,
    path: '.github/workflows/site-checks.yml',
    head_sha: source,
    event: 'pull_request',
  };
  const args = [];
  const github = {
    rest: {
      actions: {
        getWorkflow: async () => ({ data: { id: 9, path: r.path } }),
        listWorkflowRuns: async () => ({
          data: { workflow_runs: [r], total_count: 1 },
        }),
        listJobsForWorkflowRunAttempt: async (input) => {
          args.push(input);
          return { data: { jobs: [job('checks')], total_count: 1 } };
        },
      },
    },
  };
  const pr = { number: 122, head: { sha: source } };
  const collect = () => admission.selectedRun(github, {}, pr, 'site-checks.yml', ['checks']);
  assert.equal((await collect()).attempt, 2);
  assert.equal(args[0].attempt_number, 2);
  for (const [key, value] of [
    ['event', 'push'],
    ['head_sha', base],
    ['workflow_id', 99],
    ['path', '.github/workflows/forged.yml'],
  ]) {
    const previous = r[key];
    r[key] = value;
    await assert.rejects(collect());
    r[key] = previous;
  }
  r.run_attempt = 3;
  await assert.rejects(collect(), /mixed job attempts/);
});
test('latest genuine failed/running staging supersedes an older green; ordinary comments are ignored', async () => {
  const recent = run(21),
    old = run(20);
  let recentTarget = 'skipped',
    recentSource = source;
  const github = {
    rest: {
      actions: {
        listWorkflowRunArtifacts: async ({ run_id }) => ({
          data: {
            total_count: 1,
            artifacts: targetArtifacts(run_id, base, 'f'.repeat(40)),
          },
        }),
        downloadJobLogsForWorkflowRun: async ({ job_id }) =>
          targetLog(job_id - 10, base, job_id === 31 ? recentSource : source),
        getWorkflow: async () => ({ data: { id: 9, path: old.path } }),
        listWorkflowRuns: async () => ({
          data: { workflow_runs: [old, recent], total_count: 2 },
        }),
        listJobsForWorkflowRunAttempt: async ({ run_id }) => ({
          data: {
            total_count: 1,
            jobs: [
              {
                ...job('target', run_id + 10, run_id),
                conclusion: run_id === 21 ? recentTarget : 'success',
              },
            ],
          },
        }),
      },
    },
  };
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 20);
  recentTarget = 'success';
  recent.conclusion = 'failure';
  let selected = await admission.latestStage(github, {}, base, stagePR);
  assert.equal(selected.run.id, 21);
  assert.throws(() => admission.completeJobs(selected.run, selected.jobs, ['target']), /failed/);
  recent.status = 'in_progress';
  selected = await admission.latestStage(github, {}, base, stagePR);
  assert.equal(selected.run.id, 21);
  assert.throws(() => admission.completeJobs(selected.run, selected.jobs, ['target']), /running/);
  recent.display_title = 'Site staging PR #777';
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 20);
  recent.display_title = 'Site staging PR #122';
  recentSource = 'e'.repeat(40);
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 20);
});
test('observed head, policy and attempt changes invalidate publication', () => {
  const before = snapshot();
  admission.sameSnapshot(before, snapshot());
  for (const mutate of [
    (r) => {
      r.candidate.commit = base;
    },
    (r) => {
      r.policy.digest = 'e'.repeat(64);
    },
    (r) => {
      r.evidence[0].attempt = 3;
    },
    (r) => {
      r.state = 'blocked';
    },
  ]) {
    const after = snapshot();
    mutate(after);
    assert.throws(() => admission.sameSnapshot(before, after));
  }
});
test('cancelled skipped targets and dispatch skips cannot reuse older green staging', async () => {
  const recent = run(21),
    old = run(20);
  const jobs = [{ ...job('target', 31, 21), conclusion: 'skipped' }];
  const github = {
    rest: {
      actions: {
        listWorkflowRunArtifacts: async ({ run_id }) => ({
          data: { total_count: 1, artifacts: targetArtifacts(run_id) },
        }),
        downloadJobLogsForWorkflowRun: async ({ job_id }) => targetLog(job_id - 10),
        getWorkflow: async () => ({ data: { id: 9, path: old.path } }),
        listWorkflowRuns: async () => ({
          data: { workflow_runs: [old, recent], total_count: 2 },
        }),
        listJobsForWorkflowRunAttempt: async ({ run_id }) => ({
          data: {
            jobs: run_id === 21 ? jobs : [job('target')],
            total_count: run_id === 21 ? jobs.length : 1,
          },
        }),
      },
    },
  };
  for (const event of ['issue_comment', 'workflow_dispatch']) {
    for (const conclusion of ['cancelled', 'failure']) {
      Object.assign(recent, { event, conclusion });
      const selected = await admission.latestStage(github, {}, base, stagePR);
      assert.equal(selected.run.id, 21, event + '/' + conclusion);
      assert.throws(() => admission.completeJobs(selected.run, selected.jobs, ['target']));
    }
  }
  Object.assign(recent, { event: 'workflow_dispatch', conclusion: 'success' });
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 21);
  Object.assign(recent, { event: 'issue_comment', conclusion: 'success' });
  jobs.push(job('ambiguous executed branch', 32, 21));
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 21);
  jobs.pop();
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 20);
  // Issue 221 AC02: a declined automatic run (no begin-admission work) is not
  // an attempt and keeps the older selection; a started one supersedes it.
  Object.assign(recent, { event: 'workflow_run', conclusion: 'success' });
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 20);
  jobs.push({ ...job('begin-admission', 33, 21), conclusion: 'skipped' });
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 20);
  jobs[jobs.length - 1].conclusion = 'failure';
  Object.assign(recent, { conclusion: 'failure' });
  assert.equal((await admission.latestStage(github, {}, base, stagePR)).run.id, 21);
});
test('authentication revokes minted tokens after readback request or scope validation fails', async () => {
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  for (const failure of ['http', 'scope', 'revocation-unreachable']) {
    const calls = [];
    const request = async (url, input) => {
      calls.push({ url, method: input.method });
      if (input.method === 'DELETE') {
        if (failure === 'revocation-unreachable') throw Error('network unavailable');
        return { ok: true, status: 204 };
      }
      const data = url.endsWith('/app')
        ? { id: 50 }
        : url.endsWith('/app/installations/60')
          ? {
              app_id: 50,
              account: { login: 'oborskyivitalii' },
              repository_selection: 'selected',
              permissions: {
                checks: 'write',
                statuses: 'write',
                metadata: 'read',
              },
            }
          : url.endsWith('/access_tokens')
            ? { token: 'synthetic-token' }
            : { total_count: 2, repositories: [] };
      return {
        ok: !(failure === 'http' && url.endsWith('/installation/repositories')),
        status: failure === 'http' && url.endsWith('/installation/repositories') ? 503 : 200,
        json: async () => data,
      };
    };
    await assert.rejects(
      issuing.authenticate({ app: 50, installation: 60, privateKey }, 70, request),
      failure === 'http' ? /HTTP 503/ : /repository-scoped/
    );
    assert.equal(calls.at(-1).method, 'DELETE');
    assert.equal(calls.at(-1).url, 'https://api.github.com/installation/token');
  }
});
test('diagnostic retention failure cannot prevent terminal failure publication', async () => {
  const previous = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '2';
  try {
    for (const missingEvidence of [true, false]) {
      const issuer = fakeIssuer();
      await assert.rejects(
        issuing.publish(
          issuer,
          { runId: 90, sha: base },
          122,
          source,
          async () => {
            if (missingEvidence) throw Error('required evidence missing');
            return snapshot();
          },
          async () => {
            throw Error('report disk unavailable');
          }
        ),
        missingEvidence ? /required evidence missing/ : /report disk unavailable/
      );
      assert.equal(issuer.writes[0].status, 'in_progress');
      assert.equal(issuer.writes.at(-1).status, 'completed');
      assert.equal(issuer.writes.at(-1).conclusion, 'failure');
      assert.ok(!issuer.writes.some((item) => item.conclusion === 'success'));
    }
  } finally {
    if (previous === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = previous;
  }
});
test('missing or disabled configuration never falls back to the Actions issuer', () => {
  assert.equal(issuing.configuration({}), null);
  assert.equal(issuing.configuration({ CHANGE_ADMISSION_ENABLED: 'false' }), null);
  assert.throws(() => issuing.configuration({ CHANGE_ADMISSION_ENABLED: 'true' }));
});
test('App JWT uses the configured RSA identity and bounded lifetime', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const token = issuing.jwt({ app: 50, privateKey }, 1000);
  const [header, payload, signature] = token.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(payload, 'base64url')), {
    iat: 940,
    exp: 1300,
    iss: '50',
  });
  assert.equal(
    crypto.verify(
      'RSA-SHA256',
      Buffer.from(header + '.' + payload),
      publicKey,
      Buffer.from(signature, 'base64url')
    ),
    true
  );
});
test('App authentication scopes token and rejects unexpected issuer or installation permissions', async () => {
  const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const config = { app: 50, installation: 60, privateKey };
  const calls = [];
  const installation = {
    app_id: 50,
    account: { login: 'oborskyivitalii' },
    repository_selection: 'selected',
    permissions: { checks: 'write', statuses: 'write', metadata: 'read' },
  };
  const request = async (url, input) => {
    calls.push({ url, input });
    const data = url.endsWith('/app')
      ? { id: 50 }
      : url.endsWith('/app/installations/60')
        ? installation
        : url.endsWith('/access_tokens')
          ? { token: 'synthetic-token' }
          : {
              total_count: 1,
              repositories: [{ id: 70, full_name: admission.repository }],
            };
    return { ok: true, status: 200, json: async () => data };
  };
  assert.equal((await issuing.authenticate(config, 70, request)).app, 50);
  assert.deepEqual(JSON.parse(calls[2].input.body), {
    repository_ids: [70],
    permissions: { checks: 'write', statuses: 'write' },
  });
  installation.permissions.contents = 'write';
  await assert.rejects(issuing.authenticate(config, 70, request), /unexpected App permission/);
});
function fakeIssuer() {
  const writes = [];
  let record;
  return {
    writes,
    app: 50,
    create: async (body) => {
      record = { ...body, id: 80, app: { id: 50 } };
      writes.push(body);
      return record;
    },
    get: async () => record,
    update: async (id, body) => {
      assert.equal(id, 80);
      writes.push(body);
      return body;
    },
  };
}
test('admission starts from completed owner PR workflows; dispatch stays an owner retry', async () => {
  const context = {
    repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' },
    ref: 'refs/heads/main',
    sha: base,
    eventName: 'workflow_dispatch',
    actor: 'oborskyivitalii',
    payload: { inputs: { pr_number: '79' } },
  };
  const author = { login: 'oborskyivitalii' };
  const head = { sha: source, repo: { full_name: admission.repository } };
  const github = {
    rest: {
      pulls: {
        list: () => assert.fail('must not list other PRs'),
        get: async ({ pull_number }) => ({
          data: {
            number: pull_number,
            user: author,
            head,
          },
        }),
      },
    },
  };
  assert.deepEqual(await admission.targets(github, context), [79]);
  for (const eventName of ['push', 'issue_comment'])
    await assert.rejects(admission.targets(github, { ...context, eventName }), /workflow_run/);
  await assert.rejects(
    admission.targets(github, { ...context, actor: 'other-owner' }),
    /only owner/
  );
  await assert.rejects(
    admission.targets(github, { ...context, ref: 'refs/heads/candidate' }),
    /main/
  );
  await assert.rejects(
    admission.targets(github, {
      ...context,
      payload: { inputs: { pr_number: '79,117' } },
    })
  );
  const pullRequest = (number, headSha = source, repo = admission.repository) => ({
    number,
    head: { sha: headSha },
    // The real workflow_run payload has no full_name in its repository objects.
    base: {
      repo: {
        id: repo === admission.repository ? 7 : 8,
        name: repo.split('/')[1],
        url: 'https://api.github.com/repos/' + repo,
      },
    },
  });
  const automatic = (workflowRun) => ({
    ...context,
    eventName: 'workflow_run',
    actor: 'any-writer',
    payload: {
      repository: { id: 7, full_name: admission.repository },
      workflow_run: {
        event: 'pull_request',
        head_sha: source,
        head_repository: { full_name: admission.repository },
        pull_requests: [pullRequest(79)],
        ...workflowRun,
      },
    },
  });
  assert.deepEqual(await admission.targets(github, automatic({})), [79]);
  await assert.rejects(admission.targets(github, automatic({ event: 'push' })), /pull_request/);
  await assert.rejects(
    admission.targets(github, automatic({ head_repository: { full_name: 'fork/repo' } })),
    /foreign/
  );
  await assert.rejects(
    admission.targets(github, automatic({ pull_requests: [pullRequest(79, base)] })),
    /exactly one/
  );
  await assert.rejects(
    admission.targets(github, automatic({ pull_requests: [pullRequest(79), pullRequest(80)] })),
    /exactly one/
  );
  // A PR whose base is another repository is never selected, by id or by URL.
  await assert.rejects(
    admission.targets(github, automatic({ pull_requests: [pullRequest(79, source, 'fork/repo')] })),
    /exactly one/
  );
  const urlOnly = pullRequest(79);
  delete urlOnly.base.repo.id;
  assert.deepEqual(await admission.targets(github, automatic({ pull_requests: [urlOnly] })), [79]);
  const idOnly = pullRequest(79);
  delete idOnly.base.repo.url;
  assert.deepEqual(await admission.targets(github, automatic({ pull_requests: [idOnly] })), [79]);
  // A superseded head is not evaluated; the newer head's workflows start it.
  head.sha = 'c'.repeat(40);
  await assert.rejects(admission.targets(github, automatic({})), /stale workflow head/);
  head.sha = source;
  // A completed main-owned staging run names its PR in the display title.
  const staging = (overrides) =>
    automatic({
      event: 'issue_comment',
      head_branch: 'main',
      head_sha: base,
      path: '.github/workflows/site-color-review.yml',
      pull_requests: [],
      display_title: 'Site staging PR #79',
      triggering_actor: { login: 'oborskyivitalii' },
      conclusion: 'success',
      ...overrides,
    });
  assert.deepEqual(await admission.targets(github, staging({})), [79]);
  assert.deepEqual(await admission.targets(github, staging({ event: 'workflow_dispatch' })), [79]);
  // Issue 221 AC02: an automatic staging run admits only when it was an attempt.
  let automaticJobs = [{ id: 61, name: 'auto', status: 'completed', conclusion: 'success' }];
  github.rest.actions = {
    ...github.rest.actions,
    listJobsForWorkflowRunAttempt: async () => ({
      data: { jobs: automaticJobs, total_count: automaticJobs.length },
    }),
  };
  const automaticStage = staging({ event: 'workflow_run', id: 501, run_attempt: 1 });
  await assert.rejects(admission.targets(github, automaticStage), /declined automatic staging run/);
  automaticJobs = [{ id: 62, name: 'begin-admission', status: 'completed', conclusion: 'skipped' }];
  await assert.rejects(admission.targets(github, automaticStage), /declined automatic staging run/);
  automaticJobs = [{ id: 63, name: 'begin-admission', status: 'completed', conclusion: 'success' }];
  assert.deepEqual(await admission.targets(github, automaticStage), [79]);
  await assert.rejects(
    admission.targets(github, staging({ head_branch: 'candidate' })),
    /main-owned/
  );
  // Bot or contributor comments and skipped runs start no admission.
  await assert.rejects(
    admission.targets(github, staging({ triggering_actor: { login: 'linear-code[bot]' } })),
    /not an owner attempt/
  );
  await assert.rejects(
    admission.targets(github, staging({ conclusion: 'skipped' })),
    /not an owner attempt/
  );
  await assert.rejects(
    admission.targets(github, staging({ path: '.github/workflows/site-checks.yml' })),
    /main-owned/
  );
  await assert.rejects(
    admission.targets(github, staging({ display_title: 'Site staging PR #79 extra' })),
    /exactly one/
  );
  author.login = 'contributor';
  await assert.rejects(admission.targets(github, automatic({})), /owner PRs only/);
  const workflow = fs.readFileSync(
    path.join(__dirname, '../.github/workflows/change-admission.yml'),
    'utf8'
  );
  const triggers = workflow.match(/^on:\n([\s\S]*?)^permissions:/m)[1];
  assert.deepEqual(
    [...triggers.matchAll(/^ {2}([a-z_]+):$/gm)].map((match) => match[1]),
    ['workflow_run', 'workflow_dispatch']
  );
  assert.doesNotMatch(workflow, /reviewed_sha|guide_reviewed_sha|guide_review_evidence/);
});
test('ordinary evidence refusals keep a failed App check while controller and storage faults reject', async () => {
  const previous = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '2';
  try {
    const refusals = [
      () =>
        admission.completeJobs(
          { ...run(), status: 'in_progress', conclusion: null },
          [],
          ['checks']
        ),
      () => admission.completeJobs(run(), [], ['checks']),
      () =>
        admission.completeJobs(run(), [{ ...job('checks'), conclusion: 'failure' }], ['checks']),
      () => ({ ...snapshot(), state: 'blocked', blockers: ['Draft-deferred'] }),
    ];
    for (const evaluate of refusals) {
      const issuer = fakeIssuer(),
        reports = [];
      const result = await issuing.publish(
        issuer,
        { runId: 90, sha: base },
        122,
        source,
        async () => evaluate(),
        async (report) => reports.push(report)
      );
      assert.equal(result.conclusion, 'failure');
      assert.match(result.output.summary, /Next:/);
      assert.equal(reports[0].candidate.commit, source);
      assert.ok(!issuer.writes.some((item) => item.conclusion === 'success'));
    }
    for (const evaluate of [
      () => {
        throw Error('API unavailable');
      },
      () => admission.completeJobs(run(), [{ ...job('checks'), run_id: 99 }], ['checks']),
      () => admission.completeJobs({ ...run(), status: 'unexpected' }, [], ['checks']),
      () => ({ ...snapshot(), candidate: { commit: 'not-a-sha' } }),
    ]) {
      const issuer = fakeIssuer();
      await assert.rejects(
        issuing.publish(
          issuer,
          { runId: 90, sha: base },
          122,
          source,
          async () => evaluate(),
          async () => {}
        )
      );
      assert.equal(issuer.writes.at(-1).conclusion, 'failure');
      assert.equal(issuer.writes.at(-1).output.title, 'Admission controller failed');
    }
    for (const field of ['candidate', 'controller']) {
      const issuer = fakeIssuer();
      let reads = 0;
      await assert.rejects(
        issuing.publish(
          issuer,
          { runId: 90, sha: base },
          122,
          source,
          async () => {
            const report = snapshot();
            if (++reads === 2) report[field].commit = 'not-a-sha';
            return report;
          },
          async () => {}
        )
      );
      assert.equal(issuer.writes.at(-1).output.title, 'Admission controller failed');
      assert.ok(!issuer.writes.some((item) => item.conclusion === 'success'));
    }
    const issuer = fakeIssuer();
    await assert.rejects(
      issuing.publish(
        issuer,
        { runId: 90, sha: base },
        122,
        source,
        async () => admission.completeJobs(run(), [], ['checks']),
        async () => {
          throw Error('report disk unavailable');
        }
      ),
      /report disk unavailable/
    );
    assert.equal(issuer.writes.at(-1).conclusion, 'failure');
  } finally {
    if (previous === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = previous;
  }
});
test('a head moved after selection refuses the originally bound check instead of following it', async () => {
  const previous = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '2';
  try {
    const issuer = fakeIssuer(),
      reports = [];
    const moved = snapshot();
    moved.candidate.commit = 'c'.repeat(40);
    const result = await issuing.publish(
      issuer,
      { runId: 90, sha: base },
      122,
      source,
      async () => moved,
      async (report) => reports.push(report)
    );
    assert.equal(result.conclusion, 'failure');
    assert.equal(issuer.writes[0].head_sha, source);
    assert.equal(reports[0].candidate.commit, source);
    assert.match(reports[0].error, /head moved/);
    assert.ok(!issuer.writes.some((item) => item.conclusion === 'success'));
  } finally {
    if (previous === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = previous;
  }
});
test('issue 221: a blocked publish keeps the route decision and lane in the retained record', async () => {
  const previous = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '2';
  const output = { row: 2, status: 'failed', base: {}, head: {} };
  try {
    // A block thrown by collect after selection carries its route.
    const thrown = new admission.AdmissionBlocked('staging evidence missing', 'Stage the head.');
    thrown.route = { output, stagingInapplicable: false, lane: 'current-full-route' };
    // A head move is found in publish itself, after a snapshot with a route.
    const moved = { ...snapshot(), output, stagingInapplicable: false, lane: 'repository' };
    moved.candidate = { commit: 'c'.repeat(40) };
    for (const [evaluate, lane] of [
      [
        async () => {
          throw thrown;
        },
        'current-full-route',
      ],
      [async () => moved, 'repository'],
    ]) {
      const issuer = fakeIssuer(),
        reports = [];
      const result = await issuing.publish(
        issuer,
        { runId: 90, sha: base },
        122,
        source,
        evaluate,
        async (report) => reports.push(report)
      );
      assert.equal(result.conclusion, 'failure');
      assert.equal(reports[0].state, 'blocked');
      assert.equal(reports[0].output.row, 2);
      assert.equal(reports[0].lane, lane);
      assert.match(admission.stagingDecision(reports[0]), /^Site staging: required/);
    }
  } finally {
    if (previous === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = previous;
  }
});
test('dedicated publisher first revokes the head and only emits success for unchanged observed snapshots', async () => {
  const previous = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '2';
  try {
    const issuer = fakeIssuer(),
      reports = [];
    const result = await issuing.publish(
      issuer,
      { runId: 90, sha: base },
      122,
      source,
      async () => snapshot(),
      async (report) => reports.push(report)
    );
    assert.equal(issuer.writes[0].status, 'in_progress');
    assert.equal(result.conclusion, 'success');
    assert.equal(reports[0].authority.merge, false);
    for (const failed of ['failure', 'cancelled', 'running']) {
      const api = fakeIssuer();
      let count = 0;
      await assert.rejects(
        issuing.publish(
          api,
          { runId: 90, sha: base },
          122,
          source,
          async () => {
            count += 1;
            const r = snapshot();
            if (count === 2) r.state = failed;
            return r;
          },
          async () => {}
        )
      );
      assert.equal(api.writes.at(-1).conclusion, 'failure');
      assert.ok(!api.writes.some((write) => write.conclusion === 'success'));
    }
  } finally {
    if (previous === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = previous;
  }
});

test('real Git collection keeps candidate bytes as data and rejects an otherwise green no-op wrapper', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'delivery-admission-'));
  const git = (...args) => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  try {
    git('init', '-q');
    git('config', 'user.name', 'Admission fixture');
    git('config', 'user.email', 'fixture@example.invalid');
    fs.mkdirSync(path.join(root, 'tools'));
    const ownerRoot = path.resolve(__dirname, '..');
    const inputFiles = [
      'tools/quality/test-profiles.json',
      '.github/workflows/issue-acceptance.yml',
      'site/rights.json',
      'site/routes.json',
      ...['index', 'research', 'writing', 'talks', 'credits'].map(
        (id) => 'site/content/pages/' + id + '/metadata.json'
      ),
    ];
    for (const file of inputFiles) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.copyFileSync(path.join(ownerRoot, file), path.join(root, file));
    }
    fs.writeFileSync(
      path.join(root, 'tools/wrapper.cjs'),
      'throw new Error("candidate code must never execute");\n'
    );
    fs.writeFileSync(path.join(root, 'README.md'), 'before\n');
    fs.mkdirSync(path.join(root, 'tests'));
    fs.writeFileSync(path.join(root, 'tests/delivery-observation.test.cjs'), 'before\n');
    git('add', '.');
    git('commit', '-qm', 'base');
    const main = git('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(root, 'README.md'), 'after\n');
    git('add', '.');
    git('commit', '-qm', 'candidate');
    const head = git('rev-parse', 'HEAD');
    git('checkout', '-q', main);
    const pr = {
      number: 122,
      state: 'open',
      draft: false,
      head: { sha: head, repo: { full_name: admission.repository } },
      base: {
        sha: main,
        ref: 'main',
        repo: { full_name: admission.repository },
      },
    };
    // Issue 221 AC02: the staging workflow is no longer a source route.
    const files = [...admission.routes.map(([file]) => file), 'site-color-review.yml'];
    const stage = { ...run(200), head_sha: main };
    let failedSource = false;
    const github = {
      rest: {
        repos: {
          getBranch: async () => ({
            data: { protected: true, commit: { sha: main } },
          }),
        },
        pulls: { get: async () => ({ data: pr }) },
        actions: {
          downloadJobLogsForWorkflowRun: async () => targetLog(200, main, pr.head.sha),
          getWorkflow: async ({ workflow_id }) => ({
            data: {
              id: files.indexOf(workflow_id) + 1,
              path: '.github/workflows/' + workflow_id,
            },
          }),
          listWorkflowRuns: async ({ workflow_id, event }) => {
            const item = event
              ? {
                  ...run(100 + workflow_id),
                  event,
                  workflow_id,
                  path: '.github/workflows/' + files[workflow_id - 1],
                  head_sha: pr.head.sha,
                }
              : { ...stage, workflow_id };
            if (event && failedSource) item.conclusion = 'failure';
            return { data: { workflow_runs: [item], total_count: 1 } };
          },
          listJobsForWorkflowRunAttempt: async ({ run_id, attempt_number }) => {
            assert.equal(attempt_number, 2);
            const jobs =
              run_id === 200
                ? admission.stageJobs.map((name, i) => ({
                    ...job(name, 300 + i, run_id),
                    steps:
                      name === 'change-admission-receipt'
                        ? [
                            {
                              name: admission.receiptStep,
                              status: 'completed',
                              conclusion: 'success',
                            },
                          ]
                        : [],
                  }))
                : [job(admission.routes[run_id - 101][1], run_id + 500, run_id)];
            return { data: { jobs, total_count: jobs.length } };
          },
          listWorkflowRunArtifacts: async () => ({
            data: {
              total_count: 2,
              artifacts: [
                ...targetArtifacts(200, main, pr.head.sha),
                {
                  id: 800,
                  name: admission.receiptName(122, pr.head.sha, main, 200, 2),
                  expired: false,
                  digest: 'sha256:' + 'c'.repeat(64),
                  workflow_run: { id: 200, head_sha: main },
                },
              ],
            },
          }),
        },
      },
    };
    const context = {
      repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' },
      ref: 'refs/heads/main',
      sha: main,
      eventName: 'workflow_run',
    };
    const first = await admission.collect(github, context, 122, root);
    assert.equal(first.state, 'eligible-snapshot');
    assert.equal(first.authority.merge, false);
    assert.equal(first.candidate.commit, head);
    assert.equal(first.evidence.length, 3);
    assert.equal(first.lane, 'repository');
    assert.ok(
      first.selection.obligations
        .filter((row) => row.category === 'hosted')
        .every((row) => row.required === false)
    );
    git('checkout', '-q', head);
    fs.writeFileSync(path.join(root, 'tests/delivery-observation.test.cjs'), 'after\n');
    git('add', '.');
    git('commit', '-qm', 'technical test maintenance');
    const technicalHead = git('rev-parse', 'HEAD');
    pr.head.sha = technicalHead;
    git('checkout', '-q', main);
    // Issue 221: the owner's merge is the control trust decision; no reviewed_sha.
    const technical = await admission.collect(github, context, 122, root);
    assert.equal(technical.state, 'eligible-snapshot');
    assert.deepEqual(technical.controlReview, {
      decision: 'owner-merge',
      changed: ['tests/delivery-observation.test.cjs'],
    });
    assert.equal(technical.selection.technicalRepository, true);
    assert.equal(technical.lane, 'repository');
    assert.equal(technical.evidence.length, 3, 'no hosted workflow or staging API is required');
    // Without a comparison the technical route would waive staging; a missing
    // report keeps it (staging evidence is requested), and a blocked snapshot
    // still names the route.
    const kept = await admission.collect(github, context, 122, root, 'missing');
    assert.equal(kept.stagingInapplicable, false);
    assert.equal(kept.output.row, 2);
    assert.equal(kept.evidence.length, 4);
    failedSource = true;
    await assert.rejects(admission.collect(github, context, 122, root, 'missing'), (error) => {
      assert.ok(error instanceof admission.AdmissionBlocked, error.message);
      assert.equal(error.route.output.row, 2);
      assert.equal(error.route.stagingInapplicable, false);
      assert.match(
        admission.stagingDecision(error.route),
        /required \(route row 2, the public output could not be compared/
      );
      return true;
    });
    failedSource = false;
    git('checkout', '-q', technicalHead);
    fs.mkdirSync(path.join(root, 'review/issue-999'), { recursive: true });
    fs.writeFileSync(path.join(root, 'review/issue-999/archive-index.json'), '{}\n');
    fs.mkdirSync(path.join(root, '.github/acceptance'), { recursive: true });
    fs.writeFileSync(path.join(root, '.github/acceptance/issue-999.json'), '{"issue":999}\n');
    const workflowFile = path.join(root, '.github/workflows/issue-acceptance.yml');
    fs.writeFileSync(
      workflowFile,
      fs
        .readFileSync(workflowFile, 'utf8')
        .replaceAll(
          "env.ACCEPTANCE_POLICY == '.github/acceptance/issue-189.json'",
          "env.ACCEPTANCE_POLICY == '.github/acceptance/issue-189.json' ||\n" +
            "          env.ACCEPTANCE_POLICY == '.github/acceptance/issue-999.json'"
        )
    );
    git('add', '.');
    git('commit', '-qm', 'owning policy and archival maintenance');
    const maintenanceHead = git('rev-parse', 'HEAD');
    pr.head.sha = maintenanceHead;
    git('checkout', '-q', main);
    const maintenance = await admission.collect(github, context, 122, root);
    assert.equal(maintenance.state, 'eligible-snapshot');
    assert.equal(maintenance.lane, 'repository');
    assert.equal(maintenance.selection.technicalRepository, true);
    assert.equal(maintenance.evidence.length, 3, 'maintenance never requests hosted evidence');
    failedSource = true;
    await assert.rejects(admission.collect(github, context, 122, root), /required workflow failed/);
    failedSource = false;
    pr.head.sha = head;
    // A PR behind main is admitted against its merge-base without an update.
    fs.writeFileSync(path.join(root, 'MAIN-ONLY.md'), 'main moved\n');
    git('add', '.');
    git('commit', '-qm', 'main advances');
    const advanced = git('rev-parse', 'HEAD');
    context.sha = advanced;
    const behind = await admission.collect(github, context, 122, root);
    assert.equal(behind.state, 'eligible-snapshot');
    assert.equal(behind.mergeBase, main);
    assert.equal(behind.controller.commit, advanced);
    assert.equal(behind.selection.base.commit, main, 'selection uses the merge-base');
    git('checkout', '-q', head);
    fs.writeFileSync(path.join(root, 'tools/wrapper.cjs'), 'process.exit(0);\n');
    git('add', '.');
    git('commit', '-qm', 'successful no-op wrapper');
    pr.head.sha = git('rev-parse', 'HEAD');
    git('checkout', '-q', advanced);
    // Control code changes keep full checks and staging; staging from the
    // merge-base controller stays valid after main advanced.
    const reviewed = await admission.collect(github, context, 122, root);
    assert.equal(reviewed.state, 'eligible-snapshot');
    assert.equal(reviewed.lane, 'current-full-route');
    assert.deepEqual(reviewed.policy.changed, ['tools/wrapper.cjs']);
    assert.equal(
      reviewed.evidence.length,
      4,
      'source, navigation, owning and the direct staging run'
    );
    assert.equal(reviewed.evidence[3].controller, main);
    // Issue 221: the secretless output job's report narrows the route only when
    // it binds the merge-base and the exact head and both builds are equal.
    const outputDigest = require('../tools/quality/output-digest.cjs');
    const report = (status, headSha = pr.head.sha) => ({
      kind: outputDigest.kind,
      version: outputDigest.version,
      algorithm: outputDigest.algorithm,
      status,
      base: { commit: main, status: 'built', digest: 'a'.repeat(64) },
      head: {
        commit: headSha,
        status: 'built',
        digest: (status === 'equal' ? 'a' : 'b').repeat(64),
      },
    });
    const equal = await admission.collect(github, context, 122, root, report('equal'));
    assert.equal(equal.stagingInapplicable, true);
    assert.equal(equal.output.row, 5);
    assert.equal(equal.evidence.length, 3, 'equal output requests no staging evidence');
    const different = await admission.collect(github, context, 122, root, report('different'));
    assert.equal(different.stagingInapplicable, false);
    assert.equal(different.evidence.length, 4);
    await assert.rejects(
      admission.collect(github, context, 122, root, report('equal', head)),
      /head differs/
    );
    // No report reached the issuer: staging stays required (row 2).
    const missing = await admission.collect(github, context, 122, root, 'missing');
    assert.equal(missing.output.row, 2);
    assert.equal(missing.stagingInapplicable, false);
    assert.equal(missing.evidence.length, 4);
    assert.match(admission.stagingDecision(missing), /^Site staging: required \(route row 2/);
    assert.match(
      admission.stagingDecision(equal),
      /^Site staging: waived \(route row 5, equal public output\)/
    );
    assert.match(admission.stagingDecision(equal), /Merge-base a{64}, PR head a{64}/);
    assert.match(admission.stagingDecision({ state: 'blocked' }), /no route decision/);
    assert.match(
      admission.stagingDecision({
        stagingInapplicable: false,
        output: { row: 3, paths: ['LICENSE'] },
      }),
      /protected input changed: LICENSE/
    );
    stage.head_sha = 'f'.repeat(40);
    await assert.rejects(
      admission.collect(github, context, 122, root),
      (error) =>
        error instanceof admission.AdmissionBlocked &&
        /staging attempt from a controller outside/.test(error.message)
    );
    stage.head_sha = main;
    failedSource = true;
    await assert.rejects(admission.collect(github, context, 122, root), /required workflow failed/);
    failedSource = false;
    pr.draft = true;
    assert.ok(
      (await admission.collect(github, context, 122, root)).blockers.includes('Draft-deferred')
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('repository consumers require the dedicated App and exact protected controller attempt', async () => {
  const check = {
    id: 12,
    name: 'Change admission',
    app: { id: 5453173 },
    head_sha: source,
    status: 'completed',
    conclusion: 'success',
    external_id: '20/2/122',
  };
  const controller = { ...run(), path: admission.workflow, event: 'workflow_dispatch' };
  const github = {
    rest: {
      checks: {
        listForRef: async () => ({
          data: { total_count: 2, check_runs: [check, { ...check, id: 99, app: { id: 1 } }] },
        }),
      },
      actions: { getWorkflowRun: async () => ({ data: controller }) },
    },
  };
  assert.equal((await admission.issuedCheck(github, {}, stagePR, base)).check, 12);
  check.conclusion = 'failure';
  await assert.rejects(admission.issuedCheck(github, {}, stagePR, base), /failed/);
  check.conclusion = 'success';
  // Issue 221: an older protected main controller is accepted; anything else is refused.
  let relation = { status: 'ahead', behind_by: 0 };
  github.rest.repos = { compareCommitsWithBasehead: async () => ({ data: relation }) };
  controller.head_sha = source;
  assert.equal((await admission.issuedCheck(github, {}, stagePR, base)).controller, source);
  relation = { status: 'diverged', behind_by: 1 };
  await assert.rejects(admission.issuedCheck(github, {}, stagePR, base), /protected main history/);
  controller.head_sha = base;
  controller.event = 'workflow_run';
  controller.actor = { login: 'any-writer' };
  assert.equal((await admission.issuedCheck(github, {}, stagePR, base)).check, 12);
  controller.event = 'push';
  await assert.rejects(admission.issuedCheck(github, {}, stagePR, base), /unexpected issuer event/);
  controller.event = 'workflow_dispatch';
  controller.actor = { login: 'oborskyivitalii' };
  controller.run_attempt = 3;
  await assert.rejects(admission.issuedCheck(github, {}, stagePR, base), /attempt moved/);
});

test('eligible App checks stay pending until durable upload and a fresh bound finalization', async () => {
  const previous = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '2';
  try {
    for (const uploaded of [false, true]) {
      const issuer = fakeIssuer(),
        reports = [];
      const pending = await issuing.publish(
        issuer,
        { runId: 90, sha: base },
        122,
        source,
        async () => snapshot(),
        async (report) => reports.push(report),
        { deferSuccess: true }
      );
      assert.equal(pending.pending, true);
      assert.ok(!issuer.writes.some((write) => write.conclusion === 'success'));
      assert.match(pending.output.summary, /Lane: repository/);
      const finish = issuing.finalize(
        issuer,
        { runId: 90, sha: base },
        122,
        source,
        pending.id,
        reports[0],
        async () => snapshot(),
        uploaded
      );
      if (uploaded) assert.equal((await finish).conclusion, 'success');
      else {
        await assert.rejects(finish, /upload failed/);
        assert.equal(issuer.writes.at(-1).conclusion, 'failure');
        assert.ok(!issuer.writes.some((write) => write.conclusion === 'success'));
      }
    }
  } finally {
    if (previous === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = previous;
  }
});

test('protected workflow guide admission binds the in-tree review record to the merge-base and guide scope', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workflow-guide-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const write = (file, contents) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), contents);
  };
  const commit = () => {
    git('add', '-A');
    git(
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.com',
      'commit',
      '-qm',
      'fixture'
    );
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q');
  const checker = 'tools/check_ri_ci.py';
  write(checker, fs.readFileSync(path.join(__dirname, '..', checker)));
  const parser = 'tools/quality/workflow-guide-markdown.mjs';
  write(parser, fs.readFileSync(path.join(__dirname, '..', parser)));
  fs.appendFileSync(
    path.join(root, '.git/info/exclude'),
    '\n/tools/publishing/toolchain/node_modules\n'
  );
  const publishing = path.join(root, 'tools/publishing/toolchain');
  fs.mkdirSync(publishing, { recursive: true });
  fs.symlinkSync(
    path.join(__dirname, '../tools/publishing/toolchain/node_modules'),
    path.join(publishing, 'node_modules'),
    'dir'
  );
  write('guides/REPOSITORY-WORKFLOW.md', '# Guide\n\n## Workflows\n\nCheck current source. 👩💻\n');
  const protectedHead = commit();
  write('site/content/news.md', 'Ordinary content change.\n');
  const content = commit();
  git('checkout', '--detach', '-q', protectedHead);
  const workflow = '.github/workflows/navigation.yml';
  write(workflow, 'name: Changed\n');
  write(checker, '# Candidate attempts to replace the checker\n');
  const missing = commit();
  git('checkout', '--detach', '-q', protectedHead);
  const workflowSource = fs.readFileSync(
    path.join(__dirname, '../.github/workflows/change-admission.yml'),
    'utf8'
  );
  const install = workflowSource.match(
    /^ {6}- name: Install the locked Markdown parser[^\n]*\n[\s\S]*?^ {8}run: \|\n((?:^ {10}[^\n]*\n)+)/m
  );
  assert.ok(install, 'missing protected guide parser step');
  const selectParser = (head) =>
    cp
      .execFileSync('bash', ['-ec', 'npm() { printf \'%s\\n\' "$*"; }\n' + install[1]], {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, ADMISSION_BASE: protectedHead, ADMISSION_SOURCE: head },
      })
      .trim();
  assert.equal(selectParser(content), '');
  assert.equal(selectParser(missing), 'ci --prefix tools/publishing/toolchain --ignore-scripts');
  // Issue 221: the base argument is the PR merge-base; no dispatch attestation.
  const context = protectedHead;
  assert.equal(
    admission.workflowGuideReview(root, context, content).report.decision,
    'inapplicable'
  );
  assert.equal(
    admission.workflowGuideReview(root, context, missing).blocker,
    'workflow-guide-review'
  );

  const scopeFor = (head) =>
    JSON.parse(
      cp.execFileSync(
        'python3',
        [checker, 'guide-scope', '--base-sha', protectedHead, '--head-sha', head],
        { cwd: root, encoding: 'utf8' }
      )
    );
  const scope = scopeFor(missing);
  git('checkout', '--detach', '-q', missing);
  write(
    'review/issue-199/workflow-guide-evidence.json',
    JSON.stringify({
      base_sha: protectedHead,
      scope_sha256: scope.scope_sha256,
      paths: scope.paths,
      disposition: 'unchanged',
      sections: ['Workflows'],
      rationale: 'The underlying check still reads and validates the current source.',
      reviewer_execution: 'independent reviewer execution QA-199',
    })
  );
  const reviewed = commit();
  git('checkout', '--detach', '-q', protectedHead);
  const accepted = admission.workflowGuideReview(root, context, reviewed).report;
  assert.equal(accepted.decision, 'reviewed-unchanged');
  assert.equal(accepted.attestation, undefined);
  // A record bound to another base is refused.
  assert.equal(
    admission.workflowGuideReview(root, content, reviewed).blocker,
    'workflow-guide-review'
  );
  git('checkout', '--detach', '-q', reviewed);
  write('guides/REPOSITORY-WORKFLOW.md', '# Guide\n\n## Workflows\n\nCheck current source. 👩‍💻\n');
  const formattingDraft = commit();
  const receiptPath = 'review/issue-199/workflow-guide-evidence.json';
  const receipt = JSON.parse(fs.readFileSync(path.join(root, receiptPath), 'utf8'));
  git('checkout', '--detach', '-q', protectedHead);
  assert.equal(
    admission.workflowGuideReview(root, context, formattingDraft).blocker,
    'workflow-guide-review'
  );
  receipt.scope_sha256 = scopeFor(formattingDraft).scope_sha256;
  git('checkout', '--detach', '-q', formattingDraft);
  write(receiptPath, JSON.stringify(receipt));
  const formatting = commit();
  git('checkout', '--detach', '-q', protectedHead);
  assert.equal(
    admission.workflowGuideReview(root, context, formatting).report.decision,
    'reviewed-unchanged'
  );
  git('checkout', '--detach', '-q', missing);
  write('guides/REPOSITORY-WORKFLOW.md', '# Guide\n\n## Workflows\n\nVerify current source.\n');
  const updateDraft = commit();
  git('checkout', '--detach', '-q', protectedHead);
  assert.equal(
    admission.workflowGuideReview(root, context, updateDraft).blocker,
    'workflow-guide-review'
  );
  const updateScope = scopeFor(updateDraft);
  git('checkout', '--detach', '-q', updateDraft);
  write(
    receiptPath,
    JSON.stringify({
      ...receipt,
      scope_sha256: updateScope.scope_sha256,
      disposition: 'updated',
      rationale: 'The updated guide explains how the workflow verifies the current source.',
    })
  );
  const updated = commit();
  git('checkout', '--detach', '-q', protectedHead);
  assert.equal(
    admission.workflowGuideReview(root, context, updated).report.decision,
    'reviewed-updated'
  );
});
