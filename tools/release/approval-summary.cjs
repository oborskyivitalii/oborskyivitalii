'use strict';
// Issue 264: what an automatic release's Approve publishes, written to the run
// summary by the job that finishes before the job that waits for the Approve.
// Read-only and informational: a read that fails is named in the summary, and
// the caller ignores any error here, so the release decision never depends on it.
const flow = require('../staging/review-flow.cjs');
const production = require('./edition-archive.cjs').origin;

const stagingURL = 'https://staging.' + flow.project + '.pages.dev/';
const candidatePattern = new RegExp(
  '^https://[a-z0-9-]+\\.' + flow.project.replace(/-/g, '\\-') + '\\.pages\\.dev/?$'
);
const checklist = [
  'The home page, Research, Writing, Talks and Credits open, and the 3D scene loads.',
  'Texts and articles are all there; nothing is missing.',
  'Menu and footer links go where they should.',
  'Compare with ' + production + '/.',
];
const listLimit = 30;
// The planner's first-parent bound (main-restage walkLimit), plus the source.
const walkLimit = require('../staging/main-restage.cjs').walkLimit;
const fileLimit = 300;
const summaryTimeout = 60_000;

// One first-parent commit of main: a PR merge (GitHub's merge commit message,
// title optional) or any other commit, listed by its first line.
function mainCommit(data) {
  const message = String(data.commit?.message || '');
  // String#match, not RegExp#exec: the subprocess rule matches any `.exec(` call.
  const match = message.match(/^Merge pull request #(\d+) from \S+(?:\n+([^\n]*))?/);
  if (match && data.parents.length > 1)
    return { number: Number(match[1]), title: (match[2] || '').trim() || '(no title)' };
  return { number: null, sha: data.sha, title: message.split('\n')[0] || '(no message)' };
}

// What main gained since the production source: its first-parent commits,
// newest first, and the changed site paths (GitHub's comparison lists at most
// 300 files, on its first page only). `complete` is false when the walk did
// not reach the source or the file list was cut short.
async function changes(github, context, base, head) {
  const prs = [];
  let current = head;
  let reached = false;
  for (let step = 0; step <= walkLimit && current; step++) {
    if (current === base) {
      reached = true;
      break;
    }
    const { data } = await github.rest.repos.getCommit({
      ...context.repo,
      ref: current,
      per_page: 1,
    });
    prs.push(mainCommit(data));
    current = data.parents[0]?.sha;
  }
  const { data } = await github.rest.repos.compareCommitsWithBasehead({
    ...context.repo,
    basehead: base + '...' + head,
    per_page: 1,
    page: 1,
  });
  const files = data.files || [];
  const site = new Set();
  for (const file of files)
    for (const name of [file.filename, file.previous_filename])
      if (name?.startsWith('site/')) site.add(name);
  return { prs, site: [...site].sort(), complete: reached && files.length < fileLimit };
}

// The exact page the candidate run published: the URL that its `publish` job
// recorded on its `preview` deployment. null when there is none.
async function candidatePage(github, context, run) {
  const { data: deployments } = await github.rest.repos.listDeployments({
    ...context.repo,
    environment: 'preview',
    sha: run.head_sha,
    per_page: 100,
  });
  const marker = '/actions/runs/' + run.id + '/';
  for (const deployment of deployments) {
    const { data: statuses } = await github.rest.repos.listDeploymentStatuses({
      ...context.repo,
      deployment_id: deployment.id,
      per_page: 100,
    });
    const hit = statuses.find(
      (status) =>
        status.state === 'success' &&
        String(status.log_url || status.target_url || '').includes(marker) &&
        candidatePattern.test(status.environment_url || '')
    );
    if (hit) return hit.environment_url;
  }
  return null;
}

// Each read is attempted on its own; a failure becomes a named gap.
async function attempt(missing, label, read) {
  try {
    return await read();
  } catch (error) {
    missing.push(label + ' (' + String(error?.message || error).split('\n')[0] + ')');
    return null;
  }
}

async function collect(github, context, { main, releasePR, run = null }) {
  const pages = require('../pages/controller.cjs');
  const missing = [];
  const current = await attempt(missing, 'current production', () =>
    pages.activeProduction(github, context)
  );
  const diff = current
    ? await attempt(missing, 'changes since production', () =>
        changes(github, context, current.sourceCommit, main)
      )
    : null;
  const page = run
    ? await attempt(missing, 'candidate page', () => candidatePage(github, context, run))
    : null;
  if (run && !page && !missing.some((item) => item.startsWith('candidate page')))
    missing.push('candidate page (no published preview found for this run)');
  return { main, releasePR, run, current, diff, page, missing };
}

const repositoryURL = 'https://github.com/' + flow.repository;
const commitLink = (sha) =>
  '[`' + String(sha).slice(0, 12) + '`](' + repositoryURL + '/commit/' + sha + ')';

function bounded(items, format) {
  const lines = items.slice(0, listLimit).map(format);
  if (items.length > listLimit) lines.push('- and ' + (items.length - listLimit) + ' more');
  return lines;
}

// Text from commit messages goes into Markdown: keep it on one line and
// stop it from opening HTML elements such as <details>.
const plain = (text) =>
  String(text)
    .replace(/[\r\n]+/g, ' ')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

function intro(approve) {
  return approve === 'preview'
    ? 'Approving `preview` publishes this candidate only to a separate preview address ' +
        '(not indexed; its link appears on this run page). Nothing changes on ' +
        production +
        '. The next run asks for the `production` Approve.'
    : 'Approving `production` publishes this candidate to ' +
        production +
        '. Reject leaves production unchanged.';
}

function identity(approve, facts) {
  const lines = [];
  if (facts.current)
    lines.push(
      '- Production now: `' +
        facts.current.tag +
        '` (source ' +
        commitLink(facts.current.sourceCommit) +
        ')'
    );
  const releasePR = facts.releasePR || facts.diff?.prs[0]?.number;
  lines.push(
    '- To release: main ' + commitLink(facts.main) + (releasePR ? ' from PR #' + releasePR : '')
  );
  if (approve === 'preview')
    lines.push(
      '- Staging site, which showed this main commit after its restage ' +
        '(a later PR staging may have replaced it): ' +
        stagingURL
    );
  if (approve === 'production')
    lines.push(
      facts.page
        ? '- Candidate page: ' + facts.page
        : '- Candidate page: not found here; open the `publish` job of the candidate run ' +
            '(View deployment).'
    );
  if (approve === 'production' && facts.run)
    lines.push('- Candidate run: ' + repositoryURL + '/actions/runs/' + facts.run.id);
  return lines;
}

function commitLine(item) {
  if (item.number) return '- #' + item.number + ' ' + plain(item.title);
  return '- ' + commitLink(item.sha) + ' ' + plain(item.title) + ' (not a PR merge)';
}

function changeLines(diff) {
  if (!diff) return [];
  const lines = ['', '### Commits on main since production (' + diff.prs.length + ')', ''];
  if (!diff.prs.length) lines.push('None.');
  lines.push(...bounded(diff.prs, commitLine), '', '### Site content', '');
  if (diff.site.length) {
    lines.push(diff.site.length + ' path(s) under `site/` changed:');
    lines.push(...bounded(diff.site, (name) => '- `' + name + '`'));
  } else
    lines.push(
      'No path under `site/` changed. Build tools outside `site/` can still change ' +
        'the output, so check the page.'
    );
  if (!diff.complete)
    lines.push(
      '',
      'These lists may be incomplete: there are more commits or files than this summary reads.'
    );
  return lines;
}

function render(approve, facts) {
  const lines = [
    '## What this Approve publishes',
    '',
    intro(approve),
    '',
    ...identity(approve, facts),
    ...changeLines(facts.diff),
    '',
    '### Check before you approve',
    '',
    ...checklist.map((item) => '- [ ] ' + item),
  ];
  if (facts.missing.length)
    lines.push('', 'Not available in this summary: ' + plain(facts.missing.join('; ')) + '.');
  return lines.join('\n') + '\n';
}

// The reads the summary makes, bound to its deadline: each request carries the
// abort signal, and none starts once it has fired, so no request outlives the
// time limit and the job ends on time (AC04). Object.assign keeps the endpoint
// metadata that paginate reads.
const reads = [
  'listDeployments',
  'listDeploymentStatuses',
  'getCommit',
  'compareCommitsWithBasehead',
];
function deadlineClient(github, signal) {
  const withSignal = (params = {}) => {
    signal.throwIfAborted();
    return { ...params, request: { ...params.request, signal } };
  };
  const repos = {};
  for (const name of reads) {
    const method = github.rest.repos[name];
    if (method) repos[name] = Object.assign((params) => method(withSignal(params)), method);
  }
  return {
    rest: { repos },
    paginate: async (method, params) => github.paginate(method, withSignal(params)),
  };
}

async function compose(core, github, context, approve, fields, signal) {
  try {
    const facts = await collect(deadlineClient(github, signal), context, fields);
    // After the deadline nothing is written: the job has already moved on.
    if (signal.aborted) return null;
    core.summary.addRaw(render(approve, facts));
    await core.summary.write();
    return facts;
  } catch (error) {
    if (!signal.aborted) warn(core, 'Approve summary unavailable: ' + (error?.message || error));
    return null;
  }
}

function warn(core, message) {
  try {
    core.warning?.(message);
  } catch {
    // The summary is informational only.
  }
}

// Writes the summary within a time limit; never throws.
async function write(core, github, context, approve, fields, limit = summaryTimeout) {
  const deadline = new AbortController();
  let timer;
  const expired = new Promise((resolve) => {
    timer = setTimeout(() => {
      deadline.abort(Error('Approve summary timed out'));
      warn(core, 'Approve summary timed out');
      resolve(null);
    }, limit);
    timer.unref?.();
  });
  try {
    return await Promise.race([
      compose(core, github, context, approve, fields, deadline.signal),
      expired,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  checklist,
  stagingURL,
  candidatePattern,
  changes,
  candidatePage,
  collect,
  render,
  write,
};
