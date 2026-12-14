# Stack Credits

Find relevant startup programs from your actual project dependencies. Run locally, without pasting a private dependency list into chat.

- Matches **166 npm names and 84 Python names** across **48 provider programs**. The catalog includes official URLs, access requirements and billing questions.
- Checks only the files you select. No account, package install, API key, internet access, submission action or hosted server is required for a scan.
- Explains what to verify. A MongoDB driver could point at a self-managed database. An OpenAI library could use a different service. Check the bill before counting a benefit.

## Try the sample

From this plugin directory, use Node.js 22 or later.

```sh
node skills/stack-credits/scripts/scan.mjs --demo
node skills/stack-credits/scripts/scan.mjs --demo --json --include-dev
```

The first command finds five provider programs from six declarations. Both `sentry-sdk` and `@sentry/nextjs` appear under Sentry. The second command includes Wrangler from development dependencies, which adds a possible Cloudflare account to check.

| Example | What to check first |
| --- | --- |
| PostHog | Do you pay for a hosted project, and is the company under two years old? |
| AWS | Are S3 requests billed to your own AWS account or a compatible service? |
| Sentry | Is the organization already on a paid plan? |
| OpenAI | Which endpoint actually bills your calls, and do you have an eligible referral? |
| Supabase | Is this hosted? The cataloged program requires venture funding and an AWS Activate route. |

## Run on selected files

From your project root, give the scanner’s absolute path and the individual files to read. Replace the example path.

```sh
node /path/to/stack-credits/skills/stack-credits/scripts/scan.mjs package.json api/requirements.txt
```

Use `--json` for structured evidence. The result includes matched public names, declaration types, file numbers, skipped counts, program terms and official links. It excludes repository paths, dependency versions, unmatched names and raw lines. The scanner does not execute project scripts or follow includes. Read [supported formats and limits](skills/stack-credits/references/formats.md).

## Use as a Copilot skill

With this repository checked out, open Copilot CLI from your project directory with the absolute path to this plugin.

```sh
copilot --plugin-dir /path/to/creditable-mcp/plugins/stack-credits
```

Ask Copilot to use `stack-credits` on the files you specify. Try this request.

> Check package.json and api/requirements.txt for startup programs. Group duplicate billing services. Show me the direct routes first and flag cloud services I might be hosting myself. Stay offline.

The [skill](skills/stack-credits/SKILL.md) is self-contained. The host can process your request, commands and results even when the scanner itself is offline. For a fully local review, run the scanner directly in your own terminal.

## Review and maintain

The snapshot was checked on December 13, 2026. Each result points directly to the provider. Confirm current restrictions, credit expiry and renewal prices there. No match proves usage or eligibility. Run `node --test stack-credits.test.mjs` for offline checks, including all package-to-program mappings and input boundaries.

The code is [MIT licensed](LICENSE). The [catalog](skills/stack-credits/references/programs.json) contains the exact package names used. It draws program details from Creditable’s public research. [Startup Credits](https://startupcredits.fyi/data/) by startupcredits.fyi, December 8, 2026, helped identify provider pages under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Creditable selected records, removed tracking parameters, checked provider pages and wrote the billing questions and matching rules. Preserve this attribution with data exports.
