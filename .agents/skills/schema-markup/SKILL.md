---
name: schema-markup
description: Propose JSON-LD structured data that exactly matches the visible content and metadata of an article, talk or publication page.
---

# Schema markup

Adapted for author pages from Corey Haines's schema skill. See the [upstream
pin and license](../EDITORIAL-SOURCES.md). The site's
[SEO guide](../../../guides/SITE-SEO.md) governs structured data here.

Work on the candidate and the page metadata supplied in the constraints. The
result is a proposal for the page template, not hand-inserted markup. Use
JSON-LD with types the page already shows: for example `ScholarlyArticle` or
`Article` with `headline`, `author`, `datePublished`, `dateModified`,
`inLanguage` and `citation`; `PresentationDigitalDocument` or `Event` for
talks; `BreadcrumbList` for navigation. Never propose review, rating,
endorsement or popularity markup. Keep every value identical to the page and
list each property with its source. Leave out a property with no value, report
any omitted property that the type needs in limits, and name the validation
the parent should run.
