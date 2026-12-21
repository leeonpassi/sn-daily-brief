# ServiceNow Daily Brief

Reference implementation for collecting feed items once, grouping them by category and preparing a subscriber digest. This repository contains script sources and configuration blueprints for a sandbox. It does not contain an installable update set.

Try the [offline RSS companion](tools/local-feed-brief/) to deduplicate sample headlines and optionally group them with Ollama. It runs independently of ServiceNow and sends no email.

## Walkthrough

1. Review [table definitions](tables) for subscribers, content and newsletter runs. Create equivalent records in your own application scope. Replace the example prefix consistently if it differs.
2. Configure [system properties](system-properties) and [outbound sources](rest-messages). Check feed availability and the instance’s outbound access controls. Replace the example sender with an approved test mailbox.
3. Add the [RSS parser and orchestrator](script-includes), then configure the [mail scripts](mail-scripts), [event and notification](notifications) and [jobs](scheduled-jobs). Treat the JSON as field mappings for manual setup.
4. Run `node verify.cjs` locally. It parses the JSON, checks that jobs and notifications ship disabled and simulates the master switch. It cannot verify GlideRecord behavior or mail delivery.

## Sandbox acceptance

Use a mail sink and one synthetic subscriber. With both schedules and mail disabled set x_snc_daily_brief.enabled to true and run collection manually. Check duplicate handling on the second run. Inspect generated content for unsafe links or markup before enabling a single test notification. Verify that another run excludes previously delivered items. Keep email disabled until subscriber consent, error handling and delivery tracking are validated.

For rollback set the master property to false and disable both schedules and the notification. Inspect queued events separately. Previously queued mail may still be processed.

## Optional AI editor

Install [DailyBriefEditor](script-includes/DailyBriefEditor.js) alongside the other Script Includes even when ranking is off. The editor selects up to ten distinct HTTPS links and caps each email section at five. See the [audit and migration guide](ARCHITECTURE.md) before changing an existing notification.
