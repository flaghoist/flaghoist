# create-flaghoist

## 0.3.4

### Patch Changes

- e40b59f: No code changes. This is the first release set up for npm trusted publishing.
- Updated dependencies [e40b59f]
  - flaghoist@0.5.4

## 0.3.3

### Patch Changes

- 49aeb08: Flaghoist is in beta. Every package README now says so: the core is feature-complete and ready for
  real projects, the API can still change before 1.0, and every breaking change is called out in the
  changelog. No code changes.
- Updated dependencies [49aeb08]
  - flaghoist@0.5.3

## 0.3.2

### Patch Changes

- 9ff0401: Update package READMEs for accounts on by default: the interactive `npm create flaghoist` setup, how `AUTH_PEPPER` is generated and kept in a git-ignored `.env`, and the `users` server option. Docs only, no behavior change.
- Updated dependencies [9ff0401]
  - flaghoist@0.5.2

## 0.3.1

### Patch Changes

- ccddb6a: Fix the interactive setup crashing on start with "Cannot read properties of undefined (reading 'bind')". Hidden input for secrets no longer relies on Node readline internals.
- Updated dependencies [ccddb6a]
  - flaghoist@0.5.1

## 0.3.0

### Minor Changes

- adcac10: Interactive setup. `npm create flaghoist@latest` and `flaghoist init` now ask for the project name, platform, storage, accounts, single sign-on and the dashboard, with flags to skip each question. Accounts are on by default: setup generates an `AUTH_PEPPER` (or takes one you paste), prints it once and keeps it in a git-ignored `.env`, never in `flaghoist.toml`. `flaghoist deploy` on Cloudflare sets it on the Worker, and never replaces a secret the Worker already has. Generated projects now use `@flaghoist/server` 0.4.

### Patch Changes

- Updated dependencies [adcac10]
  - flaghoist@0.5.0

## 0.2.2

### Patch Changes

- Updated dependencies [c7c4e6e]
- Updated dependencies [83487f3]
- Updated dependencies [df25e09]
- Updated dependencies [e16e668]
- Updated dependencies [3f47819]
  - flaghoist@0.4.0

## 0.2.1

### Patch Changes

- flaghoist@0.3.1

## 0.2.0

### Minor Changes

- 7038d0d: Platform-aware scaffolding. `flaghoist deploy` now scaffolds a project that fits the target you pick:
  Cloudflare Workers as before, or a container (a `@hono/node-server` entry plus a `Dockerfile`) when
  you choose another platform. The container runs on any container or Node host, configured by
  environment variables, and the platform is written back to `flaghoist.toml` so a re-run or an
  `eject` keeps producing the same shape.
  
  - `flaghoist init` and `npm create flaghoist` take `--platform cloudflare|container`.
  - `flaghoist eject` generates the container file set (`server.mjs`, `Dockerfile`, `.dockerignore`,
    `package.json`) for a container project, and the Worker set otherwise.
  - `flaghoist deploy` with "Another platform" (or `--target other`) scaffolds the container and prints
    the next steps rather than only linking to docs. It does not deploy: container hosts differ enough
    that their own guides own the last mile.
  
  A container project cannot use Cloudflare KV, so its storage defaults to postgres. Existing projects
  are unaffected: an absent `platform` means Cloudflare, and a Worker config serializes exactly as
  before.

### Patch Changes

- Updated dependencies [7038d0d]
  - flaghoist@0.3.0

## 0.1.4

### Patch Changes

- Updated dependencies [356343e]
  - flaghoist@0.2.0

## 0.1.3

### Patch Changes

- Updated dependencies [8aff467]
- Updated dependencies [806975b]
  - flaghoist@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [62407d6]
  - flaghoist@0.1.2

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
  - flaghoist@0.1.1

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

- 64c55a3: Add `create-flaghoist`, so `npm create flaghoist@latest team-flags` works.

  npm rewrites `npm create <name>` to the package `create-<name>`, so the command developers
  reflexively type — the convention Vite, Astro, Nuxt and Next all trained them on — was resolving to
  a package that did not exist and returning a 404. It scaffolds the directory (which `flaghoist init`
  does not) and writes `flaghoist.toml` into it.

  The `flaghoist` CLI now also exposes its config helpers (`serializeConfig`, `parseConfig`,
  `DEFAULT_CONFIG`, `STORAGE_KINDS`) as a library entry point. The scaffolder writes the config with
  the same serializer the CLI parses it back with, so the two cannot drift into a file one side
  writes and the other cannot read.

### Patch Changes

- Updated dependencies [e13bd69]
- Updated dependencies [1a638e4]
- Updated dependencies [64c55a3]
- Updated dependencies [c58f8e4]
  - flaghoist@0.1.0
