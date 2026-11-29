---
name: reference-check
description: Verify that each citation, quote, figure and credit in a candidate matches its assigned source.
---

# Reference check

For every reference in the candidate, check the following against the
assigned source edition:

1. The locator resolves to the named work, edition, page, slide or table.
2. A quotation is exact and contiguous. A paraphrase keeps the source scope,
   population, period and measurement.
3. Numbers, dates, names and titles match the source.
4. Required credits and licenses are present for reused text, figures and
   images.

Return each reference with `verified`, `mismatch` or `unreachable`, the
location in the candidate, the exact source passage (empty when there is
none) and a finding that says what differs or which credit is missing. Do not repair the
candidate; the parent applies changes.
