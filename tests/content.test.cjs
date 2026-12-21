'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { normalizeHTML } = require('../tools/check_site_seo.cjs');
const { nextRecordId, nextYear } = require('./fixtures/catalog.cjs');
const root = path.resolve(__dirname, '../docs');
const pages = Object.fromEntries(
  ['index', 'research', 'writing', 'talks', 'credits'].map((name) => [
    name,
    normalizeHTML(fs.readFileSync(path.join(root, name + '.html'), 'utf8')),
  ])
);
const beforeDevCon = (html) =>
  require('../tools/check_site_seo.cjs').restoreContentAmendment(
    html,
    'talks',
    require('../review/issue-126/content-amendment.json')
  );
const schema = (html) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const articleRows = (html) => [
  ...html.matchAll(/<li class="publication" data-language="(en|uk)"[^>]*>([\s\S]*?)<\/li>/g),
];
const events = require('../site/content/events.json').groups.flatMap((group) => group.events);
const talkRows = (html) =>
  [...html.matchAll(/<article class="publication"([^>]*)>([\s\S]*?)<\/article>/g)].map((row) => [
    row[0],
    row[1].match(/\bdata-language="([^"]+)"/)?.[1],
    row[2],
  ]);
const plainTitle = (html) =>
  html
    .replace(/<span class="publication-arrow"[^>]*>[\s\S]*?<\/span>/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(
      /&(amp|quot|apos|lt|gt);/g,
      (_, entity) => ({ amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' })[entity]
    );

function assertWritingCollection(catalog, html, collection) {
  const { escapeAttribute } = require('../tools/site/html.cjs');
  const rows = articleRows(html);
  const items = collection.itemListElement;
  const recordsByHref = new Map(
    Object.values(catalog.records).map((record) => [escapeAttribute(record.edition.url), record])
  );
  assert.equal(rows.length, recordsByHref.size);
  assert.equal(items.length, rows.length);
  assert.equal(collection.numberOfItems, rows.length);
  assert.deepEqual(
    items.map(({ item }) => escapeAttribute(item.url)),
    rows.map((row) => row[2].match(/class="publication-title" href="([^"]+)"/)[1])
  );
  assert.deepEqual(
    items.map((item) => item.position),
    rows.map((_, index) => index + 1)
  );
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const href = row[2].match(/class="publication-title" href="([^"]+)"/)[1];
    const record = recordsByHref.get(href);
    assert.ok(record, href);
    const item = items[index].item;
    assert.deepEqual(item, record.edition, 'complete primary edition/byline identity: ' + href);
    const title = row[2].match(/class="publication-title" href="[^"]+">([\s\S]*?)<\/a>/)[1];
    assert.equal(item.name, plainTitle(title), href);
    assert.equal(item.inLanguage, row[1]);
    const date = record.edition.datePublished || record.edition.dateModified;
    const time = row[2].match(/<time datetime="([^"]+)">([\s\S]*?)<\/time>/);
    if (date) {
      assert.ok(time, 'dated primary edition retains its time element');
      assert.equal(time[1], date);
      if (!record.edition.datePublished) assert.match(time[2], /· edited/);
    } else {
      assert.equal(record.kind, 'local-article', 'only declared local preparation is undated');
      assert.equal(time, null, 'undated preparation does not invent a publication date');
      assert.equal(item.datePublished, undefined);
      assert.equal(item.dateModified, undefined);
    }
  }
  return { rows, items };
}

test('the accepted Rattle verification, Cheaper Code and SDLC articles lead the 2026 delivery archive without invented publication dates', () => {
  const catalog = require('../tools/site/content.cjs').catalog(path.resolve(root, '..'));
  const html = pages.writing;
  const { rows, items } = assertWritingCollection(catalog, html, schema(html).mainEntity);
  const destinations = [
    'articles/who-verifies-the-specification.html',
    'articles/cheaper-code-not-cheaper-engineers.html',
    'articles/the-sdlc-is-out-of-balance.html',
  ];
  const groupStart = html.indexOf('id="topic-delivery-2026"');
  assert.ok(groupStart > html.indexOf('id="results-year-2026"'));
  destinations.forEach((destination, index) => {
    assert.equal(items[index].item.url, destination);
    assert.match(rows[index][0], /data-topic="delivery" data-year="2026"/);
    assert.ok(rows[index][2].includes('href="' + destination + '"'));
    assert.ok(
      html.indexOf('href="' + destination + '"', groupStart) < html.indexOf('</ol>', groupStart)
    );
  });
});

// Synthetic neutral links: the published SDLC copies are now dated editions, so the
// neutral-link contract is exercised on a clone that declares them as links instead.
function withPlatformLinks(catalog) {
  const clone = structuredClone(catalog);
  const record = clone.records['publication-30'];
  record.platformLinks = record.editions.map(({ platform, url }) => ({ platform, url }));
  record.editions = [];
  return clone;
}

test('neutral platform links stay in the original Writing row without inventing edition metadata', () => {
  const projectRoot = path.resolve(root, '..');
  const content = require('../tools/site/content.cjs');
  const { catalogCounts, validateCatalog } = require('../tools/site/validate-catalog.cjs');
  const catalog = withPlatformLinks(content.catalog(projectRoot));
  validateCatalog(catalog);
  const record = catalog.records['publication-30'];
  assert.deepEqual(
    record.platformLinks.map((link) => link.platform),
    ['Medium', 'LinkedIn']
  );
  const without = structuredClone(catalog);
  delete without.records['publication-30'].platformLinks;
  assert.deepEqual(catalogCounts(catalog), catalogCounts(without));
  const route = require('../site/routes.json').routes.find((entry) => entry.id === 'writing');
  const baseline = normalizeHTML(content.routeInput(projectRoot, route, without).main);
  const candidate = normalizeHTML(content.routeInput(projectRoot, route, catalog).main);
  const row = articleRows(candidate).find((item) =>
    item[2].includes('href="' + record.edition.url + '"')
  );
  assert.ok(row);
  for (const link of record.platformLinks) {
    assert.ok(row[2].includes('href="' + link.url + '"'));
    assert.match(row[2], new RegExp('>' + link.platform + '</a>'));
  }
  assert.equal(record.edition.datePublished, undefined);
  assert.doesNotMatch(row[2], /equivalent rendition/);
  const extras = row[2].match(
    /<p class="edition-link">(?:(?!<\/p>)[\s\S])*?(?:Medium|LinkedIn)<\/a><\/p>/g
  );
  assert.equal(extras.length, record.platformLinks.length);
  assert.equal(
    extras.reduce((html, extra) => html.replace(extra, ''), candidate),
    baseline
  );
});

test('SDLC and Cheaper Code Writing rows show dated Medium and LinkedIn editions', () => {
  const expected = {
    'articles/the-sdlc-is-out-of-balance.html': ['8 Nov 2026', '11 Nov 2026'],
    'articles/cheaper-code-not-cheaper-engineers.html': ['7 Dec 2026', '9 Dec 2026'],
  };
  for (const [url, [medium, linkedin]] of Object.entries(expected)) {
    const row = articleRows(pages.writing).find((item) => item[2].includes('href="' + url + '"'));
    assert.ok(row, url);
    assert.match(row[2], new RegExp('Medium edition · ' + medium));
    assert.match(row[2], new RegExp('LinkedIn edition · ' + linkedin));
  }
});

test('local platform links reject unsafe channels, duplicate destinations and unproved metadata', () => {
  const { validateCatalog } = require('../tools/site/validate-catalog.cjs');
  const original = withPlatformLinks(
    JSON.parse(fs.readFileSync(path.resolve(root, '../site/content/catalog.json'), 'utf8'))
  );
  const valid = original.records['publication-30'].platformLinks[0];
  const invalid = [
    [{ ...valid, url: 'javascript:alert(1)' }],
    [{ ...valid, url: 'http://aiadvances.org/article' }],
    [{ ...valid, url: 'https://user:secret@aiadvances.org/article' }],
    [{ ...valid, url: 'https://aiadvances.org.evil.test/article' }],
    [{ ...valid, url: 'https://aiadvances.org:444/article' }],
    [{ ...valid, url: 'https://aiadvances.org/' + 'a'.repeat(2500) }],
    [{ ...valid, url: 'https://aiadvances.org/ar\u0000ticle' }],
    [{ ...valid, url: 'https://aiadvances.org/article\n' }],
    [{ ...valid, platform: 'LinkedIn' }],
    [{ ...valid, platform: 'Unknown' }],
    [{ ...valid, platform: ['Medium'] }],
    [{ ...valid, platform: { name: 'Medium' } }],
    [{ ...valid, datePublished: '2026-11-08' }],
    [{ ...valid, bodyEquivalenceVerified: true }],
    [valid, valid],
    [valid, valid, valid],
  ];
  for (const links of invalid) {
    const candidate = structuredClone(original);
    candidate.records['publication-30'].platformLinks = links;
    assert.throws(() => validateCatalog(candidate));
  }
  const external = structuredClone(original);
  external.records['publication-01'].platformLinks = [valid];
  assert.throws(() => validateCatalog(external), /Invalid local platform link inventory/);
  const duplicate = structuredClone(original);
  const medium = duplicate.records['publication-02'].editions.find(
    (link) => link.platform === 'Medium'
  );
  assert.ok(medium);
  duplicate.records['publication-30'].platformLinks = [{ platform: 'Medium', url: medium.url }];
  assert.throws(() => validateCatalog(duplicate), /duplicate local platform link/);
});

test('archive producer successors preserve exact predecessor pins and reject unreviewed source bytes', () => {
  const checker = require('../tools/check_site_seo.cjs');
  const projectRoot = path.resolve(root, '..');
  const before = Object.fromEntries(
    Object.entries(checker.archiveProducers).map(([file, change]) => [file, change.beforeSHA256])
  );
  const after = checker.reviewedHistoricalEditionProducers(
    checker.reviewedArchiveProducerBindings(before)
  );
  for (const [file, digest] of Object.entries(after)) {
    assert.equal(
      digest,
      require('node:crypto')
        .createHash('sha256')
        .update(fs.readFileSync(path.join(projectRoot, file)))
        .digest('hex')
    );
    assert.throws(
      () => checker.reviewedArchiveProducerBindings({ ...before, [file]: '0'.repeat(64) }),
      /Exact prior archive producer pin/
    );
  }
  for (const mutation of ['beforeSHA256', 'afterSHA256']) {
    const changed = structuredClone(checker.archiveProducers);
    changed['tools/site/render-records.cjs'][mutation] = '0'.repeat(64);
    assert.throws(
      () => checker.reviewedArchiveProducerBindings(before, changed),
      /Exact archive producer successors/
    );
  }
  assert.deepEqual(checker.reviewedArchiveProducerBindings({ unrelated: 'unchanged' }), {
    unrelated: 'unchanged',
  });
  const inputs = require('../review/issue-122/2026-10-24-r3-events-migration.json').producerInputs;
  const temporary = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'archive-producer-'));
  try {
    for (const file of Object.keys(inputs)) {
      fs.mkdirSync(path.dirname(path.join(temporary, file)), { recursive: true });
      fs.copyFileSync(path.join(projectRoot, file), path.join(temporary, file));
    }
    for (const file of [...Object.keys(checker.archiveProducers), 'tools/site/content.cjs']) {
      const destination = path.join(temporary, file);
      const bytes = fs.readFileSync(destination);
      fs.appendFileSync(destination, '\n');
      assert.throws(
        () => checker.restoreEventsCatalog(pages.talks, temporary),
        /unreviewed event producer/
      );
      fs.writeFileSync(destination, bytes);
    }
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});

test('selected Home responses link to the complete Research inventory with preserved evidence', () => {
  const names = {
    index: ['Arkadiy Dobkin', 'Matthew Skelton', 'Markus Kopko'],
    research: [
      'Markus Kopko',
      'Otman Basir, Ph.D.',
      'Maximiliano Armesto',
      'Arkadiy Dobkin',
      'Christophe Kolb &amp; Taller',
      'Rod Montgomery',
      'Michael Risch',
      'Matthew Skelton',
    ],
  };
  // Issue278 adds citing authors and the Taller primer as one hash-bound amendment.
  // The response inventory is checked as it stood before that amendment.
  const section = (page) => {
    const html = pages[page].match(/<section[^>]*\bid="acknowledgements"[\s\S]*?<\/section>/)[0];
    return page === 'research'
      ? require('../tools/check_site_seo.cjs').restoreExternalReferences(html, page)
      : html;
  };
  const articles = (html) => [...html.matchAll(/<article>[\s\S]*?<\/article>/g)].map((m) => m[0]);
  const links = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(!section('research').includes('id="external-references"'));
  assert.doesNotMatch(section('research'), /Steering the Talking Probability Machine/);
  for (const page of ['index', 'research']) {
    const entries = articles(section(page)).map((card) => {
      const identity = card.match(/<a href="(https:\/\/www.linkedin.com\/in\/[^"]+)">([^<]+)<\/a>/);
      assert.ok(identity, 'every card retains one explicit source profile');
      return identity;
    });
    assert.deepEqual(
      entries.map((e) => e[2]),
      names[page]
    );
    assert.equal(
      new Set(entries.map((e) => e[1])).size,
      names[page].length,
      'do not assign one profile to multiple identities'
    );
    assert.equal(
      (section(page).match(/https:\/\/www.linkedin.com\/posts\//g) || []).length,
      page === 'index' ? 3 : 11
    );
  }
  const previous = normalizeHTML(
    fs.readFileSync(
      path.join(root, '../review/public-responses-20261006/research.before.html'),
      'utf8'
    )
  );
  const amendment = JSON.parse(
    fs.readFileSync(path.join(root, '../review/issue-48/content-amendment.json'), 'utf8')
  );
  const current = articles(
    require('../tools/check_site_seo.cjs').restoreContentAmendment(
      section('research'),
      'research',
      amendment
    )
  );
  for (const article of articles(previous)) {
    const profile = article.match(/<h3><a href="([^"]+)"/)[1];
    const replacement = current.find((a) => a.includes('href="' + profile + '"'));
    assert.ok(replacement, 'all other people survive');
    assert.deepEqual(
      links(replacement),
      links(article),
      'all contribution and provenance links survive'
    );
    if (!/arkadiydobkin|markuskleinpmp|otman-basir-ba1258178/.test(profile))
      assert.equal(replacement, article, 'unrelated response claims remain exact');
  }
  for (const article of articles(section('index'))) {
    const name = article.match(/<a href="https:\/\/www.linkedin.com\/in\/[^"]+">([^<]+)<\/a>/)[1];
    const complete = articles(section('research')).find((a) => a.includes('>' + name + '</a>'));
    assert.deepEqual(
      links(article),
      links(complete).slice(0, 2),
      name + ' profile and primary public source'
    );
  }
  assert.ok(
    section('index').includes(
      'href="research.html#acknowledgements">Full discussion &amp; source context ↗'
    )
  );
  assert.doesNotMatch(section('index'), /ack-compact|formulation|provenance/);
  assert.ok(pages.research.includes('href="#acknowledgements">Advisors &amp; responses</a>'));
  assert.ok(section('index').includes('href="research.html#ua-advisors"'));
  assert.ok(section('research').includes('Strategic Advisor on Governance and Alignment'));
  assert.ok(section('research').includes('Academic Advisor'));
  const inventory = JSON.parse(
    fs.readFileSync(path.join(root, '../review/issue-48/source-inventory.json'), 'utf8')
  );
  assert.equal(inventory.source.author, 'Matthew Skelton');
  assert.equal(inventory.source.reshared_author, 'Michael Risch');
  assert.equal(inventory.source.published_at, '2026-04-29T08:34:23.806Z');
  assert.equal(
    inventory.source.canonical_url,
    'https://www.linkedin.com/posts/matthewskelton_uncertainty-architecture-why-ai-governance-activity-7455172623409430528-MI9x'
  );
  assert.equal(
    inventory.source.reshared_url,
    'https://www.linkedin.com/posts/michael-risch-ab8b423_uncertainty-architecture-why-ai-governance-activity-7455141331162681344-i-8g'
  );
  assert.equal(
    inventory.source.sha256,
    'd8af864e30df71dea7bf04062ab28e4cfe03f3fa5dbfbdb91a131812aed27c78'
  );
  for (const page of ['index', 'research']) {
    const matthew = articles(section(page)).find((article) =>
      article.includes('>Matthew Skelton</a>')
    );
    assert.equal(
      matthew,
      normalizeHTML(
        amendment.changes.find((c) => c.page === page && c.id === 'matthew-response').after
      ),
      'exact admitted Matthew wording and links'
    );
    assert.equal(links(matthew)[1], inventory.source.canonical_url);
    assert.match(matthew, /Reshared Michael Risch’s discussion of my AI governance/);
    assert.match(matthew, /bringing business intent back into the system/);
    assert.doesNotMatch(matthew, /validated|endorsed|adopted|certified/i);
    if (page === 'research') {
      assert.deepEqual(links(matthew).slice(2), [
        inventory.source.reshared_url,
        inventory.retained_secondary_source,
      ]);
      assert.match(matthew, /He also offered public encouragement/);
    }
  }
});

test('canonical topic-first public records preserve bounded copy, source bylines and separate provenance', () => {
  const projectRoot = path.resolve(root, '..');
  const { catalog, fragment } = require('../tools/site/content.cjs');
  const currentCatalog = catalog(projectRoot);
  const note =
    'These entries summarize public discussions of specific publications. They do not imply endorsement of this website, the research programme as a whole, or the author’s services. Organizational affiliations are provided for identification only.';
  const profile = 'https://www.linkedin.com/in/arkadiydobkin/';
  const originalPost =
    'https://www.linkedin.com/posts/arkadiydobkin_uncertainty-architecture-thinking-systems-activity-7500661925790240768--I1H';
  const provenance =
    'https://github.com/UncertaintyArchitectureGroup/uncertainty-architecture/blob/main/content/research/notes/thinking-systems-formulation-provenance-arkadiy-dobkin.md';
  const cards = (html) => [...html.matchAll(/<article>[\s\S]*?<\/article>/g)].map((row) => row[0]);
  const expected = {
    index: '<h3>Thinking Systems — public discussion</h3>',
    research: '<h3>Thinking Systems: runtime control and differentiation</h3>',
  };
  const sections = {};
  for (const page of ['index', 'research']) {
    const sourcePath = `site/content/pages/${page}/acknowledgements.json`;
    const html = normalizeHTML(fragment(projectRoot, sourcePath, currentCatalog).html);
    sections[page] = html;
    assert.equal(cards(html).length, page === 'index' ? 3 : 12);
    assert.equal(
      html,
      pages[page].match(/<section[^>]*\bid="acknowledgements"[\s\S]*?<\/section>/)[0]
    );
    assert.equal(html.split(note).length - 1, 1, 'one section-level boundary');
    assert.ok(cards(html).every((card) => !card.includes(note)));
    const card = cards(html).find((row) => row.includes(profile));
    assert.ok(card.includes(expected[page]), 'the publication/topic is the heading');
    assert.ok(card.includes(`href="${originalPost}">Read the original post ↗</a>`));
    assert.doesNotMatch(
      card,
      /<h3><a|<blockquote|<q>|<img|<svg|advisor-role|style=|endorsed|validated|backed by|partner|approved/i
    );
    assert.ok(card.includes(`<a href="${profile}">Arkadiy Dobkin</a> · EPAM founder`));
    assert.ok(card.includes('<em>Thinking Systems</em>'));
    if (page === 'research') {
      assert.ok(card.includes('<h4>Formulation provenance</h4>'));
      assert.ok(card.includes(`href="${provenance}">Read the formulation provenance ↗</a>`));
      assert.ok(
        card.indexOf('<h4>Formulation provenance') > card.indexOf('Read the original post')
      );
    }
  }
  assert.ok(
    sections.index.includes(
      'In his public response to <em>Thinking Systems</em>, Arkadiy recommended reading the article and added two propositions: a broader market for model-mediated software and differentiation through domain-specific runtime control architectures.'
    )
  );
  const [inventory, external] = sections.research.split(
    '<h3 id="external-references" class="context-heading">'
  );
  assert.equal(cards(inventory).length, 8);
  const [advisors, responses] = inventory.split(
    '<h3 class="context-heading">Public responses</h3>'
  );
  // Issue278: citing authors form their own group, never advisors or responses.
  assert.equal(cards(external).length, 4);
  assert.doesNotMatch(
    external,
    /advisor-role|linkedin\.com\/in\/|Public response by|endorsed|validated|backed by|partner|approved/i
  );
  const preprint = cards(external)[0];
  assert.ok(preprint.includes('<h3><a href="https://arxiv.org/abs/2604.00171">'));
  assert.ok(
    preprint.includes(
      'href="https://medium.com/data-science-collective/architecting-uncertainty-a-modern-guide-to-llm-based-software-504695a82567">Architecting Uncertainty: A Modern Guide to LLM-Based Software</a>'
    )
  );
  assert.ok(
    preprint.includes(
      'href="https://arxiv.org/pdf/2604.00171#page=3">Read the discussion on p. 3 ↗</a>'
    )
  );
  assert.ok(
    preprint.includes(
      'href="https://arxiv.org/pdf/2604.00171#page=22">See reference 13 on p. 22 ↗</a>'
    )
  );
  assert.match(preprint, /That experiment and its results are the authors’ own\./);
  assert.match(preprint, /This is one citation in one preprint/);
  assert.match(preprint, /does not indicate peer review/);
  assert.match(preprint, /implies no endorsement or adoption by EPAM/);
  const notesAt = external.indexOf('<details class="section-note">');
  assert.ok(notesAt > external.lastIndexOf('</article>'), 'working notes follow the citations');
  const notes = external.slice(notesAt);
  assert.equal(cards(notes).length, 0, 'notes are not cards');
  const sources = notes.match(/href="https:\/\/github\.com\/[^"]+"/g) ?? [];
  assert.equal(sources.length, 2);
  for (const source of sources)
    assert.match(source, /\/blob\/[0-9a-f]{40}\//, 'GitHub sources are pinned');
  assert.ok(!advisors.includes(profile));
  assert.equal(cards(advisors).length, 2);
  assert.equal(cards(responses).length, 6);
  assert.ok(responses.includes('Public response by <a'));
  assert.ok(
    responses.includes(
      'In a public LinkedIn post about <em>Thinking Systems</em>, Arkadiy recommended the article to readers building systems where model judgment has consequential effects. He emphasized runtime control and outlined two possibilities: model-mediated software could address problems previously impractical to automate, while domain- and client-specific control architectures could remain differentiating as models and generic infrastructure commoditize.'
    )
  );
  assert.ok(
    responses.includes(
      'The published article separately credits an earlier exchange with Arkadiy for helping shape the <em>Thinking Systems</em> formulation.'
    )
  );
});

test('research theories retain project alignment and explicit association on narrow layouts', () => {
  const research = require('../tools/check_site_seo.cjs').restoreDiscoveryLink(
      pages.research,
      'research'
    ),
    lenses = research.match(/<section id="lenses"[\s\S]*?<\/section>/)[0];
  const cards = [
    ...lenses.matchAll(
      /<article class="topic-card topic-card--(delivery|systems)">([\s\S]*?)<\/article>/g
    ),
  ];
  assert.deepEqual(
    cards.map((c) => c[1]),
    ['delivery', 'systems']
  );
  assert.ok(research.indexOf('<article id="delivery"') < research.indexOf('<article id="systems"'));
  const amendment = JSON.parse(
    fs.readFileSync(path.join(root, '../review/issue-48/content-amendment.json'), 'utf8')
  );
  const before = normalizeHTML(amendment.changes.find((c) => c.id === 'lenses').before);
  const original = [...before.matchAll(/<article class="topic-card">([\s\S]*?)<\/article>/g)].map(
    (m) => m[1]
  );
  for (const [index, project, title] of [
    [0, 'The Subprime Code Crisis', 'Theory of Constraints (TOC)'],
    [1, 'Uncertainty Architecture', 'Control Theory'],
  ]) {
    const [card, owner, body] = cards[index];
    assert.ok(
      card.includes('<p class="lens-context"><a href="#' + owner + '">For ' + project + '</a></p>'),
      'named association survives independent mobile stacking'
    );
    assert.ok(body.includes('<h3>' + title + '</h3>'));
    const withoutContext = body
      .replace(/<p class="lens-context">[\s\S]*?<\/p>/, '')
      .replace(/>\s+</g, '><')
      .trim();
    const originalBody = original[1 - index].trim();
    const expectedBody =
      owner === 'systems'
        ? originalBody.replace(
            'https://pub.towardsai.net/uncertainty-architecture-why-ai-governance-is-actually-control-theory-511f3e73ed6e',
            'articles/ai-governance-is-control-theory.html'
          )
        : originalBody;
    assert.equal(withoutContext, expectedBody, 'theory text and selected reading route stay exact');
  }
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  for (const [owner, token] of [
    ['delivery', 'accent'],
    ['systems', 'systems'],
  ]) {
    assert.match(
      css,
      new RegExp(
        '\\.topic-card--' +
          owner +
          '\\s*\\{\\s*border-top\\s*:\\s*2px\\s+solid\\s+var\\(--' +
          token +
          '\\)\\s*;?\\s*\\}'
      )
    );
    assert.match(
      css,
      new RegExp(
        '\\.topic-card--' +
          owner +
          '\\s+\\.lens-context\\s*\\{\\s*color\\s*:\\s*var\\(--' +
          token +
          '\\)\\s*;?\\s*\\}'
      )
    );
  }
  assert.match(
    css,
    /@media\s*\(\s*max-width\s*:\s*640px\s*\)[\s\S]*?\.topic-grid[^{]*\{[^}]*grid-template-columns\s*:\s*1fr/
  );
});

test('English UI has distinct useful metadata and non-executable accurate page schemas', () => {
  const titles = [],
    analytics = require('../tools/site/analytics.cjs'),
    config = analytics.validate(require('../site/analytics.json')),
    measurement = analytics.compile(path.join(root, '..'), [
      ...require('../site/routes.json').routes.map((route) => route.url),
      ...Object.values(require('../tools/site/build.cjs').catalog(path.join(root, '..')).records)
        .filter((record) => record.kind === 'local-article')
        .map((record) => record.edition.url),
    ]),
    loaders = Object.entries(measurement.assets),
    revision = require('../docs/site-revision.json');
  assert.equal(loaders.length, config.enabled ? 1 : 0, 'exact optional analytics loader');
  for (const [name, bytes] of loaders) {
    assert.match(name, /^runtime\/[a-f0-9]{64}\/analytics\.js$/);
    assert.equal(fs.readFileSync(path.join(root, name), 'utf8'), bytes);
    assert.equal(require('../tools/quality/artifact.cjs').digest(bytes), name.split('/')[1]);
  }
  for (const html of Object.values(pages)) {
    assert.ok(html.includes('<html lang="en">'));
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.includes('Vitalii Oborskyi'));
    assert.ok(description.length > 40);
    assert.ok(html.includes(`property="og:title" content="${title}"`));
    assert.ok(html.includes(`property="og:description" content="${description}"`));
    assert.ok(html.includes(`name="twitter:title" content="${title}"`));
    assert.doesNotMatch(
      html,
      /name="keywords"|rel="canonical"|hreflang=|property="og:url"|property="og:image"|noindex/
    );
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 5 + loaders.length);
    const analyticsScripts = scripts.filter((s) => s[1].includes('data-site-analytics='));
    assert.deepEqual(
      analyticsScripts.map((s) => [s[1], s[2]]),
      loaders.map(([name]) => [' data-site-analytics="cloudflare" src="' + name + '" defer', ''])
    );
    assert.deepEqual(
      scripts
        .filter((s) => s[1] !== ' type="application/ld+json"' && !analyticsScripts.includes(s))
        .map((s) => [s[1], s[2]]),
      ['theme.js', 'space.js', 'archive.js', 'navigation.js'].map((name) => [
        ' src="runtime/' +
          revision.engine +
          '/' +
          name +
          '"' +
          (name === 'theme.js' ? '' : ' defer'),
        '',
      ])
    );
    assert.equal(scripts.filter((s) => s[1] === ' type="application/ld+json"').length, 1);
    const data = schema(html);
    assert.equal(data['@context'], 'https://schema.org');
    assert.equal(data.inLanguage, 'en');
    titles.push(title);
  }
  assert.equal(new Set(titles).size, 5);
  assert.equal(schema(pages.index)['@type'], 'ProfilePage');
  assert.equal(schema(pages.index).mainEntity.name, 'Vitalii Oborskyi');
  assert.equal(schema(pages.index).mainEntity.sameAs.length, 3);
});

test('language-labelled editions match article schema and retain the original primary identities', () => {
  const catalog = require('../site/content/catalog.json'),
    records = Object.values(catalog.records);
  const rows = articleRows(pages.writing);
  assert.equal(rows.length, records.length);
  for (const language of ['en', 'uk'])
    assert.equal(
      rows.filter((r) => r[1] === language).length,
      records.filter((r) => r.edition.inLanguage === language).length
    );
  assert.ok(pages.writing.includes('id="year-2026"'));
  assert.ok(pages.writing.includes('id="year-2025"'));
  for (const topic of ['delivery', 'systems', 'leadership', 'strategy'])
    assert.ok(pages.writing.includes(`id="topic-${topic}"`));
  for (const row of rows) {
    assert.ok(row[2].includes(row[1] === 'uk' ? 'lang="uk">UA · Українська' : 'EN · English'));
    if (row[1] === 'uk') assert.ok(row[2].includes('<span lang="uk">'));
  }
  const items = schema(pages.writing).mainEntity.itemListElement;
  assertWritingCollection(catalog, pages.writing, schema(pages.writing).mainEntity);
  const featured = articleRows(pages.index);
  assert.equal(featured.length, 5);
  assert.ok(featured.every((r) => r[1] === 'en'));
  const frozen = require('../review/sol-execution-20261002/BASELINE.json');
  const frozenURLs = new Set(frozen.primary.map((r) => r.url));
  const actual = items.map(({ item }) => {
    const record = records.find(({ edition }) => edition.url === item.url);
    const historical = record.editions.find(
      (edition) =>
        edition.relationship === 'same-topic-platform-edition' && frozenURLs.has(edition.url)
    );
    const source = historical || item;
    return {
      title: source.name,
      url: source.url,
      language: source.inLanguage,
      date: source.dateModified || source.datePublished,
      date_kind: source.dateModified ? 'dateModified' : 'datePublished',
    };
  });
  assert.deepEqual(
    actual.filter((r) => frozenURLs.has(r.url)),
    frozen.primary,
    'all 27 original edition identities and their relative order survive'
  );
  assert.equal(items.length, schema(pages.writing).mainEntity.numberOfItems);
  const expected = [
    'thinking-systems',
    'ai-verification-crisis',
    'agentic-loops',
    'beyond-embeddings',
    'ai-native-workflows-have-a-moat-problem',
  ];
  assert.deepEqual(
    featured.map((row) => row[2].match(/href="articles\/([a-z0-9-]+)\.html"/)?.[1]),
    expected
  );
  assert.ok(pages.writing.includes(frozen.secondary[0].url));
  assert.ok(pages.writing.includes('LinkedIn edition · 27 Aug 2026'));
});

test('portrait is a real sized local asset and unverified talk languages are omitted', () => {
  const photo = fs.readFileSync(path.join(root, 'assets/vitalii-oborskyi.jpg'));
  assert.equal(photo[0], 0xff);
  assert.equal(photo[1], 0xd8);
  assert.ok(photo.length < 200000);
  const cutout = fs.readFileSync(path.join(root, 'assets/vitalii-oborskyi-cutout.webp'));
  assert.equal(cutout.subarray(8, 12).toString(), 'WEBP');
  assert.ok(cutout.length < 80000);
  assert.match(
    pages.index,
    /<img class="portrait-media" src="media\/[a-f0-9]{64}\/vitalii-oborskyi-cutout.webp" alt="Portrait of Vitalii Oborskyi with the background removed" width="780" height="721"/
  );
  const talks = talkRows(pages.talks);
  assert.deepEqual(
    talks.map((row) => row[1]),
    events.map((event) => event.language || undefined)
  );
  for (const [index, row] of talks.entries()) {
    if (events[index].language) continue;
    assert.doesNotMatch(row[0], /data-language|language-badge|Language unconfirmed/);
  }
  assert.doesNotMatch(pages.talks, /not yet been confirmed|Language unconfirmed/);
  assert.ok(talks[0][2].includes(events[0].metadata[0].text));
  assert.ok(pages.talks.includes('id="ukrainian-talks"'));
});

test('Talks follows canonical events while retaining the frozen provenance of its migrated collection', () => {
  const inventory = require('../review/issue-48/source-inventory.json').talks;
  const amendment = require('../review/issue-48/content-amendment.json');
  const recordingAmendment = require('../review/issue-61/content-amendment.json');
  const positioningAmendment = require('../review/issue-41/2026-10-09-positioning-amendment.json');
  const { restoreContentAmendment } = require('../tools/check_site_seo.cjs');
  const historical = amendment.changes.find(
    (change) => change.page === 'talks' && change.id === 'talks'
  );
  const section = {
    ...historical,
    before: normalizeHTML(historical.before),
    after: normalizeHTML(historical.after),
  };
  const currentSection = normalizeHTML(
    require('../tools/site/content.cjs').fragment(
      path.join(root, '..'),
      'site/content/pages/talks/talks.json',
      require('../tools/site/content.cjs').catalog(path.join(root, '..'))
    ).html
  );
  const provenSection = restoreContentAmendment(
    beforeDevCon(require('../tools/check_site_seo.cjs').restoreEventsCatalog(currentSection)),
    'talks',
    require('../review/issue-108/content-amendment.json')
  );
  assert.equal(
    restoreContentAmendment(
      restoreContentAmendment(provenSection, 'talks', positioningAmendment),
      'talks',
      recordingAmendment
    ),
    section.after,
    'the exact positioning and PMDay amendments preserve the earlier event inventory'
  );
  assert.ok(pages.talks.includes(currentSection), 'generated page carries the authored section');
  const cards = talkRows(provenSection);
  assert.equal(talkRows(currentSection).length, events.length);
  const earlierCards = talkRows(
    restoreContentAmendment(provenSection, 'talks', positioningAmendment)
  );
  const priorCards = talkRows(section.after);
  const oldCards = talkRows(section.before);
  assert.deepEqual(
    cards.map((row) => row[2].match(/<h3 class="talk-title"[^>]*>(.*?)<\/h3>/)[1]),
    [
      'AI Changes the Delivery System and the Product Itself',
      'Designing Non-Deterministic Systems',
      'Uncertainty Architecture &amp; software delivery',
      'Discussion: Operating AI systems',
    ]
  );
  assert.deepEqual(
    earlierCards.slice(1).map((row) => row[0]),
    priorCards.slice(1).map((row) => row[0]),
    'reversing only the declared positioning changes preserves all other events'
  );
  assert.equal(earlierCards[1][0], oldCards[1][0], 'historical Corning remains exact');
  for (const old of oldCards) {
    for (const [, url] of old[0].matchAll(/href="([^"]+)"/g)) {
      assert.ok(provenSection.includes(`href="${url}"`), 'frozen event source survives');
    }
  }
  assert.deepEqual(
    inventory.map((row) => [
      row.id,
      row.event_id,
      row.disposition,
      row.event_date,
      row.spoken_language,
    ]),
    [
      ['T1', 'pmday-2026-autumn', 'enrich-existing', '2026-09-26', 'uk'],
      ['T2', 'betelgeuse', 'enrich-existing', null, 'unconfirmed'],
      ['T3', 'swarchua', 'add-distinct-event', null, 'unconfirmed'],
    ]
  );
  const sources = [
    'https://www.linkedin.com/posts/vitaliioborskyi_thank-you-to-the-ua-project-management-day-activity-7510403699689771008-L6yl',
    'https://ua.linkedin.com/posts/vitaliioborskyi_%D0%B2%D0%BE%D0%BB%D0%BE%D0%B4%D0%B8%D0%BC%D0%B8%D1%80-%D0%B4%D1%8F%D0%BA%D1%83%D1%8E-%D0%B7%D0%B0-%D0%BF%D0%BE%D1%81%D1%82-%D0%B2%D1%96%D0%BD-%D1%83%D0%B2%D1%96%D0%BC%D0%BA%D0%BD%D1%83%D0%B2-%D1%83-activity-7479802249829928961-PmrF',
    'https://ua.linkedin.com/posts/vitaliioborskyi_software-architecture-activity-7477274339411693569-dJhu',
  ];
  assert.deepEqual(
    inventory.map((row) => row.canonical_url),
    sources
  );
  assert.deepEqual(
    inventory.map((row) => row.post_published_at),
    ['2026-09-28T18:22:58.558Z', '2026-07-06T07:43:44.346Z', '2026-06-29T08:18:43.534Z']
  );
  sources.forEach((url, index) => {
    assert.equal(
      cards[[0, 2, 3][index]][0].split(`href="${url}"`).length - 1,
      1,
      'each new source belongs to its single event'
    );
  });
  assert.deepEqual(
    [...provenSection.matchAll(/<time datetime="([^"]+)"/g)].map((row) => row[1]),
    ['2026-09-26']
  );
  assert.doesNotMatch(
    cards
      .slice(1)
      .map((row) => row[0])
      .join(''),
    /<time\b|2026-07-06|2026-06-29|2026-06-13/
  );
  const [pmdayChange] = recordingAmendment.changes;
  assert.equal(recordingAmendment.changes.length, 1, 'one existing PMDay card changes');
  assert.deepEqual([pmdayChange.page, pmdayChange.id], ['talks', 'pmday-recording']);
  assert.equal(normalizeHTML(pmdayChange.before), priorCards[0][0]);
  assert.equal(normalizeHTML(pmdayChange.after), earlierCards[0][0]);
  assert.equal(cards[0][1], 'uk', 'spoken language remains Ukrainian');
  assert.ok(cards[0][0].includes('<span>PMDay 2026 · Recording in Ukrainian</span>'));
  assert.ok(
    cards[0][0].includes(
      '<h3 class="talk-title">AI Changes the Delivery System and the Product Itself</h3>'
    ),
    'English display title is not marked as Ukrainian text'
  );
  assert.ok(
    cards[0][0].includes(
      '<p>A talk on two connected shifts: how AI changes software delivery, and how model judgment changes the products we build. It explores the implications for requirements, verification, release readiness, operational control, and shared responsibility across the team.</p>'
    )
  );
  const pmdayRecordingUrl = 'https://youtu.be/xSgWjuGqC9I?is=Rf9XOk8qrTw8I9aE';
  assert.equal(cards[0][0].split(`href="${pmdayRecordingUrl}"`).length - 1, 1);
  assert.ok(
    cards[0][0].includes(`<a class="text-link" href="${pmdayRecordingUrl}">Watch the recording`)
  );
  assert.doesNotMatch(cards[0][0], /slides/i, 'no unprovided slide edition is advertised');
  assert.deepEqual(
    [...cards[0][0].matchAll(/href="([^"]+)"/g)].map((row) => row[1]).sort(),
    [...priorCards[0][0].matchAll(/href="([^"]+)"/g)]
      .map((row) => row[1])
      .concat(pmdayRecordingUrl)
      .sort(),
    'recording is the sole new resource and earlier PMDay sources survive'
  );
  const recording = inventory[2].recording;
  assert.equal(recording.canonical_url, 'https://www.youtube.com/watch?v=1MPsDi3wuF4');
  assert.equal(recording.title, 'AI discussion');
  assert.equal(recording.channel, 'Neverdrak');
  assert.equal(recording.source_link_verified, true);
  assert.equal(recording.target_metadata_read, true);
  assert.equal(recording.playback_or_transcript_inspected, false);
  assert.ok(
    cards[3][0].includes(`href="${recording.canonical_url}">Watch the recording · AI discussion`)
  );
  for (const card of cards) {
    assert.doesNotMatch(
      card[0],
      /<\/div><p class="edition-link">/,
      'secondary links remain in the content grid column'
    );
  }
  for (const row of inventory) {
    assert.match(row.sha256, /^[a-f0-9]{64}$/);
  }
  const description = require('../site/content/pages/talks/metadata.json').description;
  assert.equal(
    description,
    'Upcoming UA Online PMDay 2027 Winter and the UA Online PMDay 2026 Autumn recording, plus talks and workshops on AI architecture and software delivery.'
  );
  for (const tag of [
    '<meta name="description"',
    '<meta property="og:description"',
    '<meta name="twitter:description"',
  ]) {
    assert.ok(pages.talks.includes(`${tag} content="${description}">`));
  }
});

test('Writing counts the rendered article collection and keeps alternate platforms inside their row', () => {
  const projectRoot = path.resolve(root, '..');
  const { catalog, routeInput } = require('../tools/site/content.cjs');
  const { validateCatalog, catalogCounts } = require('../tools/site/validate-catalog.cjs');
  const route = require('../site/routes.json').routes.find((entry) => entry.id === 'writing');
  const original = catalog(projectRoot);
  const readCounts = (candidate) => {
    validateCatalog(candidate);
    const rendered = routeInput(projectRoot, route, candidate);
    const html = normalizeHTML(rendered.main);
    const archive = html.match(/<p id="archive-count"[^>]*>(\d+) articles<\/p>/);
    assert.ok(archive, 'a simple generated count renders without authored count prose');
    const rows = articleRows(html);
    const counts = catalogCounts(candidate);
    assert.equal(Number(archive[1]), rows.length);
    assert.equal(rows.length, counts.primary.total);
    assert.equal(rendered.schema.mainEntity.numberOfItems, rows.length);
    assert.deepEqual(
      rendered.schema.mainEntity.itemListElement.map((entry) =>
        require('../tools/site/html.cjs').escapeAttribute(entry.item.url)
      ),
      rows.map((row) => row[2].match(/<a class="publication-title" href="([^"]+)"/)[1])
    );
    assert.doesNotMatch(html, /\{\{CATALOG_|primary archive records|The catalog links/);
    return {
      primary: [counts.primary.total, counts.primary.en, counts.primary.uk],
      linked: [counts.linked.total, counts.linked.en, counts.linked.uk],
    };
  };
  const before = readCounts(original);
  const languageChange = structuredClone(original);
  languageChange.records['publication-19'].edition.inLanguage = 'uk';
  const languageCounts = readCounts(languageChange);
  assert.deepEqual(languageCounts.primary, [
    before.primary[0],
    before.primary[1] - 1,
    before.primary[2] + 1,
  ]);
  assert.deepEqual(languageCounts.linked, [
    before.linked[0],
    before.linked[1] - 1,
    before.linked[2] + 1,
  ]);
  const alternateChange = structuredClone(original);
  const target = Object.values(alternateChange.records).find(
    (record) =>
      record.kind !== 'local-article' &&
      record.editions.length < 2 &&
      record.edition.inLanguage === 'en'
  );
  target.editions.push({
    ...target.edition,
    url: 'https://www.linkedin.com/pulse/issue41-counter-fixture/',
    platform: 'LinkedIn',
    relationship: 'same-topic-platform-edition',
    bodyEquivalenceVerified: false,
  });
  const alternateCounts = readCounts(alternateChange);
  assert.deepEqual(
    alternateCounts.primary,
    before.primary,
    'an alternate is not another primary work'
  );
  assert.deepEqual(alternateCounts.linked, [
    before.linked[0] + 1,
    before.linked[1] + 1,
    before.linked[2],
  ]);
  const duplicate = structuredClone(alternateChange);
  const duplicateTarget = Object.values(duplicate.records).find(
    (record) =>
      record.kind !== 'local-article' &&
      record.edition.url !== target.edition.url &&
      record.editions.length < 2
  );
  duplicateTarget.editions.push(structuredClone(target.editions.at(-1)));
  assert.throws(
    () => validateCatalog(duplicate),
    /Duplicate edition URL/,
    'duplicated links cannot inflate the catalog'
  );
});

test('the ordinary Writing collection accepts undated multi-author local editions and escaped query URLs', () => {
  const projectRoot = path.resolve(root, '..');
  const content = require('../tools/site/content.cjs');
  const { validateLocalCatalog } = require('../tools/site/validate-catalog.cjs');
  const route = require('../site/routes.json').routes.find((entry) => entry.id === 'writing');
  const catalog = content.catalog(projectRoot);
  const existingModels = new Map(
    require('../tools/site/articles.cjs')
      .select(projectRoot, [], catalog)
      .map((article) => [article.metadata.id, article])
  );
  const originalCount = Object.keys(catalog.records).length;
  const year = nextYear(catalog);
  const authors = [
    { '@type': 'Person', name: 'First declared author', url: 'https://author.example/first' },
    { '@type': 'Person', name: 'Second declared author', url: 'https://author.example/second' },
  ];
  const local = {
    kind: 'local-article',
    article: 'multi-author-test',
    edition: {
      '@type': 'Article',
      name: 'An accepted preparation without an observed publication date',
      url: 'articles/multi-author-test.html',
      inLanguage: 'en',
      author: authors,
    },
    editions: [],
    discussions: [],
    presentation: { topic: 'systems', kind: 'Article', publisher: 'Author site' },
  };
  const localRecord = nextRecordId(catalog);
  catalog.records[localRecord] = local;
  catalog.structuredOrder.push({ record: localRecord });
  const query = structuredClone(catalog.records['publication-01']);
  query.edition.name = 'A dated external article with query parameters';
  query.edition.url = 'https://example.test/article?a=1&b=2';
  query.edition.datePublished = year + '-01-01';
  const queryRecord = nextRecordId(catalog);
  catalog.records[queryRecord] = query;
  catalog.structuredOrder.push({ record: queryRecord });
  const accepted = {
    metadata: {
      id: local.article,
      status: 'accepted',
      title: local.edition.name,
      language: local.edition.inLanguage,
      authors,
    },
    url: local.edition.url,
    source: { state: 'committed', sha256: 'a'.repeat(64) },
    edition: { id: 'first-preparation' },
    events: [],
  };
  validateLocalCatalog(catalog, (id) => (id === local.article ? accepted : existingModels.get(id)));
  const rendered = content.routeInput(projectRoot, route, catalog);
  const html = normalizeHTML(rendered.main);
  const { rows, items } = assertWritingCollection(catalog, html, rendered.schema.mainEntity);
  assert.equal(rows.length, originalCount + 2);
  assert.match(
    html,
    new RegExp('id="archive-count"[^>]*>' + (originalCount + 2) + ' articles</p>')
  );
  assert.match(html, /href="https:\/\/example\.test\/article\?a=1&amp;b=2"/);
  assert.match(html, /id="year-undated"/);
  const item = items.find(({ item }) => item.url === local.edition.url).item;
  assert.deepEqual(item.author, authors);
  assert.equal(item.datePublished, undefined);
  assert.equal(item.dateModified, undefined);
  assert.equal(
    items.find(({ item }) => item.url === query.edition.url).item.url,
    query.edition.url
  );
});

function localTargetIds(html, name) {
  const values = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(values.length, new Set(values).size, name);
  return new Set(values);
}

function assertLocalPageReferences(documents, revision, readResource) {
  const ids = new Map(
    Object.entries(documents).map(([name, html]) => [name + '.html', localTargetIds(html, name)])
  );
  const resources = [];
  for (const [name, html] of Object.entries(documents)) {
    const svg = html.match(/<svg class="space-fallback"[\s\S]*?<\/svg>/)?.[0];
    assert.ok(svg, name + ' has its canonical fallback');
    let resourceBytes;
    const resource = require('../tools/site/fallback.cjs').resolveRouteResource(
      svg,
      name,
      revision.routes[name].assets,
      (target) => {
        resourceBytes = readResource(target);
        return resourceBytes;
      }
    );
    if (!resource) continue;
    assert.ok(!ids.has(resource.name), 'duplicate local resource target');
    ids.set(resource.name, localTargetIds(resourceBytes.toString('utf8'), resource.name));
    resources.push(resource.name);
  }
  for (const [name, html] of Object.entries(documents)) {
    for (const [, values] of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
      for (const id of values.split(/\s+/)) assert.ok(ids.get(name + '.html').has(id), id);
    }
    for (const [, value] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (value.startsWith('https://') || value === 'mailto:oborskyivitalii@gmail.com') continue;
      assert.doesNotMatch(value, /drafts|review\/|SEO-|\.md(?:#|$)/);
      const [base, fragment] = value.split('#');
      const target = !base ? name + '.html' : base === './' ? 'index.html' : base;
      const absolute = path.resolve(root, target);
      assert.ok(absolute.startsWith(root + path.sep));
      assert.ok(fs.existsSync(absolute), value);
      if (fragment) assert.ok(ids.get(target)?.has(fragment), value);
    }
  }
  return resources;
}

test('page IDs, ARIA targets, local resources and fragments resolve without draft leakage', () => {
  const revision = JSON.parse(fs.readFileSync(path.join(root, 'site-revision.json')));
  const readResource = (target) => fs.readFileSync(path.join(root, target));
  const resources = assertLocalPageReferences(pages, revision, readResource);
  if (resources.length) {
    assert.deepEqual(
      resources.sort(),
      Object.values(revision.routes)
        .flatMap((route) => route.assets || [])
        .sort(),
      'complete declared room resource set'
    );
    const retained = require('../site/retained/manifest.json').files;
    const expectedMedia = [
      ...new Set([
        ...resources,
        ...Object.values(revision.articles || {}).flatMap((article) => article.assets),
        ...Object.keys(retained).filter((name) => name.startsWith('article-media/')),
      ]),
    ].sort();
    assert.deepEqual(
      require('../tools/quality/artifact.cjs')
        .entries(path.join(root, 'article-media'))
        .map((entry) => 'article-media/' + entry.path)
        .sort(),
      expectedMedia
    );
    assert.throws(
      () =>
        assertLocalPageReferences(
          { ...pages, index: pages.index + `<a href="${resources[0]}#missing-fragment">x</a>` },
          revision,
          readResource
        ),
      /missing-fragment/
    );
    const undeclared = structuredClone(revision);
    delete undeclared.routes.research.assets;
    assert.throws(
      () => assertLocalPageReferences(pages, undeclared, readResource),
      /Undeclared room fallback resource/
    );
    assert.throws(
      () =>
        assertLocalPageReferences(pages, revision, (target) =>
          Buffer.concat([readResource(target), Buffer.from('\n')])
        ),
      /fallback resource identity differs/
    );
  }
  const expected = [
    '.nojekyll',
    'archive.js',
    'assets',
    'credits.html',
    'index.html',
    'media',
    'navigation.js',
    'publication-index.json',
    'research.html',
    'runtime',
    'site-revision.json',
    'snapshots',
    'space.js',
    'styles.css',
    'talks.html',
    'theme.js',
    'writing.html',
  ].concat(
    resources.length ? ['article-media'] : [],
    Object.keys(revision.articles || {}).length ? ['articles', 'article-snapshots'] : []
  );
  assert.deepEqual(fs.readdirSync(root).sort(), expected.sort());
  const { mediaFiles } = require('../tools/site/snapshot.cjs');
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(root, 'site-revision.json'))).mediaFiles,
    mediaFiles,
    'current published revision declares the complete maintained media inventory'
  );
  assert.deepEqual(
    fs.readdirSync(path.join(root, 'assets')).sort(),
    [...mediaFiles].sort(),
    'current media aliases contain every required asset and no extras'
  );
});

test('Home provides the agreed reader path, precise public actions and a real contact alternative', () => {
  const home = pages.index;
  const stops = [...home.matchAll(/data-space-stop="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(stops, [
    'hero',
    'help',
    'research',
    'writing',
    'acknowledgements',
    'about',
    'contact',
  ]);
  // Exact copy is owned by the SEO amendment; retain the single reader landmark.
  const headings = [...home.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/g)];
  assert.equal(headings.length, 1);
  assert.match(headings[0][0], /<h1 id="author-name">[^<]/);
  assert.notEqual(headings[0][0].replace(/<[^>]+>/g, '').trim(), '');
  assert.ok(
    home.includes(
      'Vitalii Oborskyi · Enterprise delivery leader &amp; independent research author.'
    )
  );
  assert.ok(home.indexOf('class="hero-lead"') < home.indexOf('class="hero-actions"'));
  for (const person of ['Matthew Skelton', 'Markus Kopko'])
    assert.ok(home.includes(`>${person}</a></h3>`));
  assert.ok(home.includes('href="#contact">Start a conversation'));
  assert.ok(home.includes('href="#help">Where I contribute</a>'));
  assert.ok(home.includes('Where I work<br>and contribute.'));
  for (const domain of [
    'AI-assisted delivery<br>transformation and verification.',
    'Enterprise AI governance<br>and agentic operating models.',
    'Engineering leadership,<br>organizational capability and applied research.',
  ])
    assert.ok(home.includes('<h3>' + domain + '</h3>'), domain);
  const contact = home.match(/<section[^>]*\bid="contact"[\s\S]*?<\/section>/)[0];
  assert.ok(
    contact.indexOf('enterprise leadership opportunities') <
      contact.indexOf('selected advisory work')
  );
  assert.ok(contact.includes('research collaboration'));
  assert.ok(
    contact.includes('selected advisory work where my experience and research may be relevant')
  );
  assert.ok(
    home.includes('href="https://calendar.app.google/zy9rAnUcoWygSdxH7">Book a conversation')
  );
  assert.ok(home.includes('href="mailto:oborskyivitalii@gmail.com">oborskyivitalii@gmail.com'));
  // Decorative SVG and exact engine/route identities are not author claims.
  assert.doesNotMatch(
    home
      .replace(/<svg\b[\s\S]*?<\/svg>/g, '')
      .replace(/<meta name="site-(?:engine|route)" content="[a-f0-9]{64}"\s*\/?>/g, ''),
    /href="#"|Trusted by|CPC|RankSpot|4400|4,400|established consultancy|consulting firm|service packages|guaranteed outcomes/
  );
  for (const text of [
    'generation, understanding, verification and ownership',
    'human roles, decision authority, evidence and corrective action',
    'those responses need testing in each setting',
    'proposals to develop and test, not a production assurance standard',
    'Examples of work, depending on the role, organization and agreed scope',
    'Enterprise delivery experience, independent research, published articles and talks.',
  ])
    assert.ok(home.includes(text), text);
  for (const page of Object.values(pages))
    assert.ok(page.includes('href="./#contact">Contact</a>'));
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.doesNotMatch(css, /\.portrait-composition::(?:before|after)/);
  const { createHash } = require('node:crypto');
  for (const [file, hash] of Object.entries(
    require('../review/sol-execution-20261002/BASELINE.json').assets
  ))
    assert.equal(
      createHash('sha256')
        .update(fs.readFileSync(path.resolve(root, '..', file)))
        .digest('hex'),
      hash
    );
});

test('PMDay upcoming and Autumn naming preserve confirmed facts and existing presentation', () => {
  const { restoreEventsCatalog, restoreContentAmendment } = require('../tools/check_site_seo.cjs');
  const record = require('../review/issue-108/content-amendment.json');
  const html = beforeDevCon(restoreEventsCatalog(pages.talks));
  const cards = talkRows(html);
  assert.equal(cards.length, 5);
  const upcoming = cards[0][0];
  assert.match(upcoming, /id="pmday-winter-2027"/);
  assert.match(upcoming, /<span>Upcoming<\/span><span>Online conference<\/span>/);
  assert.match(upcoming, /<time datetime="2027-01-30">30 January 2027<\/time>/);
  assert.match(upcoming, /<h3 class="talk-title">UA Online PMDay 2027 Winter<\/h3>/);
  assert.match(upcoming, /I’ll be speaking at UA Online PMDay 2027 Winter/);
  assert.match(upcoming, /href="https:\/\/pmday.org\/online">Programme &amp; registration /);
  assert.doesNotMatch(upcoming, /data-language|language-badge|datetime="[^"T]+T|slides|recording/i);
  assert.match(cards[1][0], /UA Online PMDay 2026 Autumn · Recording in Ukrainian/);
  assert.equal(cards[1][1], 'uk');
  assert.match(cards[1][0], /datetime="2026-09-26"/);
  assert.ok(html.indexOf('id="upcoming-talks"') < html.indexOf('id="ukrainian-talks"'));
  assert.match(html, /href="#upcoming-talks">Upcoming<\/a>/);
  const earlier = talkRows(restoreContentAmendment(html, 'talks', record));
  assert.deepEqual(cards.slice(2), earlier.slice(1), 'all other talk cards remain exact');
  assert.deepEqual(
    [...cards[1][0].matchAll(/href="([^"]+)"/g)].map((row) => row[1]),
    [...earlier[0][0].matchAll(/href="([^"]+)"/g)].map((row) => row[1]),
    'Autumn recording, original announcement and reflection destinations survive'
  );
  const preserved = restoreContentAmendment(html, 'talks', record);
  for (const [from, to] of [
    ['UA Online PMDay 2027 Winter', 'UA Online PMDay 2026 Autumn'],
    ['datetime="2027-01-30"', 'datetime="2027-01-31"'],
    ['https://pmday.org/online', 'https://example.com/tickets'],
    ['UA Online PMDay 2026 Autumn ·', 'PMDay 2026 ·'],
    ['<span>Online conference</span>', '<span>In-person conference</span>'],
    [upcoming, upcoming.replace('<article ', '<article data-language="en" ')],
    [upcoming, ''],
  ]) {
    assert.ok(html.includes(from));
    assert.notEqual(restoreContentAmendment(html.replace(from, to), 'talks', record), preserved);
  }
});

test('completed DevCon talk belongs with past events and preserves previous public facts', () => {
  const { restore } = require('../tools/check_site_seo.cjs');
  const cp = require('node:child_process');
  const record = require('../review/issue-126/content-amendment.json');
  const baseline = normalizeHTML(
    cp.execFileSync('git', ['show', record.baseline + ':docs/talks.html'], {
      cwd: path.join(root, '..'),
      encoding: 'utf8',
    })
  );
  const html = pages.talks;
  const cards = talkRows(html);
  assert.equal(cards.length, 6);
  const card = cards.find((row) => row[0].includes('id="devcon-romania-2026"'))?.[0];
  assert.ok(card);
  assert.match(card, /id="devcon-romania-2026"/);
  assert.match(card, /DevCon Romania 2026 · DevOps Con/);
  assert.match(card, /datetime="2026-11-04">4 November 2026/);
  assert.match(card, /Conference talk · Bucharest, Romania/);
  assert.match(card, /I spoke in Bucharest/);
  assert.match(card, /AI Changes the Delivery System and the Product Itself/);
  assert.match(card, /href="https:\/\/www.dev-con.ro\/agenda\/12-devops-con"/);
  assert.doesNotMatch(
    card,
    /Upcoming|I’ll be speaking|The talk asks|12:30|13:00|slides|recording|Hotel Caro/i
  );
  assert.ok(html.indexOf(card) > html.indexOf('id="other-talks"'));
  const upcoming = html.slice(
    html.indexOf('id="upcoming-talks"'),
    html.indexOf('id="ukrainian-talks"')
  );
  assert.doesNotMatch(upcoming, /devcon-romania-2026/);
  assert.match(upcoming, /pmday-winter-2027/);
  assert.deepEqual(
    cards.filter((row) => row[0] !== card),
    talkRows(baseline),
    'every previous event remains exact and ordered'
  );
  const section = (value) => value.match(/<section id="talks"[\s\S]*?<\/section>/)[0];
  assert.equal(
    section(beforeDevCon(require('../tools/check_site_seo.cjs').restoreEventsCatalog(html))),
    section(baseline)
  );
  assert.equal(
    talkRows(html.replace(card, '')).length,
    5,
    'missing card fails the six-event inventory oracle'
  );
  assert.doesNotThrow(() => restore(html, 'talks'));
  for (const [from, to] of [
    ['2026-11-04', '2026-11-05'],
    ['I spoke in Bucharest', 'I will speak in Bucharest'],
    ['https://www.dev-con.ro/agenda/12-devops-con', 'https://example.com/agenda'],
    [card, card.replace('</article>', '<a href="draft.pdf">Slides</a></article>')],
  ]) {
    assert.notEqual(from, to);
    assert.ok(html.includes(from));
    assert.throws(
      () => restore(html.replace(from, to), 'talks'),
      /event output differs from validated canonical data/
    );
  }
});

test('synthetic catalog isolation refuses the actual source root before changing it', () => {
  const { isolateLegacyCatalog } = require('./fixtures/catalog.cjs');
  const source = path.resolve(__dirname, '..');
  assert.throws(() => isolateLegacyCatalog(source, source), /requires a distinct fixture root/);
});
