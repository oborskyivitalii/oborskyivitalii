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
const compareLimit = 3;

// Merged PRs (from GitHub's merge commit messages) and changed site paths
// between the production source and main. `complete` is false when GitHub
// cut the commit or file list short.
async function changes(github, context, base, head) {
  const commits = [];
  let data;
  for (let page = 1; page <= compareLimit; page++) {
    data = (
      await github.rest.repos.compareCommitsWithBasehead({
        ...context.repo,
        basehead: base + '...' + head,
        per_page: 100,
        page,
      })
    ).data;
    commits.push(...data.commits);
    if (commits.length >= data.total_commits || data.commits.length === 0) break;
  }
  const prs = new Map();
  for (const item of commits) {
    const match = /^Merge pull request #(\d+) from \S+\n+([^\n]*)/.exec(item.commit.message);
    if (match && item.parents.length > 1 && !prs.has(Number(match[1])))
      prs.set(Number(match[1]), match[2].trim() || '(no title)');
  }
  const files = data.files || [];
  const site = new Set();
  for (const file of files)
    for (const name of [file.filename, file.previous_filename])
      if (name?.startsWith('site/')) site.add(name);
  return {
    prs: [...prs].map(([number, title]) => ({ number, title })),
    site: [...site].sort(),
    complete: commits.length >= data.total_commits && files.length < 300,
  };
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

function intro(approve) {
  return approve === 'preview'
    ? 'Approving `preview` publishes this candidate only to a private preview address. ' +
        'Nothing changes on ' +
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
  lines.push(
    '- To release: main ' +
      commitLink(facts.main) +
      (facts.releasePR ? ' from PR #' + facts.releasePR : '')
  );
  if (approve === 'preview')
    lines.push('- The same main commit on staging, available now: ' + stagingURL);
  if (approve === 'production' && facts.page) lines.push('- Candidate page: ' + facts.page);
  if (approve === 'production' && facts.run)
    lines.push('- Candidate run: ' + repositoryURL + '/actions/runs/' + facts.run.id);
  return lines;
}

function changeLines(diff) {
  if (!diff) return [];
  const lines = ['', '### Merged PRs since production (' + diff.prs.length + ')', ''];
  if (!diff.prs.length) lines.push('None found in the merge commits.');
  lines.push(
    ...bounded(diff.prs, (pr) => '- #' + pr.number + ' ' + pr.title.replace(/[\r\n]+/g, ' ')),
    '',
    '### Site content',
    ''
  );
  if (diff.site.length) {
    lines.push(diff.site.length + ' path(s) under `site/` changed:');
    lines.push(...bounded(diff.site, (name) => '- `' + name + '`'));
  } else lines.push('No path under `site/` changed, so the site should look the same as now.');
  if (!diff.complete)
    lines.push('', 'GitHub cut this comparison short; the lists may be incomplete.');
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
    lines.push('', 'Not available in this summary: ' + facts.missing.join('; ') + '.');
  return lines.join('\n') + '\n';
}

// Writes the summary; never throws.
async function write(core, github, context, approve, fields) {
  try {
    const facts = await collect(github, context, fields);
    core.summary.addRaw(render(approve, facts));
    await core.summary.write();
    return facts;
  } catch (error) {
    try {
      core.warning?.('Approve summary unavailable: ' + (error?.message || error));
    } catch {
      // The summary is informational only.
    }
    return null;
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
