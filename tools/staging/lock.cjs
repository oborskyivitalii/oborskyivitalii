'use strict';
// Issue 221 AC02: a compare-and-swap lock on the Cloudflare staging alias.
// The lock is the tag refs/tags/staging-alias-lock. It points at a commit with
// the empty tree whose message names the holder run attempt. Git's
// --force-with-lease makes acquire, steal and release atomic on the server.
// The lock is cooperative: any token with contents: write can delete the tag.
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { spawnSync } = require('node:child_process');

const ref = 'refs/tags/staging-alias-lock';
const prefix = 'staging-alias-lock-v1 ';
const staleUnreadableMs = 2 * 60 * 60 * 1000;

function positive(value) {
  assert.match(String(value), /^[1-9][0-9]*$/, 'positive decimal identity required');
  assert.ok(Number.isSafeInteger(Number(value)), 'identity exceeds safe integer range');
  return Number(value);
}
// Issue 221 AC04: two holder kinds share the lock. A PR staging holder (the
// original format, read as kind "pr" when kind is absent) and a main restage
// holder that names the main commit it stages.
function identity(value) {
  const run = positive(value.run),
    attempt = positive(value.attempt);
  if (value.kind === 'main') {
    assert.match(value.main, /^[a-f0-9]{40}$/, 'main lock holder needs an exact main commit');
    assert.equal(value.pr, undefined, 'a main lock holder names no PR');
    return { kind: 'main', run, attempt, main: value.main };
  }
  assert.ok(value.kind === undefined || value.kind === 'pr', 'unknown lock holder kind');
  const pr = positive(value.pr);
  assert.match(value.source, /^[a-f0-9]{40}$/, 'lock holder needs an exact source');
  return { run, attempt, pr, source: value.source };
}
function holderLine(value) {
  const id = identity(value);
  return prefix + JSON.stringify(id);
}
function parseHolder(message) {
  const line = String(message).trim();
  if (!line.startsWith(prefix)) return null;
  try {
    return identity(JSON.parse(line.slice(prefix.length)));
  } catch {
    return null;
  }
}
function same(a, b) {
  return Boolean(a && b && a.run === b.run && a.attempt === b.attempt);
}

// A scratch repository that talks to the remote; nothing from the checkout is used.
function scratch(remote, env = process.env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'staging-lock-'));
  const run = (args, options = {}) => {
    const result = spawnSync('git', args, {
      cwd: dir,
      env: { ...env, GIT_TERMINAL_PROMPT: '0' },
      encoding: 'utf8',
      timeout: 60000,
      ...options,
    });
    return { status: result.status, stdout: result.stdout || '', stderr: result.stderr || '' };
  };
  const must = (args, options) => {
    const result = run(args, options);
    assert.equal(result.status, 0, 'git ' + args[0] + ' failed: ' + result.stderr.trim());
    return result.stdout;
  };
  must(['init', '--quiet', '--bare']);
  must(['remote', 'add', 'origin', remote]);
  return { dir, run, must, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

// The tag can move between ls-remote and fetch (a release or a steal), and a
// single git call can fail transiently, so a read is retried before failing.
function read(repo, tries = 3) {
  for (let left = tries; ; left -= 1) {
    try {
      return readOnce(repo);
    } catch (error) {
      if (left <= 1) throw error;
    }
  }
}
function readOnce(repo) {
  const listed = repo.must(['ls-remote', 'origin', ref]).trim();
  if (!listed) return null;
  const [object] = listed.split(/\s+/);
  assert.match(object, /^[a-f0-9]{40}$/, 'unreadable lock object');
  repo.must(['fetch', '--quiet', '--no-tags', 'origin', '+' + ref + ':' + ref]);
  const type = repo.must(['cat-file', '-t', object]).trim();
  if (type !== 'commit') {
    // Another object (for example an annotated tag): its creation time, so a
    // recent one is waited out; without a readable time it is never taken over.
    const created = Number(repo.must(['for-each-ref', '--format=%(creatordate:unix)', ref]).trim());
    return { object, holder: null, time: created > 0 ? created * 1000 : Infinity };
  }
  const message = repo.must(['log', '-1', '--format=%B', object]);
  const time = Number(repo.must(['log', '-1', '--format=%ct', object]).trim()) * 1000;
  return { object, holder: parseHolder(message), time };
}

function push(repo, expected, source) {
  const lease = '--force-with-lease=' + ref + ':' + (expected || '');
  return repo.run(['push', '--quiet', '--porcelain', lease, 'origin', source + ':' + ref]);
}

// The empty tree, written by git itself rather than spelled as a literal.
function emptyTree(repo) {
  return repo.must(['hash-object', '-w', '-t', 'tree', '--stdin'], { input: '' }).trim();
}
function lockCommit(repo, value, now) {
  const seconds = '@' + String(Math.floor(now / 1000)) + ' +0000';
  return repo
    .must(['commit-tree', emptyTree(repo), '-m', holderLine(value)], {
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'staging-lock',
        GIT_AUTHOR_EMAIL: 'staging-lock@invalid',
        GIT_COMMITTER_NAME: 'staging-lock',
        GIT_COMMITTER_EMAIL: 'staging-lock@invalid',
        GIT_AUTHOR_DATE: seconds,
        GIT_COMMITTER_DATE: seconds,
      },
    })
    .trim();
}

// One acquisition step: returns the held object, or null to wait.
async function tryOnce(repo, me, isStale, clock) {
  const current = read(repo);
  if (current && same(current.holder, me)) return current.object;
  let expected = null;
  if (current) {
    const stale = current.holder
      ? await isStale(current.holder)
      : clock() - current.time > staleUnreadableMs;
    // A recent unreadable holder is waited out like a live one (plan 3.1).
    if (!stale) return null;
    expected = current.object;
  }
  const result = push(repo, expected, lockCommit(repo, me, clock()));
  // A lost acknowledgement: the remote decides who holds the lock.
  const after = read(repo);
  if (after && same(after.holder, me)) return after.object;
  if (result.status === 0) throw new Error('lock push reported success without holding');
  return null;
}

// Acquire within deadlineMs. isStale(holder) must resolve true only when the
// holder's exact run attempt has completed. stillWanted() re-checks the PR head.
async function acquire({
  remote,
  holder,
  isStale,
  stillWanted = async () => true,
  deadlineMs = 60 * 60 * 1000,
  pollMs = 20000,
  clock = Date.now,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  env = process.env,
  maxFailures = 3,
}) {
  const me = identity(holder);
  const repo = scratch(remote, env);
  const deadline = clock() + deadlineMs;
  let failures = 0;
  try {
    for (;;) {
      let object = null;
      try {
        if (!(await stillWanted())) return { acquired: false, reason: 'head moved' };
        object = await tryOnce(repo, me, isStale, clock);
        failures = 0;
      } catch (error) {
        // Transient git or API failures do not end the wait; repeated ones do.
        failures += 1;
        if (failures >= maxFailures) throw error;
      }
      if (object) return { acquired: true, object };
      if (clock() >= deadline) return { acquired: false, reason: 'timed out' };
      await wait(Math.min(pollMs, Math.max(0, deadline - clock())));
    }
  } finally {
    repo.cleanup();
  }
}

function assertHeld({ remote, holder, env = process.env }) {
  const me = identity(holder);
  const repo = scratch(remote, env);
  try {
    const current = read(repo);
    assert.ok(
      current && same(current.holder, me),
      'this run attempt does not hold the staging alias lock; post /stage to retry'
    );
    return current.object;
  } finally {
    repo.cleanup();
  }
}

function release({ remote, holder, env = process.env }) {
  const me = identity(holder);
  const repo = scratch(remote, env);
  try {
    const current = read(repo);
    if (!current || !same(current.holder, me)) return { released: false };
    const result = repo.run([
      'push',
      '--quiet',
      '--porcelain',
      '--force-with-lease=' + ref + ':' + current.object,
      'origin',
      ':' + ref,
    ]);
    return { released: result.status === 0 };
  } finally {
    repo.cleanup();
  }
}

// Workflow helpers. The public repository is read without credentials; only
// the lock jobs pass a token, as a header scoped to these git invocations.
function remote(context) {
  return 'https://github.com/' + context.repo.owner + '/' + context.repo.repo + '.git';
}
function gitAuth(token, env = process.env, mask = () => {}) {
  assert.ok(token, 'lock writes need the job token');
  const basic = Buffer.from('x-access-token:' + token).toString('base64');
  // The encoded value is not the token itself, so the runner would not mask it.
  mask(basic);
  return {
    ...env,
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: 'AUTHORIZATION: basic ' + basic,
  };
}
function holderOf(context, pr, source, attempt = process.env.GITHUB_RUN_ATTEMPT) {
  return identity({ run: context.runId, attempt, pr, source });
}
function mainHolderOf(context, main, attempt = process.env.GITHUB_RUN_ATTEMPT) {
  return identity({ kind: 'main', run: context.runId, attempt, main });
}
// Stale only when the holder's exact run attempt has completed (or no longer exists).
async function runCompleted(github, context, holder) {
  try {
    const { data } = await github.rest.actions.getWorkflowRunAttempt({
      ...context.repo,
      run_id: holder.run,
      attempt_number: holder.attempt,
    });
    return data.status === 'completed';
  } catch (error) {
    if (error.status === 404) return true;
    throw error;
  }
}
async function headCurrent(github, context, pr, source) {
  const { data } = await github.rest.pulls.get({ ...context.repo, pull_number: positive(pr) });
  return data.state === 'open' && data.head.sha === source;
}
// A main restage is wanted only while main still points at the commit it stages.
async function mainCurrent(github, context, main) {
  const { data } = await github.rest.repos.getBranch({ ...context.repo, branch: 'main' });
  return data.commit.sha === main;
}

module.exports = {
  ref,
  holderLine,
  parseHolder,
  acquire,
  assertHeld,
  release,
  remote,
  gitAuth,
  holderOf,
  mainHolderOf,
  runCompleted,
  headCurrent,
  mainCurrent,
};
