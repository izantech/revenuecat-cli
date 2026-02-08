# Contributing

Thanks for contributing to `@izantech/revenuecat-cli`.

## Prerequisites

- Node 20+
- pnpm 10+

Install dependencies from workspace root:

```bash
pnpm install
```

## Local development

Run from workspace root:

```bash
pnpm --filter @izantech/revenuecat-cli dev
```

## Required validation

Before opening a PR, run:

```bash
pnpm --filter @izantech/revenuecat-cli generate:check
pnpm --filter @izantech/revenuecat-cli typecheck
pnpm --filter @izantech/revenuecat-cli test
pnpm --filter @izantech/revenuecat-cli build
```

## Generated artifacts

- OpenAPI source of truth is `plugin-redoc-0.yaml` (workspace root).
- Do not hand-edit files under `src/generated/`.
- Regenerate with:

```bash
pnpm --filter @izantech/revenuecat-cli generate
```

## Design constraints

- Keep the core CLI provider-generic and product-agnostic.
- Keep mutation guard behavior intact (`--apply --yes` for `POST`/`DELETE`).
- Prefer additive, test-backed changes.

## Documentation

If command behavior changes, update:

- `README.md`
- `docs/usage.md`
- any generated references if affected

## Releases

This repo uses Changesets for publish flow. Add/update changesets at workspace root for publish-impacting changes.
