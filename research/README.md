# Local investor and startup credit research

Find the exact way to approach a firm before you prepare a deck. Compare programs that mention your investor or accelerator. The server runs over standard input and output (stdio) and reads the [included snapshot](data/manifest.json). It makes no network requests at search time. A host application may still send your prompts to a model or retain history. Use only public search terms.

[中文说明](README.zh-CN.md) · [Investor guides](https://creditable.vc/first-check/investors) · [Co-investors](https://creditable.vc/first-check/co-investors) · [Credits by backer](https://creditable.vc/startup-credits-by-investor)

## Try a search

Use Node.js 22 or newer. Run these commands from the repository root.

```sh
cd research
npm ci --ignore-scripts --no-audit --no-fund
npm run verify
npm test
node search.mjs find_pitch_routes '{"query":"Seedcamp"}'
node search.mjs find_pitch_routes '{"channel":"pitch_email","guideOnly":true,"limit":3}'
node search.mjs find_pitch_routes '{"format":"optional","limit":3}'
node search.mjs find_pitch_routes '{"historicalStage":"pre-seed","ledOnly":true,"guideOnly":true}'
node search.mjs find_co_investors '{"backer":"Kima Ventures","repeatOnly":true}'
node search.mjs find_co_investors '{"historicalStage":"pre-seed","deckOnly":true,"role":"co_lead","limit":3}'
node search.mjs find_startup_credits '{"access":"Direct application","limit":3}'
node search.mjs find_backer_mentions '{"organization":"Y Combinator","provider":"Plivo"}'
node search.mjs read_creditable_program
```

Installation downloads the locked dependencies. Searches and tests then work offline. A search for Precursor Ventures points to its own deck-link rules. A search for Plivo and Y Combinator preserves two cohort labels within a single result. A name match alone cannot establish eligibility.

## Connect an MCP client

Put the absolute path of the downloaded `research/server.mjs` file into your client’s stdio configuration. Replace the example path below. Run `node -p "require('node:path').resolve('server.mjs')"` from this directory to see the path. Use the absolute path to Node as the command if your desktop app does not inherit your shell’s PATH.

```json
{
  "mcpServers": {
    "creditable-local-research": {
      "command": "node",
      "args": ["/absolute/path/to/creditable-mcp/research/server.mjs"]
    }
  }
}
```

Enable only this server for local research. It has five read-only tools. It cannot match people privately, accept files, apply, send email, or redeem provider offers. The separately installed [hosted connector](../README.md) offers a different tool set.

| Tool | Inputs | Example result |
| --- | --- | --- |
| `find_pitch_routes` | Optional `query`, `channel`, `format`, `historicalStage`, `ledOnly`, `guideOnly` | Official form or contact instructions, source dates, and historical evidence when available |
| `find_co_investors` | Optional `backer`, `lead`, `company`, `role`, `historicalStage`, `repeatOnly`, `deckOnly` | Pairs on the same round with dates, named roles, sources and lead pitch instructions |
| `find_startup_credits` | Optional `query` and `access` | Provider page, access route and points to check |
| `find_backer_mentions` | Required `organization`, optional `provider` | Public provider references, names as published and verification links |
| `read_creditable_program` | Empty object | Free application, group and event links, 7% equity proposal and separate signed agreement |

All four searches support `offset` and `limit` (default 4, maximum 8). Continue with the returned `nextOffset`. Query using names or terms in the public materials, mostly English. Names are case and accent insensitive. Search the topic separately from the firm for broad queries.

- The `channel` filter selects the published method for getting in touch. It covers 144 applications (`application`), 12 programs (`accelerator_application`), 39 email instructions (`pitch_email`) and one direct message (`direct_message`). Email results link to the firm's own instructions. A filter for `format` narrows the results further to specific evidence about materials.
- Use the `checked` date on each route, guide or deck record to judge its age. Verify the current deadline before applying.
- The format choices are `link`, `upload`, `optional`, `form`, `email` and `video`. They reflect documented options in the deck directory. A missing format may simply be unreviewed.
- Historical stage accepts `pre-seed` or `seed`. A lead is explicitly named as lead or co-lead in a source. Filtering by stage and role uses the same round. Results still include context for both stages. Confirm current investment criteria directly.
- Program access accepts `Multiple routes`, `Direct application`, `Funding required` or `Affiliation required`. The 61 general programs and the 45 programs with published organization references overlap. Avoid adding their counts or advertised amounts.

## Looking for a second investor

Start with the name of an investor in an announced round. Searching for Kima Ventures with `repeatOnly` returns Seedcamp across seven common rounds. Add `company: "Plakar"` and remove `repeatOnly` to inspect that announcement on its own. A company or stage filter applies before checking for a repeat.

The sample has 468 starting investors linked to 109 leads with pitch instructions. There are 594 directed pairs in 252 distinct rounds. A lead and a co-lead can appear in both directions. `distinctRounds` counts each round once across *all* matching pages. Use `roundId` to combine searches. The optional `role` is the second investor's reported role, either `lead` or `co_lead`. The evidence cannot tell you who can arrange an introduction.

## Coverage, attribution and updates

The December 14, 2026 snapshot includes 196 public pitch routes across 195 investors, 106 deck checklists, 46 detailed guides, 61 startup programs and 1,206 provider references to 859 organizations. The historical rounds are from the November 11, 2026 [Atlas](https://creditable.vc/first-check/methodology) sample. Pitch instructions have separate dates. The generator keeps a source page for email routes, omits addresses, and includes one historical example per available stage. It does not infer a relationship between the listing and Creditable.

Creditable compiled the [public records](data/manifest.json) from official application pages, announcements and provider materials. [Startup Credits](https://startupcredits.fyi/data/) helped identify provider pages, using its December 8, 2026 data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected programs, checked the linked sources, organized access conditions and wrote our own notes. Each provider controls its own terms. The repository’s MIT license covers the code. Preserve the source attribution when reusing data.

For a fresh check, use the published links or the [hosted research service](https://creditable.vc/agents#discovery). To propose a new snapshot, run `node snapshot.mjs --refresh` deliberately. This separate maintainer command reads published JSON and calls only the read-only pitch search on creditable.vc. It does not transmit search history or private information. Review the diff, update dated assertions for material changes, run verification and tests, then open a pull request. The server never refreshes on its own.

## Applying to Creditable

Any founder can [apply for free](https://creditable.vc/apply) with an idea, app, skill, demo or deck. For selected builders, the optional 7% equity partnership requires a separate signed agreement. It includes a funded $200/month AI plan, network access and help seeking eligible credits. Providers decide awards. For [group applications](https://creditable.vc/refer), every person submits individually. Ask the founder’s permission for each submission and the exact materials. This server provides the links and cannot send applications.
