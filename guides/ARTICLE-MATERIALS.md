# Public article materials

Owner: [issue106](https://github.com/oborskyivitalii/oborskyivitalii/issues/106).
The author approved this reader integration on19October2026. The reusable
campaign stays in PR107; the existing reader in PR79 owns its minimal integration
hook. Campaign completion and other materials never gate article publication. The
[reading PDF](#reading-pdf) is required: every new article or website edition
ships it in the same release.

## One public allowlist

`site/publications/<article-id>/materials.json` explicitly selects public items.
There is no directory auto-discovery. Campaign briefs, draft posts, storyboards,
plans and review/observation notes are repository-only inputs. They are never
copied to the public tree. No allowlist means no materials block.

The source is the publisher's validated content edition and semantic digest:

```json
{
  "schema": 1,
  "articleId": "example-article",
  "source": {"editionId": "edition-one", "semanticSha256": "<publisher semantic SHA256>"},
  "items": [{
    "id": "reading-pdf",
    "kind": "pdf",
    "label": "Full reading PDF",
    "description": "Portable reading edition.",
    "credit": "<actual per-item credit and license boundary>",
    "visibility": "public",
    "target": {
      "kind": "file", "path": "materials/reading.pdf",
      "sha256": "<actual file SHA256>", "mime": "application/pdf"
    },
    "approval": null
  }]
}
```

Place that file at
`site/assets/publications/<article-id>/materials/reading.pdf`. Register its exact
bytes and rights basis in the existing central rights inventory before release;
this feature cannot supply missing clearance. Per-item credit is also visible in
the article. File targets accept bounded PDF and PNG only. Kinds are `pdf`,
`presentation`, `carousel`, `image`, `linkedin`, `medium`, `video`.

Reuse an existing declared article image with
`{"kind":"asset","id":"diagram","sha256":"<original publisher image SHA256>"}`.
This follows its current immutable hosted rendition without copying the media or
creating another editing owner. Existing print/platform source images are intact.

An external target has `kind: "external"`, `url`, exact UTC `observedAt` and a
pinned `evidence: {path, sha256}` under `materials/observations/<item-id>.md`.
LinkedIn, Medium and supported video-host links must match their declared channel;
Medium also admits `aiadvances.org`, a Medium publication on its own domain. The
observation note says what was actually checked. HTTPS, channel-host and public-host checks reject staging/preview URLs,
credentials, IP literals and reserved/private test domains. These checks do not
make an observation or approve platform admission for the author.

## Reading PDF

Every new article and every new website edition publishes a compact reading PDF
through this allowlist in the same website release, so readers who prefer a
document can download it from the article page. Export it from the frozen
edition with the repository producer:

```sh
node tools/publishing/reading-pdf.cjs <article-id> \
  site/assets/publications/<article-id>/materials/reading-rN.pdf --label "RN edition"
```

[reading-pdf.cjs](../tools/publishing/reading-pdf.cjs) loads the validated
article and its native publisher AST;
[reading-pdf.py](../tools/publishing/reading-pdf.py) renders the house layout
with the pinned ReportLab in the quality toolchain venv (`SITE_MEDIA_PYTHON`
overrides it). The layout is A4 and compact: title, subtitle and byline, the
first declared image as a small hero without caption, every other figure with its
declared caption, blockquotes, lists, tables, a numbered reference list and the
footer “vitaliioborskyi.ai · title · label” with page numbers. Fenced code uses
DejaVu Sans Mono; tall figures shrink to fit one page with their caption. Fonts are
DejaVu Sans from the exact-pinned `dejavu-fonts-ttf` package in the publisher
toolchain (`npm ci --ignore-scripts` there); a character they cannot draw fails
the export. The same source gives the same bytes. The file is written
under a temporary name and installed only after the 2 MB material limit passes.
The publishing suite re-exports the selected cheaper-code PDF and compares bytes
where the interpreter has the pinned ReportLab (the full toolchain venv); the
pillow-only source-test shards check the selected file's identity and links
only. No check yet refuses a new edition without a PDF item, so reviewers verify
that step.

Then declare a `pdf` item with label “Download the illustrated PDF — RN edition”,
register the bytes in `site/rights.json` and the path catalog, write the review
record under `materials/reviews/` and compute its approval binding. Inspect every
page and check that each manuscript URL survives as a link before approval. A new
edition adds a new file and item; it keeps old PDFs as historical files. The
[cheaper-code R4 material](../site/publications/cheaper-code-engineers/materials.json)
is the reference declaration. `render --pdf` remains the separate print-kit
export for platform handoff.

## Review binding and rendering

`visibility: "private"` and `approval: null` exclude the item from the block and
public resource inventory. An explicitly public item with a review record binds
its source edition, label/description/credit, file/URL and observation pins:

```json
{
  "bindingSha256": "<reviewBinding(declaration, item)>",
  "reviewedAt": "2026-10-19T10:00:00Z",
  "evidence": {"path": "materials/reviews/reading-pdf.md", "sha256": "<actual review SHA256>"}
}
```

This replaces `approval: null` only after actual review. Hashes establish byte
consistency, not independent acceptance or rights. Stale edition, file, credit,
label or evidence refuses compilation. Maximum16 items,2MB/file,16MB of newly
selected material; existing complete article/resource/HTML budgets still apply.

One [native template](../site/templates/components/article-materials.html) renders
“Materials and other formats” after source/rights details. The reader carries its
allowlist, evidence and selected files as source dependencies; the public output
contains only HTML and selected immutable `article-media/<sha256>/<filename>`
resources. The existing rights/release controls continue to verify those files.
No JavaScript is required to see or follow the links. Adding a material is a
content change after this platform capability is admitted.

The block's binding covers only selected reviewed public records. The raw
allowlist stays in audit and build-concurrency inputs, while private/pending
records do not participate in the public route identity. Adding, editing or
removing those records preserves every public byte, including when no block exists.

A new standalone export revalidates the current material files/reviews and the
complete selected block against its public article. A changed selected review,
file, approval or visibility requires a matching article rebuild first; the
export cannot silently repackage an old selection as current. Its source manifest
includes the declaration and selected material/evidence/template inputs. Existing
historical exports remain historical artifacts.

## Links back to the article

Start a new post or a post revision with the
[editorial workflow](../.agents/skills/editorial-workflow/SKILL.md) on the exact
accepted article edition. Feed reviewed copy back into the owning publication
or campaign route. The link and material approval rules below apply when a post
is actually observed and selected for the website.

Campaign validation returns each piece's `articleUrl`, derived from the
publisher's actually observed public canonical and optional validated section.
It stays null before publication; preview URLs are refused. Authors/kit adapters
use that URL in the post, carousel or next PDF export. This does not silently
rewrite previously published PDFs or invent social publication URLs. Existing
full-reading and PDF adapters keep ownership of those renditions.

Shared module: [article-materials.cjs](../tools/site/article-materials.cjs).
Permanent source negatives: [article-materials.test.cjs](../tests/article-materials.test.cjs).
The reader's existing article suite verifies actual compilation, immutable asset
closure and unchanged public bytes after working-campaign edits. Synthetic review
fixtures establish behavior only; author/mobile/rights/production gates remain
separate and the real PMDay campaign is not published by this feature.

## Platform editions live on the Writing card

Since 18 December 2026 (owner decision, issue 280), the materials block of a
site-first article (one with `profile.distribution`) carries no LinkedIn/Medium
items. After verified website publication, the author posts both platforms
manually, following the canonical
[site-first sequence](ARTICLE-WORKFLOW.md#site-first-distribution). Record each
actual URL and date as a dated catalog edition of the article in
`site/content/catalog.json`, following
[Writing records](SITE-CONTENT-RELEASE.md#writing-records), and what was checked
in the owning issue. The Writing card shows it as, for example,
"Medium edition · 7 Dec 2026".

The reasons: every article's Writing card already lists its platform editions,
and an end-of-article link to a platform copy sends readers away from the
canonical website edition. The materials block keeps the reading PDF and other
reader materials. This is an editorial rule: the `linkedin` and `medium` material
kinds and their pair check still work in code, and no check rejects a new pair.
Do not add one. A migrated article's header may still name its earlier platform
source edition; that is provenance, not a materials item.
