# Changelog

All notable changes to `FlicLabs/creditable-mcp` are documented in this file.

## Local research 1.2.0 · 2026-12-14

- Added `find_co_investors` for 594 investor pairs across 252 public rounds. Filter by backer, lead, company, stage, role, repeat rounds and available deck instructions.
- Added source, role, checksum and offline client tests. The remote MCP endpoints keep their existing tool sets.

## Hackathon scorecard 1.1 · 2026-12-14

- Added a two-project rehearsal, numbered rosters, conflict-aware judge assignments, workload estimates and a separate assignment CSV.
- Preserved the version 1 score file and kept exclusions and assignment plans out of it. The organizer checks conflicts and verifies the completed schedule.

## Hackathon scorecard 1.0 · 2026-12-14

- Added an offline judging tool, practice roster, scoring guide and checks for missing reviews, conflicts and duplicate scores.
- Linked the website’s private preview for completed short Markdown drafts and application JSON. The draft does not give permission to send anything.

## Local research 1.1.0 · 2026-12-14

- Filter by application, accelerator program, pitch email or direct message. Email results lead to the investor’s own instructions.
- Added 31 pitch routes, 17 deck checklists and 14 investor guides. The snapshot now covers 196 routes across 195 investors.
- Preserved the review date on each guide and checklist. Included published criteria where available.

## Application templates 1.0 · 2026-12-13

- Added [two blank Markdown drafts](packs/creditable/README.md), an Applier-compatible manifest and offline checks for question limits, required fields and privacy.
- Added the website shortcut for drafting from a public GitHub repository, README or SKILL.md. Final review and submission still happen on the form.

## Local research 1.0.0 · 2026-12-13

- Added four local read-only tools over stdio, an offline CLI, an attributed snapshot and an English and Chinese setup guide.
- Included the reproducible public-data refresh script, offline checksum verification and a client smoke test with networking blocked.
- The hosted five-tool server remains at version 1.2.0. Discovery retains its three read-only tools.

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
