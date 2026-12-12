#!/usr/bin/env node
'use strict';
// One command for all permanent source tests: `node tools/test.cjs`.
// It reinstalls the locked Node toolchains, creates the Python venv when it is missing,
// then runs the baseline suites, every permanent JavaScript module and every enduring
// Python module.
// JavaScript runs in the eight CI shards so that no run hits the source-test deadline;
// the baseline files run once, in local.cjs.
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  cp = require('node:child_process');

const root = path.resolve(__dirname, '..');
const quality = 'tools/quality/toolchain';
const publishing = 'tools/publishing/toolchain';
const venvPython = path.join(quality, 'venv', 'bin', 'python');

function exists(relative) {
  return fs.existsSync(path.join(root, relative));
}

function pinnedNode(directory = root) {
  const workflow = fs.readFileSync(
    path.join(directory, '.github/workflows/site-checks.yml'),
    'utf8'
  );
  const pins = new Set([...workflow.matchAll(/node-version:\s*([0-9.]+)/g)].map((m) => m[1]));
  if (pins.size !== 1) throw Error('site-checks.yml must pin exactly one Node version');
  return [...pins][0];
}

function installSteps() {
  const steps = [];
  // npm ci reinstalls from the lockfile each run (seconds), so a stale install cannot pass.
  for (const prefix of [quality, publishing])
    steps.push(['Install ' + prefix, 'npm', ['ci', '--prefix', prefix, '--ignore-scripts']]);
  if (!exists(venvPython)) {
    const pip = ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-deps'];
    const media = cp
      .execFileSync('python3', ['tools/publishing/web-media.py', '--requirement'], {
        cwd: root,
        encoding: 'utf8',
      })
      .trim();
    steps.push(
      ['Create the Python venv', 'python3', ['-m', 'venv', path.join(quality, 'venv')]],
      [
        'Install the locked Python toolchain',
        venvPython,
        [...pip, '-r', path.join(quality, 'requirements.txt')],
      ],
      ['Install the locked media package', venvPython, [...pip, media]]
    );
  }
  steps.push(['Verify the Python toolchain', venvPython, ['tools/quality/python_toolchain.py']]);
  return steps;
}

function sourceShards() {
  const source = require('./quality/source-tests.cjs'),
    shards = require('./quality/source-test-shards.cjs');
  // The staging profile is every permanent module except the baseline files local.cjs runs.
  const plan = source.select(root, 'staging');
  return { source, plan, groups: shards.split(plan.modules) };
}

// Child mode: run one shard and write its report outside the checkout.
function runShard(index) {
  const { source, plan, groups } = sourceShards();
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'source-tests-'));
  try {
    source.run(
      root,
      { ...plan, modules: groups[index] },
      { report: path.join(directory, 'report.json') }
    );
  } catch (error) {
    process.stdout.write('Report kept for diagnosis: ' + directory + '\n');
    throw error;
  }
  fs.rmSync(directory, { recursive: true, force: true });
}

function step(title, command, args) {
  process.stdout.write('\n== ' + title + '\n');
  const started = Date.now();
  const result = cp.spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  const seconds = Math.round((Date.now() - started) / 1000);
  const ok = result.status === 0;
  process.stdout.write(
    '== ' + title + ': ' + (ok ? 'passed' : 'FAILED') + ' in ' + seconds + 's\n'
  );
  return ok;
}

function main(argv) {
  if (argv[0] === '--shard') return runShard(Number(argv[1]));
  const pin = pinnedNode();
  if (process.version !== 'v' + pin) {
    process.stderr.write(
      'Use Node ' + pin + ', the CI pin in site-checks.yml; this is ' + process.version + '.\n'
    );
    process.exitCode = 1;
    return;
  }
  for (const [title, command, args] of installSteps())
    if (!step(title, command, args)) {
      process.stdout.write('\nFAILED: ' + title + '\n');
      process.exitCode = 1;
      return;
    }
  const { groups } = sourceShards();
  const tests = [
    ['Baseline suites', process.execPath, ['tools/quality/local.cjs']],
    ...groups.map((modules, index) => [
      'JavaScript shard ' +
        (index + 1) +
        ' of ' +
        groups.length +
        ' (' +
        modules.length +
        ' modules)',
      process.execPath,
      [__filename, '--shard', String(index)],
    ]),
    ['Enduring Python modules', venvPython, ['tools/run_repository_tests.py']],
  ];
  const failed = tests.filter(([title, command, args]) => !step(title, command, args));
  process.stdout.write(
    '\n' +
      (failed.length
        ? 'FAILED: ' + failed.map(([title]) => title).join('; ')
        : 'All source tests passed.') +
      '\n'
  );
  process.exitCode = failed.length ? 1 : 0;
}

module.exports = { pinnedNode, installSteps, sourceShards };

if (require.main === module) main(process.argv.slice(2));
