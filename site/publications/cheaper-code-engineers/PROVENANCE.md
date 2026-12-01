# Cheaper Code publication provenance

Owner: [issue #172](https://github.com/oborskyivitalii/oborskyivitalii/issues/172). This is a native site-first article by Vitalii Oborskyi. It has no earlier platform edition.

## Editorial chain

The article was drafted through the editorial roles from issue #217. The steps were: research and problem analysis, an independent hypothesis check, the author's thesis decision, the search landscape brief and its acceptance, and drafting. The draft then went through independent manuscript and reference checks and the author's revisions (drafts v2 to v8). Issue #172 comments record each step and the author's decisions. The author accepted the search brief, chose six key illustrations and asked to set the publication date to 30 November 2026.

The native manuscript keeps the v8 prose. The changes are:

- the author's date replaces the date placeholder in the byline;
- the six italic figure-caption paragraphs move into the declared asset captions, so the reader shows each caption once;
- numbered citations become plain `[n]` markers, which the reader links to the reference list;
- reference URLs become named links;
- the standard author-site biography and a one-line rights footer are added.

No argument, claim, qualifier or source was changed.

## Figures

All six figures are original diagrams and charts by the author's editorial process, drawn in the site palette. The SVG masters are kept in `review/issue-172/figures/`, and the PNGs are 2.5x renders of those masters.

Three figures are conceptual: two prices, the stock and flow model, and the four futures. Their captions say they are models or scenarios, not data. The other three are new charts and tables of values reported in the cited sources: Peng et al., Cui et al., METR and Chen & Stratton; SignalFire and Indeed Hiring Lab; and Levels.fyi. No third-party graphics are reproduced.

The author chose Figure 1 (two prices) as the cover and social preview artwork.

## Open items

- Yu & Moon: resolved on 30 November 2026. The author supplied the published PDF, whose header reads "Proceedings of the Ninth AAAI/ACM Conference on AI, Ethics, and Society (AIES 2026)". The successor edition `cheaper-code-engineers-en-20261130-aies` describes it as a peer-reviewed AIES 2026 paper, links the AIES proceedings page and keeps the arXiv version as a secondary link. The earlier edition record is retained.
- Narayanan & Feigh (2026) and the secondary-source executive quotes (Huang, Zuckerberg) are labelled as such in the reference list.
- The launch post is a draft for the author's decision.

## Not yet established

The canonical URL, the observed publication date and the publication events stay pending until the production site has been verified. LinkedIn and Medium posting stays manual and author-owned.

## Author revision after preview: 30 November 2026

After reviewing the staging preview, the author asked for two changes: an image at the start of the article, and less source detail in the body, with the detail moved into the references. The successor edition `cheaper-code-engineers-en-20261130-r2` makes both changes.

- **Opening image.** A new original conceptual illustration, "Two prices, diverging", follows the byline. It is the cover, hero and social preview image. Its SVG master is `review/issue-172/figures/cover.svg`.
- **Annotated references.** The article-drafter role rewrote the body. Venues, dates, author lists, sample sizes and statistics moved from the body into annotations on the same 44 references, so the body is about 20% shorter. Each annotation says what the source is, how it was produced, why it is cited and what it does not show.
- **What stayed in the body.** Qualifiers that change a claim's meaning stay in the body, for example "descriptive", "perceptions", "a model, not a measurement" and "no direct study".
- **Unchanged.** All citation numbers, reference links, figures, headings, byline, About section and rights line are unchanged.

A fresh editorial reviewer checked the draft against the accepted edition. It found misattributed quotes, causal verbs replacing statistical findings, some lost hedges and a few cuts beyond source detail. All findings were corrected. A second fresh re-check confirmed the corrections and three remaining local edits, which were also applied. No new facts or sources were added.

## External link re-check: 30 November 2026

At the author's request, the reference-checker role opened every external link again (59 unique URLs) and compared each with the claim it supports. The successor edition `cheaper-code-engineers-en-20261130-r3` applies these corrections:

- **[13] Chen & Stratton.** The 56.1% is the time from review submission to merge, not to approval. The body, the annotation, the fig03 alt text and the fig03 label now say so. The figure was re-rendered from its SVG master.
- **[5] Benioff.** The Register reports a "30 percent productivity increase on engineering", without "about". The wording now follows the source.
- **[24] Narayanan & Feigh.** The abstract says the dependencies "led to heightened workload". The earlier claim that workload did not differ was wrong and is corrected.
- **[33] Simkute et al.** The paper is published in the *International Journal of Human–Computer Interaction* (2024). It is now cited by DOI as peer-reviewed, with the arXiv version kept as a secondary link.
- **[43] PwC.** The 62% premium is calculated across 16 sectors. The "since 2021" comparison comes from the Global findings PDF, now linked.
- **Bibliographic details.** These were completed: the date and full title for [15], volume and pages for [28], a DOI as the primary link for [31] with the full-text mirror kept, the year and title punctuation for [38], and full titles for [9], [10], [12] and [37]. For [44], the unverified revision date was removed, and it is now cited as May 2025. For [23], "RAW-TLX" became "TLX".

No new sources were added, and the citation numbering is unchanged.

A fresh independent reviewer checked r3 against the sources. It found that "first published in *Generative AI*" contradicted the author's page, which lists the LinkedIn copy on 27 August 2026 and names *Generative AI* as the source edition. The successor edition `cheaper-code-engineers-en-20261130-r4` corrects the wording. The reviewer could not open the Narayanan & Feigh abstract. The corrected workload wording follows the abstract text as indexed by Semantic Scholar: "Dependencies also led to heightened workload, which was not mitigated by the level of information abstraction." The re-rendered fig03 SVG master no longer carries the embedded content-credential manifest of the previous master. That manifest was bound to the earlier bytes, so it no longer applies.

## Reading PDF (30 November 2026)

The R4 reading PDF in `materials/reading-r4.pdf` (SHA256 e0f2d059…a2d, eleven A4
pages) is exported from the unchanged R4 edition by
`tools/publishing/reading-pdf.cjs` and selected in `materials.json`. It adds no
claim, figure or source; the edition and semantic digest are unchanged. Review
record: `materials/reviews/reading-pdf-r4.md`.
