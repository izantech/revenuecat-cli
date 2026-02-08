# Tool Adapters

Prompt templates for common agentic development tools.

Global safety line for all tools:

> Never run mutating revcat operations without `--apply --yes`.

## Codex CLI

Use when you need repo-aware execution and validation.

Template:

```text
Use $agentic-revcat.
Goal: <bugfix|refactor|pr-prep>.
Run: discover -> inspect -> execute -> validate.
Never run mutating revcat operations without --apply --yes.
Prefer --format json for any output used in automation.
```

## Claude Code

Use when you want stronger planning and narrative before execution.

Template:

```text
Use $agentic-revcat to plan and run revcat commands.
First list candidate operations, then inspect the selected one,
then run the safest command path.
Never run mutating revcat operations without --apply --yes.
```

## Cursor

Use when you want project rules in `.cursor/rules` to guide work automatically.

Template:

```text
Use the agentic-revcat Cursor rule for revcat command workflows.
Keep command runs explicit, deterministic, and script-safe.
Never run mutating revcat operations without --apply --yes.
```

## Aider

Use when command flow is known and you want fast edit loops.

Template:

```text
Use $agentic-revcat.
Generate exact revcat commands for this change and keep them script-safe.
Never run mutating revcat operations without --apply --yes.
```

## Gemini CLI

Use for quick command brainstorming and alternatives.

Template:

```text
Use $agentic-revcat to propose revcat command options,
then output one recommended command sequence with rationale.
Never run mutating revcat operations without --apply --yes.
```
