# Daily Brief design and release review

A platform engineer wants the most actionable updates before stand-up. A model may change priority. Only application code can choose eligible records, construct links and queue the event.

```mermaid
flowchart LR
  A[Last 24 hours, latest 50] --> B[HTTPS and URL deduplication]
  B --> C{Editor enabled?}
  C -->|yes| D[Rank first ten headlines]
  D --> E{Complete permutation?}
  E -->|yes| F[Reorder]
  E -->|no| G[Publication order]
  C -->|no| G
  F --> H[Section quotas]
  G --> H
  H --> I[Archive selected IDs]
  I --> J[Queue event on archive]
  J --> K[Mail script reads selected rows]
```

## Migration and audit

The prior sender marked up to 50 rows while the template rendered only five per section. It serialized the entire digest into an event and passed a null record. The current event uses the newsletter record and at most 329 characters of ordered IDs. Archive insertion failure stops queueing. Choice writes now use stored values and the renderer accepts legacy labels.

1. Pause both schedules and drain or cancel old events. Deploy the parser, editor, orchestrator, notification, registration and mail script together. Both event and notification target x_snc_daily_brief_newsletter. Provision content_items for at least 329 characters. Confirm subscriber selection in a sandbox with a mail sink.
2. For optional inference configure a named outbound REST message Daily Brief Editor, method rank, POST to an approved private gateway implementing Ollama /api/generate. Use authenticated TLS and a credential profile. Enforce response limits at the gateway. Do not expose a developer laptop. Leave x_snc_daily_brief.ai_enabled false until approved.
3. Only index and title (160 characters each) enter the prompt. One request, 8 second HTTP timeout, 100 generated tokens. Invalid order, duplicates or provider failure select chronological fallback. A valid permutation can still reflect manipulation. Check the aggregate DailyBrief editor v1 logs and compare top-five relevance against publication order using a fixed feed before rollout.
4. Disable AI to restore chronological ranking. To revert the event contract, pause dispatch, reconcile queued rows, then restore the previous components as a unit.

## Operational limits

Run node verify.cjs for mocked REST, selection, insert failure and mail rendering. The Python RSS companion is a separate exploratory tool with free-form output. Neither test proves instance compatibility. These are manual templates without SDK packaging. Check date parsing against real RSS/Atom timestamps, scoped API support, record ACLs and recipient consent on the target release. Records are reread at render time and can change. Included means queued. Concurrent jobs may duplicate sends and delivery failures need reconciliation. Keep dispatch disabled until a single runner, delivery tracking and retry policy are in place.
