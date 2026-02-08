# @izantech/revenuecat-cli

Generic RevenueCat API v2 CLI with full operation coverage generated from OpenAPI.
This is an unofficial community project and is not affiliated with RevenueCat.

- Spec source: `plugin-redoc-0.yaml`
- Coverage: `81/81` operations
- Mutation safety: `POST`/`DELETE` require `--apply --yes`

## Install

```bash
npm install --save-dev @izantech/revenuecat-cli
```

Run directly with:

```bash
npx revcat --help
```

## Authentication

Set a v2 secret API key and project id:

```bash
export REVENUECAT_SECRET_API_KEY=sk_...
export REVENUECAT_PROJECT_ID=proj_...
```

The CLI loads `.env.local` and `.env` from the current directory and workspace root.

## Config (profiles)

Default path: `config/revenuecat-cli.json`

```json
{
  "defaultProfile": "prod",
  "profiles": {
    "prod": {
      "projectId": "proj_prod",
      "apiBaseUrl": "https://api.revenuecat.com/v2",
      "timeoutMs": 15000
    },
    "staging": {
      "projectId": "proj_staging"
    }
  }
}
```

Use a profile with:

```bash
npx revcat --profile staging api operations
```

or environment variable:

```bash
export REV_CAT_PROFILE=staging
```

## Quickstart

List operations:

```bash
npx revcat api operations
```

Show one operation:

```bash
npx revcat api show create-product
```

Run by operation id:

```bash
npx revcat api run list-products --query app_id=app_123 --query limit=20
```

Run via curated alias:

```bash
npx revcat products list --query app_id=app_123 --limit 20
```

Detailed usage examples:

- [`docs/usage.md`](./docs/usage.md)

## Mutation Safety

Mutating operations are blocked unless both flags are present:

```bash
npx revcat products create --body-file ./payload.json
# blocked

npx revcat products create --body-file ./payload.json --apply --yes
# executes
```

## Request Input

Path/query parameters:

```bash
--path key=value
--query key=value
```

Repeat `--query` for arrays:

```bash
--query expand=product --query expand=entitlement
```

Body input:

```bash
--body-json '{"name":"My App"}'
--body-file ./body.json
```

List pagination:

```bash
--limit 50 --starting-after id_xxx --all-pages
```

## Output

Default format is table. Use JSON for automation:

```bash
npx revcat --format json subscriptions search --query customer_id=user_123
```

## Docs

- Usage guide: [`docs/usage.md`](./docs/usage.md)
- Command reference: [`docs/command-reference.md`](./docs/command-reference.md)
- Scope matrix: [`docs/scope-matrix.md`](./docs/scope-matrix.md)

## Release

Automated npm publish is configured in GitHub Actions:

- Workflow: `.github/workflows/publish.yml`
- Release trigger: publish a GitHub release tagged as `v<package-version>`
- Manual trigger: run the workflow from Actions (`workflow_dispatch`)
- Auth model: npm Trusted Publishing (GitHub OIDC), no `NPM_TOKEN` secret required
- npm setup: add trusted publisher for `izantech/revenuecat-cli` and workflow `publish.yml`
