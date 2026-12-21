'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const api = require('../site/engine/article-tags.cjs')();
const producer = require('../tools/site/article-index.cjs');
const builder = require('../tools/site/build.cjs');
const repo = path.resolve(__dirname, '..');
function index() {
  return JSON.parse(
    producer.compile(repo, builder.catalog(repo), [
      { key: 'reader-reference:en', metadata: { id: 'reader-reference' }, candidate: true },
    ])
  );
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'publication-tags-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const relative of [
    'site',
    'tools/site',
    'tools/build_scene_fallbacks.cjs',
    ...Object.values(require('../tools/site/legal.cjs').sources),
  ]) {
    fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
    fs.cpSync(path.join(repo, relative), path.join(root, relative), { recursive: true });
  }
  require('./fixtures/catalog.cjs').isolatePublicationCatalog(root, repo);
  return root;
}

test('mounted immutable article links keep canonical tags within the exact project root', async () => {
  class Element {
    constructor() {
      this.children = [];
    }
    append(child) {
      child.parent = this;
      this.children.push(child);
    }
    remove() {
      this.parent.children = this.parent.children.filter((child) => child !== this);
    }
    setAttribute() {}
    addEventListener() {}
    removeEventListener() {}
  }
  const data = index();
  const native = data.articles.find((article) => article.id === 'publication-30');
  const revision = JSON.parse(fs.readFileSync(path.join(repo, 'docs/site-revision.json')));
  const snapshot = revision.articles['sdlc-out-of-balance:en'].url;
  for (const prefix of ['/', '/author-site/']) {
    const root = new URL(prefix, 'https://example.com');
    const immutable = new URL(snapshot, root).href;
    for (const [href, expected] of [
      [new URL(native.url, root).href, native.tags],
      [immutable, native.tags],
      [data.articles[0].url, data.articles[0].tags],
      [immutable.replace('example.com', 'other.example'), null],
      [immutable.replace(prefix + 'article-snapshots/', '/outside/article-snapshots/'), null],
      [immutable.replace(/article-snapshots\/[a-f0-9]{64}/, 'article-snapshots/unknown'), null],
      [immutable + '?unindexed=1', null],
      [immutable + '#unindexed', null],
    ]) {
      const anchor = { href, parentElement: new Element() };
      const card = { dataset: {}, querySelector: () => anchor };
      const document = {
        body: { dataset: {} },
        querySelectorAll: () => [card],
        querySelector: () => null,
        getElementById: () => null,
        createElement: () => new Element(),
      };
      let ready;
      const completed = new Promise((resolve) => {
        ready = resolve;
      });
      const window = {
        location: { origin: root.origin },
        setTimeout,
        clearTimeout,
        dispatchEvent: ready,
        CustomEvent: class {},
        fetch: async () =>
          new Response(JSON.stringify(data), {
            headers: { 'content-type': 'application/json' },
          }),
      };
      const stop = require('../site/engine/article-tags.cjs')().mount({ document, window, root });
      await completed;
      assert.equal(document.body.dataset.tagsState, 'ready');
      assert.equal(card.dataset.tags, expected?.join(' '));
      assert.equal(anchor.href, href, 'tag lookup must preserve the pinned navigation destination');
      stop();
      assert.equal(card.dataset.tags, undefined);
    }
  }
});

test('validated tab snapshot hydrates history synchronously while every mount refreshes current tags', async () => {
  const component = require('../site/engine/article-tags.cjs')();
  class Element {
    constructor() {
      this.children = [];
    }
    append(child) {
      child.parent = this;
      this.children.push(child);
    }
    remove() {
      this.parent.children = this.parent.children.filter((child) => child !== this);
    }
    setAttribute() {}
    addEventListener() {}
    removeEventListener() {}
    closest() {
      return null;
    }
  }
  const article = new Element(),
    intro = new Element();
  article.append(intro);
  article.querySelector = (selector) => (selector === '.reader-tags-slot' ? intro : null);
  const document = {
    body: { dataset: { article: 'reader-reference:en' } },
    querySelectorAll: () => [],
    querySelector: () => article,
    getElementById: () => null,
    createElement: () => new Element(),
  };
  const positions = [],
    pending = [];
  const window = {
    location: { origin: 'https://example.com' },
    scrollX: 0,
    scrollY: 705,
    setTimeout,
    clearTimeout,
    scrollTo: (value) => positions.push(value),
    dispatchEvent() {},
    CustomEvent: class {},
    fetch: () => new Promise((resolve) => pending.push(resolve)),
  };
  const mount = () => component.mount({ document, window, root: new URL('https://example.com/') });
  const respond = async (data) => {
    pending.shift()(
      new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })
    );
    for (let i = 0; i < 20 && document.body.dataset.tagsState !== 'ready'; i++)
      await new Promise((resolve) => setImmediate(resolve));
    assert.equal(document.body.dataset.tagsState, 'ready');
  };
  const data = index();
  const first = mount();
  assert.equal(intro.children.length, 0);
  await respond(data);
  assert.equal(intro.children.length, 1);
  first();
  assert.equal(intro.children.length, 0);
  const second = mount();
  assert.equal(intro.children.length, 1, 'old geometry is present before asynchronous refresh');
  assert.equal(pending.length, 1, 'history reuse never suppresses the current request');
  const updated = structuredClone(data);
  updated.readers['reader-reference:en'].tags = ['verification'];
  await respond(updated);
  assert.equal(
    intro.children.length,
    1,
    'current data replaces rather than duplicates the component'
  );
  assert.equal(intro.children[0].children.length, 1, 'new current assignment is rendered');
  assert.deepEqual(positions, [{ left: 0, top: 705, behavior: 'instant' }]);
  second();
  const third = mount();
  assert.equal(
    intro.children[0].children.length,
    1,
    'next mount uses the latest validated snapshot'
  );
  await respond(updated);
  assert.equal(positions.length, 1, 'unchanged data never reflows the restored page');
  third();
});

test('all published archive entries have canonical tags; previews cannot enter recommendations', () => {
  const data = index(),
    catalog = builder.catalog(repo);
  assert.equal(data.articles.length, Object.keys(catalog.records).length);
  assert.deepEqual(
    data.articles.map((article) => article.id).sort(),
    Object.keys(catalog.records).sort()
  );
  assert.ok(data.articles.every((article) => article.tags.length >= 2));
  assert.ok(!JSON.stringify(data.articles).includes('reader-reference'));
  assert.ok(!JSON.stringify(data.articles).includes('pmday-ai-both-sides'));
  assert.deepEqual(data.readers['reader-reference:en'].tags, ['architecture', 'verification']);
});

test('index rejects unknown schemas, vocabulary, missing/duplicate tags, duplicate works and unsafe links', () => {
  for (const mutate of [
    (d) => (d.schema = 2),
    (d) => (d.extra = true),
    (d) => (d.articles[0].tags = []),
    (d) => (d.articles[0].tags = ['unknown']),
    (d) => (d.articles[0].tags = ['verification', 'verification']),
    (d) => (d.articles[0].url = 'javascript:alert(1)'),
    (d) => (d.articles[0].url = 'https://user:pass@example.com'),
    (d) => d.articles.push(d.articles[0]),
    (d) => (d.readers['reader-reference:en'].publication = 'missing'),
    (d) => (d.vocabulary['not a tag'] = 'Bad'),
  ]) {
    const data = index();
    mutate(data);
    assert.throws(() => api.validate(data));
  }
});

test('related reading ranks overlap, excludes self, uses stable ties and returns no unrelated filler', () => {
  const data = index();
  data.articles = [
    {
      id: 'self',
      title: 'Current',
      url: 'https://example.com/self',
      language: 'en',
      tags: ['architecture', 'verification'],
    },
    {
      id: 'both',
      title: 'Both',
      url: 'https://example.com/both',
      language: 'en',
      tags: ['architecture', 'verification'],
    },
    ...['z-last', 'a-first'].map((id) => ({
      id,
      title: id,
      url: 'https://example.com/' + id,
      language: 'en',
      tags: ['architecture'],
    })),
    {
      id: 'none',
      title: 'No match',
      url: 'https://example.com/none',
      language: 'en',
      tags: ['society'],
    },
  ];
  const reader = { tags: ['architecture', 'verification'], publication: 'self' };
  assert.deepEqual(
    api.related(data, reader).map((article) => article.id),
    ['both', 'a-first', 'z-last']
  );
  assert.deepEqual(api.related(data, { tags: ['manufacturing'], publication: null }), []);
  assert.equal(api.related(data, { tags: ['society'], publication: null }).length, 1);
});

test('related reading puts articles hosted on this site before platform-only publications', () => {
  const data = index();
  data.articles = [
    {
      id: 'platform-best',
      title: 'Platform best match',
      url: 'https://example.com/platform-best',
      language: 'en',
      tags: ['architecture', 'verification'],
    },
    {
      id: 'hosted-partial',
      title: 'Hosted partial match',
      url: 'articles/hosted-partial.html',
      language: 'en',
      tags: ['architecture', 'society'],
    },
    {
      id: 'hosted-unrelated',
      title: 'Hosted without shared tags',
      url: 'articles/hosted-unrelated.html',
      language: 'en',
      tags: ['society'],
    },
  ];
  const reader = { tags: ['architecture', 'verification'], publication: null };
  // A hosted match leads even with a lower score; relevance is still required.
  assert.deepEqual(
    api.related(data, reader).map((article) => article.id),
    ['hosted-partial', 'platform-best']
  );
});

test('stream reader rejects wrong MIME, malformed UTF8, byte overflow and cancellation', async () => {
  const signal = new AbortController().signal;
  assert.equal(
    (
      await api.read(
        new Response(JSON.stringify(index()), { headers: { 'content-type': 'application/json' } }),
        signal
      )
    ).schema,
    1
  );
  for (const response of [
    new Response('{}'),
    new Response('{}', {
      headers: { 'content-type': 'application/json', 'content-length': String(api.limit + 1) },
    }),
    new Response(' '.repeat(api.limit + 1), { headers: { 'content-type': 'application/json' } }),
    new Response(new Uint8Array([255]), { headers: { 'content-type': 'application/json' } }),
  ])
    await assert.rejects(() => api.read(response, signal));
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () =>
      api.read(
        new Response('{}', { headers: { 'content-type': 'application/json' } }),
        controller.signal
      ),
    /Cancelled/
  );
  let fetched = false;
  api.mount({
    document: {},
    window: {},
    root: new URL('file:///review.html'),
    fetch: () => {
      fetched = true;
    },
  });
  assert.equal(fetched, false, 'standalone files make no live index request');
});

test('missing tags on a new published record fail instead of silently entering the index', (t) => {
  const root = fixture(t),
    catalog = builder.catalog(root);
  catalog.records.new = {
    ...catalog.records['publication-01'],
    edition: { ...catalog.records['publication-01'].edition, url: 'https://example.com/new' },
  };
  assert.throws(() => producer.compile(root, catalog), /Invalid publication tags/);
  const file = path.join(root, producer.source),
    source = JSON.parse(fs.readFileSync(file));
  source.records.new = ['verification'];
  fs.writeFileSync(file, JSON.stringify(source));
  assert.ok(
    JSON.parse(producer.compile(root, catalog)).articles.some((article) => article.id === 'new')
  );
});

test('tag-only content generation changes the index while old HTML, readers and every runtime byte stay identical', (t) => {
  const root = fixture(t),
    output = path.join(root, 'public'),
    cacheFile = path.join(root, 'cache.json'),
    lockFile = path.join(root, 'lock.json');
  const before = builder.build({
    root,
    output,
    cacheFile,
    lockFile,
    all: true,
    candidateArticles: ['reader-reference'],
  });
  const saved = Object.fromEntries(
    Object.keys(before.files).map((name) => [name, fs.readFileSync(path.join(output, name))])
  );
  const researchAssets = JSON.parse(saved['site-revision.json']).routes.research.assets;
  assert.equal(researchAssets.length, 1);
  const forged = JSON.parse(saved['publication-index.json']);
  forged.articles[0].title = 'A substituted publication title';
  fs.writeFileSync(path.join(output, 'publication-index.json'), JSON.stringify(forged));
  const artifact = require('../tools/quality/artifact.cjs');
  const record = {
    sourceCommit: 'a'.repeat(40),
    sourceTree: 'b'.repeat(40),
    candidateCommit: 'a'.repeat(40),
    ...artifact.manifest(output),
  };
  record.components = require('../tools/site/snapshot.cjs').verify(output, record);
  assert.throws(
    () => require('../tools/release/rights.cjs').compile(output, record, { sourceRoot: root }),
    /published tag index differs from canonical source/
  );
  fs.writeFileSync(path.join(output, 'publication-index.json'), saved['publication-index.json']);
  const file = path.join(root, producer.source),
    source = JSON.parse(fs.readFileSync(file));
  source.records['publication-02'] = ['society', 'ethics'];
  source.articles['reader-reference'] = ['society'];
  fs.writeFileSync(file, JSON.stringify(source));
  const after = builder.build({
    root,
    output,
    cacheFile,
    lockFile,
    contentOnly: true,
    candidateArticles: ['reader-reference'],
  });
  assert.deepEqual(after.built, []);
  assert.deepEqual(after.builtArticles, []);
  assert.equal(after.components.engine, before.components.engine);
  assert.equal(after.components.producer, before.components.producer);
  const changed = Object.keys(after.files).filter(
    (name) => !saved[name]?.equals(fs.readFileSync(path.join(output, name)))
  );
  assert.deepEqual(changed, ['publication-index.json']);
  const revision = require('../tools/site/snapshot.cjs').verify(output, artifact.manifest(output));
  assert.deepEqual(revision.routes.research.assets, researchAssets);
  for (const name of researchAssets)
    assert.deepEqual(
      fs.readFileSync(path.join(output, name)),
      saved[name],
      'content-only Research resource'
    );
  assert.notDeepEqual(
    api.related(
      JSON.parse(saved['publication-index.json']),
      index().readers['reader-reference:en']
    ),
    api.related(JSON.parse(fs.readFileSync(path.join(output, 'publication-index.json'))), {
      tags: ['society'],
      publication: null,
    })
  );
});

test('disposing a pending request prevents late data from touching a departed route', async () => {
  let finish,
    created = 0;
  const document = {
    body: { dataset: { article: 'reader-reference:en' } },
    querySelectorAll: () => [],
    querySelector: () => ({}),
    createElement: () => {
      created++;
      throw Error('Departed DOM');
    },
  };
  const stop = api.mount({
    document,
    window: { setTimeout, clearTimeout, location: { origin: 'https://example.com' } },
    root: new URL('https://example.com/author/'),
    fetch: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  });
  stop();
  finish(
    new Response(JSON.stringify(index()), { headers: { 'content-type': 'application/json' } })
  );
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(created, 0);
  assert.equal(document.body.dataset.tagsState, undefined);
});

test('unpublished tag assignments and unused vocabulary never leak into the public index', (t) => {
  const root = fixture(t),
    file = path.join(root, producer.source),
    data = JSON.parse(fs.readFileSync(file));
  data.vocabulary['private-draft-topic'] = 'Private draft topic';
  data.articles['not-published'] = ['private-draft-topic'];
  fs.writeFileSync(file, JSON.stringify(data));
  const result = producer.compile(root, builder.catalog(root)).toString();
  assert.ok(!result.includes('private-draft-topic'));
  assert.ok(!result.includes('not-published'));
  fs.rmSync(file);
  assert.throws(() => producer.compile(root, builder.catalog(root)), /ENOENT/);
});
