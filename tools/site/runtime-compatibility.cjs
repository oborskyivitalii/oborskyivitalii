'use strict';
// Client compatibility is independent of complete build-source provenance.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const snapshot = require('./snapshot.cjs');
const digestPattern = /^[a-f0-9]{64}$/;
const inputKeys = [
  'contract',
  'variant',
  'scenes',
  'assets',
  'templates',
  'pageTemplates',
  'routes',
];
const reviewedClient = '2fe6a007782832aee3818c1a0b80e95a1fb548b11dca1551a3423f690e6dc014';
const reviewedEngine = '43054e4d9861831ec39cbf2e4217ca33b13959bb329959fd7a86413b2ddea3d2';
const reviewedDocumentClients = new Set([
  reviewedClient,
  'a41ab65b9c8182318ae1333272289aac5d651fa1e19cc075609632b5fb082b85',
  'a404b4b436e6686261dc634814303fd592eca7d1f6c39bb042a515fe5b4bc4ee',
  'c36b28140796f556d7f6019efa223c5164e7ca55e880e1e6a64bb596283430da',
  '72702f750f37e9cc6678b2d1181da57aa8c121293ebf70c9deae4e7aec568237',
  '68fa384f47c646e4f2bc7d96c645f42efa6dabf9b84f5f514af4b959f561f72c',
  '76b051092c0b8be70c677f74b278fdb654e46812c1676c89170b1f57ce65a54d',
  'e003d4fc73032deea1ac30be2fce683281b8fd30e5b1b238fddf1858c9397dee',
  '72bf5f4fea99f1c8ab1abd76e2e0e94c341e9a6e18d4490961d8d7b9b5623486',
  '624211640ea8421af7fdb90aab5e852fa577418e7400fd951aa07e726cc70d0a',
  'c8c8f533665d75b1c94f13ef757e77cdf27f9c90d045c8f394dc9709a94243ee',
  '81d366ac11edfa6bad8198df1e479e36a743386952647ca6c498da3ce3bf9bee',
  '04fe7163f25eef6f7fb4e0b86641d568af4538550287045613eff27ec45b8d46',
  '27e063a3269a62824e47b7de74c79e0d167cc73e01498b66d3f011ae6091702c',
  '97208ee3d165d8585186561ca50d2fdebe8ca0831c3fc6b7a7414a43e5f18aab',
  // Issue253 adds the shared footer RSS link; client runtime bytes are unchanged.
  'edcbfe22b3ffb0ef28965e800047ceafd6ca7f593812b5b9092050394c1a9e1e',
  // Issue278 adds Research external references; client runtime bytes are unchanged.
  'bf41e67b41c7c5cdf969c15a523543f3f46c059452bfe2992b8f57371b097eef',
  // Issue253 ranks hosted articles first in related reading; only archive.js changes.
  'fbaca7762dcba8d17e7618bf42a496b23e9b03fe261688a4219d85b1da6c1ff6',
]);

function fingerprint(components, files) {
  assert.equal(components.contract, 1, 'client scene contract');
  for (const key of inputKeys.slice(1))
    assert.match(components[key] || '', digestPattern, 'client input ' + key);
  assert.deepEqual(Object.keys(files).sort(), [...snapshot.runtimeFiles].sort(), 'client files');
  for (const value of Object.values(files)) assert.match(value, digestPattern, 'client file hash');
  const descriptor = {
    schema: 1,
    navigation: { contract: 1, articleRenderer: 1 },
    routes: snapshot.routes,
    media: snapshot.mediaFiles,
    inputs: Object.fromEntries(inputKeys.map((key) => [key, components[key]])),
    files: Object.fromEntries(snapshot.runtimeFiles.map((name) => [name, files[name]])),
  };
  return crypto.createHash('sha256').update(JSON.stringify(descriptor)).digest('hex');
}

function version(components) {
  assert.match(components.client || '', digestPattern, 'invalid client compatibility identity');
  // This one legacy alias names the same reviewed client contract. It does not
  // replace the fresh producer hash, generation lock, source tree or artifact.
  return components.client === reviewedClient ? reviewedEngine : components.client;
}

function verifyDocument(html, route) {
  const elements = require('./html.cjs').documentElements(html);
  const body = elements.filter((element) => element.tag === 'body');
  assert.equal(body.length, 1, 'client document body');
  assert.equal(body[0].attributes['data-page'], route, 'client route hook');
  for (const [tag, id] of [
    ['main', 'main'],
    ['canvas', 'space-canvas'],
    ['select', 'theme-mode'],
    ['button', 'space-motion'],
  ]) {
    const matches = elements.filter((element) => element.attributes.id === id);
    assert.equal(matches.length, 1, 'client document hook ' + id);
    assert.equal(matches[0].tag, tag, 'client document hook type ' + id);
  }
  assert.equal(
    elements.filter((element) => element.tag === 'footer').length,
    1,
    'client document footer'
  );
  assert.equal(
    elements.filter(
      (element) => element.tag === 'nav' && element.attributes['aria-label'] === 'Main navigation'
    ).length,
    1,
    'client document navigation'
  );
  for (const name of ['space-scene', 'space-fallback', 'site-header'])
    assert.equal(
      elements.filter((element) =>
        (element.attributes.class || '').split(/[ \t\r\n\f]+/).includes(name)
      ).length,
      1,
      'client document class ' + name
    );
  for (const name of ['site-effects-contract', 'site-article-renderer']) {
    const matches = elements.filter(
      (element) => element.tag === 'meta' && element.attributes.name === name
    );
    assert.equal(matches.length, 1, 'client ' + name);
    assert.equal(matches[0].attributes.content, '1', 'client ' + name);
  }
}

function verify(components, generation, read) {
  const files = Object.fromEntries(
    snapshot.runtimeFiles.map((name) => {
      const hash = crypto.createHash('sha256').update(read(name)).digest('hex');
      assert.equal(hash, generation.files[name], 'client runtime bytes differ: ' + name);
      return [name, hash];
    })
  );
  assert.equal(
    fingerprint(components, files),
    components.client,
    'client compatibility bytes differ'
  );
  if (!reviewedDocumentClients.has(components.client)) return;
  for (const [route, entry] of Object.entries(generation.routes))
    for (const name of [entry.url, `snapshots/${entry.version}/${entry.url}`])
      verifyDocument(read(name), route);
  for (const entry of Object.values(generation.articles || {}))
    for (const name of [entry.url, entry.snapshot]) verifyDocument(read(name), 'writing');
}

module.exports = { fingerprint, version, verify };
