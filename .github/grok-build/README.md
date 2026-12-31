# Grok Build Cloud control

This dedicated automation branch is not an application release branch. Do not merge it into main. Changes to the request document trigger a scoped, owner-only GitHub Actions run. The workflow accesses the Grok Build Cloud API directly; no n8n and no third-party GitHub Actions.

- Secret: repository secret GROK_BUILD_API_KEY (a Cloud Agents API user or scoped service key, not a model API key). Never put it in a commit, request document, or log. Limit access to Folkets-meninger where supported. No production secrets are forwarded.
- Request: .github/grok-build/request.json. Public repository: only non-sensitive public-code instructions, never private data, credentials, or undisclosed security details. Do not use this branch for application source.
- Check: {"operation":"check","request_id":"<unique lowercase UUID>"} calls the model-list endpoint read-only.
- Launch: {"operation":"launch","request_id":"<unique lowercase UUID>","task":"<explicitly authorized public-code task>"} starts one agent from main, on a separate branch, with auto-create PR but no merge or deploy. Use the same request ID if the outcome is uncertain; the provider rejects duplicate agent IDs. Never rerun with a fresh ID until the prior result is verified.
- Status: {"operation":"status","request_id":"<same UUID as launch>","run_id":"<run id returned by API>"} checks only that run.
- Grok's own usage quota and billing apply; check the spend limit. Review and merge remain with the authorized release coordinator, following AGENTS.md and same-head green GitHub Actions CI.

API: https://docs.grok.com/build/agents-window/cloud-agent/api/endpoints
