'use strict';
// Production reuses accepted staging on an identical source tree; it never
// relabels staging reports as tests of the separately compiled production edition.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const artifact = require('../quality/artifact.cjs');
const staging = require('../staging/admission.cjs');
const flow = require('../staging/review-flow.cjs');
const stageGate = require('../quality/staging-gate.cjs');
const motion = require('../quality/color-motion-contract.cjs');
const policy = 'staging-then-smoke-v1';

function names(run, attempt) {
  const suffix = run + '-' + attempt;
  return {
    public: 'site-public-review-' + suffix,
    gate: 'site-gate-full-staging-' + suffix,
    reports: [
      'site-prepublication-staging-' + suffix,
      'site-prepublication-verified-staging-' + suffix,
      ...['host', 'static', 'staging'].map((name) => 'site-reports-' + name + '-staging-' + suffix),
      'site-staging-promotion-' + suffix,
    ],
  };
}

function item(record, expectedName, run) {
  flow.positive(record.id);
  assert.equal(record.name, expectedName);
  assert.equal(record.expired, false, 'staging evidence expired');
  assert.equal(record.workflow_run.id, run.id);
  assert.equal(record.workflow_run.head_sha, run.head_sha);
  assert.match(record.digest, /^sha256:[a-f0-9]{64}$/);
  return {
    id: record.id,
    name: record.name,
    digest: record.digest,
    runId: run.id,
    controller: run.head_sha,
  };
}

const prStagingJobs = {
  target: 'success',
  'begin-admission': 'success',
  build: 'success',
  publish: 'success',
  smoke: 'skipped',
  'full / build': 'success',
  'full / static': 'success',
  'full / host': 'success',
  'full / staging': 'success',
  'full / gate': 'success',
  'stage-evidence': 'skipped',
  promote: 'success',
  'merge-admission': 'success',
};
const recordDerivation = 'eligible-main-record';

async function requireJobs(github, context, runId, attempt, table) {
  const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRunAttempt, {
    ...context.repo,
    run_id: runId,
    attempt_number: attempt,
    per_page: 100,
  });
  for (const [name, conclusion] of Object.entries(table)) {
    const selected = jobs.filter((job) => job.name === name);
    assert.equal(selected.length, 1, 'missing/ambiguous staging job: ' + name);
    assert.equal(selected[0].status, 'completed');
    assert.equal(selected[0].conclusion, conclusion, 'unexpected staging job disposition: ' + name);
  }
}

async function stagingArtifacts(github, context, runId, attempt, run) {
  const records = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, {
    ...context.repo,
    run_id: runId,
    per_page: 100,
  });
  const expected = names(runId, attempt);
  const find = (name) => {
    const selected = records.filter((record) => record.name === name);
    assert.equal(selected.length, 1, 'missing/ambiguous staging artifact: ' + name);
    return item(selected[0], name, run);
  };
  return {
    public: find(expected.public),
    gate: find(expected.gate),
    reports: expected.reports.map(find),
  };
}

// options.requireTrust (default true) and, for the record path, options.download
// and options.runner (tests); the defaults use this job's token and gh.
async function authenticate(github, context, number, source, options = {}) {
  assert.equal(context.repo.owner + '/' + context.repo.repo, flow.repository);
  assert.match(source, /^[a-f0-9]{40}$/);
  const pr = (await github.rest.pulls.get({ ...context.repo, pull_number: flow.positive(number) }))
    .data;
  let merge;
  try {
    merge = await staging.verifyMerge(github, context, pr);
  } catch (error) {
    // Issue 221 AC04: only a drifted merge, or an equal-output merge whose head
    // staging was waived (D-1 carry), falls back to an attested record. A
    // trust-free reader (content-baseline reuse) also reads the record of an
    // owner-merge violation; production keeps requiring owner trust.
    const trustFree = options.requireTrust === false && error.code === staging.ownerViolation;
    if (![staging.treeDiffers, staging.mergedUnstaged].includes(error.code) && !trustFree)
      throw error;
    return authenticateRecord(github, context, pr, source, options);
  }
  assert.ok([merge.testedSource, merge.mergedSource].includes(source), 'wrong staged release PR');
  const commit = (await github.rest.repos.getCommit({ ...context.repo, ref: source })).data;
  assert.equal(commit.commit.tree.sha, merge.sourceTree, 'production source differs from staging');
  const proof = await staging.stagingEvidence(github, context, pr);
  assert.equal(proof.runId, merge.stagingRun);
  assert.equal(proof.attempt, merge.attempt);
  assert.equal(proof.run.triggering_actor.login, context.repo.owner);
  // Owner staging deliberately skips the preview-only smoke and label-only
  // evidence routes. Its original bounded regression is full / staging.
  await requireJobs(github, context, proof.runId, proof.attempt, prStagingJobs);
  return {
    schema: 1,
    kind: 'accepted-staging-source',
    policy,
    pass: true,
    pr: pr.number,
    sourceCommit: source,
    sourceTree: merge.sourceTree,
    testedSource: merge.testedSource,
    mergedSource: merge.mergedSource,
    runId: proof.runId,
    attempt: proof.attempt,
    controller: proof.run.head_sha,
    checkpointCheck: proof.check.id,
    ...(await stagingArtifacts(github, context, proof.runId, proof.attempt, proof.run)),
  };
}

// Issue 221 AC04 (plan revision 3.4, M-3/M-4; D-1): the merged tree differs from
// the tested head, or the head's staging was waived (equal output, no staging run),
// so the attested main eligibility record of the merge commit M names the staging
// run whose bytes equal M's plain output. The production build of M re-proves that
// equality (artifact.cjs --accepted-record). Content-baseline reuse passes the PR
// head as source; production binds the release to M itself (validateRecordPath).
async function authenticateRecord(github, context, pr, source, options) {
  const restage = require('../staging/main-restage.cjs');
  const requireTrust = options.requireTrust ?? true;
  const main = pr.merge_commit_sha;
  assert.ok(
    [pr.head.sha, main].includes(source),
    'release_pr must be the PR whose merge commit is the release SHA'
  );
  const proof = await restage.acceptedFromRecord({
    github,
    context,
    main,
    requireTrust,
    download: options.download || restage.downloader(github, context, process.env.RUNNER_TEMP),
    runner: options.runner,
  });
  assert.equal(proof.record.pr.number, pr.number, 'record names another merged PR');
  const tree = async (ref) =>
    (await github.rest.repos.getCommit({ ...context.repo, ref })).data.commit.tree.sha;
  const sourceTree = await tree(source);
  if (source === main) assert.equal(sourceTree, proof.record.tree, 'record names another tree');
  let testedSource, stagingTree, run, checkpointCheck;
  if (proof.staging.kind === 'pr') {
    const stagedPR = (
      await github.rest.pulls.get({ ...context.repo, pull_number: flow.positive(proof.staging.pr) })
    ).data;
    assert.equal(stagedPR.head.sha, proof.staging.head, 'staged PR head moved');
    const evidence = await staging.stagingEvidence(github, context, stagedPR);
    assert.equal(evidence.runId, proof.staging.run, 'record names another staging run');
    assert.equal(evidence.attempt, proof.staging.attempt, 'record names another staging attempt');
    assert.equal(evidence.run.triggering_actor.login, context.repo.owner);
    await requireJobs(github, context, evidence.runId, evidence.attempt, prStagingJobs);
    testedSource = proof.staging.head;
    run = evidence.run;
    checkpointCheck = evidence.check.id;
  } else {
    run = (await github.rest.actions.getWorkflowRun({ ...context.repo, run_id: proof.staging.run }))
      .data;
    assert.equal(run.id, proof.staging.run);
    assert.equal(run.path, restage.workflow, 'restage run is not Site main restage');
    assert.equal(run.head_branch, 'main');
    assert.equal(run.head_repository?.full_name, flow.repository);
    await requireJobs(
      github,
      context,
      proof.staging.run,
      proof.staging.attempt,
      Object.fromEntries(restage.restageJobs.map((name) => [name, 'success']))
    );
    testedSource = proof.staging.main;
    checkpointCheck = null;
  }
  stagingTree = await tree(testedSource);
  return {
    schema: 1,
    kind: 'accepted-staging-source',
    policy,
    pass: true,
    derivation: recordDerivation,
    requireTrust,
    pr: pr.number,
    sourceCommit: source,
    sourceTree,
    testedSource,
    stagingTree,
    mergedSource: main,
    runId: proof.staging.run,
    attempt: proof.staging.attempt,
    controller: run.head_sha,
    checkpointCheck,
    record: proof.record,
    chain: proof.chain.map((entry) => ({
      main: entry.main,
      run: entry.run,
      attempt: entry.attempt,
      basis: entry.basis,
    })),
    staging: proof.staging,
    ...(await stagingArtifacts(github, context, proof.staging.run, proof.staging.attempt, run)),
  };
}

const identicalEdition = 'production-edition-from-identical-staged-source-tree';
const recordEdition = 'production-edition-from-eligible-main-record';

// The record path: production source is the merge commit M itself, the record
// is production-eligible, and three plain manifests are equal: the record's,
// the production build of M and the staged generation.
function validateRecordPath(manifest, admission) {
  const restage = require('../staging/main-restage.cjs');
  const { authentication } = admission.staging;
  assert.equal(authentication.requireTrust, true, 'production requires an owner-trust record');
  const record = restage.validateRecord(authentication.record);
  assert.ok(
    restage.productionEligible(record),
    'owner-merge violation record: no automatic production'
  );
  assert.equal(
    authentication.sourceCommit,
    authentication.mergedSource,
    'production source must be M'
  );
  assert.equal(record.main, manifest.sourceCommit, 'record names another main commit');
  assert.equal(record.tree, manifest.sourceTree, 'record names another tree');
  assert.match(authentication.stagingTree, /^[a-f0-9]{40}$/);
  const binding = admission.recordBinding;
  assert.ok(binding, 'record path requires its manifest binding');
  assert.equal(binding.algorithm, record.digest.algorithm);
  assert.equal(String(binding.version), String(record.digest.version));
  assert.equal(
    binding.production,
    record.digest.manifestSha256,
    'production output differs from the record'
  );
  assert.equal(
    binding.staged,
    record.digest.manifestSha256,
    'staged generation differs from the record'
  );
}

function validate(manifest, admission, expectedArtifact = null) {
  assert.equal(admission.schema, 1);
  assert.equal(admission.kind, 'production-staging-admission');
  assert.equal(admission.policy, policy);
  assert.equal(admission.fullGate, false, 'staging must not claim the optional full suite');
  require('../quality/validate.cjs').sourceReport(admission, manifest);
  assert.equal(manifest.sourceDirty, false);
  assert.equal(manifest.sourceCommit, manifest.candidateCommit);
  assert.deepEqual(manifest.edition, {
    id: 'production',
    indexable: true,
    origin: 'https://vitaliioborskyi.ai',
  });
  const { authentication, manifest: tested, gate } = admission.staging;
  assert.equal(authentication.schema, 1);
  assert.equal(authentication.kind, 'accepted-staging-source');
  assert.equal(authentication.policy, policy);
  assert.equal(authentication.pass, true);
  const fromRecord = authentication.derivation === recordDerivation;
  assert.ok(fromRecord || authentication.derivation === undefined, 'unknown staging derivation');
  flow.positive(authentication.pr);
  flow.positive(authentication.runId);
  flow.positive(authentication.attempt);
  if (!fromRecord || authentication.staging.kind === 'pr')
    flow.positive(authentication.checkpointCheck);
  else assert.equal(authentication.checkpointCheck, null, 'a restage has no checkpoint check');
  for (const key of ['sourceCommit', 'sourceTree', 'testedSource', 'mergedSource', 'controller'])
    assert.match(authentication[key], /^[a-f0-9]{40}$/);
  if (fromRecord) validateRecordPath(manifest, admission);
  assert.ok(
    [authentication.testedSource, authentication.mergedSource].includes(manifest.sourceCommit)
  );
  assert.equal(authentication.sourceCommit, manifest.sourceCommit);
  assert.equal(authentication.sourceTree, manifest.sourceTree, 'unaccepted production tree');
  assert.equal(
    tested.sourceTree,
    fromRecord ? authentication.stagingTree : manifest.sourceTree,
    'staging/production source trees differ'
  );
  assert.equal(tested.sourceCommit, authentication.testedSource, 'wrong tested staging source');
  assert.deepEqual(tested.edition, { id: 'staging', indexable: false, analytics: false });
  stageGate.validateGate(tested, gate, gate.hostedOrigin);
  if (gate.kind === 'content-staging-gate') {
    require('../quality/content-gate.cjs').admission(tested);
    assert.deepEqual(manifest.contentRelease, tested.contentRelease);
    assert.ok(
      Object.hasOwn(admission, 'publicationBase'),
      'content publication requires an exact predecessor lease'
    );
  }
  if (admission.publicationBase !== undefined && admission.publicationBase !== null) {
    require('./archive.cjs').tag(admission.publicationBase.tag);
    assert.match(admission.publicationBase.sourceCommit, /^[a-f0-9]{40}$/);
    assert.match(admission.publicationBase.publicDigest, /^[a-f0-9]{64}$/);
  }
  const expectedNames = names(authentication.runId, authentication.attempt);
  for (const [record, name] of [
    [authentication.public, expectedNames.public],
    [authentication.gate, expectedNames.gate],
    ...authentication.reports.map((record, index) => [record, expectedNames.reports[index]]),
  ]) {
    flow.positive(record.id);
    assert.equal(record.name, name);
    assert.equal(record.runId, authentication.runId);
    assert.equal(record.controller, authentication.controller);
    assert.match(record.digest, /^sha256:[a-f0-9]{64}$/);
  }
  assert.equal(authentication.reports.length, expectedNames.reports.length);
  const retained = [authentication.public, authentication.gate, ...authentication.reports];
  assert.equal(new Set(retained.map((record) => record.id)).size, retained.length);
  assert.equal(String(gate.githubArtifact.id), String(authentication.public.id));
  assert.equal(
    'sha256:' + gate.githubArtifact.uploadDigest.replace(/^sha256:/, ''),
    authentication.public.digest
  );
  const original = motion.select(tested),
    production = motion.select(manifest);
  assert.equal(original.edition, 'staging');
  assert.equal(production.edition, 'production');
  assert.equal(original.variant.baseEngine, production.variant.baseEngine);
  for (const name of ['theme.js', 'space.js', 'archive.js', 'navigation.js'])
    assert.equal(original.files[name], production.files[name], 'unstaged runtime asset: ' + name);
  assert.equal(admission.derivation, fromRecord ? recordEdition : identicalEdition);
  if (expectedArtifact) {
    flow.positive(admission.githubArtifact.id);
    assert.match(admission.githubArtifact.uploadDigest, /^(?:sha256:)?[a-f0-9]{64}$/);
    assert.equal(String(admission.githubArtifact.id), String(expectedArtifact.artifactId));
    assert.equal(
      admission.githubArtifact.uploadDigest.replace(/^sha256:/, ''),
      expectedArtifact.uploadDigest.replace(/^sha256:/, '')
    );
  }
  return true;
}

function bind(
  directory,
  authenticationFile,
  testedDirectory,
  gateFile,
  publicationBaseFile,
  plainFile = null
) {
  const read = (file) => JSON.parse(fs.readFileSync(file));
  const authentication = read(authenticationFile);
  const fromRecord = authentication.derivation === recordDerivation;
  const manifest = read(path.join(directory, 'artifact.json'));
  const tested = read(path.join(testedDirectory, 'artifact.json'));
  artifact.verify(path.join(directory, 'public'), manifest);
  artifact.verify(path.join(testedDirectory, 'public'), tested);
  require('./edition.cjs').verify(directory, manifest);
  const admission = {
    schema: 1,
    kind: 'production-staging-admission',
    policy,
    pass: true,
    fullGate: false,
    sourceCommit: manifest.sourceCommit,
    sourceTree: manifest.sourceTree,
    candidateCommit: manifest.candidateCommit,
    artifactDigest: manifest.artifactDigest,
    variant: require('../quality/common.cjs').variant(manifest),
    derivation: fromRecord ? recordEdition : identicalEdition,
    ...(publicationBaseFile ? { publicationBase: read(publicationBaseFile) } : {}),
    ...(fromRecord ? { recordBinding: recordBinding(manifest, testedDirectory, plainFile) } : {}),
    staging: { authentication, manifest: tested, gate: read(gateFile) },
  };
  validate(manifest, admission);
  fs.writeFileSync(
    path.join(directory, 'staging-admission.json'),
    JSON.stringify(admission, null, 2) + '\n'
  );
  return admission;
}

// The plain manifest of the production build of M (output-digest.cjs build)
// and of the staged generation, computed here from the bytes.
function recordBinding(manifest, testedDirectory, plainFile) {
  const digest = require('../quality/output-digest.cjs');
  assert.ok(plainFile, 'record path requires the plain build of the release commit');
  const plain = JSON.parse(fs.readFileSync(plainFile));
  assert.equal(plain.kind, 'output-digest-build');
  assert.equal(plain.algorithm, digest.algorithm);
  assert.equal(String(plain.version), String(digest.version));
  assert.equal(plain.side.status, 'built', 'plain build of the release commit failed');
  assert.equal(plain.side.commit, manifest.sourceCommit, 'plain build names another commit');
  return {
    algorithm: digest.algorithm,
    version: digest.version,
    production: plain.side.digest,
    staged: digest.manifest(path.join(testedDirectory, 'generation/public')).digest,
  };
}

function gate(directory, output, expectedArtifact) {
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'artifact.json')));
  artifact.verify(path.join(directory, 'public'), manifest);
  const admission = JSON.parse(fs.readFileSync(path.join(directory, 'staging-admission.json')));
  flow.positive(expectedArtifact.artifactId);
  assert.match(expectedArtifact.uploadDigest, /^(?:sha256:)?[a-f0-9]{64}$/);
  admission.githubArtifact = {
    id: String(expectedArtifact.artifactId),
    uploadDigest: expectedArtifact.uploadDigest,
  };
  validate(manifest, admission, expectedArtifact);
  fs.writeFileSync(output, JSON.stringify(admission, null, 2) + '\n');
  return admission;
}

if (require.main === module) {
  const [mode, directory, ...args] = process.argv.slice(2);
  if (mode === 'bind') bind(directory, ...args);
  else if (mode === 'gate')
    gate(directory, args[0], {
      artifactId: process.env.SITE_ARTIFACT_ID,
      uploadDigest: process.env.SITE_UPLOAD_DIGEST,
    });
  else
    throw Error(
      'Usage: staging-policy.cjs bind PRODUCTION AUTHENTICATION STAGING GATE [BASE [PLAIN]] | gate PRODUCTION OUTPUT'
    );
}
module.exports = {
  policy,
  names,
  prStagingJobs,
  requireJobs,
  recordDerivation,
  authenticate,
  authenticateRecord,
  validateRecordPath,
  validate,
  recordBinding,
  bind,
  gate,
};
