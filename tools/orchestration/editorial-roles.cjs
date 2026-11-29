'use strict';

// Editorial role declarations (issue #217 AC09). Each agents/editorial/<role>.md
// starts with a small frontmatter block that names its skills, inputs, output,
// tool class and a vendor-neutral model tier. tools/dev/agent-models.json maps
// tiers to runner models; the parent applies the requested model only where its
// runner supports it.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const rolesDir = 'agents/editorial';
const modelsFile = 'tools/dev/agent-models.json';
const tiers = ['deep', 'standard', 'fast'];
const toolClasses = ['none', 'web-read'];
const fields = [
  'name',
  'purpose',
  'skills',
  'conditional_skills',
  'inputs',
  'output',
  'tools',
  'model_tier',
  'diverse_from',
];
const listFields = ['skills', 'conditional_skills', 'inputs'];
const slug = /^[a-z][a-z0-9-]{0,47}$/;
const trigger = /^[a-z][A-Za-z0-9]{0,47}$/;
const inputName = /^[a-z][A-Za-z]{0,47}$/;
const modelName = /^[\w./:@+[\]-]{1,96}$/;
// Independent judgment roles must name the role whose model they differ from.
const independent = /-(critic|editor|reviewer)$/;

function frontmatter(source, file) {
  const match = source.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) throw Error(`Missing role declaration in ${file}`);
  const values = {};
  for (const line of match[1].split('\n')) {
    const entry = line.match(/^([a-z_]+): ?(.*)$/);
    if (!entry || Object.hasOwn(values, entry[1])) {
      throw Error(`Invalid role declaration line in ${file}`);
    }
    const raw = entry[2].trim();
    if (!listFields.includes(entry[1])) {
      values[entry[1]] = raw;
      continue;
    }
    const list = raw.match(/^\[(.*)\]$/);
    if (!list) throw Error(`Expected a [list] for ${entry[1]} in ${file}`);
    values[entry[1]] = list[1]
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  const keys = Object.keys(values);
  if (keys.length !== fields.length || !fields.every((key) => keys.includes(key))) {
    throw Error(`Role declaration in ${file} must have exactly: ${fields.join(', ')}`);
  }
  return values;
}

function skillExists(name, read) {
  if (!slug.test(name)) return false;
  try {
    return read(`.agents/skills/${name}/SKILL.md`).trim() !== '';
  } catch {
    return false;
  }
}

// Validates one declaration. `known` is the set of declared role names.
function declaration(name, read, known) {
  const file = `${rolesDir}/${name}.md`;
  const values = frontmatter(read(file), file);
  if (values.name !== name) throw Error(`Role name does not match ${file}`);
  if (!values.purpose) throw Error(`Missing role purpose in ${file}`);
  if (!tiers.includes(values.model_tier)) throw Error(`Unknown model tier in ${file}`);
  if (!toolClasses.includes(values.tools)) throw Error(`Unknown tool class in ${file}`);
  if (values.skills.length < 1) throw Error(`Role ${name} declares no skill`);
  if (
    values.inputs.length < 1 ||
    new Set(values.inputs).size !== values.inputs.length ||
    !values.inputs.every((item) => inputName.test(item)) ||
    !slug.test(values.output)
  ) {
    throw Error(`Invalid role inputs or output in ${file}`);
  }
  const conditional = values.conditional_skills.map((item) => {
    const [need, skill, extra] = item.split(':');
    if (extra !== undefined || !trigger.test(need ?? '') || !skill) {
      throw Error(`Invalid conditional skill in ${file}`);
    }
    return { need, skill };
  });
  const names = [...values.skills, ...conditional.map(({ skill }) => skill)];
  if (new Set(names).size !== names.length) throw Error(`Duplicate skill in ${file}`);
  if (new Set(conditional.map(({ need }) => need)).size !== conditional.length) {
    throw Error(`Duplicate skill trigger in ${file}`);
  }
  const missing = names.find((skill) => !skillExists(skill, read));
  if (missing) throw Error(`Unknown skill ${missing} in ${file}`);
  const diverse = values.diverse_from === 'none' ? null : values.diverse_from;
  if (diverse !== null && (diverse === name || !known.includes(diverse))) {
    throw Error(`Invalid model diversity rule in ${file}`);
  }
  if (diverse === null && independent.test(name)) {
    throw Error(`Independent role ${name} must declare diverse_from in ${file}`);
  }
  return {
    name,
    file,
    purpose: values.purpose,
    skills: values.skills,
    conditional,
    inputs: values.inputs,
    output: values.output,
    tools: values.tools,
    tier: values.model_tier,
    diverseFrom: diverse,
  };
}

function roleNames(list) {
  return list()
    .filter((entry) => entry.endsWith('.md') && entry !== 'README.md')
    .map((entry) => entry.slice(0, -3))
    .sort();
}

function loadRoles({
  read = (file) => fs.readFileSync(path.join(root, file), 'utf8'),
  list = () => fs.readdirSync(path.join(root, rolesDir)),
} = {}) {
  const names = roleNames(list);
  return Object.fromEntries(names.map((name) => [name, declaration(name, read, names)]));
}

function tierMap(map) {
  return (
    Boolean(map) &&
    typeof map === 'object' &&
    !Array.isArray(map) &&
    Object.keys(map).length === tiers.length &&
    tiers.every(
      (tier) => map[tier] === null || (typeof map[tier] === 'string' && modelName.test(map[tier]))
    )
  );
}

function loadModels(read = (file) => fs.readFileSync(path.join(root, file), 'utf8')) {
  const value = JSON.parse(read(modelsFile));
  const runners = value?.runners;
  if (
    value?.schema_version !== 1 ||
    Object.keys(value).length !== 3 ||
    typeof value.note !== 'string' ||
    !runners ||
    typeof runners !== 'object' ||
    Array.isArray(runners) ||
    Object.keys(runners).length < 1
  ) {
    throw Error(`Invalid ${modelsFile}`);
  }
  for (const [runner, entry] of Object.entries(runners)) {
    const keys = entry && typeof entry === 'object' ? Object.keys(entry).sort() : [];
    if (
      !slug.test(runner) ||
      keys.join() !== 'alternates,models' ||
      !tierMap(entry.models) ||
      !tierMap(entry.alternates)
    ) {
      throw Error(`Invalid model map for runner ${runner}`);
    }
  }
  return runners;
}

// The model the parent should request for a role on a runner. A null request
// keeps the runner's session model; it is recorded as inherited. With `avoid`
// (the model requested for the role's diverse_from role), a clash selects the
// runner's alternate for the tier. `conflict` stays true when no distinct model
// can be requested, so the parent can warn before launch.
function requestedModel(role, runner, runners, avoid = null) {
  if (runner === undefined || runner === null) {
    return { tier: role.tier, runner: null, requested: null, conflict: role.diverseFrom !== null };
  }
  if (!Object.hasOwn(runners, runner)) throw Error(`Unknown agent runner ${runner}`);
  const { models, alternates } = runners[runner];
  let requested = models[role.tier];
  if (role.diverseFrom !== null && requested === avoid) requested = alternates[role.tier];
  const conflict = role.diverseFrom !== null && (requested === null || requested === avoid);
  return { tier: role.tier, runner, requested, conflict };
}

// Receipt model facts: what the parent requested, what the runner accepted and
// what the provider reported. Unknown values stay explicitly unknown.
function runtimeModel(value, requested) {
  if (value === undefined) {
    return { requested, accepted: 'unknown', observed: 'unknown', substituted: 'unknown' };
  }
  const keys =
    value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value) : [];
  const valid = (item) => typeof item === 'string' && modelName.test(item);
  if (
    keys.length !== 2 ||
    !keys.includes('accepted') ||
    !keys.includes('observed') ||
    !valid(value.accepted) ||
    !valid(value.observed)
  ) {
    throw Error('Invalid worker model receipt');
  }
  const { accepted, observed } = value;
  const substituted =
    requested === 'inherited' || accepted === 'unknown' ? 'unknown' : accepted !== requested;
  return { requested, accepted, observed, substituted };
}

// Compares like with like: observed models when both sides report them, else
// accepted models when both sides report those; otherwise unknown.
function diversity(rule, own, other) {
  if (!rule) return null;
  if (!own || !other) return { from: rule, met: 'unknown' };
  const opaque = (item) => ['unknown', 'inherited'].includes(item);
  for (const key of ['observed', 'accepted']) {
    if (!opaque(own[key]) && !opaque(other[key])) {
      return { from: rule, met: own[key] !== other[key] };
    }
  }
  return { from: rule, met: 'unknown' };
}

module.exports = {
  loadRoles,
  loadModels,
  requestedModel,
  runtimeModel,
  diversity,
  tiers,
};
