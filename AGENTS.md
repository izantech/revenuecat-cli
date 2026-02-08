# AGENTS.md

Instructions for coding agents working in `packages/revenuecat-cli`.

## Scope

- This file applies to the `packages/revenuecat-cli` directory and subdirectories.

## Non-negotiables

- Keep the CLI generic. Do not add product-specific defaults or workflows here.
- Do not manually edit generated files in `src/generated/`.
- If `plugin-redoc-0.yaml` changes, run generation and commit updated generated artifacts and docs.
- Preserve mutation safety for write operations:
  - `POST` and `DELETE` must require `--apply --yes`.

## Required checks before finishing

- `pnpm --filter @izantech/revenuecat-cli generate:check`
- `pnpm --filter @izantech/revenuecat-cli typecheck`
- `pnpm --filter @izantech/revenuecat-cli test`
- `pnpm --filter @izantech/revenuecat-cli build`

## Code and docs expectations

- Keep commands stable and script-friendly (`--format json` support must remain reliable).
- Update `README.md` and docs under `docs/` when behavior or command interfaces change.
- Add or update tests for new command behavior, parameter parsing, and safety guards.
