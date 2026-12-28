# @flaghoist/adapter-sqlite

## 0.3.3

### Patch Changes

- e40b59f: No code changes. This is the first release set up for npm trusted publishing.
- Updated dependencies [e40b59f]
  - @flaghoist/core@0.2.2

## 0.3.2

### Patch Changes

- 6fa37ca: Audit history is now saved by the Cloudflare KV, Redis, Postgres and SQLite adapters, so it survives
  restarts and redeploys. Postgres and SQLite need `initPostgres` or `initSqlite` run again to create
  the `flaghoist_audit` table. If an audit entry cannot be saved, the change still succeeds and the
  entry is written to the server log.

## 0.3.1

### Patch Changes

- 49aeb08: Flaghoist is in beta. Every package README now says so: the core is feature-complete and ready for
  real projects, the API can still change before 1.0, and every breaking change is called out in the
  changelog. No code changes.
- Updated dependencies [49aeb08]
  - @flaghoist/core@0.2.1

## 0.3.0

### Minor Changes

- 479223a: Add an optional generic record store to `StorageAdapter`: `getRecord`, `putRecord`,
  `deleteRecord` and `listRecords`, holding JSON values in named collections. All five shipped
  adapters implement it, each proven by the new opt-in `testRecordStorage` conformance suite.
  `initSqlite` and `initPostgres` now also create a `flaghoist_records` table.
  
  Fixes `sqliteAdapter` failing to start against a database that only has the flags table, such as
  one set up with `sqliteSchema()` before webhooks existed. The webhook and record tables are now
  only required when those features are used.
- 5346548: Add webhooks. Manage endpoints under `/api/v1/webhooks` or from the dashboard's Webhooks page. Each
  flag create, update, delete, archive or restore sends a `POST` signed with HMAC-SHA256 in
  `X-Flaghoist-Signature`, using a secret generated per endpoint. Delivery is fire-and-forget with a
  10 second timeout and no retries.
  
  Storage adapters persist endpoints through new optional `putWebhook`, `getWebhook`,
  `deleteWebhook` and `listWebhooks` methods, which all five shipped adapters implement.
  `initSqlite` and `initPostgres` also create a `flaghoist_webhooks` table.

### Patch Changes

- Updated dependencies [c7c4e6e]
- Updated dependencies [5346548]
- Updated dependencies [5346548]
- Updated dependencies [5346548]
- Updated dependencies [df25e09]
- Updated dependencies [e16e668]
- Updated dependencies [479223a]
- Updated dependencies [3f47819]
- Updated dependencies [af9fdf7]
- Updated dependencies [5346548]
  - @flaghoist/core@0.2.0

## 0.2.0

### Minor Changes

- efebd4e: Add SQLite StorageAdapter. Stores flags in a single SQLite table via any better-sqlite3-compatible
  driver. All four StorageAdapter methods are covered by the shared conformance suite.

## 0.1.0

### Minor Changes

- Initial release: SQLite StorageAdapter for Flaghoist.
