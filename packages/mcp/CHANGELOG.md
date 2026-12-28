# @flaghoist/mcp

## 0.2.4

### Patch Changes

- e40b59f: No code changes. This is the first release set up for npm trusted publishing.
- Updated dependencies [e40b59f]
  - @flaghoist/admin-client@0.3.2

## 0.2.3

### Patch Changes

- 7c0618d: Require zod 4.6.6 or newer. Earlier zod releases can exhaust memory while validating oversized
  input.

## 0.2.2

### Patch Changes

- @flaghoist/admin-client@0.3.1

## 0.2.1

### Patch Changes

- Updated dependencies [c7c4e6e]
- Updated dependencies [ee48117]
- Updated dependencies [83487f3]
- Updated dependencies [5346548]
- Updated dependencies [5346548]
- Updated dependencies [5346548]
- Updated dependencies [df25e09]
- Updated dependencies [e16e668]
- Updated dependencies [2840fc2]
- Updated dependencies [3f47819]
- Updated dependencies [af9fdf7]
- Updated dependencies [5346548]
  - @flaghoist/admin-client@0.3.0

## 0.2.0

### Minor Changes

- 873ddcf: New package: MCP server for Flaghoist feature-flag management. Lets coding agents (Claude Code, Cursor, Windsurf) read and manage flags over the Model Context Protocol.
  
  Read-only by default. Set `FLAGHOIST_MCP_ALLOW_WRITES=1` to enable write tools.

### Patch Changes

- Updated dependencies [d5acde8]
  - @flaghoist/admin-client@0.2.0
