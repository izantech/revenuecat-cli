#!/usr/bin/env python3
from __future__ import annotations

import re
import sys
from pathlib import Path


REQUIRED_TOOL_SECTIONS = [
    "Codex CLI",
    "Claude Code",
    "Cursor",
    "Aider",
    "Gemini CLI",
]

REQUIRED_LINE = "Never run mutating revcat operations without --apply --yes."


def fail(message: str) -> None:
    print(f"[ERROR] {message}")
    sys.exit(1)


def main() -> None:
    if len(sys.argv) != 2:
        fail("Usage: python3 scripts/check_skill_safety.py <tool-adapters.md>")

    path = Path(sys.argv[1]).resolve()
    if not path.exists():
        fail(f"File not found: {path}")

    content = path.read_text(encoding="utf-8")
    if "Global safety line for all tools:" not in content:
        fail("Missing global safety line section in tool adapters.")

    for section in REQUIRED_TOOL_SECTIONS:
        pattern = re.compile(
            rf"## {re.escape(section)}\r?\n(.*?)(?=\r?\n## |\Z)", flags=re.DOTALL
        )
        match = pattern.search(content)
        if not match:
            fail(f"Missing required tool section: {section}")
        body = match.group(1)
        if REQUIRED_LINE not in body:
            fail(
                f"Section `{section}` must include exact safety line: `{REQUIRED_LINE}`"
            )

    print("[OK] Tool adapter safety checks passed.")


if __name__ == "__main__":
    main()
