---
'@flaghoist/adapter-cloudflare-kv': patch
'@flaghoist/adapter-redis': patch
'@flaghoist/adapter-postgres': patch
'@flaghoist/adapter-sqlite': patch
'@flaghoist/server': patch
---

Audit history is now saved by the Cloudflare KV, Redis, Postgres and SQLite adapters, so it survives
restarts and redeploys. Postgres and SQLite need `initPostgres` or `initSqlite` run again to create
the `flaghoist_audit` table. If an audit entry cannot be saved, the change still succeeds and the
entry is written to the server log.
