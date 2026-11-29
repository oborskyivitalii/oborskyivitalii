'use strict';
// Issue 221 AC02: automatic staging eligibility, the staging-alias lock and
// the static workflow policy for the automatic route.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const auto = require('../tools/staging/auto-stage.cjs');
const lock = require('../tools/staging/lock.cjs');
const admission = require('../tools/quality/delivery-admission.cjs');

const root = path.resolve(__dirname, '..');
const owner = 'oborskyivitalii';
const repository = owner + '/' + owner;
const head = 'a'.repeat(40);
const newer = 'b'.repeat(40);

function bareRemote(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-remote-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  execFileSync('git', ['init', '--quiet', '--bare', dir]);
  return dir;
}
const holder = (run, attempt = 1, pr = 7) => ({ run, attempt, pr, source: head });

test('the staging alias lock is exclusive, released only by its holder and stolen only when stale', async (t) => {
  const remote = bareRemote(t);
  const never = async () => false;
  assert.equal((await lock.acquire({ remote, holder: holder(1), isStale: never })).acquired, true);
  // Re-acquiring as the same attempt is idempotent; a lost acknowledgement resolves to it.
  assert.equal((await lock.acquire({ remote, holder: holder(1), isStale: never })).acquired, true);
  const blocked = await lock.acquire({ remote, holder: holder(2), isStale: never, deadlineMs: 0 });
  assert.deepEqual(blocked, { acquired: false, reason: 'timed out' });
  assert.ok(lock.assertHeld({ remote, holder: holder(1) }));
  assert.throws(() => lock.assertHeld({ remote, holder: holder(2) }), /post \/stage/);
  // A re-run attempt of the holder run does not hold the lock.
  assert.throws(() => lock.assertHeld({ remote, holder: holder(1, 2) }), /does not hold/);
  assert.deepEqual(lock.release({ remote, holder: holder(2) }), { released: false });
  const stale = async (value) => value.run === 1;
  assert.equal((await lock.acquire({ remote, holder: holder(2), isStale: stale })).acquired, true);
  assert.throws(() => lock.assertHeld({ remote, holder: holder(1) }), /does not hold/);
  assert.deepEqual(lock.release({ remote, holder: holder(1) }), { released: false });
  assert.deepEqual(lock.release({ remote, holder: holder(2) }), { released: true });
  assert.equal((await lock.acquire({ remote, holder: holder(3), isStale: never })).acquired, true);
});

test('the lock waits while the holder runs, stops when the head moves and fails on an unreadable holder', async (t) => {
  const remote = bareRemote(t);
  await lock.acquire({ remote, holder: holder(1), isStale: async () => false });
  let now = 0,
    polls = 0;
  const waited = await lock.acquire({
    remote,
    holder: holder(2),
    // The holder finishes after two polls.
    isStale: async () => polls >= 2,
    clock: () => now,
    wait: async (ms) => {
      polls += 1;
      now += ms;
    },
    pollMs: 1000,
    deadlineMs: 10000,
  });
  assert.equal(waited.acquired, true);
  assert.equal(polls, 2);
  const moved = await lock.acquire({
    remote,
    holder: holder(3),
    isStale: async () => false,
    stillWanted: async () => false,
  });
  assert.deepEqual(moved, { acquired: false, reason: 'head moved' });
  // An unreadable holder is never deleted silently while recent.
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-bad-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  execFileSync('git', ['init', '--quiet', scratch]);
  const bad = execFileSync(
    'git',
    ['-C', scratch, 'commit-tree', '4b825dc642cb6eb9a060e54bf8d69288fbee4904', '-m', 'junk'],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'x',
        GIT_AUTHOR_EMAIL: 'x@invalid',
        GIT_COMMITTER_NAME: 'x',
        GIT_COMMITTER_EMAIL: 'x@invalid',
      },
    }
  ).trim();
  execFileSync('git', ['-C', scratch, 'push', '--quiet', '--force', remote, bad + ':' + lock.ref]);
  await assert.rejects(
    lock.acquire({ remote, holder: holder(4), isStale: async () => true, deadlineMs: 0 }),
    /unreadable staging lock holder/
  );
  assert.equal(lock.parseHolder('junk'), null);
  assert.deepEqual(lock.parseHolder(lock.holderLine(holder(5))), holder(5));
});

function workflowRun(overrides = {}) {
  return {
    path: '.github/workflows/site-checks.yml',
    event: 'pull_request',
    head_repository: { full_name: repository },
    triggering_actor: { login: owner },
    conclusion: 'success',
    head_sha: head,
    pull_requests: [{ number: 7 }],
    ...overrides,
  };
}
function fixture({ run = {}, pr = {}, checks = [], green = true } = {}) {
  const context = {
    repo: { owner, repo: owner },
    eventName: 'workflow_run',
    ref: 'refs/heads/main',
    payload: { workflow_run: workflowRun(run) },
  };
  const current = {
    number: 7,
    state: 'open',
    draft: false,
    user: { login: owner },
    head: { sha: head, repo: { full_name: repository } },
    base: { ref: 'main', repo: { full_name: repository } },
    ...pr,
  };
  const github = {
    paginate: async () => checks,
    rest: {
      pulls: { get: async () => ({ data: current }) },
      checks: { listForRef: 'checks' },
    },
  };
  const requireAdmission = async () => {
    if (!green) throw new Error('admission still running');
  };
  return { github, context, requireAdmission };
}
async function decide(options) {
  const f = fixture(options);
  return auto.eligibility(f.github, f.context, f.requireAdmission);
}

test('automatic staging starts only for an owner, same-repository, Ready PR whose three checks are green', async () => {
  assert.deepEqual(await decide(), { eligible: true, reason: 'eligible', number: 7, source: head });
  const declined = [
    { run: { path: '.github/workflows/unrelated.yml' } },
    { run: { event: 'push' } },
    { run: { head_repository: { full_name: 'fork/repo' } } },
    { run: { triggering_actor: { login: 'someone' } } },
    { run: { conclusion: 'failure' } },
    { run: { pull_requests: [] } },
    { pr: { state: 'closed' } },
    { pr: { draft: true } },
    { pr: { user: { login: 'someone' } } },
    { pr: { head: { sha: head, repo: { full_name: 'fork/repo' } } } },
    { pr: { base: { ref: 'other', repo: { full_name: repository } } } },
    // Each completion order: until the last of the three is green, nothing starts.
    { green: false },
  ];
  for (const options of declined) assert.equal((await decide(options)).eligible, false);
});

test('one automatic attempt per head; a late old-head completion stages the current head', async () => {
  const attempt = { name: 'Staging admission', app: { id: 15368 }, external_id: '900/1' };
  const repeated = await decide({ checks: [attempt] });
  assert.equal(repeated.eligible, false);
  assert.match(repeated.reason, /post \/stage to retry/);
  // Change admission's own check and forged foreign checks are not attempts.
  for (const check of [
    { ...attempt, external_id: 'change-admission/1/1/7/' + head },
    { ...attempt, app: { id: 1 } },
  ])
    assert.equal((await decide({ checks: [check] })).eligible, true);
  const late = await decide({
    run: { head_sha: 'c'.repeat(40) },
    pr: { head: { sha: newer, repo: { full_name: repository } } },
  });
  assert.deepEqual(late, { eligible: true, reason: 'eligible', number: 7, source: newer });
});

test('the in-workflow comparison can only waive staging', () => {
  assert.equal(auto.needsStaging(null), true);
  assert.equal(auto.needsStaging({ stagingInapplicable: false }), true);
  assert.equal(auto.needsStaging({}), true);
  assert.equal(auto.needsStaging({ stagingInapplicable: true }), false);
});

test('a declined or jobless automatic run is not a staging attempt', () => {
  const job = (name, status, conclusion) => ({ name, status, conclusion });
  assert.equal(admission.automaticAttempt([]), false);
  assert.equal(admission.automaticAttempt([job('target', 'completed', 'failure')]), false);
  assert.equal(admission.automaticAttempt([job('begin-admission', 'completed', 'skipped')]), false);
  assert.equal(admission.automaticAttempt([job('begin-admission', 'queued', null)]), true);
  assert.equal(admission.automaticAttempt([job('begin-admission', 'completed', 'failure')]), true);
});

function jobBlock(text, name) {
  const start = text.indexOf('\n  ' + name + ':\n');
  assert.ok(start >= 0, 'missing job ' + name);
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n {2}[a-z][a-z0-9-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 3);
}

test('static policy: the automatic route never gives candidate code a secret or a write token', () => {
  const text = fs.readFileSync(path.join(root, '.github/workflows/site-color-review.yml'), 'utf8');
  assert.match(
    text,
    /workflow_run:\n {4}workflows: \[Site basic checks, Local navigation checks, Issue acceptance evidence\]/
  );
  const jobs = [...text.matchAll(/\n {2}([a-z][a-z0-9-]*):\n/g)].map((match) => match[1]);
  // Only the two lock jobs hold contents: write.
  const writers = jobs.filter((name) => /contents: write/.test(jobBlock(text, name)));
  assert.deepEqual(writers.sort(), ['deploy-lock', 'deploy-unlock']);
  for (const name of writers) {
    const block = jobBlock(text, name);
    assert.doesNotMatch(block, /environment:/);
    assert.doesNotMatch(block, /secrets\./);
    assert.doesNotMatch(block, /download-artifact|outputs\.source \}\}\n {10}path: candidate/);
    // Only main is checked out.
    for (const ref of block.matchAll(/ref: (.*)/g))
      assert.equal(ref[1].trim(), '${{ github.sha }}');
  }
  const output = jobBlock(text, 'auto-output');
  assert.match(output, /permissions:\n {6}contents: read\n {4}outputs:/);
  assert.doesNotMatch(output, /environment:|secrets\.|actions\/cache/);
  assert.match(output, /persist-credentials: false[\s\S]*persist-credentials: false/);
  // Event fields reach scripts only through env, never through expression text.
  for (const block of text.split(/\n {6}- /))
    if (/^\s*(?:run|script):/m.test(block.replace(/^[\s\S]*?(run:|script:)/, '$1')))
      assert.doesNotMatch(
        block.slice(block.search(/(?:run|script): \|/)),
        /\$\{\{ github\.event\.workflow_run/,
        'workflow_run fields must pass through env'
      );
  assert.doesNotMatch(text, /actions\/cache|cache: npm|cache: pip/);
  // The staging environment is reached only from default-branch events.
  assert.match(
    jobBlock(text, 'publish'),
    /environment: \$\{\{ needs\.target\.outputs\.mode == 'preview' && 'preview' \|\| 'staging' \}\}/
  );
  assert.match(jobBlock(text, 'promote'), /github\.ref == 'refs\/heads\/main'/);
  assert.match(jobBlock(text, 'promote'), /needs\.deploy-lock\.result == 'success'/);
  // The PR-event job no longer produces the required Staging admission context.
  assert.match(jobBlock(text, 'pr-admission'), /'Preview admission observation'/);
  assert.doesNotMatch(jobBlock(text, 'pr-admission'), /\|\| 'Staging admission' \}\}/);
});

test('static policy: every staging run consumer accepts the automatic route', () => {
  for (const [file, pattern] of [
    ['tools/staging/review-flow.cjs', /'workflow_dispatch', 'issue_comment', 'workflow_run'/],
    ['tools/staging/admission.cjs', /'workflow_dispatch', 'issue_comment', 'workflow_run'/],
    ['tools/pages/controller.cjs', /'workflow_dispatch', 'issue_comment', 'workflow_run'/],
    ['tools/pages/migration.cjs', /'workflow_dispatch', 'issue_comment', 'workflow_run'/],
    [
      'tools/quality/delivery-admission.cjs',
      /'issue_comment', 'workflow_dispatch', 'workflow_run'/,
    ],
  ])
    assert.match(fs.readFileSync(path.join(root, file), 'utf8'), pattern, file);
  for (const file of [
    'tools/staging/review-flow.cjs',
    'tools/pages/controller.cjs',
    'tools/pages/migration.cjs',
    'tools/staging/admission.cjs',
    'tools/quality/delivery-admission.cjs',
  ])
    assert.doesNotMatch(
      fs.readFileSync(path.join(root, file), 'utf8'),
      /\['(?:workflow_dispatch|issue_comment)', '(?:workflow_dispatch|issue_comment)'\]\.includes\((?:run|source)\.event\)/,
      file + ' keeps a manual-only staging allow-list'
    );
  // The legacy staging writer stays off the automatic path (its removal is AC04).
  const legacy = fs.readFileSync(path.join(root, '.github/workflows/site-staging.yml'), 'utf8');
  assert.doesNotMatch(legacy, /workflow_run:/);
});
