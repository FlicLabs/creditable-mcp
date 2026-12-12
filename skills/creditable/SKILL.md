---
name: creditable
description: >-
  Zero-auth Streamable HTTP MCP server for Creditable (creditable v1.1.0, 5 live tools): search public firm-level pitch instructions in the First Check Atlas, discover startup credit and builder resources, read Creditable's published builder program rules, validate startup intake payloads, and submit founder-authorized projects.
license: MIT
compatibility: Streamable HTTP MCP client (https://creditable.vc/mcp)
metadata:
  author: FlicLabs / Creditable
  version: "1.0.0"
  homepage: https://creditable.vc/agents
  repository: https://github.com/FlicLabs/creditable-mcp
---

# Creditable MCP Server (`creditable` v1.1.0)

Use this skill whenever the user needs capabilities provided by **Creditable** via its live Streamable HTTP Model Context Protocol (MCP) server.

## 1. Connect the Remote MCP Server

- **Streamable HTTP Endpoint:** `https://creditable.vc/mcp`
- **Website / Docs:** https://creditable.vc/agents
- **Official MCP Registry ID:** `io.github.FlicLabs/creditable`

Authentication: **Zero-auth** (no API key or account required).

```bash
claude mcp add --transport http creditable https://creditable.vc/mcp
```

## 2. Live MCP Tools (5 Verified Tools)

| Tool | Parameters (`*` required) | Description |
| --- | --- | --- |
| `search_investor_routes` | `query`, `stage`, `channel`, `limit` | Find public firm-level pitch instructions in the First Check Atlas by investor name, keyword, historical stage or channel. Returns official sources and check dates. A historical… |
| `find_builder_resources` | `goal`* | Find an appropriate starting point for meeting investors, exploring a cofounder or early-team conversation, or checking startup credits. Returns public guides and opt-in SyncedIn… |
| `read_program` | *(none)* | Read Creditable’s published builder offer and submission rules. No cash check size, duration, funding guarantee or review deadline is published. Applying creates no commitment. |
| `validate_submission` | `submission`* | Check founder-approved project details against the existing intake schema without saving or sending an application. Does not return the applicant’s personal details. |
| `submit_project` | `submission`*, `idempotencyKey`*, `confirmSubmission`* | Send an actual founder-approved startup submission to Creditable’s private review queue. Requires explicit confirmation, founder_authorized:true and review/contact consent. Reuse… |

## 3. Recommended Workflows

1. Search Creditable's First Check Atlas for public pre-seed AI investor pitch instructions.
2. Find builder starting points for startup cloud credits and cofounder introductions.
3. Read Creditable's published builder offer rules and validate my startup intake draft without submitting.

## 4. Guardrails

- Call the live MCP tools directly rather than guessing or fabricating responses.
- Verify required parameters against the live tool schema before invoking state-changing tools.
- For full endpoint details and privacy/security terms, consult https://creditable.vc/agents and https://github.com/FlicLabs/creditable-mcp/blob/main/SECURITY.md.
