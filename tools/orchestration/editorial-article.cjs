'use strict';

const { createHash } = require('node:crypto');

const outputs = ['html', 'pdf'];
const digestPattern = /^[0-9a-f]{64}$/;
const authorPattern = /^[a-z][a-z0-9_-]{0,63}$/;
const maxEvents = 64;
const maxBytes = 32_768;

function requireShape(value, fields) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).length !== fields.length ||
    !fields.every((field) => Object.hasOwn(value, field))
  ) {
    throw new Error('invalid editorial record');
  }
}

function requireDigest(value) {
  if (typeof value !== 'string' || !digestPattern.test(value)) {
    throw new Error('invalid editorial artifact digest');
  }
}

function retain(previous, scope, artifact, sequence, expected) {
  if ((previous?.review ?? null) !== expected) throw new Error('stale editorial input');
  requireDigest(artifact);
  if (previous?.artifact === artifact && previous.decision?.choice !== 'return') return previous;
  return { artifact, review: reviewId(scope, artifact, sequence), decision: null };
}

function reviewId(scope, artifact, sequence) {
  return createHash('sha256')
    .update(JSON.stringify([scope, artifact, sequence]))
    .digest('hex');
}

function decide(current, event, author, allowed, sequence) {
  requireShape(event, ['type', 'scope', 'review', 'author', 'choice']);
  if (event.author !== author || !allowed.includes(event.choice)) {
    throw new Error('invalid editorial decision');
  }
  if (!current || event.review !== current.review) {
    throw new Error('stale editorial decision');
  }
  if (current.decision?.choice === 'return' && event.choice !== 'stop') {
    throw new Error('returned candidate must be resubmitted');
  }
  current.decision = { author: event.author, choice: event.choice };
  if (event.choice === 'return') {
    current.review = reviewId([current.review, 'return'], current.artifact, sequence);
  }
}

function accepted(current, review) {
  return current?.decision?.choice === 'accept' && current.review === review;
}

function parseInput(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > maxBytes) {
    throw new Error('invalid editorial input size');
  }
  const input = JSON.parse(text);
  requireShape(input, ['run', 'author', 'outputs', 'events']);
  requireDigest(input.run);
  if (typeof input.author !== 'string' || !authorPattern.test(input.author)) {
    throw new Error('invalid editorial author');
  }
  if (
    !Array.isArray(input.outputs) ||
    input.outputs.length > outputs.length ||
    new Set(input.outputs).size !== input.outputs.length ||
    !input.outputs.every((output) => outputs.includes(output)) ||
    !Array.isArray(input.events) ||
    input.events.length > maxEvents
  ) {
    throw new Error('invalid editorial plan');
  }
  return input;
}

function applyBrief(state, event, sequence) {
  requireShape(event, ['type', 'artifact', 'previous']);
  const next = retain(
    state.brief,
    [...state.scope, 'brief'],
    event.artifact,
    sequence,
    event.previous
  );
  if (next !== state.brief) {
    state.manuscript = null;
    state.artifacts = {};
  }
  state.brief = next;
}

function applyManuscript(state, event, sequence) {
  requireShape(event, ['type', 'brief', 'artifact', 'previous']);
  if (!accepted(state.brief, event.brief)) throw new Error('brief decision required');
  const next = retain(
    state.manuscript,
    [state.brief.review, 'manuscript'],
    event.artifact,
    sequence,
    event.previous
  );
  if (next !== state.manuscript) state.artifacts = {};
  state.manuscript = next;
  state.writingStarted = true;
}

function applyRender(state, event, sequence) {
  requireShape(event, ['type', 'manuscript', 'output', 'artifact', 'previous']);
  if (!accepted(state.manuscript, event.manuscript)) {
    throw new Error('manuscript decision required');
  }
  if (!state.input.outputs.includes(event.output)) throw new Error('output not requested');
  state.artifacts[event.output] = retain(
    state.artifacts[event.output],
    [state.manuscript.review, event.output],
    event.artifact,
    sequence,
    event.previous
  );
}

function applyDecision(state, event, sequence) {
  const { author, outputs: requested } = state.input;
  if (event.scope === 'brief') {
    const choices = state.writingStarted ? ['accept', 'return'] : ['accept', 'return', 'stop'];
    decide(state.brief, event, author, choices, sequence);
    if (event.choice !== 'accept') {
      state.manuscript = null;
      state.artifacts = {};
    }
  } else if (event.scope === 'manuscript') {
    decide(state.manuscript, event, author, ['accept', 'return'], sequence);
    if (event.choice !== 'accept') state.artifacts = {};
  } else {
    if (!requested.includes(event.scope)) throw new Error('unknown editorial scope');
    decide(state.artifacts[event.scope], event, author, ['accept', 'return', 'defer'], sequence);
  }
}

const handlers = {
  brief: applyBrief,
  manuscript: applyManuscript,
  render: applyRender,
  decision: applyDecision,
};

function evaluate(text) {
  const input = parseInput(text);
  const state = {
    input,
    scope: [input.run, input.author, [...input.outputs].sort()],
    brief: null,
    manuscript: null,
    writingStarted: false,
    artifacts: {},
  };
  for (const [sequence, event] of input.events.entries()) {
    if (state.brief?.decision?.choice === 'stop') throw new Error('research stopped');
    const type = event?.type;
    if (!Object.hasOwn(handlers, type)) throw new Error('invalid editorial event');
    handlers[type](state, event, sequence);
  }

  return {
    scope: 'synthetic-editorial-review',
    stopped: state.brief?.decision?.choice === 'stop',
    brief: state.brief,
    manuscript: state.manuscript,
    artifacts: state.artifacts,
  };
}

module.exports = { evaluate };
