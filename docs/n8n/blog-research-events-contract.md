# Research-to-blog: published-event deduplication

Use `POST /api/ops/blog/published-research-events` on fm-web with the existing
`x-cron-secret` ops credential. No body is required. The response contains only
`{ "docs": [{ "sourceEvent": "research_topic:<id>", "_status": "published" }] }`.
The server reads published posts using its existing CMS editor credential; it
does not pass that credential to n8n. Never query internal sourceEvent fields
from the anonymous CMS REST API, nor relax field permissions.

The list is read-only, limited to 10 pages of 100 published records, and fails
closed on partial or malformed data. No new resource is published. In the
research workflow, retain the existing node name and downstream duplicate gate,
switch only the read node to the authenticated POST, and ensure redirects are
disabled. Use the existing ops Header Auth credential from the draft POST node.
Deploy and verify the read-only endpoint first; then save/publish the restricted
node change, and observe the next scheduled run (do not manually trigger draft
generation). Roll back by disabling the new node configuration if necessary;
do not reopen the CMS field.

## Admin draft visibility

New agent-created drafts have review state `ny` and require editorial review.
Both `ny` and `til_vurdering` appear in the approval queue, while rejected and
expired records remain archived. The existing 72-hour soft expiry policy is
unchanged. The archive includes expired CMS drafts and can restore each chosen
non-rejected draft for review without publishing.
