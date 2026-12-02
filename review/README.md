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
pull request adds a binary file, or a text file over 64 KiB, anywhere under
`review/`.

## Legacy evidence

Before issue #226, reviews also committed rendered pages, screenshots, archives
and scan logs here. About 1,100 such files remain, frozen at commit `173be596`.
[`legacy-evidence.json`](legacy-evidence.json) lists every folder that holds them,
with file counts and bytes. Those counts may fall but not rise. The files stay
readable in place and in Git history.

| Group                                   | What it holds                                                 |
| --------------------------------------- | ------------------------------------------------------------- |
| `review/issue-N/`                       | Evidence for issue N: checks, screenshots, scan results       |
| `review/site-v1-*`                      | Early site previews and offline bundles from October 2026     |
| `review/*-staging-*/`                   | Staging probes from the first delivery work                   |
| `review/root-history-*/`                | Root documents archived when the repository layout was split |
| `review/assets/`, `review/site-visual-*` | Visual proposal sources                                       |

Moving the legacy files to a release archive, or removing them from Git history,
is a separate decision for the repository owner.
