#!/usr/bin/env node
'use strict';

// Compact reading PDF for an article's public materials block.
// Usage: node tools/publishing/reading-pdf.cjs <article-id> <output.pdf> --label "R4 edition"
// See guides/ARTICLE-MATERIALS.md#reading-pdf.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { loadArticle } = require('./article.cjs');

const root = path.resolve(__dirname, '../..');
const referenceSections = ['references', 'references-and-related-work', 'sources'];

function fontDirectory() {
  const toolchain = path.join(__dirname, 'toolchain');
  const declared = JSON.parse(fs.readFileSync(path.join(toolchain, 'package.json'), 'utf8'))
    .dependencies['dejavu-fonts-ttf'];
  const installed = path.join(toolchain, 'node_modules/dejavu-fonts-ttf');
  const manifest = path.join(installed, 'package.json');
  if (!fs.existsSync(manifest)) {
    throw new Error('Reading PDF fonts are missing; run npm ci --ignore-scripts in its toolchain');
  }
  if (JSON.parse(fs.readFileSync(manifest, 'utf8')).version !== declared) {
    throw new Error('Reading PDF fonts differ from their exact lock');
  }
  return path.join(installed, 'ttf');
}

function python() {
  const venv = path.resolve(__dirname, '../quality/toolchain/venv/bin/python');
  return process.env.SITE_MEDIA_PYTHON || (fs.existsSync(venv) ? venv : 'python3');
}

function parse(argv) {
  const [articleId, output, ...rest] = argv;
  if (!articleId || !output) {
    throw new Error('Usage: reading-pdf.cjs <article-id> <output.pdf> --label <edition label>');
  }
  const labelIndex = rest.indexOf('--label');
  const label = labelIndex >= 0 ? rest[labelIndex + 1] : '';
  if (!label || label.length > 40 || /[\r\n]/.test(label)) {
    throw new Error('--label requires a single-line edition label of at most 40 characters');
  }
  return { articleId, output: path.resolve(output), label };
}

function main() {
  const { articleId, output, label } = parse(process.argv.slice(2));
  const article = loadArticle(root, articleId);
  const { metadata } = article;
  const spec = {
    output,
    fontDirectory: fontDirectory(),
    title: metadata.title,
    author: metadata.authors.map((author) => author.name).join(', '),
    subject: `${label}; content edition ${article.edition.id}`,
    footer: `vitaliioborskyi.ai · ${metadata.title} · ${label}`,
    heroAssetId: article.assets[0]?.id || null,
    referenceSections,
    tree: article.model.tree,
    assets: article.assets.map((asset) => ({
      id: asset.id,
      file: path.join(root, asset.path),
      width: asset.width,
      height: asset.height,
      caption: asset.caption,
    })),
  };
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const partial = path.join(
    path.dirname(output),
    `.${path.basename(output)}.${process.pid}.partial`
  );
  try {
    install(spec, partial, output);
  } finally {
    fs.rmSync(partial, { force: true });
  }
}

function install(spec, partial, output) {
  const child = spawnSync(python(), [path.join(__dirname, 'reading-pdf.py')], {
    input: JSON.stringify({ ...spec, output: partial }),
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 8_000_000,
  });
  if (child.error || child.status !== 0) {
    throw new Error('Reading PDF export failed: ' + (child.stderr || child.error));
  }
  const bytes = fs.readFileSync(partial);
  if (bytes.length > 2_000_000) {
    throw new Error(`Reading PDF exceeds the 2 MB material boundary: ${bytes.length} bytes`);
  }
  fs.renameSync(partial, output);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  process.stdout.write(JSON.stringify({ output, bytes: bytes.length, sha256 }) + '\n');
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
