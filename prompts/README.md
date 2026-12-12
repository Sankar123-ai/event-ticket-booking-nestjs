# AI Chat History

This folder holds the complete, unedited AI chat histories
for this assessment, as required by the kata's AI Usage
Policy.

## Status: EXPORTS PENDING — NOT YET EXPORTED

As of the last commit touching this folder, **no chat history
has been exported yet**. The subfolders below are prepared
placeholders only. Sankar will add the complete, unedited
history of every session with each tool before submitting.
Nothing here is a transcript, and no transcript content has
been written by an AI assistant into this folder.

## Tools used on this kata

| Tool | Session | Role | Export location | Status |
|---|---|---|---|---|
| ChatGPT | Brief preparation (before 2026-12-10) | Preparing/refining the detailed project brief and requirements | `prompts/chatgpt/chatgpt-session.md` | NOT YET EXPORTED |
| Muse (Muse Spark) via Muse | 2026-12-10 | Pair-programming implementation, test-first in phases | `prompts/muse/muse-session-2026-12-10.md` | NOT YET EXPORTED |
| Muse (Muse Spark) via Muse | 2026-12-11 | Pre-submission review fixes (event-deletion 409, AI-usage disclosure) | `prompts/muse/muse-session-2026-12-11.md` | NOT YET EXPORTED |
| Muse (Muse Spark) via Muse | 2026-12-12 | Finishing audit (deploy-config fix, smoke test, final verification) | `prompts/muse/muse-session-2026-12-12.md` | NOT YET EXPORTED |

## What Sankar must do before submitting

1. **ChatGPT:** export (or copy completely, if export is
   unavailable) every ChatGPT conversation used to prepare
   and refine the brief/requirements into
   `prompts/chatgpt/chatgpt-session.md`. If more than one
   conversation was used, add one file per conversation
   (`chatgpt-session-2.md`, …) and list them in
   `prompts/chatgpt/README.md`.
2. **Muse:** export every Muse session used on this
   kata, one file per session, covering the planning
   conversation and every implementation phase, including
   the pre-submission review fixes and the finishing audit:
   `prompts/muse/muse-session-2026-12-10.md`,
   `prompts/muse/muse-session-2026-12-11.md` and
   `prompts/muse/muse-session-2026-12-12.md`. Export these
   **last**, after the final commit, so no session is
   missing from the record.
3. Do not summarise, edit or convert any history; summarised
   or edited history may lead to rejection. Only credentials,
   personal information and local file paths may be redacted,
   per the kata rules.
4. Update the status table above and each subfolder README
   once the files are in place, then commit.

## Reminder

These exports are a submission requirement, on the same
footing as the code and README. The histories must cover
every session used on this assessment with each tool.

Every commit that used AI carries a
`Co-authored-by: Muse (Muse Spark) <AI@users.noreply.github.com>`
trailer. See the "My AI Usage" section of the root README
for the full disclosure and reflection.
