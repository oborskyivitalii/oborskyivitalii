# Review records

`review/` keeps short decision records: Markdown notes and JSON receipts that a
later reader needs to understand why a change was accepted. It is not a store for
screenshots, logs, archives or rendered pages.

## What may be added

- Markdown or JSON files of at most 64 KiB, for example a guide-review receipt or
  an editorial decision note.
- Everything else stays outside Git: put screenshots and logs in the pull request
  description or a comment, and keep generated bundles as CI artifacts or release
  assets. Link to them from the record when a reader needs them.

`tests/test_root_layout.py` enforces this. `ReviewEvidenceTests` fails when a
pull request adds or changes a binary file, a text file over 64 KiB, or a
Markdown or JSON file that is not UTF-8 text, anywhere under `review/`.

## Legacy evidence

Before issue #226, reviews also committed rendered pages, screenshots, archives
and scan logs here. About 1,100 such files remain, frozen at commit `173be596`.
[`legacy-evidence.json`](legacy-evidence.json) lists every folder that holds them,
with file counts, bytes and a digest of the file contents. A legacy file may
not be changed or replaced. The test pins the record itself, so removing legacy
files means updating both the record and the pinned digest in the same pull
request. The files stay readable in place and in Git history.

The sixteen `review/site-v1-20261004-v11-*.html` preview copies are not frozen.
`tools/build_site_previews.cjs` regenerates them whenever the principal pages
change, and `proveGeneratedChecksums` in `tools/quality/generated-checksums.cjs`
fails if they are stale. The owner
took them out of the freeze on 16 December 2026 (only these sixteen names;
the rest of the record is unchanged), because the two checks
otherwise contradicted each other.

| Group | Files | What it holds |
| --- | --- | --- |
| `review/issue-N/` | 624 | Evidence for issue N: checks, screenshots, scan results |
| `review/site-v1-*` | 337 | Early site previews and offline bundles from October 2026 |
| `review/site-*-2026MMDD/`, `review/sol-*/` | 108 | Dated site audits, engine and scroll work, visual iterations |
| Other dated folders | 29 | Staging, SEO, writing and maintenance probes from October 2026 |
| `review/assets/`, `review/site-visual-*`, `build_visual_proposal.cjs` | 7 | Visual proposal sources |

Moving the legacy files to a release archive, or removing them from Git history,
is a separate decision for the repository owner.
