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

test('the lock waits while the holder runs, stops when the head moves and waits out a recent unreadable holder', async (t) => {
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
    [
      '-C',
      scratch,
      'commit-tree',
      execFileSync('git', ['-C', scratch, 'hash-object', '-w', '-t', 'tree', '--stdin'], {
        input: '',
        encoding: 'utf8',
      }).trim(),
      '-m',
      'junk',
    ],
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
  // A recent unreadable holder is waited out, never stolen.
  assert.deepEqual(
    await lock.acquire({ remote, holder: holder(4), isStale: async () => true, deadlineMs: 0 }),
    { acquired: false, reason: 'timed out' }
  );
  assert.equal(
    execFileSync('git', ['ls-remote', remote, lock.ref], { encoding: 'utf8' }).split(/\s+/)[0],
    bad
  );
  // After two hours without a readable holder it is taken over.
  const later = Date.now() + 3 * 60 * 60 * 1000;
  const taken = await lock.acquire({
    remote,
    holder: holder(4),
    isStale: async () => false,
    clock: () => later,
  });
  assert.equal(taken.acquired, true);
  assert.ok(lock.assertHeld({ remote, holder: holder(4) }));
  assert.equal(lock.parseHolder('junk'), null);
  assert.deepEqual(lock.parseHolder(lock.holderLine(holder(5))), holder(5));
});

test('two runs that race to steal a finished holder: the lease lets exactly one win', async (t) => {
  const remote = bareRemote(t);
  await lock.acquire({ remote, holder: holder(1), isStale: async () => false });
  // Both racers read the finished holder before either pushes.
  let arrived = 0,
    open;
  const barrier = new Promise((resolve) => (open = resolve));
  const isStale = async () => {
    arrived += 1;
    if (arrived === 2) open();
    await barrier;
    return true;
  };
  const results = await Promise.all([
    lock.acquire({ remote, holder: holder(2), isStale, deadlineMs: 0 }),
    lock.acquire({ remote, holder: holder(3), isStale, deadlineMs: 0 }),
  ]);
  assert.equal(results.filter((result) => result.acquired).length, 1);
  const winner = results[0].acquired ? 2 : 3;
  assert.ok(lock.assertHeld({ remote, holder: holder(winner) }));
  assert.throws(() => lock.assertHeld({ remote, holder: holder(5 - winner) }), /does not hold/);
});

test('a transient head check failure does not end the lock wait either', async (t) => {
  const remote = bareRemote(t);
  await lock.acquire({ remote, holder: holder(1), isStale: async () => false });
  let checks = 0;
  const stillWanted = async () => {
    checks += 1;
    if (checks === 1) throw Object.assign(new Error('Bad Gateway'), { status: 502 });
    return true;
  };
  const result = await lock.acquire({
    remote,
    holder: holder(2),
    isStale: async () => true,
    stillWanted,
    wait: async () => {},
    deadlineMs: 60000,
  });
  assert.equal(result.acquired, true);
});

test('a recent annotated tag at the lock ref is waited out, not taken over', async (t) => {
  const remote = bareRemote(t);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-tag-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'x',
    GIT_AUTHOR_EMAIL: 'x@invalid',
    GIT_COMMITTER_NAME: 'x',
    GIT_COMMITTER_EMAIL: 'x@invalid',
  };
  execFileSync('git', ['init', '--quiet', scratch]);
  execFileSync('git', ['-C', scratch, 'commit', '--quiet', '--allow-empty', '-m', 'base'], { env });
  execFileSync('git', ['-C', scratch, 'tag', '-a', 'staging-alias-lock', '-m', 'manual'], { env });
  execFileSync('git', ['-C', scratch, 'push', '--quiet', remote, lock.ref]);
  assert.deepEqual(
    await lock.acquire({ remote, holder: holder(2), isStale: async () => true, deadlineMs: 0 }),
    { acquired: false, reason: 'timed out' }
  );
  const later = Date.now() + 3 * 60 * 60 * 1000;
  assert.equal(
    (
      await lock.acquire({
        remote,
        holder: holder(2),
        isStale: async () => false,
        clock: () => later,
      })
    ).acquired,
    true
  );
});

test('a transient read failure does not end the lock wait, repeated failures do', async (t) => {
  const remote = bareRemote(t);
  let calls = 0;
  const flaky = async () => {
    calls += 1;
    if (calls === 1) throw new Error('transient');
    return true;
  };
  await lock.acquire({ remote, holder: holder(1), isStale: async () => false });
  const result = await lock.acquire({
    remote,
    holder: holder(2),
    isStale: flaky,
    wait: async () => {},
    deadlineMs: 60000,
  });
  assert.equal(result.acquired, true);
  const broken = async () => {
    throw new Error('api down');
  };
  await assert.rejects(
    lock.acquire({
      remote,
      holder: holder(3),
      isStale: broken,
      wait: async () => {},
      deadlineMs: 60000,
    }),
    /api down/
  );
});

test('the holder check treats a missing run as finished and a running one as live', async () => {
  const context = { repo: { owner, repo: owner } };
  const reply = (handler) => ({ rest: { actions: { getWorkflowRunAttempt: handler } } });
  const notFound = Object.assign(new Error('Not Found'), { status: 404 });
  assert.equal(
    await lock.runCompleted(
      reply(async () => {
        throw notFound;
      }),
      context,
      holder(1)
    ),
    true
  );
  assert.equal(
    await lock.runCompleted(
      reply(async () => ({ data: { status: 'completed' } })),
      context,
      holder(1)
    ),
    true
  );
  assert.equal(
    await lock.runCompleted(
      reply(async () => ({ data: { status: 'in_progress' } })),
      context,
      holder(1)
    ),
    false
  );
  const failure = Object.assign(new Error('boom'), { status: 500 });
  await assert.rejects(
    lock.runCompleted(
      reply(async () => {
        throw failure;
      }),
      context,
      holder(1)
    ),
    /boom/
  );
  const masked = [];
  const env = lock.gitAuth('secret-token', {}, (value) => masked.push(value));
  assert.equal(masked.length, 1);
  assert.ok(env.GIT_CONFIG_VALUE_0.endsWith(masked[0]));
});

test('a missing output comparison is a failed one, so staging stays required', () => {
  const base = 'c'.repeat(40);
  for (const raw of [undefined, '', 'null', '{bad'])
    assert.equal(auto.comparisonFor(raw, base, head).status, 'failed');
  const finished = { status: 'equal' };
  assert.deepEqual(auto.comparisonFor(JSON.stringify(finished), base, head), finished);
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
  assert.match(repeated.reason, /post \/stage only if that attempt failed/);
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
  // AC04 retired the legacy staging writer entirely.
  assert.equal(fs.existsSync(path.join(root, '.github/workflows/site-staging.yml')), false);
});

test('static policy: owner retries reach staging although the automatic jobs are skipped', () => {
  // A /stage comment or a dispatch skips auto and auto-output. GitHub's implicit
  // success() skips every job with a skipped ancestor, so each job below target
  // must test its needs itself, behind always().
  const text = fs.readFileSync(path.join(root, '.github/workflows/site-color-review.yml'), 'utf8');
  const jobs = [...text.matchAll(/\n {2}([a-z][a-z0-9-]*):\n/g)].map((match) => match[1]);
  const needs = Object.fromEntries(
    jobs.map((name) => {
      // needs is one line or a flow list spread over the following deeper lines.
      const line = jobBlock(text, name).match(/\n {4}needs:((?: .*)?\n(?: {6,}.*\n)*)/);
      return [
        name,
        line
          ? line[1]
              .replace(/[[\]\s]/g, '')
              .split(',')
              .filter(Boolean)
          : [],
      ];
    })
  );
  const ancestors = (name, seen = new Set()) => {
    for (const parent of needs[name] || [])
      if (!seen.has(parent)) seen.add(parent) && ancestors(parent, seen);
    return seen;
  };
  const below = jobs.filter((name) => name === 'target' || ancestors(name).has('target'));
  for (const name of ['begin-admission', 'candidate', 'status-comment', 'change-admission-receipt'])
    assert.ok(below.includes(name), name + ' missing from ' + below.join());
  for (const name of below) {
    const condition = jobBlock(text, name).match(/\n {4}if: (>-\n(?: {6}.*\n)+|.*\n)/);
    assert.ok(condition, name + ' needs an explicit condition');
    assert.match(condition[1], /always\(\)/, name + ' is skipped whenever auto is skipped');
  }
  assert.match(
    jobBlock(text, 'begin-admission'),
    /if: always\(\) && !cancelled\(\) && needs\.target\.result == 'success' && needs\.target\.outputs\.mode == 'staging'/
  );
});

test('static policy: an automatic staging completion can never cancel a real Change admission', () => {
  const text = fs.readFileSync(path.join(root, '.github/workflows/change-admission.yml'), 'utf8');
  const group = text.match(/\n {2}group: "change-admission-\$\{\{ (.*) \}\}"\n/);
  assert.ok(group, 'Change admission needs one quoted group expression');
  // The first alternative decides for every automatic (workflow_run-event)
  // staging run, declined or not: a group unique to this admission run.
  assert.ok(
    group[1].startsWith(
      "github.event.workflow_run.event == 'workflow_run' && format('automatic-staging-{0}', github.run_id) || "
    ),
    group[1]
  );
  assert.match(text, /\n {2}cancel-in-progress: true\n/);
});

test('static policy: the guards around the lock and the comment stay in place and the legacy writer stays gone', () => {
  const text = fs.readFileSync(path.join(root, '.github/workflows/site-color-review.yml'), 'utf8');
  const unlock = jobBlock(text, 'deploy-unlock');
  assert.match(unlock, /if: always\(\) && needs\.deploy-lock\.result == 'success'/);
  const take = jobBlock(text, 'deploy-lock');
  assert.match(take, /\n {4}timeout-minutes: 70\n/);
  assert.match(take, /persist-credentials: false/);
  assert.match(take, /github\.ref == 'refs\/heads\/main'/);
  assert.match(take, /needs\.target\.outputs\.mode == 'staging'/);
  // A declined automatic run writes no PR comment.
  assert.match(jobBlock(text, 'status-comment'), /needs\.target\.outputs\.declined != 'true'/);
  const promote = jobBlock(text, 'promote');
  // The holder is re-checked right before the deploy and before any rollback.
  assert.match(
    promote,
    /holds the staging alias lock before promotion[\s\S]*lock\.assertHeld[\s\S]*\n {6}- id: deploy\n/
  );
  // The pre-deploy holder check is unconditional.
  const check = promote.slice(
    promote.indexOf('holds the staging alias lock before promotion'),
    promote.indexOf('- id: deploy')
  );
  assert.doesNotMatch(check, /\n {8}if:|continue-on-error/);
  assert.match(
    promote,
    /- id: rollback-lock[\s\S]*lock\.assertHeld[\s\S]*- id: rollback\n {8}if: always\(\) && steps\.rollback-lock\.outcome == 'success'/
  );
  // The target job stages only an eligible decided head and passes the comparison through comparisonFor.
  const target = jobBlock(text, 'target');
  assert.match(target, /needs\.auto\.outputs\.eligible == 'true'/);
  assert.match(target, /flow\.lease\(pr,process\.env\.REVIEW_AUTO_SOURCE\)/);
  // The comparison that comparisonFor returns is the one selection() receives.
  assert.match(
    target,
    /const comparison=require\('\.\/tools\/staging\/auto-stage\.cjs'\)\.comparisonFor\(process\.env\.REVIEW_COMPARISON,base,pr\.head\.sha\);\s*plan=require\('\.\/tools\/quality\/delivery-observation\.cjs'\)\.selection\(process\.cwd\(\),base,pr\.head\.sha,comparison\);/
  );
  assert.doesNotMatch(target, /JSON\.parse\(process\.env\.REVIEW_COMPARISON/);
  // AC04 removed the legacy staging writer job from Site basic checks.
  const basic = fs.readFileSync(path.join(root, '.github/workflows/site-checks.yml'), 'utf8');
  assert.doesNotMatch(basic, /\n {2}staging:\n/);
  assert.doesNotMatch(basic, /site-staging\.yml/);
});

// Staging evidence: each check is bound to its run by the trusted target log.
function evidenceFixture(runs) {
  const pr = { number: 7, head: { sha: head } };
  const context = { repo: { owner, repo: owner } };
  const checks = runs.map((run, index) => ({
    id: index + 1,
    name: 'Staging admission',
    app: { id: 15368 },
    external_id: run.id + '/1',
    head_sha: head,
    status: 'completed',
    conclusion: 'success',
  }));
  const byId = new Map(runs.map((run) => [run.id, run]));
  const github = {
    paginate: async (method, options) =>
      method === 'checks' ? checks : byId.get(options.run_id).jobs,
    rest: {
      checks: { listForRef: 'checks' },
      actions: {
        listJobsForWorkflowRunAttempt: 'jobs',
        getWorkflowRun: async ({ run_id }) => ({ data: byId.get(run_id).run }),
        downloadJobLogsForWorkflowRun: async ({ job_id }) => ({ data: byId.get(job_id / 10).log }),
      },
    },
  };
  return { github, context, pr };
}
function evidenceRun(
  id,
  { pr = 7, source = head, title = 'Site staging PR #7', run = id, event = 'workflow_run' } = {}
) {
  const ok = (name, jobId) => ({ id: jobId, name, status: 'completed', conclusion: 'success' });
  return {
    id,
    run: {
      id,
      path: '.github/workflows/site-color-review.yml',
      head_branch: 'main',
      head_repository: { full_name: repository },
      display_title: title,
      run_attempt: 1,
      actor: { login: owner },
      event,
      status: 'completed',
      conclusion: 'success',
    },
    jobs: [ok('target', id * 10), ok('promote', id * 10 + 1), ok('merge-admission', id * 10 + 2)],
    log:
      '2026-11-29T00:00:00Z change-stage-target-v1 ' +
      JSON.stringify({ run, attempt: 1, pr, source }),
  };
}

test('staging evidence skips a check whose run is bound to another PR, head or run', async () => {
  const staging = require('../tools/staging/admission.cjs');
  const genuine = evidenceRun(10);
  // Newer checks (higher ids) that a forged or foreign run attached to this head.
  for (const forged of [
    evidenceRun(20, { pr: 8 }),
    evidenceRun(20, { source: newer }),
    evidenceRun(20, { run: 21 }),
    evidenceRun(20, { title: 'Site staging PR #8' }),
  ]) {
    const { github, context, pr } = evidenceFixture([genuine, forged]);
    const found = await staging.stagingEvidence(github, context, pr);
    assert.equal(found.runId, 10);
  }
  const { github, context, pr } = evidenceFixture([evidenceRun(20, { pr: 8 })]);
  await assert.rejects(staging.stagingEvidence(github, context, pr), /missing staging admission/);
  // A pull_request-event run is never staging evidence.
  const preview = evidenceFixture([evidenceRun(10, { event: 'pull_request' })]);
  await assert.rejects(staging.stagingEvidence(preview.github, preview.context, preview.pr));
});

test('a failed or running staging run tells the owner about staging and /stage', () => {
  const stagingRun = {
    id: 5,
    run_attempt: 1,
    path: '.github/workflows/site-color-review.yml',
    status: 'completed',
    conclusion: 'failure',
  };
  assert.throws(
    () => admission.completeJobs(stagingRun, [], ['target']),
    (error) => /post \/stage to retry/.test(error.nextAction)
  );
  assert.throws(
    () =>
      admission.completeJobs(
        { ...stagingRun, status: 'in_progress', conclusion: null },
        [],
        ['target']
      ),
    (error) => /Staging is running/.test(error.nextAction)
  );
  const checksRun = { ...stagingRun, path: '.github/workflows/site-checks.yml' };
  assert.throws(
    () => admission.completeJobs(checksRun, [], ['checks']),
    (error) => /Repair the selected checks/.test(error.nextAction)
  );
});

test('a lock object without a readable creation time is never taken over', async (t) => {
  const remote = bareRemote(t);
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-blob-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  execFileSync('git', ['init', '--quiet', scratch]);
  const blob = execFileSync('git', ['-C', scratch, 'hash-object', '-w', '--stdin'], {
    input: 'junk',
    encoding: 'utf8',
  }).trim();
  execFileSync('git', ['-C', scratch, 'push', '--quiet', remote, blob + ':' + lock.ref]);
  const muchLater = Date.now() + 100 * 24 * 60 * 60 * 1000;
  assert.deepEqual(
    await lock.acquire({
      remote,
      holder: holder(2),
      isStale: async () => true,
      clock: () => muchLater,
      deadlineMs: 0,
    }),
    { acquired: false, reason: 'timed out' }
  );
});

test('a failed staging job, not only the run, names /stage', () => {
  const stagingRun = {
    id: 5,
    run_attempt: 1,
    path: '.github/workflows/site-color-review.yml',
    status: 'completed',
    conclusion: 'success',
  };
  const jobs = [
    {
      id: 9,
      run_id: 5,
      run_attempt: 1,
      name: 'target',
      status: 'completed',
      conclusion: 'failure',
    },
  ];
  assert.throws(
    () => admission.completeJobs(stagingRun, jobs, ['target']),
    (error) => /post \/stage to retry/.test(error.nextAction)
  );
});
