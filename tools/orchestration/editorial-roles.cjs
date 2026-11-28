'use strict';

// Editorial role declarations (issue #217 AC09). Each agents/editorial/<role>.md
// starts with a small frontmatter block that names its skills, tool class and a
// vendor-neutral model tier. tools/dev/agent-models.json maps tiers to runner
// models; the parent applies the requested model only where its runner supports it.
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
  'tools',
  'model_tier',
  'diverse_from',
];
const slug = /^[a-z][a-z0-9-]{0,47}$/;
const trigger = /^[a-z][A-Za-z0-9]{0,47}$/;

function frontmatter(text, file) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) throw Error(`Missing role declaration in ${file}`);
  const values = {};
  for (const line of match[1].split('\n')) {
    const entry = /^([a-z_]+): ?(.*)$/.exec(line);
    if (!entry || Object.hasOwn(values, entry[1])) {
      throw Error(`Invalid role declaration line in ${file}`);
    }
    const raw = entry[2].trim();
    const list = /^\[(.*)\]$/.exec(raw);
    values[entry[1]] = list
      ? list[1]
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : raw;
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
  const lists = ['skills', 'conditional_skills'];
  const scalars = fields.filter((key) => !lists.includes(key));
  if (
    lists.some((key) => !Array.isArray(values[key])) ||
    scalars.some((key) => typeof values[key] !== 'string')
  ) {
    throw Error(`Invalid role declaration types in ${file}`);
  }
  if (values.name !== name) throw Error(`Role name does not match ${file}`);
  if (!values.purpose) throw Error(`Missing role purpose in ${file}`);
  if (!tiers.includes(values.model_tier)) throw Error(`Unknown model tier in ${file}`);
  if (!toolClasses.includes(values.tools)) throw Error(`Unknown tool class in ${file}`);
  if (values.skills.length < 1) throw Error(`Role ${name} declares no skill`);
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
  return {
    name,
    file,
    purpose: values.purpose,
    skills: values.skills,
    conditional,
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
  for (const [runner, map] of Object.entries(runners)) {
    if (
      !slug.test(runner) ||
      !map ||
      typeof map !== 'object' ||
      Object.keys(map).length !== tiers.length ||
      !tiers.every(
        (tier) =>
          map[tier] === null ||
          (typeof map[tier] === 'string' && /^[\w./:@-]{1,96}$/.test(map[tier]))
      )
    ) {
      throw Error(`Invalid model map for runner ${runner}`);
    }
  }
  return runners;
}

// The model the parent should request for a role on a runner. A null request
// means the runner keeps the session's own model; record it as inherited.
function requestedModel(role, runner, runners = loadModels()) {
  if (runner === undefined || runner === null) {
    return { tier: role.tier, runner: null, requested: null };
  }
  if (!Object.hasOwn(runners, runner)) throw Error(`Unknown agent runner ${runner}`);
  return { tier: role.tier, runner, requested: runners[runner][role.tier] };
}

// Receipt model facts: what the parent requested, what the runner accepted and
// what the provider reported. Unknown values stay explicitly unknown.
function runtimeModel(value, requested) {
  if (value === undefined) {
    return { requested, accepted: 'unknown', observed: 'unknown' };
  }
  const keys =
    value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value) : [];
  const valid = (item) => typeof item === 'string' && /^[\w./:@-]{1,96}$/.test(item);
  if (
    keys.length !== 2 ||
    !keys.includes('accepted') ||
    !keys.includes('observed') ||
    !valid(value.accepted) ||
    !valid(value.observed)
  ) {
    throw Error('Invalid worker model receipt');
  }
  return { requested, accepted: value.accepted, observed: value.observed };
}

function effective({ observed, accepted }) {
  if (observed !== 'unknown') return observed;
  return accepted;
}

// Compares two receipts under a declared diversity rule.
function diversity(rule, own, other) {
  if (!rule) return null;
  const a = effective(own);
  const b = effective(other);
  const met = [a, b].some((item) => ['unknown', 'inherited'].includes(item)) ? 'unknown' : a !== b;
  return { from: rule, met };
}

module.exports = {
  loadRoles,
  loadModels,
  requestedModel,
  runtimeModel,
  diversity,
  tiers,
};
