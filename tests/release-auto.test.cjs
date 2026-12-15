'use strict';
// Issue 221 AC05: the automatic production planner.
const test = require('node:test');
const assert = require('node:assert/strict');
const auto = require('../tools/release/auto.cjs');

const repo = 'oborskyivitalii/oborskyivitalii';
const h = (c) => c.repeat(40);
const record = (fields = {}) => ({
  kind: 'main-eligibility',
  version: 1,
  main: h('a'),
  tree: h('b'),
  digest: { algorithm: 'plain-manifest', version: 1, manifestSha256: 'c'.repeat(64) },
  basis: 'staged-head',
  from: { kind: 'staging', head: h('d'), run: 5, attempt: 1 },
  trust: 'owner-merge',
  pr: { number: 255, head: h('d') },
  run: 9,
  attempt: 2,
  controller: h('e'),
  ...fields,
});
const production = (fields = {}) => ({
  tag: 'prod-2026-12-02.1',
  sourceCommit: h('0'),
  ...fields,
});
const input = (fields = {}) => ({
  enabled: true,
  record: record(),
  mainHead: h('a'),
  production: production(),
  range: [
    { sha: h('a'), trust: 'owner-merge' },
    { sha: h('1'), trust: 'owner-merge' },
  ],
  ...fields,
});

test('record kind and version match the restage controller', () => {
  const restage = require('../tools/staging/main-restage.cjs');
  assert.equal(restage.recordKind, record().kind);
  assert.equal(restage.recordVersion, record().version);
});

test('an accepted owner merge with new output publishes, carrying its PR and plain digest', () => {
  const result = auto.plan(input());
  assert.equal(result.action, 'publish');
  assert.equal(result.main, h('a'));
  assert.equal(result.releasePR, 255);
  assert.equal(result.plainManifest.sha256, 'c'.repeat(64));
});

test('the planner skips or blocks every case that must not publish automatically', async (t) => {
  const cases = {
    'switched off': [{ enabled: false }, 'skip', /switched off/],
    'restage without a record': [{ record: null }, 'skip', /no record/],
    'main moved after the record': [{ mainHead: h('f') }, 'skip', /superseded/],
    'violation record': [{ record: record({ trust: 'violation' }) }, 'blocked', /violation/],
    'first release': [{ production: null }, 'blocked', /first release/],
    'already in production': [
      { production: production({ sourceCommit: h('a') }) },
      'skip',
      /already in production/,
    ],
    'range past the walk bound': [{ range: null }, 'blocked', /walk bound/],
    'violation in the range': [
      {
        range: [
          { sha: h('a'), trust: 'owner-merge' },
          { sha: h('1'), trust: 'violation' },
        ],
      },
      'blocked',
      /violation at 1111/,
    ],
    'direct push in the range': [
      {
        range: [
          { sha: h('a'), trust: 'owner-merge' },
          { sha: h('1'), trust: null },
        ],
      },
      'blocked',
      /direct push/,
    ],
    'output equal to production': [
      {
        production: production({
          plainManifest: { algorithm: 'plain-manifest', version: 1, sha256: 'c'.repeat(64) },
        }),
      },
      'skip',
      /no site output change/,
    ],
  };
  for (const [name, [fields, action, reason]] of Object.entries(cases))
    await t.test(name, () => {
      const result = auto.plan(input(fields));
      assert.equal(result.action, action);
      assert.match(result.reason, reason);
    });
});

test('legacy or differently computed production digests count as changed output', () => {
  for (const plainManifest of [
    undefined,
    { algorithm: 'plain-manifest', version: 2, sha256: 'c'.repeat(64) },
    { algorithm: 'other', version: 1, sha256: 'c'.repeat(64) },
  ])
    assert.equal(auto.plan(input({ production: production({ plainManifest }) })).action, 'publish');
});

test('a range that does not start at the record is a planner error', () => {
  assert.throws(
    () => auto.plan(input({ range: [{ sha: h('1'), trust: 'owner-merge' }] })),
    /start at the record/
  );
});

test('the upstream must be a successful Site main restage on main of this repository', () => {
  const run = (fields = {}) => ({
    workflow_run: {
      id: 48755058427,
      run_attempt: 2,
      path: '.github/workflows/site-main-restage.yml',
      head_branch: 'main',
      repository: { full_name: repo },
      head_repository: { full_name: repo },
      event: 'workflow_dispatch',
      conclusion: 'success',
      head_sha: h('a'),
      ...fields,
    },
  });
  assert.equal(auto.upstream(run(), repo).attempt, 2);
  assert.equal(auto.upstream(run({ event: 'workflow_run' }), repo).event, 'workflow_run');
  for (const [fields, pattern] of [
    [{ path: '.github/workflows/other.yml' }, /unexpected upstream workflow/],
    [{ head_branch: 'feature' }, /not on main/],
    [{ head_repository: { full_name: 'fork/oborskyivitalii' } }, /head repository/],
    [{ repository: { full_name: 'fork/oborskyivitalii' } }, /repository differs/],
    [{ event: 'push' }, /unexpected upstream event/],
    [{ conclusion: 'failure' }, /did not succeed/],
  ])
    assert.throws(() => auto.upstream(run(fields), repo), pattern);
  assert.throws(() => auto.upstream({}, repo), /payload required/);
});

test('tags take the next unused number of the UTC day, counting drafts', () => {
  const now = Date.parse('2026-12-11T23:30:00-02:00');
  assert.equal(auto.nextTag([], now), 'prod-2026-12-12.1');
  assert.equal(
    auto.nextTag(['prod-2026-12-12.1', 'prod-2026-12-12.3', 'prod-2026-12-11.9', 'x'], now),
    'prod-2026-12-12.4'
  );
  require('../tools/release/archive.cjs').tag(auto.nextTag(['prod-2026-12-12.2'], now));
});

test('range reads trust per first-parent commit and stops at production source', async () => {
  const parents = { [h('a')]: h('1'), [h('1')]: h('0'), [h('0')]: h('9') };
  const github = {
    rest: {
      repos: {
        getCommit: async ({ ref }) => ({
          data: {
            sha: ref,
            commit: { tree: { sha: h('b') } },
            parents: parents[ref] ? [{ sha: parents[ref] }] : [],
          },
        }),
        listPullRequestsAssociatedWithCommit: async ({ commit_sha }) => ({
          data:
            commit_sha === h('1')
              ? []
              : [{ merged_at: 'x', merge_commit_sha: commit_sha, number: 3 }],
        }),
      },
      pulls: { get: async () => ({ data: { number: 3 } }) },
    },
  };
  const context = { repo: { owner: 'o', repo: 'r' } };
  {
    const entries = await auto.range(github, context, h('a'), h('0'));
    assert.deepEqual(
      entries.map((x) => x.sha),
      [h('a'), h('1')]
    );
    assert.equal(entries[1].trust, null);
    assert.equal(await auto.range(github, context, h('a'), h('7')), null);
  }
});

test('a queued or waiting manual production run defers the automatic run', async () => {
  const seen = [];
  const github = (busy) => ({
    rest: {
      actions: {
        listWorkflowRuns: async ({ workflow_id, status, event }) => {
          assert.equal(workflow_id, 'site-production.yml');
          assert.equal(event, 'workflow_dispatch');
          seen.push(status);
          const runs = [{ id: 42, event: 'workflow_dispatch' }];
          if (status === busy) runs.push({ id: 7, event: 'workflow_dispatch' });
          return { data: { workflow_runs: runs } };
        },
      },
    },
  });
  // Run 42 is this automatic run itself and never counts.
  const context = { repo: { owner: 'o', repo: 'r' }, runId: 42 };
  assert.equal(await auto.manualPending(github('waiting'), context), 'waiting');
  assert.equal(await auto.manualPending(github(null), context), null);
  assert.ok(seen.includes('in_progress') && seen.includes('queued'));
});

test('the automatic route replaces the owner actor only with a bound workflow_run upstream', () => {
  const pages = require('../tools/pages/controller.cjs');
  const controller = require('../tools/release/controller.cjs');
  const main = { commit: { sha: h('a') }, protected: true };
  const upstreamRun = (fields = {}) => ({
    id: 7,
    run_attempt: 1,
    path: '.github/workflows/site-release-candidate.yml',
    head_branch: 'main',
    repository: { full_name: repo },
    head_repository: { full_name: repo },
    event: 'workflow_run',
    conclusion: 'success',
    head_sha: h('a'),
    ...fields,
  });
  const context = (fields = {}) => ({
    repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' },
    ref: 'refs/heads/main',
    sha: h('a'),
    actor: 'someone-else',
    eventName: 'workflow_run',
    payload: { workflow_run: upstreamRun() },
    ...fields,
  });
  controller.authorize(context(), main, 'true', 'auto');
  assert.throws(() => controller.authorize(context(), main, 'true'), /owner request/);
  assert.throws(
    () => controller.authorize(context({ eventName: 'workflow_dispatch' }), main, 'true', 'auto'),
    /requires workflow_run/
  );
  assert.throws(
    () =>
      controller.authorize(
        context({ payload: { workflow_run: upstreamRun({ path: '.github/workflows/x.yml' }) } }),
        main,
        'true',
        'auto'
      ),
    /unexpected upstream workflow/
  );
  assert.throws(
    () =>
      controller.authorize(
        context({
          payload: { workflow_run: upstreamRun({ head_repository: { full_name: 'f/r' } }) },
        }),
        main,
        'true',
        'auto'
      ),
    /head repository/
  );
  assert.throws(() => controller.authorize(context(), main, 'false', 'auto'), /disabled/);
  assert.throws(() => pages.controller(context(), main, 'other'), /unknown publication route/);
  assert.throws(() => pages.controller(context(), main, 'auto'), /upstream workflow/);
});

test('production asks for the Approve only when the candidate planned a publication', async () => {
  const run = {
    id: 11,
    run_attempt: 1,
    path: auto.candidatePath,
    head_branch: 'main',
    repository: { full_name: repo },
    head_repository: { full_name: repo },
    event: 'workflow_run',
    conclusion: 'success',
    head_sha: h('a'),
  };
  const outputs = {};
  const core = { setOutput: (k, v) => (outputs[k] = v), notice: () => {} };
  const context = {
    repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' },
    payload: { workflow_run: run },
  };
  const github = (skipped) => ({
    rest: { actions: { listJobsForWorkflowRunAttempt: Symbol('jobs') } },
    paginate: async () =>
      ['resolve', 'build', 'publish', 'http'].map((name) => ({
        name,
        conclusion: skipped.includes(name) ? 'skipped' : 'success',
      })),
  });
  assert.equal(await auto.productionPlan(github([]), context, core), true);
  assert.equal(outputs.proceed, 'true');
  assert.equal(
    await auto.productionPlan(github(['build', 'publish', 'http']), context, core),
    false
  );
  assert.equal(outputs.proceed, 'false');
  const spoofed = {
    ...context,
    payload: { workflow_run: { ...run, path: '.github/workflows/x.yml' } },
  };
  await assert.rejects(() => auto.productionPlan(github([]), spoofed, core), /unexpected upstream/);
});

test('immediately before deploy, the kill switch, main HEAD and the acceptance are re-read', async () => {
  const acceptance = require('../tools/release/rights-acceptance.cjs');
  const digest = 'd'.repeat(64);
  const body =
    '```json\n' +
    JSON.stringify({ kind: 'rights-coverage-acceptance', schema: 1, coverageDigest: digest }) +
    '\n```';
  const comment = {
    id: 3,
    user: { login: 'oborskyivitalii', type: 'User' },
    author_association: 'OWNER',
    created_at: '2026-12-11T10:00:00Z',
    updated_at: '2026-12-11T10:00:00Z',
    html_url: 'u',
    body,
  };
  let head = h('a');
  let comments = [comment];
  const github = {
    rest: {
      repos: { getBranch: async () => ({ data: { commit: { sha: head } } }) },
      issues: { listComments: Symbol('list') },
    },
    paginate: async () => comments,
  };
  const context = { repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' }, sha: h('a') };
  const binding = acceptance.select([comment], 'oborskyivitalii', digest).binding;
  const request = { evidence: { rights: { coverage: binding } } };
  const env = process.env;
  try {
    process.env = { ...env, SITE_PRODUCTION_AUTO_ENABLED: 'true', SITE_PRODUCTION_ENABLED: 'true' };
    assert.equal(await auto.beforeDeploy(github, context, request), true);
    head = h('f');
    await assert.rejects(() => auto.beforeDeploy(github, context, request), /main moved/);
    head = h('a');
    comments = [
      comment,
      {
        ...comment,
        id: 4,
        created_at: '2026-12-11T11:00:00Z',
        updated_at: '2026-12-11T11:00:00Z',
        body: '```json\n{"kind":"rights-coverage-revocation","schema":1}\n```',
      },
    ];
    await assert.rejects(() => auto.beforeDeploy(github, context, request), /revoked/);
    comments = [comment];
    process.env.SITE_PRODUCTION_AUTO_ENABLED = 'false';
    await assert.rejects(() => auto.beforeDeploy(github, context, request), /switched off/);
  } finally {
    process.env = env;
  }
});

test('candidate rights show the digest, then bind identity that archive admission accepts', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const coverage = require('../tools/release/rights-coverage.cjs');
  const validate = require('../tools/quality/validate.cjs');
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../site/rights.json')));
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ac05-'));
  const report = {
    kind: 'release-rights',
    inventoryDigest: 'e'.repeat(64),
    policy: {},
    bases: {},
    upstreamBoundaries: [],
    notices: {},
    provenance: {},
    legalCopies: {},
    publicNotices: [],
    files: {},
    materials: { scope: 'linked-metadata-only', hostedEditions: [] },
    linkedPublications: {},
    linkedDiscussions: {},
  };
  const record = {
    sourceCommit: h('1'),
    sourceTree: h('2'),
    candidateCommit: h('3'),
    artifactDigest: 'f'.repeat(64),
    variant: { id: 'color', contract: 1, fingerprint: 'a'.repeat(64) },
  };
  fs.writeFileSync(path.join(directory, 'rights.json'), JSON.stringify(report));
  fs.writeFileSync(path.join(directory, 'artifact.json'), JSON.stringify(record));
  const digest = coverage.digest(report, manifest);
  const body = (value) => '```json\n' + JSON.stringify(value) + '\n```';
  let comments = [];
  const github = {
    rest: { issues: { listComments: Symbol('l') } },
    paginate: async () => comments,
  };
  const context = { repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' } };
  const lines = [];
  const core = {
    info: (line) => lines.push(line),
    summary: { addRaw: (line) => lines.push(line), write: async () => {} },
  };
  await assert.rejects(
    () => auto.candidateRights(github, context, directory, core),
    /blocked: rights decision required: no owner/
  );
  assert.ok(
    lines.some((line) => line.includes(digest)),
    'the digest is shown before blocking'
  );
  comments = [
    {
      id: 1,
      user: { login: 'oborskyivitalii', type: 'User' },
      author_association: 'OWNER',
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T10:00:00Z',
      html_url: 'u',
      body: body({ kind: 'rights-coverage-acceptance', schema: 1, coverageDigest: digest }),
    },
  ];
  const { binding, identity } = await auto.candidateRights(github, context, directory, core);
  assert.equal(binding.coverageDigest, digest);
  assert.equal(binding.inventoryDigest, report.inventoryDigest);
  validate.sourceReport(identity, record);
  assert.throws(() =>
    validate.sourceReport(identity, { ...record, artifactDigest: '0'.repeat(64) })
  );
});

// The first accepted automatic run (candidate 49014985260) failed because the
// rights binding was written into the checkout and the package gate requires
// clean source. Every directory the build job uploads before that gate must
// lie outside the checkout or be ignored by git. This covers uploads only; a
// step that writes into the checkout without uploading is not detected here.
test('the candidate build writes nothing tracked before its clean-source package gate', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const cp = require('node:child_process');
  const yaml = require('../tools/quality/toolchain/node_modules/yaml');
  const root = path.join(__dirname, '..');
  const workflow = yaml.parse(
    fs.readFileSync(path.join(root, '.github/workflows/site-release-candidate.yml'), 'utf8')
  );
  const steps = workflow.jobs.build.steps;
  const gate = steps.findIndex((step) => String(step.run).includes('--package-gate'));
  assert.ok(gate > 0, 'the build job runs the package gate');
  const uploads = steps
    .slice(0, gate)
    .filter((step) => String(step.uses).startsWith('actions/upload-artifact@'))
    .flatMap((step) => String(step.with.path).split('\n').filter(Boolean));
  assert.ok(uploads.length >= 2, 'the rights binding and the candidate are uploaded first');
  const ignored = (relative) =>
    cp.spawnSync('git', ['check-ignore', '-q', relative], { cwd: root }).status === 0;
  for (const upload of uploads) {
    if (upload.startsWith('${{ runner.temp }}/')) continue;
    assert.ok(ignored(upload), upload + ' is inside the checkout and not ignored');
  }
  const rights = steps.find((step) => /rights-coverage acceptance/.test(step.name));
  assert.match(rights.with.script, /process\.env\.RUNNER_TEMP/);
  assert.doesNotMatch(rights.with.script, /mkdirSync\('rights-acceptance'/);
});

// The second automatic run (production 49363512508) stopped after the candidate
// passed: the publish job checked the candidate artifact's producer as a manual
// dispatch, so a workflow_run candidate could never be published.
const ownerContext = { repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' } };
function candidateArtifact(event, fields = {}) {
  const run = {
    id: 700,
    run_attempt: 1,
    path: '.github/workflows/site-release-candidate.yml',
    event,
    head_branch: 'main',
    head_sha: h('a'),
    repository: { full_name: repo },
    head_repository: { full_name: repo },
    actor: { login: 'oborskyivitalii' },
    status: 'completed',
    conclusion: 'success',
    ...fields,
  };
  const item = {
    id: 41,
    name: 'site-production-candidate-700-1',
    expired: false,
    digest: 'sha256:' + 'f'.repeat(64),
    workflow_run: { id: 700 },
  };
  const github = {
    rest: {
      actions: {
        getArtifact: async ({ artifact_id }) => {
          assert.equal(artifact_id, 41);
          return { data: item };
        },
        getWorkflowRun: async ({ run_id }) => {
          assert.equal(run_id, 700);
          return { data: run };
        },
      },
    },
  };
  const gate = {
    kind: 'production-staging-admission',
    githubArtifact: { id: '41', uploadDigest: 'f'.repeat(64) },
  };
  return { github, gate, item };
}

test('the publish job checks a candidate artifact against the producer of its route', async () => {
  const controller = require('../tools/release/controller.cjs');
  const check = (route, event, fields) => {
    const fixture = candidateArtifact(event, fields);
    return controller.publicArtifact(fixture.github, ownerContext, fixture.gate, route);
  };
  assert.equal((await check('auto', 'workflow_run')).id, 41);
  // The automatic route binds its upstream instead of the owner actor.
  assert.equal((await check('auto', 'workflow_run', { actor: { login: 'someone-else' } })).id, 41);
  assert.equal((await check('manual', 'workflow_dispatch')).id, 41);
  assert.equal((await check(undefined, 'workflow_dispatch')).id, 41);
  await assert.rejects(check(undefined, 'workflow_run'), {
    actual: 'workflow_run',
    expected: 'workflow_dispatch',
  });
  await assert.rejects(check('auto', 'workflow_dispatch'), {
    actual: 'workflow_dispatch',
    expected: 'workflow_run',
  });
  for (const fields of [
    { path: '.github/workflows/site-candidate-evidence.yml' },
    { head_branch: 'feature' },
    { head_repository: { full_name: 'fork/oborskyivitalii' } },
    { repository: { full_name: 'fork/oborskyivitalii' } },
    { conclusion: 'failure' },
    { status: 'in_progress' },
    { run_attempt: 2 },
  ])
    await assert.rejects(check('auto', 'workflow_run', fields), assert.AssertionError);
  await assert.rejects(
    check('manual', 'workflow_dispatch', { actor: { login: 'someone-else' } }),
    assert.AssertionError
  );
});

test('publicInputs passes the run route to the candidate artifact check', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const actions = require('../tools/release/actions.cjs');
  const policy = require('../tools/release/staging-policy.cjs');
  const authentication = { runId: 600, public: { id: 1 }, gate: { id: 2 }, reports: [{ id: 3 }] };
  const publicInputs = async (route, event, validationRun = 700) => {
    const fixture = candidateArtifact(event);
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'public-inputs-'));
    const write = (file, value) => {
      fs.mkdirSync(path.join(directory, path.dirname(file)), { recursive: true });
      fs.writeFileSync(path.join(directory, file), JSON.stringify(value));
    };
    write('validation-gate/release-manifest.json', {
      ...fixture.gate,
      sourceCommit: h('a'),
      staging: { authentication, manifest: {} },
    });
    write('release-control/request.json', {
      releasePR: 262,
      validation: { run: { id: validationRun }, reports: [] },
    });
    const outputs = {};
    const saved = {
      cwd: process.cwd(),
      route: process.env.RELEASE_ROUTE,
      authenticate: policy.authenticate,
    };
    // publicInputs reads and writes paths relative to the job's checkout.
    process.chdir(directory);
    if (route === undefined) delete process.env.RELEASE_ROUTE;
    else process.env.RELEASE_ROUTE = route;
    policy.authenticate = async (github, context, pr, source) => {
      assert.equal(pr, 262);
      assert.equal(source, h('a'));
      return authentication;
    };
    try {
      await actions.publicInputs(fixture.github, ownerContext, {
        setOutput: (key, value) => (outputs[key] = value),
      });
      const retained = JSON.parse(fs.readFileSync('release-control/public.json'));
      assert.equal(retained.name, 'site-production-candidate-700-1');
      return outputs;
    } finally {
      policy.authenticate = saved.authenticate;
      if (saved.route === undefined) delete process.env.RELEASE_ROUTE;
      else process.env.RELEASE_ROUTE = saved.route;
      process.chdir(saved.cwd);
      fs.rmSync(directory, { recursive: true, force: true });
    }
  };
  assert.deepEqual(await publicInputs('auto', 'workflow_run'), { id: 41, run: 700 });
  assert.deepEqual(await publicInputs('manual', 'workflow_dispatch'), { id: 41, run: 700 });
  assert.deepEqual(await publicInputs(undefined, 'workflow_dispatch'), { id: 41, run: 700 });
  await assert.rejects(publicInputs('manual', 'workflow_run'), {
    actual: 'workflow_run',
    expected: 'workflow_dispatch',
  });
  await assert.rejects(publicInputs('auto', 'workflow_dispatch'), {
    actual: 'workflow_dispatch',
    expected: 'workflow_run',
  });
  for (const route of ['auto', 'manual'])
    await assert.rejects(
      publicInputs(route, route === 'auto' ? 'workflow_run' : 'workflow_dispatch', 701),
      /candidate artifact is not from the validated run/
    );
});

// Issue 264: each Approve of the automatic route shows what it publishes.
const summary = require('../tools/release/approval-summary.cjs');
const summaryContext = { repo: { owner: 'oborskyivitalii', repo: 'oborskyivitalii' } };
// Main's first-parent history as GitHub's getCommit returns it, and the
// comparison's first page of files.
function historyFixture(commits, files) {
  const calls = { commits: [], compare: [] };
  const bySha = new Map(commits.map((item) => [item.sha, item]));
  const github = {
    rest: {
      repos: {
        getCommit: async (params) => {
          calls.commits.push(params.ref);
          const item = bySha.get(params.ref);
          if (!item) throw Error('no commit ' + params.ref);
          return {
            data: {
              sha: item.sha,
              commit: { message: item.message },
              parents: item.parents.map((sha) => ({ sha })),
            },
          };
        },
        compareCommitsWithBasehead: async (params) => {
          calls.compare.push(params);
          return { data: { files } };
        },
      },
    },
  };
  return { github, calls };
}
const merge = (sha, parent, number, title) => ({
  sha,
  parents: [parent, h('f')],
  message:
    'Merge pull request #' +
    number +
    ' from oborskyivitalii/work/x' +
    (title ? '\n\n' + title : ''),
});

test('the Approve summary lists main commits and changed site paths since production', async () => {
  const history = [
    merge(h('a'), h('b'), 263, 'Accept an automatic candidate'),
    merge(h('b'), h('c'), 255),
    { sha: h('c'), parents: [h('d')], message: 'Pass the publication route\n\nBody' },
    { sha: h('d'), parents: [h('0')], message: 'Merge pull request #9 from x/y\n\nSquashed' },
  ];
  const files = [
    { filename: 'tools/release/auto.cjs' },
    { filename: 'site/research/new.md', previous_filename: 'site/research/old.md' },
    { filename: 'site/index.md' },
  ];
  const { github, calls } = historyFixture(history, files);
  const result = await summary.changes(github, summaryContext, h('0'), h('a'));
  assert.deepEqual(calls.commits, [h('a'), h('b'), h('c'), h('d')]);
  // Files come from the comparison's first page only: later pages carry none.
  assert.deepEqual(
    calls.compare.map((call) => [call.basehead, call.page]),
    [[h('0') + '...' + h('a'), 1]]
  );
  assert.deepEqual(result.prs, [
    { number: 263, title: 'Accept an automatic candidate' },
    { number: 255, title: '(no title)' },
    { number: null, sha: h('c'), title: 'Pass the publication route' },
    { number: null, sha: h('d'), title: 'Merge pull request #9 from x/y' },
  ]);
  assert.deepEqual(result.site, ['site/index.md', 'site/research/new.md', 'site/research/old.md']);
  assert.equal(result.complete, true);
  const same = await summary.changes(historyFixture([], []).github, summaryContext, h('a'), h('a'));
  assert.deepEqual(same, { prs: [], site: [], complete: true });
  // A walk that does not reach the production source within its bound.
  const { walkLimit } = require('../tools/staging/main-restage.cjs');
  const long = Array.from({ length: walkLimit + 10 }, (_, index) => ({
    sha: 'x' + index,
    parents: ['x' + (index + 1)],
    message: 'Step ' + index,
  }));
  const cut = await summary.changes(historyFixture(long, []).github, summaryContext, h('0'), 'x0');
  assert.equal(cut.prs.length, walkLimit + 1);
  assert.equal(cut.complete, false);
  // GitHub lists at most 300 files: a full list may be cut short.
  const many = Array.from({ length: 300 }, (_, index) => ({ filename: 'site/p' + index + '.md' }));
  const full = await summary.changes(
    historyFixture([merge(h('a'), h('0'), 1, 'x')], many).github,
    summaryContext,
    h('0'),
    h('a')
  );
  assert.equal(full.site.length, 300);
  assert.equal(full.complete, false);
});

test('the production Approve summary takes the page its candidate run published', async () => {
  const run = { id: 700, head_sha: h('a') };
  const status = (fields) => ({
    state: 'success',
    log_url: 'https://github.com/' + repo + '/actions/runs/700/job/1',
    environment_url: 'https://e32f24d5.oborskyi-author-ci-staging.pages.dev',
    ...fields,
  });
  const fixture = (statuses) => ({
    rest: {
      repos: {
        listDeployments: async (params) => {
          assert.equal(params.environment, 'preview');
          assert.equal(params.sha, h('a'));
          return { data: statuses.map((_, index) => ({ id: index + 1 })) };
        },
        listDeploymentStatuses: async ({ deployment_id }) => ({
          data: [statuses[deployment_id - 1]],
        }),
      },
    },
  });
  const page = 'https://e32f24d5.oborskyi-author-ci-staging.pages.dev';
  assert.equal(
    await summary.candidatePage(
      fixture([
        status({ log_url: 'https://github.com/' + repo + '/actions/runs/701/job/1' }),
        status(),
      ]),
      summaryContext,
      run
    ),
    page
  );
  for (const fields of [
    { state: 'in_progress' },
    { environment_url: 'https://example.com' },
    { environment_url: 'https://e32f24d5.other-project.pages.dev' },
    { environment_url: '' },
    { log_url: 'https://github.com/' + repo + '/actions/runs/7000/job/1' },
  ])
    assert.equal(await summary.candidatePage(fixture([status(fields)]), summaryContext, run), null);
});

test('both Approve summaries say what the Approve does and carry the checklist', () => {
  const facts = {
    main: h('a'),
    releasePR: 263,
    current: { tag: 'prod-2026-12-02.1', sourceCommit: h('0') },
    diff: {
      prs: [
        { number: 263, title: 'Accept an automatic candidate' },
        { number: null, sha: h('c'), title: 'Open <details> early' },
      ],
      site: [],
      complete: true,
    },
    page: 'https://e32f24d5.oborskyi-author-ci-staging.pages.dev',
    run: { id: 700 },
    missing: [],
  };
  const preview = summary.render('preview', facts);
  assert.match(preview, /only to a separate preview address/);
  assert.match(preview, /Production now: `prod-2026-12-02\.1`/);
  assert.match(preview, /from PR #263/);
  assert.ok(preview.includes(summary.stagingURL));
  assert.match(preview, /Commits on main since production \(2\)/);
  assert.match(preview, /- #263 Accept an automatic candidate/);
  // Commit text cannot open HTML elements in the summary.
  assert.match(preview, /`cccccccccccc`.* Open &lt;details&gt; early \(not a PR merge\)/);
  assert.doesNotMatch(preview, /<details>/);
  assert.match(preview, /No path under `site\/` changed/);
  assert.doesNotMatch(preview, /Candidate page/);
  assert.doesNotMatch(preview, /may be incomplete/);
  // Without an explicit release PR, the newest PR merge on main names it.
  assert.match(summary.render('preview', { ...facts, releasePR: null }), /from PR #263/);
  const production = summary.render('production', {
    ...facts,
    diff: { ...facts.diff, site: ['site/index.md'], complete: false },
    missing: ['candidate page (x)'],
  });
  assert.match(production, /publishes this candidate to https:\/\/vitaliioborskyi\.ai/);
  assert.match(production, /Reject leaves production unchanged/);
  assert.match(production, /Candidate page: https:\/\/e32f24d5\./);
  assert.match(production, /actions\/runs\/700/);
  assert.match(production, /1 path\(s\) under `site\/` changed:\n- `site\/index\.md`/);
  assert.match(production, /may be incomplete/);
  assert.match(production, /Not available in this summary: candidate page \(x\)\./);
  const pageless = summary.render('production', { ...facts, page: null });
  assert.match(pageless, /Candidate page: not found here; open the `publish` job/);
  const empty = summary.render('preview', {
    ...facts,
    diff: { prs: [], site: [], complete: true },
  });
  assert.match(empty, /Commits on main since production \(0\)\n\nNone\./);
  for (const text of [preview, production])
    for (const item of summary.checklist) assert.ok(text.includes('- [ ] ' + item));
  assert.equal(summary.checklist.length, 4);
});

test('an Approve summary that cannot finish in time gives way and stops its reads', async () => {
  const warnings = [];
  const written = [];
  const core = {
    warning: (text) => warnings.push(text),
    summary: { addRaw: (text) => written.push(text), write: async () => {} },
  };
  const calls = [];
  // A read that only ends when its request is aborted, as a slow GitHub API would.
  const slow = (name) => (params) => {
    calls.push({ name, signal: params.request?.signal });
    return new Promise((_, reject) =>
      params.request.signal.addEventListener('abort', () => reject(params.request.signal.reason))
    );
  };
  const github = {
    rest: {
      repos: {
        listDeployments: slow('listDeployments'),
        listDeploymentStatuses: slow('listDeploymentStatuses'),
        getCommit: slow('getCommit'),
        compareCommitsWithBasehead: slow('compareCommitsWithBasehead'),
      },
    },
    paginate: async (method, params) => (await method(params)).data,
  };
  const run = { id: 700, head_sha: h('a') };
  assert.equal(
    await summary.write(core, github, summaryContext, 'production', { main: h('a'), run }, 5),
    null
  );
  await new Promise((resolve) => setImmediate(resolve));
  // The one read in flight was aborted, no later read started and nothing was written.
  assert.deepEqual(
    calls.map((call) => [call.name, call.signal.aborted]),
    [['listDeployments', true]]
  );
  assert.deepEqual(written, []);
  assert.deepEqual(warnings, ['Approve summary timed out']);
});

test('the production Approve summary never changes the planner decision', async () => {
  const run = {
    id: 11,
    run_attempt: 1,
    path: auto.candidatePath,
    head_branch: 'main',
    repository: { full_name: repo },
    head_repository: { full_name: repo },
    event: 'workflow_run',
    conclusion: 'success',
    head_sha: h('a'),
  };
  const context = { ...summaryContext, payload: { workflow_run: run } };
  const jobs = Symbol('jobs');
  const accepted = {
    id: 9,
    sha: h('0'),
    creator: { login: 'github-actions[bot]' },
    payload: { kind: 'accepted-production', tag: 'prod-2026-12-02.1', sourceCommit: h('0') },
  };
  const github = (broken) => {
    const fail = (name, value) => async (params) => {
      if (broken === name) throw Error(name + ' failed');
      return value(params);
    };
    const rest = {
      actions: { listJobsForWorkflowRunAttempt: jobs },
      repos: {
        listDeployments: fail('deployments', ({ environment }) => ({
          data: environment === 'production' ? [accepted] : [{ id: 20 }],
        })),
        listDeploymentStatuses: fail('statuses', ({ deployment_id }) => ({
          data: [
            deployment_id === 9
              ? { state: 'success' }
              : {
                  state: 'success',
                  log_url: 'https://github.com/' + repo + '/actions/runs/11/job/2',
                  environment_url: 'https://e32f24d5.oborskyi-author-ci-staging.pages.dev',
                },
          ],
        })),
        getCommit: fail('commits', ({ ref }) => {
          assert.equal(ref, h('a'));
          return {
            data: {
              sha: h('a'),
              commit: { message: 'Merge pull request #263 from oborskyivitalii/work/x\n\nAccept' },
              parents: [{ sha: h('0') }, { sha: h('f') }],
            },
          };
        }),
        compareCommitsWithBasehead: fail('compare', () => ({ data: { files: [] } })),
      },
    };
    return {
      rest,
      paginate: async (endpoint, params) =>
        endpoint === jobs
          ? ['resolve', 'build', 'publish', 'http'].map((name) => ({ name, conclusion: 'success' }))
          : (await endpoint(params)).data,
    };
  };
  const core = () => {
    const state = { outputs: {}, text: '' };
    state.core = {
      setOutput: (key, value) => (state.outputs[key] = value),
      notice: () => {},
      warning: () => {},
      summary: { addRaw: (text) => (state.text += text), write: async () => {} },
    };
    return state;
  };
  const healthy = core();
  assert.equal(await auto.productionPlan(github(null), context, healthy.core), true);
  assert.deepEqual(healthy.outputs, { proceed: 'true', candidate_run: '11' });
  assert.match(
    healthy.text,
    /Candidate page: https:\/\/e32f24d5\.oborskyi-author-ci-staging\.pages\.dev/
  );
  assert.match(healthy.text, /Production now: `prod-2026-12-02\.1`/);
  assert.match(healthy.text, /- #263 Accept/);
  for (const broken of ['deployments', 'statuses', 'commits', 'compare']) {
    const state = core();
    assert.equal(await auto.productionPlan(github(broken), context, state.core), true);
    assert.deepEqual(state.outputs, healthy.outputs);
    assert.match(state.text, /Not available in this summary: /);
    for (const item of summary.checklist) assert.ok(state.text.includes(item));
  }
  const throwing = core();
  throwing.core.summary.write = async () => {
    throw Error('summary file unavailable');
  };
  assert.equal(await auto.productionPlan(github(null), context, throwing.core), true);
  assert.deepEqual(throwing.outputs, healthy.outputs);
  // A candidate that planned no publication asks for no Approve: no summary.
  const idle = core();
  const quiet = github(null);
  quiet.paginate = async () => [{ name: 'resolve', conclusion: 'success' }];
  assert.equal(await auto.productionPlan(quiet, context, idle.core), false);
  assert.deepEqual(idle.outputs, { proceed: 'false', candidate_run: '11' });
  assert.equal(idle.text, '');
});

test('the candidate shows the preview Approve summary and records its page URL', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const yaml = require('../tools/quality/toolchain/node_modules/yaml');
  const root = path.join(__dirname, '..');
  const workflow = yaml.parse(
    fs.readFileSync(path.join(root, '.github/workflows/site-release-candidate.yml'), 'utf8')
  );
  assert.deepEqual(workflow.jobs.publish.environment, {
    name: 'preview',
    url: '${{ steps.deploy.outputs.deployment-url }}',
  });
  assert.ok(workflow.jobs.publish.steps.some((step) => step.id === 'deploy'));
  // The resolve job writes the summary only for a publish decision, after its outputs.
  const source = fs.readFileSync(path.join(root, 'tools/release/auto.cjs'), 'utf8');
  const resolve = source.slice(source.indexOf('async function candidateResolve('));
  const body = resolve.slice(0, resolve.indexOf('\n}\n'));
  assert.ok(
    body.indexOf("route: 'auto'") < body.indexOf("approvalSummary(core, github, context, 'preview'")
  );
  assert.match(
    body,
    /if \(decision\.action === 'publish'\)\n\s*await approvalSummary\(core, github, context, 'preview'/
  );
});
