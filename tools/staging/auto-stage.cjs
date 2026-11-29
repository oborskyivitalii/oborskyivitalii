'use strict';
// Issue 221 AC02: decide whether a completed PR workflow starts staging.
// Runs from protected main as a workflow_run job; it reads the API only and
// never checks out or executes candidate code.
const assert = require('node:assert/strict');
const repository = 'oborskyivitalii/oborskyivitalii';
const owner = 'oborskyivitalii';
const sources = [
  '.github/workflows/site-checks.yml',
  '.github/workflows/navigation.yml',
  '.github/workflows/issue-acceptance.yml',
];

function positive(value) {
  assert.match(String(value), /^[1-9][0-9]*$/, 'positive decimal identity required');
  return Number(value);
}

// Any earlier attempt on this head (automatic, /stage or dispatch; accepted,
// failed or running) blocks another automatic one: only /stage retries.
async function earlierAttempt(github, context, head) {
  const checks = await github.paginate(github.rest.checks.listForRef, {
    ...context.repo,
    ref: head,
    check_name: 'Staging admission',
    filter: 'all',
    per_page: 100,
  });
  return checks.some(
    (item) =>
      item.name === 'Staging admission' &&
      item.app?.id === 15368 &&
      /^[1-9]\d*\/[1-9]\d*$/.test(String(item.external_id))
  );
}

// Returns { eligible, reason, number, source }. Declining is normal and quiet.
async function eligibility(github, context, requireAdmission) {
  const decline = (reason, extra = {}) => ({ eligible: false, reason, ...extra });
  assert.equal(context.repo.owner + '/' + context.repo.repo, repository);
  assert.equal(context.eventName, 'workflow_run');
  assert.equal(context.ref, 'refs/heads/main', 'automatic staging decides from main');
  const source = context.payload.workflow_run || {};
  // The path filter is hygiene; requireAdmission below is the gate.
  if (!sources.includes(source.path)) return decline('not a staging source workflow');
  if (source.event !== 'pull_request') return decline('source is not a pull_request run');
  if (source.head_repository?.full_name !== repository) return decline('fork or foreign head');
  if (source.triggering_actor?.login !== owner) return decline('source not triggered by owner');
  if (source.conclusion !== 'success') return decline('source run did not succeed');
  const numbers = (source.pull_requests || []).map((item) => item.number);
  if (numbers.length !== 1) return decline('source run names no single PR');
  const number = positive(numbers[0]);
  const pr = (await github.rest.pulls.get({ ...context.repo, pull_number: number })).data;
  if (pr.state !== 'open') return decline('PR is closed', { number });
  if (pr.draft) return decline('PR is a draft', { number });
  if (pr.user?.login !== owner) return decline('PR author is not the owner', { number });
  if (pr.head.repo?.full_name !== repository) return decline('fork PR', { number });
  if (pr.base.ref !== 'main' || pr.base.repo?.full_name !== repository)
    return decline('PR does not target main', { number });
  // Re-evaluate the PR's current head, not the head of the triggering run, so a
  // late completion for an old head still stages the current one (Q3-02).
  const head = pr.head.sha;
  assert.match(head, /^[a-f0-9]{40}$/);
  if (await earlierAttempt(github, context, head))
    return decline(
      'head already has a staging attempt (one automatic attempt per head); post /stage only if that attempt failed',
      {
        number,
        source: head,
      }
    );
  try {
    await requireAdmission(github, context, pr);
  } catch (error) {
    return decline('PR checks not all complete and green: ' + error.message, {
      number,
      source: head,
    });
  }
  return { eligible: true, reason: 'eligible', number, source: head };
}

// The in-workflow comparison can only waive staging: anything other than a
// finished comparison that makes staging inapplicable means stage (Q2-07).
function needsStaging(plan) {
  return !(plan && plan.stagingInapplicable === true);
}

// The comparison job's output, or a failed report when that job failed, was
// cancelled or wrote nothing: a missing comparison must never fall back to the
// older route, which could skip staging (R3-6).
function comparisonFor(raw, base, head) {
  let parsed;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  if (parsed && typeof parsed === 'object') return parsed;
  return require('../quality/output-digest.cjs').failedReport(
    base,
    head,
    'output comparison job did not finish'
  );
}

module.exports = { sources, eligibility, earlierAttempt, needsStaging, comparisonFor };
