'use strict';

const assert = require('node:assert/strict');
const { isDeepStrictEqual } = require('node:util');
const { safePath } = require('./delivery-json.cjs');
const { compare } = require('./delivery-git.cjs');
const registryPath = 'tools/quality/test-profiles.json';
const policyPath = '.github/acceptance/issue-122.json';
function matches(file, pattern) {
  const expression = pattern
    .split(/(\*\*|\*)/)
    .map((part) =>
      part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    )
    .join('');
  return new RegExp('^' + expression + '$').test(file);
}
function provenance(manifest) {
  const paths = Object.values(manifest.bases).flatMap((basis) => basis.provenance);
  paths.push(...manifest.notices.map((notice) => notice.path));
  return new Set(paths.map(safePath));
}
function repositoryNotices(manifest) {
  const publicRecords = [
    ...manifest.sourceGroups,
    ...Object.values(manifest.assets),
    ...Object.values(manifest.retained),
    ...manifest.notices.filter((notice) => notice.scope !== 'repository-component-only'),
  ];
  const publicBases = new Set(publicRecords.flatMap((record) => record.bases));
  return new Set(
    manifest.notices
      .filter(
        (notice) =>
          notice.scope === 'repository-component-only' &&
          !publicRecords.some(
            (record) =>
              record.path === notice.path ||
              record.paths?.some(
                (scope) => notice.path === scope || notice.path.startsWith(scope + '/')
              )
          ) &&
          Object.entries(manifest.bases)
            .filter(([, basis]) => basis.provenance.includes(notice.path))
            .every(([id]) => !publicBases.has(id))
      )
      .map((notice) => safePath(notice.path))
  );
}
function repositoryEvidence(file) {
  return (
    /^review\/issue-\d+\/(?:[^/]+\/)*(?:[^/]+\.(?:md|png|jpe?g|webp|webm)|(?:[^/]+-(?:index|manifest|evidence|proof)|selected-files)\.json(?:\.gz)?|(?:[^/]+-)?review-evidence\.tar\.xz)$/.test(
      file
    ) ||
    /^review\/site-v1-\d{8}-v\d+(?:-index\.html(?:\.gz)?|-captures\.zip|-captures\/(?:[^/]+\/)*[^/]+\.(?:md|png|jpe?g|webp|webm))$/.test(
      file
    )
  );
}
function technicalEvidence(file) {
  return repositoryEvidence(file) && !/^review\/issue-\d+\/.*\.md$/.test(file);
}
function rule(id, impact, control, owner, dependencies, detail) {
  return { id, impact, control, owner, dependencies, detail };
}
function classify(file, rights, contentPaths = new Set()) {
  const rules = [];
  const add = (...args) => rules.push(rule(...args));
  if (rights.has(file))
    add(
      'D07',
      'website',
      false,
      'tools/release/rights.cjs',
      ['site/rights.json'],
      'Exact input is consumed by the rights provenance/notice compiler.'
    );
  if (['LICENSING.md', 'LICENSE-CODE.md', 'LICENSE-CONTENT.md', 'NOTICE.md'].includes(file))
    add(
      'D06',
      'website',
      false,
      'tools/site/legal.cjs',
      ['site/templates/components/legal-notices.html'],
      'Full legal text is rendered in Credits.'
    );
  if (file === 'site/rights.json' || file.startsWith('site/retained/'))
    add(
      'D08',
      'website',
      file === 'site/rights.json',
      'tools/release/rights.cjs',
      ['site/rights.json'],
      'Edition/publication/rights input requires fresh applicable evidence.'
    );
  if (control(file))
    add(
      'D09',
      'website',
      true,
      'guides/SITE-CHECK-PROFILES.md',
      [registryPath, 'guides/SITE-STAGING.md'],
      'Selection, policy, producer or admission control.'
    );
  if (
    [
      'AGENTS.md',
      'MEMORY.md',
      'README.md',
      'CONTRIBUTING.md',
      'PROJECT-BOOTSTRAP.md',
      'review/REVIEW-TEMPLATE.md',
    ].includes(file) ||
    repositoryEvidence(file)
  )
    add(
      'D01',
      'repository',
      false,
      'CONTRIBUTING.md',
      ['AGENTS.md'],
      'Instruction/review source requires repository checks and independent review.'
    );
  if (
    [
      '.github/repository-paths.json',
      '.github/repository-intelligence-config.json',
      '.github/REPOSITORY-INTELLIGENCE.md',
      '.github/repository-layout.json',
      'REPOSITORY-MAP.md',
    ].includes(file) ||
    file === '.github/repository-intelligence/agent-context.json'
  )
    add(
      'D02',
      'repository',
      false,
      'tools/repository_intelligence.py',
      ['.github/repository-intelligence-config.json'],
      'RI inventory/configuration and derived views.'
    );
  if (file === 'tools/repository_intelligence.py')
    add(
      'D03',
      'repository',
      false,
      'tools/repository_intelligence.py',
      ['tests/test_repository_intelligence.py'],
      'Executable RI behavior retains its real Python checks.'
    );
  if (contentPaths.has(file))
    add(
      'D04',
      'content',
      false,
      'tools/site/content.cjs',
      ['site/rights.json'],
      'Authored content retains content/render/reference/rights obligations.'
    );
  if (
    (file.startsWith('site/') &&
      !file.startsWith('site/content/') &&
      !file.startsWith('site/retained/') &&
      file !== 'site/rights.json') ||
    file.startsWith('tools/site/')
  )
    add(
      'D05',
      'website',
      false,
      'tools/site/build.cjs',
      ['site/README.md'],
      'Website implementation, assets, templates or build dependency.'
    );
  if (!rules.length)
    add(
      'D10',
      'website',
      null,
      null,
      [],
      'No complete dependency disposition is established for this exact path.'
    );
  return rules;
}
function control(file) {
  return (
    /^(tools|tests|\.github\/(workflows|actions|acceptance))\//.test(file) ||
    file.startsWith('.devcontainer/') ||
    /^requirements[^/]*\.txt$/.test(file) ||
    /^[^/]+\.config\.[^/]+$/.test(file) ||
    [
      '.gitattributes',
      '.gitmodules',
      '.npmrc',
      '.node-version',
      '.nvmrc',
      '.python-version',
      '.prettierrc',
      '.prettierignore',
      'pyproject.toml',
      'ruff.toml',
      '.ruff.toml',
      'package.json',
      'package-lock.json',
      'pnpm-lock.yaml',
      'yarn.lock',
      'Makefile',
      '.github/code-style.json',
    ].includes(file) ||
    /^\.github\/workflows\/[^/]+\.ya?ml$/.test(file) ||
    /^\.github\/acceptance\/issue-\d+\.json$/.test(file) ||
    /^tools\/quality\/delivery-(?:git|json|routing|observation)\.cjs$/.test(file) ||
    [
      'tools/staging/admission.cjs',
      'tools/quality/test-profiles.json',
      'tools/quality/source-tests.cjs',
      'tools/quality/source-test-worker.cjs',
      'tools/quality/budgets.json',
      'tools/quality/common.cjs',
      'tools/quality/artifact.cjs',
      'tools/site/edition.cjs',
      'tools/run_repository_tests.py',
      'tools/issue_acceptance.py',
      '.github/ACCEPTANCE.md',
      '.github/ri-ci-map.json',
      'guides/SITE-CHECK-PROFILES.md',
      'guides/SITE-STAGING.md',
      'tools/site/build.cjs',
      'tools/site/snapshot.cjs',
      'tools/site/evidence-policy.cjs',
      'site/output-lock.json',
      'site/publications/policy.json',
    ].includes(file)
  );
}
function newObligation(id, category, owner, argv, workflow, profile = null) {
  return {
    id,
    category,
    required: true,
    owner,
    execution: { kind: 'command', command: { argv, cwd: '.' }, gate: null },
    workflow,
    triggerReasonIds: [],
    sourceProfile: profile,
    hostedOriginPolicy: null,
    validationLevel: null,
    state: 'planned',
    evidence: null,
    reason: null,
  };
}
function gate(id, category, owner, name, workflow = null) {
  const row = newObligation(id, category, owner, [], workflow);
  row.execution = { kind: 'external-gate', command: null, gate: name };
  return row;
}
function common(base, candidate) {
  const workflow = (name, job) => ({ path: '.github/workflows/' + name + '.yml', job });
  const rows = [
    newObligation(
      'B',
      'baseline',
      'tools/quality/local.cjs',
      ['node', 'tools/quality/local.cjs', '--package', 'quality-artifact'],
      workflow('site-checks', 'checks'),
      'pr'
    ),
    newObligation(
      'R',
      'repository',
      'tools/repository_intelligence.py',
      [
        'python3',
        'tools/repository_intelligence.py',
        '--config',
        '.github/repository-intelligence-config.json',
        'verify',
      ],
      workflow('navigation', 'navigation')
    ),
    newObligation(
      'R-PYTHON',
      'repository',
      'tools/run_repository_tests.py',
      ['python3', 'tools/run_repository_tests.py'],
      workflow('site-color-review', 'build')
    ),
    gate('H-PREVIEW', 'hosted', policyPath, 'COVERAGE', workflow('site-color-review', 'smoke')),
    gate('H', 'hosted', policyPath, 'DELIVERY', workflow('site-color-review', 'promote')),
    gate(
      'ADMISSION',
      'admission',
      policyPath,
      'DELIVERY',
      workflow('site-color-review', 'merge-admission')
    ),
    gate('REQUIREMENTS', 'external', policyPath, 'REQUIREMENTS'),
    gate('REVIEW', 'external', policyPath, 'REVIEW'),
    gate('WHITEBOX', 'external', policyPath, 'WHITEBOX'),
    gate('EXPLORATORY', 'external', policyPath, 'EXPLORATORY'),
    gate('H-PREFLIGHT', 'external', policyPath, 'COVERAGE'),
  ];
  if (candidate)
    rows.push(
      newObligation(
        'O',
        'owning',
        'tools/issue_acceptance.py',
        [
          'python3',
          'tools/issue_acceptance.py',
          'run',
          '--policy',
          policyPath,
          '--report',
          '/tmp/issue-122-acceptance.json',
          '--require-clean',
          '--expected-source',
          candidate,
        ],
        workflow('issue-acceptance', 'acceptance')
      )
    );
  else
    rows.push(
      gate('O', 'owning', policyPath, 'DELIVERY', workflow('issue-acceptance', 'acceptance'))
    );
  const repositoryCommands = [
    ['R-STYLE', ['python3', 'tools/check_code_style.py']],
    ['R-COUPLING', ['python3', 'tools/check_ri_ci.py', 'verify']],
    ...[
      'test_code_style.py',
      'test_ubuntu_downloads.py',
      'test_ri_ci.py',
      'test_root_layout.py',
      'test_repository_test_selection.py',
      'test_repository_intelligence.py',
    ].map((file) => [
      'R-TEST:' + file,
      ['python3', '-m', 'unittest', 'discover', '-s', 'tests', '-p', file],
    ]),
    [
      'R-FIXTURES',
      [
        'node',
        '--test',
        'tests/test-profile-selection.test.cjs',
        'tests/staging-gate.test.cjs',
        'tests/staging-regression.test.cjs',
        'tests/quality-sources.test.cjs',
      ],
    ],
  ];
  for (const [id, argv] of repositoryCommands)
    rows.push(
      newObligation(
        id,
        'repository',
        '.github/workflows/navigation.yml',
        argv,
        workflow('navigation', 'navigation')
      )
    );
  for (const [id, argv] of [
    ['B-FORMAT', ['node', 'tools/quality/format.cjs', '--check']],
    ['B-ARCHITECTURE', ['node', 'tools/quality/architecture.cjs']],
    ['B-LINT', ['node', 'tools/quality/scanners.cjs', 'lint']],
  ])
    rows.push(
      newObligation(
        id,
        'baseline',
        '.github/workflows/site-checks.yml',
        argv,
        workflow('site-checks', 'checks'),
        'pr'
      )
    );
  for (const row of rows.filter((row) => row.category === 'hosted')) {
    row.hostedOriginPolicy = 'staging';
    row.validationLevel = 'staging';
  }
  rows.push(
    newObligation(
      'H-SOURCE',
      'source',
      'tools/quality/source-tests.cjs',
      ['node', 'tools/quality/source-tests.cjs', '--profile', 'staging', '--require-clean'],
      workflow('site-color-review', 'build'),
      'staging'
    )
  );
  return rows;
}
function selected(registry, file) {
  const targets = registry.tests.filter((row) => row.lifecycle !== 'task-snapshot');
  const shared = registry.source_profiles.pr.shared_inputs.some((input) => matches(file, input));
  const affected = targets.filter((row) => row.inputs.some((input) => matches(file, input)));
  const known =
    affected.length ||
    registry.source_profiles.pr.known_non_node_paths.some((input) => matches(file, input));
  return targets.filter(
    (row) =>
      row.language === 'javascript' &&
      !row.profiles.includes('pr-smoke') &&
      (affected.includes(row) || ((shared || !known) && row.lifecycle === 'permanent'))
  );
}
function validateRegistry(registry) {
  assert.equal(registry?.schema_version, 1, 'unsupported registry');
  assert.ok(Array.isArray(registry.tests) && registry.tests.length, 'empty registry');
  const seen = new Set();
  for (const row of registry.tests) {
    safePath(row.path);
    safePath(row.owner);
    assert.ok(!seen.has(row.path), 'duplicate registry test');
    seen.add(row.path);
    assert.ok(
      ['permanent', 'diagnostic', 'task-snapshot'].includes(row.lifecycle),
      'invalid lifecycle'
    );
    assert.ok(['javascript', 'python'].includes(row.language), 'invalid test language');
    assert.ok(
      row.language === 'javascript'
        ? /^tests\/.*\.test\.cjs$/.test(row.path)
        : /^tests\/(?:.*\/)?test_[^/]+\.py$/.test(row.path),
      'unsupported test path/language'
    );
    assert.ok(Array.isArray(row.inputs) && row.inputs.includes(row.path), 'missing test inputs');
    for (const input of row.inputs) pattern(input);
    assert.ok(
      Array.isArray(row.profiles) &&
        row.profiles.length &&
        new Set(row.profiles).size === row.profiles.length,
      'invalid test profiles'
    );
    for (const profile of row.profiles)
      assert.ok(
        ['pr-smoke', 'pr-targeted', 'staging', 'production', 'diagnostic', 'issue-policy'].includes(
          profile
        ),
        'unknown test profile'
      );
  }
  const pr = registry.source_profiles?.pr;
  for (const key of ['shared_inputs', 'known_non_node_paths', 'baseline_files']) {
    assert.ok(Array.isArray(pr?.[key]), 'missing source profile inputs');
    for (const input of pr[key]) pattern(input);
  }
  return registry;
}
function pattern(value) {
  safePath(value);
  assert.ok(!/[?[\]{}]/.test(value), 'unsupported registry pattern');
}

function contextFor(base, candidate) {
  const obligations = common(base, candidate),
    reasons = [],
    unresolved = [],
    impacts = new Set();
  const byId = new Map(obligations.map((row) => [row.id, row]));
  function attach(reason, obligation) {
    let row = byId.get(obligation.id);
    if (!row) {
      row = obligation;
      byId.set(row.id, row);
      obligations.push(row);
    }
    if (!reason.obligationIds.includes(row.id)) reason.obligationIds.push(row.id);
    if (!row.triggerReasonIds.includes(reason.id)) row.triggerReasonIds.push(reason.id);
  }
  const reason = {
    id: 'common',
    ruleId: 'common',
    path: null,
    side: 'none',
    owner: 'guides/SITE-CHECK-PROFILES.md',
    dependencyPaths: [registryPath],
    obligationIds: [],
    detail:
      'Every current PR retains baseline, repository, owning, hosted, admission and four roles.',
  };
  reasons.push(reason);
  for (const row of obligations) attach(reason, row);
  return { obligations, reasons, unresolved, impacts, byId, attach, knownControl: false };
}
function attachSource(context, reason, file, sources) {
  // A candidate registry cannot remove the independently inspected base obligations.
  for (const source of [sources.base, sources.candidate, sources.policy]) {
    for (const row of selected(source.registry, file))
      context.attach(
        reason,
        newObligation(
          'SOURCE:' + row.path + ':' + row.owner + ':pr',
          'source',
          row.owner,
          ['node', '--test', row.path],
          { path: '.github/workflows/site-checks.yml', job: 'checks' },
          'pr'
        )
      );
  }
}
function appendRule(context, item, record, file, side, sources) {
  context.impacts.add(item.impact);
  context.knownControl ||= item.control === true;
  const reason = {
    id: 'r' + context.reasons.length,
    ruleId: item.id,
    path: file,
    side,
    owner: item.owner,
    dependencyPaths: item.dependencies,
    obligationIds: [],
    detail: item.detail,
  };
  context.reasons.push(reason);
  for (const id of ['B', 'R', 'O', 'H', 'ADMISSION']) context.attach(reason, context.byId.get(id));
  if (item.id === 'D10')
    context.unresolved.push({
      id: 'u' + (context.unresolved.length + 1),
      path: file,
      side,
      baseObject: record.oldObject,
      candidateObject: record.newObject,
      ruleId: 'D10',
      reason: item.detail,
      action: 'inspect-owner',
      obligationIds: ['B', 'R', 'O', 'H', 'ADMISSION'],
    });
  if (['website', 'content'].includes(item.impact))
    context.attach(reason, context.byId.get('H-PREFLIGHT'));
  attachSource(context, reason, file, sources);
}
function appendSide(context, record, side, sources) {
  const file = side === 'base' ? record.oldPath : record.newPath;
  if (!file) return;
  const mode = side === 'base' ? record.oldMode : record.newMode;
  const rules = classify(file, sources[side].rights, sources[side].contentPaths);
  if (!['100644', '100755'].includes(mode))
    rules.push(
      rule(
        'D10',
        'website',
        null,
        null,
        [],
        'Unsupported Git type/mode ' + mode + '; never follow or execute it.'
      )
    );
  for (const item of rules) appendRule(context, item, record, file, side, sources);
}
function repositoryObligations(obligations, reasons, base, candidate, technical = false) {
  const inapplicable = new Set(['H-PREVIEW', 'H', 'H-PREFLIGHT', 'H-SOURCE', 'R-PYTHON']);
  if (technical) inapplicable.delete('R-PYTHON');
  for (const row of obligations) {
    if (inapplicable.has(row.id)) {
      row.required = false;
      row.inapplicable = 'Repository-only delta: no website build, hosting or publication.';
    }
    if (row.id === 'B')
      row.execution.command.argv = [
        'node',
        'tools/quality/source-tests.cjs',
        '--profile',
        'pr',
        '--base',
        base,
        '--head',
        candidate,
        '--repository-only',
        '--require-clean',
      ];
    if (row.id === 'ADMISSION')
      row.workflow = { path: '.github/workflows/change-admission.yml', job: 'issuer' };
    if (technical && row.id === 'R-PYTHON')
      row.workflow = { path: '.github/workflows/site-checks.yml', job: 'checks' };
  }
  reasons[0].detail =
    'Repository source/style/RI/owning checks, trusted App and four roles; website work is inapplicable.';
  if (technical)
    for (const kind of ['security', 'advisories']) {
      const row = newObligation(
        'B-' + kind.toUpperCase(),
        'source',
        'tools/quality/scanners.cjs',
        ['node', 'tools/quality/scanners.cjs', kind],
        { path: '.github/workflows/site-checks.yml', job: 'checks' }
      );
      row.triggerReasonIds.push(reasons[0].id);
      reasons[0].obligationIds.push(row.id);
      obligations.push(row);
    }
}
function owningPredicates(source) {
  const lines = source.split('\n'),
    predicates = [];
  const normalized = [];
  for (let index = 0; index < lines.length; index++) {
    const match = lines[index].match(/^(\s*)if: (.*)$/);
    if (!match) {
      normalized.push(lines[index]);
      continue;
    }
    let expression = match[2];
    if (expression === '>-' || expression === '>') {
      const parts = [];
      while (index + 1 < lines.length && lines[index + 1].startsWith(match[1] + ' '))
        parts.push(lines[++index].trim());
      expression = parts.join(' ');
    }
    const parts = expression.split(/\s*\|\|\s*/);
    const paths = parts.map(
      (part) =>
        part.match(/^env\.ACCEPTANCE_POLICY == '(\.github\/acceptance\/issue-\d+\.json)'$/)?.[1]
    );
    if (paths.every(Boolean) && new Set(paths).size === paths.length) {
      predicates.push(paths);
      normalized.push(match[1] + 'if: <owning-policy-set>');
    } else normalized.push(match[1] + 'if: ' + expression);
  }
  return { normalized: normalized.join('\n'), predicates };
}
function owningWorkflowCompatible(records, sources) {
  if (
    typeof sources.base.owningWorkflow !== 'string' ||
    typeof sources.candidate.owningWorkflow !== 'string'
  )
    return false;
  const addedPolicies = new Set(
    records
      .filter(
        (record) =>
          record.status === 'A' &&
          record.newMode === '100644' &&
          /^\.github\/acceptance\/issue-\d+\.json$/.test(record.newPath)
      )
      .map((record) => record.newPath)
  );
  const before = owningPredicates(sources.base.owningWorkflow),
    after = owningPredicates(sources.candidate.owningWorkflow);
  return (
    before.normalized === after.normalized &&
    before.predicates.length === after.predicates.length &&
    before.predicates.every(
      (paths, index) =>
        paths.every((file) => after.predicates[index].includes(file)) &&
        after.predicates[index].every((file) => paths.includes(file) || addedPolicies.has(file))
    )
  );
}
function repositoryMaintenance(file) {
  return (
    repositoryEvidence(file) ||
    /^\.github\/acceptance\/issue-\d+\.json$/.test(file) ||
    [
      '.github/ri-ci-map.json',
      'tools/RI-NOTICE.md',
      'tools/RI-LICENSE.md',
      'tools/quality/bandit-policy.json',
      'tools/quality/secrets-reviewed-checksums.json',
    ].includes(file)
  );
}
function hostedDependency(file, source) {
  return (
    source.contentPaths.has(file) ||
    (source.rights.has(file) && !source.repositoryNotices?.has(file))
  );
}
function taskRegistryAddition(row, records) {
  if (row.lifecycle !== 'task-snapshot') return true;
  const issue = row.path.match(/^tests\/test_issue(\d+)_acceptance\.py$/)?.[1];
  return (
    Boolean(issue) &&
    isDeepStrictEqual(row.profiles, ['issue-policy']) &&
    row.surviving_route === '.github/acceptance/issue-' + issue + '.json' &&
    records.some((record) => record.status === 'A' && record.newPath === row.surviving_route)
  );
}
// Hosted dependency and executable trust are separate. Selection/admission/
// publisher code and their workflows still require the protected bootstrap.
function technicalSelection(records, sources) {
  const repositoryTools = new Set([
    'tools/repository_intelligence.py',
    'tools/check_code_style.py',
    'tools/check_ri_ci.py',
  ]);
  const before = sources.base.registry;
  const after = sources.candidate.registry;
  const { tests: previousTests, ...previousPolicy } = before;
  const { tests: currentTests, ...currentPolicy } = after;
  const currentRows = new Map(currentTests.map((row) => [row.path, row]));
  const previousRows = new Map(previousTests.map((row) => [row.path, row]));
  const additions = currentTests.filter((row) => !previousRows.has(row.path));
  const additiveRegistry =
    isDeepStrictEqual(previousPolicy, currentPolicy) &&
    previousTests.every((row) => isDeepStrictEqual(row, currentRows.get(row.path))) &&
    additions.every(
      (row) =>
        taskRegistryAddition(row, records) &&
        records.some(
          (record) =>
            record.status === 'A' && record.newPath === row.path && record.newMode === '100644'
        )
    );
  const technical = [],
    rejected = [];
  for (const record of records) {
    const file = record.newPath;
    if (
      [record.oldMode, record.newMode].filter(Boolean).some((mode) => mode !== '100644') ||
      (record.oldMode && record.newMode && record.oldMode !== record.newMode)
    ) {
      rejected.push(file || record.oldPath);
      continue;
    }
    if (
      ['base', 'candidate'].some((side) => {
        const name = record[side === 'base' ? 'oldPath' : 'newPath'];
        return name && hostedDependency(name, sources[side]);
      })
    ) {
      rejected.push(file || record.oldPath);
      continue;
    }
    if (technicalEvidence(file || record.oldPath)) {
      technical.push(file || record.oldPath);
      continue;
    }
    const ordinary = ['base', 'candidate'].every((side) => {
      const name = record[side === 'base' ? 'oldPath' : 'newPath'];
      if (!name) return true;
      const rules = classify(name, sources[side].rights, sources[side].contentPaths);
      return rules.every((row) => row.impact === 'repository' && row.control === false);
    });
    if (ordinary) continue;
    const supported =
      ['A', 'M'].includes(record.status) &&
      record.newMode === '100644' &&
      (record.status === 'A' || record.oldMode === record.newMode) &&
      (repositoryTools.has(file) ||
        repositoryMaintenance(file) ||
        (file === '.github/workflows/issue-acceptance.yml' &&
          owningWorkflowCompatible(records, sources)) ||
        (file?.startsWith('tests/') &&
          (!/(?:\.test\.cjs|\/test_[^/]+\.py)$/.test(file) || currentRows.has(file))) ||
        (file === registryPath && additiveRegistry));
    (supported ? technical : rejected).push(file || record.oldPath);
  }
  return {
    eligible: technical.length > 0 && rejected.length === 0 && additiveRegistry,
    technical,
    rejected,
    additiveRegistry,
    controlReviewRequired: technical.some(control),
  };
}
function riIdentityCompatible(before, after) {
  const { reviewed_source_identity: previousIdentity, ...previousPolicy } = before;
  const { reviewed_source_identity: currentIdentity, ...currentPolicy } = after;
  if (!isDeepStrictEqual(previousPolicy, currentPolicy)) return false;
  const validIdentity = (identity) =>
    identity?.algorithm === 'sha256-path-content-map-v1' &&
    isDeepStrictEqual(Object.keys(identity).sort(), ['algorithm', 'digest', 'inputs']) &&
    /^[a-f0-9]{64}$/.test(identity.digest || '') &&
    Array.isArray(identity.inputs) &&
    identity.inputs.every(
      (row) =>
        isDeepStrictEqual(Object.keys(row).sort(), ['path', 'sha256']) &&
        typeof row.path === 'string' &&
        /^[a-f0-9]{64}$/.test(row.sha256 || '')
    );
  if (!validIdentity(previousIdentity) || !validIdentity(currentIdentity)) return false;
  const identityPath = (row) => {
    const file = safePath(row.path);
    assert.ok(!file.includes('*'), 'literal identity path required');
    return file;
  };
  const previousPaths = previousIdentity.inputs.map(identityPath);
  const currentPaths = currentIdentity.inputs.map(identityPath);
  return (
    new Set(currentPaths).size === currentPaths.length &&
    isDeepStrictEqual(previousPaths, currentPaths)
  );
}
function contentCategory(file, side, mode, sources, policy) {
  const derivedIdentity =
    file === '.github/ri-ci-map.json' &&
    sources.base.ciIdentity &&
    sources.candidate.ciIdentity &&
    riIdentityCompatible(sources.base.ciIdentity, sources.candidate.ciIdentity);
  const reject =
    !['100644', '100755'].includes(mode) ||
    sources.base.rights.has(file) ||
    sources.candidate.rights.has(file) ||
    (control(file) && file !== 'site/output-lock.json' && !derivedIdentity) ||
    /^site\/(?:engine|templates|scenes|effects|retained)\//.test(file) ||
    file === 'site/rights.json';
  const rules = classify(file, sources[side].rights, sources[side].contentPaths);
  if (reject) return 'rejected';
  if (derivedIdentity) return 'derived';
  if (policy.authored_inputs.some((pattern) => matches(file, pattern))) return 'authored';
  if (policy.derived_inputs.some((pattern) => matches(file, pattern))) return 'derived';
  return rules.every((rule) => rule.impact === 'repository' && rule.control === false)
    ? 'repository'
    : 'rejected';
}
function contentSelection(records, sources) {
  const policy = sources.policy.registry.source_profiles.content;
  const result = { eligible: false, authored: [], derived: [], repository: [], rejected: [] };
  if (!policy || !Array.isArray(policy.authored_inputs) || !Array.isArray(policy.derived_inputs))
    return result;
  for (const record of records) {
    for (const side of ['base', 'candidate']) {
      const file = side === 'base' ? record.oldPath : record.newPath;
      const mode = side === 'base' ? record.oldMode : record.newMode;
      if (!file) continue;
      const category = contentCategory(file, side, mode, sources, policy);
      if (!result[category].includes(file)) result[category].push(file);
    }
  }
  result.eligible = result.authored.length > 0 && result.rejected.length === 0;
  result.lane =
    result.eligible &&
    result.authored.every((file) => /\.(?:png|jpe?g|webp|avif|svg|pdf)$/.test(file))
      ? 'media'
      : 'content';
  return result;
}
function analyze(records, sources, base, candidate, activateRepository = false) {
  const context = contextFor(base, candidate);
  for (const record of records)
    for (const side of ['base', 'candidate']) appendSide(context, record, side, sources);
  const { unresolved, impacts, knownControl, reasons, obligations } = context;
  const status = !records.length ? 'no-change' : unresolved.length ? 'conservative' : 'complete';
  const controlFlag = knownControl ? true : unresolved.length ? null : false;
  const proposedLane = !records.length
    ? null
    : knownControl || impacts.has('website')
      ? 'website'
      : impacts.has('content')
        ? 'content'
        : 'repository';
  if (
    activateRepository &&
    proposedLane === 'repository' &&
    controlFlag === false &&
    status === 'complete'
  )
    repositoryObligations(obligations, reasons, base, candidate);

  return {
    analysis: {
      status,
      impacts: [...impacts].sort(),
      control: controlFlag,
      proposedLane,
      reasons,
      unresolved,
    },
    obligations: obligations.sort((a, b) => compare(a.id, b.id)),
  };
}

// Issue 221 output route. Equal public output can waive staging only when no
// rights, publishing controller or hosted oracle input changed.
const repositoryWorkflows = new Set([
  '.github/workflows/issue-acceptance.yml',
  '.github/workflows/navigation.yml',
  '.github/workflows/delivery-observation.yml',
  '.github/workflows/dev-environment.yml',
]);
const protectedOutputInputs = Object.freeze({
  rights: [
    'site/rights.json',
    'site/retained/**',
    'site/publications/**',
    'site/publication-evidence/**',
    'site/output-lock.json',
    'LICENSE*',
    'LICENSING.md',
    'NOTICE*',
  ],
  controller: [
    '.github/workflows/site-color-review.yml',
    '.github/workflows/site-staging*.yml',
    '.github/workflows/site-production.yml',
    '.github/workflows/site-release-*.yml',
    '.github/workflows/site-pages-migration.yml',
    '.github/workflows/browser-archives.yml',
    '.github/actions/**',
    'tools/staging/**',
    'tools/release/**',
    'tools/pages/**',
    // Staging edition inputs: the edition embeds commit identity, so its
    // bytes cannot be compared and its inputs are protected instead.
    'site/effects/**',
    'tools/site/effects.cjs',
    // Issue 221 iteration 2: staging and production edition inputs applied after
    // the compared build, so the digest never sees them.
    'tools/site/edition*.cjs',
    'tools/site/analytics.cjs',
    'tools/site/social-image.cjs',
    'tools/site/snapshot.cjs',
    'site/content/production-social.json',
  ],
  // Fail closed: every quality tool is a hosted-oracle input unless it is
  // listed in repositoryQualityTools (routing, admission, formatting).
  oracle: [
    'tools/quality/**',
    'tools/run_repository_tests.py',
    // Hosted review oracles that controller workflows run outside tools/quality.
    'tools/capture_site_review.cjs',
    'tools/check_site_contrast.cjs',
    'tools/build_site_contact_sheets.py',
    'tools/compact_site_recordings.cjs',
  ],
});
const repositoryQualityTools = [
  'tools/quality/README.md',
  'tools/quality/delivery-*.cjs',
  'tools/quality/output-digest.cjs',
  'tools/quality/format.cjs',
  'tools/quality/format-scope.json',
  'tools/quality/format-parity*',
  'tools/quality/prettier.config.json',
  'tools/quality/eslint.config.cjs',
  'tools/quality/test-profiles.json',
];
const hostedRowProfiles = ['preview', 'staging', 'production'];
const hostedSourceProfiles = ['staging', 'production'];
function hostedRows(registry) {
  return new Map(
    (registry?.tests || [])
      .filter((row) => row.profiles?.some((name) => hostedRowProfiles.includes(name)))
      .map((row) => [row.path, row])
  );
}
// Registry members of the hosted oracle: changed hosted rows protect both the
// registry and the test file each row names.
function hostedRegistryChanges(before, after) {
  const changed = new Set();
  const pick = (registry) => ({
    hosted: registry?.hosted_profiles ?? null,
    source: hostedSourceProfiles.map((name) => registry?.source_profiles?.[name] ?? null),
  });
  if (!isDeepStrictEqual(pick(before), pick(after))) changed.add(registryPath);
  const old = hostedRows(before),
    next = hostedRows(after);
  for (const file of new Set([...old.keys(), ...next.keys()]))
    if (!isDeepStrictEqual(old.get(file), next.get(file))) {
      changed.add(registryPath);
      changed.add(file);
    }
  return changed;
}
// Test-side inputs of hosted rows (fixtures, helpers) are hosted-oracle inputs.
function hostedTestInputs(registry) {
  return [...hostedRows(registry).values()].flatMap((row) =>
    (row.inputs || []).filter((item) => item.startsWith('tests/'))
  );
}
function protectedOutputPath(file, sources) {
  for (const [group, patterns] of Object.entries(protectedOutputInputs))
    if (
      patterns.some((item) => matches(file, item)) &&
      !(group === 'oracle' && repositoryQualityTools.some((item) => matches(file, item)))
    )
      return group;
  for (const side of [sources.base, sources.candidate])
    if (hostedTestInputs(side?.registry).some((item) => matches(file, item))) return 'oracle';
  for (const side of [sources.base, sources.candidate])
    if (side?.rights?.has(file) && !side.repositoryNotices?.has(file)) return 'rights';
  if (
    hostedRows(sources.base?.registry).has(file) ||
    hostedRows(sources.candidate?.registry).has(file)
  )
    return 'oracle';
  return null;
}
function unknownOutputPath(record) {
  if (
    [record.oldMode, record.newMode]
      .filter(Boolean)
      .some((mode) => !['100644', '100755'].includes(mode))
  )
    return true;
  return [record.oldPath, record.newPath].some(
    (file) =>
      file &&
      /^\.github\/workflows\/[^/]+\.ya?ml$/.test(file) &&
      !repositoryWorkflows.has(file) &&
      !protectedOutputInputs.controller.some((item) => matches(file, item))
  );
}
// Rows apply in order; the first match wins (issue 221 AC01 table).
function outputRoute(records, sources, output) {
  const paths = [...new Set(records.flatMap((row) => [row.oldPath, row.newPath]).filter(Boolean))];
  const result = (row, route, waived, reason, extra = {}) => ({
    row,
    route,
    waived,
    reason,
    digests: output ? { base: output.base.digest, head: output.head.digest } : null,
    ...extra,
  });
  const unknown = records.filter(unknownOutputPath).map((row) => row.newPath || row.oldPath);
  if (unknown.length)
    return result(1, 'website', false, 'Unknown path fails closed.', { paths: unknown });
  if (!output || output.status !== 'equal')
    return result(
      2,
      'selector',
      false,
      output ? 'Public output ' + output.status + '.' : 'No output comparison.'
    );
  const protectedPaths = paths
    .map((file) => [file, protectedOutputPath(file, sources)])
    .filter(([, group]) => group);
  const registry = paths.includes(registryPath)
    ? [...hostedRegistryChanges(sources.base.registry, sources.candidate.registry)]
    : [];
  if (protectedPaths.length || registry.length)
    return result(3, 'selector', false, 'A protected output input changed.', {
      paths: [...new Set([...protectedPaths.map(([file]) => file), ...registry])].sort(compare),
    });
  if (paths.some((file) => file.startsWith('site/')))
    return result(
      4,
      'selector',
      true,
      'Equal public output; site source changed without protected inputs.'
    );
  return result(5, 'repository', true, 'Equal public output; no site or protected input changed.');
}
function waiveHostedObligations(obligations, route) {
  for (const row of obligations)
    if (['H-PREVIEW', 'H', 'H-PREFLIGHT', 'H-SOURCE'].includes(row.id)) {
      row.required = false;
      row.inapplicable = outputReason(route);
    }
}
function outputReason(route) {
  return (
    'Equal public output at base ' +
    route.digests.base +
    ' and head ' +
    route.digests.head +
    ' (issue 221 row ' +
    route.row +
    ').'
  );
}

module.exports = {
  registryPath,
  policyPath,
  matches,
  provenance,
  repositoryNotices,
  classify,
  control,
  selected,
  validateRegistry,
  analyze,
  contentSelection,
  technicalSelection,
  repositoryObligations,
  riIdentityCompatible,
  protectedOutputInputs,
  repositoryWorkflows,
  protectedOutputPath,
  hostedRegistryChanges,
  outputRoute,
  outputReason,
  waiveHostedObligations,
};
