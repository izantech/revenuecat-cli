# @izantech/revenuecat-cli

[![npm version](https://img.shields.io/npm/v/@izantech/revenuecat-cli)](https://www.npmjs.com/package/@izantech/revenuecat-cli) [![node](https://img.shields.io/node/v/@izantech/revenuecat-cli)](https://nodejs.org/) [![npm last update](https://img.shields.io/npm/last-update/@izantech/revenuecat-cli)](https://www.npmjs.com/package/@izantech/revenuecat-cli)

Unofficial RevenueCat API v2 CLI for scripting and automation.
Not affiliated with RevenueCat.

## Install

```bash
npm install --save-dev @izantech/revenuecat-cli
```

Run directly with:

```bash
npx revcat --help
```

Install the bundled Codex skill (optional):

```bash
npx revcat install-skill
```

## Authentication

Set a v2 secret API key and project id:

```bash
export REVENUECAT_SECRET_API_KEY=sk_...
export REVENUECAT_PROJECT_ID=proj_...
```

The CLI automatically loads `.env.local` and `.env` from the current directory and workspace root.

## Quickstart

List available operations:

```bash
npx revcat api operations
```

Show one operation:

```bash
npx revcat api show create-product
```

Run an operation by id:

```bash
npx revcat api run list-products --query app_id=app_123 --query limit=20
```

Run with generated command aliases:

```bash
npx revcat products list --query app_id=app_123 --limit 20
```

For scripting, use JSON output:

```bash
npx revcat --format json subscriptions search --query customer_id=user_123
```

## Mutation Safety

Mutating operations (`POST` / `DELETE`) require both `--apply` and `--yes`.

```bash
npx revcat products create --body-file ./payload.json
# blocked

npx revcat products create --body-file ./payload.json --apply --yes
# executes
```

## Optional Config

Default config path: `config/revenuecat-cli.json`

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

Or environment variable:

```bash
export REV_CAT_PROFILE=staging
```

## Agentic Skill Install

Install to the default Codex skills directory (`$CODEX_HOME/skills` or `~/.codex/skills`):

```bash
npx revcat install-skill
```

Overwrite existing installation:

```bash
npx revcat install-skill --force
```

Install to a custom location:

```bash
npx revcat install-skill --target-dir /path/to/skills
```

## Docs

- Usage guide: [`docs/usage.md`](./docs/usage.md)
- Command reference: [`docs/command-reference.md`](./docs/command-reference.md)
- Scope matrix: [`docs/scope-matrix.md`](./docs/scope-matrix.md)
