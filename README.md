# Creditable — First Check Investor Atlas & Startup Builder MCP

[![FlicLabs/creditable-mcp MCP server](https://glama.ai/mcp/servers/FlicLabs/creditable-mcp/badges/score.svg)](https://glama.ai/mcp/servers/FlicLabs/creditable-mcp) [![skills.sh](https://img.shields.io/badge/skills.sh-creditable--mcp-111827)](https://skills.sh/fliclabs/creditable-mcp) [![MCP Registry](https://img.shields.io/badge/MCP%20Registry-io.github.FlicLabs%2Fcreditable-2563eb)](https://registry.modelcontextprotocol.io/v0/servers?search=creditable) [![Validate Manifests & Skills](https://github.com/FlicLabs/creditable-mcp/actions/workflows/validate.yml/badge.svg)](https://github.com/FlicLabs/creditable-mcp/actions/workflows/validate.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

Zero-auth Streamable HTTP MCP server for Creditable (creditable v1.1.0, 5 live tools): search public firm-level pitch instructions in the First Check Atlas, discover startup credit and builder resources, read Creditable's published builder program rules, validate startup intake payloads, and submit founder-authorized projects.

- **Remote MCP Endpoint:** `https://creditable.vc/mcp`
- **Live Server Info:** `creditable` `v1.1.0` (5 verified live tools)
- **Official MCP Registry:** `io.github.FlicLabs/creditable`
- **Website & Documentation:** [https://creditable.vc/agents](https://creditable.vc/agents)
- **Privacy & Security:** [https://github.com/FlicLabs/creditable-mcp/blob/main/SECURITY.md](https://github.com/FlicLabs/creditable-mcp/blob/main/SECURITY.md) · [SECURITY.md](./SECURITY.md)

---

## Install as a Plugin or Agent Skill

### Claude Code Plugin Marketplace (MCP Server + Skill)
```text
/plugin install creditable --marketplace FlicLabs/creditable-mcp
```
Or add the marketplace first:
```text
/plugin marketplace add FlicLabs/creditable-mcp
/plugin install creditable@creditable
```

### Universal Agent Skills CLI (`npx skills`)
Works across Claude Code, Codex, Cursor, Windsurf, OpenClaw, OpenCode, Antigravity, and other Agent Skills clients:
```bash
npx skills add FlicLabs/creditable-mcp
```

### Validated Multi-Client Manifests Included
- **Official MCP Registry & Glama:** `server.json` (`io.github.FlicLabs/creditable`) + `glama.json`
- **Claude Code:** `.claude-plugin/marketplace.json` + `.claude-plugin/plugin.json` + `.mcp.json`
- **OpenAI Codex:** `.codex-plugin/plugin.json` + `.mcp.json`
- **Cursor:** `.cursor-plugin/marketplace.json` + `.cursor-plugin/plugin.json` + `mcp.json`
- **Open Agent Plugins 1.0.0:** `plugin.json` + `mcp.json` + `skills/creditable/SKILL.md`

---

## Connect the Remote MCP Server (All Clients)

> **Zero-Auth:** No API key or account signup is required to connect and call tools.

### Claude Code
```bash
claude mcp add --transport http creditable https://creditable.vc/mcp
```

### Claude Desktop
1. Open **Settings → Connectors → Add custom connector** and enter `https://creditable.vc/mcp`.
2. Or add via `mcp-remote` in `claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "creditable": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://creditable.vc/mcp"]
    }
  }
}
```

### OpenAI Codex
```bash
codex mcp add creditable --url https://creditable.vc/mcp
```
Or add to `~/.codex/config.toml`:
```toml
[mcp_servers.creditable]
url = "https://creditable.vc/mcp"
```

### Cursor
[![Install in Cursor](https://img.shields.io/badge/Cursor-Install%20Creditable%20MCP-111827)](https://cursor.com/en/install-mcp?name=creditable&config=eyJ1cmwiOiAiaHR0cHM6Ly9jcmVkaXRhYmxlLnZjL21jcCJ9)

Or add to `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):
```json
{
  "mcpServers": {
    "creditable": {
      "url": "https://creditable.vc/mcp"
    }
  }
}
```

### Windsurf
Add to `~/.codeium/windsurf/mcp_config.json`:
```json
{
  "mcpServers": {
    "creditable": {
      "serverUrl": "https://creditable.vc/mcp"
    }
  }
}
```

### Cline
Add to `cline_mcp_settings.json`:
```json
{
  "mcpServers": {
    "creditable": {
      "type": "streamableHttp",
      "url": "https://creditable.vc/mcp",
      "disabled": false
    }
  }
}
```

### Roo Code
Add to `.roo/mcp.json` or `mcp_settings.json`:
```json
{
  "mcpServers": {
    "creditable": {
      "type": "streamable-http",
      "url": "https://creditable.vc/mcp"
    }
  }
}
```

### OpenCode
Add to `opencode.json`:
```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "creditable": {
      "type": "remote",
      "url": "https://creditable.vc/mcp",
      "enabled": true
    }
  }
}
```

### OpenClaw
Add to `~/.openclaw/openclaw.json`:
```json
{
  "mcp": {
    "servers": {
      "creditable": {
        "url": "https://creditable.vc/mcp",
        "transport": "streamable-http"
      }
    }
  }
}
```

### VS Code (GitHub Copilot)
[![Install in VS Code](https://img.shields.io/badge/VS%20Code-Install%20Creditable%20MCP-007ACC)](https://vscode.dev/redirect/mcp/install?name=creditable&config=%7B%22name%22%3A%20%22creditable%22%2C%20%22type%22%3A%20%22http%22%2C%20%22url%22%3A%20%22https%3A//creditable.vc/mcp%22%7D)

Or add to `.vscode/mcp.json`:
```json
{
  "servers": {
    "creditable": {
      "type": "http",
      "url": "https://creditable.vc/mcp"
    }
  }
}
```

### Zed
Add to Zed `settings.json`:
```json
{
  "context_servers": {
    "creditable": {
      "url": "https://creditable.vc/mcp"
    }
  }
}
```

### Antigravity
Add to `~/.gemini/config/mcp_config.json`:
```json
{
  "mcpServers": {
    "creditable": {
      "url": "https://creditable.vc/mcp"
    }
  }
}
```


---

## Verified Live MCP Tools (5 Tools)

Documented directly from live `POST https://creditable.vc/mcp` JSON-RPC `tools/list` (`creditable` v1.1.0):

| Tool | Parameters (`*` required) | Description |
| --- | --- | --- |
| `search_investor_routes` | `query`, `stage`, `channel`, `limit` | Find public firm-level pitch instructions in the First Check Atlas by investor name, keyword, historical stage or channel. Returns official sources and check dates. A historical investment… |
| `find_builder_resources` | `goal`* | Find an appropriate starting point for meeting investors, exploring a cofounder or early-team conversation, or checking startup credits. Returns public guides and opt-in SyncedIn links. No… |
| `read_program` | *(none)* | Read Creditable’s published builder offer and submission rules. No cash check size, duration, funding guarantee or review deadline is published. Applying creates no commitment. |
| `validate_submission` | `submission`* | Check founder-approved project details against the existing intake schema without saving or sending an application. Does not return the applicant’s personal details. |
| `submit_project` | `submission`*, `idempotencyKey`*, `confirmSubmission`* | Send an actual founder-approved startup submission to Creditable’s private review queue. Requires explicit confirmation, founder_authorized:true and review/contact consent. Reuse the exact… |

---

## Machine Discovery Endpoints

| Standard | Live URL |
| --- | --- |
| Streamable HTTP MCP Endpoint | [`https://creditable.vc/mcp`](https://creditable.vc/mcp) |
| OpenAPI Spec | [`https://creditable.vc/openapi.json`](https://creditable.vc/openapi.json) |
| LLM Documentation | [`https://creditable.vc/llms.txt`](https://creditable.vc/llms.txt) |

---

## Security, Privacy & License

- **Security:** See [SECURITY.md](./SECURITY.md) for responsible disclosure and architecture details.
- **Privacy:** [https://github.com/FlicLabs/creditable-mcp/blob/main/SECURITY.md](https://github.com/FlicLabs/creditable-mcp/blob/main/SECURITY.md)
- **Changelog:** See [CHANGELOG.md](./CHANGELOG.md)
- **License:** [MIT](./LICENSE)
