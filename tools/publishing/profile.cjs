'use strict';

const { readSource } = require('./safety.cjs');
const { blockDigest } = require('./semantic.cjs');
const { plain } = require('./render.cjs');
const net = require('node:net');

const formats = ['html', 'md', 'txt', 'copy-ready'];
const relationships = ['adaptation', 'equivalent-rendition'];
const platforms = ['linkedin', 'medium'];
const assetRoles = ['cover', 'hero'];
const digestPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function object(value, keys, context) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Profile ' + context + ' must be an object');
  }
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      throw new Error('Unknown profile ' + context + ' field: ' + key);
    }
  }
  return value;
}

function text(value, maximum, context) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > maximum ||
    value.includes('\0')
  ) {
    throw new Error('Invalid profile ' + context);
  }
  return value;
}

function utf8(bytes, context) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (error) {
    throw new Error('Profile ' + context + ' must be valid UTF-8', {
      cause: error,
    });
  }
}

function freeze(value) {
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') {
      freeze(child);
    }
  }
  return Object.freeze(value);
}

function platformSelection(profile, article, platform) {
  const selection = object(profile.platforms[platform], ['formats', 'relationship'], platform);
  if (
    !Array.isArray(selection.formats) ||
    selection.formats.length < 1 ||
    selection.formats.length > formats.length ||
    selection.formats.some((format) => !formats.includes(format)) ||
    new Set(selection.formats).size !== selection.formats.length
  ) {
    throw new Error('Invalid profile ' + platform + ' format selection');
  }
  if (
    !relationships.includes(selection.relationship) ||
    selection.relationship !== article.metadata.platforms[platform]?.mode
  ) {
    throw new Error('Profile ' + platform + ' relationship differs from the authored selection');
  }
  if (selection.relationship === 'adaptation' && !article.adaptations[platform]) {
    throw new Error('Profile ' + platform + ' adaptation is not declared by the article');
  }
}

function productionOrigin(root) {
  const policyPath = 'site/publications/policy.json';
  const policy = JSON.parse(utf8(readSource(root, policyPath).bytes, 'production policy'));
  object(policy, ['schema', 'productionOrigin'], 'production policy');
  const origin = new URL(policy.productionOrigin);
  if (
    policy.schema !== 1 ||
    origin.protocol !== 'https:' ||
    origin.origin !== policy.productionOrigin ||
    origin.username ||
    origin.password ||
    origin.port ||
    net.isIP(origin.hostname.replace(/^\[|\]$/g, '')) ||
    !origin.hostname.includes('.') ||
    /(?:^|\.)(?:local|internal|invalid|example|test)$/.test(origin.hostname) ||
    /(?:staging|preview|localhost|\.pages\.dev$|\.invalid$)/i.test(origin.hostname)
  )
    throw new Error('Distribution requires the public production origin and bounded article slug');
  return origin.origin;
}

function distributionSelection(root, article, selection) {
  if (selection === undefined) return undefined;
  object(selection, ['originalLabel', 'materialsLabel'], 'distribution');
  for (const key of ['originalLabel', 'materialsLabel']) {
    text(selection[key], 200, 'distribution ' + key);
    if (/[\r\n]/.test(selection[key])) throw new Error('Distribution labels must be single-line');
  }
  const origin = productionOrigin(root);
  if (!idPattern.test(article.metadata.slug) || article.metadata.slug.length > 80)
    throw new Error('Distribution requires the public production origin and bounded article slug');
  const articleUrl = origin + '/articles/' + article.metadata.slug + '.html';
  if (article.metadata.canonical && article.metadata.canonical !== articleUrl) {
    throw new Error('Distribution planned URL differs from the observed canonical');
  }
  return {
    articleUrl,
    materialsUrl: articleUrl + '#article-materials',
    ...selection,
    state:
      article.metadata.canonical &&
      article.events?.some(
        (event) =>
          event.platform === 'site' &&
          event.editionId === article.edition?.id &&
          event.url === article.metadata.canonical
      )
        ? 'site-verified'
        : 'planned',
  };
}

function validateLaunchDestinations(article, distribution, source) {
  const resolved = source
    .replaceAll('{{SITE_ARTICLE_URL}}', distribution.articleUrl)
    .replaceAll('{{SITE_PDF_URL}}', distribution.materialsUrl);
  // This build-time callback runs only after both facade modules have exported.
  // Reuse the admitted compiler; substring checks cannot identify actual links.
  const { compile } = require('./article.cjs');
  const links = compile(resolved, article.assets).model.links;
  for (const url of [distribution.articleUrl, distribution.materialsUrl]) {
    if (!links.some((link) => link.url === url)) {
      throw new Error('Site-first launch must include article and materials destinations');
    }
  }
}

function characterLimits(profile, article, distribution) {
  object(profile.limits, ['linkedinCharacters', 'mediumCharacters'], 'limits');
  for (const platform of platforms) {
    const name = platform + 'Characters';
    if (!Object.hasOwn(profile.limits, name)) {
      continue;
    }
    const limit = profile.limits[name];
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1_000_000) {
      throw new Error('Profile ' + name + ' must be an integer from 1 to 1000000');
    }
    const selected =
      profile.platforms[platform].relationship === 'adaptation'
        ? article.adaptations[platform]
        : article;
    if (typeof selected.text !== 'string') {
      throw new Error('Profile character limit requires compiled ' + platform + ' text');
    }
    // These authored bounds count Unicode code points, not a claimed platform rule.
    const footer = distribution
      ? '\n\n' +
        distribution.originalLabel +
        ': ' +
        distribution.articleUrl +
        '\n' +
        distribution.materialsLabel +
        ': ' +
        distribution.materialsUrl
      : '';
    if (Array.from(selected.text + footer).length > limit) {
      throw new Error('Profile ' + platform + ' text exceeds its authored character limit');
    }
  }
}

function namedLink(link, reference) {
  return (
    link.url === reference.url &&
    typeof link.text === 'string' &&
    link.text.trim() !== '' &&
    link.text.trim() !== reference.id &&
    link.text.trim() !== reference.url
  );
}

function readerSections(selection, article) {
  const sections = object(selection, ['references', 'appendices'], 'reader sections');
  const headings = article.sections
    .filter((section) => section.depth === 2)
    .map((section) => section.id);
  const appendices = sections.appendices;
  if (
    !Array.isArray(appendices) ||
    !appendices.length ||
    appendices.length > 20 ||
    new Set(appendices).size !== appendices.length ||
    appendices.some((section) => typeof section !== 'string') ||
    JSON.stringify(headings.slice(-appendices.length)) !== JSON.stringify(appendices) ||
    (sections.references !== undefined && !appendices.includes(sections.references))
  )
    throw Error(
      'Reader appendices require distinct trailing chapter anchors; references must belong to them'
    );
  if (sections.references !== undefined) {
    const children = article.model.tree.children;
    const start = children.findIndex((node) => node.id === sections.references);
    const following = children.slice(start + 1);
    const end = following.findIndex((node) => node.type === 'heading' && node.depth === 2);
    const lists = (end < 0 ? following : following.slice(0, end)).filter(
      (node) => node.type === 'list' && node.ordered
    );
    if (lists.length !== 1 || lists[0].children.length > 100 || lists[0].start < 1)
      throw Error(
        'Reader reference section requires one positive numbered source list, up to 100 notes'
      );
  }
}

// Numbered-citation contract shared by the reader template and the editorial roles:
// every `[n]` in prose or a caption opens a declared note, every note is cited, and
// every note carries its link plus an annotation that explains the source.
function readerCitations(reader, article) {
  const children = article.model?.tree?.children || [];
  const referencesId = reader?.sections?.references;
  const start = referencesId ? children.findIndex((node) => node.id === referencesId) : -1;
  const following = start < 0 ? [] : children.slice(start + 1);
  const end = following.findIndex((node) => node.type === 'heading' && node.depth === 2);
  const section = new Set(end < 0 ? following : following.slice(0, end));
  const cited = new Set();
  const collect = (value) => {
    for (const match of String(value || '').matchAll(/\[(\d{1,3})\]/g)) cited.add(Number(match[1]));
  };
  const walk = (node) => {
    if (['code', 'inlineCode', 'link', 'html'].includes(node.type) || section.has(node)) return;
    if (node.type === 'text') collect(node.value);
    for (const child of node.children || []) walk(child);
  };
  for (const node of children) walk(node);
  const placed = new Set(article.model?.figures || []);
  for (const asset of article.assets || []) if (placed.has(asset.id)) collect(asset.caption);
  if (!cited.size) return;
  if (!referencesId) throw Error('Numbered citations require profile reader.sections.references');
  const list = [...section].find((node) => node.type === 'list' && node.ordered);
  const first = list.start || 1;
  const numbers = list.children.map((_, index) => first + index);
  const missing = [...cited].filter((number) => !numbers.includes(number));
  if (missing.length)
    throw Error('Numbered citations without a reference note: ' + missing.sort((a, b) => a - b));
  const uncited = numbers.filter((number) => !cited.has(number));
  if (uncited.length) throw Error('Reference notes never cited in the text: ' + uncited);
  const outside = (node) =>
    node.type === 'link' ? ' ' : node.value || (node.children || []).map(outside).join('');
  const links = (node) => (node.type === 'link' ? [node] : (node.children || []).flatMap(links));
  for (const [index, item] of list.children.entries()) {
    const words = outside(item).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
    if (!links(item).some((link) => /^https:\/\//.test(link.url)) || words.length < 3)
      throw Error(
        'Reference note ' + numbers[index] + ' requires an HTTPS link and a source annotation'
      );
  }
}

function readerProcess(entry, matches) {
  text(entry.label, 120, 'reader process label');
  text(entry.separator, 12, 'reader process separator');
  const inlineText = (node) =>
    ['text', 'strong', 'emphasis'].includes(node.type) && (node.children || []).every(inlineText);
  const steps = plain(matches[0]).split(entry.separator);
  if (
    matches.length !== 1 ||
    !matches[0].children.every(inlineText) ||
    steps.length < 2 ||
    steps.length > 12 ||
    steps.some((step) => !step.trim() || step.length > 100) ||
    !Number.isInteger(entry.emphasizeStep) ||
    entry.emphasizeStep < 0 ||
    entry.emphasizeStep >= steps.length
  )
    throw Error('Reader process requires 2–12 plain source steps and one valid emphasis index');
}

function readerAttribution(entry, matches, nodes) {
  if (entry.role !== 'quotation' || !digestPattern.test(entry.attribution) || matches.length !== 1)
    throw Error('Reader attribution requires one explicit quotation');
  const following = nodes[nodes.indexOf(matches[0]) + 1];
  if (
    !following ||
    following.type !== 'paragraph' ||
    blockDigest(following) !== entry.attribution ||
    following.children.some((child) => child.type === 'image')
  )
    throw Error('Reader attribution must bind the immediately following source paragraph');
}

function readerElements(selection, article, appendices = []) {
  if (!Array.isArray(selection) || !selection.length || selection.length > 50)
    throw Error('Reader elements require 1–50 explicit source-bound roles');
  const nodes = article.model.tree.children;
  const selected = new Set();
  for (const entry of selection) {
    object(
      entry,
      ['role', 'sha256', 'attribution', 'separator', 'label', 'emphasizeStep'],
      'reader element'
    );
    const expected = {
      prompt: 'paragraph',
      process: 'paragraph',
      quotation: 'blockquote',
      endnote: 'heading',
    }[entry.role];
    const matches = nodes.filter((node) => blockDigest(node) === entry.sha256);
    if (
      !expected ||
      !digestPattern.test(entry.sha256) ||
      selected.has(entry.sha256) ||
      !matches.length ||
      matches.some((node) => node.type !== expected) ||
      (entry.role === 'endnote' && (matches.length !== 1 || matches[0].depth !== 3)) ||
      (entry.role === 'prompt' &&
        matches.some((node) => node.children.some((child) => child.type === 'image')))
    )
      throw Error('Reader element role must bind a distinct admitted source block');
    if (entry.role === 'process') {
      readerProcess(entry, matches);
    } else if (['separator', 'label', 'emphasizeStep'].some((key) => entry[key] !== undefined)) {
      throw Error('Reader process fields require a process role');
    }
    if (entry.role === 'endnote') {
      const start = nodes.indexOf(matches[0]);
      const chapter = nodes
        .slice(0, start)
        .findLast((node) => node.type === 'heading' && node.depth === 2);
      const following = nodes.slice(start + 1);
      const end = following.findIndex((node) => node.type === 'heading' && node.depth === 2);
      if (
        !chapter ||
        appendices?.includes(chapter.id) ||
        (end < 0 ? following : following.slice(0, end)).some((node) => node.type === 'heading')
      )
        throw Error('Reader endnote requires a trailing H3 group in a main chapter');
    }
    selected.add(entry.sha256);
    if (entry.attribution !== undefined) readerAttribution(entry, matches, nodes);
  }
  for (const entry of selection)
    if (entry.attribution && selected.has(entry.attribution))
      throw Error('Reader attribution cannot also have another element role');
}

function readerSelection(profile, article) {
  if (profile.reader === undefined) {
    return;
  }
  const reader = object(
    profile.reader,
    [
      'references',
      'presentation',
      'images',
      'equivalentImages',
      'sections',
      'elements',
      'coverPlacement',
    ],
    'reader'
  );
  if (
    Object.keys(reader).length === 0 ||
    (reader.references !== undefined && reader.references !== 'inline') ||
    (reader.presentation !== undefined && !['links', 'download'].includes(reader.presentation)) ||
    (reader.images !== undefined && reader.images !== 'webp-lossless') ||
    (reader.coverPlacement !== undefined && reader.coverPlacement !== 'authored')
  ) {
    throw new Error('Invalid profile reader selection');
  }
  if (reader.sections !== undefined) readerSections(reader.sections, article);
  if (reader.elements !== undefined)
    readerElements(reader.elements, article, reader.sections?.appendices);
  if (reader.equivalentImages !== undefined) {
    const selected = object(
      reader.equivalentImages,
      article.assets.map((asset) => asset.id),
      'equivalent images'
    );
    if (reader.images !== 'webp-lossless' || !Object.keys(selected).length)
      throw Error('Equivalent images require explicit lossless reader preparation');
    for (const entry of Object.values(selected)) {
      object(entry, ['path', 'sha256'], 'equivalent image');
      if (
        Object.keys(entry).length !== 2 ||
        !/^site\/assets\/[a-zA-Z0-9/_.-]+\.jpg$/.test(entry.path) ||
        entry.path.split('/').includes('..') ||
        !/^[a-f0-9]{64}$/.test(entry.sha256)
      )
        throw Error('Equivalent image requires a pinned source JPEG');
    }
  }
  const links = article.model?.links || [];
  if (
    reader.references === 'inline' &&
    article.metadata.references.some(
      (reference) => !links.some((link) => namedLink(link, reference))
    )
  ) {
    throw new Error('Inline references require a named manuscript link for every source');
  }
  if (['links', 'download'].includes(reader.presentation)) {
    const deck = article.presentation;
    if (
      !deck ||
      links.filter((link) => namedLink(link, { url: deck.sourceUrl })).length !== 1 ||
      links.filter((link) => link.url === deck.sourceUrl).length !== 1 ||
      article.model.figures.includes(deck.poster.id)
    ) {
      throw new Error('Linked presentation requires exactly one named PDF link and no poster');
    }
  }
}

function assetSelection(root, article, selection, role) {
  object(selection, ['id', 'omitReason'], role);
  if (Object.keys(selection).length !== 1) {
    throw new Error('Profile ' + role + ' requires one asset id or an authored omission reason');
  }
  if (Object.hasOwn(selection, 'omitReason')) {
    text(selection.omitReason, 1000, role + ' omission reason');
    return null;
  }
  const id = text(selection.id, 80, role + ' asset id');
  const asset = article.assets.find((entry) => entry.id === id);
  if (!asset) {
    throw new Error('Profile ' + role + ' refers to an undeclared article asset: ' + id);
  }
  const source = readSource(root, asset.path, { maxBytes: 5_000_000 });
  if (source.sha256 !== asset.sha256) {
    throw new Error('Profile ' + role + ' asset checksum mismatch');
  }
  const { path, sha256, width, height, alt, caption, credit } = asset;
  return Object.freeze({
    id,
    path,
    sha256,
    width,
    height,
    alt,
    caption,
    credit,
  });
}

function printGroups(print, nodes, paragraph, bind) {
  for (const role of ['keepTogether', 'keepWithNext']) {
    if (print[role] === undefined) {
      continue;
    }
    if (!Array.isArray(print[role]) || !print[role].length || print[role].length > 50) {
      throw new Error('Print grouping requires 1–50 source-bound blocks per role');
    }
    for (const sha256 of print[role]) {
      const node = bind(sha256, role === 'keepTogether' ? ['paragraph', 'table'] : ['paragraph']);
      if (role === 'keepWithNext') {
        const next = nodes[nodes.indexOf(node) + 1];
        if (!paragraph(next) && next?.type !== 'table') {
          throw new Error('Print keep-with-next requires a following paragraph or table');
        }
      }
    }
  }
}

function printSelection(profile, article) {
  if (profile.print === undefined) {
    return;
  }
  const print = object(profile.print, ['titleBlock', 'keepTogether', 'keepWithNext'], 'print');
  if (!Object.keys(print).length) {
    throw new Error('Print selection requires an explicit layout binding');
  }
  const nodes = article.model.tree.children;
  const selected = new Set();
  const paragraph = (node) =>
    node?.type === 'paragraph' && !node.children.some((child) => child.type === 'image');
  function bind(sha256, types) {
    const matches = nodes.filter((node) => blockDigest(node) === sha256);
    if (
      !digestPattern.test(sha256) ||
      selected.has(sha256) ||
      matches.length !== 1 ||
      !types.includes(matches[0].type) ||
      (matches[0].type === 'paragraph' && !paragraph(matches[0]))
    ) {
      throw new Error(
        'Print layout must bind a distinct admitted source block of the declared type'
      );
    }
    selected.add(sha256);
    return matches[0];
  }
  if (print.titleBlock !== undefined) {
    object(print.titleBlock, ['subtitle', 'byline'], 'print title block');
    const subtitle = bind(print.titleBlock.subtitle, ['paragraph']);
    const byline = bind(print.titleBlock.byline, ['paragraph']);
    if (
      nodes[0]?.type !== 'heading' ||
      nodes[0].depth !== 1 ||
      nodes[0].id !== article.titleId ||
      nodes[1] !== subtitle ||
      nodes[2] !== byline
    ) {
      throw new Error(
        'Print title block must bind the subtitle and byline directly after the title'
      );
    }
  }
  printGroups(print, nodes, paragraph, bind);
  for (const entry of profile.reader?.elements || []) {
    if (entry.role !== 'prompt') {
      continue;
    }
    if (selected.has(entry.sha256)) {
      throw new Error('Print grouping cannot duplicate an existing prompt binding');
    }
    for (let index = 0; index < nodes.length; index += 1) {
      if (blockDigest(nodes[index]) === entry.sha256 && !paragraph(nodes[index + 1])) {
        throw new Error('Print prompt requires its first answer paragraph immediately after it');
      }
    }
  }
}

function loadProfile(root, article) {
  if (
    !article?.metadata ||
    article.metadata.profile !== 'profile.json' ||
    !idPattern.test(article.metadata.id)
  ) {
    throw new Error('Article must declare its bounded profile.json owner');
  }
  const directory = 'site/publications/' + article.metadata.id;
  const profilePath = directory + '/profile.json';
  const input = readSource(root, profilePath, { maxBytes: 100_000 });
  const profile = object(
    JSON.parse(utf8(input.bytes, 'source')),
    [
      'schema',
      'id',
      'platforms',
      'launch',
      'seo',
      'assets',
      'limits',
      'reader',
      'print',
      'distribution',
    ],
    'record'
  );
  if (profile.schema !== 1 || !idPattern.test(text(profile.id, 80, 'id'))) {
    throw new Error('Invalid publication profile schema or id');
  }
  object(profile.platforms, platforms, 'platforms');
  for (const platform of platforms) {
    platformSelection(profile, article, platform);
  }
  object(profile.seo, ['title', 'summary'], 'SEO');
  text(profile.seo.title, 250, 'SEO title');
  text(profile.seo.summary, 1500, 'SEO summary');
  object(profile.launch, ['source', 'sha256'], 'launch');
  if (
    profile.launch.source !== 'launch-post.' + article.metadata.language + '.md' ||
    !digestPattern.test(profile.launch.sha256)
  ) {
    throw new Error('Profile launch requires its language-specific authored source and SHA-256');
  }
  const launchPath = directory + '/' + profile.launch.source;
  const launch = readSource(root, launchPath, { maxBytes: 50_000 });
  if (launch.sha256 !== profile.launch.sha256) {
    throw new Error('Profile launch post checksum mismatch');
  }
  text(utf8(launch.bytes, 'launch post'), 50_000, 'launch post');
  const distribution = distributionSelection(root, article, profile.distribution);
  if (distribution) {
    validateLaunchDestinations(article, distribution, utf8(launch.bytes, 'launch post'));
  }
  characterLimits(profile, article, distribution);
  readerSelection(profile, article);
  readerCitations(profile.reader, article);
  printSelection(profile, article);
  object(profile.assets, assetRoles, 'assets');
  const furniture = { seo: { ...profile.seo } };
  const inputs = [profilePath, launchPath];
  if (distribution) {
    furniture.distribution = distribution;
    inputs.push('site/publications/policy.json');
  }
  for (const role of assetRoles) {
    const asset = assetSelection(root, article, profile.assets[role], role);
    if (asset) {
      furniture[role] = asset;
      inputs.push(asset.path);
    }
  }
  return {
    profile: freeze(profile),
    inputs: [...new Set(inputs)].sort(),
    launch: { path: launchPath, sha256: launch.sha256, bytes: launch.bytes },
    furniture: freeze(furniture),
  };
}

module.exports = { loadProfile, productionOrigin };
