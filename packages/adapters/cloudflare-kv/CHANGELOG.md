# @flaghoist/adapter-cloudflare-kv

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

## 0.2.1

### Patch Changes

- Updated dependencies [cdc0d7b]
  - @flaghoist/core@0.1.2

## 0.2.0

### Minor Changes

- df906d0: Store flags under their own key by default, instead of namespacing them with `flag:`.
  
  A flag called `checkout` is now the KV key `checkout`, so browsing the namespace in the Cloudflare
  dashboard shows what you expect. Searching for a flag by name used to find nothing, because the key
  was really `flag:checkout` and nothing said so.
  
  Namespacing is still available and is now the caller's decision:
  
  ```ts
  cloudflareKV(env.FLAGS, { prefix: 'flag:' })
  ```
  
  That is the right shape for it. Sharing a KV namespace with other data is a choice you make about
  your own infrastructure, and only you know whether you have. Without a prefix, `list()` reads every
  key in the namespace; values that are not flags are skipped rather than appearing as broken rows, so
  a shared namespace degrades rather than breaks, but you pay a read for each foreign key.
  
  **This is breaking for an existing deployment.** Flags written under `flag:` are invisible to an
  adapter that is no longer looking there. They are still in KV. To keep them, pass
  `{ prefix: 'flag:' }` explicitly and nothing changes.

## 0.1.1

### Patch Changes

- 642917a: Give every package a README, plus the metadata npm needs to link it back here.

  npm reads `README.md` from the package directory rather than the repo root, so all eleven published
  with an empty page telling people to add one. Each package now has its own, written for someone
  landing on npm cold rather than someone who has already read the root README.

  Also adds `keywords`, `repository` (with `directory`), `homepage` and `bugs`. `flaghoist` had no
  keywords at all, so it did not come up in an npm search for feature flags, and nothing linked any
  package back to the repository or the issue tracker.

  Also drops the unused `version` export from `@flaghoist/core`. It was hardcoded to `'0.0.0'`, so it
  kept saying that after the package published as `0.1.0`. Nothing in the repo imported it, and a
  value that has to be kept in step by hand is worse than no value at all. If a version export earns
  its place later it should be generated at build time, since `createRequire` is not available in the
  Workers and browser runtimes this package targets.

- Updated dependencies [642917a]
  - @flaghoist/core@0.1.1

## 0.1.0

### Minor Changes

- e13bd69: First published release: every package goes out together at 0.1.0.

  The packages are only useful as a set, so releasing a subset would ship broken installs.
  `@flaghoist/server` depends on `@flaghoist/core`, `@flaghoist/vue` depends on
  `@flaghoist/provider-web`, `create-flaghoist` depends on `flaghoist`, and the project the CLI
  generates depends on `@flaghoist/server` plus whichever storage adapter you picked. Any of those
  left unpublished is an install failure for someone following the quickstart.

  `flaghoist --version` now reports the version from `package.json` instead of a hardcoded `0.0.0`,
  so a version in a bug report means something.

  Treat 0.1.0 as an alpha in everything but the version number: it is a real release on `latest` so
  that the documented commands work as written, but the API is not stable and will change.

### Patch Changes

- Updated dependencies [e13bd69]
  - @flaghoist/core@0.1.0
