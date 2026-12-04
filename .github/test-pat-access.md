# GitHub PAT Test

Verifiserer at GitHub MCP fungerer med PAT-token fra Mathias.

**Token gir:** Admin/Push/Pull på `DenckerStudio/Folkets-meninger`.
**MCP:** GitHub MCP (https://api.githubcopilot.com/mcp/)
**Konto:** DenckerStudio (alias «Folkets meninger»)

**Tid:** 2026-12-04 07:40 UTC

**Status:** ✅ **BEREDSKAP** — Cursor Auto kan nå:
- `git clone`, `push`, `pull` (via lokal clone + git)
- Se åpne PRs/Issues (#379, #380)
- Koble til n8n/Cursor workflow (via heyklever MCP)

**Oppsett:**
- **Composio GitHub:** `DenckerStudio` / «Folkets meninger» (ACTIVE)
- **GitHub MCP:** Enabled, signed-in via PAT
- **Local clone:** `/data/.openmausbot/shared-projects/Folkets-meninger`

**Routing:** Kode-, repo- og GitHub-oppgaver tas fra **Fig** (Head of Developer).
