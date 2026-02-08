#!/usr/bin/env python3
from __future__ import annotations

import re
import sys
from pathlib import Path


REQUIRED_FILES = [
    "SKILL.md",
    "agents/openai.yaml",
    "references/command-templates.md",
    "references/error-recovery.md",
    "references/tool-adapters.md",
]

REQUIRED_SECTIONS = [
    "## When to Use This Skill",
    "## Safety Contract",
    "## Execution Workflow",
    "## Task Playbooks",
    "## Tool Routing",
    "## References",
]


def fail(message: str) -> None:
    print(f"[ERROR] {message}")
    sys.exit(1)


def parse_frontmatter(content: str) -> dict[str, str]:
    match = re.match(r"^---\n(.*?)\n---\n", content, flags=re.DOTALL)
    if not match:
        fail("SKILL.md must start with YAML frontmatter delimited by ---")
    raw = match.group(1)
    data: dict[str, str] = {}
    for line in raw.splitlines():
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        data[key.strip()] = value.strip()
    return data


def parse_openai_yaml(content: str) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in content.splitlines():
        stripped = line.strip()
        if ":" not in stripped:
            continue
        key, value = stripped.split(":", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        values[key] = value
    return values


def main() -> None:
    if len(sys.argv) != 2:
        fail("Usage: python3 scripts/quick_validate.py <skill-dir>")

    skill_dir = Path(sys.argv[1]).resolve()
    if not skill_dir.exists():
        fail(f"Skill directory not found: {skill_dir}")

    for rel_path in REQUIRED_FILES:
        full_path = skill_dir / rel_path
        if not full_path.exists():
            fail(f"Missing required file: {full_path}")

    skill_md = (skill_dir / "SKILL.md").read_text(encoding="utf-8")
    frontmatter = parse_frontmatter(skill_md)
    if frontmatter.get("name") != "agentic-revcat":
        fail("SKILL.md frontmatter `name` must be `agentic-revcat`")

    description = frontmatter.get("description", "")
    if "revcat" not in description.lower() or "safe" not in description.lower():
        fail("SKILL.md frontmatter `description` must mention safe revcat usage")

    for required in REQUIRED_SECTIONS:
        if required not in skill_md:
            fail(f"SKILL.md missing required section heading: {required}")

    openai_yaml = (skill_dir / "agents/openai.yaml").read_text(encoding="utf-8")
    parsed = parse_openai_yaml(openai_yaml)

    if parsed.get("display_name") != "Agentic Revcat":
        fail("openai.yaml `display_name` must be `Agentic Revcat`")

    short_description = parsed.get("short_description", "")
    if not (25 <= len(short_description) <= 64):
        fail("openai.yaml `short_description` must be 25-64 chars")

    default_prompt = parsed.get("default_prompt", "")
    if "$agentic-revcat" not in default_prompt:
        fail("openai.yaml `default_prompt` must include `$agentic-revcat`")

    print("[OK] Skill quick validation passed.")


if __name__ == "__main__":
    main()
