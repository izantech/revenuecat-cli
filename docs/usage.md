# Usage Guide

This guide focuses on day-to-day usage of `revcat`.

## 1. Prerequisites

- Node 20+
- RevenueCat v2 secret key (`sk_...`)
- RevenueCat project id (`proj_...`)

```bash
export REVENUECAT_SECRET_API_KEY=sk_...
export REVENUECAT_PROJECT_ID=proj_...
```

## 2. Optional: install bundled agentic skill

Install for Codex globally (`$CODEX_HOME/skills` or `~/.codex/skills`):

```bash
npx revcat install-skill codex --global
```

Install for Codex in the current project (`.codex/skills`):

```bash
npx revcat install-skill codex --local
```

Install for Claude Code globally (`~/.claude/skills`):

```bash
npx revcat install-skill claude --global
```

Install for Claude Code in the current project (`.claude/skills`):

```bash
npx revcat install-skill claude --local
```

Overwrite existing installation:

```bash
npx revcat install-skill codex --global --force
```

## 3. Verify setup

```bash
npx revcat doctor
```

Use JSON output for scripts:

```bash
npx revcat --format json doctor
```

## 4. Discover available operations

List all operations:

```bash
npx revcat api operations
```

Filter by tag:

```bash
npx revcat api operations --tag Product
```

Inspect one operation:

```bash
npx revcat api show create-product
```

## 5. Execute operations

### A. Run by operation id

```bash
npx revcat api run list-products \
  --query app_id=app_123 \
  --query limit=50
```

### B. Run via generated aliases

Equivalent alias for the same operation:

```bash
npx revcat products list --query app_id=app_123 --limit 50
```

### C. Path parameters

```bash
npx revcat api run get-product --path product_id=prod_123
```

### D. Arrays / repeated query values

```bash
npx revcat offerings list \
  --query expand=packages \
  --query expand=current_package
```

### E. Body input

Inline JSON:

```bash
npx revcat products create \
  --body-json '{"app_id":"app_123","store_identifier":"monthly","type":"subscription","display_name":"Monthly","subscription":{"duration":"P1M"}}' \
  --apply --yes
```

Body file:

```bash
npx revcat products create \
  --body-file ./payloads/create-product.json \
  --apply --yes
```

## 6. Mutation safety

All `POST` and `DELETE` commands are blocked unless both flags are present:

- `--apply`
- `--yes`

Blocked example:

```bash
npx revcat products delete --path product_id=prod_123
```

Allowed:

```bash
npx revcat products delete --path product_id=prod_123 --apply --yes
```

## 7. Pagination

Single page (default):

```bash
npx revcat products list --query app_id=app_123 --limit 25
```

Fetch all pages:

```bash
npx revcat products list --query app_id=app_123 --all-pages
```

Cursor paging:

```bash
npx revcat products list --query app_id=app_123 --starting-after prod_abc
```

## 8. Profiles and config

Default config path:

`config/revenuecat-cli.json`

Example:

```json
{
  "defaultProfile": "prod",
  "profiles": {
    "prod": {
      "projectId": "proj_prod"
    },
    "staging": {
      "projectId": "proj_staging"
    }
  }
}
```

Use a profile:

```bash
npx revcat --profile staging api operations
```

or:

```bash
export REV_CAT_PROFILE=staging
```

## 9. Automation-friendly mode

Use JSON output and check exit codes:

- `0`: success
- `1`: runtime/API failure
- `2`: mutation confirmation required

Example:

```bash
npx revcat --format json subscriptions search --query customer_id=user_123
```
