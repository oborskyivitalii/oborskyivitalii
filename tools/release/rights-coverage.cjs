'use strict';
// Issue 221 AC05: a commit-independent rights-coverage digest. An owner rights
// acceptance carries forward while this digest is unchanged; any change in the
// rights posture (policy, bases, notices, provenance, source groups, authored
// media bytes, public file classes, retained closure, hosted editions or linked
// works) changes it. Content-addressed directory names and ordinary page or
// article text edits do not.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const coverageSchema = 1;
const hashSegment = /(^|\/)[a-f0-9]{64}(?=\/|$)/g;

function normalize(name) {
  assert.equal(typeof name, 'string', 'rights coverage path must be a string');
  return name.replace(hashSegment, '$1{sha256}');
}

function sorted(values) {
  assert.ok(Array.isArray(values), 'rights coverage bases must be a list');
  return [...new Set(values)].sort();
}

// Canonical JSON: object keys sorted at every depth, so the digest depends on
// content only, never on insertion order.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonical(value[key]))
        .join(',') +
      '}'
    );
  return JSON.stringify(value === undefined ? null : value);
}

function tuples(entries) {
  const seen = new Map();
  for (const entry of entries) seen.set(canonical(entry), entry);
  return [...seen.keys()].sort().map((key) => seen.get(key));
}

function fileCoverage(files) {
  assert.ok(files && typeof files === 'object', 'rights report files required');
  return tuples(
    Object.entries(files).map(([name, item]) => {
      assert.equal(typeof item.retained, 'boolean', 'rights coverage retained flag required');
      // Retained names are already content identities: a closure change must
      // change the digest. Current names are normalized so rebuilds do not.
      return [item.retained ? name : normalize(name), sorted(item.bases), item.retained];
    })
  );
}

function hostedEditions(editions) {
  return tuples(
    (editions || []).map((item) => ({
      key: item.key,
      status: item.status,
      notice: item.notice,
      presentation: item.presentation || null,
      documents: [...item.documents].map(normalize).sort(),
      resources: (item.resources || []).map((resource) => ({
        path: resource.path,
        sha256: resource.sha256,
        credit: resource.credit ?? null,
        rendition: resource.rendition
          ? {
              ...resource.rendition,
              file: normalize(resource.rendition.file),
            }
          : null,
      })),
    }))
  );
}

function linkedUrls(publications) {
  return Object.fromEntries(
    Object.entries(publications || {}).map(([id, item]) => [id, [...item.urls].sort()])
  );
}

// report: a frozen rights report (rights.cjs compile); manifest: site/rights.json
// read at the report's sourceCommit.
function body(report, manifest) {
  assert.equal(report?.kind, 'release-rights', 'frozen rights report required');
  assert.ok(manifest && typeof manifest === 'object', 'rights manifest required');
  return {
    coverageSchema,
    policy: report.policy,
    bases: report.bases,
    upstreamBoundaries: report.upstreamBoundaries,
    notices: report.notices,
    provenance: report.provenance,
    legalCopies: report.legalCopies,
    publicNotices: [...report.publicNotices].map(normalize).sort(),
    sourceGroups: tuples(
      manifest.sourceGroups.map((group) => [[...group.paths].sort(), sorted(group.bases)])
    ),
    assets: Object.fromEntries(
      Object.entries(manifest.assets).map(([name, item]) => [
        name,
        { sha256: item.sha256, bases: sorted(item.bases) },
      ])
    ),
    coverage: fileCoverage(report.files),
    materials: {
      scope: report.materials?.scope,
      hostedEditions: hostedEditions(report.materials?.hostedEditions),
    },
    linkedPublications: linkedUrls(report.linkedPublications),
    linkedDiscussions: Object.fromEntries(
      Object.entries(report.linkedDiscussions || {}).map(([id, item]) => [id, item.url])
    ),
  };
}

function digest(report, manifest) {
  return crypto
    .createHash('sha256')
    .update(canonical(body(report, manifest)))
    .digest('hex');
}

module.exports = { coverageSchema, normalize, canonical, body, digest };
