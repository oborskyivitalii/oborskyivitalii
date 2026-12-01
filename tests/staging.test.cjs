'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  cp = require('node:child_process');
const artifact = require('../tools/quality/artifact.cjs'),
  staging = require('../tools/staging/package.cjs');
const hosted = require('../tools/staging/hosted.cjs');
const state = require('../tools/staging/state.cjs');
const snapshot = require('../tools/site/snapshot.cjs');
test('hosted archive reset follows catalog cardinality and still rejects missing rendered records', async () => {
  function browserFixture(observedCount) {
    const fields = { '#archive-topic': 'systems', '#archive-language': 'uk' };
    return {
      goto: async () => {},
      reload: async () => {},
      goBack: async () => {
        fields['#archive-language'] = 'uk';
      },
      goForward: async () => {
        fields['#archive-language'] = 'en';
      },
      locator: (selector) => ({
        inputValue: async () => fields[selector],
        selectOption: async (value) => {
          fields[selector] = value;
        },
        isVisible: async () => true,
        click: async () => {},
        count: async () => (selector === '#topic-systems' ? 1 : observedCount),
      }),
    };
  }
  for (const count of [2, 28, 31]) {
    const expected = {
      records: Object.fromEntries(Array.from({ length: count }, (_, i) => ['record-' + i, {}])),
    };
    const result = await hosted.archive(browserFixture(count), 'https://fixture.invalid', expected);
    assert.equal(result.primaryRecords, count);
    await assert.rejects(
      hosted.archive(browserFixture(count - 1), 'https://fixture.invalid', expected)
    );
  }
  await assert.rejects(
    hosted.archive(browserFixture(0), 'https://fixture.invalid', { records: {} })
  );
});
test('controlled HTTP model serves exact production robots and sitemap with their required MIME', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-production-mime-'));
  const files = {
    'robots.txt': ['text/plain', 'User-agent: *\nAllow: /\n'],
    'sitemap.xml': [
      'application/xml',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>\n',
    ],
  };
  let server;
  try {
    fs.writeFileSync(path.join(dir, '404.html'), '<h1>Not found</h1>');
    for (const [file, [, bytes]] of Object.entries(files))
      fs.writeFileSync(path.join(dir, file), bytes);
    const endpoint = await require('../tools/staging/selftest.cjs').start(dir);
    server = endpoint.server;
    for (const [file, [type, bytes]] of Object.entries(files)) {
      const response = await fetch(endpoint.url + '/' + file);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), type + '; charset=utf-8');
      assert.equal(await response.text(), bytes);
    }
    const missing = await fetch(endpoint.url + '/missing.txt');
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(await missing.text(), '<h1>Not found</h1>');
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
function copyHistoricalPublic(ref, directory) {
  const root = path.resolve(__dirname, '..');
  const files = cp
    .execFileSync('git', ['ls-tree', '-r', '--name-only', ref, 'docs'], {
      cwd: root,
      encoding: 'utf8',
    })
    .trim()
    .split('\n');
  assert.ok(files.length > 0 && files.every((file) => file.startsWith('docs/')));
  for (const file of files) {
    const target = path.join(directory, file.slice('docs/'.length));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(
      target,
      cp.execFileSync('git', ['show', ref + ':' + file], {
        cwd: root,
        maxBuffer: 4 * 1024 * 1024,
      })
    );
  }
}
function fixture(ref) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-staging-test-')),
    input = path.join(dir, 'input'),
    out = path.join(dir, 'package');
  fs.mkdirSync(input);
  if (ref) copyHistoricalPublic(ref, path.join(input, 'public'));
  else
    fs.cpSync(path.resolve(__dirname, '../docs'), path.join(input, 'public'), { recursive: true });
  const source = {
    schema: 1,
    sourceDirty: false,
    sourceCommit: 'a'.repeat(40),
    candidateCommit: 'a'.repeat(40),
    sourceTree: 'b'.repeat(40),
    ...artifact.manifest(path.join(input, 'public')),
  };
  source.components = snapshot.verify(path.join(input, 'public'), source);
  const gate = {
    schema: 1,
    kind: 'pr-gate',
    pass: true,
    ...source,
    jobs: {
      build: { result: 'success' },
      static: { result: 'success' },
      linux: { result: 'success' },
    },
    githubArtifact: { id: '123', uploadDigest: 'c'.repeat(64) },
  };
  fs.writeFileSync(path.join(input, 'artifact.json'), JSON.stringify(source));
  fs.mkdirSync(path.join(input, 'gate'));
  fs.writeFileSync(path.join(input, 'gate/release-manifest.json'), JSON.stringify(gate));
  return {
    dir,
    input,
    out,
    source,
    gate,
    expected: {
      sourceCommit: source.sourceCommit,
      publicDigest: source.artifactDigest,
      artifactId: '123',
      uploadDigest: 'c'.repeat(64),
    },
  };
}
// Synthetic legacy-declaration fixture exercises consumer compatibility only;
// current scene/browser behavior remains owned by the actual joint artifact.
function legacyFixture(ref) {
  const f = fixture(ref),
    publicDir = path.join(f.input, 'public'),
    revisionFile = path.join(publicDir, 'site-revision.json');
  const revision = JSON.parse(fs.readFileSync(revisionFile));
  delete revision.mediaFiles;
  for (const file of [
    'assets/writing-paradigm.svg',
    `media/${revision.assets}/writing-paradigm.svg`,
  ])
    fs.rmSync(path.join(publicDir, file));
  for (const file of [
    'space.js',
    `runtime/${revision.engine}/space.js`,
    'writing.html',
    revision.routes.writing.url,
  ]) {
    const target = path.join(publicDir, file);
    fs.writeFileSync(
      target,
      fs.readFileSync(target, 'utf8').replaceAll('writing-paradigm', 'legacy-fixture')
    );
  }
  revision.routes.writing.sha256 = artifact.digest(
    fs.readFileSync(path.join(publicDir, revision.routes.writing.url))
  );
  fs.writeFileSync(revisionFile, JSON.stringify(revision));
  const manifest = artifact.manifest(publicDir);
  const components = snapshot.verify(publicDir, manifest);
  Object.assign(f.source, manifest, { components });
  Object.assign(f.gate, manifest, { components });
  f.expected.publicDigest = manifest.artifactDigest;
  fs.writeFileSync(path.join(f.input, 'artifact.json'), JSON.stringify(f.source));
  fs.writeFileSync(path.join(f.input, 'gate/release-manifest.json'), JSON.stringify(f.gate));
  return f;
}
function formulaFixture(ref) {
  const f = fixture(ref),
    publicDir = path.join(f.input, 'public'),
    revisionFile = path.join(publicDir, 'site-revision.json');
  const revision = JSON.parse(fs.readFileSync(revisionFile));
  revision.mediaFiles = [...snapshot.mediaFiles];
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1 1L9 9"/></svg>\n';
  for (const file of [
    'assets/writing-paradigm.svg',
    `media/${revision.assets}/writing-paradigm.svg`,
  ])
    fs.writeFileSync(path.join(publicDir, file), svg);
  fs.writeFileSync(revisionFile, JSON.stringify(revision));
  const manifest = artifact.manifest(publicDir);
  const components = snapshot.verify(publicDir, manifest);
  Object.assign(f.source, manifest, { components });
  Object.assign(f.gate, manifest, { components });
  f.expected.publicDigest = manifest.artifactDigest;
  fs.writeFileSync(path.join(f.input, 'artifact.json'), JSON.stringify(f.source));
  fs.writeFileSync(path.join(f.input, 'gate/release-manifest.json'), JSON.stringify(f.gate));
  return { ...f, publicDir, revision, revisionFile };
}
test('trusted controller admits the declared formula alias and immutable copy while retaining legacy staging and rollback packages', () => {
  for (const create of [fixture, legacyFixture, formulaFixture]) {
    const f = create();
    try {
      const record = staging.build(f.input, f.out, f.expected);
      assert.equal(staging.verify(f.out, record, f.expected), true);
    } finally {
      fs.rmSync(f.dir, { recursive: true, force: true });
    }
  }
});
test('formula media declarations, required copies and unknown inputs fail closed', () => {
  const f = formulaFixture();
  try {
    const withoutDeclaration = { ...f.revision };
    delete withoutDeclaration.mediaFiles;
    fs.writeFileSync(f.revisionFile, JSON.stringify(withoutDeclaration));
    assert.throws(
      () => snapshot.verify(f.publicDir, f.source),
      /requires current media declaration/
    );
    for (const mediaFiles of [
      snapshot.legacyMediaFiles,
      [...f.revision.mediaFiles, 'arbitrary.svg'],
      [...f.revision.mediaFiles].reverse(),
    ]) {
      fs.writeFileSync(f.revisionFile, JSON.stringify({ ...f.revision, mediaFiles }));
      assert.throws(
        () => snapshot.verify(f.publicDir, f.source),
        /finite current media declaration/
      );
    }
    fs.writeFileSync(f.revisionFile, JSON.stringify(f.revision));
    const missingAlias = { ...f.source, files: { ...f.source.files } };
    delete missingAlias.files['assets/writing-paradigm.svg'];
    assert.throws(
      () => snapshot.verify(f.publicDir, missingAlias),
      /missing public file assets\/writing-paradigm.svg/
    );
    const immutable = path.join(f.publicDir, `media/${f.revision.assets}/writing-paradigm.svg`),
      original = fs.readFileSync(immutable);
    fs.appendFileSync(immutable, '<!-- changed -->');
    assert.throws(() => snapshot.verify(f.publicDir, f.source), /immutable media differs/);
    fs.writeFileSync(immutable, original);
    fs.rmSync(immutable);
    assert.throws(() => snapshot.verify(f.publicDir, f.source), /ENOENT/);
    for (const name of ['assets/arbitrary.svg', `media/${f.revision.assets}/arbitrary.svg`])
      assert.throws(
        () => snapshot.inventory([...Object.keys(f.source.files), name]),
        /unexpected public input/
      );
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('controller package consumer rechecks formula media binding even when package manifests are internally consistent', () => {
  const f = formulaFixture();
  try {
    const record = staging.build(f.input, f.out, f.expected),
      publicDir = path.join(f.out, 'public'),
      revisionFile = path.join(publicDir, 'site-revision.json');
    const revision = { ...f.revision };
    delete revision.mediaFiles;
    fs.writeFileSync(revisionFile, JSON.stringify(revision));
    const actual = artifact.manifest(publicDir);
    record.files = actual.files;
    record.packageDigest = actual.artifactDigest;
    for (const name of Object.keys(record.source.files))
      record.source.files[name] = actual.files[name];
    assert.throws(
      () => staging.verify(f.out, record, f.expected),
      /requires current media declaration/
    );
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('staging adds only host policy, real 404 and revision; every tested public byte stays exact', () => {
  const f = fixture();
  try {
    const record = staging.build(f.input, f.out, f.expected);
    assert.equal(staging.verify(f.out, record, f.expected), true);
    assert.notEqual(record.packageDigest, f.source.artifactDigest);
    assert.match(staging.headers, /X-Robots-Tag: noindex, nofollow/);
    assert.match(staging.headers, /max-age=0/);
    assert.deepEqual(record.hostFiles, ['404.html', '_headers', '_staging/revision.json']);
    for (const file of staging.publicFiles)
      assert.deepEqual(
        fs.readFileSync(path.join(f.out, 'public', file)),
        fs.readFileSync(path.join(f.input, 'public', file))
      );
    assert.equal(
      fs.existsSync(path.join(f.out, 'public', '_redirects')),
      false,
      'no SPA catch-all'
    );
    assert.equal(fs.existsSync(path.join(f.out, 'public', 'review')), false);
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('default staging host generation and archived legacy verification preserve exact pinned-main bytes', () => {
  const baseline = 'cc115c4241197d59205934bdc18f209109d5ee87',
    root = path.resolve(__dirname, '..');
  for (const create of [fixture, legacyFixture, formulaFixture]) {
    const f = create(baseline);
    try {
      const previous = path.join(f.dir, 'previous'),
        oldOutput = path.join(f.dir, 'old-package'),
        explicitOutput = path.join(f.dir, 'explicit-legacy');
      for (const name of [
        'tools/staging/package.cjs',
        'tools/quality/artifact.cjs',
        'tools/quality/budgets.json',
        'tools/site/snapshot.cjs',
      ]) {
        const target = path.join(previous, name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(
          target,
          cp.execFileSync('git', ['show', baseline + ':' + name], { cwd: root })
        );
      }
      cp.execFileSync(
        process.execPath,
        [path.join(previous, 'tools/staging/package.cjs'), 'build', f.input, oldOutput],
        {
          env: {
            ...process.env,
            SITE_CANDIDATE_SHA: f.expected.sourceCommit,
            SITE_EXPECTED_PUBLIC_DIGEST: f.expected.publicDigest,
            SITE_ARTIFACT_ID: f.expected.artifactId,
            SITE_UPLOAD_DIGEST: f.expected.uploadDigest,
          },
          timeout: 30000,
          stdio: 'pipe',
        }
      );
      const oldRecord = JSON.parse(fs.readFileSync(path.join(oldOutput, 'staging-package.json'))),
        current = staging.build(f.input, f.out, f.expected);
      staging.build(f.input, explicitOutput, f.expected, {
        hostPolicy: staging.hostPolicies.legacy,
      });
      assert.equal(Object.hasOwn(current, 'hostPolicy'), false);
      assert.equal(
        staging.verify(oldOutput, oldRecord, f.expected),
        true,
        'historical package remains verifiable'
      );
      for (const directory of [f.out, explicitOutput]) {
        assert.deepEqual(
          fs.readFileSync(path.join(directory, 'staging-package.json')),
          fs.readFileSync(path.join(oldOutput, 'staging-package.json')),
          'entire default legacy record retains its original bytes and package digest'
        );
        assert.deepEqual(
          artifact.manifest(path.join(directory, 'public')),
          artifact.manifest(path.join(oldOutput, 'public'))
        );
        for (const name of Object.keys(oldRecord.files))
          assert.deepEqual(
            fs.readFileSync(path.join(directory, 'public', name)),
            fs.readFileSync(path.join(oldOutput, 'public', name)),
            'actual pinned-main legacy output byte: ' + name
          );
      }
    } finally {
      fs.rmSync(f.dir, { recursive: true, force: true });
    }
  }
});
function retainedSnapshotFixture() {
  const f = fixture(),
    publicDir = path.join(f.input, 'public'),
    revision = JSON.parse(fs.readFileSync(path.join(publicDir, 'site-revision.json'))),
    retained = 'snapshots/' + 'd'.repeat(64) + '/writing.html';
  // A declared retained payload shares the existing dependency closure. This
  // synthetic version tests finite host-policy coverage, not edition provenance.
  fs.mkdirSync(path.dirname(path.join(publicDir, retained)), { recursive: true });
  fs.copyFileSync(
    path.join(publicDir, revision.routes.writing.url),
    path.join(publicDir, retained)
  );
  const manifest = artifact.manifest(publicDir);
  const components = snapshot.verify(publicDir, manifest);
  Object.assign(f.source, manifest, { components });
  Object.assign(f.gate, manifest, { components });
  f.expected.publicDigest = manifest.artifactDigest;
  fs.writeFileSync(path.join(f.input, 'artifact.json'), JSON.stringify(f.source));
  fs.writeFileSync(path.join(f.input, 'gate/release-manifest.json'), JSON.stringify(f.gate));
  return { ...f, retained };
}
test('versioned snapshot proxy policy binds only admitted immutable HTML and preserves source bytes', () => {
  for (const create of [retainedSnapshotFixture, legacyFixture, formulaFixture]) {
    const f = create();
    try {
      const record = staging.build(f.input, f.out, f.expected, {
          hostPolicy: staging.hostPolicies.snapshotProxy,
        }),
        publicDir = path.join(f.out, 'public'),
        rules = fs.readFileSync(path.join(publicDir, '_redirects'), 'utf8'),
        revision = JSON.parse(fs.readFileSync(path.join(publicDir, 'site-revision.json'))),
        immutable = Object.keys(f.source.files)
          .filter((name) => name.startsWith('snapshots/'))
          .sort();
      assert.equal(record.hostPolicy, 'immutable-snapshot-proxy-v1');
      assert.equal(staging.verify(f.out, record, f.expected), true);
      assert.deepEqual(record.hostFiles, [
        '404.html',
        '_headers',
        '_redirects',
        '_staging/revision.json',
      ]);
      assert.deepEqual(record.source, f.source);
      assert.deepEqual(record.gate, f.gate);
      assert.notEqual(
        record.packageDigest,
        f.source.artifactDigest,
        'hosting additions have their own identity'
      );
      const lines = rules.trimEnd().split('\n');
      assert.equal(lines.length, immutable.length);
      assert.deepEqual(lines, [...lines].sort(), 'rule order is deterministic');
      assert.equal(rules, lines.join('\n') + '\n', 'one canonical final newline');
      assert.ok(
        lines.includes(
          '/' +
            revision.routes.writing.url +
            ' /' +
            revision.routes.writing.url.slice(0, -5) +
            ' 200'
        )
      );
      assert.ok(
        lines.includes(
          '/' +
            revision.routes.index.url +
            ' /' +
            path.posix.dirname(revision.routes.index.url) +
            '/ 200'
        )
      );
      if (f.retained)
        assert.ok(
          lines.includes('/' + f.retained + ' /' + f.retained.slice(0, -5) + ' 200'),
          'retained declared snapshots receive exact rules too'
        );
      for (const [index, line] of lines.entries()) {
        const [from, to, status, ...extra] = line.split(' ');
        assert.equal(from, '/' + immutable[index]);
        assert.equal(status, '200');
        assert.deepEqual(extra, []);
        assert.ok(to.startsWith('/snapshots/') && !/[\s*?#]/.test(to));
        assert.equal(to, from.endsWith('/index.html') ? from.slice(0, -10) : from.slice(0, -5));
      }
      for (const name of Object.keys(f.source.files)) {
        assert.deepEqual(record.files[name], f.source.files[name]);
        assert.deepEqual(
          fs.readFileSync(path.join(publicDir, name)),
          fs.readFileSync(path.join(f.input, 'public', name)),
          'no tested source byte is rewritten'
        );
      }
      for (const [name, bytes] of Object.entries(staging.additions(f.source)))
        assert.equal(
          fs.readFileSync(path.join(publicDir, name), 'utf8'),
          bytes,
          'legacy headers, 404 and revision bytes stay exact'
        );
    } finally {
      fs.rmSync(f.dir, { recursive: true, force: true });
    }
  }
});
test('snapshot proxy policy rejects missing flags, mutated rules and inconsistent source or package records', () => {
  const f = retainedSnapshotFixture();
  try {
    const record = staging.build(f.input, f.out, f.expected, {
        hostPolicy: staging.hostPolicies.snapshotProxy,
      }),
      publicDir = path.join(f.out, 'public'),
      rulesFile = path.join(publicDir, '_redirects'),
      original = fs.readFileSync(rulesFile, 'utf8'),
      lines = original.trimEnd().split('\n'),
      index = lines.find((line) => line.split(' ')[0].endsWith('/index.html')),
      writing = lines.find((line) => line.split(' ')[0].endsWith('/writing.html')),
      refresh = (candidate) => {
        const actual = artifact.manifest(publicDir);
        candidate.files = actual.files;
        candidate.packageDigest = actual.artifactDigest;
        return candidate;
      };
    for (const changed of [
      lines.slice(1).join('\n') + '\n',
      original + writing + '\n',
      [...lines].reverse().join('\n') + '\n',
      original.replace(/\n/g, '\r\n'),
      original.trimEnd(),
      original.replace(' 200', ' 301'),
      original.replace(writing, writing.split(' ')[0] + ' https://other.example/writing 200'),
      original.replace(writing, writing.split(' ')[0] + ' /writing.html 200'),
      original.replace(index, index.split(' ')[0] + ' ' + index.split(' ')[0] + ' 200'),
      original.replace(
        index,
        index.split(' ')[0] + ' ' + index.split(' ')[0].slice(0, -5) + ' 200'
      ),
      original.replace('/snapshots/', '/snapshots/*/'),
      original.replace('/snapshots/', '/snapshots/../'),
      original + '/writing.html /writing 200\n',
      original + '/* /index.html 200\n',
      original.replace('/' + f.retained, '/snapshots/' + 'f'.repeat(64) + '/writing.html'),
    ]) {
      assert.notEqual(changed, original, 'negative changes actual proxy bytes');
      fs.writeFileSync(rulesFile, changed);
      assert.throws(
        () => staging.verify(f.out, refresh(structuredClone(record)), f.expected),
        /host configuration changed _redirects/,
        'honest manifest rehash cannot authorize a rule amendment'
      );
      fs.writeFileSync(rulesFile, original);
    }
    for (const mutate of [
      (candidate) => delete candidate.hostPolicy,
      (candidate) => (candidate.hostPolicy = undefined),
      (candidate) => (candidate.hostPolicy = null),
      (candidate) => (candidate.hostPolicy = 'legacy'),
      (candidate) => (candidate.hostPolicy = 'immutable-snapshot-proxy-v2'),
      (candidate) =>
        (candidate.hostFiles = candidate.hostFiles.filter((name) => name !== '_redirects')),
      (candidate) => (candidate.packageDigest = 'f'.repeat(64)),
      (candidate) => (candidate.source.sourceCommit = 'f'.repeat(40)),
      (candidate) => (candidate.source.files['writing.html'].sha256 = 'f'.repeat(64)),
    ]) {
      const candidate = structuredClone(record);
      mutate(candidate);
      assert.throws(() => staging.verify(f.out, candidate, f.expected));
    }
    fs.rmSync(rulesFile);
    assert.throws(() => staging.verify(f.out, refresh(structuredClone(record)), f.expected));
    fs.writeFileSync(rulesFile, original);
    fs.writeFileSync(path.join(publicDir, '_worker.js'), 'export default {};\n');
    const extra = refresh(structuredClone(record));
    extra.hostFiles.push('_worker.js');
    assert.throws(() => staging.verify(f.out, extra, f.expected));
    fs.rmSync(path.join(publicDir, '_worker.js'));
    for (const options of [
      null,
      [],
      { hostPolicy: undefined },
      { hostPolicy: null },
      { hostPolicy: 'unknown' },
      { redirects: '/* /index.html 200' },
    ])
      assert.throws(() => staging.build(f.input, path.join(f.dir, 'invalid'), f.expected, options));
    for (const name of [
      'snapshots/' + 'f'.repeat(64) + '/unknown.html',
      'snapshots/' + 'f'.repeat(64) + '/writing.html\n/*',
      'snapshots/../writing.html',
      '_redirects',
    ])
      assert.throws(() =>
        staging.snapshotProxyRules({ ...f.source, files: { ...f.source.files, [name]: {} } })
      );
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('missing/failed/mismatched/stale gates and extra source inputs fail closed', () => {
  const f = fixture();
  try {
    for (const mutate of [
      (g) => (g.pass = false),
      (g) => (g.kind = 'release-manifest'),
      (g) => (g.jobs.linux.result = 'cancelled'),
      (g) => (g.sourceCommit = 'd'.repeat(40)),
      (g) => (g.githubArtifact.id = '456'),
    ]) {
      const g = structuredClone(f.gate);
      mutate(g);
      assert.throws(() => staging.sourceGate(f.source, g, f.expected));
    }
    assert.throws(() =>
      staging.sourceGate(f.source, f.gate, { ...f.expected, sourceCommit: 'e'.repeat(40) })
    );
    assert.throws(() => staging.sourceGate({ ...f.source, sourceDirty: true }, f.gate, f.expected));
    assert.throws(() =>
      staging.sourceGate(
        { ...f.source, files: { ...f.source.files, 'research-attachment.docx': {} } },
        f.gate,
        f.expected
      )
    );
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('tampering with HTML, host policy or package metadata is rejected without replacing files', () => {
  const f = fixture();
  try {
    const record = staging.build(f.input, f.out, f.expected),
      html = path.join(f.out, 'public', 'index.html'),
      original = fs.readFileSync(html);
    fs.appendFileSync(html, '<!-- mutation -->');
    assert.throws(() => staging.verify(f.out, record, f.expected));
    fs.writeFileSync(html, original);
    fs.writeFileSync(path.join(f.out, 'public', '_headers'), '/*\n  X-Robots-Tag: all\n');
    assert.throws(() => staging.verify(f.out, record, f.expected));
    assert.throws(() => staging.build(f.input, f.out, f.expected), 'existing output is not erased');
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('hosted origin and redirect boundary cannot crawl another site or the production apex', async () => {
  const project = 'unit-test-staging',
    base = 'https://preview.' + project + '.pages.dev';
  assert.equal(hosted.origin(base, project), base);
  assert.equal(
    hosted.origin('https://staging.' + project + '.pages.dev', project, true),
    'https://staging.' + project + '.pages.dev'
  );
  for (const url of [
    'http://preview.' + project + '.pages.dev',
    'https://' + project + '.pages.dev',
    'https://preview.other-project.pages.dev',
    'https://user:pass@preview.' + project + '.pages.dev',
    'https://preview.' + project + '.pages.dev/path',
  ])
    assert.throws(() => hosted.origin(url, project));
  await assert.rejects(
    () =>
      hosted.request(
        base + '/',
        base,
        async () =>
          new Response(null, { status: 302, headers: { location: 'https://example.org/' } })
      ),
    /left staging origin/
  );
  await assert.rejects(
    () =>
      hosted.request(
        base + '/',
        base,
        async () => new Response(null, { status: 302, headers: { location: '/' } })
      ),
    /Too many/
  );
});
test('mutable staging headers admit stronger no-store without admitting immutable or missing cache policy', () => {
  const headers = (cache) =>
    new Headers({
      'x-robots-tag': 'noindex, nofollow',
      'x-content-type-options': 'nosniff',
      'cache-control': cache,
    });
  for (const cache of ['no-cache, max-age=0, must-revalidate', 'no-store', 'private, NO-STORE'])
    assert.doesNotThrow(() => hosted.responseHeaders(headers(cache)));
  for (const cache of [
    '',
    'public, max-age=3600',
    'private, max-age=0',
    'x-no-store',
    'no-cache="x-robots-tag"',
    'no-store, immutable',
    'no-cache, IMMUTABLE',
  ])
    assert.throws(() => hosted.responseHeaders(headers(cache)));
  assert.doesNotThrow(() =>
    hosted.responseHeaders(headers('public, max-age=31536000, immutable'), true)
  );
  for (const cache of [
    'public, max-age=31536000, immutable, no-store',
    'public, max-age=31536000, immutable, no-cache',
    'no-store',
  ])
    assert.throws(() => hosted.responseHeaders(headers(cache), true));
});
function fetchFixture(f, options = {}) {
  return async (url) => {
    const u = new URL(url),
      headers = {
        'x-robots-tag': options.robots || 'noindex, nofollow',
        'cache-control': staging.policyHeaders(u.pathname.slice(1))['Cache-Control'],
        'x-content-type-options': 'nosniff',
      };
    if (
      u.pathname.endsWith('.html') &&
      !(options.proxySnapshots && u.pathname.startsWith('/snapshots/'))
    )
      return new Response(null, {
        status: 301,
        headers: { location: u.pathname.slice(0, -5) + (options.dropQuery ? '' : u.search) },
      });
    let file = u.pathname.slice(1) || 'index';
    if (!path.extname(file) && fs.existsSync(path.join(f.out, 'public', file + '.html')))
      file += '.html';
    const missing = !fs.existsSync(path.join(f.out, 'public', file));
    if (missing) file = options.spa ? 'index.html' : '404.html';
    if (missing && options.noStore404) headers['cache-control'] = 'no-store';
    const extensions = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'text/javascript',
      '.svg': 'image/svg+xml',
      '.webp': 'image/webp',
      '.png': 'image/png',
      '.pdf': 'application/pdf',
      '.jpg': 'image/jpeg',
      '.json': 'application/json',
    };
    headers['content-type'] = extensions[path.extname(file)];
    const bytes = fs.readFileSync(path.join(f.out, 'public', file));
    return new Response(
      (options.tamper && file === 'styles.css') ||
      (options.tamperSnapshot && file.startsWith('snapshots/'))
        ? Buffer.from('bad bytes')
        : bytes,
      { status: missing && !options.spa ? 404 : 200, headers }
    );
  };
}
test('real-HTTP smoke model checks every served byte, extensionless query redirects, noindex and actual 404', async () => {
  const f = fixture();
  try {
    const record = staging.build(f.input, f.out, f.expected),
      base = 'https://preview.unit-test-staging.pages.dev';
    const result = await hosted.httpSmoke(base, record, fetchFixture(f));
    assert.equal(result.actual404, true);
    assert.equal(result.queryRedirect, true);
    assert.equal(result.files.length, Object.keys(f.source.files).length);
    const observed = (match, mime) => async (url) => {
      const response = await fetchFixture(f)(url);
      if (response.status !== 301 && match(new URL(url))) {
        if (mime === null) response.headers.delete('content-type');
        else response.headers.set('content-type', mime);
      }
      return response;
    };
    for (const match of [
      (url) => url.pathname.endsWith('.jpg'),
      (url) => url.pathname.endsWith('.webp'),
      (url) => url.pathname === '/',
      (url) => url.search.includes('topic=systems'),
      (url) => url.pathname.includes('__staging_missing_'),
    ])
      for (const mime of [null, '', 'text/plain'])
        await assert.rejects(hosted.httpSmoke(base, record, observed(match, mime)), /Content-Type/);
    await assert.rejects(
      hosted.httpSmoke(
        base,
        record,
        observed((url) => url.pathname.endsWith('.jpg'), 'image/jpeg.evil')
      ),
      /Content-Type/
    );
    assert.equal(
      (
        await hosted.httpSmoke(
          base,
          record,
          observed((url) => url.pathname.endsWith('.js'), 'application/javascript; charset=UTF-8')
        )
      ).actual404,
      true
    );
    assert.equal(
      (await hosted.httpSmoke(base, record, fetchFixture(f, { noStore404: true }))).actual404,
      true
    );
    for (const options of [
      { robots: 'noindex' },
      { tamper: true },
      { dropQuery: true },
      { spa: true },
    ])
      await assert.rejects(() => hosted.httpSmoke(base, record, fetchFixture(f, options)));
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('selected snapshot proxy staging requires zero redirects and exact immutable response bodies', async () => {
  const f = fixture();
  try {
    const record = staging.build(f.input, f.out, f.expected, {
        hostPolicy: staging.hostPolicies.snapshotProxy,
      }),
      base = 'https://preview.unit-test-staging.pages.dev',
      result = await hosted.httpSmoke(base, record, fetchFixture(f, { proxySnapshots: true })),
      snapshots = result.files.filter((row) => row.file.startsWith('snapshots/'));
    assert.ok(snapshots.length > 0);
    for (const row of snapshots) {
      assert.equal(row.status, 200);
      assert.equal(row.redirects, 0);
      assert.equal(row.url, base + '/' + row.file);
      assert.equal(row.sha256, record.source.files[row.file].sha256);
    }
    await assert.rejects(
      () => hosted.httpSmoke(base, record, fetchFixture(f)),
      /immutable snapshot proxy redirected/
    );
    await assert.rejects(
      () =>
        hosted.httpSmoke(
          base,
          record,
          fetchFixture(f, { proxySnapshots: true, tamperSnapshot: true })
        ),
      /hosted bytes differ snapshots\//
    );
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
test('trusted source, dedicated provider project and known rollback metadata fail closed', () => {
  const sha = 'a'.repeat(40);
  const previousProject = process.env.CLOUDFLARE_PAGES_PROJECT;
  process.env.CLOUDFLARE_PAGES_PROJECT = 'unit-test-staging';
  try {
    const project = { name: 'unit-test-staging', production_branch: 'production-disabled' };
    assert.equal(state.projectPolicy(project), true);
    for (const mutation of [
      { production_branch: 'staging' },
      { source: { type: 'github' } },
      { uses_functions: true },
      { build_config: { web_analytics_tag: 'enabled' } },
    ])
      assert.throws(() => state.projectPolicy({ ...project, ...mutation }));
    const record = {
        source: { sourceCommit: sha, artifactDigest: 'c'.repeat(64) },
        packageDigest: 'd'.repeat(64),
      },
      previous = {
        schema: 2,
        provider: 'cloudflare-pages',
        project: project.name,
        sourceBranch: 'main',
        workflow: '.github/workflows/site-checks.yml',
        sourceCommit: sha,
        publicDigest: 'c'.repeat(64),
        packageDigest: 'd'.repeat(64),
        packageUploadDigest: 'e'.repeat(64),
        packageArtifactId: '123',
        runId: '456',
        runAttempt: '1',
      };
    assert.equal(state.knownPayload(previous, project.name), true);
    assert.equal(state.knownPayload(previous, 'other-project'), false);
    assert.equal(state.rollbackRecord(record, previous), true);
    for (const mutation of [
      { schema: 1 },
      { sourceBranch: 'work/site-v1-20261001' },
      { workflow: '.github/workflows/other.yml' },
      { runAttempt: null },
      { packageUploadDigest: null },
    ])
      assert.equal(state.knownPayload({ ...previous, ...mutation }, project.name), false);
    assert.throws(() =>
      state.rollbackRecord(record, { ...previous, packageDigest: 'e'.repeat(64) })
    );
    assert.throws(() => state.rollbackRecord(record, null));
  } finally {
    if (previousProject === undefined) delete process.env.CLOUDFLARE_PAGES_PROJECT;
    else process.env.CLOUDFLARE_PAGES_PROJECT = previousProject;
  }
});
test('provisioning reuses an existing project and never converts permission/rate errors into creation', async () => {
  let writes = 0;
  const create = async (body) => {
      writes++;
      return body;
    },
    missing = async () => {
      const error = Error('missing');
      error.status = 404;
      throw error;
    };
  const existing = { name: 'existing-staging' };
  assert.equal(
    await state.ensureProject(async () => existing, create, true, 'existing-staging'),
    existing
  );
  assert.equal(writes, 0);
  await assert.rejects(() => state.ensureProject(missing, create, false, 'new-staging'));
  assert.equal(writes, 0);
  assert.deepEqual(await state.ensureProject(missing, create, true, 'new-staging'), {
    name: 'new-staging',
    production_branch: 'production-disabled',
  });
  assert.equal(writes, 1);
  for (const status of [401, 403, 429, 500])
    await assert.rejects(() =>
      state.ensureProject(
        async () => {
          const error = Error('blocked');
          error.status = status;
          throw error;
        },
        create,
        true,
        'new-staging'
      )
    );
  await assert.rejects(() => state.ensureProject(missing, create, true, 'production'));
  assert.equal(writes, 1);
});
// Issue 221 AC04: a Cloudflare deploy to the staging alias, in any literal
// spelling (aliases are lowercased). A dynamic --branch value is not matched:
// site-color-review's preview branch is limited to pr-N or candidate-staging-<sha>
// by tools/staging/review-flow.cjs and its tests.
const STAGING_ALIAS = /--branch(?:=|\s+)["']?staging(?![\w-])/i;
function stagingWriters(files) {
  return Object.keys(files)
    .filter((name) => STAGING_ALIAS.test(files[name]))
    .sort();
}
// Each staging alias deploy step must come after its own lock confirmation.
function stagingDeploys(text) {
  let held = false,
    locked = 0,
    unlocked = 0;
  for (const step of text.split(/\n {6}- /)) {
    if (/(?:^|\n)\s*name: Confirm this attempt (?:still )?holds the staging alias lock/.test(step))
      held = true;
    if (STAGING_ALIAS.test(step)) {
      if (held) locked += 1;
      else unlocked += 1;
      held = false;
    }
    // A chunk ends with any following job header: the next job starts unlocked.
    if (/\n {2}[\w-]+:\n/.test(step)) held = false;
  }
  return { locked, unlocked };
}
test('staging alias guards reject other spellings, other writers and unlocked deploys', () => {
  for (const spelling of [
    '--branch=staging',
    '--branch staging',
    '--branch="staging"',
    "--branch='staging'",
    '--branch=Staging',
  ])
    assert.deepEqual(stagingWriters({ 'x.yml': 'command: pages deploy p ' + spelling + ' --x' }), [
      'x.yml',
    ]);
  for (const other of ['--branch=staging-preview', '--branch=pr-7', '--branch=production'])
    assert.deepEqual(stagingWriters({ 'x.yml': 'command: pages deploy p ' + other }), []);
  const lock =
      '\n      - name: Confirm this attempt holds the staging alias lock before promotion\n',
    deploy = '\n      - id: deploy\n        command: pages deploy p --branch=staging\n';
  assert.deepEqual(stagingDeploys('jobs:' + lock + deploy), { locked: 1, unlocked: 0 });
  assert.deepEqual(stagingDeploys('jobs:' + deploy), { locked: 0, unlocked: 1 });
  assert.deepEqual(stagingDeploys('jobs:' + deploy + lock), { locked: 0, unlocked: 1 });
  // A confirmation in an earlier job does not cover a later job.
  assert.deepEqual(stagingDeploys('jobs:' + lock + '\n  other:\n    steps:' + deploy), {
    locked: 0,
    unlocked: 1,
  });
  // One confirmation covers one deploy only.
  assert.deepEqual(stagingDeploys('jobs:' + lock + deploy + deploy), { locked: 1, unlocked: 1 });
});
test('the staging alias has two locked writers: the PR promotion and the main restage (issue 221 AC04)', () => {
  const dir = path.resolve(__dirname, '../.github/workflows'),
    retired = [
      'site-staging.yml',
      'site-navigation-probe.yml',
      'site-browser-gate-probe.yml',
      'site-cause-fix-probe.yml',
      'site-gtk-native-probe.yml',
      'site-gtk-target-probe.yml',
    ];
  for (const name of retired)
    for (const ext of ['.yml', '.yaml'])
      assert.equal(
        fs.existsSync(path.join(dir, name.replace(/\.yml$/, ext))),
        false,
        name + ' is retired'
      );
  const files = {};
  for (const name of fs.readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
    files[name] = fs.readFileSync(path.join(dir, name), 'utf8');
    for (const old of retired)
      assert.doesNotMatch(files[name], new RegExp(old.replace('.', '\\.')), name + ' names ' + old);
  }
  assert.deepEqual(stagingWriters(files), ['site-color-review.yml', 'site-main-restage.yml']);
  // A PR that changes any workflow selects this guard.
  const selector = require('../tools/quality/source-tests.cjs');
  for (const changed of ['.github/workflows/site-production.yml', '.github/workflows/new.yaml'])
    assert.ok(
      selector
        .select(path.resolve(__dirname, '..'), 'pr', { changedPaths: [changed] })
        .modules.includes('tests/staging.test.cjs'),
      changed
    );
  assert.doesNotMatch(
    files['site-checks.yml'],
    /\n {2}staging:\n/,
    'site-checks keeps no staging job'
  );
  assert.deepEqual(
    stagingDeploys(files['site-color-review.yml']),
    { locked: 2, unlocked: 0 },
    'promotion and rollback are the only staging alias deploys, each after a lock confirmation'
  );
  assert.deepEqual(
    stagingDeploys(files['site-main-restage.yml']),
    { locked: 2, unlocked: 0 },
    'the main restage promotes and rolls back only after a lock confirmation'
  );
});
