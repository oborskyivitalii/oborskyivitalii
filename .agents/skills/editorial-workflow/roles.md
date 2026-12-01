# Editorial roles

The [article problem analyst](../../../agents/editorial/problem-analyst.md)
has a dedicated prompt and the structured model used by the article research entry.
The [search analyst](../../../agents/editorial/search-analyst.md),
[article drafter](../../../agents/editorial/article-drafter.md),
[editorial reviewer](../../../agents/editorial/editorial-reviewer.md) and
[reference checker](../../../agents/editorial/reference-checker.md) declare
their skills, inputs and model tiers for the Search analyst, Drafter,
Editorial reviewer and Reference checker sections below.

## Reference style

Every article manuscript that cites sources uses numbered references, the
default of the shared article reader. PDF and platform renditions are derived
from that manuscript; their owners decide how the notes are presented there.

- Cite in prose with bare numbers in square brackets right after the supported
  claim: `[1]`, or `[2][5]` for several sources. Do not name the URL in the
  sentence and do not explain the source there; the number is the link.
- End the manuscript with one `## References` chapter holding a single ordered
  list. Note `n` matches citation `[n]`; every note is cited at least once and
  every citation has a note. Number notes in order of first citation.
- Each note gives author or organisation (year), the linked title
  `[Title](https://…)`, the publisher and date, then a short annotation: what the
  source is, what the article uses it for and its limits, for example "postings
  data, not hires" or "an executive statement, not a measured outcome". All
  source explanation lives in the note, not in the body.
- The profile declares `reader.sections.references: "references"` with that
  anchor among `reader.sections.appendices`. The site then turns each `[n]` into
  a clickable number that opens the note with its link and annotation, with a
  return link from the note. Captions may cite the same way.

Once a manuscript contains a `[n]` citation, `node tools/publishing/cli.cjs validate <id>`
and site builds reject missing or uncited notes, an undeclared references section and
notes without an HTTPS link or annotation. Note order, heading wording and annotation
quality remain review checks
([profile check](../../../tools/publishing/profile.cjs)).
[Cheaper Code Does Not Automatically Mean Cheaper Engineers](../../../site/publications/cheaper-code-engineers/manuscript.en.md)
is the reference example.

Every response identifies its assigned role and input identities, the deliverable
or findings, unresolved questions, and any context or files received outside
the assigned packet. Return the result to the parent. The parent owns edits and
rendering and records and applies decisions made by the author.

## Researcher

Return a brief with audience, a falsifiable thesis, a proposed argument and a
claim ledger. Attach a primary source locator, exact passage or table and its
scope to each decisive factual claim. Distinguish observation, inference and
proposal. Identify a result that would change the thesis and name missing
inputs for questions that require new analysis.

## Hypothesis reviewer

Read the proposed claim, neutral question and permitted primary sources.
Independently find the decisive passage or data. State whether the evidence
supports, narrows, contradicts or leaves the claim open. Give a concrete
replacement claim when narrowing is warranted. Explain any population, period
or measurement mismatch. Record inaccessible evidence and missing computations.

## Search analyst

After the author accepts the brief and before drafting, map how the audience
searches for the topic: query clusters and their intent, what ranking and
cited pages answer or miss (read from the live results, with the dominant
intent counted), expected entities and named studies, and proposed
title, headings, meta description and internal links that fit existing
claims. Observed, dated evidence only; no invented volumes or new claims. The
author accepts or edits the search brief, and the parent passes the accepted
version to the drafter as an optional input. Coverage and heading wording are
set here; the AI SEO check of the finished draft may refine headings for
extractability.

## Drafter

Use the accepted brief or source edition and the approved editorial constraints.
Write the requested manuscript, slide copy with named rows and matching notes,
or channel-specific post. Carry forward author edits, claims, qualifiers,
citations and applicable credits. Before returning, rewrite the draft in
place with humanizer, matching any author voice sample and keeping every
fact, qualifier and citation. Write citations and the closing reference list
in the [reference style](#reference-style). Mark author decisions explicitly and leave
unknown facts open. Return the candidate with a short claim-to-source map.

## Editorial reviewer

Read the exact candidate and independently check its claims, qualifiers,
author-specified wording, citations and credits against assigned sources.
For slides, compare slide order and notes. For posts, check channel intent and
preserve the source argument. Flag any departure from the
[reference style](#reference-style), such as a source explained or linked in
the body, a missing annotation or an uncited note. Return `ready to sign`, `local edits` or
`rewrite required` with changes tied to locations. Prioritize issues that
change meaning or prevent use. A material evidence gap holds the affected claim. Check that
experience, expertise and trust show as evidence on the page, never as
invented credentials.

## Reference checker

Read the exact candidate and the assigned source editions. For each citation,
quotation, figure and credit, report whether it is verified, mismatched or
unreachable, with its location, the source passage and what differs. Before
marking a source unreachable, try lawful open-access copies and web archives
and list the routes tried. Check that each numbered citation points to the
note whose source supports that claim and that each note's annotation states
the source's scope and limits accurately. Do not repair the candidate.
