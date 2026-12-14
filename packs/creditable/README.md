# Draft an application to Creditable

Start with [the short application](short.md). A working title and a few honest lines about what you are making are enough to start. The [detailed application](detailed.md) is an alternative for founders who want to share more of their background and perspective.

Use one route for a project. Applying is free and open worldwide. There is no required deck, referral or cohort. A selected founder can choose a separate signed 7% equity agreement for a funded $200/month AI plan, a private builder network and help with eligible credits. The [partnership details](https://creditable.vc/builder-partnership) explain what to check before signing. Providers decide credit eligibility.

## Use a private Markdown copy

1. Download [short.md](https://raw.githubusercontent.com/FlicLabs/creditable-mcp/main/packs/creditable/short.md) or [detailed.md](https://raw.githubusercontent.com/FlicLabs/creditable-mcp/main/packs/creditable/detailed.md). Save a private copy outside any public repository.
2. Write beneath each prompt. Leave optional fields blank if they do not help. You can enter contact details on the site instead of keeping them in the file. Remember that editor sync and version history may keep additional copies.
3. Copy your answers into [the short form](https://creditable.vc/apply) or choose **Detailed application** in the [home page footer](https://creditable.vc/). Only include links and files you have permission to share.
4. Check each answer, optional interests and any group or invitation link. Confirm permission on the site before submitting. A receipt means the submission was saved for review.

If you already have a README or SKILL.md, the [short form](https://creditable.vc/apply#start-project) can start your project summary from that file on your device. To prepare a deck for review, use the [pitch checklist](https://creditable.vc/guide/pre-seed-pitch-deck).

## Add the pack to Applier

In [Applier](https://github.com/seanahrens/applier), select **Add Template Pack…** in the welcome window. Paste this address and confirm that the pack is from FlicLabs.

```text
github.com/FlicLabs/creditable-mcp/packs/creditable
```

The [manifest](pack.json) lists both templates. Applier contacts GitHub to download the public templates and check for updates. You can draft offline once the pack is installed. Its character counts can differ from the website for emoji and combined characters. The live form checks the final limits.

This independent template pack contains no scripts, prefilled answers or permissions. It does not transmit a draft or start a submission. Use the website to send it. To apply through a founder-authorized assistant, see the [separate application client](../../client/README.md).

## Maintain the templates

Run `node --test packs/pack.test.mjs` from the repository root. When a form changes, update the corresponding template and date, increment that entry’s `version` and describe the change in `note`. Compare the limits against the form before publishing. Keep examples, receipts, tokens and applicant details out of the template files.
