'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const edition = require('../site/edition.cjs');
const snapshot = require('../site/snapshot.cjs');
const publicationPolicy = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../site/publications/policy.json'), 'utf8')
);
assert.equal(publicationPolicy.schema, 1);
assert.deepEqual(Object.keys(publicationPolicy).sort(), ['productionOrigin', 'schema']);
const publicationOrigin = new URL(publicationPolicy.productionOrigin);
assert.equal(publicationOrigin.protocol, 'https:');
assert.equal(publicationOrigin.origin, publicationPolicy.productionOrigin);
assert.equal(publicationOrigin.username + publicationOrigin.password, '');
const origin = publicationOrigin.origin;
const social = require('../../site/content/production-social.json');
const motion = require('../quality/color-motion-contract.cjs');
assert.deepEqual(Object.keys(social), ['schema', 'file', 'type', 'width', 'height', 'alt']);
assert.equal(social.schema, 1);
assert.equal(social.file, 'assets/vitalii-oborskyi.jpg');
assert.equal(social.type, 'image/jpeg');
assert.equal(social.width, 960);
assert.equal(social.height, 887);
assert.ok(typeof social.alt === 'string' && /^[A-Za-z0-9 ,.-]+$/.test(social.alt));
const { metadata: imageMetadata } = require('../site/social-image.cjs');
const socialMetadata = imageMetadata(social, origin);
const notFound =
  '<!doctype html><html lang="en"><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta name="robots" content="noindex,nofollow"><title>Page not found</title>' +
  '<main><h1>Page not found</h1><p><a href="/">Home</a></p></main></html>\n';
const robots = 'User-agent: *\nDisallow: /staging/\nSitemap: ' + origin + '/sitemap.xml\n';
const routeURL = (id) => origin + (id === 'index' ? '/' : '/' + id + '.html');
const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  snapshot.routes.map((id) => '<url><loc>' + routeURL(id) + '</loc></url>').join('') +
  '</urlset>\n';

function documentURL(id, articles = {}) {
  if (!id.startsWith('article:')) return routeURL(id);
  const article = articles[id.slice('article:'.length)];
  assert.ok(article, 'unknown production article');
  assert.match(article.alias, /^articles\/[a-z][a-z0-9-]{0,79}\.html$/);
  assert.notEqual(article.candidate, true, 'candidate article cannot be indexed');
  return origin + '/' + article.alias;
}

function sitemapFor(articles = {}) {
  const articleURLs = Object.keys(articles)
    .sort()
    .map((key) => documentURL('article:' + key, articles));
  return sitemap.replace(
    '</urlset>',
    articleURLs.map((url) => '<url><loc>' + url + '</loc></url>').join('') + '</urlset>'
  );
}

// RSS 2.0 feed of hosted articles, built from each article's own title and
// description. Each item's date is the earliest date of its linked platform
// editions, the article's first publication. Items run newest first; an article
// without a dated edition has no date and leads. The catalog's structuredOrder
// (the Writing order) breaks ties, then the URL.
const feedURL = origin + '/feed.xml';
const feedTitle = 'Vitalii Oborskyi — Writing';
const feedLink =
  '<link rel="alternate" type="application/rss+xml" title="' +
  feedTitle +
  '" href="' +
  feedURL +
  '">\n';
const xml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const named = {
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  amp: '&',
  nbsp: '\u00a0',
  mdash: '—',
  ndash: '–',
};
function htmlText(text) {
  return text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (entity, decimal, hex, name) => {
    if (decimal || hex) return String.fromCodePoint(parseInt(decimal || hex, decimal ? 10 : 16));
    assert.ok(Object.hasOwn(named, name), 'unsupported feed entity ' + entity);
    return named[name];
  });
}

// Writing order of hosted article aliases from the authored catalog.
function feedOrder(sourceRoot) {
  return feedEntries(sourceRoot).map((entry) => entry.alias);
}

// First-publication dates of hosted articles whose catalog record carries no dated
// platform edition (their Medium/LinkedIn links are undated platformLinks).
// Sources: issue 169 comment of 2026-11-08 (SDLC on AI Advances) and the issue 251
// observation of 2026-12-07 (Cheaper Code on AI Advances).
const firstPublished = Object.freeze({
  'articles/the-sdlc-is-out-of-balance.html': '2026-11-08',
  'articles/cheaper-code-not-cheaper-engineers.html': '2026-12-07',
});

// Writing order and first-publication date of hosted articles from the catalog.
// Like origin and social policy, the feed policy is module-owned; an explicit
// sourceRoot selects only retained source bytes.
function feedEntries(sourceRoot = path.resolve(__dirname, '../..')) {
  const catalog = JSON.parse(
    fs.readFileSync(path.join(sourceRoot, 'site/content/catalog.json'), 'utf8')
  );
  return catalog.structuredOrder
    .map((entry) => catalog.records[entry.record])
    .filter((record) => record?.kind === 'local-article')
    .map((record) => ({
      alias: record.edition.url,
      date:
        [...(record.editions || []), ...(record.platformLinks || [])]
          .map((edition) => edition.datePublished)
          .filter((date) => /^\d{4}-\d\d-\d\d$/.test(date || ''))
          .sort()[0] ||
        firstPublished[record.edition.url] ||
        null,
    }));
}

const rfc822 = (date) => {
  const value = new Date(date + 'T00:00:00Z');
  assert.ok(
    Number.isFinite(value.getTime()) && value.toISOString().slice(0, 10) === date,
    'invalid feed date ' + date
  );
  return value.toUTCString();
};

function feedFor(articles, read, order = [], dates = {}) {
  const rank = (alias) => (order.includes(alias) ? order.indexOf(alias) : order.length);
  const items = Object.keys(articles)
    .map((key) => {
      const alias = articles[key].alias;
      const html = read(alias);
      const title = html.match(
        /<meta property="og:title" content="([^"]+?)(?: — Vitalii Oborskyi)?"/
      );
      const description = html.match(/<meta name="description" content="([^"]+)"/);
      assert.ok(title && description, 'feed article metadata missing: ' + alias);
      return {
        rank: rank(alias),
        date: dates[alias] ? rfc822(dates[alias]) : null,
        url: documentURL('article:' + key, articles),
        title: htmlText(title[1]),
        description: htmlText(description[1]),
      };
    })
    // Newest first: undated items (not yet dated on a platform) lead, then dates
    // descending; the Writing order breaks ties.
    .sort(
      (a, b) =>
        Number(Boolean(a.date)) - Number(Boolean(b.date)) ||
        (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0) ||
        a.rank - b.rank ||
        a.url.localeCompare(b.url)
    );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>' +
    xml(feedTitle) +
    '</title><link>' +
    routeURL('writing') +
    '</link><description>Articles by Vitalii Oborskyi on AI-assisted software delivery, ' +
    'verification and control.</description><language>en</language><atom:link href="' +
    feedURL +
    '" rel="self" type="application/rss+xml"/>' +
    items
      .map(
        (item) =>
          '<item><title>' +
          xml(item.title) +
          '</title><link>' +
          item.url +
          '</link><guid isPermaLink="true">' +
          item.url +
          '</guid>' +
          (item.date ? '<pubDate>' + item.date + '</pubDate>' : '') +
          '<description>' +
          xml(item.description) +
          '</description></item>'
      )
      .join('') +
    '</channel></rss>\n'
  );
}

function render(html, id, articles = {}) {
  assert.doesNotMatch(html, /name="site-environment"/, 'edition already applied');
  assert.doesNotMatch(html, /class="site-environment"/);
  assert.doesNotMatch(html, /(?:property="og:image(?:[:"]|$)|name="twitter:image)/);
  html = edition.compactData(html);
  html = html.replace(/<meta name="robots"[^>]*>/g, '');
  html = html.replace(/<link rel="canonical"[^>]*>/g, '');
  html = html.replace(/<meta property="og:url"[^>]*>/g, '');
  html = html.replace(/<link rel="alternate" type="application\/rss\+xml"[^>]*>\n?/g, '');
  const canonical = documentURL(id, articles);
  return html.replace(
    '</head>',
    '<meta name="robots" content="index,follow">\n' +
      feedLink +
      '<meta name="site-environment" content="production">\n' +
      '<link rel="canonical" href="' +
      canonical +
      '">\n' +
      '<meta property="og:url" content="' +
      canonical +
      '">\n' +
      imageMetadata(
        id.startsWith('article:') ? articles[id.slice(8)]?.socialImage || social : social,
        origin
      ) +
      '</head>'
  );
}

// sourceRoot selects retained source bytes; origin/social/release policy stays module-owned.
function build(
  directory,
  variant = 'base',
  { sourceRoot = path.resolve(__dirname, '../..') } = {}
) {
  const record = JSON.parse(fs.readFileSync(path.join(directory, 'artifact.json')));
  assert.ok(['base', 'color'].includes(variant), 'select an explicit production rendition');
  assert.equal(record.components.variant?.id || 'base', variant, 'wrong production rendition');
  if (variant === 'color') motion.select(record);
  assert.notEqual(
    record.components.preview,
    true,
    'candidate article preview cannot become production'
  );
  const articles = record.components.articles || {};
  const productionSitemap = sitemapFor(articles);
  const feed = feedFor(
    articles,
    (name) => fs.readFileSync(path.join(directory, 'public', name), 'utf8'),
    feedOrder(),
    Object.fromEntries(
      feedEntries()
        .filter((entry) => entry.date)
        .map((entry) => [entry.alias, entry.date])
    )
  );
  return edition.build(directory, {
    edition: { id: 'production', indexable: true, origin },
    css: '',
    retained: require('../site/edition-retention.cjs').declaration(
      JSON.parse(fs.readFileSync(path.join(sourceRoot, 'site/retained/manifest.json')))
    ),
    inputs: { origin, robots, sitemap: productionSitemap, notFound, social },
    render: (html, id) => render(html, id, articles),
    files: {
      'robots.txt': robots,
      'sitemap.xml': productionSitemap,
      'feed.xml': feed,
      '404.html': notFound,
    },
  });
}

function verify(directory, record) {
  assert.deepEqual(record.edition, {
    id: 'production',
    indexable: true,
    origin,
  });
  const variant = record.components.variant?.id || 'base';
  assert.ok(['base', 'color'].includes(variant), 'unsupported production rendition');
  if (variant === 'color') motion.select(record);
  assert.ok(
    fs
      .readFileSync(path.join(directory, 'public', social.file))
      .equals(fs.readFileSync(path.join(__dirname, '../../site', social.file))),
    'production social image differs from its authored source'
  );
  assert.equal(
    record.files[social.file]?.sha256,
    require('../quality/artifact.cjs').digest(
      fs.readFileSync(path.join(directory, 'public', social.file))
    ),
    'production social image differs from the artifact manifest'
  );
  assert.notEqual(record.components.preview, true, 'preview in production');
  const read = (name) => fs.readFileSync(path.join(directory, 'public', name), 'utf8');
  // The served order and dates are taken as built; every item's bytes and the
  // hosted set are exact.
  const served = [
    ...read('feed.xml').matchAll(
      /<item><title>[^<]*<\/title><link>([^<]+)<\/link><guid[^>]*>[^<]*<\/guid>(?:<pubDate>([^<]+)<\/pubDate>)?/g
    ),
  ].map((match) => ({
    alias: match[1].slice(origin.length + 1),
    date: match[2] ? new Date(match[2]).toISOString().slice(0, 10) : null,
  }));
  for (const [name, bytes] of Object.entries({
    'robots.txt': robots,
    'sitemap.xml': sitemapFor(record.components.articles || {}),
    'feed.xml': feedFor(
      record.components.articles || {},
      read,
      served.map((item) => item.alias),
      Object.fromEntries(served.filter((item) => item.date).map((item) => [item.alias, item.date]))
    ),
    '404.html': notFound,
  }))
    assert.equal(fs.readFileSync(path.join(directory, 'public', name), 'utf8'), bytes);
  for (const id of snapshot.routes) {
    for (const file of [id + '.html', record.components.routes[id].url]) {
      const html = fs.readFileSync(path.join(directory, 'public', file), 'utf8');
      assert.match(html, /name="robots" content="index,follow"/);
      assert.ok(html.includes('<link rel="canonical" href="' + routeURL(id) + '">'));
      assert.ok(html.includes(socialMetadata), 'missing production social image metadata');
      assert.equal((html.match(/property="og:image"/g) || []).length, 1);
      assert.equal((html.match(/name="twitter:image"/g) || []).length, 1);
      assert.equal(html.split(feedLink).length, 2, 'one production feed link');
      assert.doesNotMatch(html, /class="site-environment"|name="robots" content="noindex/);
    }
  }
  for (const [key, article] of Object.entries(record.components.articles || {})) {
    const canonical = documentURL('article:' + key, record.components.articles);
    for (const file of [article.alias, article.url]) {
      const html = fs.readFileSync(path.join(directory, 'public', file), 'utf8');
      assert.match(html, /name="robots" content="index,follow"/);
      assert.ok(
        html.includes(imageMetadata(article.socialImage || social, origin)),
        'missing article social image metadata'
      );
      assert.ok(html.includes('<link rel="canonical" href="' + canonical + '">'));
      assert.equal(html.split(feedLink).length, 2, 'one production feed link');
      assert.doesNotMatch(html, /class="site-environment"|name="robots" content="noindex/);
    }
  }
  require('./edition-archive.cjs').verify(directory, record);
  return true;
}

if (require.main === module) {
  const [mode, directory, variant] = process.argv.slice(2);
  if (mode === 'build') {
    build(directory, variant);
    require('./rights.cjs').write(directory, { requireCheckout: true });
  } else if (mode === 'verify')
    verify(directory, JSON.parse(fs.readFileSync(path.join(directory, 'artifact.json'))));
  else throw Error('Usage: edition.cjs build DIRECTORY [base|color] | verify DIRECTORY');
}
module.exports = {
  origin,
  routeURL,
  documentURL,
  sitemapFor,
  feedFor,
  feedOrder,
  feedEntries,
  feedURL,
  feedLink,
  social,
  notFound,
  robots,
  sitemap,
  render,
  build,
  verify,
};
