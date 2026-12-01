# R4 reading PDF — author-review candidate

Owner: issue172. Prepared 30 November 2026 from the committed R4 manuscript and the semantic edition selected in publication.json (`cheaper-code-engineers-en-20261130-r4`). This is the website's downloadable reading edition of the already published article; it adds no new claim, figure or source.

Eleven A4 pages; PDF SHA256 e0f2d0596bfa66ecc2335150b55dfa6cfc1b640f75057acc44b5e8ad58791a2d, 1,108,735 bytes. Produced by `node tools/publishing/reading-pdf.cjs cheaper-code-engineers <output> --label "R4 edition"`: the repository's ReportLab native-AST reading exporter, promoted from the reviewed adapter retained in review/issue-169/r10 and review/issue-213. Same house layout as the SDLC reading PDFs: A4, compact body, small cover hero without caption, numbered figure captions, reference list and the footer "vitaliioborskyi.ai · title · edition". Fonts are DejaVu Sans, from the exact-pinned `dejavu-fonts-ttf` package in the publisher toolchain, embedded as subsets. Bytes are reproducible: two runs on the same source give identical output, and the permanent publishing suite checks that this file equals a fresh export.

Contents checked against the source: six figures at their manuscript positions with declared captions, all 62 unique external manuscript URLs present as link annotations, 44 numbered references, evidence note and author section. No managed-Chromium print claim is made.

Original text and diagrams remain CC BY 4.0; third-party sources retain their own terms. Editions, events, the published article and its platform kits are unchanged. This declaration admits the exact bytes to PR Preview and staging. Author visual acceptance and normal release gates are recorded separately in the owning PR.
