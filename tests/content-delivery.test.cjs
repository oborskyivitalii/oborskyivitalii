'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const content = require('../tools/quality/content-gate.cjs');
const stage = require('../tools/quality/staging-gate.cjs');
const fixture = require('./fixtures/staging-evidence.cjs');
const controller = require('../tools/release/controller.cjs');
const source = require('../tools/quality/source-tests.cjs');
const root = require('node:path').resolve(__dirname, '..');

test('production generation copies identical staged raw bytes and rejects dirty, moved, corrupt and overlapping inputs', (t) => {
  const fs = require('node:fs'),
    path = require('node:path'),
    os = require('node:os');
  const cp = require('node:child_process');
  const artifact = require('../tools/quality/artifact.cjs');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'staged-generation-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const directory = path.join(temp, 'staged');
  fs.mkdirSync(directory);
  const output = path.join(directory, 'public');
  fs.cpSync(path.join(root, 'docs'), output, { recursive: true });
  const source = (ref) =>
    cp.execFileSync('git', ['rev-parse', ref], { cwd: root, encoding: 'utf8' }).trim();
  const record = {
    schema: 1,
    syntheticFixture: true,
    sourceDirty: false,
    sourceCommit: source('HEAD'),
    sourceTree: source('HEAD^{tree}'),
    candidateCommit: source('HEAD'),
    articleCandidates: [],
    generation: artifact.storeGeneration(
      directory,
      output,
      fs.readFileSync(path.join(root, 'site/output-lock.json'))
    ),
    ...artifact.manifest(output),
  };
  record.components = require('../tools/site/snapshot.cjs').verify(output, record);
  const file = path.join(directory, 'artifact.json');
  fs.writeFileSync(file, JSON.stringify(record));
  require('../tools/staging/color.cjs').build(directory);
  const staged = require('../tools/staging/edition.cjs').build(directory);
  const result = artifact.stagedGeneration(path.join(temp, 'production'), directory, []);
  assert.deepEqual(result.generation, staged.generation);
  assert.deepEqual(
    artifact.manifest(path.join(temp, 'production/public')),
    artifact.manifest(path.join(directory, 'generation/public'))
  );
  for (const change of [
    (value) => {
      value.sourceDirty = true;
    },
    (value) => {
      value.sourceTree = '0'.repeat(40);
    },
    (value) => {
      value.articleCandidates = ['unaccepted'];
    },
    (value) => {
      value.generation.outputLockSha256 = '0'.repeat(64);
    },
  ]) {
    const invalid = structuredClone(staged);
    change(invalid);
    fs.writeFileSync(file, JSON.stringify(invalid));
    assert.throws(() => artifact.stagedGeneration(path.join(temp, 'invalid'), directory, []));
  }
  fs.writeFileSync(file, JSON.stringify(staged));
  assert.throws(() => artifact.stagedGeneration(directory, directory, []), /separate/);
  fs.appendFileSync(path.join(directory, 'generation/public/navigation.js'), '\n');
  assert.throws(
    () => artifact.stagedGeneration(path.join(temp, 'corrupt'), directory, []),
    /baseline bytes/
  );
});

test('content/media observations preserve a nested Pages base and reject path escapes', () => {
  const { resourceURL } = require('../tools/quality/content-browser.cjs');
  assert.equal(
    resourceURL('https://example.invalid/author', 'articles/example.html'),
    'https://example.invalid/author/articles/example.html'
  );
  assert.equal(
    resourceURL('https://example.invalid/author/', 'article-media/hash/image.png'),
    'https://example.invalid/author/article-media/hash/image.png'
  );
  for (const file of [
    '../outside.png',
    '/outside.png',
    'https://other.invalid/file',
    'article-media/%2e%2e/file',
  ])
    assert.throws(() => resourceURL('https://example.invalid/author', file));
});

test('workflow selection can read accepted checks and feeds economical admission through the shared protected publisher', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const yaml = require('../tools/quality/common.cjs').toolRequire('yaml');
  const workflow = (name) =>
    yaml.parse(fs.readFileSync(path.join(root, '.github/workflows', name), 'utf8'));
  const review = workflow('site-color-review.yml');
  for (const permission of ['contents', 'actions', 'checks', 'pull-requests'])
    assert.equal(review.jobs.candidate.permissions[permission], 'read');
  const selector = review.jobs.candidate.steps.find((step) => step.id === 'content_baseline');
  assert.match(selector.with.script, /selectAccepted/);
  assert.ok(
    !selector.if.includes("mode == 'preview'"),
    'accepted content is available to owner staging'
  );
  const checks = workflow('site-release-checks.yml');
  const stagingRun = checks.jobs.staging.steps.map((step) => step.run || '').join('\n');
  assert.match(stagingRun, /content-browser\.cjs/);
  assert.match(stagingRun, /staging-regression\.cjs/);
  const candidate = workflow('site-release-candidate.yml');
  const buildRun = candidate.jobs.build.steps.map((step) => step.run || '').join('\n');
  assert.match(buildRun, /--accepted-generation quality-reports\/staging\/public/);
  assert.match(buildRun, /staging-policy\.cjs bind[^\n]+publication-base\.json/);
  // Issue 221 AC05: manual runs hold the publication group for the whole run; an
  // automatic run takes the same group only in its publish job, after the Approve.
  const production = workflow('site-production.yml');
  assert.equal(
    production.concurrency.group,
    "${{ github.event_name == 'workflow_run' && format('site-production-auto-run-{0}', github.run_id) || 'author-pages-publication' }}"
  );
  assert.equal(production.concurrency['cancel-in-progress'], false);
  assert.equal(
    production.jobs.publish.concurrency.group,
    "${{ github.event_name == 'workflow_run' && 'author-pages-publication' || format('site-production-publish-{0}', github.run_id) }}"
  );
  assert.equal(production.jobs.publish.concurrency['cancel-in-progress'], false);
  // A skipped auto-plan must not skip the owner's publish or recover jobs.
  assert.equal(production.jobs.authorization.needs, 'auto-plan');
  assert.match(production.jobs.authorization.if, /^always\(\) && /);
  // The automatic route re-verifies the record attestation with gh after the Approve.
  assert.equal(production.jobs.authorization.permissions.attestations, 'read');
  const request = production.jobs.authorization.steps.find((step) => step.id === 'request');
  assert.equal(request.env.GH_TOKEN, '${{ github.token }}');
  for (const job of ['publish', 'recovery'])
    assert.match(
      production.jobs[job].if,
      /^always\(\) && needs\.authorization\.result == 'success' && /
    );
});

test('platform staging aggregates source failures before blocking deployable packaging', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const yaml = require('../tools/quality/common.cjs').toolRequire('yaml');
  const vm = require('node:vm');
  const workflow = yaml.parse(
    fs.readFileSync(path.join(__dirname, '../.github/workflows/site-color-review.yml'), 'utf8')
  );
  const { build, publish, candidate, 'staging-source-shard': shards } = workflow.jobs;
  assert.deepEqual(shards.strategy.matrix.shard, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(shards.strategy['fail-fast'], false);
  assert.match(shards.if, /needs\.candidate\.outputs\.preflight == 'staging'/);
  assert.match(shards.if, /needs\.candidate\.result == 'failure'/);
  assert.ok(build.needs.includes('staging-source-shard'));
  assert.ok(publish.needs.includes('build'));
  const upload = candidate.steps.find((step) => step.id === 'candidate-upload');
  assert.equal(upload.with.path, 'color-artifact/');
  const download = build.steps.find((step) => step.with?.pattern?.startsWith('site-source-shard-'));
  assert.match(download.with.pattern, /github\.run_id.*github\.run_attempt/);
  assert.equal(download['continue-on-error'], true);
  const guard = build.steps.findIndex((step) => step.env?.STAGING_SOURCE_RESULT);
  const preflight = build.steps.findIndex((step) => step.env?.SITE_STAGING_SOURCE_SHARDS);
  const uploadPublic = build.steps.findIndex((step) => step.id === 'public');
  assert.ok(preflight >= 0 && preflight < guard && guard < uploadPublic);
  assert.equal(build.steps[guard].if, "needs.candidate.outputs.preflight == 'staging'");
  assert.match(build.steps[guard].env.STAGING_SOURCE_RESULT, /needs\.staging-source-shard\.result/);
  assert.match(
    build.steps[guard].env.STAGING_SOURCE_DOWNLOAD,
    /steps\.staging-source-download\.outcome/
  );
  for (const [matrix, download, status] of [
    ['success', 'success', 0],
    ['success', 'failure', 1],
    ['failure', 'success', 1],
    ['skipped', 'skipped', 1],
  ]) {
    const result = require('node:child_process').spawnSync(
      'bash',
      ['-e', '-c', build.steps[guard].run],
      { env: { ...process.env, STAGING_SOURCE_RESULT: matrix, STAGING_SOURCE_DOWNLOAD: download } }
    );
    assert.equal(result.status, status);
  }
  const authenticate = build.steps.findIndex((step) => step.env?.CANDIDATE_VERIFIED);
  assert.ok(preflight < authenticate && authenticate < uploadPublic);
  assert.match(build.steps[preflight].env.PREFLIGHT_CANDIDATE, /unavailable-artifact/);
  for (const [mode, evidence, candidateResult, cancelled, allowed] of [
    ['staging', 'false', 'success', false, true],
    ['staging', 'false', 'failure', false, true],
    ['staging', 'false', 'skipped', false, false],
    ['staging', 'false', 'success', true, false],
    ['preview', 'false', 'success', false, true],
    ['preview', 'false', 'failure', false, false],
    ['preview', 'true', 'failure', false, true],
  ]) {
    const actual = vm.runInNewContext(
      build.if,
      {
        always: () => true,
        cancelled: () => cancelled,
        needs: {
          candidate: { result: candidateResult },
          target: { outputs: { mode, evidence } },
        },
      },
      { timeout: 100 }
    );
    assert.equal(actual, allowed, JSON.stringify({ mode, evidence, candidateResult, cancelled }));
  }
});

test('platform staging preflight cannot package an older source without the native aggregate', (t) => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { createHash } = require('node:crypto');
  const { spawnSync } = require('node:child_process');
  const yaml = require('../tools/quality/common.cjs').toolRequire('yaml');
  const workflow = yaml.parse(
    fs.readFileSync(path.join(root, '.github/workflows/site-color-review.yml'), 'utf8')
  );
  const steps = workflow.jobs.build.steps;
  const proof = steps.findIndex((step) =>
    step.run?.includes('prepublication-source-tests-shards.json')
  );
  assert.ok(proof >= 0 && proof < steps.findIndex((step) => step.id === 'public'));
  assert.equal(steps[proof].if, "needs.candidate.outputs.preflight == 'staging'");
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'staging-aggregate-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const reports = path.join(cwd, 'quality-reports');
  fs.mkdirSync(reports);
  const name = 'prepublication-source-tests-shards.json';
  const commit = 'a'.repeat(40);
  const tree = 'b'.repeat(40);
  const execution = { runId: '31', attempt: '2' };
  const bytes = JSON.stringify({
    mode: 'eight-bounded-shards',
    profile: 'staging',
    pass: true,
    source: { sourceCommit: commit, sourceTree: tree },
  });
  const files = { [name]: createHash('sha256').update(bytes).digest('hex') };
  const record = {
    execution,
    files,
    sourceTree: tree,
    checks: [{ id: 'source-tests', pass: true }],
  };
  const write = (report) =>
    fs.writeFileSync(path.join(reports, 'prepublication.json'), JSON.stringify(report));
  const result = () =>
    spawnSync('bash', ['-e', '-c', steps[proof].run], {
      cwd,
      env: {
        ...process.env,
        GITHUB_RUN_ID: '31',
        GITHUB_RUN_ATTEMPT: '2',
        SITE_CANDIDATE_SHA: commit,
      },
    });
  write({ ...record, files: {} });
  assert.equal(result().status, 1, 'legacy preflight report without a shard aggregate');
  fs.writeFileSync(path.join(reports, name), bytes);
  write(record);
  assert.equal(result().status, 0);
  write({ ...record, execution: { ...execution, attempt: '1' } });
  assert.equal(result().status, 1, 'cross-attempt preflight');
  write(record);
  fs.appendFileSync(path.join(reports, name), '\n');
  assert.equal(result().status, 1, 'aggregate changed after preflight');
});

const candidate = fixture.contentFixture;

test('ordinary content preview installs locked source dependencies after selection and before execution', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const yaml = require('../tools/quality/common.cjs').toolRequire('yaml');
  const review = yaml.parse(
    fs.readFileSync(path.join(root, '.github/workflows/site-color-review.yml'), 'utf8')
  );
  const steps = review.jobs.candidate.steps;
  const selector = steps.findIndex((step) => step.id === 'content_baseline');
  const install = steps.findIndex(
    (step) => step.name === 'Install locked content-source tools for an ordinary preview'
  );
  const execute = steps.findIndex((step) =>
    (step.run || '').includes('source-tests.cjs --profile content')
  );
  assert.ok(selector >= 0 && selector < install && install < execute);
  assert.equal(steps[install].run, 'npm ci --prefix tools/quality/toolchain --ignore-scripts');
  for (const [mode, evidence, selected, expected] of [
    ['preview', 'false', 'content', true],
    ['preview', 'true', 'content', false],
    ['staging', 'false', 'content', false],
    ['preview', 'false', 'platform', false],
    ['preview', 'false', '', false],
  ]) {
    const actual = vm.runInNewContext(
      steps[install].if,
      {
        needs: { target: { outputs: { mode, evidence } } },
        steps: { content_baseline: { outputs: { mode: selected } } },
      },
      { timeout: 100 }
    );
    assert.equal(actual, expected, JSON.stringify({ mode, evidence, selected }));
  }
});

test('distinct content gate inherits accepted platform and requires every affected desktop/mobile native document', (t) => {
  const f = candidate();
  const gate = stage.aggregate(f);
  assert.equal(gate.kind, 'content-staging-gate');
  assert.equal(gate.coverage.performanceRerun, false);
  assert.equal(gate.coverage.contentRows, 8);
  assert.equal(stage.validateGate(f.manifest, gate, f.hostedURL), true);

  // Exercise module initialization and on-disk discovery through the real CLI.
  // Reports remain controlled fixtures, not claimed browser/scanner observations.
  const fs = require('node:fs'),
    path = require('node:path'),
    cp = require('node:child_process');
  const artifact = require('../tools/quality/artifact.cjs');
  const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'content-gate-cli-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const output = path.join(directory, 'public');
  fs.cpSync(path.join(root, 'docs'), output, { recursive: true });
  const ref = (name) =>
    cp.execFileSync('git', ['rev-parse', name], { cwd: root, encoding: 'utf8' }).trim();
  Object.assign(f.manifest, artifact.manifest(output), {
    sourceCommit: ref('HEAD'),
    sourceTree: ref('HEAD^{tree}'),
    candidateCommit: ref('HEAD'),
  });
  delete f.manifest.components;
  f.manifest.components = require('../tools/site/snapshot.cjs').verify(output, f.manifest);
  f.manifest.contentRelease.engine = f.manifest.components.engine;
  const history = f.manifest.contentRelease.admission.history;
  history.candidate = f.manifest.sourceCommit;
  history.commits[0].commit = f.manifest.sourceCommit;
  const record = { ...history };
  delete record.digest;
  const identity = require('../tools/quality/delivery-json.cjs');
  history.digest = identity.digest(identity.canonical(record));
  f.sizes = artifact.checkSize(output);
  for (const report of f.reports) {
    for (const key of ['sourceCommit', 'sourceTree', 'candidateCommit', 'artifactDigest'])
      report[key] = f.manifest[key];
    report.variant = require('../tools/quality/common.cjs').variant(f.manifest);
    if (report.kind === 'hosted')
      report.rows = Object.entries(f.manifest.files)
        .filter(([file]) => file !== '.nojekyll')
        .map(([file, info]) => ({
          file,
          status: 200,
          sha256: info.sha256,
          url: f.hostedURL + '/' + file,
          mime: require('../tools/quality/serve.cjs').canonicalType(file),
        }));
    if (report.kind === 'content-functional') {
      report.articles = require('./fixtures/article-flight.cjs').currentJourney(
        f.manifest.components.articles || {},
        f.manifest.components.engine,
        f.hostedURL
      );
      // Controlled fixture records match the actual selected media inventory;
      // these are not claimed browser observations.
      report.media = require('../tools/site/articles.cjs')
        .select(root, [], require('../tools/site/build.cjs').catalog(root))
        .flatMap((article) => article.assets)
        .filter((asset) => /^image\//.test(asset.mime))
        .map((asset) => ({
          file: asset.url,
          status: 200,
          pass: true,
          sha256: f.manifest.files[asset.url].sha256,
          width: asset.width,
          height: asset.height,
        }));
      for (const row of report.rows) {
        row.sha256 = f.manifest.files[row.file].sha256;
        if (
          row.file === 'writing.html' &&
          row.mode === 'normal' &&
          f.manifest.files['publication-index.json']
        )
          row.tagFilter = true;
      }
    }
  }
  const write = (file, data) => fs.writeFileSync(path.join(directory, file), JSON.stringify(data));
  write('artifact.json', f.manifest);
  write('sizes.json', f.sizes);
  fs.mkdirSync(path.join(directory, 'reports/nested'), { recursive: true });
  for (const report of f.reports) write('reports/nested/' + report.kind + '.json', report);
  const run = () =>
    cp.spawnSync(process.execPath, [path.join(root, 'tools/quality/staging-gate.cjs'), directory], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30000,
      env: {
        ...process.env,
        SITE_CANDIDATE_SHA: f.manifest.sourceCommit,
        SITE_TEST_BASE_URL: f.hostedURL,
        SITE_TEST_PROFILE: 'staging',
        SITE_SOURCE_CHECKS_OUTCOME: 'success',
        SITE_JOB_RESULTS: JSON.stringify(f.jobs),
        SITE_EXPECTED_PUBLIC_DIGEST: f.manifest.artifactDigest,
      },
    });
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const emitted = JSON.parse(fs.readFileSync(path.join(directory, 'release-manifest.json')));
  assert.equal(stage.validateGate(f.manifest, emitted, f.hostedURL), true);
  assert.deepEqual(emitted.checkedReports, stage.aggregate(f).checkedReports);
  fs.unlinkSync(path.join(directory, 'reports/nested/content-functional.json'));
  const refused = run();
  assert.equal(refused.status, 1, refused.stderr);
  assert.match(refused.stderr, /content reports/);
  const failed = JSON.parse(fs.readFileSync(path.join(directory, 'release-manifest.json')));
  assert.equal(failed.pass, false);
  for (const key of ['fullGate', 'productionEligible', 'deploymentAuthorized'])
    assert.equal(failed[key], false);
});

test('content admission rejects missing acceptance, runtime mismatch, omitted/no-JS/wrong-source/undecoded observations', () => {
  for (const change of [
    (f) => {
      delete f.manifest.contentRelease.admission;
    },
    (f) => {
      f.manifest.contentRelease.admission.authentication.pass = false;
    },
    (f) => {
      f.manifest.contentRelease.engine = '0'.repeat(64);
    },
    (f) => {
      f.manifest.contentRelease.builtRoutes.push('research');
    },
    (f) => {
      f.reports.at(-1).rows.pop();
    },
    (f) => {
      f.reports.at(-1).rows[0].sha256 = '0'.repeat(64);
    },
    (f) => {
      f.reports.at(-1).rows[0].imagesDecoded = false;
    },
    (f) => {
      f.reports.at(-1).rows[0].errors.push('decode error');
    },
    (f) => {
      f.sourceChecks = 'skipped';
    },
    (f) => {
      f.jobs.staging.result = 'skipped';
    },
  ]) {
    const f = candidate();
    change(f);
    assert.throws(() => stage.aggregate(f));
  }
});

test('event insertion/edit, article/tag and local media select economical routes; global/compiler/mixed changes do not', () => {
  const registry = source.loadRegistry(root);
  for (const file of [
    'site/content/events.json',
    'site/content/pages/talks/talks.json',
    'site/publications/example/manuscript.en.md',
    'site/content/article-tags.json',
  ])
    assert.equal(source.classifyContent(registry, [file]).lane, 'content');
  assert.equal(
    source.classifyContent(registry, ['site/assets/publications/example/figure.png']).lane,
    'media'
  );
  for (const file of [
    'site/assets/favicon.svg',
    'tools/site/article-media.cjs',
    'site/templates/components/event.html',
    '.github/workflows/site-production.yml',
    'unknown.json',
  ])
    assert.equal(
      source.classifyContent(registry, ['site/content/events.json', file]).lane,
      'platform'
    );
});

test('serialized publication rejects a candidate that lost its main or accepted composition lease', () => {
  const current = {
    tag: 'prod-2026-10-19.1',
    sourceCommit: 'a'.repeat(40),
    publicDigest: 'b'.repeat(64),
  };
  const record = { sourceCommit: 'c'.repeat(40) };
  const gate = { publicationBase: current };
  assert.equal(controller.currentCandidate(record, record.sourceCommit, gate, current), true);
  assert.throws(() => controller.currentCandidate(record, 'd'.repeat(40), gate, current), /stale/);
  assert.throws(
    () =>
      controller.currentCandidate(record, record.sourceCommit, gate, {
        ...current,
        publicDigest: 'e'.repeat(64),
      }),
    /composition moved/
  );
  assert.throws(
    () =>
      controller.currentCandidate(
        record,
        record.sourceCommit,
        { staging: { gate: { kind: 'content-staging-gate' } } },
        current
      ),
    /predecessor/
  );
});

test('decoded media coverage is exact and rejects failed decode, substituted bytes and excessive dimensions', () => {
  const f = candidate();
  const file = 'article-media/' + 'a'.repeat(64) + '/image.png';
  f.manifest.components.articles['example:en'] = { assets: [file] };
  f.manifest.files[file] = { sha256: 'a'.repeat(64), raw: 100, gzip: 80 };
  const report = f.reports.at(-1);
  report.media = [
    { file, status: 200, sha256: 'a'.repeat(64), width: 640, height: 480, pass: true },
  ];
  assert.equal(content.validateDocuments(report, f.manifest).decodedMedia, 1);
  for (const change of [
    (value) => value.media.pop(),
    (value) => {
      value.media[0].pass = false;
    },
    (value) => {
      value.media[0].sha256 = 'b'.repeat(64);
    },
    (value) => {
      value.media[0].width = 0;
    },
    (value) => {
      value.media[0].height = 8001;
    },
    (value) => {
      value.media[0].width = 8000;
      value.media[0].height = 8000;
    },
  ]) {
    const invalid = structuredClone(report);
    change(invalid);
    assert.throws(() => content.validateDocuments(invalid, f.manifest));
  }
});
