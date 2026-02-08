import os from "node:os";
import path from "node:path";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";

import { CliError } from "../src/errors";
import { buildProgram } from "../src/cli";
import {
  AGENTIC_SKILL_NAME,
  findBundledSkillDir,
  installSkillFiles,
  resolveDefaultClaudeSkillsDir,
  resolveDefaultCodexSkillsDir,
  resolveInstallScope,
  resolveLocalClaudeSkillsDir,
  resolveLocalCodexSkillsDir,
  resolveSkillTargetRootDir
} from "../src/commands/install-skill";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
  tempDirs.length = 0;
});

describe("install skill helpers", () => {
  it("registers install-skill command with required tool argument", () => {
    const program = buildProgram();
    const command = program.commands.find((item) => item.name() === "install-skill");

    expect(command).toBeDefined();
    expect(command?.registeredArguments[0]?.required).toBe(true);
  });

  it("resolves codex global skills path using CODEX_HOME when provided", () => {
    const resolved = resolveDefaultCodexSkillsDir(
      {
        CODEX_HOME: "/tmp/my-codex-home"
      } as NodeJS.ProcessEnv,
      "/Users/example"
    );

    expect(resolved).toBe(path.join("/tmp/my-codex-home", "skills"));
  });

  it("resolves codex global skills path under home when CODEX_HOME is missing", () => {
    const resolved = resolveDefaultCodexSkillsDir({} as NodeJS.ProcessEnv, "/Users/example");
    expect(resolved).toBe(path.join("/Users/example", ".codex", "skills"));
  });

  it("resolves claude global skills path under home", () => {
    expect(resolveDefaultClaudeSkillsDir("/Users/example")).toBe(path.join("/Users/example", ".claude", "skills"));
  });

  it("resolves codex and claude local skills paths under cwd", () => {
    expect(resolveLocalCodexSkillsDir("/repo")).toBe(path.join("/repo", ".codex", "skills"));
    expect(resolveLocalClaudeSkillsDir("/repo")).toBe(path.join("/repo", ".claude", "skills"));
  });

  it("defaults to global scope when neither --global nor --local is set", () => {
    expect(resolveInstallScope({})).toBe("global");
  });

  it("returns local scope when --local is set", () => {
    expect(resolveInstallScope({ local: true })).toBe("local");
  });

  it("throws invalid_install_scope when both --global and --local are set", () => {
    expect(() => resolveInstallScope({ global: true, local: true })).toThrow(CliError);
    try {
      resolveInstallScope({ global: true, local: true });
    } catch (error) {
      expect((error as CliError).code).toBe("invalid_install_scope");
    }
  });

  it("resolves target roots by tool and scope", () => {
    expect(
      resolveSkillTargetRootDir("codex", "global", { CODEX_HOME: "/tmp/codex-home" } as NodeJS.ProcessEnv, "/Users/me")
    ).toBe(path.join("/tmp/codex-home", "skills"));

    expect(resolveSkillTargetRootDir("codex", "local", {} as NodeJS.ProcessEnv, "/Users/me", "/repo")).toBe(
      path.join("/repo", ".codex", "skills")
    );

    expect(resolveSkillTargetRootDir("claude", "global", {} as NodeJS.ProcessEnv, "/Users/me")).toBe(
      path.join("/Users/me", ".claude", "skills")
    );

    expect(resolveSkillTargetRootDir("claude", "local", {} as NodeJS.ProcessEnv, "/Users/me", "/repo")).toBe(
      path.join("/repo", ".claude", "skills")
    );
  });

  it("finds bundled skill by walking up from a nested directory", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-skill-root-"));
    tempDirs.push(rootDir);

    const skillDir = path.join(rootDir, "skills", AGENTIC_SKILL_NAME);
    await mkdir(skillDir, { recursive: true });
    await writeFile(path.join(skillDir, "SKILL.md"), "---\nname: agentic-revcat\n---\n", "utf8");

    const nested = path.join(rootDir, "some", "deep", "folder");
    await mkdir(nested, { recursive: true });

    const found = findBundledSkillDir([nested]);
    expect(found).toBe(skillDir);
  });

  it("throws when bundled skill cannot be located", () => {
    expect(() => findBundledSkillDir(["/definitely/not/here"])).toThrow(CliError);
  });

  it("installs and overwrites skill files when forced", async () => {
    const rootDir = await mkdtemp(path.join(os.tmpdir(), "revcat-skill-install-"));
    tempDirs.push(rootDir);

    const sourceDir = path.join(rootDir, "source", AGENTIC_SKILL_NAME);
    await mkdir(path.join(sourceDir, "references"), { recursive: true });
    await writeFile(path.join(sourceDir, "SKILL.md"), "v1", "utf8");
    await writeFile(path.join(sourceDir, "references", "tool-adapters.md"), "safe line", "utf8");

    const targetRoot = path.join(rootDir, "target");
    const firstInstall = await installSkillFiles({
      sourceDir,
      targetRootDir: targetRoot,
      force: false
    });

    expect(firstInstall.overwritten).toBe(false);
    expect(await readFile(path.join(firstInstall.destinationDir, "SKILL.md"), "utf8")).toBe("v1");

    await writeFile(path.join(sourceDir, "SKILL.md"), "v2", "utf8");

    await expect(
      installSkillFiles({
        sourceDir,
        targetRootDir: targetRoot,
        force: false
      })
    ).rejects.toMatchObject({
      code: "skill_already_installed"
    });

    const secondInstall = await installSkillFiles({
      sourceDir,
      targetRootDir: targetRoot,
      force: true
    });

    expect(secondInstall.overwritten).toBe(true);
    expect(await readFile(path.join(secondInstall.destinationDir, "SKILL.md"), "utf8")).toBe("v2");
  });
});
