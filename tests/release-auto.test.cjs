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
        listWorkflowRuns: async ({ workflow_id, status }) => {
          assert.equal(workflow_id, 'site-production.yml');
          seen.push(status);
          return { data: { total_count: status === busy ? 1 : 0 } };
        },
      },
    },
  });
  const context = { repo: { owner: 'o', repo: 'r' } };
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
