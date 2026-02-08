# Agentic Revcat Convention

Use this convention whenever a task requires RevenueCat API operations through `revcat`.

Workflow:
1. Discover with `npx revcat api operations`.
2. Inspect with `npx revcat api show <operation-id>`.
3. Execute read-only operation first when feasible.
4. For mutating operations (`POST`, `DELETE`), require both `--apply --yes`.
5. Prefer `--format json` for deterministic automation output.

Never run mutating revcat operations without `--apply --yes`.
