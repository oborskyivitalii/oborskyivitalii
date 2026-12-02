'use strict';

// Public output identity for issue 221 routing. A digest comparison is
// untrusted candidate evidence: it can only waive staging, never publish.
// Issue 221 AC04: the main restage records the plain manifest of a main commit
// computed in its own secretless job, and compares it with the promoted
// generation; only an attested restage record carries authority.
// Run it in a job without secrets or write tokens, because the head build
// executes candidate code.
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const git = require('./delivery-git.cjs');

const kind = 'output-digest-comparison';
const version = 1;
const algorithm = 'sha256-sorted-public-path-manifest-v1';
const statuses = ['equal', 'different', 'failed'];

function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

// Sorted "path<TAB>sha256" lines over every regular file of the public root.
function manifest(publicRoot) {
  const lines = [];
  function walk(directory, prefix) {
    const entries = fs.readdirSync(directory, { withFileTypes: true });
    for (const entry of entries) {
      const relative = prefix ? prefix + '/' + entry.name : entry.name;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(absolute, relative);
      else {
        assert.ok(entry.isFile(), 'public output contains a non-regular file: ' + relative);
        lines.push(relative + '\t' + sha256(fs.readFileSync(absolute)));
      }
    }
  }
  walk(publicRoot, '');
  assert.ok(lines.length, 'empty public output');
  lines.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const body = lines.join('\n') + '\n';
  return { algorithm, files: lines.length, digest: sha256(body) };
}

function run(command, args, cwd, timeout) {
  const result = cp.spawnSync(command, args, {
    cwd,
    timeout,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    // Fixed build environment: no preview origin and no content baseline.
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      TZ: 'UTC',
      LANG: 'C.UTF-8',
      SITE_PR_SOCIAL_ORIGIN: '',
      // The pinned media interpreter; detached worktrees have no venv.
      ...(process.env.SITE_MEDIA_PYTHON
        ? { SITE_MEDIA_PYTHON: process.env.SITE_MEDIA_PYTHON }
        : {}),
    },
  });
  if (result.error?.code === 'ETIMEDOUT' || result.signal)
    throw new Error(command + ' timed out after ' + timeout + ' ms');
  if (result.status !== 0)
    throw new Error(command + ' ' + args[0] + ' failed: ' + failure(result.stderr));
}

// The first error line, not Node's trailing version footer.
function failure(stderr) {
  const lines = (stderr || '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^Node\.js v/.test(line) && !line.startsWith('at '));
  return (
    lines.find((line) => /^[A-Za-z]*Error\b/.test(line)) || lines.pop() || 'no diagnostic output'
  );
}

// Builds the staging-mode public root of one revision in a detached worktree.
function buildAt(root, revision, directory, timeout = 3 * 60 * 1000) {
  const started = Date.now();
  const worktree = path.join(directory, 'tree-' + revision);
  const output = path.join(directory, 'artifact-' + revision);
  try {
    git.resolve(root, revision);
    git.git(root, ['worktree', 'add', '--detach', '--force', worktree, revision]);
    const toolchain = path.join(worktree, 'tools/publishing/toolchain');
    if (fs.existsSync(path.join(toolchain, 'package-lock.json')))
      run(
        'npm',
        ['ci', '--prefix', toolchain, '--ignore-scripts', '--no-audit', '--no-fund'],
        worktree,
        timeout
      );
    run(process.execPath, ['tools/quality/artifact.cjs', 'build', output], worktree, timeout);
    return {
      commit: revision,
      status: 'built',
      ...manifest(path.join(output, 'public')),
      durationMs: Date.now() - started,
      reason: null,
    };
  } catch (error) {
    return {
      commit: revision,
      status: 'failed',
      digest: null,
      durationMs: Date.now() - started,
      reason: error.message,
    };
  } finally {
    git.invoke(root, ['worktree', 'remove', '--force', worktree]);
    fs.rmSync(output, { recursive: true, force: true });
  }
}

function compare(root, base, head, directory, timeout = 3 * 60 * 1000) {
  fs.mkdirSync(directory, { recursive: true });
  const before = buildAt(root, base, directory, timeout);
  const after = buildAt(root, head, directory, timeout);
  const status =
    before.status !== 'built' || after.status !== 'built'
      ? 'failed'
      : before.digest === after.digest
        ? 'equal'
        : 'different';
  return { kind, version, algorithm, base: before, head: after, status };
}

// Consumers accept only a well-formed report bound to the exact endpoints.
function validate(report, base, head) {
  if (!report) return null;
  assert.equal(report.kind, kind, 'not an output digest comparison');
  assert.equal(report.version, version, 'unsupported output digest version');
  assert.equal(report.algorithm, algorithm, 'unsupported output digest algorithm');
  assert.ok(statuses.includes(report.status), 'unknown output digest status');
  assert.equal(report.base?.commit, base, 'output digest base differs');
  assert.equal(report.head?.commit, head, 'output digest head differs');
  if (report.status !== 'failed')
    for (const side of [report.base, report.head]) {
      assert.equal(side.status, 'built', 'a compared side was not built');
      assert.match(side.digest || '', /^[a-f0-9]{64}$/, 'malformed output digest');
    }
  if (report.status === 'equal') assert.equal(report.base.digest, report.head.digest);
  if (report.status === 'different') assert.notEqual(report.base.digest, report.head.digest);
  return report;
}

// A failed report for when no comparison finished (for example the outer
// timeout), so the issuer keeps staging instead of the older route.
function failedReport(base, head, reason) {
  const side = (commit) => ({ commit, status: 'failed', digest: null, reason });
  return { kind, version, algorithm, status: 'failed', base: side(base), head: side(head) };
}

// Candidate stderr is untrusted: one line, bounded, without Markdown code marks.
function plain(text, limit = 300) {
  // Also neutralise Markdown links, images and HTML so build output cannot
  // imitate the route decision in the job summary.
  const line = String(text)
    .replace(/[`\r\n\u2028\u2029]+/g, ' ')
    .replace(/[<>[\]!]/g, ' ')
    // Bare URLs would still be autolinked.
    .replace(/:\/\//g, ': //')
    .replace(/ {2,}/g, ' ')
    .trim();
  return line.length > limit ? line.slice(0, limit - 1) + '…' : line;
}

// A short Markdown job summary that an owner can read on a phone. The route
// decision itself is written by the admission issuer.
function summary(report) {
  const reasons = [report.base?.reason, report.head?.reason].filter(Boolean);
  const timedOut = reasons.some((reason) => /timed out/.test(reason));
  const verdict =
    report.status === 'equal'
      ? 'Public output is equal. Change admission decides whether staging is waived (it stays required when a protected input changed).'
      : report.status === 'different'
        ? 'Public output differs: site staging is required.'
        : timedOut
          ? 'Selection timed out: site staging is required.'
          : 'Public output could not be built: site staging is required.';
  const lines = ['### Public output comparison', '', verdict, ''];
  for (const [name, side] of [
    ['Merge-base', report.base],
    ['PR head', report.head],
  ])
    lines.push(
      '- ' +
        name +
        ' `' +
        String(side?.commit || '').slice(0, 12) +
        '`: ' +
        (side?.status === 'built' ? '`' + side.digest + '`' : 'not built') +
        (Number.isFinite(side?.durationMs) ? ' (' + Math.round(side.durationMs / 1000) + ' s)' : '')
    );
  if (report.base?.reason && report.base.reason === report.head?.reason)
    lines.push('- Reason (both sides): ' + plain(report.base.reason));
  else {
    if (report.base?.reason) lines.push('- Merge-base reason: ' + plain(report.base.reason));
    if (report.head?.reason) lines.push('- PR head reason: ' + plain(report.head.reason));
  }
  return lines.join('\n') + '\n';
}

function main(argv = process.argv.slice(2)) {
  const [command, ...rest] = argv;
  if (command === 'failed') {
    const options = {};
    for (let i = 0; i < rest.length; i += 2) {
      assert.ok(
        ['--base', '--head', '--reason', '--out'].includes(rest[i]),
        'unknown argument ' + rest[i]
      );
      options[rest[i].slice(2)] = rest[i + 1];
    }
    for (const key of ['base', 'head', 'reason', 'out'])
      assert.ok(options[key], '--' + key + ' required');
    const report = failedReport(options.base, options.head, options.reason);
    fs.writeFileSync(options.out, JSON.stringify(report, null, 2) + '\n');
    return report;
  }
  // Issue 221 AC04: one plain build of a revision, and the manifest of a built
  // public directory (for the promoted staging generation).
  if (command === 'build') {
    const options = {};
    for (let i = 0; i < rest.length; i += 2) {
      assert.ok(
        ['--repo', '--rev', '--out', '--timeout-seconds'].includes(rest[i]),
        'unknown argument ' + rest[i]
      );
      options[rest[i].slice(2)] = rest[i + 1];
    }
    for (const key of ['rev', 'out']) assert.ok(options[key], '--' + key + ' required');
    // The caller's step limit bounds one build; the default stays buildAt's own.
    let timeout;
    if (options['timeout-seconds'] !== undefined) {
      assert.match(options['timeout-seconds'], /^[1-9][0-9]{0,3}$/, 'bad --timeout-seconds');
      timeout = Number(options['timeout-seconds']) * 1000;
    }
    const root = path.resolve(options.repo || path.join(__dirname, '../..'));
    const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'output-digest-'));
    const side = buildAt(root, options.rev, directory, timeout);
    const report = { kind: 'output-digest-build', version, algorithm, side };
    fs.writeFileSync(options.out, JSON.stringify(report, null, 2) + '\n');
    return report;
  }
  if (command === 'manifest') {
    assert.equal(rest.length, 1, 'usage: output-digest.cjs manifest PUBLIC_DIR');
    const result = manifest(rest[0]);
    process.stdout.write(JSON.stringify(result) + '\n');
    return result;
  }
  if (command === 'summary') {
    assert.equal(rest.length, 1, 'usage: output-digest.cjs summary REPORT');
    const text = summary(JSON.parse(fs.readFileSync(rest[0], 'utf8')));
    process.stdout.write(text);
    return text;
  }
  assert.equal(
    command,
    'compare',
    'usage: output-digest.cjs compare [--repo DIR] --base SHA --head SHA --out FILE | summary REPORT'
  );
  const options = {};
  for (let i = 0; i < rest.length; i += 2) {
    assert.ok(
      ['--repo', '--base', '--head', '--out'].includes(rest[i]),
      'unknown argument ' + rest[i]
    );
    options[rest[i].slice(2)] = rest[i + 1];
  }
  for (const key of ['base', 'head', 'out']) assert.ok(options[key], '--' + key + ' required');
  const root = path.resolve(options.repo || path.join(__dirname, '../..'));
  const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'output-digest-'));
  const report = compare(root, options.base, options.head, directory);
  fs.writeFileSync(options.out, JSON.stringify(report, null, 2) + '\n');
  console.log(
    JSON.stringify({
      status: report.status,
      base: report.base.digest,
      head: report.head.digest,
      reasons: [report.base.reason, report.head.reason].filter(Boolean),
    })
  );
  return report;
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  kind,
  version,
  algorithm,
  manifest,
  failure,
  buildAt,
  compare,
  validate,
  failedReport,
  plain,
  summary,
  main,
};
