import { existsSync } from "node:fs";
import { access, constants, copyFile, cp, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Argument, Command } from "commander";
import YAML from "yaml";

import { CliError } from "../errors";
import { emitResult, type OutputFormat } from "../output";

export const AGENTIC_SKILL_NAME = "agentic-revcat";
const INSTALL_SKILL_TOOLS = ["codex", "claude", "gemini", "cursor", "aider"] as const;

export type InstallSkillTool = (typeof INSTALL_SKILL_TOOLS)[number];
export type InstallScope = "global" | "local";
export type InstallTarget = {
  tool: InstallSkillTool;
  scope: InstallScope;
  destination: string;
  destinations: string[];
  artifacts: Array<{
    type: string;
    path: string;
  }>;
};

type InstallSkillOptions = {
  global?: boolean;
  local?: boolean;
  force?: boolean;
};

type InstallSkillInput = {
  sourceDir: string;
  targetRootDir: string;
  force: boolean;
};

type InstallSkillResult = {
  target: InstallTarget;
  overwritten: boolean;
  warnings: string[];
};

export function registerInstallSkillCommand(program: Command): void {
  program
    .command("install-skill")
    .description("Install bundled agentic assets for Codex, Claude, Gemini, Cursor, or Aider")
    .addArgument(new Argument("<tool>", "Target tool").choices([...INSTALL_SKILL_TOOLS]))
    .option("--global", "Install to the global tool directory")
    .option("--local", "Install to the current project directory")
    .option("--force", "Overwrite existing installed assets")
    .action(async function installSkillAction(toolArg: string, options: InstallSkillOptions) {
      const format = resolveOutputFormat(this);
      const tool = parseInstallTool(toolArg);
      const scope = resolveInstallScope(tool, options);
      const sourceDir = findBundledSkillDir();

      const result = await installSkillForTool({
        tool,
        scope,
        sourceDir,
        force: options.force === true
      });

      emitResult(
        format,
        {
          ok: true,
          command: "install-skill",
          data: {
            tool,
            scope,
            skill: AGENTIC_SKILL_NAME,
            source: sourceDir,
            destination: result.target.destination,
            destinations: result.target.destinations,
            artifacts: result.target.artifacts,
            overwritten: result.overwritten,
            usage: resolveUsageHint(tool)
          },
          warnings: result.warnings
        },
        {
          summaryRows: [
            {
              tool,
              scope,
              skill: AGENTIC_SKILL_NAME,
              status: result.overwritten ? "updated" : "installed",
              destination: result.target.destination
            }
          ]
        }
      );
    });
}

export function resolveInstallScope(tool: InstallSkillTool, input: InstallSkillOptions): InstallScope {
  if (input.global && input.local) {
    throw new CliError("Choose only one scope: --global or --local.", {
      code: "invalid_install_scope"
    });
  }

  if (input.global) {
    if (tool === "cursor") {
      throw new CliError("Cursor currently supports only local installs. Use --local.", {
        code: "unsupported_scope_for_tool"
      });
    }
    return "global";
  }

  if (input.local) {
    return "local";
  }

  // Cursor defaults to local because user/global rules are settings-managed.
  return tool === "cursor" ? "local" : "global";
}

export function resolveInstallTarget(
  tool: InstallSkillTool,
  scope: InstallScope,
  homeDir: string = os.homedir(),
  cwd: string = process.cwd()
): InstallTarget {
  if (tool === "codex") {
    const root = resolveCodexRoot(scope, homeDir, cwd);
    const destination = path.join(root, AGENTIC_SKILL_NAME);
    return {
      tool,
      scope,
      destination,
      destinations: [destination],
      artifacts: [{ type: "skill_directory", path: destination }]
    };
  }

  if (tool === "claude") {
    const root = resolveClaudeCommandsRoot(scope, homeDir, cwd);
    const destination = path.join(root, `${AGENTIC_SKILL_NAME}.md`);
    return {
      tool,
      scope,
      destination,
      destinations: [destination],
      artifacts: [{ type: "slash_command", path: destination }]
    };
  }

  if (tool === "gemini") {
    const root = resolveGeminiCommandsRoot(scope, homeDir, cwd);
    const destination = path.join(root, `${AGENTIC_SKILL_NAME}.toml`);
    return {
      tool,
      scope,
      destination,
      destinations: [destination],
      artifacts: [{ type: "custom_command", path: destination }]
    };
  }

  if (tool === "cursor") {
    const root = resolveCursorRulesRoot(scope, cwd);
    const destination = path.join(root, `${AGENTIC_SKILL_NAME}.mdc`);
    return {
      tool,
      scope,
      destination,
      destinations: [destination],
      artifacts: [{ type: "project_rule", path: destination }]
    };
  }

  const aiderPaths = resolveAiderPaths(scope, homeDir, cwd);
  return {
    tool,
    scope,
    destination: aiderPaths.conventionPath,
    destinations: [aiderPaths.conventionPath, aiderPaths.configPath],
    artifacts: [
      { type: "convention_file", path: aiderPaths.conventionPath },
      { type: "config_file", path: aiderPaths.configPath }
    ]
  };
}

export async function installSkillForTool(input: {
  tool: InstallSkillTool;
  scope: InstallScope;
  sourceDir: string;
  force: boolean;
  homeDir?: string;
  cwd?: string;
}): Promise<InstallSkillResult> {
  const target = resolveInstallTarget(input.tool, input.scope, input.homeDir, input.cwd);
  const warnings: string[] = [];

  let overwritten = false;
  if (input.tool === "codex") {
    const codexResult = await installSkillFiles({
      sourceDir: input.sourceDir,
      targetRootDir: path.dirname(target.destination),
      force: input.force
    });
    overwritten = codexResult.overwritten;
  } else if (input.tool === "aider") {
    const sourceFile = resolveAdapterSourceFile(input.sourceDir, "aider");
    const copied = await installTemplateFile(sourceFile, target.destination, input.force);
    overwritten = copied.overwritten;

    const configPath = target.destinations.find((item) => item !== target.destination);
    if (!configPath) {
      throw new CliError("Missing aider config path while installing.", {
        code: "invalid_install_target"
      });
    }

    await upsertAiderReadConfig(configPath, target.destination);
  } else {
    const sourceFile = resolveAdapterSourceFile(input.sourceDir, input.tool);
    const copied = await installTemplateFile(sourceFile, target.destination, input.force);
    overwritten = copied.overwritten;
  }

  return {
    target,
    overwritten,
    warnings
  };
}

export function resolveCodexRoot(scope: InstallScope, homeDir: string = os.homedir(), cwd: string = process.cwd()): string {
  return scope === "global" ? path.join(homeDir, ".agents", "skills") : path.join(cwd, ".agents", "skills");
}

export function resolveClaudeCommandsRoot(
  scope: InstallScope,
  homeDir: string = os.homedir(),
  cwd: string = process.cwd()
): string {
  return scope === "global" ? path.join(homeDir, ".claude", "commands") : path.join(cwd, ".claude", "commands");
}

export function resolveGeminiCommandsRoot(
  scope: InstallScope,
  homeDir: string = os.homedir(),
  cwd: string = process.cwd()
): string {
  return scope === "global" ? path.join(homeDir, ".gemini", "commands") : path.join(cwd, ".gemini", "commands");
}

export function resolveCursorRulesRoot(scope: InstallScope, cwd: string = process.cwd()): string {
  if (scope === "global") {
    throw new CliError("Cursor currently supports only local installs. Use --local.", {
      code: "unsupported_scope_for_tool"
    });
  }

  return path.join(cwd, ".cursor", "rules");
}

export function resolveAiderPaths(
  scope: InstallScope,
  homeDir: string = os.homedir(),
  cwd: string = process.cwd()
): { configPath: string; conventionsDir: string; conventionPath: string } {
  const configPath = scope === "global" ? path.join(homeDir, ".aider.conf.yml") : path.join(cwd, ".aider.conf.yml");
  const conventionsDir = scope === "global" ? path.join(homeDir, ".aider") : path.join(cwd, ".aider");
  return {
    configPath,
    conventionsDir,
    conventionPath: path.join(conventionsDir, `${AGENTIC_SKILL_NAME}.md`)
  };
}

export function findBundledSkillDir(startDirs: string[] = defaultStartDirs()): string {
  for (const rawStart of startDirs) {
    const found = findSkillFromStartDir(rawStart);
    if (found) {
      return found;
    }
  }

  throw new CliError(
    `Bundled skill '${AGENTIC_SKILL_NAME}' was not found. Reinstall package or verify skills/${AGENTIC_SKILL_NAME} exists.`,
    {
      code: "skill_source_not_found"
    }
  );
}

export async function installSkillFiles(input: InstallSkillInput): Promise<{ overwritten: boolean }> {
  const sourceSkillFile = path.join(input.sourceDir, "SKILL.md");
  if (!(await exists(sourceSkillFile))) {
    throw new CliError(`Invalid skill source: missing ${sourceSkillFile}`, {
      code: "skill_source_not_found"
    });
  }

  const destinationDir = path.join(input.targetRootDir, AGENTIC_SKILL_NAME);
  const alreadyExists = await exists(destinationDir);
  if (alreadyExists && !input.force) {
    throw new CliError(
      `Skill already installed at ${destinationDir}. Re-run with --force to overwrite.`,
      {
        code: "skill_already_installed"
      }
    );
  }

  await mkdir(input.targetRootDir, { recursive: true });
  const tempDir = `${destinationDir}.tmp-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  let copied = false;
  try {
    await cp(input.sourceDir, tempDir, { recursive: true });
    copied = true;

    const stagedSkillFile = path.join(tempDir, "SKILL.md");
    if (!(await exists(stagedSkillFile))) {
      throw new CliError(`Staged skill copy missing ${stagedSkillFile}`, {
        code: "skill_source_not_found"
      });
    }

    if (alreadyExists) {
      await rm(destinationDir, { recursive: true, force: true });
    }

    await rename(tempDir, destinationDir);
  } catch (error) {
    if (copied || (await exists(tempDir))) {
      await rm(tempDir, { recursive: true, force: true });
    }
    throw error;
  }

  return { overwritten: alreadyExists };
}

export async function upsertAiderReadConfig(configPath: string, conventionPath: string): Promise<void> {
  let config: Record<string, unknown> = {};
  if (await exists(configPath)) {
    const raw = await readFile(configPath, "utf8");
    const trimmed = raw.trim();
    if (trimmed.length > 0) {
      let parsed: unknown;
      try {
        parsed = YAML.parse(raw);
      } catch (error) {
        throw new CliError(
          `Invalid YAML in Aider config at ${configPath}: ${error instanceof Error ? error.message : String(error)}`,
          {
            code: "invalid_aider_config"
          }
        );
      }

      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new CliError(
          `Aider config at ${configPath} must be a YAML object map; found ${describeYamlType(parsed)}.`,
          {
            code: "invalid_aider_config"
          }
        );
      }

      config = { ...(parsed as Record<string, unknown>) };
    }
  }

  const readEntries = normalizeReadEntries(config.read);
  if (!readEntries.includes(conventionPath)) {
    readEntries.push(conventionPath);
  }

  config.read = readEntries;
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(configPath, YAML.stringify(config), "utf8");
}

function parseInstallTool(rawTool: string): InstallSkillTool {
  if (INSTALL_SKILL_TOOLS.includes(rawTool as InstallSkillTool)) {
    return rawTool as InstallSkillTool;
  }

  throw new CliError(`Unsupported tool: ${rawTool}. Use one of: ${INSTALL_SKILL_TOOLS.join(", ")}.`, {
    code: "invalid_install_tool"
  });
}

function resolveAdapterSourceFile(sourceDir: string, tool: Exclude<InstallSkillTool, "codex">): string {
  const adaptersDir = path.join(sourceDir, "adapters");

  if (tool === "claude") {
    return path.join(adaptersDir, "claude", `${AGENTIC_SKILL_NAME}.md`);
  }
  if (tool === "gemini") {
    return path.join(adaptersDir, "gemini", `${AGENTIC_SKILL_NAME}.toml`);
  }
  if (tool === "cursor") {
    return path.join(adaptersDir, "cursor", `${AGENTIC_SKILL_NAME}.mdc`);
  }

  return path.join(adaptersDir, "aider", `${AGENTIC_SKILL_NAME}.md`);
}

async function installTemplateFile(
  sourceFile: string,
  destinationFile: string,
  force: boolean
): Promise<{ overwritten: boolean }> {
  if (!(await exists(sourceFile))) {
    throw new CliError(`Missing bundled adapter template: ${sourceFile}`, {
      code: "skill_source_not_found"
    });
  }

  const alreadyExists = await exists(destinationFile);
  if (alreadyExists && !force) {
    throw new CliError(
      `Skill asset already exists at ${destinationFile}. Re-run with --force to overwrite.`,
      {
        code: "skill_already_installed"
      }
    );
  }

  await mkdir(path.dirname(destinationFile), { recursive: true });
  await copyFile(sourceFile, destinationFile);
  return { overwritten: alreadyExists };
}

function normalizeReadEntries(value: unknown): string[] {
  if (typeof value === "string") {
    return value.trim() ? [value.trim()] : [];
  }

  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function describeYamlType(value: unknown): string {
  if (Array.isArray(value)) {
    return "array";
  }
  if (value === null) {
    return "null";
  }
  return typeof value;
}

function resolveUsageHint(tool: InstallSkillTool): string {
  if (tool === "codex") {
    return "Use $agentic-revcat in your prompt.";
  }
  if (tool === "claude" || tool === "gemini") {
    return "Use /agentic-revcat in your agentic tool.";
  }
  if (tool === "cursor") {
    return "Rule is active for this project under .cursor/rules.";
  }

  return "Aider config read list now includes the installed convention file.";
}

function defaultStartDirs(): string[] {
  const moduleDir = path.dirname(fileURLToPath(import.meta.url));
  const argvDir = process.argv[1] ? path.dirname(path.resolve(process.argv[1])) : "";
  return [moduleDir, argvDir, process.cwd()].filter((value): value is string => value.length > 0);
}

function findSkillFromStartDir(startDir: string): string | null {
  let current = path.resolve(startDir);

  while (true) {
    const candidate = path.join(current, "skills", AGENTIC_SKILL_NAME, "SKILL.md");
    if (existsSync(candidate)) {
      return path.dirname(candidate);
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveOutputFormat(command: Command): OutputFormat {
  const commandWithGlobals = command as Command & {
    optsWithGlobals?: () => Record<string, unknown>;
  };
  const values =
    typeof commandWithGlobals.optsWithGlobals === "function"
      ? commandWithGlobals.optsWithGlobals()
      : command.opts();
  return values.format === "json" ? "json" : "table";
}
