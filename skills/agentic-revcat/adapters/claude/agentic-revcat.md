Use revcat safely and efficiently for RevenueCat API workflows.

Execution order:
1. Run `npx revcat api operations` to discover operations.
2. Run `npx revcat api show <operation-id>` to inspect required params/body.
3. Execute read-only command first where possible.
4. For mutating operations (`POST`, `DELETE`), always include both `--apply --yes`.
5. Prefer `--format json` for scriptable output.

Never run mutating revcat operations without `--apply --yes`.
