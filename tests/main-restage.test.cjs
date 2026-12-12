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
    {
      action: 'restage',
      reason: 'drift: output differs from the record of cccccccccccc',
      trust: 'owner-merge',
    }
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
  // An owner merge that would inherit the taint restages instead.
  assert.equal(
    restage.decide({ main: M, ownerTrust: 'owner-merge', stagedHead }).reason,
    'inherited owner-merge violation; the restage clears it'
  );
  assert.equal(
    restage.decide({
      main: M,
      ownerTrust: 'owner-merge',
      stagedHead: { ...stagedHead, cleared: new Set([X]) },
    }).reason,
    'inherited owner-merge violation; the restage clears it' // a violation is cleared only by a newer restaged owner record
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
let evidenceExpiry = '2099-01-01T00:00:00Z';
// Per-run and per-artifact override of the evidence expiry (round 3 WB3-3).
let evidenceExpiryOf = () => evidenceExpiry;
// The run attempt whose evidence a run lists (round 4 WB4-6).
let evidenceAttemptOf = () => 1;
function evidenceArtifacts(run, attempt) {
  const names = policy.names(run, attempt);
  return [names.public, names.gate, ...names.reports].map((name, i) => ({
    id: run * 1000 + i,
    name,
    expired: false,
    expires_at: evidenceExpiryOf(run, name),
  }));
}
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
        listWorkflowRunArtifacts: async ({ run_id }) => [
          ...entries
            .filter((entry) => entry.run === run_id)
            .map((entry) => ({
              id: entry.run * 10 + entry.attempt,
              name: restage.artifactName(entry.value.main, entry.run, entry.attempt),
              expired: false,
            })),
          // The staging evidence a record chain's root needs (kept 30 days).
          ...evidenceArtifacts(run_id, evidenceAttemptOf(run_id)),
        ],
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
      actions: {
        listWorkflowRuns: async () => [],
        listWorkflowRunArtifacts: async ({ run_id }) =>
          evidenceArtifacts(run_id, evidenceAttemptOf(run_id)),
      },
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
    git: { mergeBase: () => L, firstParentRange: () => [M], sameRendition: () => true },
  });
  assert.equal(decision.action, 'record');
  assert.equal(decision.basis, 'staged-head');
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
      git: { mergeBase: () => L, firstParentRange: () => [M], sameRendition: () => true },
      ...changed,
    });
    assert.equal(other.action, 'restage');
  }
});

test('production authentication falls back to a record only for a drifted or waived-head merge', async () => {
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
  assert.doesNotMatch(read('change-admission.yml'), /Site main restage/);
  const review = yaml.parse(read('site-color-review.yml'));
  assert.doesNotMatch(JSON.stringify(review.on), /Site main restage/);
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

// ---- Round 1 corrections (review/issue-221/2026-12-01-ac04b-review-rounds.md) ----

function prGitHub({ mergedBy = 'oborskyivitalii', events = [], autoMerge = null } = {}) {
  const pr = {
    number: 7,
    merged_by: { login: mergedBy },
    auto_merge: autoMerge,
    merged_at: 'x',
    merge_commit_sha: M,
  };
  return {
    paginate: async (method, params) => method(params),
    rest: {
      issues: { listEventsForTimeline: async () => events },
      pulls: { get: async () => ({ data: pr }) },
      repos: { listPullRequestsAssociatedWithCommit: async () => ({ data: [pr] }) },
    },
  };
}

test('owner merge uses the AC03 timeline rule: auto-merge ever enabled is a violation', async () => {
  const clean = prGitHub();
  assert.equal(await restage.ownerMerge(clean, context, (await clean.rest.pulls.get()).data), true);
  assert.equal(await restage.mergeTrust(clean, context, M), 'owner-merge');
  for (const event of ['auto_merge_enabled', 'auto_squash_enabled', 'auto_rebase_enabled']) {
    const enabled = prGitHub({ events: [{ event }, { event: 'auto_merge_disabled' }] });
    assert.equal(
      await restage.ownerMerge(enabled, context, (await enabled.rest.pulls.get()).data),
      false,
      event
    );
    assert.equal(await restage.mergeTrust(enabled, context, M), 'violation', event);
  }
  const other = prGitHub({ mergedBy: 'someone-else' });
  assert.equal(await restage.mergeTrust(other, context, M), 'violation');
  const timelineDown = prGitHub();
  timelineDown.rest.issues.listEventsForTimeline = async () => {
    throw Object.assign(new Error('Server Error'), { status: 500 });
  };
  await assert.rejects(
    restage.mergeTrust(timelineDown, context, M),
    /Server Error/,
    'API failures are not trust'
  );
});

test('trust range: a later restaged owner record clears older violations; newer ones still taint', () => {
  const R = sha('1'),
    V = sha('2');
  const cleared = new Set([R]);
  // newest first: M, R (restaged, owner trust), V (violation, older)
  assert.equal(
    restage.rangeTrust(
      'owner-merge',
      [
        { sha: M, trust: 'owner-merge' },
        { sha: R, trust: 'owner-merge' },
        { sha: V, trust: 'violation' },
      ],
      cleared
    ),
    'owner-merge'
  );
  // V newer than R still taints.
  assert.equal(
    restage.rangeTrust(
      'owner-merge',
      [
        { sha: V, trust: 'violation' },
        { sha: R, trust: 'owner-merge' },
      ],
      cleared
    ),
    'violation'
  );
  // R also clears the taint of the carried source.
  assert.equal(
    restage.rangeTrust('violation', [{ sha: R, trust: 'owner-merge' }], cleared),
    'owner-merge'
  );
  assert.equal(restage.rangeTrust('violation', [{ sha: M, trust: 'owner-merge' }]), 'violation');
  // A carry from a tainted source restages instead of laundering or inheriting it.
  const carried = {
    record: { main: L, run: 9, attempt: 1, trust: 'violation' },
    equal: true,
    range: [{ sha: M, trust: 'owner-merge' }],
  };
  assert.equal(
    restage.decide({ main: M, ownerTrust: 'owner-merge', carried }).reason,
    'inherited owner-merge violation; the restage clears it'
  );
});

// A repository with first-parent history M -> L, and records for L (and others).
function historyGitHub(entries, { tip = M, extraCommits = {} } = {}) {
  const github = recordsGitHub(entries);
  const commits = { [M]: [L, H], [L]: [], ...extraCommits };
  github.rest.repos = {
    getBranch: async () => ({ data: { commit: { sha: tip } } }),
    getCommit: async ({ ref }) => ({
      data: {
        sha: ref,
        commit: { tree: { sha: T } },
        parents: (commits[ref] || []).map((s) => ({ sha: s })),
      },
    }),
    listPullRequestsAssociatedWithCommit: async () => ({ data: [] }),
  };
  return github;
}
const built = {
  status: 'built',
  manifestSha256: digest.manifestSha256,
  algorithm: digest.algorithm,
  version: 1,
};
function evaluateArgs(entries, overrides = {}) {
  return {
    github: historyGitHub(entries, overrides.history),
    context,
    merge: { main: M, pr: { number: 7, head: H }, ownerMerge: true },
    head: { sha: M, tree: T, parents: [L, H] },
    output: built,
    compareEqual: false,
    stagedHead: null,
    git: { mergeBase: () => L, firstParentRange: () => [M], sameRendition: () => true },
    download: downloadFor(entries),
    runner: attestingRunner(),
    ...overrides,
  };
}

test('evaluate carried: equal output carries L, a different manifest or algorithm restages', async () => {
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const carried = await restage.evaluate(evaluateArgs(entries));
  assert.deepEqual(carried, {
    action: 'record',
    basis: 'carried',
    trust: 'owner-merge',
    from: { kind: 'record', main: L, run: 50, attempt: 1 },
  });
  for (const output of [
    { ...built, manifestSha256: '0'.repeat(64) },
    { ...built, algorithm: 'other' },
    { ...built, version: 2 },
  ])
    assert.equal((await restage.evaluate(evaluateArgs(entries, { output }))).action, 'restage');
  // A range git cannot list fails closed.
  assert.equal(
    (
      await restage.evaluate(
        evaluateArgs(entries, {
          git: { mergeBase: () => L, firstParentRange: () => null, sameRendition: () => true },
        })
      )
    ).action,
    'restage'
  );
  // An owner dispatch always restages (D-7).
  assert.deepEqual(await restage.evaluate(evaluateArgs(entries, { force: true })), {
    action: 'restage',
    reason: 'owner dispatch retry',
    trust: 'owner-merge',
  });
});

test('evaluate: a newer main commit with a record supersedes; a violation merge restages', async () => {
  const N = sha('9');
  const entries = [{ run: 70, attempt: 1, value: restage.record(fields({ main: N, run: 70 })) }];
  const decision = await restage.evaluate(
    evaluateArgs(entries, { history: { tip: N, extraCommits: { [N]: [M] } } })
  );
  assert.deepEqual(decision, { action: 'superseded', reason: 'superseded by ' + N });
  const own = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  assert.equal(
    (
      await restage.evaluate(
        evaluateArgs(own, { merge: { main: M, pr: { number: 7, head: H }, ownerMerge: false } })
      )
    ).trust,
    'violation'
  );
});

test('evaluate: a carried chain production could not follow restages instead of carrying again', async () => {
  // L0 restaged, then L1..L(walkLimit) carried: the next carry would exceed the bound.
  const commits = Array.from({ length: restage.walkLimit + 1 }, (_, i) =>
    (i + 10).toString(16).padStart(40, '0')
  );
  const entries = commits.map((main, i) => ({
    run: 100 + i,
    attempt: 1,
    value: restage.record(
      fields({
        main,
        run: 100 + i,
        ...(i
          ? {
              basis: 'carried',
              from: { kind: 'record', main: commits[i - 1], run: 99 + i, attempt: 1 },
            }
          : {}),
      })
    ),
  }));
  const top = commits[commits.length - 1];
  const args = evaluateArgs(entries, { head: { sha: M, tree: T, parents: [top, H] } });
  args.github.rest.repos.getCommit = async ({ ref }) => ({
    data: {
      sha: ref,
      commit: { tree: { sha: T } },
      parents: ref === M ? [{ sha: top }, { sha: H }] : [],
    },
  });
  assert.equal((await restage.evaluate(args)).action, 'restage');
  // The same chain one link shorter still carries.
  const short = entries.slice(0, restage.walkLimit - 1);
  const shortTop = commits[restage.walkLimit - 2];
  const shortArgs = evaluateArgs(short, { head: { sha: M, tree: T, parents: [shortTop, H] } });
  shortArgs.github.rest.repos.getCommit = async ({ ref }) => ({
    data: {
      sha: ref,
      commit: { tree: { sha: T } },
      parents: ref === M ? [{ sha: shortTop }, { sha: H }] : [],
    },
  });
  assert.equal((await restage.evaluate(shortArgs)).basis, 'carried');
  // An expired (missing) root restages too.
  const expired = entries.slice(1, 3);
  const expiredArgs = evaluateArgs(expired, {
    head: { sha: M, tree: T, parents: [commits[2], H] },
  });
  expiredArgs.github.rest.repos.getCommit = async ({ ref }) => ({
    data: {
      sha: ref,
      commit: { tree: { sha: T } },
      parents: ref === M ? [{ sha: commits[2] }, { sha: H }] : [],
    },
  });
  assert.equal((await restage.evaluate(expiredArgs)).action, 'restage');
});

test('run outcome: an overtaken restage is superseded and neutral, failures say where they stopped', () => {
  assert.deepEqual(
    restage.outcome({ action: 'restage', promote: 'failure', mainMoved: true }).conclusion,
    'neutral'
  );
  assert.equal(
    restage.outcome({ action: 'restage', promote: 'failure', mainMoved: true }).outcome.action,
    'superseded'
  );
  const failed = restage.outcome({ action: 'restage', promote: 'success', record: 'failure' });
  assert.equal(failed.conclusion, 'failure');
  assert.equal(failed.outcome.reason, 'the record job failed after promotion');
  assert.doesNotMatch(restage.statusText(failed.outcome, M), /restage success/);
  assert.equal(restage.outcome({ disabled: true }).conclusion, 'neutral');
  assert.equal(
    restage.outcome({ action: 'record', record: 'success', decision: { action: 'record' } })
      .conclusion,
    'success'
  );
  assert.equal(
    restage.outcome({ action: 'superseded', decision: { action: 'superseded', reason: 'x' } })
      .conclusion,
    'neutral'
  );
});

test('acceptedFromRecord rejects a chain whose output changes or whose source attempt is missing', async () => {
  const base = restage.record(
    fields({ main: L, run: 50, digest: { ...digest, manifestSha256: '1'.repeat(64) } })
  );
  const carried = restage.record(
    fields({ basis: 'carried', from: { kind: 'record', main: L, run: 50, attempt: 1 }, run: 60 })
  );
  let entries = [
    { run: 50, attempt: 1, value: base },
    { run: 60, attempt: 1, value: carried },
  ];
  const args = () => ({
    github: recordsGitHub(entries),
    context,
    main: M,
    requireTrust: true,
    download: downloadFor(entries),
    runner: attestingRunner(),
  });
  await assert.rejects(restage.acceptedFromRecord(args()), /carried chain changed output/);
  entries = [
    { run: 50, attempt: 2, value: restage.record(fields({ main: L, run: 50, attempt: 2 })) },
    { run: 60, attempt: 1, value: carried },
  ];
  await assert.rejects(restage.acceptedFromRecord(args()), /source is missing or expired/);
  // A record file that names another main commit than its artifact is refused.
  entries = [{ run: 64, attempt: 1, value: restage.record(fields({ main: L, run: 64 })) }];
  const github = recordsGitHub(entries);
  github.rest.actions.listWorkflowRunArtifacts = async () => [
    { id: 641, name: restage.artifactName(M, 64, 1), expired: false },
  ];
  await assert.rejects(
    restage.acceptedFromRecord({ ...args(), github }),
    /no attested main eligibility record/
  );
});

test('dispatch retry is owner-only, from main, and only while main is that commit', () => {
  const flow = require('../tools/staging/review-flow.cjs');
  const base = {
    repo,
    eventName: 'workflow_dispatch',
    actor: 'oborskyivitalii',
    ref: 'refs/heads/main',
  };
  const main = { protected: true, commit: { sha: M } };
  assert.equal(flow.mainController(base, main, M), true);
  assert.throws(() => flow.mainController({ ...base, actor: 'other' }, main, M), /only the owner/);
  assert.throws(
    () => flow.mainController({ ...base, ref: 'refs/heads/x' }, main, M),
    /run from main/
  );
  assert.throws(() => flow.mainController(base, { ...main, protected: false }, M), /protect main/);
  assert.throws(() => flow.mainController(base, main, X), /still this commit/);
  assert.throws(
    () => flow.mainController({ ...base, eventName: 'push' }, main, M),
    /merge or an owner dispatch/
  );
  // A merge-triggered run may decide an older main commit (it ends superseded or restages).
  assert.equal(flow.mainController({ ...base, eventName: 'workflow_run' }, main, X), true);
});

test('later staging phases accept a controller in protected main history only', async () => {
  const flow = require('../tools/staging/review-flow.cjs');
  const ctx = (status) => ({
    github: { rest: { repos: { compareCommitsWithBasehead: async () => ({ data: { status } }) } } },
    context: { repo, eventName: 'workflow_dispatch', ref: 'refs/heads/main', sha: L },
  });
  const main = { protected: true, commit: { sha: M } };
  for (const status of ['ahead', 'identical']) {
    const { github, context: c } = ctx(status);
    await flow.controllerInHistory(github, c, main);
  }
  for (const status of ['diverged', 'behind']) {
    const { github, context: c } = ctx(status);
    await assert.rejects(flow.controllerInHistory(github, c, main), /not protected main history/);
  }
  // The start of a run still needs the exact tip.
  assert.throws(() => flow.controller(ctx('ahead').context, main), /main moved/);
});

test('production record path: typed fallback only, PR binding, restage job table and three manifests', async () => {
  const restaged = restage.record(fields({ run: 80 }));
  const entries = [{ run: 80, attempt: 1, value: restaged }];
  const pr = {
    number: 7,
    merged: true,
    base: { ref: 'main', repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    head: { sha: H, repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    merge_commit_sha: M,
    merged_by: { login: 'oborskyivitalii' },
  };
  const names = policy.names(80, 1);
  const artifactNames = [names.public, names.gate, ...names.reports];
  const github = recordsGitHub(entries);
  const run = {
    id: 80,
    path: restage.workflow,
    head_branch: 'main',
    head_repository: { full_name: 'oborskyivitalii/oborskyivitalii' },
    head_sha: L,
  };
  let jobs = restage.restageJobs.map((name) => ({
    name,
    status: 'completed',
    conclusion: 'success',
  }));
  github.rest.pulls = { get: async () => ({ data: pr }) };
  github.rest.issues = { listEventsForTimeline: async () => [] };
  github.rest.repos = {
    getCommit: async ({ ref }) => ({ data: { commit: { tree: { sha: ref === H ? X : T } } } }),
  };
  github.rest.actions.getWorkflowRun = async () => ({ data: run });
  github.rest.actions.listJobsForWorkflowRunAttempt = async () =>
    [...jobs, { name: 'record', status: 'completed', conclusion: 'success' }].filter(
      (job, index, all) => all.findIndex((other) => other.name === job.name) === index
    );
  const recordArtifacts = github.rest.actions.listWorkflowRunArtifacts;
  github.rest.actions.listWorkflowRunArtifacts = async (params) => [
    ...(await recordArtifacts(params)).filter((artifact) =>
      artifact.name.startsWith(restage.recordKind)
    ),
    ...artifactNames.map((name, i) => ({
      id: 9000 + i,
      name,
      expired: false,
      digest: 'sha256:' + 'a'.repeat(64),
      workflow_run: { id: 80, head_sha: L },
    })),
  ];
  // The output job only informs the decision: its failure does not void the restage (round 4 M-1).
  assert.ok(!restage.restageJobs.includes('output'));
  jobs.push({ name: 'output', status: 'completed', conclusion: 'failure' });
  const options = { download: downloadFor(entries), runner: attestingRunner() };
  const proof = await policy.authenticate(github, context, 7, M, options);
  assert.equal(proof.derivation, 'eligible-main-record');
  assert.equal(proof.requireTrust, true);
  assert.equal(proof.sourceCommit, M);
  assert.equal(proof.testedSource, M);
  assert.equal(proof.checkpointCheck, null);
  assert.equal(proof.public.name, names.public);
  // The release PR must be the PR of M itself.
  await assert.rejects(
    policy.authenticate(github, context, 7, X, options),
    /PR whose merge commit is the release SHA/
  );
  // A restage attempt that did not pass every job is refused.
  jobs = jobs.map((job) => (job.name === 'full / gate' ? { ...job, conclusion: 'failure' } : job));
  await assert.rejects(policy.authenticate(github, context, 7, M, options), /full \/ gate/);
  jobs = jobs.map((job) => ({ ...job, conclusion: 'success' }));
  // Any other verifyMerge failure (here: not the owner) never falls back.
  pr.merged_by = { login: 'someone-else' };
  await assert.rejects(
    policy.authenticate(github, context, 7, M, options),
    /not made by the owner/
  );
  // Issue 221 AC04 (Codex review on PR 241): a trust-free reader (content-baseline
  // reuse) reads the restaged record of an owner-merge violation instead.
  const trustFree = await policy.authenticate(github, context, 7, M, {
    ...options,
    requireTrust: false,
  });
  assert.equal(trustFree.derivation, 'eligible-main-record');
  assert.equal(trustFree.requireTrust, false);
  pr.merged_by = { login: 'oborskyivitalii' };
  // Round 10: the auto-merge violation falls back the same way for a trust-free
  // reader, and never for the default (production) reader.
  github.rest.issues.listEventsForTimeline = async () => [{ event: 'auto_merge_enabled' }];
  await assert.rejects(
    policy.authenticate(github, context, 7, M, options),
    /auto-merge was enabled/
  );
  assert.equal(
    (await policy.authenticate(github, context, 7, M, { ...options, requireTrust: false }))
      .derivation,
    'eligible-main-record'
  );
  // Any other verifyMerge error never falls back, even for a trust-free reader.
  github.rest.issues.listEventsForTimeline = async () => null;
  await assert.rejects(
    policy.authenticate(github, context, 7, M, { ...options, requireTrust: false }),
    /unavailable PR timeline/
  );
  github.rest.issues.listEventsForTimeline = async () => [];
  // Identical tree (D-1 waived head): with no Staging admission check on the
  // head, verifyMerge throws MERGED_HEAD_UNSTAGED and production reads M's record.
  const treeOf = github.rest.repos.getCommit;
  github.rest.repos.getCommit = async () => ({ data: { commit: { tree: { sha: T } } } });
  github.rest.checks = { listForRef: async () => [] };
  const waived = await policy.authenticate(github, context, 7, M, options);
  assert.equal(waived.derivation, 'eligible-main-record');
  assert.equal(waived.sourceCommit, M);
  // Any other staging-evidence error keeps the original path: no record is read.
  github.rest.checks = {
    listForRef: async () => {
      throw new Error('checks API unavailable');
    },
  };
  await assert.rejects(
    policy.authenticate(github, context, 7, M, {
      ...options,
      download: async () => assert.fail('record read'),
    }),
    /checks API unavailable/
  );
  // A failed assertion inside the evidence check (e.g. the newest bound attempt failed) does not fall back either.
  github.rest.checks = {
    listForRef: async () => {
      throw new assert.AssertionError({ message: 'newest staging attempt failed' });
    },
  };
  await assert.rejects(
    policy.authenticate(github, context, 7, M, {
      ...options,
      download: async () => assert.fail('record read'),
    }),
    /newest staging attempt failed/
  );
  github.rest.repos.getCommit = treeOf;
  delete github.rest.checks;
  // validateRecordPath: production equals record equals staged generation.
  const admission = {
    staging: { authentication: { ...proof, record: restaged } },
    recordBinding: {
      algorithm: digest.algorithm,
      version: 1,
      production: digest.manifestSha256,
      staged: digest.manifestSha256,
    },
  };
  const manifest = { sourceCommit: M, sourceTree: T };
  policy.validateRecordPath(manifest, admission);
  for (const change of [
    { recordBinding: { ...admission.recordBinding, production: '0'.repeat(64) } },
    { recordBinding: { ...admission.recordBinding, staged: '0'.repeat(64) } },
    { recordBinding: undefined },
    {
      staging: {
        authentication: {
          ...proof,
          record: restage.record(fields({ run: 80, trust: 'violation' })),
        },
      },
    },
    { staging: { authentication: { ...proof, requireTrust: false, record: restaged } } },
  ])
    assert.throws(() => policy.validateRecordPath(manifest, { ...admission, ...change }));
  assert.throws(
    () => policy.validateRecordPath({ sourceCommit: X, sourceTree: T }, admission),
    /another main commit/
  );
});

test('artifact build on the record path requires the record, HEAD and both manifests to agree', () => {
  // artifact.cjs reads HEAD of this repository.
  const repoRoot = path.resolve(__dirname, '..');
  const head = cp
    .execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' })
    .trim();
  const tree = cp
    .execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { cwd: repoRoot, encoding: 'utf8' })
    .trim();
  const g = { root: fs.mkdtempSync(path.join(os.tmpdir(), 'record-generation-')) };
  const digestTool = require('../tools/quality/output-digest.cjs');
  const artifact = require('../tools/quality/artifact.cjs');
  const staged = path.join(g.root, '..', path.basename(g.root) + '-staged');
  fs.mkdirSync(path.join(staged, 'generation/public'), { recursive: true });
  fs.writeFileSync(path.join(staged, 'generation/public/index.html'), '<p>x</p>\n');
  const manifest = digestTool.manifest(path.join(staged, 'generation/public')).digest;
  const record = restage.record(
    fields({
      main: head,
      tree,
      digest: {
        ...digest,
        algorithm: digestTool.algorithm,
        version: digestTool.version,
        manifestSha256: manifest,
      },
    })
  );
  const write = (name, value) => {
    const file = path.join(staged, name);
    fs.writeFileSync(file, JSON.stringify(value));
    return file;
  };
  const authentication = {
    derivation: 'eligible-main-record',
    sourceCommit: head,
    testedSource: H,
    stagingTree: X,
    record,
  };
  const plain = {
    kind: 'output-digest-build',
    algorithm: digestTool.algorithm,
    version: digestTool.version,
    side: { status: 'built', commit: head, digest: manifest },
  };
  try {
    const run = (auth, side, stagedManifest = { sourceCommit: H, sourceTree: X }) =>
      artifact.recordGeneration(stagedManifest, staged, {
        authentication: write('auth.json', auth),
        plain: write('plain.json', { ...plain, side: { ...plain.side, ...side } }),
      });
    run(authentication, {});
    assert.throws(
      () => run(authentication, { digest: '0'.repeat(64) }),
      /Plain output of HEAD differs/
    );
    assert.throws(() => run(authentication, { commit: X }), /Plain output of HEAD differs/);
    assert.throws(
      () => run({ ...authentication, derivation: undefined }, {}),
      /does not name HEAD/
    );
    assert.throws(
      () => run(authentication, {}, { sourceCommit: X, sourceTree: X }),
      /does not name HEAD/
    );
    fs.writeFileSync(path.join(staged, 'generation/public/index.html'), '<p>changed</p>\n');
    assert.throws(() => run(authentication, {}), /Staged generation differs/);
  } finally {
    fs.rmSync(g.root, { recursive: true, force: true });
    fs.rmSync(staged, { recursive: true, force: true });
  }
});

// ---- Round 2 corrections ----

// Commits with a merged PR: trust by merged_by and the timeline; others are direct pushes.
function rangeGitHub(entries, prs, history) {
  const github = historyGitHub(entries, history);
  github.rest.repos.listPullRequestsAssociatedWithCommit = async ({ commit_sha }) => ({
    data: prs[commit_sha]
      ? [{ number: prs[commit_sha].number, merged_at: 'x', merge_commit_sha: commit_sha }]
      : [],
  });
  github.rest.pulls = {
    get: async ({ pull_number }) => ({
      data: Object.values(prs).find((pr) => pr.number === pull_number),
    }),
  };
  github.rest.issues = {
    listEventsForTimeline: async ({ issue_number }) =>
      Object.values(prs).find((pr) => pr.number === issue_number).events || [],
  };
  return github;
}
const V = sha('7'),
  R2 = sha('8');
function stagedArgs(entries, prs, range) {
  const args = evaluateArgs(entries, {
    compareEqual: true,
    stagedHead: { run: 30, attempt: 1 },
    git: { mergeBase: () => L, firstParentRange: () => range, sameRendition: () => true },
  });
  args.github = rangeGitHub(entries, prs);
  return args;
}
const ownerPR = (number, extra = {}) => ({
  number,
  merged_by: { login: 'oborskyivitalii' },
  auto_merge: null,
  ...extra,
});

test('evaluate staged-head: a violation merged after the merge-base taints M, which restages (M-5)', async () => {
  const prs = { [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }) };
  assert.deepEqual(await restage.evaluate(stagedArgs([], prs, [M, V])), {
    action: 'restage',
    reason: 'inherited owner-merge violation; the restage clears it',
    trust: 'owner-merge',
  });
  // A merge by someone else taints the same way.
  assert.equal(
    (
      await restage.evaluate(
        stagedArgs([], { [V]: ownerPR(11, { merged_by: { login: 'x' } }) }, [M, V])
      )
    ).reason,
    'inherited owner-merge violation; the restage clears it'
  );
  // A direct push in the range (no merged PR) fails closed.
  assert.deepEqual(await restage.evaluate(stagedArgs([], {}, [M, X])), {
    action: 'restage',
    reason: restage.unresolvedReason,
    trust: 'owner-merge',
  });
  // A clean range keeps staged-head.
  assert.equal(
    (await restage.evaluate(stagedArgs([], { [X]: ownerPR(12) }, [M, X]))).basis,
    'staged-head'
  );
});

test('evaluate: only a newer restaged owner-trust record clears an older violation', async () => {
  const prs = {
    [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }),
    [R2]: ownerPR(13),
  };
  const clean = [{ run: 90, attempt: 1, value: restage.record(fields({ main: R2, run: 90 })) }];
  assert.equal((await restage.evaluate(stagedArgs(clean, prs, [M, R2, V]))).basis, 'staged-head');
  for (const value of [
    restage.record(fields({ main: R2, run: 90, trust: 'violation' })),
    restage.record(
      fields({
        main: R2,
        run: 90,
        basis: 'carried',
        from: { kind: 'record', main: L, run: 1, attempt: 1 },
      })
    ),
  ])
    assert.equal(
      (await restage.evaluate(stagedArgs([{ run: 90, attempt: 1, value }], prs, [M, R2, V])))
        .reason,
      'inherited owner-merge violation; the restage clears it'
    );
});

test('evaluate carried: a violation in (L, M] or a tainted source restages; a dispatch keeps violation trust', async () => {
  const prs = { [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }) };
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const args = evaluateArgs(entries, {
    git: { mergeBase: () => L, firstParentRange: () => [M, V], sameRendition: () => true },
  });
  args.github = rangeGitHub(entries, prs);
  assert.equal(
    (await restage.evaluate(args)).reason,
    'inherited owner-merge violation; the restage clears it'
  );
  const tainted = [
    {
      run: 50,
      attempt: 1,
      value: restage.record(fields({ main: L, run: 50, trust: 'violation' })),
    },
  ];
  assert.equal(
    (await restage.evaluate(evaluateArgs(tainted))).reason,
    'inherited owner-merge violation; the restage clears it'
  );
  // An owner dispatch of a violation merge restages with violation trust, never owner trust.
  assert.deepEqual(
    await restage.evaluate(
      evaluateArgs(entries, {
        force: true,
        merge: { main: M, pr: { number: 7, head: H }, ownerMerge: false },
      })
    ),
    { action: 'restage', reason: 'owner dispatch retry', trust: 'violation' }
  );
});

test('evaluate carried: the chain root evidence must outlive a margin, or M restages', async () => {
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  try {
    evidenceExpiry = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
    assert.equal((await restage.evaluate(evaluateArgs(entries))).action, 'restage');
    evidenceExpiry = new Date(Date.now() + 20 * 24 * 3600 * 1000).toISOString();
    assert.equal((await restage.evaluate(evaluateArgs(entries))).basis, 'carried');
  } finally {
    evidenceExpiry = '2099-01-01T00:00:00Z';
  }
});

test('acceptedFromRecord verifies the attestation of every carried link', async () => {
  const base = restage.record(fields({ main: L, run: 50 }));
  const carried = restage.record(
    fields({ basis: 'carried', from: { kind: 'record', main: L, run: 50, attempt: 1 }, run: 60 })
  );
  const entries = [
    { run: 50, attempt: 1, value: base },
    { run: 60, attempt: 1, value: carried },
  ];
  const good = attestingRunner();
  const linkUnsigned = (command, args) =>
    /record-501/.test(args[2])
      ? { status: 1, stdout: '', stderr: 'no attestation' }
      : good(command, args);
  await assert.rejects(
    restage.acceptedFromRecord({
      github: recordsGitHub(entries),
      context,
      main: M,
      requireTrust: true,
      download: downloadFor(entries),
      runner: linkUnsigned,
    }),
    /did not verify/
  );
});

test('run outcome: a failed build or check stays red even when main moved', () => {
  const red = restage.outcome({
    action: 'restage',
    promote: 'skipped',
    mainMoved: true,
    gates: { candidate: 'success', build: 'failure', full: 'skipped', record: 'skipped' },
  });
  assert.equal(red.conclusion, 'failure');
  assert.equal(red.outcome.reason, 'the restage failed in build');
  // The overtaken failure names the gate and does not suggest a refused dispatch.
  const text = restage.statusText(red.outcome, M);
  assert.match(text, /failed in build/);
  assert.match(text, /fix the cause in a new PR/);
  assert.doesNotMatch(text, /Retry by dispatching/);
  // A record job that failed (e.g. determinism) stays red when main moved, for both actions.
  for (const action of ['record', 'restage'])
    assert.equal(
      restage.outcome({
        action,
        promote: 'success',
        record: 'failure',
        mainMoved: true,
        gates: { record: 'failure' },
      }).conclusion,
      'failure'
    );
  // Publish or promote refusing after main moved is not a gate: neutral.
  assert.equal(
    restage.outcome({
      action: 'restage',
      promote: 'failure',
      record: 'skipped',
      mainMoved: true,
      gates: { candidate: 'success', build: 'success', full: 'success', record: 'skipped' },
    }).conclusion,
    'neutral'
  );
  // Without main moving, the hint is a dispatch retry.
  const plain = restage.outcome({ action: 'restage', promote: 'failure', mainMoved: false });
  assert.match(restage.statusText(plain.outcome, M), /Retry by dispatching/);
});

test('status text: the decide summary of a restage is not a failure; an inherited restage names its cause', () => {
  const decision = restage.decide({
    main: M,
    ownerTrust: 'owner-merge',
    carried: {
      record: { main: L, run: 9, attempt: 1, trust: 'violation' },
      equal: true,
      range: [{ sha: M, trust: 'owner-merge' }],
    },
  });
  const summary = restage.statusText(decision, M);
  assert.match(summary, /needs a restage \(inherited owner-merge violation/);
  assert.doesNotMatch(summary, /failed/);
  assert.doesNotMatch(
    restage.statusText({ action: 'restage', reason: 'drift', trust: 'owner-merge' }, M),
    /failed/
  );
  const done = restage.outcome({ action: 'restage', record: 'success', decision }).outcome;
  assert.match(restage.statusText(done, M), /cleared an earlier owner-merge violation/);
  const drift = restage.outcome({
    action: 'restage',
    record: 'success',
    decision: { action: 'restage', reason: 'drift', trust: 'owner-merge' },
  }).outcome;
  assert.match(restage.statusText(drift, M), /Cause: drift\./);
});

test('production: the typed fallback list names the waived-head code (text; behaviour runs in the production record path test)', async () => {
  const admission = require('../tools/staging/admission.cjs');
  assert.equal(admission.mergedUnstaged, 'MERGED_HEAD_UNSTAGED');
  const source = fs.readFileSync(
    path.join(__dirname, '../tools/release/staging-policy.cjs'),
    'utf8'
  );
  assert.match(
    source,
    /\[staging\.treeDiffers, staging\.mergedUnstaged\]\.includes\(error\.code\)/
  );
  // validate() runs the record checks for the record derivation.
  assert.match(source, /if \(fromRecord\) validateRecordPath\(manifest, admission\);/);
});

test('artifact build: the record path runs its checks before the staged generation is used', () => {
  const artifact = require('../tools/quality/artifact.cjs');
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'staged-generation-'));
  const staged = path.join(temporary, 'staged');
  fs.mkdirSync(path.join(staged, 'generation/public'), { recursive: true });
  fs.writeFileSync(
    path.join(staged, 'artifact.json'),
    JSON.stringify({ sourceCommit: H, sourceTree: X, edition: { id: 'staging' } })
  );
  const auth = path.join(temporary, 'auth.json');
  fs.writeFileSync(auth, JSON.stringify({ derivation: 'other', record: restage.record(fields()) }));
  const plain = path.join(temporary, 'plain.json');
  fs.writeFileSync(plain, '{}');
  try {
    assert.throws(
      () =>
        artifact.stagedGeneration(path.join(temporary, 'out'), staged, [], {
          authentication: auth,
          plain,
        }),
      /Accepted record does not name HEAD/
    );
    // Without a record the identical-tree rule still applies.
    assert.throws(
      () => artifact.stagedGeneration(path.join(temporary, 'out'), staged, []),
      /identical staged source tree/
    );
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

test('BASE: staging identity refuses a controller outside protected main history', async () => {
  const admission = require('../tools/quality/delivery-admission.cjs');
  const github = (status) => ({
    rest: {
      repos: {
        getBranch: async () => ({ data: { protected: true, commit: { sha: M } } }),
        compareCommitsWithBasehead: async () => ({ data: { status } }),
      },
      pulls: {
        get: async () => ({
          data: {
            number: 7,
            state: 'open',
            draft: false,
            head: { sha: H, repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
            base: { ref: 'main', repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
          },
        }),
      },
    },
  });
  const ctx = {
    repo,
    ref: 'refs/heads/main',
    eventName: 'workflow_run',
    actor: 'oborskyivitalii',
    sha: L,
    runId: 5,
  };
  const previous = process.env.GITHUB_RUN_ATTEMPT;
  process.env.GITHUB_RUN_ATTEMPT = '1';
  try {
    assert.equal((await admission.stageIdentity(github('ahead'), ctx, 7, H)).protectedMain, L);
    await assert.rejects(
      admission.stageIdentity(github('diverged'), ctx, 7, H),
      /not protected main history/
    );
  } finally {
    if (previous === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = previous;
  }
});

// ---- Round 3 corrections ----

// Git stub that answers only for the arguments the code must pass (WB3-1).
// mergeBase(H, parent) returns `base`; firstParentRange(from, M) returns ranges[from].
function strictGit(parent, base, ranges) {
  return {
    mergeBase: (a, b) => (a === H && b === parent ? base : null),
    firstParentRange: (from, to) => (to === M && ranges[from] ? ranges[from] : null),
    sameRendition: () => true,
  };
}

test('evaluate staged-head: the range starts at the merge-base of the PR head, not at the first parent (WB3-1)', async () => {
  // History: B (merge-base) <- V (violation) <- L (first parent) <- M; the PR branched at B.
  const B = sha('6');
  const prs = {
    [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }),
    [L]: ownerPR(12),
  };
  const args = stagedArgs([], prs, null);
  args.git = strictGit(L, B, { [B]: [M, L, V], [L]: [M] });
  assert.deepEqual(await restage.evaluate(args), {
    action: 'restage',
    reason: restage.inheritedReason,
    trust: 'owner-merge',
  });
  // The same PR branched at L (merge-base = first parent) does not include V.
  const fromParent = stagedArgs([], prs, null);
  fromParent.git = strictGit(L, L, { [B]: [M, L, V], [L]: [M] });
  assert.equal((await restage.evaluate(fromParent)).basis, 'staged-head');
  // Criss-cross history (no single merge-base) fails closed to a restage.
  const crissCross = stagedArgs([], prs, null);
  crissCross.git = strictGit(L, null, { [L]: [M] });
  assert.equal((await restage.evaluate(crissCross)).action, 'restage');
});

test('evaluate carried: the range is (L, M] for the recorded ancestor L', async () => {
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const args = evaluateArgs(entries, { git: strictGit(L, L, { [L]: [M] }) });
  assert.equal((await restage.evaluate(args)).basis, 'carried');
  // A range git lists only from another commit fails closed.
  const other = evaluateArgs(entries, { git: strictGit(L, L, { [X]: [M] }) });
  assert.equal((await restage.evaluate(other)).action, 'restage');
});

// Records L0 (restaged) .. L(n-1) carried, each carrying its predecessor.
function chainEntries(n) {
  const commits = Array.from({ length: n }, (_, i) => (i + 10).toString(16).padStart(40, '0'));
  const entries = commits.map((main, i) => ({
    run: 100 + i,
    attempt: 1,
    value: restage.record(
      fields({
        main,
        run: 100 + i,
        ...(i
          ? {
              basis: 'carried',
              from: { kind: 'record', main: commits[i - 1], run: 99 + i, attempt: 1 },
            }
          : {}),
      })
    ),
  }));
  return { commits, entries, top: commits[n - 1] };
}
function chainArgs(n) {
  const { entries, top } = chainEntries(n);
  const args = evaluateArgs(entries, {
    head: { sha: M, tree: T, parents: [top, H] },
    git: {
      mergeBase: () => null,
      firstParentRange: (from, to) => (to === M ? [M] : null),
      sameRendition: () => true,
    },
  });
  args.github.rest.repos.getCommit = async ({ ref }) => ({
    data: {
      sha: ref,
      commit: { tree: { sha: T } },
      parents: ref === M ? [{ sha: top }, { sha: H }] : [],
    },
  });
  return args;
}

test('chain bound: the writer restages exactly at walkLimit records, the reader refuses walkLimit + 1 (WB3-2)', async () => {
  const limit = restage.walkLimit;
  // A carry from a walkLimit - 1 record chain makes a walkLimit chain: still readable.
  assert.equal((await restage.evaluate(chainArgs(limit - 1))).basis, 'carried');
  // A carry from a walkLimit chain would make walkLimit + 1: M restages.
  assert.equal((await restage.evaluate(chainArgs(limit))).action, 'restage');
  // Reader: a walkLimit chain is followed to its root, walkLimit + 1 is refused.
  const read = async (n) => {
    const { entries, top } = chainEntries(n);
    return restage.acceptedFromRecord({
      github: recordsGitHub(entries),
      context,
      main: top,
      requireTrust: true,
      download: downloadFor(entries),
      runner: attestingRunner(),
    });
  };
  assert.equal((await read(limit)).chain.length, limit);
  await assert.rejects(read(limit + 1), /carried record chain exceeds its bound/);
});

test('evidence margin: staged-head decisions and roots read the PR staging run, and every artifact counts (WB3-3)', async () => {
  const soon = () => new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();
  const names = policy.names(30, 1);
  try {
    // A staged-head decision whose PR staging evidence expires within the margin restages.
    evidenceExpiryOf = (run) => (run === 30 ? soon() : evidenceExpiry);
    assert.equal(
      (await restage.evaluate(stagedArgs([], {}, [M]))).reason,
      'the staged head evidence expires within the margin'
    );
    // Only the gate artifact, or only one report, expiring is enough.
    for (const name of [names.public, names.gate, ...names.reports]) {
      evidenceExpiryOf = (run, artifact) =>
        run === 30 && artifact === name ? soon() : evidenceExpiry;
      assert.equal(
        (await restage.evaluate(stagedArgs([], {}, [M]))).reason,
        'the staged head evidence expires within the margin'
      );
    }
    evidenceExpiryOf = () => evidenceExpiry;
    assert.equal((await restage.evaluate(stagedArgs([], {}, [M]))).basis, 'staged-head');
    // A carry whose root is a staged-head record reads the PR staging run (30), not the record run (61).
    const root = restage.record(
      fields({
        main: L,
        basis: 'staged-head',
        from: { kind: 'staging', head: H, run: 30, attempt: 1 },
        run: 61,
      })
    );
    const entries = [{ run: 61, attempt: 1, value: root }];
    evidenceExpiryOf = (run) => (run === 30 ? soon() : evidenceExpiry);
    assert.equal((await restage.evaluate(evaluateArgs(entries))).action, 'restage');
    evidenceExpiryOf = (run) => (run === 61 ? soon() : evidenceExpiry);
    assert.equal((await restage.evaluate(evaluateArgs(entries))).basis, 'carried');
  } finally {
    evidenceExpiryOf = () => evidenceExpiry;
  }
});

test('plain build limit: the CLI takes the caller step limit, and the record path uses it (F-4)', () => {
  const cli = path.join(__dirname, '../tools/quality/output-digest.cjs');
  for (const bad of ['0', '-1', 'x', '99999'])
    assert.notEqual(
      cp.spawnSync(process.execPath, [
        cli,
        'build',
        '--rev',
        M,
        '--out',
        '/dev/null',
        '--timeout-seconds',
        bad,
      ]).status,
      0,
      bad
    );
  const candidate = fs.readFileSync(
    path.join(__dirname, '../.github/workflows/site-release-candidate.yml'),
    'utf8'
  );
  const step = candidate.match(/- name: Build main plain[^\n]*\n(?:\s{8}[^\n]*\n)+/)[0];
  assert.match(step, /timeout-minutes: 8\n/);
  assert.match(step, /--timeout-seconds 420 /);
  const workflow = fs.readFileSync(path.join(__dirname, '../' + restage.workflow), 'utf8');
  assert.match(workflow, /timeout 600 node [^\n]*build [^\n]*--timeout-seconds 540 /);
});

// ---- Round 4 corrections ----

test('evaluate carried: the range starts at the recorded ancestor L, not at the first parent (WB4-1)', async () => {
  // History: L (record) <- P1 (violation, no record) <- M.
  const P1 = sha('5');
  const prs = { [P1]: ownerPR(14, { events: [{ event: 'auto_merge_enabled' }] }) };
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const args = evaluateArgs(entries, {
    head: { sha: M, tree: T, parents: [P1, H] },
    git: strictGit(P1, null, { [L]: [M, P1], [P1]: [M] }),
  });
  args.github = rangeGitHub(entries, prs, { extraCommits: { [M]: [P1, H], [P1]: [L] } });
  assert.equal((await restage.evaluate(args)).reason, restage.inheritedReason);
  // With an owner merge at P1 the same record carries.
  const clean = evaluateArgs(entries, {
    head: { sha: M, tree: T, parents: [P1, H] },
    git: strictGit(P1, null, { [L]: [M, P1], [P1]: [M] }),
  });
  clean.github = rangeGitHub(
    entries,
    { [P1]: ownerPR(14) },
    { extraCommits: { [M]: [P1, H], [P1]: [L] } }
  );
  const pairs = [];
  clean.git.sameRendition = (a, b) => (pairs.push([a, b]), true);
  assert.equal((await restage.evaluate(clean)).basis, 'carried');
  // Round 10b (WB F-1): the rendition check compares L with M, not P1 with M.
  assert.deepEqual(pairs, [[L, M]]);
});

test('evidence attempt: staged-head decisions and roots read the staging attempt they name (WB4-6)', async () => {
  try {
    evidenceAttemptOf = (run) => (run === 30 ? 2 : 1);
    const args = stagedArgs([], {}, [M]);
    args.stagedHead = { run: 30, attempt: 2 };
    assert.equal((await restage.evaluate(args)).basis, 'staged-head');
    const root = restage.record(
      fields({
        main: L,
        basis: 'staged-head',
        from: { kind: 'staging', head: H, run: 30, attempt: 2 },
        run: 61,
      })
    );
    assert.equal(
      (await restage.evaluate(evaluateArgs([{ run: 61, attempt: 1, value: root }]))).basis,
      'carried'
    );
  } finally {
    evidenceAttemptOf = () => 1;
  }
});

test('restage reasons: each equal-output restage names its own cause; a dispatch says what it cleared', async () => {
  // Bootstrap: no record yet.
  assert.equal(
    (await restage.evaluate(evaluateArgs([]))).reason,
    'no record to carry (bootstrap, or none within the walk)'
  );
  // The plain build of main failed.
  assert.equal(
    (await restage.evaluate(evaluateArgs([], { output: { status: 'failed' } }))).reason,
    'the plain build of main failed'
  );
  // A chain whose root evidence is short.
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  try {
    evidenceExpiryOf = () => new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
    assert.match((await restage.evaluate(evaluateArgs(entries))).reason, /cannot be followed/);
  } finally {
    evidenceExpiryOf = () => evidenceExpiry;
  }
  // A dispatch whose restage clears an inherited violation says so.
  const tainted = [
    {
      run: 50,
      attempt: 1,
      value: restage.record(fields({ main: L, run: 50, trust: 'violation' })),
    },
  ];
  const dispatched = await restage.evaluate(evaluateArgs(tainted, { force: true }));
  assert.deepEqual(dispatched, {
    action: 'restage',
    reason: 'owner dispatch retry; ' + restage.clearsNote,
    trust: 'owner-merge',
  });
  const done = restage.outcome({ action: 'restage', record: 'success', decision: dispatched });
  assert.match(restage.statusText(done.outcome, M), /cleared an earlier owner-merge violation/);
});

test('run outcome: reasons name the failed step; recording failures are not restage failures (WB4-8)', () => {
  const both = restage.outcome({
    action: 'restage',
    promote: 'skipped',
    gates: { candidate: 'failure', build: 'failure' },
  });
  assert.equal(both.outcome.reason, 'the restage failed in candidate, build');
  const promotion = restage.outcome({ action: 'restage', promote: 'failure' });
  assert.equal(promotion.outcome.reason, 'promotion failed');
  const recording = restage.outcome({
    action: 'record',
    record: 'failure',
    gates: { record: 'failure' },
  });
  assert.equal(recording.outcome.reason, 'the record job failed');
  assert.match(restage.statusText(recording.outcome, M), /recording failed/);
  assert.equal(
    restage.outcome({ action: 'record', record: 'cancelled' }).outcome.reason,
    'the record job did not finish'
  );
  // decide is a gate too.
  assert.equal(
    restage.outcome({ action: '', mainMoved: true, gates: { decide: 'failure' } }).conclusion,
    'failure'
  );
});

test('status wiring: the gate list holds decide, candidate, shard, build, full and record (WB4-7)', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../' + restage.workflow), 'utf8');
  const line = workflow.match(/RESTAGE_GATES: \$\{\{ format\('(.*?)', (.*?)\) \}\}/);
  assert.ok(line, 'RESTAGE_GATES expression');
  const keys = [...line[1].matchAll(/"([a-z-]+)":"\{(\d)\}"/g)].map((match) => match[1]);
  assert.deepEqual(keys, [
    'decide',
    'candidate',
    'staging-source-shard',
    'build',
    'full',
    'record',
  ]);
  const args = line[2].split(', ');
  keys.forEach((key, index) => assert.equal(args[index], 'needs.' + key + '.result'));
  assert.match(workflow, /gates:JSON\.parse\(e\.RESTAGE_GATES\)/);
});

test('staged head evidence: owner-triggered and the PR staging job table, as production reads it (round 4 m-3)', async () => {
  const admission = require('../tools/staging/admission.cjs');
  const original = admission.stagingEvidence;
  let actor = 'oborskyivitalii',
    conclusion = 'success';
  admission.stagingEvidence = async () => ({
    runId: 30,
    attempt: 2,
    run: { triggering_actor: { login: actor } },
  });
  const github = {
    paginate: async (method, params) => method(params),
    rest: {
      actions: {
        listJobsForWorkflowRunAttempt: async () =>
          Object.entries(policy.prStagingJobs).map(([name, expected]) => ({
            name,
            status: 'completed',
            conclusion: name === 'promote' ? conclusion : expected,
          })),
      },
    },
  };
  try {
    assert.deepEqual(await restage.stagedHeadEvidence(github, context, {}), {
      run: 30,
      attempt: 2,
    });
    actor = 'someone-else';
    await assert.rejects(
      restage.stagedHeadEvidence(github, context, {}),
      /not triggered by the owner/
    );
    actor = 'oborskyivitalii';
    conclusion = 'failure';
    await assert.rejects(restage.stagedHeadEvidence(github, context, {}), /promote/);
  } finally {
    admission.stagingEvidence = original;
  }
  const workflow = fs.readFileSync(path.join(__dirname, '../' + restage.workflow), 'utf8');
  assert.match(workflow, /stagedHead=await restage\.stagedHeadEvidence\(github,context,pr\)/);
});

test('production owns the content-baseline trust rule: requireTrust false, recorded value must match (WB4-4)', async () => {
  const actions = require('../tools/release/actions.cjs');
  const seen = [];
  const authenticate = async (github, ctx, pr, source, options) => {
    seen.push(options);
    return { pr, sourceCommit: source, requireTrust: false };
  };
  const baseline = { authentication: { pr: 7, sourceCommit: M, requireTrust: false } };
  await actions.verifyContentBaseline({}, context, baseline, authenticate);
  assert.deepEqual(seen, [{ requireTrust: false }]);
  // A candidate manifest that records requireTrust true is refused, never obeyed.
  await assert.rejects(
    actions.verifyContentBaseline(
      {},
      context,
      { authentication: { ...baseline.authentication, requireTrust: true } },
      authenticate
    ),
    /content platform admission changed/
  );
  assert.deepEqual(seen[1], { requireTrust: false });
});

test('plain build limit: --timeout-seconds bounds the build in seconds (WB4-3)', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'build-limit-'));
  const out = path.join(temporary, 'build.json');
  try {
    const cli = path.join(__dirname, '../tools/quality/output-digest.cjs');
    const root = path.join(__dirname, '..');
    const head = cp
      .execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' })
      .trim();
    // A stand-in npm that never finishes: the limit, not the speed of the npm
    // cache or of the build, decides the outcome.
    const bin = path.join(temporary, 'bin');
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, 'npm'), '#!/bin/sh\nexec sleep 30\n', { mode: 0o755 });
    const result = cp.spawnSync(
      process.execPath,
      [cli, 'build', '--repo', root, '--rev', head, '--timeout-seconds', '1', '--out', out],
      {
        encoding: 'utf8',
        timeout: 120000,
        env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH },
      }
    );
    assert.equal(result.status, 0, result.stderr);
    const side = JSON.parse(fs.readFileSync(out, 'utf8')).side;
    assert.equal(side.status, 'failed');
    assert.equal(side.reason, 'npm timed out after 1000 ms');
    assert.ok(side.durationMs < 30000, 'the limit stopped npm');
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

// ---- Round 5 corrections ----

test('dispatch: an owner dispatch restages even when the range, merge-base and trust lookups fail (R5-M1)', async () => {
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const args = evaluateArgs(entries, {
    force: true,
    git: {
      mergeBase: () => {
        throw new Error('git merge-base failed');
      },
      firstParentRange: () => {
        throw new Error('git rev-list failed');
      },
    },
  });
  args.github.rest.repos.listPullRequestsAssociatedWithCommit = async () => {
    throw new Error('API 502');
  };
  assert.deepEqual(await restage.evaluate(args), {
    action: 'restage',
    reason: 'owner dispatch retry',
    trust: 'owner-merge',
  });
});

test('clearing disclosure: any owner-trust restage over a violation says it clears it (M5-1, E5-1)', async () => {
  const prs = { [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }) };
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const history = { extraCommits: { [M]: [V, H], [V]: [L] } };
  // Output differs: the cause is drift, and the restage also clears V.
  const drift = evaluateArgs(entries, {
    head: { sha: M, tree: T, parents: [V, H] },
    output: { ...built, manifestSha256: '0'.repeat(64) },
    git: strictGit(V, null, { [L]: [M, V] }),
  });
  drift.github = rangeGitHub(entries, prs, history);
  const decision = await restage.evaluate(drift);
  assert.match(decision.reason, /^drift: output differs from the record of c{12}; /);
  assert.ok(decision.reason.endsWith(restage.clearsNote));
  const text = restage.statusText(
    restage.outcome({ action: 'restage', record: 'success', decision }).outcome,
    M
  );
  assert.match(text, /Cause: drift: output differs/);
  assert.match(text, /cleared an earlier owner-merge violation/);
  // A violation behind an unresolved commit is still disclosed.
  const X2 = sha('4');
  const behind = evaluateArgs(entries, {
    head: { sha: M, tree: T, parents: [X2, H] },
    git: strictGit(X2, null, { [L]: [M, X2, V] }),
  });
  behind.github = rangeGitHub(entries, prs, {
    extraCommits: { [M]: [X2, H], [X2]: [V], [V]: [L] },
  });
  const unresolved = await restage.evaluate(behind);
  assert.equal(unresolved.reason, restage.unresolvedReason + '; ' + restage.clearsNote);
  // A restaged owner record in between stops the walk: nothing to disclose.
  const newer = [
    ...entries,
    { run: 51, attempt: 1, value: restage.record(fields({ main: X2, run: 51 })) },
  ];
  const stopped = evaluateArgs(newer, {
    head: { sha: M, tree: T, parents: [X2, H] },
    output: { ...built, manifestSha256: '0'.repeat(64) },
    git: strictGit(X2, null, { [X2]: [M], [L]: [M, X2, V] }),
  });
  stopped.github = rangeGitHub(newer, prs, { extraCommits: { [M]: [X2, H], [X2]: [V], [V]: [L] } });
  assert.doesNotMatch((await restage.evaluate(stopped)).reason, /clears an earlier/);
});

test('carried reasons: a direct push or an unlistable range is unresolved, not drift (R5-m1, R5-m2)', async () => {
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const push = evaluateArgs(entries, { git: strictGit(L, null, { [L]: [M, X] }) });
  push.github = rangeGitHub(entries, {});
  assert.equal((await restage.evaluate(push)).reason, restage.unresolvedReason);
  const unlisted = evaluateArgs(entries, { git: strictGit(L, null, {}) });
  assert.equal((await restage.evaluate(unlisted)).reason, restage.unresolvedReason);
});

test('run outcome: a cancelled decide or gate is neutral; a failed decide is a decision failure (E5-3, WB5-4)', () => {
  const cancelled = restage.outcome({ action: '', gates: { decide: 'cancelled' } });
  assert.equal(cancelled.conclusion, 'neutral');
  assert.match(restage.statusText(cancelled.outcome, M), /decision was cancelled/);
  assert.equal(
    restage.outcome({
      action: 'restage',
      promote: 'skipped',
      mainMoved: true,
      gates: { decide: 'success', build: 'cancelled' },
    }).conclusion,
    'neutral'
  );
  const failed = restage.outcome({ action: '', gates: { decide: 'failure' } });
  assert.equal(failed.conclusion, 'failure');
  assert.match(restage.statusText(failed.outcome, M), /decision failed/);
});

test('status wiring: each gate placeholder matches its job, and status-close needs every gate job (WB5-3)', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../' + restage.workflow), 'utf8');
  const line = workflow.match(/RESTAGE_GATES: \$\{\{ format\('(.*?)', (.*?)\) \}\}/);
  const pairs = [...line[1].matchAll(/"([a-z-]+)":"\{(\d)\}"/g)];
  const args = line[2].split(', ');
  for (const [, key, position] of pairs)
    assert.equal(args[Number(position)], 'needs.' + key + '.result');
  const close = workflow.match(/\n {2}status-close:\n {4}needs:\s*\[([^\]]*)\]/);
  const needs = close[1].split(',').map((name) => name.trim());
  for (const [, key] of pairs) assert.ok(needs.includes(key), key);
});

test('staged head evidence: the named attempt, the whole job table and the triggering actor (WB5-5)', async () => {
  const admission = require('../tools/staging/admission.cjs');
  const original = admission.stagingEvidence;
  let failing = null,
    attempts = [];
  admission.stagingEvidence = async () => ({
    runId: 30,
    attempt: 2,
    run: { actor: { login: 'oborskyivitalii' }, triggering_actor: { login: 'someone-else' } },
  });
  const github = {
    paginate: async (method, params) => method(params),
    rest: {
      actions: {
        listJobsForWorkflowRunAttempt: async ({ attempt_number }) => {
          attempts.push(attempt_number);
          return Object.entries(policy.prStagingJobs).map(([name, expected]) => ({
            name,
            status: 'completed',
            conclusion: name === failing ? 'failure' : expected,
          }));
        },
      },
    },
  };
  try {
    // The run actor is not the triggering actor: a re-run by someone else is refused.
    await assert.rejects(
      restage.stagedHeadEvidence(github, context, {}),
      /not triggered by the owner/
    );
    admission.stagingEvidence = async () => ({
      runId: 30,
      attempt: 2,
      run: { triggering_actor: { login: 'oborskyivitalii' } },
    });
    assert.deepEqual(await restage.stagedHeadEvidence(github, context, {}), {
      run: 30,
      attempt: 2,
    });
    assert.deepEqual(attempts, [2]);
    for (const name of Object.keys(policy.prStagingJobs).filter(
      (key) => policy.prStagingJobs[key] === 'success'
    )) {
      failing = name;
      await assert.rejects(restage.stagedHeadEvidence(github, context, {}), new RegExp(name));
    }
  } finally {
    admission.stagingEvidence = original;
  }
});

test('restage job table: production requires every restage job except the decision-only output (WB5-7)', () => {
  assert.deepEqual(restage.restageJobs, [
    'resolve',
    'decide',
    'candidate',
    'build',
    'publish',
    'full / build',
    'full / static',
    'full / host',
    'full / staging',
    'full / gate',
    'deploy-lock',
    'promote',
    'record',
  ]);
});

test('publicInputs runs the production content-baseline check on the gate manifest baseline (WB5-2)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../tools/release/actions.cjs'), 'utf8');
  const body = source.slice(source.indexOf('async function publicInputs('));
  assert.match(
    body.slice(0, body.indexOf('\n}\n')),
    /const baseline = gate\.staging\.manifest\.contentRelease\?\.admission;\n\s*if \(baseline\) await verifyContentBaseline\(github, context, baseline\);/
  );
});

test('production record path: a staged-head record reads the PR staging as the writer does (WB5-1)', async () => {
  const headRecord = restage.record(
    fields({
      basis: 'staged-head',
      from: { kind: 'staging', head: H, run: 30, attempt: 2 },
      run: 81,
    })
  );
  const entries = [{ run: 81, attempt: 1, value: headRecord }];
  const pr = {
    number: 7,
    merged: true,
    base: { ref: 'main', repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    head: { sha: H, repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    merge_commit_sha: M,
    merged_by: { login: 'oborskyivitalii' },
  };
  const names = policy.names(30, 2);
  const github = recordsGitHub(entries);
  const recordArtifacts = github.rest.actions.listWorkflowRunArtifacts;
  let actor = 'oborskyivitalii',
    attempt = 2,
    failing = null,
    head = H;
  // The release PR read (first) keeps H; the staged PR read (second) sees `head`.
  let reads = 0;
  github.rest.pulls = {
    get: async () => ({
      data: { ...pr, head: { ...pr.head, sha: reads++ % 2 === 0 ? H : head } },
    }),
  };
  github.rest.issues = { listEventsForTimeline: async () => [] };
  github.rest.repos = {
    getCommit: async ({ ref }) => ({ data: { commit: { tree: { sha: ref === H ? X : T } } } }),
  };
  const jobAttempts = [];
  let runId = 30,
    runActor = null;
  github.rest.actions.listJobsForWorkflowRunAttempt = async ({ run_id, attempt_number }) =>
    run_id === 30 && jobAttempts.push(attempt_number)
      ? Object.entries(policy.prStagingJobs).map(([name, expected]) => ({
          name,
          status: 'completed',
          conclusion:
            name === failing ? (expected === 'success' ? 'failure' : 'success') : expected,
        }))
      : [{ name: 'record', status: 'completed', conclusion: 'success' }];
  github.rest.actions.listWorkflowRunArtifacts = async (params) =>
    params.run_id === 30
      ? [names.public, names.gate, ...names.reports].map((name, i) => ({
          id: 7000 + i,
          name,
          expired: false,
          digest: 'sha256:' + 'b'.repeat(64),
          workflow_run: { id: 30, head_sha: L },
        }))
      : recordArtifacts(params);
  const admission = require('../tools/staging/admission.cjs');
  const original = admission.stagingEvidence;
  admission.stagingEvidence = async () => ({
    runId,
    attempt,
    run: {
      id: 30,
      head_sha: L,
      triggering_actor: { login: actor },
      ...(runActor ? { actor: { login: runActor } } : {}),
    },
    check: { id: 5 },
  });
  const options = { download: downloadFor(entries), runner: attestingRunner() };
  try {
    const proof = await policy.authenticate(github, context, 7, M, options);
    assert.equal(proof.derivation, 'eligible-main-record');
    assert.deepEqual(proof.staging, { kind: 'pr', pr: 7, head: H, run: 30, attempt: 2 });
    assert.equal(proof.checkpointCheck, 5);
    assert.equal(proof.testedSource, H);
    assert.equal(proof.stagingTree, X);
    assert.equal(proof.public.name, names.public);
    actor = 'someone-else';
    await assert.rejects(policy.authenticate(github, context, 7, M, options), /someone-else/);
    actor = 'oborskyivitalii';
    attempt = 1;
    await assert.rejects(
      policy.authenticate(github, context, 7, M, options),
      /record names another staging attempt/
    );
    attempt = 2;
    // Every row of the PR staging job table, skipped rows included.
    for (const name of Object.keys(policy.prStagingJobs)) {
      failing = name;
      await assert.rejects(policy.authenticate(github, context, 7, M, options), new RegExp(name));
    }
    failing = null;
    // The named attempt's jobs are read.
    assert.ok(jobAttempts.length && jobAttempts.every((value) => value === 2));
    // Another staging run id is refused.
    runId = 31;
    await assert.rejects(
      policy.authenticate(github, context, 7, M, options),
      /record names another staging run/
    );
    runId = 30;
    // The run actor is not the triggering actor.
    runActor = 'oborskyivitalii';
    actor = 'someone-else';
    await assert.rejects(policy.authenticate(github, context, 7, M, options), /someone-else/);
    actor = 'oborskyivitalii';
    head = X;
    await assert.rejects(
      policy.authenticate(github, context, 7, M, options),
      /staged PR head moved/
    );
  } finally {
    admission.stagingEvidence = original;
  }
});

// ---- Round 6 corrections ----

test('dispatch: the clearing walk failing on a lookup, or the record index failing, still restages (WB6-1)', async () => {
  // No records: the walk reaches the failing PR lookup.
  const args = evaluateArgs([], { force: true });
  args.github.rest.repos.listPullRequestsAssociatedWithCommit = async () => {
    throw new Error('API 502');
  };
  assert.deepEqual(await restage.evaluate(args), {
    action: 'restage',
    reason: 'owner dispatch retry',
    trust: 'owner-merge',
  });
  const noIndex = evaluateArgs([], { force: true });
  noIndex.github.rest.actions.listWorkflowRuns = async () => {
    throw new Error('API 502');
  };
  noIndex.github.rest.repos.getBranch = async () => {
    throw new Error('API 502');
  };
  assert.equal((await restage.evaluate(noIndex)).reason, 'owner dispatch retry');
  // A dispatch of a violation merge never claims to clear an earlier violation.
  const prs = { [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }) };
  const own = evaluateArgs([], {
    force: true,
    merge: { main: M, pr: { number: 7, head: H }, ownerMerge: false },
    head: { sha: M, tree: T, parents: [V, H] },
  });
  own.github = rangeGitHub([], prs, { extraCommits: { [M]: [V, H], [V]: [L] } });
  assert.deepEqual(await restage.evaluate(own), {
    action: 'restage',
    reason: 'owner dispatch retry',
    trust: 'violation',
  });
});

test('clearing walk: stops at any owner-trust record; a lookup error gives no note (m6-1, WB6-1)', async () => {
  const prs = { [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }) };
  const S = sha('3');
  // V, then a staged-head owner record S (PR branched after V), then M with drift.
  const entries = [
    {
      run: 52,
      attempt: 1,
      value: restage.record(
        fields({
          main: S,
          run: 52,
          basis: 'staged-head',
          from: { kind: 'staging', head: H, run: 30, attempt: 1 },
        })
      ),
    },
  ];
  const args = evaluateArgs(entries, {
    head: { sha: M, tree: T, parents: [S, H] },
    output: { ...built, manifestSha256: '0'.repeat(64) },
    git: strictGit(S, null, { [S]: [M] }),
  });
  args.github = rangeGitHub(entries, prs, { extraCommits: { [M]: [S, H], [S]: [V], [V]: [L] } });
  assert.doesNotMatch((await restage.evaluate(args)).reason, /clears an earlier/);
  // A failing lookup inside the walk: the decision stands, without a note.
  const broken = evaluateArgs([], {
    output: { status: 'failed' },
    head: { sha: M, tree: T, parents: [V, H] },
  });
  broken.github = rangeGitHub([], prs, { extraCommits: { [M]: [V, H], [V]: [L] } });
  broken.github.rest.repos.listPullRequestsAssociatedWithCommit = async () => {
    throw new Error('API 502');
  };
  assert.deepEqual(await restage.evaluate(broken), {
    action: 'restage',
    reason: 'the plain build of main failed',
    trust: 'owner-merge',
  });
});

test('status texts: the clearing note is not repeated in the cause; restage, cancelled and wiring (WB6-7..10)', () => {
  const decision = {
    action: 'restage',
    reason: 'drift; ' + restage.clearsNote,
    trust: 'owner-merge',
  };
  const text = restage.statusText(
    restage.outcome({ action: 'restage', record: 'success', decision }).outcome,
    M
  );
  assert.match(text, /Cause: drift\. This restage cleared/);
  assert.equal(text.split(restage.clearsNote).length, 1);
  const failed = restage.outcome({ action: 'restage', promote: 'failure' });
  assert.match(restage.statusText(failed.outcome, M), /restage failed: promotion failed/);
  const current = restage.outcome({ action: '', gates: { decide: 'cancelled' } });
  assert.equal(current.outcome.action, 'superseded');
  assert.equal(current.outcome.notify, true);
  assert.match(restage.statusText(current.outcome, M), /dispatch Site main restage/);
  const moved = restage.outcome({ action: '', mainMoved: true, gates: { decide: 'cancelled' } });
  assert.equal(moved.outcome.notify, false);
  assert.doesNotMatch(restage.statusText(moved.outcome, M), /dispatch/);
  assert.doesNotMatch(restage.unresolvedReason, /fails closed/);
  const workflow = fs.readFileSync(path.join(__dirname, '../' + restage.workflow), 'utf8');
  assert.match(workflow, /RESTAGE_RECORD: \$\{\{ needs\.record\.result \}\}/);
  assert.match(workflow, /RESTAGE_PROMOTE: \$\{\{ needs\.promote\.result \}\}/);
  assert.match(workflow, /outcome\.notify===true/);
});

test('job tables: every row, skipped rows included, must match for the writer (WB6-4)', async () => {
  const admission = require('../tools/staging/admission.cjs');
  const original = admission.stagingEvidence;
  admission.stagingEvidence = async () => ({
    runId: 30,
    attempt: 2,
    run: { triggering_actor: { login: 'oborskyivitalii' } },
  });
  let wrong = null;
  const github = {
    paginate: async (method, params) => method(params),
    rest: {
      actions: {
        listJobsForWorkflowRunAttempt: async () =>
          Object.entries(policy.prStagingJobs).map(([name, expected]) => ({
            name,
            status: 'completed',
            conclusion:
              name === wrong ? (expected === 'success' ? 'skipped' : 'success') : expected,
          })),
      },
    },
  };
  try {
    for (const name of Object.keys(policy.prStagingJobs)) {
      wrong = name;
      await assert.rejects(restage.stagedHeadEvidence(github, context, {}), new RegExp(name));
    }
  } finally {
    admission.stagingEvidence = original;
  }
});

// ---- Round 7 corrections ----

test('supersession: only a newer, authenticated record supersedes (WB7-2)', async () => {
  const N = sha('9');
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  // Main moved to N, but only the older ancestor L has a record: M is decided.
  const moved = evaluateArgs(entries, { history: { tip: N, extraCommits: { [N]: [M] } } });
  assert.equal((await restage.evaluate(moved)).basis, 'carried');
  // N is listed but its record does not authenticate: no supersession.
  const listed = [
    ...entries,
    { run: 70, attempt: 1, value: restage.record(fields({ main: N, run: 70 })) },
  ];
  const unsigned = evaluateArgs(listed, { history: { tip: N, extraCommits: { [N]: [M] } } });
  const good = attestingRunner();
  unsigned.runner = (command, argv) =>
    /record-701/.test(argv[2])
      ? { status: 1, stdout: '', stderr: 'no attestation' }
      : good(command, argv);
  assert.equal((await restage.evaluate(unsigned)).basis, 'carried');
});

test('clearing walk: reaches a violation several commits back; an unauthenticated record stops it (WB7-5, F7-1)', async () => {
  const [P1, P2, P3] = [sha('1'), sha('2'), sha('3')];
  const prs = {
    [P1]: ownerPR(21),
    [P2]: ownerPR(22),
    [P3]: ownerPR(23),
    [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }),
  };
  const history = { extraCommits: { [M]: [P3, H], [P3]: [P2], [P2]: [P1], [P1]: [V], [V]: [L] } };
  const args = evaluateArgs([], { head: { sha: M, tree: T, parents: [P3, H] } });
  args.github = rangeGitHub([], prs, history);
  assert.equal(
    (await restage.evaluate(args)).reason,
    'no record to carry (bootstrap, or none within the walk); ' + restage.clearsNote
  );
  // A restaged owner record on P2 that no longer authenticates: no claim.
  const listed = [{ run: 52, attempt: 1, value: restage.record(fields({ main: P2, run: 52 })) }];
  const stale = evaluateArgs(listed, {
    head: { sha: M, tree: T, parents: [P3, H] },
    output: { ...built, manifestSha256: '0'.repeat(64) },
  });
  stale.github = rangeGitHub(listed, prs, history);
  stale.runner = () => ({ status: 1, stdout: '', stderr: 'no attestation' });
  assert.doesNotMatch((await restage.evaluate(stale)).reason, /clears an earlier/);
});

test('status wiring: the comment condition and the promote need are exact (WB7-3)', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../' + restage.workflow), 'utf8');
  assert.match(
    workflow,
    /const loud=outcome\.action==='restaged'\|\|outcome\.action==='failed'\|\|outcome\.notify===true\|\|violation;/
  );
  const close = workflow.match(/\n {2}status-close:\n {4}needs:\s*\[([^\]]*)\]/);
  const needs = close[1].split(',').map((name) => name.trim());
  for (const name of ['resolve', 'status-open', 'decide', 'promote', 'record'])
    assert.ok(needs.includes(name), name);
});

test('production record path: a carry rooted at another PR staged head reads that PR (WB7-4)', async () => {
  const H2 = sha('6');
  const root = restage.record(
    fields({
      main: L,
      basis: 'staged-head',
      from: { kind: 'staging', head: H2, run: 30, attempt: 1 },
      pr: { number: 8, head: H2 },
      run: 80,
    })
  );
  const top = restage.record(
    fields({ basis: 'carried', from: { kind: 'record', main: L, run: 80, attempt: 1 }, run: 82 })
  );
  const entries = [
    { run: 80, attempt: 1, value: root },
    { run: 82, attempt: 1, value: top },
  ];
  const pull = (number, head) => ({
    number,
    merged: true,
    base: { ref: 'main', repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    head: { sha: head, repo: { full_name: 'oborskyivitalii/oborskyivitalii' } },
    merge_commit_sha: number === 7 ? M : L,
    merged_by: { login: 'oborskyivitalii' },
  });
  const names = policy.names(30, 1);
  const github = recordsGitHub(entries);
  const recordArtifacts = github.rest.actions.listWorkflowRunArtifacts;
  github.rest.pulls = {
    get: async ({ pull_number }) => ({ data: pull(pull_number, pull_number === 7 ? H : H2) }),
  };
  github.rest.issues = { listEventsForTimeline: async () => [] };
  github.rest.repos = {
    getCommit: async ({ ref }) => ({ data: { commit: { tree: { sha: ref === H ? X : T } } } }),
  };
  github.rest.actions.listJobsForWorkflowRunAttempt = async ({ run_id }) =>
    run_id === 30
      ? Object.entries(policy.prStagingJobs).map(([name, conclusion]) => ({
          name,
          status: 'completed',
          conclusion,
        }))
      : [{ name: 'record', status: 'completed', conclusion: 'success' }];
  github.rest.actions.listWorkflowRunArtifacts = async (params) =>
    params.run_id === 30
      ? [names.public, names.gate, ...names.reports].map((name, i) => ({
          id: 7100 + i,
          name,
          expired: false,
          digest: 'sha256:' + 'c'.repeat(64),
          workflow_run: { id: 30, head_sha: L },
        }))
      : recordArtifacts(params);
  const admission = require('../tools/staging/admission.cjs');
  const original = admission.stagingEvidence;
  admission.stagingEvidence = async (gh, ctx, staged) => {
    assert.equal(staged.number, 8, 'staging evidence read for another PR');
    assert.equal(staged.head.sha, H2);
    return {
      runId: 30,
      attempt: 1,
      run: { id: 30, head_sha: L, triggering_actor: { login: 'oborskyivitalii' } },
      check: { id: 6 },
    };
  };
  try {
    const proof = await policy.authenticate(github, context, 7, M, {
      download: downloadFor(entries),
      runner: attestingRunner(),
    });
    assert.deepEqual(proof.staging, { kind: 'pr', pr: 8, head: H2, run: 30, attempt: 1 });
    assert.equal(proof.testedSource, H2);
  } finally {
    admission.stagingEvidence = original;
  }
});

// ---- Round 8 nits ----

test('clearing walk: an unverifiable record of the violation merge itself still gives the note (m8-1)', async () => {
  const prs = { [V]: ownerPR(11, { events: [{ event: 'auto_merge_enabled' }] }) };
  const listed = [
    {
      run: 53,
      attempt: 1,
      value: restage.record(fields({ main: V, run: 53, trust: 'violation' })),
    },
  ];
  const args = evaluateArgs(listed, {
    head: { sha: M, tree: T, parents: [V, H] },
    output: { ...built, manifestSha256: '0'.repeat(64) },
  });
  args.github = rangeGitHub(listed, prs, { extraCommits: { [M]: [V, H], [V]: [L] } });
  args.runner = () => ({ status: 1, stdout: '', stderr: 'no attestation' });
  assert.ok((await restage.evaluate(args)).reason.endsWith(restage.clearsNote));
});

test('status-close always runs once the check is open (WB8 W12)', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../' + restage.workflow), 'utf8');
  assert.match(
    workflow,
    /\n {2}status-close:\n[^]*?\n {4}if: always\(\) && needs\.status-open\.result == 'success'\n/
  );
});

// ---- Codex review on PR 241: Color rendition inputs ----

test('rendition: staged-head and carried evidence require identical Color rendition inputs', async () => {
  const prs = { [L]: ownerPR(12) };
  const staged = stagedArgs([], prs, [M]);
  const seen = [];
  staged.git.sameRendition = (a, b) => (seen.push([a, b]), true);
  assert.equal((await restage.evaluate(staged)).basis, 'staged-head');
  assert.deepEqual(seen[0], [H, M]);
  staged.git.sameRendition = () => false;
  assert.deepEqual(await restage.evaluate(staged), {
    action: 'restage',
    reason: 'the Color rendition inputs differ from the staged head',
    trust: 'owner-merge',
  });
  const entries = [{ run: 50, attempt: 1, value: restage.record(fields({ main: L, run: 50 })) }];
  const carried = evaluateArgs(entries, { git: strictGit(L, L, { [L]: [M] }) });
  const pairs = [];
  carried.git.sameRendition = (a, b) => (pairs.push([a, b]), true);
  assert.equal((await restage.evaluate(carried)).basis, 'carried');
  assert.deepEqual(pairs, [[L, M]]);
  carried.git.sameRendition = () => false;
  // Round 10 (R10-m2, EX10-1): a rendition-only difference names its own cause.
  assert.deepEqual(await restage.evaluate(carried), {
    action: 'restage',
    reason: 'the Color rendition inputs differ from the record of ' + L.slice(0, 12),
    trust: 'owner-merge',
  });
  // A plain output drift keeps the drift cause even when the rendition differs too.
  carried.output = { ...carried.output, manifestSha256: 'e'.repeat(64) };
  let listed = 0;
  carried.git.sameRendition = () => (listed++, false);
  assert.match(
    (await restage.evaluate(carried)).reason,
    /^drift: output differs from the record of /
  );
  // Round 11 (WB L-1): a plain drift needs no rendition comparison.
  assert.equal(listed, 0);
});

test('rendition: sameRendition diffs exactly the Color inputs and fails closed', () => {
  // Rounds 10 and 10b: the modules the rendition runs with their load-time
  // dependencies, the effect styles, the retained manifest and review-flow.cjs.
  const inputs = restage.renditionInputs();
  for (const file of [
    ...require('../tools/site/effects.cjs').effectInputs,
    'site/retained/manifest.json',
    'site/engine/article-tags.cjs',
    'tools/staging/review-flow.cjs',
    'tools/quality/budgets.json',
    'tools/site/edition-retention.cjs',
    'tools/site/fallback.cjs',
    'tools/site/social-image.cjs',
    'tools/site/snapshot.cjs',
    'tools/quality/artifact.cjs',
  ])
    assert.ok(inputs.includes(file), file);
  // Lazy requires the rendition never runs stay out, so equal-output tooling
  // merges are still carried (D-7).
  for (const file of [
    'tools/quality/test-profiles.json',
    'tools/staging/main-restage.cjs',
    'tools/staging/admission.cjs',
    'tools/release/staging-policy.cjs',
    'tools/build_site_previews.cjs',
  ])
    assert.ok(!inputs.includes(file), file);
  assert.deepEqual(inputs, [...new Set(inputs)].sort());
  const calls = [];
  const spawn = (status) => (command, argv) => (calls.push([command, argv]), { status });
  assert.equal(restage.sameRendition(L, M, spawn(0)), true);
  assert.deepEqual(calls[0], ['git', ['diff', '--quiet', L, M, '--', ...inputs]]);
  assert.equal(restage.sameRendition(L, M, spawn(1)), false);
  assert.equal(restage.sameRendition(L, M, spawn(128)), false);
  assert.equal(restage.sameRendition(L, M, spawn(null)), false);
  // A failure to list the inputs is "different" too, and runs no git.
  const before = calls.length;
  const broken = () => {
    throw new Error('missing module');
  };
  assert.equal(restage.sameRendition(L, M, spawn(0), broken), false);
  assert.equal(calls.length, before);
  assert.throws(() => restage.sameRendition('main', M, spawn(0)), /exact commit SHA/);
  const workflow = fs.readFileSync(
    path.join(__dirname, '../.github/workflows/site-main-restage.yml'),
    'utf8'
  );
  assert.ok(workflow.includes('sameRendition:(a,b)=>restage.sameRendition(a,b),'));
  // The decide job needs full history and both commits for the git diff (WB L-4).
  const decide = workflow.slice(
    workflow.indexOf('\n  decide:'),
    workflow.indexOf('\n  candidate:')
  );
  assert.match(decide, /fetch-depth: 0/);
  assert.ok(decide.includes("cp.execFileSync('git',['fetch','--no-tags','origin',main,head]);"));
});

test('rendition: a real traced Color rendition reads and runs only listed files', () => {
  // Round 10b and 11: build the plain site, then load review-flow and run
  // rendition() in a child with V8 coverage and file-read tracing from the
  // start. Every repository file it reads, or whose named functions run, must
  // be a rendition input. Limit: a value read from an already loaded module
  // without running one of its named functions is not seen.
  const root = path.join(__dirname, '..');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rendition-trace-'));
  try {
    const dir = path.join(work, 'plain'),
      coverage = path.join(work, 'coverage'),
      reads = path.join(work, 'reads.json');
    const build = cp.spawnSync(
      process.execPath,
      [
        '-e',
        "require('./tools/quality/artifact.cjs').build(process.argv[1], { articlePreviewMode: 'false' })",
        dir,
      ],
      { cwd: root, encoding: 'utf8' }
    );
    assert.equal(build.status, 0, build.stderr);
    const script = [
      "const fs = require('node:fs'), path = require('node:path');",
      'const [dir, out] = process.argv.slice(1), root = process.cwd(), seen = new Set();',
      "for (const name of ['readFileSync', 'readdirSync', 'statSync', 'existsSync', 'openSync', 'lstatSync']) {",
      '  const original = fs[name];',
      '  fs[name] = function (file, ...rest) {',
      '    if (typeof file === "string" || file instanceof URL) seen.add(path.resolve(String(file)));',
      '    return original.call(this, file, ...rest);',
      '  };',
      '}',
      "const flow = require('./tools/staging/review-flow.cjs');",
      "if (flow.rendition(dir, root).id !== 'color') throw new Error('not a Color rendition');",
      'fs.writeFileSync(out, JSON.stringify([...seen]));',
    ].join('\n');
    const run = cp.spawnSync(process.execPath, ['-e', script, dir, reads], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, NODE_V8_COVERAGE: coverage },
    });
    assert.equal(run.status, 0, run.stderr);
    const used = new Set(),
      ran = new Set();
    const relative = (absolute) => {
      const file = path.relative(root, absolute).split(path.sep).join('/');
      return !file.startsWith('..') &&
        !file.split('/').includes('node_modules') &&
        fs.existsSync(absolute)
        ? file
        : null;
    };
    for (const absolute of JSON.parse(fs.readFileSync(reads, 'utf8')))
      if (relative(absolute)) used.add(relative(absolute));
    for (const name of fs.readdirSync(coverage))
      for (const script of JSON.parse(fs.readFileSync(path.join(coverage, name), 'utf8')).result)
        if (
          script.url.startsWith('file://') &&
          script.functions.some((fn) => fn.functionName && fn.ranges[0].count > 0)
        ) {
          const file = relative(require('node:url').fileURLToPath(script.url));
          if (file) ran.add(file);
        }
    const inputs = restage.renditionInputs();
    // Round 11: reads count from the start. review-flow's own load-time modules
    // are read at startup but serve staging, not the rendition: they may be
    // read, but none of their named functions may run.
    const startupOnly = [
      'site/content/catalog.json',
      'tools/quality/serve.cjs',
      'tools/staging/hosted.cjs',
      'tools/staging/package.cjs',
    ];
    assert.deepEqual(
      startupOnly.filter((file) => ran.has(file)),
      []
    );
    const missing = [...new Set([...used, ...ran])].filter(
      (file) => !inputs.includes(file) && !startupOnly.includes(file)
    );
    assert.ok(ran.has('tools/staging/color.cjs'), 'the trace saw the Color build');
    assert.deepEqual(missing, []);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test('ownerMerge: a typed violation is false; an untyped error is rethrown whatever its text (round 10 F2)', async () => {
  const pr = { number: 7, merged_by: { login: 'oborskyivitalii' }, auto_merge: null };
  let timeline = async () => [];
  const github = {
    paginate: async () => timeline(),
    rest: { issues: { listEventsForTimeline: () => {} } },
  };
  assert.equal(await restage.ownerMerge(github, context, pr), true);
  timeline = async () => [{ event: 'auto_merge_enabled' }];
  assert.equal(await restage.ownerMerge(github, context, pr), false);
  timeline = async () => [];
  assert.equal(
    await restage.ownerMerge(github, context, { ...pr, merged_by: { login: 'someone' } }),
    false
  );
  timeline = async () => {
    throw new Error('owner lookup failed');
  };
  await assert.rejects(restage.ownerMerge(github, context, pr), /owner lookup failed/);
  // Round 10b (WB L-1): an error with another code is not a violation.
  timeline = async () => null;
  await assert.rejects(restage.ownerMerge(github, context, pr), { code: 'ERR_ASSERTION' });
  // Round 10b (WB L-2): auto-merge still set on the PR is not an owner merge.
  timeline = async () => [];
  assert.equal(await restage.ownerMerge(github, context, { ...pr, auto_merge: {} }), false);
});

// Issue 257 AC01: a transient Rekor failure in the record attestation is retried
// once after a pause; a second failure still fails the record job.
function assertRecordRetry(workflow) {
  const job = workflow.jobs.record;
  assert.equal(job['continue-on-error'], undefined, 'the record job tolerates no failure');
  const steps = job.steps;
  const attest = steps.filter((step) =>
    String(step.uses).startsWith('actions/attest-build-provenance@')
  );
  assert.equal(attest.length, 2, 'one attestation and exactly one retry');
  const [first, retry] = attest;
  assert.equal(first.id, 'attest');
  assert.equal(first.if, undefined, 'the first attestation has no condition');
  assert.equal(first['continue-on-error'], true);
  assert.equal(first.uses, retry.uses, 'the retry uses the same pinned action');
  assert.deepEqual(first.with, { 'subject-path': 'record/main-eligibility.json' });
  assert.deepEqual(retry.with, first.with);
  assert.equal(retry.if, "steps.attest.outcome == 'failure'");
  assert.equal(retry['continue-on-error'], undefined, 'a second failure fails the job');
  const firstIndex = steps.indexOf(first),
    retryIndex = steps.indexOf(retry);
  const pause = steps.slice(firstIndex + 1, retryIndex);
  assert.equal(pause.length, 1);
  assert.equal(pause[0].if, "steps.attest.outcome == 'failure'");
  assert.match(pause[0].run, /^sleep [1-9][0-9]+$/);
  assert.equal(retryIndex, steps.length - 1, 'nothing runs after the attestation');
}

test('static: the record attestation is retried once after a pause and then fails closed', () => {
  const yaml = require('../tools/quality/toolchain/node_modules/yaml');
  const source = fs.readFileSync(
    path.join(__dirname, '../.github/workflows/site-main-restage.yml'),
    'utf8'
  );
  assertRecordRetry(yaml.parse(source));
  const mutations = [
    [
      (workflow) => {
        workflow.jobs.record['continue-on-error'] = true;
      },
      /tolerates no failure/,
    ],
    [
      (workflow) => {
        workflow.jobs.record.steps.at(-1)['continue-on-error'] = true;
      },
      /a second failure fails the job/,
    ],
    [
      (workflow) => {
        workflow.jobs.record.steps.splice(-2, 2);
      },
      /exactly one retry/,
    ],
    [
      (workflow) => {
        workflow.jobs.record.steps.find((step) => step.id === 'attest').if = 'success()';
      },
      /has no condition/,
    ],
  ];
  for (const [mutate, message] of mutations) {
    const workflow = yaml.parse(source);
    mutate(workflow);
    assert.throws(() => assertRecordRetry(workflow), { name: 'AssertionError', message });
  }
});
