'use strict';
// Issue 221 AC04 (owner decisions D-1, D-2, D-4, D-7; plan revision 3.4): the
// main restage decision, attested eligibility records, the record readers of
// production and content baseline, and merge-base binding.
const test = require('node:test');
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const restage = require('../tools/staging/main-restage.cjs');
const lock = require('../tools/staging/lock.cjs');
const policy = require('../tools/release/staging-policy.cjs');
const deliveryGit = require('../tools/quality/delivery-git.cjs');

const sha = (n) => String(n).repeat(40).slice(0, 40);
const M = sha('a'),
  H = sha('b'),
  L = sha('c'),
  X = sha('d'),
  T = sha('e');
const repo = { owner: 'oborskyivitalii', repo: 'oborskyivitalii' };
const context = { repo };
const digest = { algorithm: 'sha256-manifest', version: 1, manifestSha256: 'f'.repeat(64) };

function fields(overrides = {}) {
  return {
    main: M,
    tree: T,
    digest,
    basis: 'restaged',
    from: null,
    trust: 'owner-merge',
    pr: { number: 7, head: H },
    run: 100,
    attempt: 1,
    controller: L,
    ...overrides,
  };
}

test('decide: violation always restages, even with equal output (AC03)', () => {
  const stagedHead = {
    accepted: true,
    twoParent: true,
    equal: true,
    range: [{ sha: M, trust: 'violation' }],
  };
  assert.deepEqual(
    restage.decide({ main: M, ownerTrust: 'violation', stagedHead, carried: null }),
    {
      action: 'restage',
      reason: 'owner-merge violation always restages',
      trust: 'violation',
    }
  );
});

test('decide: staged-head, carried, drift and superseded', () => {
  const range = [{ sha: M, trust: 'owner-merge' }];
  const stagedHead = {
    accepted: true,
    twoParent: true,
    equal: true,
    head: H,
    run: 5,
    attempt: 2,
    range,
  };
  assert.deepEqual(restage.decide({ main: M, ownerTrust: 'owner-merge', stagedHead }), {
    action: 'record',
    basis: 'staged-head',
    trust: 'owner-merge',
    from: { kind: 'staging', head: H, run: 5, attempt: 2 },
  });
  // A squash or rebase merge (not two parents) never takes staged-head.
  assert.equal(
    restage.decide({
      main: M,
      ownerTrust: 'owner-merge',
      stagedHead: { ...stagedHead, twoParent: false },
    }).action,
    'restage'
  );
  const carried = {
    record: { main: L, run: 9, attempt: 1, trust: 'owner-merge' },
    equal: true,
    range,
  };
  assert.deepEqual(restage.decide({ main: M, ownerTrust: 'owner-merge', carried }), {
    action: 'record',
    basis: 'carried',
    trust: 'owner-merge',
    from: { kind: 'record', main: L, run: 9, attempt: 1 },
  });
  assert.deepEqual(
    restage.decide({ main: M, ownerTrust: 'owner-merge', carried: { ...carried, equal: false } }),
    { action: 'restage', reason: 'drift', trust: 'owner-merge' }
  );
  assert.equal(
    restage.decide({ main: M, ownerTrust: 'owner-merge', descendant: X }).action,
    'superseded'
  );
});

test('trust: a violation in the range taints, a restaged owner record clears, a direct push fails closed', () => {
  // M-5: violation merge X after the merge-base, then staged-head M.
  const range = [
    { sha: M, trust: 'owner-merge' },
    { sha: X, trust: 'violation' },
  ];
  const stagedHead = {
    accepted: true,
    twoParent: true,
    equal: true,
    head: H,
    run: 5,
    attempt: 1,
    range,
  };
  assert.equal(
    restage.decide({ main: M, ownerTrust: 'owner-merge', stagedHead }).trust,
    'violation'
  );
  assert.equal(
    restage.decide({
      main: M,
      ownerTrust: 'owner-merge',
      stagedHead: { ...stagedHead, cleared: new Set([X]) },
    }).trust,
    'owner-merge'
  );
  // A carry inherits the taint of its source record.
  assert.equal(restage.rangeTrust('violation', [{ sha: M, trust: 'owner-merge' }]), 'violation');
  // A first-parent commit with no merged PR (direct push) gives no trust: restage.
  const pushed = [{ sha: X, trust: null }];
  assert.equal(restage.rangeTrust('owner-merge', pushed), null);
  assert.equal(
    restage.decide({
      main: M,
      ownerTrust: 'owner-merge',
      stagedHead: { ...stagedHead, range: pushed },
    }).action,
    'restage'
  );
});

test('records: shape, production eligibility, artifact name and the newest run wins', () => {
  const value = restage.record(fields());
  assert.equal(value.kind, 'main-eligibility');
  assert.equal(restage.productionEligible(value), true);
  assert.equal(restage.productionEligible(restage.record(fields({ trust: 'violation' }))), false);
  assert.throws(() => restage.record(fields({ basis: 'carried' })), /needs its source/);
  assert.throws(
    () => restage.record(fields({ from: { kind: 'record', run: 1, attempt: 1 } })),
    /no source/
  );
  assert.throws(
    () =>
      restage.record(fields({ basis: 'carried', from: { kind: 'staging', run: 1, attempt: 1 } })),
    /Expected values to be strictly equal/
  );
  assert.throws(
    () => restage.record(fields({ digest: { ...digest, manifestSha256: 'x' } })),
    /digest/
  );
  assert.equal(restage.artifactName(M, 100, 2), 'main-eligibility-' + M + '-100-2');
  const pick = restage.choose([
    { run: 5, attempt: 3 },
    { run: 9, attempt: 1 },
    { run: 9, attempt: 2 },
  ]);
  assert.deepEqual(pick, { run: 9, attempt: 2 });
  assert.equal(restage.choose([]), null);
});

test('source run, owning issue and dispatch controller', () => {
  const run = {
    path: '.github/workflows/site-staging-merge.yml',
    event: 'pull_request',
    head_repository: { full_name: 'oborskyivitalii/oborskyivitalii' },
    head_sha: H,
    id: 42,
  };
  assert.deepEqual(restage.sourceRun({ repo, payload: { workflow_run: run } }), {
    head: H,
    run: 42,
  });
  assert.equal(
    restage.sourceRun({ repo, payload: { workflow_run: { ...run, event: 'push' } } }),
    null
  );
  assert.equal(
    restage.sourceRun({
      repo,
      payload: { workflow_run: { ...run, head_repository: { full_name: 'fork/oborskyivitalii' } } },
    }),
    null
  );
  assert.equal(restage.owningIssue('Intent\n\nRefs #221\n'), 221);
  assert.equal(restage.owningIssue('References #12'), 12);
  assert.equal(restage.owningIssue('No issue here'), null);
});

test('lock: one holder format serves PR staging and the main restage', () => {
  const ctx = { runId: 77 };
  assert.deepEqual(lock.mainHolderOf(ctx, M, 2), { kind: 'main', run: 77, attempt: 2, main: M });
  assert.deepEqual(lock.holderOf(ctx, 5, H, 1), { run: 77, attempt: 1, pr: 5, source: H });
  const line = lock.holderLine(lock.mainHolderOf(ctx, M, 2));
  assert.deepEqual(lock.parseHolder(line), { kind: 'main', run: 77, attempt: 2, main: M });
});

function certificate(overrides = {}) {
  return {
    runInvocationURI:
      'https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/100/attempts/1',
    githubWorkflowTrigger: 'workflow_run',
    sourceRepositoryRef: 'refs/heads/main',
    buildConfigURI: restage.signerIdentity(context),
    ...overrides,
  };
}
function runner(cert, status = 0) {
  const calls = [];
  const fn = (command, args) => {
    calls.push([command, ...args]);
    return {
      status,
      stdout: JSON.stringify([{ verificationResult: { signature: { certificate: cert } } }]),
      stderr: status ? 'no matching attestation' : '',
    };
  };
  fn.calls = calls;
  return fn;
}

test('attestation: only the record job of this workflow on main, in the same run attempt, is authority', () => {
  const ok = runner(certificate());
  restage.verifyAttestation(context, 'r.json', { run: 100, attempt: 1 }, ok);
  const args = ok.calls[0];
  assert.equal(args[0], 'gh');
  assert.ok(args.includes('--deny-self-hosted-runners'));
  assert.equal(args[args.indexOf('--cert-identity') + 1], restage.signerIdentity(context));
  assert.match(restage.signerIdentity(context), /site-main-restage\.yml@refs\/heads\/main$/);
  for (const [cert, message] of [
    [
      certificate({ runInvocationURI: certificate().runInvocationURI.replace('/1', '/2') }),
      /another run attempt/,
    ],
    [certificate({ githubWorkflowTrigger: 'pull_request' }), /unexpected event/],
    [certificate({ sourceRepositoryRef: 'refs/heads/feature' }), /not signed on main/],
    [
      certificate({
        buildConfigURI: 'https://github.com/x/y/.github/workflows/z.yml@refs/heads/main',
      }),
      /build config/,
    ],
  ])
    assert.throws(
      () => restage.verifyAttestation(context, 'r.json', { run: 100, attempt: 1 }, runner(cert)),
      message
    );
  assert.throws(
    () =>
      restage.verifyAttestation(
        context,
        'r.json',
        { run: 100, attempt: 1 },
        runner(certificate(), 1)
      ),
    /did not verify/
  );
});

// A GitHub stub that lists record artifacts of completed restage runs.
function recordsGitHub(entries) {
  const runs = [...new Set(entries.map((entry) => entry.run))].map((id) => ({
    id,
    path: restage.workflow,
    head_branch: 'main',
    event: 'workflow_run',
  }));
  return {
    paginate: async (method, params) => method(params),
    rest: {
      actions: {
        listWorkflowRuns: async () => runs,
        listWorkflowRunArtifacts: async ({ run_id }) =>
          entries
            .filter((entry) => entry.run === run_id)
            .map((entry) => ({
              id: entry.run * 10 + entry.attempt,
              name: restage.artifactName(entry.value.main, entry.run, entry.attempt),
              expired: false,
            })),
        listJobsForWorkflowRunAttempt: async () => [{ name: 'record', conclusion: 'success' }],
      },
    },
  };
}
function downloadFor(entries) {
  return async (id) => {
    const entry = entries.find((item) => item.run * 10 + item.attempt === id);
    return { file: 'record-' + id + '.json', value: entry.value };
  };
}
function attestingRunner() {
  return (command, args) => {
    const id = Number(args[2].match(/record-(\d+)/)[1]);
    const run = Math.floor(id / 10),
      attempt = id % 10;
    return {
      status: 0,
      stdout: JSON.stringify([
        {
          verificationResult: {
            signature: {
              certificate: certificate({
                runInvocationURI:
                  'https://github.com/oborskyivitalii/oborskyivitalii/actions/runs/' +
                  run +
                  '/attempts/' +
                  attempt,
              }),
            },
          },
        },
      ]),
      stderr: '',
    };
  };
}

test('acceptedFromRecord follows a carried chain to the restage that staged the bytes', async () => {
  const base = restage.record(fields({ main: L, run: 50, attempt: 1, tree: T }));
  const carried = restage.record(
    fields({
      basis: 'carried',
      from: { kind: 'record', main: L, run: 50, attempt: 1 },
      run: 60,
      attempt: 1,
    })
  );
  const entries = [
    { run: 50, attempt: 1, value: base },
    { run: 60, attempt: 1, value: carried },
  ];
  const proof = await restage.acceptedFromRecord({
    github: recordsGitHub(entries),
    context,
    main: M,
    requireTrust: true,
    download: downloadFor(entries),
    runner: attestingRunner(),
  });
  assert.equal(proof.record.run, 60);
  assert.deepEqual(
    proof.chain.map((entry) => entry.basis),
    ['carried', 'restaged']
  );
  assert.deepEqual(proof.staging, { kind: 'restage', main: L, tree: T, run: 50, attempt: 1 });
});

test('acceptedFromRecord: staged-head names the PR staging run; violation and missing records are refused', async () => {
  const head = restage.record(
    fields({
      basis: 'staged-head',
      from: { kind: 'staging', head: H, run: 30, attempt: 2 },
      run: 61,
    })
  );
  let entries = [{ run: 61, attempt: 1, value: head }];
  const args = () => ({
    github: recordsGitHub(entries),
    context,
    main: M,
    requireTrust: true,
    download: downloadFor(entries),
    runner: attestingRunner(),
  });
  assert.deepEqual((await restage.acceptedFromRecord(args())).staging, {
    kind: 'pr',
    pr: 7,
    head: H,
    run: 30,
    attempt: 2,
  });
  entries = [
    { run: 62, attempt: 1, value: restage.record(fields({ trust: 'violation', run: 62 })) },
  ];
  await assert.rejects(restage.acceptedFromRecord(args()), /no automatic production/);
  // Content-baseline reuse does not require owner trust.
  assert.equal(
    (await restage.acceptedFromRecord({ ...args(), requireTrust: false })).record.trust,
    'violation'
  );
  entries = [];
  await assert.rejects(restage.acceptedFromRecord(args()), /no attested main eligibility record/);
  // An unverifiable record is ignored, never authority.
  entries = [{ run: 63, attempt: 1, value: restage.record(fields({ run: 63 })) }];
  await assert.rejects(
    restage.acceptedFromRecord({ ...args(), runner: runner(certificate(), 1) }),
    /no attested main eligibility record/
  );
});

test('evaluate: staged-head when the tested head output equals main and no newer record exists', async () => {
  const github = {
    paginate: async (method, params) => method(params),
    rest: {
      actions: { listWorkflowRuns: async () => [] },
      repos: {
        getBranch: async () => ({ data: { commit: { sha: M } } }),
        getCommit: async ({ ref }) => ({
          data: {
            sha: ref,
            commit: { tree: { sha: T } },
            parents: ref === M ? [{ sha: L }, { sha: H }] : [],
          },
        }),
        listPullRequestsAssociatedWithCommit: async () => ({ data: [] }),
      },
    },
  };
  const decision = await restage.evaluate({
    github,
    context,
    merge: { main: M, pr: { number: 7, head: H }, ownerMerge: true },
    head: { sha: M, tree: T, parents: [L, H] },
    output: {
      status: 'built',
      manifestSha256: digest.manifestSha256,
      algorithm: digest.algorithm,
      version: 1,
    },
    compareEqual: true,
    stagedHead: { run: 30, attempt: 1 },
    git: { mergeBase: () => L, firstParentRange: () => [M] },
  });
  assert.equal(decision.action, 'record');
  assert.equal(decision.basis, 'staged-head');
  assert.equal(decision.base, L);
  // A failed digest or an unequal comparison restages.
  for (const changed of [{ output: { status: 'failed' } }, { compareEqual: false }]) {
    const other = await restage.evaluate({
      github,
      context,
      merge: { main: M, pr: { number: 7, head: H }, ownerMerge: true },
      head: { sha: M, tree: T, parents: [L, H] },
      output: {
        status: 'built',
        manifestSha256: digest.manifestSha256,
        algorithm: digest.algorithm,
        version: 1,
      },
      compareEqual: true,
      stagedHead: { run: 30, attempt: 1 },
      git: { mergeBase: () => L, firstParentRange: () => [M] },
      ...changed,
    });
    assert.equal(other.action, 'restage');
  }
});

test('production authentication falls back to a record only for a drifted merge', async () => {
  const pr = {
    number: 7,
    merged: true,
    base: { ref: 'main', repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    head: { sha: H, repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    merge_commit_sha: M,
    merged_by: { login: 'someone-else' },
  };
  const github = {
    paginate: async (method, params) => method(params),
    rest: {
      pulls: { get: async () => ({ data: pr }), listEvents: async () => ({ data: [] }) },
      issues: { listEvents: async () => [] },
      actions: { listWorkflowRuns: async () => [] },
    },
  };
  // A non-owner merge is not a drift: the typed fallback does not apply.
  await assert.rejects(
    policy.authenticate(github, context, 7, M),
    (error) => error.code !== 'MERGED_TREE_DIFFERS'
  );
  // The record path names the PR whose merge commit is the release SHA.
  await assert.rejects(
    policy.authenticateRecord(github, context, pr, X, {}),
    /PR whose merge commit is the release SHA/
  );
  await assert.rejects(
    policy.authenticateRecord(github, context, pr, M, {
      download: async () => ({}),
      runner: () => ({}),
    }),
    /no attested main eligibility record/
  );
});

test('production binding: three plain manifests must be equal', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'record-binding-'));
  const staged = path.join(temporary, 'staged');
  fs.mkdirSync(path.join(staged, 'generation/public'), { recursive: true });
  fs.writeFileSync(path.join(staged, 'generation/public/index.html'), '<p>same</p>\n');
  const digestTool = require('../tools/quality/output-digest.cjs');
  const stagedManifest = digestTool.manifest(path.join(staged, 'generation/public')).digest;
  const plain = path.join(temporary, 'plain.json');
  const write = (side) =>
    fs.writeFileSync(
      plain,
      JSON.stringify({
        kind: 'output-digest-build',
        version: digestTool.version,
        algorithm: digestTool.algorithm,
        side,
      })
    );
  write({ commit: M, status: 'built', digest: stagedManifest });
  const binding = policy.recordBinding({ sourceCommit: M }, staged, plain);
  assert.equal(binding.production, binding.staged);
  write({ commit: X, status: 'built', digest: stagedManifest });
  assert.throws(
    () => policy.recordBinding({ sourceCommit: M }, staged, plain),
    /names another commit/
  );
  write({ commit: M, status: 'failed', digest: null });
  assert.throws(() => policy.recordBinding({ sourceCommit: M }, staged, plain), /plain build/);
  assert.throws(
    () => policy.recordBinding({ sourceCommit: M }, staged, null),
    /requires the plain build/
  );
  fs.rmSync(temporary, { recursive: true, force: true });
});

function gitRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-base-'));
  const run = (...args) =>
    cp
      .execFileSync('git', args, {
        cwd: root,
        encoding: 'utf8',
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 't',
          GIT_AUTHOR_EMAIL: 't@e',
          GIT_COMMITTER_NAME: 't',
          GIT_COMMITTER_EMAIL: 't@e',
        },
      })
      .trim();
  run('init', '-q', '-b', 'main');
  const commit = (name) => {
    fs.writeFileSync(path.join(root, name), name);
    run('add', name);
    run('commit', '-q', '-m', name);
    return run('rev-parse', 'HEAD');
  };
  return { root, run, commit };
}

test('base binding: a PR behind main uses its merge-base; criss-cross history fails closed', () => {
  const g = gitRepo();
  const base = g.commit('base');
  g.run('checkout', '-q', '-b', 'pr');
  const head = g.commit('pr');
  g.run('checkout', '-q', 'main');
  const ahead = g.commit('main-later');
  assert.equal(deliveryGit.mergeBase(g.root, ahead, head), base);
  // Criss-cross: two branches each merge the other's tip.
  g.run('checkout', '-q', '-b', 'a', base);
  const a1 = g.commit('a1');
  g.run('checkout', '-q', '-b', 'b', base);
  const b1 = g.commit('b1');
  g.run('checkout', '-q', 'a');
  g.run('merge', '-q', '--no-edit', b1);
  const a2 = g.run('rev-parse', 'HEAD');
  g.run('checkout', '-q', 'b');
  g.run('merge', '-q', '--no-edit', a1);
  const b2 = g.run('rev-parse', 'HEAD');
  assert.throws(() => deliveryGit.mergeBase(g.root, a2, b2), /2 merge-bases with main/);
  fs.rmSync(g.root, { recursive: true, force: true });
});

test('static: only the record job signs, nothing reusable calls the restage, and the artifacts match production', () => {
  const read = (name) =>
    fs.readFileSync(path.join(__dirname, '../.github/workflows', name), 'utf8');
  const text = read('site-main-restage.yml');
  const yaml = require('../tools/quality/toolchain/node_modules/yaml');
  const workflow = yaml.parse(text);
  assert.equal(
    Object.hasOwn(workflow.on, 'workflow_call'),
    false,
    'the restage is never a reusable workflow'
  );
  assert.equal(workflow.permissions['id-token'], undefined);
  const signing = Object.entries(workflow.jobs)
    .filter(
      ([, job]) =>
        job.permissions?.['id-token'] === 'write' || job.permissions?.attestations === 'write'
    )
    .map(([name]) => name);
  assert.deepEqual(signing, ['record']);
  assert.equal(workflow.jobs.full.permissions, undefined);
  assert.equal(workflow.jobs.full.secrets, undefined, 'the reusable checks get no secrets');
  // The record job runs controller code only: no checkout of the candidate.
  for (const step of workflow.jobs.record.steps)
    if (step.with?.ref !== undefined) assert.equal(step.with.ref, '${{ github.sha }}');
  // The required checks never wait for the restage.
  for (const name of ['site-change-admission.yml', 'site-auto-stage.yml'])
    if (fs.existsSync(path.join(__dirname, '../.github/workflows', name)))
      assert.doesNotMatch(read(name), /Site main restage/);
  // Production reuses a restage run through the same artifact names as PR staging.
  const names = policy.names('${{ github.run_id }}', '${{ github.run_attempt }}');
  for (const name of [names.public, names.reports[0], names.reports[5]])
    assert.ok(text.includes('name: ' + name), name);
  for (const job of restage.restageJobs.filter((name) => !name.startsWith('full / ')))
    assert.ok(workflow.jobs[job], 'restage job table names a missing job: ' + job);
  assert.ok(
    text.includes(
      'main-eligibility-${{ needs.resolve.outputs.main }}-${{ github.run_id }}-${{ github.run_attempt }}'
    )
  );
});
