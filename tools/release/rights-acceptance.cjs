'use strict';
// Issue 221 AC05: the owner's rights-coverage acceptance lives outside the
// candidate tree as a comment on the rights issue, so recording it never
// changes main. Only the newest comment by the repository owner that carries a
// rights-coverage JSON block is authoritative; a newer revocation withdraws
// every earlier acceptance, and an edited comment is never trusted.
// Agents never post these comments (AGENTS.md).
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const rightsIssue = 7;
const kinds = new Set(['rights-coverage-acceptance', 'rights-coverage-revocation']);
const block = /```[ \t]*json[ \t]*\n([\s\S]*?)\n[ \t]*```/gi;

function ownerComment(comment, owner) {
  return (
    comment?.user?.login === owner &&
    comment.user.type === 'User' &&
    comment.author_association === 'OWNER'
  );
}

// The rights-bearing JSON blocks of a comment (blocks whose kind is a rights
// kind) and the count of all JSON blocks. No validation here, so a malformed
// old comment never stops a newer one from being selected.
function extract(body) {
  // Web-editor bodies use CRLF; a revocation written there must still count.
  const normalized = String(body || '').replace(/\r\n?/g, '\n');
  const blocks = [...normalized.matchAll(block)].map((match) => match[1]);
  const parsed = [];
  for (const text of blocks) {
    let value;
    try {
      value = JSON.parse(text);
    } catch {
      continue;
    }
    if (value && typeof value === 'object' && kinds.has(value.kind)) parsed.push(value);
  }
  return { blocks, parsed };
}

// The rights JSON block of a comment, or null when the comment carries none.
// A comment with a rights kind but a malformed shape is rejected outright, so
// when it is the newest rights-bearing comment it can neither accept nor be
// skipped in favour of an older acceptance.
function parse(body) {
  const { blocks, parsed } = extract(body);
  if (!parsed.length) return null;
  assert.equal(blocks.length, 1, 'a rights-coverage comment must hold exactly one JSON block');
  const [value] = parsed;
  const keys =
    value.kind === 'rights-coverage-acceptance'
      ? ['coverageDigest', 'kind', 'schema']
      : ['kind', 'schema'];
  assert.deepEqual(Object.keys(value).sort(), keys, 'unexpected rights-coverage fields');
  assert.equal(value.schema, 1, 'unsupported rights-coverage schema');
  if (value.coverageDigest !== undefined)
    assert.match(value.coverageDigest, /^[a-f0-9]{64}$/, 'malformed coverage digest');
  return value;
}

// comments: every comment of the rights issue (all pages), any order.
// Returns { status: 'accepted', binding } or { status: 'blocked', reason }.
function select(comments, owner, coverageDigest) {
  assert.match(coverageDigest, /^[a-f0-9]{64}$/, 'coverage digest required');
  // Select the newest rights-bearing owner comment first, then validate only
  // that one: a newer valid acceptance supersedes an older malformed comment,
  // while a malformed newest comment still fails closed.
  const candidates = comments
    .filter((comment) => ownerComment(comment, owner))
    .filter((comment) => extract(comment.body).parsed.length)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id);
  const blocked = (reason) => ({
    status: 'blocked',
    reason: 'rights decision required: ' + reason,
  });
  if (!candidates.length) return blocked('no owner rights-coverage acceptance');
  const comment = candidates[0];
  const value = parse(comment.body);
  if (comment.created_at !== comment.updated_at)
    return blocked('the newest rights-coverage comment was edited');
  if (value.kind === 'rights-coverage-revocation') return blocked('acceptance revoked');
  if (value.coverageDigest !== coverageDigest) return blocked('rights coverage changed');
  return {
    status: 'accepted',
    binding: {
      issue: rightsIssue,
      id: comment.id,
      updatedAt: comment.updated_at,
      url: comment.html_url,
      bodySha256: crypto.createHash('sha256').update(String(comment.body)).digest('hex'),
      coverageDigest,
    },
  };
}

async function find(github, context, coverageDigest) {
  const comments = await github.paginate(github.rest.issues.listComments, {
    ...context.repo,
    issue_number: rightsIssue,
    per_page: 100,
  });
  return select(comments, context.repo.owner, coverageDigest);
}

// After the Approve, immediately before deploy: the same comment, unedited,
// must still be the authority for the same digest.
async function recheck(github, context, binding) {
  const current = await find(github, context, binding.coverageDigest);
  assert.equal(current.status, 'accepted', current.reason || 'rights acceptance withdrawn');
  for (const key of ['id', 'updatedAt', 'bodySha256'])
    assert.equal(current.binding[key], binding[key], 'rights acceptance changed after freeze');
  return current.binding;
}

module.exports = { rightsIssue, parse, select, find, recheck };
