'use strict';
// Issue 221 AC05: the commit-independent rights-coverage digest.
const test = require('node:test');
const assert = require('node:assert/strict');
const coverage = require('../tools/release/rights-coverage.cjs');

const sha = (c) => c.repeat(64);

function fixture() {
  const manifest = {
    sourceGroups: [{ paths: ['site/content'], bases: ['original-text', 'linked-metadata'] }],
    assets: { 'portrait.png': { sha256: sha('a'), bases: ['portrait'] } },
  };
  const report = {
    kind: 'release-rights',
    sourceCommit: sha('1').slice(0, 40),
    sourceTree: sha('2').slice(0, 40),
    candidateCommit: sha('3').slice(0, 40),
    artifactDigest: sha('4'),
    manifestSHA256: sha('5'),
    compilerSHA256: sha('6'),
    policy: { code: 'Apache-2.0', content: 'CC-BY-4.0' },
    bases: { 'original-text': { license: 'CC-BY-4.0' }, portrait: { license: 'none' } },
    upstreamBoundaries: [],
    notices: { NOTICE: sha('7') },
    provenance: { catalog: sha('8') },
    legalCopies: { code: { sha256: sha('9') } },
    publicNotices: ['credits.html', 'snapshots/' + sha('b') + '/credits.html'],
    files: {
      'index.html': { sha256: sha('c'), bases: ['original-text'], retained: false },
      ['snapshots/' + sha('d') + '/index.html']: {
        sha256: sha('e'),
        bases: ['original-text'],
        retained: false,
      },
      ['media/' + sha('f') + '/portrait.png']: {
        sha256: sha('a'),
        bases: ['portrait'],
        retained: false,
      },
      ['media/' + sha('0') + '/favicon.svg']: {
        sha256: sha('1'),
        bases: ['retained-edition'],
        retained: true,
      },
    },
    materials: {
      scope: 'exact-hosted-editions',
      hostedEditions: [
        {
          key: 'essay',
          articleId: 'essay',
          contentEdition: 'essay-r1',
          sourceSha256: sha('2'),
          semanticSha256: sha('3'),
          noticeDigest: sha('4'),
          status: 'accepted',
          notice: 'CC BY 4.0',
          presentation: null,
          documents: ['articles/essay.html', 'article-snapshots/' + sha('5') + '/essay.html'],
          resources: [{ path: 'site/assets/essay.png', sha256: sha('6'), credit: 'Author' }],
          inputs: { 'site/publications/essay.md': sha('7') },
        },
      ],
    },
    linkedPublications: { essay: { urls: ['https://example.org/b', 'https://example.org/a'] } },
    linkedDiscussions: { talk: { url: 'https://example.org/t' } },
  };
  return { report, manifest };
}

const digestOf = ({ report, manifest }) => coverage.digest(report, manifest);
const base = digestOf(fixture());

test('coverage digest is a stable sha256 that ignores commit, artifact and compiler identity', () => {
  assert.match(base, /^[a-f0-9]{64}$/);
  const f = fixture();
  Object.assign(f.report, {
    sourceCommit: sha('9').slice(0, 40),
    sourceTree: sha('8').slice(0, 40),
    candidateCommit: sha('7').slice(0, 40),
    artifactDigest: sha('6'),
    manifestSHA256: sha('3'),
    compilerSHA256: sha('2'),
    inventoryDigest: sha('1'),
  });
  assert.equal(digestOf(f), base);
});

test('ordinary rebuilds and text edits keep the coverage digest', async (t) => {
  const keep = {
    'a page text edit changes only file hashes': (f) => {
      f.report.files['index.html'].sha256 = sha('f');
    },
    'a runtime or template change moves snapshot and Credits hashes': (f) => {
      const files = f.report.files;
      const entry = files['snapshots/' + sha('d') + '/index.html'];
      delete files['snapshots/' + sha('d') + '/index.html'];
      files['snapshots/' + sha('e') + '/index.html'] = { ...entry, sha256: sha('0') };
      f.report.publicNotices[1] = 'snapshots/' + sha('c') + '/credits.html';
    },
    'a hosted article text edit changes edition identities only': (f) => {
      Object.assign(f.report.materials.hostedEditions[0], {
        contentEdition: 'essay-r2',
        sourceSha256: sha('a'),
        semanticSha256: sha('b'),
        noticeDigest: sha('c'),
        inputs: { 'site/publications/essay.md': sha('d') },
      });
      f.report.materials.hostedEditions[0].documents[1] =
        'article-snapshots/' + sha('e') + '/essay.html';
    },
    'key order does not matter': (f) => {
      f.report.policy = { content: 'CC-BY-4.0', code: 'Apache-2.0' };
    },
  };
  for (const [name, change] of Object.entries(keep))
    await t.test(name, () => {
      const f = fixture();
      change(f);
      assert.equal(digestOf(f), base);
    });
});

test('every change in rights posture changes the coverage digest', async (t) => {
  const change = {
    'swapped authored media bytes': (f) => {
      f.manifest.assets['portrait.png'].sha256 = sha('b');
    },
    'a new authored asset': (f) => {
      f.manifest.assets['new.png'] = { sha256: sha('c'), bases: ['portrait'] };
    },
    'a source group basis': (f) => {
      f.manifest.sourceGroups[0].bases.push('advisor-consent');
    },
    'a notice': (f) => {
      f.report.notices.NOTICE = sha('0');
    },
    provenance: (f) => {
      f.report.provenance.catalog = sha('0');
    },
    'a licence or basis definition': (f) => {
      f.report.bases.portrait.license = 'CC-BY-4.0';
    },
    'the selected policy': (f) => {
      f.report.policy.content = 'CC-BY-SA-4.0';
    },
    'a legal copy': (f) => {
      f.report.legalCopies.code.sha256 = sha('0');
    },
    'a new public file class': (f) => {
      f.report.files['talks/deck.pdf'] = {
        sha256: sha('1'),
        bases: ['original-text'],
        retained: false,
      };
    },
    'a basis swap on one file of a class': (f) => {
      f.report.files['snapshots/' + sha('d') + '/index.html'].bases = ['article-review-input'];
    },
    'a retained closure change': (f) => {
      f.report.files['media/' + sha('9') + '/old.svg'] = {
        sha256: sha('2'),
        bases: ['retained-edition'],
        retained: true,
      };
    },
    'a new hosted edition': (f) => {
      f.report.materials.hostedEditions.push({
        ...f.report.materials.hostedEditions[0],
        key: 'second',
      });
    },
    'a hosted edition rights status': (f) => {
      f.report.materials.hostedEditions[0].status = 'pending';
    },
    'a hosted resource': (f) => {
      f.report.materials.hostedEditions[0].resources[0].sha256 = sha('0');
    },
    'a hosted resource credit': (f) => {
      f.report.materials.hostedEditions[0].resources[0].credit = 'Someone else';
    },
    'a linked publication': (f) => {
      f.report.linkedPublications.essay.urls.push('https://example.org/c');
    },
    'a linked discussion': (f) => {
      f.report.linkedDiscussions.talk.url = 'https://example.org/u';
    },
    'the materials scope': (f) => {
      f.report.materials.scope = 'linked-metadata-only';
    },
  };
  for (const [name, edit] of Object.entries(change))
    await t.test(name, () => {
      const f = fixture();
      edit(f);
      assert.notEqual(digestOf(f), base);
    });
});

test('coverage digest refuses a report or manifest of the wrong shape', () => {
  const f = fixture();
  assert.throws(
    () => coverage.digest({ ...f.report, kind: 'other' }, f.manifest),
    /frozen rights report/
  );
  assert.throws(() => coverage.digest(f.report, null), /rights manifest/);
  const bad = fixture();
  delete bad.report.files['index.html'].retained;
  assert.throws(() => digestOf(bad), /retained flag/);
});

test('normalization replaces only whole 64-hex path segments', () => {
  assert.equal(
    coverage.normalize('snapshots/' + sha('a') + '/x.html'),
    'snapshots/{sha256}/x.html'
  );
  assert.equal(coverage.normalize(sha('a') + '/x'), '{sha256}/x');
  assert.equal(coverage.normalize('x' + sha('a') + '/y'), 'x' + sha('a') + '/y');
  assert.equal(
    coverage.normalize('media/' + sha('a').slice(1) + '/y'),
    'media/' + sha('a').slice(1) + '/y'
  );
});
