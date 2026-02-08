# Error Recovery Guide

Use this map to convert common revcat errors into concrete next commands.

## Runtime/Auth Errors

### `missing_project_id`

Symptom: Missing RevenueCat project id.

Diagnose:

```bash
npx revcat doctor
```

Fix:

```bash
export REVENUECAT_PROJECT_ID=proj_...
# or use a profile/config that sets projectId
```

### `missing_api_key`

Symptom: Missing RevenueCat API key.

Diagnose:

```bash
npx revcat doctor
```

Fix:

```bash
export REVENUECAT_SECRET_API_KEY=sk_...
```

### `invalid_api_key_prefix`

Symptom: API key does not start with `sk_`.

Diagnose:

```bash
npx revcat doctor
```

Fix:

```bash
export REVENUECAT_SECRET_API_KEY=sk_...
```

## Operation/Command Errors

### `unknown_operation_id`

Symptom: Operation ID is invalid.

Diagnose:

```bash
npx revcat api operations
```

Fix:

```bash
npx revcat api show <valid-operation-id>
npx revcat api run <valid-operation-id> ...
```

### `invalid_key_value`

Symptom: malformed `--path` or `--query` argument.

Diagnose:

```bash
# inspect command args and confirm each uses key=value
```

Fix:

```bash
--path customer_id=user_123
--query limit=20
```

## Body/Parameter Validation Errors

### `body_input_conflict`

Symptom: both `--body-json` and `--body-file` were provided.

Fix:

```bash
# choose exactly one body input mode
```

### `invalid_body_json`

Symptom: JSON parse failure in body input.

Diagnose:

```bash
cat ./payload.json
```

Fix:

```bash
npx revcat products create --body-file ./payload.json --apply --yes
# or
npx revcat products create --body-json '{"name":"My App"}' --apply --yes
```

### `missing_body`

Symptom: required request body omitted.

Diagnose:

```bash
npx revcat api show <operation-id>
```

Fix:

```bash
# provide --body-json or --body-file
```

### `missing_path_param` / `missing_query_param`

Symptom: required parameter omitted.

Diagnose:

```bash
npx revcat api show <operation-id>
```

Fix:

```bash
# add required --path or --query key=value entries
```

## Mutation Guard Error

### `mutation_confirmation_required`

Symptom: attempted mutating operation without full confirmation flags.

Fix:

```bash
# re-run with both flags
--apply --yes
```

Example:

```bash
npx revcat products delete --path product_id=prod_123 --apply --yes
```
