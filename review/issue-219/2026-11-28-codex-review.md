# Issue 219 — Codex review and isolated role launches

Owner: issue #219. Scope: the delivered environment (merged PR #220, `8886647e..2fee1a33` on main) and this closure PR.

## Why Codex

The maintainer works from an iPad through a cloud agent. On 2026-11-28 they enabled Codex code review for the repository and asked that DEVICE be met by a Codex review on GitHub. The parent agent that implemented #220 cannot prove `fork_turns="none"` for its own subagents (finding R01). A Codex cloud task started from a GitHub mention receives the repository and the mention text only, and none of the implementing conversation. That is the no-conversation-inheritance property `agents/reviewers/README.md` requires of another runner. Each launch below is verified from its own reply: what it cites must come from the repository, not from this conversation.

## Launches

| Gate / role                               | Launch                                                                 | Result link | Findings and dispositions |
| ----------------------------------------- | ---------------------------------------------------------------------- | ----------- | ------------------------- |
| DEVICE — Codex code review of the PR head | automatic review on open                                               | pending     | pending                   |
| Requirements & Acceptance                 | `@codex` mention with `agents/reviewers/requirements-acceptance.md`    | pending     | pending                   |
| Code review                               | `@codex` mention with `agents/reviewers/code-review.md`                | pending     | pending                   |
| White-box QA                              | `@codex` mention with `agents/reviewers/white-box-qa.md`               | pending     | pending                   |
| Exploratory / Interaction QA              | `@codex` mention with `agents/reviewers/exploratory-interaction-qa.md` | pending     | pending                   |

## Limits

Conversation isolation does not isolate the Codex account settings or the repository itself; that boundary is recorded, not hidden. Codex review adds findings and never approves or merges.
