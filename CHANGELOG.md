# Changelog

All notable changes to `FlicLabs/creditable-mcp` are documented in this file.

## [1.2.0] - 2026-12-13

- Aligned client descriptions and the Skill with the live server’s five tools and eight resource goals.
- Added a read-only startup credits request and a synthetic validation example.
- Documented private applications, authorized material links, separate peer submissions, cohort interest, and how to verify a receipt without duplicating the application.

## [1.0.0] - 2026-12-12

### Added
- Official MCP Registry `server.json` (`2025-12-11` schema) with `io.github.FlicLabs/creditable`, `<=100`-char description, PNG/SVG icons, and Streamable HTTP remote `https://creditable.vc/mcp`.
- Multi-client plugin manifests for Claude Code (`.claude-plugin/`), Cursor (`.cursor-plugin/`), OpenAI Codex (`.codex-plugin/`), and Open Agent Plugins 1.0.0 (`plugin.json`, `mcp.json`, `.mcp.json`).
- `glama.json` ownership manifest, `skills/creditable/SKILL.md` documenting all 5 live verified tools, `assets/icon.png` + `assets/icon.svg`, and `SECURITY.md`.
- GitHub Actions CI (`validate.yml`) and Official MCP Registry OIDC publishing workflow (`publish-mcp-registry.yml`).
