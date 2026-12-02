'use strict';
// Issue 221 AC04: merge drift. After every merge into main the trusted main-only
// workflow site-main-restage.yml decides whether the merged output is already
// staged (staged-head or carried) or must be restaged, and writes one attested
// eligibility record per eligible main commit. Owner decisions D-1, D-2, D-4, D-7.
//
// Authority: a record is trusted only through its Sigstore attestation, signed by
// the record job of site-main-restage.yml on refs/heads/main. Artifact names,
// check runs and the identity workflow's reports are never trusted.
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const path = require('node:path');

const workflow = '.github/workflows/site-main-restage.yml';
const identityWorkflow = '.github/workflows/site-staging-merge.yml';
const recordKind = 'main-eligibility';
const recordVersion = 1;
const bases = ['staged-head', 'carried', 'restaged'];
const trusts = ['owner-merge', 'violation'];
const walkLimit = 50;
const retentionDays = 90;
const inheritedReason = 'inherited owner-merge violation; the restage clears it';
const clearsNote = 'this restage clears an earlier owner-merge violation';

function sha(value, label = 'commit') {
  assert.match(String(value), /^[a-f0-9]{40}$/, 'exact ' + label + ' SHA required');
  return value;
}
// Issue 221 AC04 (Codex review on PR 241; review rounds 10 and 10b): the files
// the post-build Color rendition runs or reads that the plain output manifest
// does not cover. review-flow.rendition() selects the rendition, runs
// color.build() and verifies the result. Those modules are loaded, and each one
// adds itself and its load-time dependencies (module children). The data
// files are the effect styles, the retained-edition manifest and review-flow.cjs
// itself; its own load-time modules (serve, package, hosted and the content
// catalog) serve staging, not the rendition, and stay out. Lazy requires that the rendition never runs (for example the delivery
// modules behind tools/quality/artifact.cjs) stay out. Then a quality or release
// tooling merge with equal output is still carried, as D-7 wants. The test
// "rendition: a real traced Color rendition reads and runs only listed files"
// runs a real rendition with V8 coverage and file tracing. It fails when the
// rendition starts to run or read a file that is not listed here.
const renditionModules = [
  'tools/staging/color.cjs',
  'tools/site/fallback.cjs',
  'tools/site/social-image.cjs',
  'site/engine/article-tags.cjs',
];
const renditionFiles = ['site/retained/manifest.json', 'tools/staging/review-flow.cjs'];
// Listed in a fresh node process: a module's children also grow with lazy
// requires that later run, so a long-lived process would list more.
function renditionInputs(root = path.resolve(__dirname, '../..'), spawn = cp.spawnSync) {
  const script = `
const fs = require('node:fs'), path = require('node:path');
const [root, modules, files] = JSON.parse(process.argv[1]);
const found = new Set(files);
const effectInputs = require(path.join(root, 'tools/site/effects.cjs')).effectInputs;
const walk = (module) => {
  const file = path.relative(root, module.filename).split(path.sep).join('/');
  if (file.startsWith('..') || file.split('/').includes('node_modules') || found.has(file)) return;
  found.add(file);
  module.children.forEach(walk);
};
for (const file of [...modules, ...effectInputs]) {
  const absolute = path.join(root, file);
  if (!/\\.c?js$/.test(file)) {
    if (!fs.existsSync(absolute)) throw new Error('missing rendition input ' + file);
    found.add(file);
    continue;
  }
  require(absolute);
  walk(require.cache[require.resolve(absolute)]);
}
process.stdout.write(JSON.stringify([...found].sort()));
`;
  const result = spawn(
    process.execPath,
    ['-e', script, JSON.stringify([root, renditionModules, renditionFiles])],
    { cwd: root, encoding: 'utf8', maxBuffer: 1 << 20 }
  );
  assert.equal(result.status, 0, 'rendition inputs could not be listed: ' + result.stderr);
  const list = JSON.parse(result.stdout);
  assert.ok(Array.isArray(list) && list.length > renditionFiles.length, 'empty rendition inputs');
  return list;
}
// True when the rendition inputs are identical at commits a and b in the
// checkout. A failure to list the inputs or any git failure is "different", so
// the decision restages.
function sameRendition(a, b, spawn = cp.spawnSync, inputs = renditionInputs) {
  sha(a);
  sha(b);
  let files;
  try {
    files = typeof inputs === 'function' ? inputs() : inputs;
  } catch (error) {
    console.log(
      'Color rendition inputs could not be listed (counted as different): ' + error.message
    );
    return false;
  }
  const result = spawn('git', ['diff', '--quiet', a, b, '--', ...files]);
  if (result.status !== 0 && result.status !== 1)
    console.log(
      'git diff of the Color rendition inputs failed (counted as different): ' +
        String(result.stderr || result.status)
    );
  return result.status === 0;
}
function positive(value) {
  assert.match(String(value), /^[1-9][0-9]*$/, 'positive decimal identity required');
  return Number(value);
}

// The trusted source check for a workflow_run trigger. Anything else is "not a
// merge into main" and ends the run quietly (no merge commit to report on).
function sourceRun(context) {
  const run = context.payload?.workflow_run;
  const full = context.repo.owner + '/' + context.repo.repo;
  if (
    !run ||
    run.path !== identityWorkflow ||
    run.event !== 'pull_request' ||
    run.head_repository?.full_name !== full
  )
    return null;
  return { head: sha(run.head_sha, 'head'), run: positive(run.id) };
}

// AC03: the owner merged by hand and auto-merge was never enabled on the PR
// timeline. The same rule as admission.verifyOwnerMerge, as a boolean.
async function ownerMerge(github, context, pr) {
  try {
    await require('./admission.cjs').verifyOwnerMerge(github, context, pr);
    return !pr.auto_merge;
  } catch (error) {
    if (error.code === require('./admission.cjs').ownerViolation) return false;
    throw error;
  }
}

// Resolve the merged PR and its merge commit by API from the PR head.
async function resolveMerge(github, context, head) {
  sha(head, 'head');
  const { data } = await github.rest.repos.listPullRequestsAssociatedWithCommit({
    ...context.repo,
    commit_sha: head,
    per_page: 100,
  });
  const merged = data.filter(
    (pr) => pr.merged_at && pr.base?.ref === 'main' && pr.head?.sha === head
  );
  if (merged.length !== 1) return null;
  const listed = merged[0];
  // The list endpoint may omit merge details: read the PR itself.
  const pr = (await github.rest.pulls.get({ ...context.repo, pull_number: listed.number })).data;
  if (!pr.merged || pr.base.ref !== 'main' || pr.head.sha !== head) return null;
  const main = sha(pr.merge_commit_sha, 'merge commit');
  if (!(await reachable(github, context, main))) return null;
  return {
    pr: { number: pr.number, head },
    main,
    ownerMerge: await ownerMerge(github, context, pr),
    body: pr.body || '',
  };
}

async function reachable(github, context, commit) {
  const { data } = await github.rest.repos.compareCommitsWithBasehead({
    ...context.repo,
    basehead: commit + '...main',
    per_page: 1,
  });
  return data.status === 'ahead' || data.status === 'identical';
}

async function commitInfo(github, context, commit) {
  const { data } = await github.rest.repos.getCommit({ ...context.repo, ref: commit });
  return {
    sha: sha(data.sha),
    tree: sha(data.commit.tree.sha, 'tree'),
    parents: data.parents.map((x) => sha(x.sha)),
  };
}

// First-parent chain from `from` (inclusive) down at most `limit` commits.
async function firstParents(github, context, from, limit = walkLimit) {
  const chain = [];
  let current = from;
  while (current && chain.length < limit) {
    const info = await commitInfo(github, context, current);
    chain.push(info);
    current = info.parents[0];
  }
  return chain;
}

// The owner-merge status of a first-parent main commit, by its merged PR.
// null: no merged PR names it (direct push or unresolvable): callers fail closed.
async function mergeTrust(github, context, commit) {
  const { data } = await github.rest.repos.listPullRequestsAssociatedWithCommit({
    ...context.repo,
    commit_sha: commit,
    per_page: 100,
  });
  const merged = data.filter((pr) => pr.merged_at && pr.merge_commit_sha === commit);
  if (merged.length !== 1) return null;
  const pr = (await github.rest.pulls.get({ ...context.repo, pull_number: merged[0].number })).data;
  return (await ownerMerge(github, context, pr)) ? 'owner-merge' : 'violation';
}

// Trust of a non-restaged record over the first-parent commits in its range.
// `range` lists the commits after the source (exclusive) up to M (inclusive),
// newest first. `cleared` holds commits with their own restaged owner-trust
// record: such a restage staged main's whole output, so it clears every older
// commit of the range (and the source's taint) and the walk stops there.
function rangeTrust(sourceTrust, range, cleared = new Set()) {
  for (const entry of range) {
    if (entry.trust === null) return null;
    if (entry.trust === 'violation') return 'violation';
    if (cleared.has(entry.sha)) return 'owner-merge';
  }
  return sourceTrust === 'violation' ? 'violation' : 'owner-merge';
}

// The decision for merge commit M. Pure: every input is gathered by the caller.
// - violation: M itself is an owner-merge violation (always restages, AC03).
// - stagedHead: {accepted, equal, twoParent, range} or null.
// - carried: {record, equal, range} for the nearest recorded ancestor L, or null.
// - descendant: an attested record exists for a newer main commit.
// - hint: why evaluate found nothing to record (shown when no other cause applies).
const unresolvedReason =
  'a direct push or unresolved commit in the range; restaged instead of recording';
function decide({ main, ownerTrust, stagedHead, carried, descendant, hint = null }) {
  sha(main);
  let cause = null;
  if (descendant) return { action: 'superseded', reason: 'superseded by ' + descendant };
  if (ownerTrust === 'violation')
    return {
      action: 'restage',
      reason: 'owner-merge violation always restages',
      trust: 'violation',
    };
  let inherited = false;
  if (stagedHead?.accepted && stagedHead.twoParent && stagedHead.equal) {
    const trust = rangeTrust('owner-merge', stagedHead.range, stagedHead.cleared);
    if (trust === 'violation') inherited = true;
    else if (!trust) cause = unresolvedReason;
    else
      return {
        action: 'record',
        basis: 'staged-head',
        trust,
        from: {
          kind: 'staging',
          head: stagedHead.head,
          run: stagedHead.run,
          attempt: stagedHead.attempt,
        },
      };
  }
  if (carried?.record && carried.equal) {
    const trust = rangeTrust(carried.record.trust, carried.range, carried.cleared);
    if (trust === 'violation') inherited = true;
    else if (!trust) cause = unresolvedReason;
    else
      return {
        action: 'record',
        basis: 'carried',
        trust,
        from: {
          kind: 'record',
          main: carried.record.main,
          run: carried.record.run,
          attempt: carried.record.attempt,
        },
      };
  }
  // An owner merge that would inherit a violation from its range or source is
  // restaged instead: its own restaged owner record then clears the taint.
  if (inherited) return { action: 'restage', reason: inheritedReason, trust: 'owner-merge' };
  if (!cause && carried?.record && !carried.equal)
    cause =
      (carried.renditionDiffers
        ? 'the Color rendition inputs differ from the record of '
        : 'drift: output differs from the record of ') + String(carried.record.main).slice(0, 12);
  return { action: 'restage', reason: cause || hint || 'drift', trust: 'owner-merge' };
}

function record(fields) {
  const value = {
    kind: recordKind,
    version: recordVersion,
    main: sha(fields.main),
    tree: sha(fields.tree, 'tree'),
    digest: {
      algorithm: fields.digest.algorithm,
      version: fields.digest.version,
      manifestSha256: fields.digest.manifestSha256,
    },
    basis: fields.basis,
    from: fields.from || null,
    trust: fields.trust,
    pr: { number: positive(fields.pr.number), head: sha(fields.pr.head, 'head') },
    run: positive(fields.run),
    attempt: positive(fields.attempt),
    controller: sha(fields.controller, 'controller'),
  };
  return validateRecord(value);
}

function validateRecord(value) {
  assert.equal(value.kind, recordKind, 'not a main eligibility record');
  assert.equal(value.version, recordVersion, 'unsupported main eligibility record version');
  sha(value.main);
  sha(value.tree, 'tree');
  assert.match(String(value.digest?.manifestSha256), /^[a-f0-9]{64}$/, 'record digest required');
  assert.ok(value.digest.algorithm && value.digest.version, 'record digest algorithm required');
  assert.ok(bases.includes(value.basis), 'unknown record basis');
  assert.ok(trusts.includes(value.trust), 'unknown record trust');
  if (value.basis === 'restaged') assert.equal(value.from, null, 'a restaged record has no source');
  else {
    assert.ok(value.from, 'a ' + value.basis + ' record needs its source');
    assert.equal(value.from.kind, value.basis === 'carried' ? 'record' : 'staging');
    positive(value.from.run);
    positive(value.from.attempt);
  }
  positive(value.pr.number);
  sha(value.pr.head, 'head');
  positive(value.run);
  positive(value.attempt);
  return value;
}

// AC03: no automatic production after an owner-merge violation, and a carry
// never launders that taint.
function productionEligible(value) {
  return validateRecord(value).trust === 'owner-merge';
}

function artifactName(main, run, attempt) {
  return recordKind + '-' + sha(main) + '-' + positive(run) + '-' + positive(attempt);
}

// Several records for one main commit: the highest run, then attempt, wins.
function choose(records) {
  return records.slice().sort((a, b) => b.run - a.run || b.attempt - a.attempt)[0] || null;
}

// Candidate record artifacts from completed main runs of this workflow whose
// record job succeeded in the artifact's attempt, keyed by main commit.
// Authenticity is decided by the attestation (verifyAttestation), never by
// these listings alone.
async function recordIndex(github, context, now = Date.now()) {
  // Records live 90 days (artifact retention): older runs cannot hold one.
  const since = new Date(now - retentionDays * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const runs = await github.paginate(github.rest.actions.listWorkflowRuns, {
    ...context.repo,
    workflow_id: workflow.split('/').pop(),
    branch: 'main',
    status: 'completed',
    created: '>=' + since,
    per_page: 100,
  });
  const index = new Map();
  for (const run of runs) {
    if (run.path !== workflow || run.head_branch !== 'main') continue;
    if (!['workflow_run', 'workflow_dispatch'].includes(run.event)) continue;
    const artifacts = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, {
      ...context.repo,
      run_id: run.id,
    });
    for (const artifact of artifacts) {
      const match = artifact.name.match(/^main-eligibility-([a-f0-9]{40})-([0-9]+)-([0-9]+)$/);
      if (!match || Number(match[2]) !== run.id || artifact.expired) continue;
      const attempt = Number(match[3]);
      const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRunAttempt, {
        ...context.repo,
        run_id: run.id,
        attempt_number: attempt,
        per_page: 100,
      });
      if (!jobs.some((job) => job.name === 'record' && job.conclusion === 'success')) continue;
      const list = index.get(match[1]) || [];
      list.push({ run: run.id, attempt, artifact: { id: artifact.id, name: artifact.name } });
      index.set(match[1], list);
    }
  }
  return index;
}
async function recordCandidates(github, context, main, index = null) {
  sha(main);
  return ((index || (await recordIndex(github, context))).get(main) || []).slice();
}

// The certificate identity a record attestation must carry.
function signerIdentity(context) {
  return (
    'https://github.com/' +
    context.repo.owner +
    '/' +
    context.repo.repo +
    '/' +
    workflow +
    '@refs/heads/main'
  );
}

// Verify a downloaded record file with gh attestation verify and bind the
// certificate's run invocation and event to the record. Returns the record.
function verifyAttestation(context, file, expected, runner = cp.spawnSync) {
  const repository = context.repo.owner + '/' + context.repo.repo;
  const result = runner(
    'gh',
    [
      'attestation',
      'verify',
      file,
      '--repo',
      repository,
      '--cert-identity',
      signerIdentity(context),
      '--cert-oidc-issuer',
      'https://token.actions.githubusercontent.com',
      '--deny-self-hosted-runners',
      '--format',
      'json',
    ],
    { encoding: 'utf8', timeout: 120000, maxBuffer: 16 * 1024 * 1024 }
  );
  assert.equal(
    result.status,
    0,
    'record attestation did not verify: ' + (result.stderr || '').trim()
  );
  const verified = JSON.parse(result.stdout);
  assert.ok(Array.isArray(verified) && verified.length, 'no verified attestation');
  const certificate = certificateOf(verified[0]);
  const invocation = String(certificate.runInvocationURI || '');
  const want =
    'https://github.com/' +
    repository +
    '/actions/runs/' +
    expected.run +
    '/attempts/' +
    expected.attempt;
  assert.equal(invocation, want, 'attestation was signed by another run attempt');
  assert.ok(
    ['workflow_run', 'workflow_dispatch'].includes(certificate.githubWorkflowTrigger),
    'attestation was signed from an unexpected event'
  );
  assert.equal(
    certificate.sourceRepositoryRef,
    'refs/heads/main',
    'attestation was not signed on main'
  );
  assert.equal(
    certificate.buildConfigURI,
    signerIdentity(context),
    'attestation build config differs'
  );
  return certificate;
}

function certificateOf(entry) {
  const result = entry?.verificationResult?.signature?.certificate;
  assert.ok(result, 'attestation has no certificate summary');
  return result;
}

// Read, verify and validate one record candidate. `download(artifactId)` returns
// the path of the extracted record file and its parsed JSON.
async function authenticateCandidate(context, candidate, main, download, runner) {
  const { file, value } = await download(candidate.artifact.id);
  verifyAttestation(context, file, candidate, runner);
  validateRecord(value);
  assert.equal(value.main, main, 'record names another main commit');
  assert.equal(value.run, candidate.run, 'record names another run');
  assert.equal(value.attempt, candidate.attempt, 'record names another attempt');
  return value;
}

// The authenticated record for M, or null.
async function authenticateEligibility(github, context, main, download, runner, index = null) {
  const candidates = await recordCandidates(github, context, main, index);
  const records = [];
  for (const candidate of candidates) {
    try {
      records.push(await authenticateCandidate(context, candidate, main, download, runner));
    } catch (error) {
      // An unverifiable candidate is ignored; it never becomes authority.
      if (process.env.GITHUB_ACTIONS) console.log('::warning::ignored record: ' + error.message);
    }
  }
  return choose(records);
}

// The jobs a restage attempt must have passed before production may use its
// staged package (plan revision 3.4, M-3). The record attestation stands in
// for the PR staging checkpoint check.
// The output job is not required: it only informs the decision, and the
// production candidate re-proves the plain manifest of M itself.
const restageJobs = [
  'resolve',
  'decide',
  'candidate',
  'build',
  'publish',
  'full / build',
  'full / static',
  'full / host',
  'full / staging',
  'full / gate',
  'deploy-lock',
  'promote',
  'record',
];

// Download one artifact by id with the API token of the calling job and
// extract it into a fresh directory. Returns the single JSON file inside.
function downloader(github, context, temporaryRoot = require('node:os').tmpdir()) {
  const fs = require('node:fs'),
    path = require('node:path');
  return async (id) => {
    const response = await github.rest.actions.downloadArtifact({
      ...context.repo,
      artifact_id: positive(id),
      archive_format: 'zip',
    });
    const directory = fs.mkdtempSync(path.join(temporaryRoot, 'main-record-'));
    const zip = path.join(directory, 'record.zip');
    fs.writeFileSync(zip, Buffer.from(response.data));
    const extracted = path.join(directory, 'x');
    const result = cp.spawnSync('unzip', ['-q', zip, '-d', extracted], { encoding: 'utf8' });
    assert.equal(result.status, 0, 'record artifact did not extract: ' + (result.stderr || ''));
    const names = fs.readdirSync(extracted).filter((name) => name.endsWith('.json'));
    assert.equal(names.length, 1, 'a record artifact holds exactly one JSON file');
    const file = path.join(extracted, names[0]);
    return { file, value: JSON.parse(fs.readFileSync(file, 'utf8')) };
  };
}

// The attested record for M and the staging run that holds its bytes.
// Carried records are followed to the restaged or staged-head record they
// came from; every link is authenticated by its own attestation.
// requireTrust: production (true) refuses owner-merge violation records;
// content-baseline reuse (false) accepts them, since it never publishes alone.
async function acceptedFromRecord({
  github,
  context,
  main,
  requireTrust,
  download,
  runner,
  index = null,
}) {
  sha(main);
  assert.equal(typeof requireTrust, 'boolean', 'requireTrust must be stated');
  const records = index || (await recordIndex(github, context));
  const record = await authenticateEligibility(github, context, main, download, runner, records);
  assert.ok(record, 'no attested main eligibility record for ' + main);
  if (requireTrust)
    assert.ok(productionEligible(record), 'owner-merge violation record: no automatic production');
  const chain = [record];
  let current = record;
  while (current.basis === 'carried') {
    assert.ok(chain.length < walkLimit, 'carried record chain exceeds its bound');
    const source = current.from;
    const candidate = (await recordCandidates(github, context, sha(source.main), records)).find(
      (entry) => entry.run === source.run && entry.attempt === source.attempt
    );
    assert.ok(candidate, 'carried record source is missing or expired: ' + source.main);
    current = await authenticateCandidate(context, candidate, source.main, download, runner);
    assert.equal(
      current.digest.manifestSha256,
      record.digest.manifestSha256,
      'carried chain changed output'
    );
    chain.push(current);
  }
  const staging =
    current.basis === 'restaged'
      ? {
          kind: 'restage',
          main: current.main,
          tree: current.tree,
          run: current.run,
          attempt: current.attempt,
        }
      : {
          kind: 'pr',
          pr: current.pr.number,
          head: sha(current.from.head, 'head'),
          run: current.from.run,
          attempt: current.from.attempt,
        };
  return { record, chain, staging };
}

// The shared lookups of one evaluation: the record index and a memo of
// authenticated records.
async function evaluationContext({ github, context, merge, head, git, download, runner }) {
  const index = await recordIndex(github, context);
  const verified = new Map();
  const authentic = async (commit) => {
    if (!verified.has(commit))
      verified.set(
        commit,
        await authenticateEligibility(github, context, commit, download, runner, index)
      );
    return verified.get(commit);
  };
  return {
    github,
    context,
    head,
    merge,
    git,
    download,
    runner,
    index,
    authentic,
    main: sha(merge.main),
    ownerTrust: merge.ownerMerge ? 'owner-merge' : 'violation',
  };
}

// A newer main commit with its own record supersedes this decision.
async function supersededBy(ctx) {
  const { github, context, main, index, authentic } = ctx;
  const tip = (await github.rest.repos.getBranch({ ...context.repo, branch: 'main' })).data.commit
    .sha;
  if (tip === main) return null;
  for (const entry of await firstParents(github, context, tip)) {
    if (entry.sha === main) return null;
    if (index.has(entry.sha) && (await authentic(entry.sha))) return entry.sha;
  }
  return null;
}

// Best-effort disclosure (AC03): does an owner-trust restage of M clear an
// earlier violation? Walks M's first parents back to the newest owner-trust
// record (restaged, staged-head or carried: each already covers older history),
// within walkLimit. A lookup error means no note; it never decides anything.
async function clearsViolation(ctx) {
  const { github, context, head, index, authentic, ownerTrust } = ctx;
  if (ownerTrust !== 'owner-merge' || !head.parents[0]) return false;
  try {
    for (const entry of await firstParents(github, context, head.parents[0])) {
      const listed = index.has(entry.sha);
      const value = listed ? await authentic(entry.sha) : null;
      if (value?.trust === 'owner-merge') return false;
      if (value?.trust === 'violation') return true;
      if ((await mergeTrust(github, context, entry.sha)) === 'violation') return true;
      // A listed owner-merge record that does not authenticate may have cleared
      // older history: stop without a note rather than claim a clearing.
      if (listed && !value) return false;
    }
  } catch {
    return false;
  }
  return false;
}

// Trust entries and restaged owner-trust clearing points of a first-parent range.
async function rangeInputs(ctx, commits) {
  const { github, context, main, index, authentic, ownerTrust } = ctx;
  const range = [],
    cleared = new Set();
  for (const commit of commits) {
    range.push({
      sha: commit,
      trust: commit === main ? ownerTrust : await mergeTrust(github, context, commit),
    });
    const value = index.has(commit) ? await authentic(commit) : null;
    if (value?.basis === 'restaged' && value.trust === 'owner-merge') cleared.add(commit);
  }
  return { range, cleared };
}

// The staged-head input: H's accepted PR staging, an equal comparison, the
// range from the merge-base, and PR staging evidence that outlives the margin.
async function stagedHeadInput(ctx, stagedHead, compareEqual) {
  const { github, context, head, merge, git, main } = ctx;
  const twoParent = head.parents.length === 2 && head.parents[1] === merge.pr.head;
  if (!stagedHead || !twoParent || compareEqual !== true) return { staged: null, hint: null };
  // The plain manifest is taken before the Color rendition, so its inputs are
  // compared separately: the staged rendition must be the one M delivers.
  if (git.sameRendition(merge.pr.head, main) !== true)
    return { staged: null, hint: 'the Color rendition inputs differ from the staged head' };
  const base = git.mergeBase(merge.pr.head, head.parents[0]);
  const commits = base ? git.firstParentRange(base, main) : null;
  if (!commits) return { staged: null, hint: null };
  const lasts = await evidenceLasts(github, context, {
    basis: 'staged-head',
    from: { run: stagedHead.run, attempt: stagedHead.attempt },
  });
  if (!lasts) return { staged: null, hint: 'the staged head evidence expires within the margin' };
  return {
    staged: {
      accepted: true,
      twoParent,
      equal: true,
      head: merge.pr.head,
      run: stagedHead.run,
      attempt: stagedHead.attempt,
      ...(await rangeInputs(ctx, commits)),
    },
    hint: null,
  };
}

// The carried input: the nearest recorded first-parent ancestor L whose chain
// production can still follow (bound and artifact retention).
async function carriedInput(ctx, output) {
  const { github, context, head, git, main, index, authentic, download, runner } = ctx;
  if (!head.parents[0]) return { carried: null, hint: null };
  for (const entry of await firstParents(github, context, head.parents[0])) {
    const value = index.has(entry.sha) ? await authentic(entry.sha) : null;
    if (!value) continue;
    if (!(await chainFollows(github, context, value, download, runner, index)))
      return {
        carried: null,
        hint:
          'the record chain of ' +
          entry.sha.slice(0, 12) +
          ' cannot be followed (bound or staging evidence lifetime)',
      };
    const commits = git.firstParentRange(entry.sha, main);
    // A range git cannot list is unresolved (trust null), not an output drift.
    const inputs = commits
      ? await rangeInputs(ctx, commits)
      : { range: [{ sha: main, trust: null }], cleared: new Set() };
    const plain =
      value.digest.algorithm === output.algorithm &&
      String(value.digest.version) === String(output.version) &&
      value.digest.manifestSha256 === output.manifestSha256;
    // The Color rendition inputs of L and M must match too (see stagedHeadInput).
    const rendition = plain && git.sameRendition(entry.sha, main) === true;
    return {
      carried: {
        record: value,
        equal: plain && rendition,
        renditionDiffers: plain && !rendition,
        ...inputs,
      },
      hint: null,
    };
  }
  return { carried: null, hint: 'no record to carry (bootstrap, or none within the walk)' };
}

// Gather every input of decide() for merge commit M and return the decision.
// - merge: resolveMerge() result; head: commitInfo(M).
// - output: {status, manifestSha256, algorithm, version} of M's plain build.
// - compareEqual: true when compare(H, M) computed in this run is equal.
// - stagedHead: {run, attempt} of H's accepted PR staging, or null.
// - mergeBase(a, b) and firstParentRange(from, to) use the controller checkout;
//   sameRendition(a, b) is true when the Color rendition inputs (renditionInputs)
//   are identical at both commits.
async function evaluate(args) {
  const { merge, output, compareEqual, stagedHead, force = false } = args;
  sha(merge.main);
  // D-7: an owner dispatch is a retry and always restages (it also resets a
  // carried chain that can no longer be followed). It keeps M's own trust; no
  // lookup can make it fail: the clearing note is best-effort.
  if (force) {
    let note;
    try {
      note = await clearsViolation(await evaluationContext(args));
    } catch {
      note = false;
    }
    return {
      action: 'restage',
      reason: 'owner dispatch retry' + (note ? '; ' + clearsNote : ''),
      trust: merge.ownerMerge ? 'owner-merge' : 'violation',
    };
  }
  const ctx = await evaluationContext(args);
  const newer = await supersededBy(ctx);
  if (newer) return { action: 'superseded', reason: 'superseded by ' + newer };
  const usable = output?.status === 'built' && /^[a-f0-9]{64}$/.test(output.manifestSha256 || '');
  const fromHead = usable
    ? await stagedHeadInput(ctx, stagedHead, compareEqual)
    : { staged: null, hint: 'the plain build of main failed' };
  const fromRecord = usable ? await carriedInput(ctx, output) : { carried: null, hint: null };
  const decision = decide({
    main: ctx.main,
    ownerTrust: ctx.ownerTrust,
    stagedHead: fromHead.staged,
    carried: fromRecord.carried,
    descendant: null,
    hint: fromHead.hint || fromRecord.hint,
  });
  // Any owner-trust restage stages main's whole output, so it clears an earlier
  // violation whatever its cause; the status says so.
  const clears =
    decision.action === 'restage' &&
    decision.trust === 'owner-merge' &&
    decision.reason !== inheritedReason &&
    (await clearsViolation(ctx));
  if (clears) decision.reason += '; ' + clearsNote;
  return decision;
}

// True when the carried links below `value` resolve to a restaged or staged-head
// record within walkLimit - 1 links, so a carry from it stays readable.
async function chainFollows(github, context, value, download, runner, index) {
  let current = value,
    links = 1;
  try {
    while (current.basis === 'carried') {
      if (++links >= walkLimit) return false;
      const source = current.from;
      const candidate = (await recordCandidates(github, context, source.main, index)).find(
        (entry) => entry.run === source.run && entry.attempt === source.attempt
      );
      if (!candidate) return false;
      current = await authenticateCandidate(context, candidate, source.main, download, runner);
      if (current.digest.manifestSha256 !== value.digest.manifestSha256) return false;
    }
    return await evidenceLasts(github, context, current);
  } catch {
    return false;
  }
}

// The staging evidence production reuses (staging-policy names(): public, gate,
// reports, promotion) is kept 30 days, less than the records. A carry needs it
// to outlive a margin, so production never meets an eligible record whose
// evidence has expired; otherwise the merge restages and starts a new chain.
const evidenceMarginDays = 7;
async function evidenceLasts(github, context, root, now = Date.now()) {
  const run = root.basis === 'restaged' ? root.run : root.from.run;
  const attempt = root.basis === 'restaged' ? root.attempt : root.from.attempt;
  const expected = require('../release/staging-policy.cjs').names(run, attempt);
  const artifacts = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, {
    ...context.repo,
    run_id: run,
    per_page: 100,
  });
  const until = now + evidenceMarginDays * 24 * 3600 * 1000;
  return [expected.public, expected.gate, ...expected.reports].every((name) => {
    const found = artifacts.filter((artifact) => artifact.name === name);
    return found.length === 1 && !found[0].expired && Date.parse(found[0].expires_at || '') > until;
  });
}

// The accepted PR staging of the merged head, held to the same conditions as
// production reads it (staging-policy authenticateRecord): owner-triggered and
// the PR staging job table. Otherwise no staged-head record is written.
async function stagedHeadEvidence(github, context, pr) {
  const evidence = await require('./admission.cjs').stagingEvidence(github, context, pr);
  const policy = require('../release/staging-policy.cjs');
  assert.equal(
    evidence.run.triggering_actor?.login,
    context.repo.owner,
    'PR staging was not triggered by the owner'
  );
  await policy.requireJobs(github, context, evidence.runId, evidence.attempt, policy.prStagingJobs);
  return { run: positive(evidence.runId), attempt: positive(evidence.attempt) };
}

// Markdown for the decide summary, the Main staging check and the PR/issue comment.
function statusText(outcome, main) {
  const short = String(main).slice(0, 12);
  if (outcome.action === 'restage')
    return (
      'Main `' + short + '` needs a restage (' + outcome.reason + '); the restage jobs run next.'
    );
  if (outcome.action === 'record')
    return (
      'Main `' +
      short +
      '` is eligible (' +
      outcome.basis +
      (outcome.trust === 'violation' ? ', owner-merge violation: no automatic production' : '') +
      ').'
    );
  if (outcome.action === 'restaged')
    return (
      'Main `' +
      short +
      '` was restaged and is eligible' +
      (outcome.trust === 'violation' ? ' (owner-merge violation: no automatic production)' : '') +
      '.' +
      (outcome.reason && outcome.reason !== inheritedReason
        ? ' Cause: ' + outcome.reason.replace('; ' + clearsNote, '') + '.'
        : '') +
      ([inheritedReason, clearsNote].some((note) => String(outcome.reason || '').includes(note))
        ? ' This restage cleared an earlier owner-merge violation in main history: the changes of' +
          ' that violation are now part of an owner-staged main and eligible for production.'
        : '')
    );
  if (outcome.action === 'superseded') return 'Main `' + short + '`: ' + outcome.reason + '.';
  if (outcome.action === 'disabled') return 'Main `' + short + '`: staging is disabled; no record.';
  return (
    'Main `' +
    short +
    (outcome.step === 'record'
      ? '` recording failed: '
      : outcome.step === 'restage'
        ? '` restage failed: '
        : '` decision failed: ') +
    (outcome.reason || 'see the run') +
    (outcome.mainMoved
      ? '. Main has moved on, so a dispatch for this SHA is refused; the newer main is decided' +
        ' by its own run. If that run fails the same way, fix the cause in a new PR.'
      : '. Retry by dispatching Site main restage with this SHA while it is still main.')
  );
}

// The final outcome of a run for the Main staging check, from job results.
// A restage overtaken by a newer main ends neutral (superseded), never red:
// that newer main is decided by its own run and a dispatch for this SHA is refused.
// gates: {job: result} of the jobs whose failure is never caused by main moving
// (decide, candidate, staging-source-shard, build, full, record). publish, deploy-lock and
// promote refuse by design once main moved, so they are not gates.
function outcome({ disabled, action, decision = {}, record, promote, mainMoved, gates = {} }) {
  if (disabled) return { outcome: { action: 'disabled' }, conclusion: 'neutral' };
  if (action === 'superseded') return { outcome: decision, conclusion: 'neutral' };
  // The decide group cancels an older queued decision for the same commit: a newer
  // run decides it. Neutral; a timeout may also end as cancelled, so while M is still
  // main the PR is told (notify) and a dispatch remains if no other run follows.
  if (!action && gates.decide === 'cancelled')
    return {
      outcome: {
        action: 'superseded',
        notify: !mainMoved,
        reason: mainMoved
          ? 'the decision was cancelled after main moved; the newer main is decided by its own run'
          : 'the decision was cancelled (a newer run for this commit decides it, or it timed' +
            ' out; dispatch Site main restage if no other run follows)',
      },
      conclusion: 'neutral',
    };
  if (action === 'record' && record === 'success')
    return { outcome: decision, conclusion: 'success' };
  if (action === 'restage' && record === 'success')
    return {
      outcome: { action: 'restaged', trust: decision.trust, reason: decision.reason },
      conclusion: 'success',
    };
  const failedGates = Object.keys(gates).filter((name) => gates[name] === 'failure');
  // A build, shard, check or record job that actually failed stays red even if main moved.
  if (mainMoved && !failedGates.length)
    return {
      outcome: {
        action: 'superseded',
        reason:
          'main moved past this commit before the run finished; the newer main is decided by its own run',
      },
      conclusion: 'neutral',
    };
  let reason = 'the decision did not finish';
  if (action === 'record')
    reason = failedGates.includes('record')
      ? 'the record job failed'
      : 'the record job did not finish';
  if (action === 'restage')
    reason =
      promote === 'success'
        ? 'the record job failed after promotion'
        : failedGates.length
          ? 'the restage failed in ' + failedGates.join(', ')
          : promote === 'failure'
            ? 'promotion failed'
            : 'the restage did not reach promotion (' + (promote || 'not run') + ')';
  return {
    outcome: { action: 'failed', step: action, reason, mainMoved: Boolean(mainMoved) },
    conclusion: 'failure',
  };
}

// The owning issue named by a References/Refs line of the PR body, if any.
function owningIssue(body) {
  const match = String(body || '').match(/^\s*(?:Refs|References)\s*#([0-9]+)\b/im);
  return match ? Number(match[1]) : null;
}

module.exports = {
  renditionInputs,
  sameRendition,
  workflow,
  identityWorkflow,
  recordKind,
  recordVersion,
  walkLimit,
  inheritedReason,
  unresolvedReason,
  clearsNote,
  stagedHeadEvidence,
  sourceRun,
  ownerMerge,
  resolveMerge,
  reachable,
  commitInfo,
  firstParents,
  mergeTrust,
  rangeTrust,
  decide,
  evaluate,
  record,
  validateRecord,
  productionEligible,
  artifactName,
  choose,
  recordIndex,
  recordCandidates,
  signerIdentity,
  verifyAttestation,
  authenticateCandidate,
  authenticateEligibility,
  restageJobs,
  downloader,
  acceptedFromRecord,
  statusText,
  outcome,
  chainFollows,
  evidenceLasts,
  owningIssue,
};
