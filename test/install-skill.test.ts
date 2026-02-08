import os from "node:os";
import path from "node:path";
import { mkdtemp, mkdir, readFile, rm, writeFile, access, constants } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";

import { CliError } from "../src/errors";
import { buildProgram } from "../src/cli";
import {
  AGENTIC_SKILL_NAME,
  findBundledSkillDir,
  installSkillFiles,
  installSkillForTool,
  resolveAiderPaths,
  resolveClaudeCommandsRoot,
  resolveCodexRoot,
  resolveCursorRulesRoot,
  resolveGeminiCommandsRoot,
  resolveInstallScope,
  resolveInstallTarget,
  upsertAiderReadConfig,
  type InstallSkillTool
} from "../src/commands/install-skill";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
  tempDirs.length = 0;
});

describe("install skill command and helpers", () => {
  it("registers install-skill command with all tool choices", () => {
    const program = buildProgram();
    const command = program.commands.find((item) => item.name() === "install-skill");

    expect(command).toBeDefined();
    expect(command?.registeredArguments[0]?.required).toBe(true);
    const choices = (command?.registeredArguments[0] as any)?.argChoices;
    expect(choices).toEqual(["codex", "claude", "gemini", "cursor", "aider"]);
  });

  it("defaults scope to global for codex/claude/gemini/aider and local for cursor", () => {
    expect(resolveInstallScope("codex", {})).toBe("global");
    expect(resolveInstallScope("claude", {})).toBe("global");
    expect(resolveInstallScope("gemini", {})).toBe("global");
    expect(resolveInstallScope("aider", {})).toBe("global");
    expect(resolveInstallScope("cursor", {})).toBe("local");
  });

  it("throws invalid_install_scope when both --global and --local are set", () => {
    expect(() => resolveInstallScope("codex", { global: true, local: true })).toThrow(CliError);
    try {
      resolveInstallScope("codex", { global: true, local: true });
    } catch (error) {
      expect((error as CliError).code).toBe("invalid_install_scope");
    }
  });

  it("throws unsupported_scope_for_tool for cursor --global", () => {
    expect(() => resolveInstallScope("cursor", { global: true })).toThrow(CliError);
    try {
      resolveInstallScope("cursor", { global: true });
    } catch (error) {
      expect((error as CliError).code).toBe("unsupported_scope_for_tool");
    }
  });

  it("resolves roots for codex/claude/gemini/cursor and aider paths", () => {
    expect(resolveCodexRoot("global", "/Users/me", "/repo")).toBe(path.join("/Users/me", ".agents", "skills"));
    expect(resolveCodexRoot("local", "/Users/me", "/repo")).toBe(path.join("/repo", ".agents", "skills"));

    expect(resolveClaudeCommandsRoot("global", "/Users/me", "/repo")).toBe(path.join("/Users/me", ".claude", "commands"));
    expect(resolveClaudeCommandsRoot("local", "/Users/me", "/repo")).toBe(path.join("/repo", ".claude", "commands"));

    expect(resolveGeminiCommandsRoot("global", "/Users/me", "/repo")).toBe(path.join("/Users/me", ".gemini", "commands"));
    expect(resolveGeminiCommandsRoot("local", "/Users/me", "/repo")).toBe(path.join("/repo", ".gemini", "commands"));

    expect(resolveCursorRulesRoot("local", "/repo")).toBe(path.join("/repo", ".cursor", "rules"));

    expect(resolveAiderPaths("global", "/Users/me", "/repo")).toEqual({
      configPath: "/Users/me/.aider.conf.yml",
      conventionsDir: "/Users/me/.aider",
      conventionPath: "/Users/me/.aider/agentic-revcat.md"
    });
    expect(resolveAiderPaths("local", "/Users/me", "/repo")).toEqual({
      configPath: "/repo/.aider.conf.yml",
      conventionsDir: "/repo/.aider",
      conventionPath: "/repo/.aider/agentic-revcat.md"
    });
  });

  it("resolves install target metadata for each tool", () => {
    const cwd = "/repo";
    const home = "/Users/me";

    const codexTarget = resolveInstallTarget("codex", "local", home, cwd);
    expect(codexTarget.destination).toBe("/repo/.agents/skills/agentic-revcat");
    expect(codexTarget.artifacts[0].type).toBe("skill_directory");

    const claudeTarget = resolveInstallTarget("claude", "global", home, cwd);
    expect(claudeTarget.destination).toBe("/Users/me/.claude/commands/agentic-revcat.md");

    const geminiTarget = resolveInstallTarget("gemini", "local", home, cwd);
    expect(geminiTarget.destination).toBe("/repo/.gemini/commands/agentic-revcat.toml");

    const cursorTarget = resolveInstallTarget("cursor", "local", home, cwd);
    expect(cursorTarget.destination).toBe("/repo/.cursor/rules/agentic-revcat.mdc");

    const aiderTarget = resolveInstallTarget("aider", "global", home, cwd);
    expect(aiderTarget.destinations).toEqual([
      "/Users/me/.aider/agentic-revcat.md",
      "/Users/me/.aider.conf.yml"
    ]);
  });
});

describe("install integration behavior", () => {
  it("finds bundled skill by walking up from nested directory", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-skill-root-"));
    tempDirs.push(rootDir);

    const skillDir = path.join(rootDir, "skills", AGENTIC_SKILL_NAME);
    await mkdir(skillDir, { recursive: true });
    await writeFile(path.join(skillDir, "SKILL.md"), "---\nname: agentic-revcat\n---\n", "utf8");

    const nested = path.join(rootDir, "some", "deep", "folder");
    await mkdir(nested, { recursive: true });

    expect(findBundledSkillDir([nested])).toBe(skillDir);
  });

  it("throws when bundled skill cannot be located", () => {
    expect(() => findBundledSkillDir(["/definitely/not/here"])).toThrow(CliError);
  });

  it("installs and overwrites codex skill directory when forced", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-codex-install-"));
    tempDirs.push(rootDir);

    const sourceDir = await createSourceSkillTree(rootDir);
    const targetRoot = path.join(rootDir, "target");

    const first = await installSkillFiles({
      sourceDir,
      targetRootDir: targetRoot,
      force: false
    });
    expect(first.overwritten).toBe(false);
    expect(await readFile(path.join(targetRoot, AGENTIC_SKILL_NAME, "SKILL.md"), "utf8")).toContain("agentic-revcat");

    await writeFile(path.join(sourceDir, "SKILL.md"), "updated", "utf8");

    await expect(
      installSkillFiles({
        sourceDir,
        targetRootDir: targetRoot,
        force: false
      })
    ).rejects.toMatchObject({
      code: "skill_already_installed"
    });

    const second = await installSkillFiles({
      sourceDir,
      targetRootDir: targetRoot,
      force: true
    });
    expect(second.overwritten).toBe(true);
    expect(await readFile(path.join(targetRoot, AGENTIC_SKILL_NAME, "SKILL.md"), "utf8")).toBe("updated");
  });

  it("keeps existing destination when staging copy fails", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-codex-staging-fail-"));
    tempDirs.push(rootDir);

    const sourceDir = await createSourceSkillTree(rootDir);
    const targetRoot = path.join(rootDir, "target");
    const first = await installSkillFiles({
      sourceDir,
      targetRootDir: targetRoot,
      force: false
    });
    expect(first.overwritten).toBe(false);

    const destination = path.join(targetRoot, AGENTIC_SKILL_NAME);
    expect(await readFile(path.join(destination, "SKILL.md"), "utf8")).toContain("agentic-revcat");

    // Remove source SKILL.md after initial install so next staging copy is invalid.
    await rm(path.join(sourceDir, "SKILL.md"));

    await expect(
      installSkillFiles({
        sourceDir,
        targetRootDir: targetRoot,
        force: true
      })
    ).rejects.toMatchObject({
      code: "skill_source_not_found"
    });

    // Existing destination should remain untouched.
    expect(await readFile(path.join(destination, "SKILL.md"), "utf8")).toContain("agentic-revcat");
  });

  it("cleans temporary staging directory on failure", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-codex-staging-cleanup-"));
    tempDirs.push(rootDir);

    const sourceDir = await createSourceSkillTree(rootDir);
    const targetRoot = path.join(rootDir, "target");
    await installSkillFiles({
      sourceDir,
      targetRootDir: targetRoot,
      force: false
    });

    await rm(path.join(sourceDir, "SKILL.md"));

    await expect(
      installSkillFiles({
        sourceDir,
        targetRootDir: targetRoot,
        force: true
      })
    ).rejects.toBeInstanceOf(CliError);

    const entries = await readdirSafe(targetRoot);
    expect(entries.some((name) => name.includes(".tmp-"))).toBe(false);
  });

  it("installs per-tool adapter artifacts", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-multi-install-"));
    tempDirs.push(rootDir);

    const sourceDir = await createSourceSkillTree(rootDir);
    const homeDir = path.join(rootDir, "home");
    const cwd = path.join(rootDir, "project");
    await mkdir(cwd, { recursive: true });

    const tools: InstallSkillTool[] = ["codex", "claude", "gemini", "cursor", "aider"];
    for (const tool of tools) {
      const scope = tool === "cursor" ? "local" : "global";
      const result = await installSkillForTool({
        tool,
        scope,
        sourceDir,
        force: false,
        homeDir,
        cwd
      });

      for (const destination of result.target.destinations) {
        const exists = await fileExists(destination);
        expect(exists, `expected destination to exist for ${tool}: ${destination}`).toBe(true);
      }
    }
  });

  it("upserts aider config read list idempotently and preserves other keys", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-aider-config-"));
    tempDirs.push(rootDir);

    const configPath = path.join(rootDir, ".aider.conf.yml");
    const conventionPath = path.join(rootDir, ".aider", "agentic-revcat.md");
    await mkdir(path.dirname(conventionPath), { recursive: true });
    await writeFile(conventionPath, "rule", "utf8");
    await writeFile(configPath, "model: gpt-4.1\nread:\n  - ./docs/guide.md\n", "utf8");

    await upsertAiderReadConfig(configPath, conventionPath);
    await upsertAiderReadConfig(configPath, conventionPath);

    const configText = await readFile(configPath, "utf8");
    expect(configText).toContain("model: gpt-4.1");
    expect(configText).toContain("- ./docs/guide.md");
    expect((configText.match(/agentic-revcat\.md/g) ?? []).length).toBe(1);
  });

  it("throws for non-object YAML and does not overwrite aider config", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-aider-invalid-config-"));
    tempDirs.push(rootDir);

    const configPath = path.join(rootDir, ".aider.conf.yml");
    const original = "- item1\n- item2\n";
    await writeFile(configPath, original, "utf8");

    const conventionPath = path.join(rootDir, ".aider", "agentic-revcat.md");
    await mkdir(path.dirname(conventionPath), { recursive: true });
    await writeFile(conventionPath, "rule", "utf8");

    await expect(upsertAiderReadConfig(configPath, conventionPath)).rejects.toMatchObject({
      code: "invalid_aider_config"
    });

    expect(await readFile(configPath, "utf8")).toBe(original);
  });
});

async function createSourceSkillTree(rootDir: string): Promise<string> {
  const sourceDir = path.join(rootDir, "source", AGENTIC_SKILL_NAME);
  await mkdir(path.join(sourceDir, "references"), { recursive: true });
  await mkdir(path.join(sourceDir, "adapters", "claude"), { recursive: true });
  await mkdir(path.join(sourceDir, "adapters", "gemini"), { recursive: true });
  await mkdir(path.join(sourceDir, "adapters", "cursor"), { recursive: true });
  await mkdir(path.join(sourceDir, "adapters", "aider"), { recursive: true });

  await writeFile(path.join(sourceDir, "SKILL.md"), "---\nname: agentic-revcat\n---\n", "utf8");
  await writeFile(path.join(sourceDir, "adapters", "claude", "agentic-revcat.md"), "claude command", "utf8");
  await writeFile(path.join(sourceDir, "adapters", "gemini", "agentic-revcat.toml"), "prompt='gemini command'", "utf8");
  await writeFile(path.join(sourceDir, "adapters", "cursor", "agentic-revcat.mdc"), "cursor rule", "utf8");
  await writeFile(path.join(sourceDir, "adapters", "aider", "agentic-revcat.md"), "aider convention", "utf8");

  return sourceDir;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function readdirSafe(dirPath: string): Promise<string[]> {
  try {
    const fs = await import("node:fs/promises");
    return await fs.readdir(dirPath);
  } catch {
    return [];
  }
}
