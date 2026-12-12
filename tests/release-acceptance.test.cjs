'use strict';
// Issue 221 AC05: the owner's rights-coverage acceptance comment on issue 7.
const test = require('node:test');
const assert = require('node:assert/strict');
const acceptance = require('../tools/release/rights-acceptance.cjs');

const owner = 'oborskyivitalii';
const digest = 'a'.repeat(64);
const other = 'b'.repeat(64);
let next = 1;

function comment(value, options = {}) {
  const at = options.at || '2026-12-11T10:00:0' + (next % 10) + 'Z';
  return {
    id: options.id || next++,
    user: { login: options.login || owner, type: options.type || 'User' },
    author_association: options.association || 'OWNER',
    created_at: at,
    updated_at: options.edited ? '2026-12-12T00:00:00Z' : at,
    html_url: 'https://github.com/o/r/issues/7#issuecomment-' + next,
    body: options.body ?? 'Rights reviewed.\n\n```json\n' + JSON.stringify(value) + '\n```\n',
  };
}

const accept = (coverageDigest = digest) => ({
  kind: 'rights-coverage-acceptance',
  schema: 1,
  coverageDigest,
});
const revoke = { kind: 'rights-coverage-revocation', schema: 1 };

test('the newest owner acceptance for the frozen digest is bound with id, time and body hash', () => {
  const ok = comment(accept(), { at: '2026-12-11T10:00:00Z' });
  const result = acceptance.select([comment({ note: 1 }, { body: 'thanks' }), ok], owner, digest);
  assert.equal(result.status, 'accepted');
  assert.equal(result.binding.id, ok.id);
  assert.equal(result.binding.updatedAt, ok.updated_at);
  assert.equal(result.binding.issue, 7);
  assert.match(result.binding.bodySha256, /^[a-f0-9]{64}$/);
});

test('a missing, changed, edited or revoked acceptance blocks with a rights decision', () => {
  const blocked = (comments, pattern) => {
    const result = acceptance.select(comments, owner, digest);
    assert.equal(result.status, 'blocked');
    assert.match(result.reason, /^rights decision required: /);
    assert.match(result.reason, pattern);
  };
  blocked([], /no owner/);
  blocked([comment(accept(other))], /coverage changed/);
  blocked([comment(accept(), { edited: true })], /edited/);
  blocked(
    [
      comment(accept(), { at: '2026-12-11T10:00:00Z' }),
      comment(revoke, { at: '2026-12-11T11:00:00Z' }),
    ],
    /revoked/
  );
  // A newer acceptance for another digest supersedes an older matching one.
  blocked(
    [
      comment(accept(), { at: '2026-12-11T10:00:00Z' }),
      comment(accept(other), { at: '2026-12-11T11:00:00Z' }),
    ],
    /coverage changed/
  );
});

test('only the repository owner as a user can accept, and others cannot block', () => {
  const valid = comment(accept(), { at: '2026-12-11T10:00:00Z' });
  for (const options of [
    { login: 'someone' },
    { type: 'Bot' },
    { association: 'COLLABORATOR' },
    { login: 'github-actions[bot]', type: 'Bot', association: 'NONE' },
  ]) {
    const forged = comment(accept(), options);
    assert.equal(acceptance.select([forged], owner, digest).status, 'blocked');
    const later = comment(revoke, { ...options, at: '2026-12-11T12:00:00Z' });
    assert.equal(acceptance.select([valid, later], owner, digest).status, 'accepted');
  }
});

test('a rights comment with a malformed shape is rejected outright', () => {
  const bad = [
    { ...accept(), extra: true },
    { ...accept(), schema: 2 },
    { ...accept(), coverageDigest: 'zz' },
    { kind: 'rights-coverage-revocation', schema: 1, coverageDigest: digest },
  ];
  for (const value of bad)
    assert.throws(
      () => acceptance.select([comment(value)], owner, digest),
      /rights-coverage|digest/
    );
  const two =
    '```json\n' +
    JSON.stringify(accept()) +
    '\n```\n```json\n' +
    JSON.stringify(accept()) +
    '\n```';
  assert.throws(
    () => acceptance.select([comment(null, { body: two })], owner, digest),
    /exactly one JSON block/
  );
});

test('a newer valid acceptance supersedes an older malformed rights comment', () => {
  const malformed = comment({ ...accept(), extra: true }, { at: '2026-12-11T09:00:00Z' });
  const ok = comment(accept(), { at: '2026-12-11T11:00:00Z' });
  const result = acceptance.select([malformed, ok], owner, digest);
  assert.equal(result.status, 'accepted');
  assert.equal(result.binding.id, ok.id);
  // The newest malformed comment still fails closed.
  const newer = comment({ ...accept(), schema: 2 }, { at: '2026-12-11T12:00:00Z' });
  assert.throws(() => acceptance.select([ok, newer], owner, digest), /schema/);
});

test('lookup reads every comment page and recheck refuses a changed binding', async () => {
  const pages = [
    Array.from({ length: 100 }, (_, i) => comment({}, { body: 'note ' + i, id: 1000 + i })),
    [comment(accept(), { at: '2026-12-11T13:00:00Z', id: 5000 })],
  ];
  let current = pages;
  const github = {
    rest: { issues: { listComments: Symbol('list') } },
    paginate: async (method, params) => {
      assert.equal(params.issue_number, 7);
      assert.equal(params.per_page, 100);
      return current.flat();
    },
  };
  const context = { repo: { owner, repo: 'oborskyivitalii' } };
  const found = await acceptance.find(github, context, digest);
  assert.equal(found.binding.id, 5000);
  assert.deepEqual(await acceptance.recheck(github, context, found.binding), found.binding);
  current = [[...pages[1], comment(revoke, { at: '2026-12-11T14:00:00Z' })]];
  await assert.rejects(() => acceptance.recheck(github, context, found.binding), /revoked/);
  current = [[{ ...pages[1][0], body: pages[1][0].body + ' ' }]];
  await assert.rejects(
    () => acceptance.recheck(github, context, found.binding),
    /changed after freeze/
  );
});

test('web-editor CRLF bodies and a spaced or capitalised fence still parse', () => {
  const crlf = (value) => 'Reviewed.\r\n\r\n```json\r\n' + JSON.stringify(value) + '\r\n```\r\n';
  const ok = comment(null, { body: crlf(accept()), at: '2026-12-11T10:00:00Z' });
  assert.equal(acceptance.select([ok], owner, digest).status, 'accepted');
  const revoked = comment(null, { body: crlf(revoke), at: '2026-12-11T11:00:00Z' });
  const result = acceptance.select([ok, revoked], owner, digest);
  assert.equal(result.status, 'blocked');
  assert.match(result.reason, /revoked/);
  const spaced = comment(null, {
    body: '``` JSON\n' + JSON.stringify(accept()) + '\n```',
    at: '2026-12-11T12:00:00Z',
  });
  assert.equal(acceptance.select([spaced], owner, digest).status, 'accepted');
});
