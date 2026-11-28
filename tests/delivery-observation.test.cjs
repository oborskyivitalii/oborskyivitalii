'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');
const observer = require('../tools/quality/delivery-observation.cjs');
const collector = require('../tools/quality/delivery-git.cjs');
const json = require('../tools/quality/delivery-json.cjs');
const routing = require('../tools/quality/delivery-routing.cjs');
const root = path.resolve(__dirname, '..');
const executable = path.join(root, 'tools/quality/delivery-observation.cjs');
function git(directory, ...args) {
  return cp
    .execFileSync('git', args, {
      cwd: directory,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    .trim();
}
function write(directory, file, bytes = 'fixture\n') {
  fs.mkdirSync(path.dirname(path.join(directory, file)), { recursive: true });
  fs.writeFileSync(path.join(directory, file), bytes);
}
function commit(directory) {
  git(directory, 'add', '-A');
  git(directory, 'commit', '-qm', 'Fixture; Refs #122');
  return git(directory, 'rev-parse', 'HEAD');
}
function fixture(t, before, after) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'delivery-observer-test-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const directory = path.join(temporary, 'repo');
  fs.mkdirSync(directory);
  git(directory, 'init', '-q');
  git(directory, 'config', 'user.name', 'Fixture');
  git(directory, 'config', 'user.email', 'fixture@example.invalid');
  git(directory, 'config', 'core.autocrlf', 'false');
  for (const file of observer.policyFiles)
    write(directory, file, fs.readFileSync(path.join(root, file)));
  before?.(directory);
  const base = commit(directory);
  after?.(directory);
  const head = git(directory, 'status', '--porcelain') ? commit(directory) : base;
  function run(extra = {}, environment = {}) {
    const output = path.join(temporary, 'output-' + fs.readdirSync(temporary).length);
    const options = { repo: directory, base, head, policy: head, out: output, ...extra };
    const args = Object.entries(options).flatMap(([key, value]) => ['--' + key, value]);
    const processResult = cp.spawnSync(process.execPath, [executable, ...args], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30000,
      maxBuffer: 4 * 1024 * 1024,
      env: { ...process.env, GITHUB_ACTIONS: 'false', ...environment },
    });
    const file = path.join(output, 'observation.json');
    assert.ok(fs.existsSync(file), processResult.stderr || processResult.error?.message);
    const report = JSON.parse(fs.readFileSync(file));
    assert.equal(
      processResult.status,
      report.analysis.status === 'invalid' ? 1 : 0,
      JSON.stringify(report.changes.errors)
    );
    invariants(report);
    return report;
  }
  return { directory, temporary, base, head, run };
}
function invariants(report) {
  assert.deepEqual(report.authority, { merge: false, deploy: false, reuseEvidence: false });
  assert.equal(report.acceptedSite, null);
  assert.equal(report.history, null);
  assert.equal(report.base.authority, 'local-input');
  assert.equal(report.base.protection, null);
  assert.equal(report.producer.context, 'local');
  const ids = new Set(report.obligations.map((row) => row.id));
  assert.equal(ids.size, report.obligations.length);
  for (const id of [
    'B',
    'R',
    'R-PYTHON',
    'O',
    'H',
    'H-PREVIEW',
    'ADMISSION',
    'REQUIREMENTS',
    'REVIEW',
    'WHITEBOX',
    'EXPLORATORY',
  ])
    assert.ok(ids.has(id), id);
  assert.deepEqual(new Set(report.nextAction.blockingObligations), ids);
  for (const row of report.obligations) {
    assert.equal(row.state, 'planned');
    assert.equal(row.evidence, null);
    if (row.execution.command) {
      assert.ok(Array.isArray(row.execution.command.argv) && row.execution.command.argv.length);
      assert.ok(row.execution.command.argv.every((value) => typeof value === 'string' && value));
      json.safePath(row.owner);
    }
    for (const reasonId of row.triggerReasonIds)
      assert.ok(
        report.analysis.reasons.find(
          (reason) => reason.id === reasonId && reason.obligationIds.includes(row.id)
        )
      );
  }
  for (const reason of report.analysis.reasons)
    for (const id of reason.obligationIds)
      assert.ok(
        report.obligations.find((row) => row.id === id && row.triggerReasonIds.includes(reason.id))
      );
}
const cases = [
  ['AGENTS.md', 'repository', false, 'D01'],
  ['review/REVIEW-TEMPLATE.md', 'repository', false, 'D01'],
  ['tools/repository_intelligence.py', 'website', true, 'D03'],
  ['.github/repository-intelligence-config.json', 'repository', false, 'D02'],
  ['site/content/pages/writing/main.json', 'content', false, 'D04'],
  ['site/templates/pages/writing/main.html', 'website', false, 'D05'],
  ['LICENSE-CODE.md', 'website', false, 'D06'],
  ['guides/SITE-SOURCE-AUDIT.md', 'website', false, 'D07'],
  ['site/retained/manifest.json', 'website', false, 'D08'],
  ['tools/staging/admission.cjs', 'website', true, 'D09'],
  ['tools/site/edition.cjs', 'website', true, 'D09'],
  ['tools/quality/common.cjs', 'website', true, 'D09'],
  ['tools/quality/artifact.cjs', 'website', true, 'D09'],
  ['.devcontainer/devcontainer.json', 'website', true, 'D09'],
  ['review/REVIEW-TEMPLATE-nearby.txt', 'website', null, 'D10'],
];
function technicalFixture(t, change, prepare = () => {}) {
  const file = 'tests/delivery-observation.test.cjs';
  return fixture(
    t,
    (directory) => {
      write(directory, file, 'before\n');
      prepare(directory);
    },
    (directory) => {
      write(directory, file, 'after\n');
      change(directory);
    }
  );
}
function selectedFixture(f) {
  return observer.selection(f.directory, f.base, f.head);
}
test('technical test maintenance omits hosted work and retains executable trust and Python', (t) => {
  const f = technicalFixture(t, (directory) => write(directory, 'MEMORY.md', 'dated handoff\n'));
  const plan = selectedFixture(f);
  assert.equal(plan.repositoryOnly, true);
  assert.equal(plan.technicalRepository, true);
  assert.equal(plan.analysis.control, true);
  assert.equal(plan.technical.controlReviewRequired, true);
  assert.ok(
    plan.obligations.filter((row) => row.category === 'hosted').every((row) => !row.required)
  );
  assert.equal(plan.obligations.find((row) => row.id === 'R-PYTHON').required, true);
  assert.ok(plan.obligations.some((row) => row.id.startsWith('SOURCE:tests/delivery-observation')));
});
for (const file of [
  'tools/repository_intelligence.py',
  'tools/check_code_style.py',
  'tools/check_ri_ci.py',
])
  test('exact repository check owner has technical eligibility: ' + file, (t) => {
    const f = technicalFixture(t, (directory) => write(directory, file, 'changed\n'));
    assert.equal(selectedFixture(f).technicalRepository, true);
  });
for (const file of [
  'site/engine/new.cjs',
  'docs/writing.html',
  'tools/quality/source-tests.cjs',
  'tools/quality/delivery-admission.cjs',
  '.github/workflows/site-checks.yml',
  '.github/actions/publication-media/action.yml',
  'tools/quality/toolchain/package-lock.json',
  'unknown.txt',
])
  test('technical maintenance retains full work with excluded input: ' + file, (t) => {
    const f = technicalFixture(t, (directory) => write(directory, file, 'changed\n'));
    assert.equal(selectedFixture(f).repositoryOnly, false);
  });
test('technical registry additions preserve every previous row and policy field', (t) => {
  const added = 'tests/technical-added.test.cjs';
  const f = technicalFixture(t, (directory) => {
    write(directory, added, 'new test\n');
    const file = path.join(directory, 'tools/quality/test-profiles.json');
    const registry = JSON.parse(fs.readFileSync(file));
    registry.tests.push({
      ...registry.tests.find((row) => row.path === 'tests/delivery-observation.test.cjs'),
      path: added,
      inputs: [added],
    });
    fs.writeFileSync(file, JSON.stringify(registry));
  });
  const plan = selectedFixture(f);
  assert.equal(plan.repositoryOnly, true);
  assert.equal(plan.technical.additiveRegistry, true);
  for (const mutate of [
    (registry) => registry.tests.pop(),
    (registry) => registry.tests[0].inputs.push('changed-policy'),
    (registry) => registry.source_profiles.pr.shared_inputs.pop(),
    (registry) => registry.tests.push({ ...registry.tests[0] }),
  ]) {
    const file = path.join(f.directory, 'tools/quality/test-profiles.json');
    const registry = JSON.parse(
      git(f.directory, 'show', f.base + ':tools/quality/test-profiles.json')
    );
    mutate(registry);
    fs.writeFileSync(file, JSON.stringify(registry));
    const head = commit(f.directory);
    try {
      assert.equal(observer.selection(f.directory, f.base, head).repositoryOnly, false);
    } catch (error) {
      assert.match(error.message, /duplicate registry test/);
    }
  }
});
test('deleted, renamed, mode-changed and provenance test inputs cannot select technical work', (t) => {
  for (const kind of ['delete', 'rename', 'mode', 'symlink', 'rights', 'unmapped']) {
    const f = technicalFixture(
      t,
      (directory) => {
        const file = path.join(directory, 'tests/delivery-observation.test.cjs');
        if (kind === 'delete') fs.unlinkSync(file);
        if (kind === 'rename') fs.renameSync(file, path.join(directory, 'tests/renamed.test.cjs'));
        if (kind === 'mode') fs.chmodSync(file, 0o755);
        if (kind === 'symlink') {
          fs.unlinkSync(file);
          fs.symlinkSync('../AGENTS.md', file);
        }
        if (kind === 'unmapped') write(directory, 'tests/unmapped.test.cjs');
      },
      (directory) => {
        if (kind !== 'rights') return;
        const file = path.join(directory, 'site/rights.json');
        const rights = JSON.parse(fs.readFileSync(file));
        Object.values(rights.bases)[0].provenance.push('tests/delivery-observation.test.cjs');
        fs.writeFileSync(file, JSON.stringify(rights));
      }
    );
    assert.equal(selectedFixture(f).repositoryOnly, false, kind);
  }
});
function addOwningSnapshot(directory) {
  const policy = '.github/acceptance/issue-999.json',
    added = 'tests/test_issue999_acceptance.py',
    registryFile = path.join(directory, 'tools/quality/test-profiles.json'),
    registry = JSON.parse(fs.readFileSync(registryFile));
  write(directory, policy, JSON.stringify({ issue: 999 }));
  write(directory, added, '# owning snapshot fixture\n');
  registry.tests.push({
    path: added,
    language: 'python',
    purpose: 'Owning snapshot fixture',
    owner: '.github/ACCEPTANCE.md',
    lifecycle: 'task-snapshot',
    profiles: ['issue-policy'],
    disposition: 'Owning only',
    surviving_route: policy,
    inputs: [added, policy],
  });
  fs.writeFileSync(registryFile, JSON.stringify(registry));
  const workflow = path.join(directory, '.github/workflows/issue-acceptance.yml');
  fs.writeFileSync(
    workflow,
    fs
      .readFileSync(workflow, 'utf8')
      .replaceAll(
        "env.ACCEPTANCE_POLICY == '.github/acceptance/issue-189.json'",
        "env.ACCEPTANCE_POLICY == '.github/acceptance/issue-189.json' ||\n" +
          "          env.ACCEPTANCE_POLICY == '.github/acceptance/issue-999.json'"
      )
  );
}
test('RI, owning controls and archive maintenance keep source gates without hosted staging', (t) => {
  const evidence = 'review/site-v1-20261002-v7-captures/index-motion.webm';
  const f = technicalFixture(
    t,
    (directory) => {
      addOwningSnapshot(directory);
      fs.unlinkSync(path.join(directory, evidence));
      for (const file of [
        '.github/REPOSITORY-INTELLIGENCE.md',
        'tools/repository_intelligence.py',
        'tools/RI-NOTICE.md',
        'tools/quality/bandit-policy.json',
        'tools/quality/secrets-reviewed-checksums.json',
        'review/issue-999/archive-index.json',
        'review/issue-999/security-proof.json.gz',
        'review/issue-999/review-evidence.tar.xz',
        'review/site-v1-20261002-v7-captures/ARCHIVE.md',
        'review/site-v1-20261002-v7-index.html',
      ])
        write(directory, file, 'source selection fixture; not archive acceptance\n');
      const map = JSON.parse(fs.readFileSync(path.join(root, '.github/ri-ci-map.json')));
      map.review.summary = 'Updated source-only map semantics';
      write(directory, '.github/ri-ci-map.json', JSON.stringify(map));
    },
    (directory) => write(directory, evidence, 'original archive fixture\n')
  );
  const plan = selectedFixture(f);
  assert.equal(plan.technical.additiveRegistry, true);
  assert.deepEqual(plan.technical.rejected, []);
  assert.equal(plan.repositoryOnly, true);
  assert.equal(plan.technicalRepository, true);
  assert.equal(plan.technical.controlReviewRequired, true);
  assert.equal(plan.analysis.control, true);
  for (const id of ['B', 'R', 'R-PYTHON', 'O', 'B-SECURITY', 'B-ADVISORIES', 'ADMISSION'])
    assert.equal(plan.obligations.find((row) => row.id === id).required, true, id);
  assert.ok(
    plan.obligations.filter((row) => row.category === 'hosted').every((row) => !row.required)
  );
  assert.ok(
    plan.obligations
      .find((row) => row.id === 'B')
      .execution.command.argv.includes('--repository-only')
  );
  const baselineWorkflow = git(
    f.directory,
    'show',
    f.base + ':.github/workflows/issue-acceptance.yml'
  );
  const extendedWorkflow = fs.readFileSync(
    path.join(f.directory, '.github/workflows/issue-acceptance.yml'),
    'utf8'
  );
  for (const mutation of [
    extendedWorkflow.replace('npm ci --prefix', 'echo removed --prefix'),
    extendedWorkflow.replace(
      "'.github/acceptance/issue-999.json'",
      "'.github/acceptance/issue-998.json'"
    ),
    baselineWorkflow.replace(
      "env.ACCEPTANCE_POLICY == '.github/acceptance/issue-189.json'",
      'true'
    ),
    extendedWorkflow.replace('permissions:', 'permissions: write-all #'),
  ]) {
    write(f.directory, '.github/workflows/issue-acceptance.yml', mutation);
    const head = commit(f.directory);
    assert.equal(observer.selection(f.directory, f.base, head).repositoryOnly, false);
  }
});
test('archive-only maintenance retains Python and security without requiring website work', (t) => {
  const file = 'review/site-v1-20261002-v7-captures/index-motion.webm';
  const f = fixture(
    t,
    (directory) => write(directory, file, 'original historical capture\n'),
    (directory) => fs.unlinkSync(path.join(directory, file))
  );
  const plan = selectedFixture(f);
  assert.equal(plan.repositoryOnly, true);
  assert.equal(plan.technicalRepository, true);
  assert.equal(plan.analysis.control, false);
  for (const id of ['R-PYTHON', 'B-SECURITY', 'B-ADVISORIES', 'O', 'ADMISSION'])
    assert.equal(plan.obligations.find((row) => row.id === id).required, true, id);
  assert.ok(
    plan.obligations.filter((row) => row.category === 'hosted').every((row) => !row.required)
  );
  const plain = fixture(t, null, (directory) => write(directory, 'README.md', 'ordinary docs\n'));
  assert.equal(
    selectedFixture(plain).technicalRepository,
    false,
    'ordinary docs keep their existing route'
  );
});
test('executable historical evidence cannot fall back to ordinary repository eligibility', (t) => {
  for (const change of ['add', 'mode', 'delete']) {
    const file = 'review/issue-999/archive-index.json';
    const f = fixture(
      t,
      (directory) => {
        if (change === 'add') return;
        write(directory, file, '{}\n');
        if (change === 'delete') fs.chmodSync(path.join(directory, file), 0o755);
      },
      (directory) => {
        if (change === 'delete') fs.unlinkSync(path.join(directory, file));
        else {
          write(directory, file, '#!/usr/bin/env node\n');
          fs.chmodSync(path.join(directory, file), 0o755);
        }
      }
    );
    const plan = selectedFixture(f);
    assert.equal(plan.repositoryOnly, false, change);
    assert.equal(plan.technicalRepository, false, change);
    assert.ok(plan.technical.rejected.includes(file));
    assert.equal(plan.obligations.find((row) => row.id === 'H').required, true);
    assert.equal(plan.obligations.find((row) => row.id === 'H-PREVIEW').required, true);
  }
});
test('maintenance unions cannot hide public, unknown or executable inputs', (t) => {
  for (const file of [
    'site/templates/pages/writing/main.html',
    'docs/writing.html',
    'site/rights.json',
    'tools/quality/delivery-routing.cjs',
    'tools/quality/source-tests.cjs',
    '.github/workflows/site-color-review.yml',
    'review/issue-999/runner.cjs',
    'review/issue-999/unknown.bin',
  ]) {
    const f = technicalFixture(t, (directory) => {
      write(directory, 'review/issue-999/archive-index.json', '{}\n');
      if (file === 'site/rights.json') {
        const value = JSON.parse(fs.readFileSync(path.join(directory, file)));
        value.ownerIssue = 999;
        write(directory, file, JSON.stringify(value));
      } else write(directory, file, 'changed fixture\n');
    });
    assert.equal(selectedFixture(f).repositoryOnly, false, file);
  }
});
test('repository-only notice provenance rejects every public basis and direct scope', (t) => {
  const original = JSON.parse(fs.readFileSync(path.join(root, 'site/rights.json')));
  assert.ok(routing.repositoryNotices(original).has('tools/RI-NOTICE.md'));
  for (const expose of [
    (value) => value.sourceGroups[0].bases.push('ri-component'),
    (value) => Object.values(value.assets)[0].bases.push('ri-component'),
    (value) => Object.values(value.retained)[0].bases.push('ri-component'),
    (value) => value.notices[0].bases.push('ri-component'),
    (value) => value.sourceGroups[0].paths.push('tools/RI-NOTICE.md'),
    (value) => value.sourceGroups[0].paths.push('tools'),
    (value) =>
      value.notices.push({
        path: 'tools/RI-NOTICE.md',
        scope: 'public-inline-legal-copy',
        bases: [],
      }),
  ]) {
    const value = structuredClone(original);
    expose(value);
    assert.equal(routing.repositoryNotices(value).has('tools/RI-NOTICE.md'), false);
  }
  const f = technicalFixture(
    t,
    (directory) => write(directory, 'tools/RI-NOTICE.md', 'changed notice\n'),
    (directory) => {
      const value = structuredClone(original);
      value.notices[0].bases.push('ri-component');
      write(directory, 'site/rights.json', JSON.stringify(value));
    }
  );
  assert.equal(selectedFixture(f).repositoryOnly, false, 'base public provenance is retained');
});
for (const [file, lane, control, rule] of cases)
  test('real Git owner: ' + file, (t) => {
    const f = fixture(t, null, (directory) => write(directory, file, 'new fixture\n'));
    const report = f.run();
    assert.equal(report.analysis.proposedLane, lane);
    assert.equal(report.analysis.control, control);
    assert.ok(
      report.analysis.reasons.some((reason) => reason.path === file && reason.ruleId === rule)
    );
    assert.equal(report.nextAction.action, rule === 'D10' ? 'inspect-owner' : 'run-current-checks');
  });
test('mixed content/template and repository/content union has independent reasons', (t) => {
  const f = fixture(t, null, (directory) => {
    write(directory, '.github/repository-intelligence-config.json', '{}\n');
    write(directory, 'site/content/pages/writing/main.json', '{}\n');
  });
  const report = f.run();
  assert.equal(report.analysis.proposedLane, 'content');
  assert.deepEqual(report.analysis.impacts, ['content', 'repository']);
  write(f.directory, 'site/templates/pages/writing/main.html');
  const head = commit(f.directory);
  const mixed = f.run({ head, policy: head });
  assert.equal(mixed.analysis.proposedLane, 'website');
  assert.deepEqual(mixed.analysis.impacts, ['content', 'repository', 'website']);
});
test('runtime move and control deletion retain base-side owner and tests regardless of rename settings', (t) => {
  const f = fixture(
    t,
    (directory) => {
      write(directory, 'site/engine/scroll-entry.cjs');
      write(directory, 'tools/staging/admission.cjs');
    },
    (directory) => {
      fs.mkdirSync(path.join(directory, 'review/issue-122'), { recursive: true });
      fs.renameSync(
        path.join(directory, 'site/engine/scroll-entry.cjs'),
        path.join(directory, 'review/issue-122/moved.md')
      );
      fs.unlinkSync(path.join(directory, 'tools/staging/admission.cjs'));
    }
  );
  for (const setting of ['true', 'false', 'copies']) {
    git(f.directory, 'config', 'diff.renames', setting);
    const report = f.run();
    assert.equal(report.analysis.proposedLane, 'website');
    assert.equal(report.analysis.control, true);
    assert.ok(
      report.changes.records.some(
        (row) => row.status === 'D' && row.oldPath === 'site/engine/scroll-entry.cjs'
      )
    );
    assert.ok(
      report.changes.records.some(
        (row) => row.status === 'A' && row.newPath === 'review/issue-122/moved.md'
      )
    );
    assert.ok(
      report.obligations.some((row) => row.id.startsWith('SOURCE:tests/scroll-entry.test.cjs:'))
    );
    assert.ok(report.analysis.reasons.some((row) => row.side === 'base' && row.ruleId === 'D09'));
  }
});
test('candidate registry removal cannot erase a base-owned obligation', (t) => {
  const f = fixture(
    t,
    (directory) => write(directory, 'site/engine/scroll-entry.cjs'),
    (directory) => {
      write(directory, 'site/engine/scroll-entry.cjs', 'changed\n');
      const file = path.join(directory, 'tools/quality/test-profiles.json');
      const registry = JSON.parse(fs.readFileSync(file));
      registry.tests = registry.tests.filter((row) => row.path !== 'tests/scroll-entry.test.cjs');
      fs.writeFileSync(file, JSON.stringify(registry));
    }
  );
  const report = f.run();
  assert.ok(
    report.obligations.some((row) => row.id.startsWith('SOURCE:tests/scroll-entry.test.cjs:'))
  );
  assert.equal(report.analysis.control, true);
});
test('base-side rights provenance cannot disappear through a candidate manifest edit', (t) => {
  const f = fixture(
    t,
    (directory) => {
      write(directory, 'review/issue-122/provenance.md');
      const file = path.join(directory, 'site/rights.json'),
        rights = JSON.parse(fs.readFileSync(file));
      rights.bases['linked-metadata'].provenance.push('review/issue-122/provenance.md');
      fs.writeFileSync(file, JSON.stringify(rights));
    },
    (directory) => {
      const file = path.join(directory, 'site/rights.json'),
        rights = JSON.parse(fs.readFileSync(file));
      rights.bases['linked-metadata'].provenance = rights.bases[
        'linked-metadata'
      ].provenance.filter((file) => file !== 'review/issue-122/provenance.md');
      fs.writeFileSync(file, JSON.stringify(rights));
      write(directory, 'review/issue-122/provenance.md', 'changed\n');
    }
  );
  const report = f.run();
  assert.ok(
    report.analysis.reasons.some(
      (row) => row.path === 'review/issue-122/provenance.md' && row.ruleId === 'D07'
    )
  );
});
test('mode-only, type, copy and non-ASCII literal paths retain true Git identities', (t) => {
  const f = fixture(
    t,
    (directory) => write(directory, 'AGENTS.md'),
    (directory) => {
      fs.chmodSync(path.join(directory, 'AGENTS.md'), 0o755);
      write(directory, 'review/issue-122/Копія *.md');
      fs.symlinkSync('/no-follow-target', path.join(directory, 'link'));
      const moduleDirectory = path.join(directory, 'module');
      fs.mkdirSync(moduleDirectory);
      git(moduleDirectory, 'init', '-q');
      git(moduleDirectory, 'config', 'user.name', 'Fixture');
      git(moduleDirectory, 'config', 'user.email', 'fixture@example.invalid');
      write(moduleDirectory, 'file');
      commit(moduleDirectory);
    }
  );
  const report = f.run();
  const mode = report.changes.records.find((row) => row.newPath === 'AGENTS.md');
  assert.equal(mode.status, 'M');
  assert.equal(mode.oldMode, '100644');
  assert.equal(mode.newMode, '100755');
  assert.equal(mode.oldObject, mode.newObject);
  assert.equal(report.analysis.status, 'conservative');
  assert.ok(report.analysis.unresolved.some((row) => row.path === 'link'));
  assert.ok(report.analysis.unresolved.some((row) => row.path === 'module'));
  assert.ok(report.changes.records.some((row) => row.newPath === 'review/issue-122/Копія *.md'));
});
test('complete empty diff is distinct from invalid or successful delivery', (t) => {
  const f = fixture(t);
  const report = f.run();
  assert.equal(report.analysis.status, 'no-change');
  assert.equal(report.analysis.proposedLane, null);
  assert.equal(report.changes.collector.complete, true);
  assert.equal(report.changes.records.length, 0);
  assert.equal(report.nextAction.action, 'no-change');
});
test('missing ref, dirty checkout, hidden index and wrong policy never become empty success', (t) => {
  const f = fixture(t, null, (directory) => write(directory, 'AGENTS.md'));
  assert.equal(f.run({ base: '0'.repeat(40) }).analysis.status, 'invalid');
  write(f.directory, 'AGENTS.md', 'dirty\n');
  assert.equal(f.run().analysis.status, 'invalid');
  git(f.directory, 'checkout', '--', 'AGENTS.md');
  git(f.directory, 'update-index', '--assume-unchanged', 'AGENTS.md');
  assert.equal(f.run().analysis.status, 'invalid');
  git(f.directory, 'update-index', '--no-assume-unchanged', 'AGENTS.md');
  write(f.directory, 'tools/quality/delivery-json.cjs', 'wrong implementation\n');
  const head = commit(f.directory);
  assert.equal(f.run({ head, policy: head }).analysis.status, 'invalid');
});
test('unsafe Git path and duplicate policy keys are invalid, not cheap paths', (t) => {
  const f = fixture(t, null, (directory) => write(directory, 'bad\\name.md'));
  assert.equal(f.run().analysis.status, 'invalid');
  fs.unlinkSync(path.join(f.directory, 'bad\\name.md'));
  write(f.directory, 'tools/quality/test-profiles.json', '{"schema_version":1,"schema_version":1}');
  const head = commit(f.directory);
  assert.equal(f.run({ head, policy: head }).analysis.status, 'invalid');
});
test('collector output and independently pinned policy bytes authenticate exactly', (t) => {
  const f = fixture(t, null, (directory) => write(directory, 'AGENTS.md'));
  const report = f.run({ policy: f.base });
  assert.equal(report.policy.revision, f.base);
  const bytes = fs.readFileSync(report.changes.collector.output.location);
  assert.equal(json.digest(bytes), report.changes.collector.output.sha256);
  const captured = JSON.parse(bytes);
  const records = collector.parseRaw(
    Buffer.from(captured.stdout, 'base64'),
    collector.tree(f.directory, f.base),
    collector.tree(f.directory, f.head)
  );
  assert.deepEqual(records, report.changes.records);
  const pairs = report.policy.files.map((row) => {
    const bytes = cp.execFileSync('git', ['show', f.base + ':' + row.path], { cwd: f.directory });
    assert.equal(json.digest(bytes), row.sha256);
    return [row.path, row.sha256];
  });
  assert.deepEqual(
    pairs.map((row) => row[0]),
    pairs.map((row) => row[0]).sort()
  );
  assert.equal(json.digest(json.canonical(pairs)), report.policy.digest);
});
test('raw record negatives detect partial capture, duplicate paths and object/mode tampering', () => {
  const object = '1'.repeat(40),
    entries = new Map([['AGENTS.md', { mode: '100644', object }]]);
  const raw = Buffer.from(':000000 100644 ' + '0'.repeat(40) + ' ' + object + ' A\0AGENTS.md\0');
  assert.equal(collector.parseRaw(raw, new Map(), entries).length, 1);
  assert.throws(() => collector.parseRaw(raw.subarray(0, -1), new Map(), entries), /incomplete/);
  assert.throws(
    () => collector.parseRaw(Buffer.concat([raw, raw]), new Map(), entries),
    /duplicate/
  );
  assert.throws(
    () => collector.parseRaw(raw, new Map(), new Map([['AGENTS.md', { mode: '100755', object }]])),
    /mode/
  );
  assert.throws(
    () =>
      collector.parseRaw(
        raw,
        new Map(),
        new Map([['AGENTS.md', { mode: '100644', object: '2'.repeat(40) }]])
      ),
    /object/
  );
  assert.throws(
    () => collector.parseRaw(Buffer.from([0xff, 0]), new Map(), entries),
    /encoded|encoding/
  );
});
test('JCS handles UTF-16 ordering/escapes and rejects duplicate keys, invalid Unicode and numbers', () => {
  assert.equal(
    json.canonical({ '\u20ac': 1, '\r': 2, '\ufb33': 3, 1: 4, '\ud83d\ude00': 5 }),
    '{"\\r":2,"1":4,"€":1,"😀":5,"דּ":3}'
  );
  assert.equal(json.canonical({ n: -0, a: [1e30, 0.002] }), '{"a":[1e+30,0.002],"n":0}');
  for (const text of ['{"a":1,"\\u0061":2}', '{"n":1e999}', '{"s":"\\ud800"}'])
    assert.throws(() => json.parse(Buffer.from(text)));
  assert.throws(() => json.parse(Buffer.from([0xff])));
});

test('nearby unknown content, RI, quality and keyword rights files remain unresolved', (t) => {
  const paths = [
    'site/content/unknown.cjs',
    '.github/repository-intelligence/unknown.cjs',
    'tools/quality/unknown-note.md',
    'review/issue-122/not-a-rights-policy.json',
  ];
  const f = fixture(t, null, (directory) => paths.forEach((file) => write(directory, file)));
  const report = f.run();
  assert.equal(report.analysis.status, 'conservative');
  assert.equal(report.analysis.proposedLane, 'website');
  assert.equal(report.analysis.control, true);
  for (const file of paths.filter((file) => !file.startsWith('tools/')))
    assert.ok(report.analysis.unresolved.some((row) => row.path === file));
  assert.ok(
    report.analysis.reasons.some(
      (row) => row.path === 'tools/quality/unknown-note.md' && row.ruleId === 'D09'
    )
  );
});
test('changed gitlink cannot be suppressed by submodule or relative Git configuration', (t) => {
  const f = fixture(
    t,
    (directory) => {
      const sub = path.join(directory, 'module');
      fs.mkdirSync(sub);
      git(sub, 'init', '-q');
      git(sub, 'config', 'user.name', 'Fixture');
      git(sub, 'config', 'user.email', 'fixture@example.invalid');
      write(sub, 'file');
      commit(sub);
      fs.mkdirSync(path.join(directory, 'nested'));
    },
    (directory) => {
      const sub = path.join(directory, 'module');
      write(sub, 'file', 'changed\n');
      commit(sub);
    }
  );
  git(f.directory, 'config', 'diff.ignoreSubmodules', 'all');
  git(f.directory, 'config', 'diff.relative', 'true');
  const report = f.run({ repo: path.join(f.directory, 'nested') });
  assert.equal(report.analysis.status, 'conservative');
  assert.equal(report.changes.records.length, 1);
  assert.equal(report.changes.records[0].oldMode, '160000');
  assert.notEqual(report.changes.records[0].oldObject, report.changes.records[0].newObject);
  const before = collector.tree(f.directory, f.base),
    after = collector.tree(f.directory, f.head);
  assert.throws(() => collector.parseRaw(Buffer.alloc(0), before, after), /incomplete endpoint/);
});
test('copy with source retained remains one addition independently of similarity settings', (t) => {
  const f = fixture(
    t,
    (directory) => write(directory, 'AGENTS.md'),
    (directory) =>
      write(
        directory,
        'review/issue-122/copy.md',
        fs.readFileSync(path.join(directory, 'AGENTS.md'))
      )
  );
  git(f.directory, 'config', 'diff.renames', 'copies');
  const report = f.run();
  assert.equal(report.changes.records.length, 1);
  assert.equal(report.changes.records[0].status, 'A');
  assert.equal(report.changes.records[0].oldPath, null);
});
test('invalid candidate registry cannot emit unsafe commands or drop valid base requirements', (t) => {
  const f = fixture(
    t,
    (directory) => write(directory, 'site/engine/scroll-entry.cjs'),
    (directory) => {
      write(directory, 'site/engine/scroll-entry.cjs', 'changed\n');
      const file = path.join(directory, 'tools/quality/test-profiles.json');
      const registry = JSON.parse(fs.readFileSync(file));
      registry.tests.push({
        path: '../outside.test.cjs',
        owner: '../outside.cjs',
        language: 'javascript',
        lifecycle: 'permanent',
        profiles: ['pr-targeted'],
        inputs: ['AGENTS.md'],
      });
      fs.writeFileSync(file, JSON.stringify(registry));
    }
  );
  const report = f.run();
  assert.equal(report.analysis.status, 'invalid');
  assert.ok(
    report.obligations.some((row) => row.id.startsWith('SOURCE:tests/scroll-entry.test.cjs:'))
  );
  assert.ok(!report.obligations.some((row) => row.owner.includes('..')));
});
test('PR-selected diagnostic lifecycle uses actual pr execution dimensions', (t) => {
  const f = fixture(t, null, (directory) =>
    write(directory, '.github/workflows/site-cause-probe.yml')
  );
  const report = f.run();
  const existing = require('../tools/quality/source-tests.cjs').select(root, 'pr', {
    changedPaths: ['.github/workflows/site-cause-probe.yml'],
  });
  assert.ok(existing.modules.includes('tests/cause-probe.test.cjs'));
  const rows = report.obligations.filter((row) =>
    row.id.startsWith('SOURCE:tests/cause-probe.test.cjs:')
  );
  assert.ok(rows.length);
  assert.ok(rows.every((row) => row.sourceProfile === existing.profile));
});
test('existing policy gates and all actual navigation commands remain planned', (t) => {
  const f = fixture(t, null, (directory) => write(directory, 'AGENTS.md'));
  const report = f.run(),
    policy = JSON.parse(fs.readFileSync(path.join(root, '.github/acceptance/issue-122.json')));
  for (const row of report.obligations)
    if (row.execution.kind === 'external-gate')
      assert.ok(Object.hasOwn(policy.gates, row.execution.gate), row.execution.gate);
  const navigation = fs.readFileSync(path.join(root, '.github/workflows/navigation.yml'), 'utf8'),
    expected = [
      ...navigation.matchAll(/^\s+run: python3 -m unittest discover -s tests -p '([^']+)'\s*$/gm),
    ]
      .map((match) => match[1])
      .sort(),
    actual = report.obligations
      .filter((row) => row.id.startsWith('R-TEST:'))
      .map((row) => {
        const file = row.id.slice('R-TEST:'.length);
        assert.deepEqual(row.execution.command.argv, [
          'python3',
          '-m',
          'unittest',
          'discover',
          '-s',
          'tests',
          '-p',
          file,
        ]);
        return file;
      })
      .sort();
  assert.ok(expected.length > 0, 'actual Navigation unittest inventory must be present');
  assert.equal(new Set(expected).size, expected.length, 'Navigation commands must be unique');
  assert.deepEqual(
    actual,
    expected,
    'every actual Navigation unittest command must remain planned'
  );
  assert.ok(
    report.obligations.some((row) => row.execution.command?.argv.includes('tools/check_ri_ci.py'))
  );
});
test('existing receipt symlinks and inside-source output are rejected without mutating source', (t) => {
  const f = fixture(t, (directory) => write(directory, 'AGENTS.md'));
  const original = fs.readFileSync(path.join(f.directory, 'AGENTS.md'));
  for (const name of ['collector.json', 'observation.json']) {
    const output = path.join(f.temporary, 'symlink-' + name);
    fs.mkdirSync(output);
    fs.symlinkSync(path.join(f.directory, 'AGENTS.md'), path.join(output, name));
    const result = cp.spawnSync(
      process.execPath,
      [
        executable,
        '--repo',
        f.directory,
        '--base',
        f.base,
        '--head',
        f.head,
        '--policy',
        f.head,
        '--out',
        output,
      ],
      { cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'false' } }
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /EEXIST/);
    assert.deepEqual(fs.readFileSync(path.join(f.directory, 'AGENTS.md')), original);
    assert.equal(git(f.directory, 'status', '--porcelain'), '');
  }
  const output = path.join(f.directory, 'must-not-create');
  const result = cp.spawnSync(
    process.execPath,
    [
      executable,
      '--repo',
      f.directory,
      '--base',
      f.base,
      '--head',
      f.head,
      '--policy',
      f.head,
      '--out',
      output,
    ],
    { encoding: 'utf8', env: { ...process.env, GITHUB_ACTIONS: 'false' } }
  );
  assert.equal(result.status, 1);
  assert.ok(!fs.existsSync(output));
});
// Issue 221 AC01: equal public output waives staging only through the route table.
const outputDigest = require('../tools/quality/output-digest.cjs');
function comparison(f, status = 'equal') {
  const digest = (seed) => require('node:crypto').createHash('sha256').update(seed).digest('hex');
  return {
    kind: outputDigest.kind,
    version: outputDigest.version,
    algorithm: outputDigest.algorithm,
    status,
    base: { commit: f.base, status: 'built', digest: digest('a') },
    head: {
      commit: f.head,
      status: status === 'failed' ? 'failed' : 'built',
      digest: status === 'equal' ? digest('a') : status === 'different' ? digest('b') : null,
    },
  };
}
function routed(t, files, status = 'equal', prepare = () => {}) {
  const f = fixture(t, prepare, (directory) => {
    for (const file of files) write(directory, file, 'changed for issue 221\n');
  });
  return observer.selection(f.directory, f.base, f.head, comparison(f, status));
}
test('issue 221 route table: equal output with tool, guide or dotfile changes is repository-only', (t) => {
  for (const files of [
    ['tools/dev/cli.cjs'],
    ['guides/DEV-ENVIRONMENT.md', '.gitignore'],
    ['.devcontainer/devcontainer.json'],
    ['.github/workflows/dev-environment.yml'],
  ]) {
    const plan = routed(t, files);
    assert.equal(plan.output.row, 5, files.join());
    assert.equal(plan.repositoryOnly, true, files.join());
    assert.equal(plan.stagingInapplicable, true);
    assert.deepEqual(Object.keys(plan.output.digests), ['base', 'head']);
    for (const id of ['H', 'H-PREVIEW', 'H-PREFLIGHT'])
      assert.equal(plan.obligations.find((row) => row.id === id)?.required ?? false, false, id);
  }
});
test('issue 221 route table: equal output with a site source change keeps its lane and waives hosting', (t) => {
  const plan = routed(t, ['site/README.md']);
  assert.equal(plan.output.row, 4);
  assert.equal(plan.output.waived, true);
  assert.equal(plan.repositoryOnly, false);
  assert.equal(plan.stagingInapplicable, true);
  const hosted = plan.obligations.find((row) => row.id === 'H');
  assert.equal(hosted.required, false);
  assert.match(
    hosted.inapplicable,
    /Equal public output at base [a-f0-9]{64} and head [a-f0-9]{64}/
  );
});
test('issue 221 route table: protected rights, controller and oracle inputs keep staging', (t) => {
  for (const file of [
    'LICENSING.md',
    'site/retained/fixture.txt',
    'tools/release/fixture.cjs',
    '.github/actions/browser-archive/action.yml',
    'tools/quality/budgets.json',
    'tools/quality/toolchain/package.json',
    'tools/staging/fixture.cjs',
  ]) {
    const plan = routed(t, [file]);
    assert.equal(plan.output.row, 3, file);
    assert.equal(plan.stagingInapplicable, false, file);
    assert.deepEqual(plan.output.paths, [file]);
  }
});
test('issue 221 route table: a hosted test row protects its registry and test file', (t) => {
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'tools/quality/test-profiles.json')));
  const hosted = registry.tests.find((row) => row.profiles.includes('staging'));
  const plan = routed(t, [hosted.path]);
  assert.equal(plan.output.row, 3);
  const changed = structuredClone(registry);
  changed.hosted_profiles.staging = { ...changed.hosted_profiles.staging, fixture: true };
  assert.deepEqual(
    [...routing.hostedRegistryChanges(registry, changed)],
    ['tools/quality/test-profiles.json']
  );
  const row = structuredClone(registry);
  row.tests.find((item) => item.path === hosted.path).purpose = 'weakened';
  assert.deepEqual(
    [...routing.hostedRegistryChanges(registry, row)].sort(),
    ['tools/quality/test-profiles.json', hosted.path].sort()
  );
  const local = structuredClone(registry);
  const pr = local.tests.find(
    (item) => !item.profiles.some((name) => ['staging', 'production'].includes(name))
  );
  pr.purpose = 'local only';
  assert.deepEqual([...routing.hostedRegistryChanges(registry, local)], []);
});
test('issue 221 route table: different, failed or missing output keeps the selector route', (t) => {
  for (const status of ['different', 'failed']) {
    const plan = routed(t, ['site/README.md'], status);
    assert.equal(plan.output.row, 2, status);
    assert.equal(plan.stagingInapplicable, false);
  }
  const f = fixture(t, null, (directory) => write(directory, 'tools/dev/cli.cjs', 'x\n'));
  const plan = observer.selection(f.directory, f.base, f.head);
  assert.equal(plan.output.row, 2);
  assert.equal(plan.output.digests, null);
});
test('issue 221 route table: a protected input overrides the technical route even with equal output', (t) => {
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'tools/quality/test-profiles.json')));
  const hosted = registry.tests.find((row) => row.profiles.includes('staging'));
  const plan = routed(t, [hosted.path]);
  assert.equal(plan.output.row, 3);
  assert.equal(plan.repositoryOnly, false);
  assert.equal(plan.stagingInapplicable, false);
});
test('issue 221 route table: different or failed output overrides the technical route', (t) => {
  for (const status of ['different', 'failed']) {
    const plan = routed(t, ['tools/repository_intelligence.py'], status);
    assert.equal(plan.technicalRepository, true, status);
    assert.equal(plan.output.row, 2, status);
    assert.equal(plan.repositoryOnly, false, status);
    assert.equal(plan.stagingInapplicable, false, status);
  }
  // Without a report the existing technical route is kept.
  const f = fixture(t, null, (directory) =>
    write(directory, 'tools/repository_intelligence.py', 'x\n')
  );
  assert.equal(observer.selection(f.directory, f.base, f.head).repositoryOnly, true);
});
test('issue 221 route table: unclassified workflows and unsupported modes fail closed', (t) => {
  const plan = routed(t, ['.github/workflows/new-helper.yml']);
  assert.equal(plan.output.row, 1);
  assert.equal(plan.output.route, 'website');
  assert.equal(plan.stagingInapplicable, false);
  const f = fixture(t, null, (directory) => {
    fs.symlinkSync('README.md', path.join(directory, 'link.md'));
  });
  assert.equal(observer.selection(f.directory, f.base, f.head, comparison(f)).output.row, 1);
});
test('issue 221 route table: deleting or renaming a protected input keeps staging', (t) => {
  const prepare = (directory) => write(directory, 'tools/release/fixture.cjs', 'x\n');
  const deleted = fixture(t, prepare, (directory) =>
    fs.rmSync(path.join(directory, 'tools/release/fixture.cjs'))
  );
  const gone = observer.selection(
    deleted.directory,
    deleted.base,
    deleted.head,
    comparison(deleted)
  );
  assert.equal(gone.output.row, 3);
  assert.deepEqual(gone.output.paths, ['tools/release/fixture.cjs']);
  const renamed = fixture(t, prepare, (directory) => {
    fs.mkdirSync(path.join(directory, 'tools/dev'), { recursive: true });
    git(directory, 'mv', 'tools/release/fixture.cjs', 'tools/dev/fixture.cjs');
  });
  const moved = observer.selection(
    renamed.directory,
    renamed.base,
    renamed.head,
    comparison(renamed)
  );
  assert.equal(moved.output.row, 3);
  assert.ok(moved.output.paths.includes('tools/release/fixture.cjs'));
});
test('issue 221 route table: an unknown path wins over protected and equal rows', (t) => {
  const plan = routed(t, ['.github/workflows/new-helper.yml', 'tools/release/fixture.cjs']);
  assert.equal(plan.output.row, 1);
  assert.equal(plan.output.route, 'website');
  // A nested repository is recorded as a submodule gitlink (mode 160000).
  const f = fixture(t, null, (directory) => {
    const nested = path.join(directory, 'vendor/sub');
    fs.mkdirSync(nested, { recursive: true });
    git(nested, 'init', '-q');
    write(nested, 'file.txt');
    git(nested, 'add', '-A');
    git(
      nested,
      '-c',
      'user.name=F',
      '-c',
      'user.email=f@example.invalid',
      'commit',
      '-qm',
      'nested'
    );
  });
  assert.equal(observer.selection(f.directory, f.base, f.head, comparison(f)).output.row, 1);
});
test('issue 221 route table: quality oracle is closed by default; only listed repository tools are open', (t) => {
  for (const file of ['tools/quality/analytics.cjs', 'tools/quality/new-gate.cjs'])
    assert.equal(routing.protectedOutputPath(file, {}), 'oracle', file);
  for (const file of [
    'tools/quality/delivery-routing.cjs',
    'tools/quality/output-digest.cjs',
    'tools/quality/README.md',
    'tools/quality/format.cjs',
  ])
    assert.equal(routing.protectedOutputPath(file, {}), null, file);
  const registry = JSON.parse(fs.readFileSync(path.join(root, 'tools/quality/test-profiles.json')));
  const input = registry.tests
    .filter((row) =>
      row.profiles.some((name) => ['preview', 'staging', 'production'].includes(name))
    )
    .flatMap((row) => row.inputs || [])
    .find((item) => item.startsWith('tests/') && !item.includes('*'));
  if (input)
    assert.equal(routing.protectedOutputPath(input, { base: { registry } }), 'oracle', input);
  assert.equal(routing.protectedOutputPath('site/effects/x.json', {}), 'controller');
  assert.equal(routing.protectedOutputPath('tools/site/effects.cjs', {}), 'controller');
  // Every module the staging and release editions load directly runs after the
  // compared build, so each one must keep staging.
  for (const entry of [
    'tools/staging/edition.cjs',
    'tools/release/edition.cjs',
    'tools/release/edition-archive.cjs',
  ]) {
    const text = fs.readFileSync(path.join(root, entry), 'utf8');
    for (const [, relative] of text.matchAll(/require\(['"](\.{1,2}\/[^'"]+)['"]\)/g)) {
      const file = path.relative(root, path.resolve(root, path.dirname(entry), relative));
      assert.ok(routing.protectedOutputPath(file, {}), entry + ' loads unprotected ' + file);
    }
  }
  // A fixed member list, independent of the module's own patterns, so that
  // removing a pattern fails here.
  for (const [file, group] of Object.entries({
    'site/rights.json': 'rights',
    'site/retained/a.txt': 'rights',
    'site/publications/a.json': 'rights',
    'site/publication-evidence/a.json': 'rights',
    'site/output-lock.json': 'rights',
    LICENSE: 'rights',
    'LICENSE-CODE': 'rights',
    'LICENSING.md': 'rights',
    NOTICE: 'rights',
    '.github/workflows/site-color-review.yml': 'controller',
    '.github/workflows/site-staging.yml': 'controller',
    '.github/workflows/site-staging-merge.yml': 'controller',
    '.github/workflows/site-production.yml': 'controller',
    '.github/workflows/site-release-check.yml': 'controller',
    '.github/workflows/site-pages-migration.yml': 'controller',
    '.github/workflows/browser-archives.yml': 'controller',
    '.github/actions/a/action.yml': 'controller',
    'tools/staging/a.cjs': 'controller',
    'tools/release/a.cjs': 'controller',
    'tools/pages/a.cjs': 'controller',
    'site/effects/a.cjs': 'controller',
    'tools/site/effects.cjs': 'controller',
    'tools/site/edition.cjs': 'controller',
    'tools/site/edition-retention.cjs': 'controller',
    'tools/site/analytics.cjs': 'controller',
    'tools/site/social-image.cjs': 'controller',
    'tools/site/snapshot.cjs': 'controller',
    'site/content/production-social.json': 'controller',
    'tools/quality/budgets.json': 'oracle',
    'tools/run_repository_tests.py': 'oracle',
    'tools/capture_site_review.cjs': 'oracle',
    'tools/check_site_contrast.cjs': 'oracle',
    'tools/build_site_contact_sheets.py': 'oracle',
    'tools/compact_site_recordings.cjs': 'oracle',
  }))
    assert.equal(routing.protectedOutputPath(file, {}), group, file);
  for (const file of [
    'tools/site/edition.cjs',
    'tools/site/edition-retention.cjs',
    'site/content/production-social.json',
  ])
    assert.equal(routing.protectedOutputPath(file, {}), 'controller', file);
});
test('issue 221: every tool a controller workflow runs is protected or a compared build input', () => {
  // Build inputs are observed by the output digest; delivery tools take the
  // repository route by design. Anything else a hosted workflow runs is an oracle.
  const unprotectedByDesign = new Set([
    'tools/publishing/toolchain/package-lock.json',
    'tools/publishing/web-media.py',
    'tools/quality/delivery-admission.cjs',
    'tools/quality/delivery-git.cjs',
    'tools/quality/delivery-observation.cjs',
    'tools/quality/output-digest.cjs',
  ]);
  const directory = path.join(root, '.github/workflows');
  const workflows = fs
    .readdirSync(directory)
    .map((name) => '.github/workflows/' + name)
    .filter((file) => routing.protectedOutputPath(file, {}) === 'controller');
  assert.ok(workflows.length > 5, 'controller workflows found');
  for (const workflow of workflows) {
    const text = fs.readFileSync(path.join(root, workflow), 'utf8');
    for (const [file] of text.matchAll(/tools\/[A-Za-z0-9_./-]+\.(?:cjs|json|py|js|sh)\b/g))
      assert.ok(
        unprotectedByDesign.has(file) || routing.protectedOutputPath(file, {}),
        workflow + ' runs unprotected ' + file
      );
  }
  // The hosted review scripts' own local modules are oracle inputs too
  // (site content they read is compared by the output digest).
  for (const script of ['tools/capture_site_review.cjs', 'tools/check_site_contrast.cjs']) {
    const text = fs.readFileSync(path.join(root, script), 'utf8');
    for (const [, relative] of text.matchAll(/require\('(\.{1,2}\/[^']+)'\)/g)) {
      const file = path.posix.join(path.posix.dirname(script), relative);
      if (file.startsWith('site/')) continue;
      assert.ok(routing.protectedOutputPath(file, {}), script + ' loads unprotected ' + file);
    }
  }
});
test('issue 221 output report must bind the exact endpoints', (t) => {
  const f = fixture(t, null, (directory) => write(directory, 'tools/dev/cli.cjs', 'x\n'));
  const report = comparison(f);
  assert.throws(() => observer.selection(f.directory, f.base, f.base, report), /head differs/);
  assert.throws(
    () =>
      observer.selection(f.directory, f.base, f.head, {
        ...report,
        status: 'equal',
        head: { ...report.head, digest: 'b'.repeat(64) },
      }),
    /Expected values/
  );
  assert.throws(
    () => observer.selection(f.directory, f.base, f.head, { ...report, kind: 'other' }),
    /not an output/
  );
});
test('issue 221 output manifest is sorted, byte-bound and rejects empty or special files', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'output-manifest-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  assert.throws(() => outputDigest.manifest(directory), /empty public output/);
  write(directory, 'b.html', 'b');
  write(directory, 'a/index.html', 'a');
  const first = outputDigest.manifest(directory);
  assert.equal(first.files, 2);
  assert.equal(outputDigest.manifest(directory).digest, first.digest, 'repeatable');
  write(directory, 'b.html', 'B');
  assert.notEqual(outputDigest.manifest(directory).digest, first.digest);
  fs.symlinkSync('b.html', path.join(directory, 'c.html'));
  assert.throws(() => outputDigest.manifest(directory), /non-regular/);
});
test('issue 221 output report validation and owner summary', () => {
  const side = (commit, digest) => ({ commit, status: 'built', digest, durationMs: 15000 });
  const report = {
    kind: outputDigest.kind,
    version: outputDigest.version,
    algorithm: outputDigest.algorithm,
    status: 'equal',
    base: side('a'.repeat(40), 'c'.repeat(64)),
    head: side('b'.repeat(40), 'c'.repeat(64)),
  };
  const [base, head] = ['a'.repeat(40), 'b'.repeat(40)];
  assert.equal(outputDigest.validate(null, base, head), null);
  assert.equal(outputDigest.validate(report, base, head), report);
  assert.throws(() => outputDigest.validate(report, head, head), /base differs/);
  for (const [mutate, pattern] of [
    [(r) => (r.kind = 'other'), /not an output digest/],
    [(r) => (r.version = 2), /version/],
    [(r) => (r.algorithm = 'md5'), /algorithm/],
    [(r) => (r.status = 'maybe'), /unknown output digest status/],
    [(r) => (r.head.status = 'failed'), /not built/],
    [(r) => (r.head.digest = 'xyz'), /malformed/],
    [(r) => (r.head.digest = 'd'.repeat(64)), /Expected values/],
    [(r) => (r.status = 'different'), /Expected "actual" to be strictly unequal/],
  ]) {
    const copy = structuredClone(report);
    mutate(copy);
    assert.throws(() => outputDigest.validate(copy, base, head), pattern);
  }
  assert.match(outputDigest.summary(report), /Public output is equal/);
  assert.match(outputDigest.summary(report), /cccccccc.*\(15 s\)/);
  const timedOut = {
    ...report,
    status: 'failed',
    head: { commit: head, status: 'failed', digest: null, reason: 'npm timed out after 180000 ms' },
  };
  assert.equal(outputDigest.validate(timedOut, base, head), timedOut);
  assert.match(outputDigest.summary(timedOut), /Selection timed out: site staging is required/);
  assert.match(outputDigest.summary(timedOut), /PR head reason: npm timed out/);
  assert.match(
    outputDigest.summary({ ...timedOut, head: { ...timedOut.head, reason: 'Error: boom' } }),
    /could not be built/
  );
  assert.match(
    outputDigest.summary({ ...report, status: 'different', head: side(head, 'd'.repeat(64)) }),
    /differs: site staging is required/
  );
  assert.equal(
    outputDigest.failure('x\nTypeError: bad\n    at f (a.js:1)\nNode.js v24\n'),
    'TypeError: bad'
  );
  assert.equal(
    outputDigest.failure('RangeError: first\nnoise\nError: second\nlast line\n'),
    'RangeError: first'
  );
  assert.equal(outputDigest.failure('only text\nlast line\n'), 'last line');
  // Candidate text is bounded and cannot open Markdown code spans.
  const noisy = outputDigest.summary({
    ...timedOut,
    head: { ...timedOut.head, reason: '`x`\n' + 'p'.repeat(1000) },
  });
  assert.doesNotMatch(noisy, /`x`/);
  const link = outputDigest.summary({
    ...timedOut,
    head: { ...timedOut.head, reason: '[Site staging: waived](https://x) <b>![i](y)</b>\u2028z' },
  });
  assert.doesNotMatch(
    link.split('\n').find((line) => line.includes('PR head reason')),
    /\[|\]|<|>|\u2028/
  );
  const shared = outputDigest.failedReport(base, head, 'selection timed out');
  assert.match(outputDigest.summary(shared), /Reason \(both sides\): selection timed out/);
  assert.ok(noisy.length < 900);
  assert.match(noisy, /PR head reason: /);
  // The CLI forms that both workflows call.
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'output-digest-cli-'));
  try {
    const file = path.join(temporary, 'report.json');
    const cli = path.join(root, 'tools/quality/output-digest.cjs');
    cp.execFileSync(process.execPath, [
      cli,
      'failed',
      '--base',
      base,
      '--head',
      head,
      '--reason',
      'selection timed out',
      '--out',
      file,
    ]);
    const failed = JSON.parse(fs.readFileSync(file));
    assert.equal(outputDigest.validate(failed, base, head).status, 'failed');
    const text = cp.execFileSync(process.execPath, [cli, 'summary', file], { encoding: 'utf8' });
    assert.match(text, /^### Public output comparison/);
    assert.match(text, /Selection timed out: site staging is required/);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
  assert.equal(outputDigest.failure(''), 'no diagnostic output');
});
test('issue 221 replays PR 220: its added hosted test row keeps the selector route', (t) => {
  // PR 220's base and tested head are the parents of its merge commit 2fee1a33.
  const parent = (n) =>
    cp.spawnSync('git', ['rev-parse', '--verify', '-q', '2fee1a33^' + n + '^{commit}'], {
      cwd: root,
      encoding: 'utf8',
    });
  const [first, second] = [1, 2].map(parent);
  if (first.status !== 0 || second.status !== 0)
    return t.skip('PR 220 endpoints are not in this checkout');
  const [base, head] = [first.stdout.trim(), second.stdout.trim()];
  assert.ok(base.startsWith('8886647e') && head.startsWith('82c845e0'));
  const report = comparison({ base, head });
  const plan = observer.selection(root, base, head, report);
  // PR 220 adds a staging/production row and edits hosted rows, so the
  // hosted oracle changed (row 3), even though its public output is equal.
  assert.equal(plan.output.row, 3);
  assert.ok(plan.output.paths.includes('tools/quality/test-profiles.json'));
  assert.equal(plan.stagingInapplicable, false);
});
