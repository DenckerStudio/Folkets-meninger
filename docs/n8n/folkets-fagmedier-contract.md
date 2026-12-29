# Fagmedier (parallell n8n-jobb)

fm-admin leser datakontrakten i `kontrakt.md` (tabellene `folkets_fagmedier` og
`folkets_fagmedier_status`) via `N8N_API_URL` / `N8N_API_KEY`, på samme måte som
interessesignaler.

Valgfrie env:

- `N8N_FAGMEDIER_TABLE_ID`
- `N8N_FAGMEDIER_STATUS_TABLE_ID`
- `N8N_FAGMEDIER_TABLE_NAME` (default `folkets_fagmedier`)
- `N8N_FAGMEDIER_STATUS_TABLE_NAME` (default `folkets_fagmedier_status`)

RSS-headlines for automatiske bloggoppdateringer forblir i tabell `IecW86dQt72a99yy`.

Sakssøk krever **ingen** ny n8n-workflow for selve søket — kun fagmedie-tabellene over.