# Revcat Command Templates

## Pre-flight

```bash
npx revcat --help
npx revcat doctor
```

## Discover Operations

```bash
npx revcat api operations
npx revcat api operations --tag Product
npx revcat api show list-products
```

## Run Read-Only Operations

```bash
npx revcat api run list-products --query app_id=app_123 --query limit=20
npx revcat api run get-product --path product_id=prod_123
npx revcat --format json api run list-products --query app_id=app_123
```

## Run Generated Alias Commands

```bash
npx revcat products list --query app_id=app_123 --limit 20
npx revcat offerings list --query app_id=app_123
```

## Mutation Templates (Always Include `--apply --yes`)

Create example:

```bash
npx revcat products create --body-file ./payload.json --apply --yes
```

Delete example:

```bash
npx revcat products delete --path product_id=prod_123 --apply --yes
```

Update via operation-id example:

```bash
npx revcat api run update-offering \
  --path offering_id=off_123 \
  --body-json '{"display_name":"New Name"}' \
  --apply --yes
```

## Profile and Config Usage

```bash
npx revcat --profile staging api operations
npx revcat --config ./config/revenuecat-cli.json api operations
```

## Parameter Patterns

Path parameter:

```bash
--path key=value
```

Query parameter:

```bash
--query key=value
```

Repeatable query parameters (arrays):

```bash
--query expand=product --query expand=entitlement
```

Body sources:

```bash
--body-json '{"name":"My App"}'
--body-file ./body.json
```

## Automation-Friendly Output

```bash
npx revcat --format json subscriptions search --query customer_id=user_123
```
