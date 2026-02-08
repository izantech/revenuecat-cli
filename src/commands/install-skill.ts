import { existsSync } from "node:fs";
import { access, constants, cp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";

import { CliError } from "../errors";
import { emitResult, type OutputFormat } from "../output";

export const AGENTIC_SKILL_NAME = "agentic-revcat";

type InstallSkillOptions = {
  targetDir?: string;
  force?: boolean;
};

type InstallSkillInput = {
  sourceDir: string;
  targetRootDir: string;
  force: boolean;
};

type InstallSkillResult = {
  destinationDir: string;
  overwritten: boolean;
};

export function registerInstallSkillCommand(program: Command): void {
  program
    .command("install-skill")
    .description("Install bundled agentic skill into Codex skills directory")
    .option("--target-dir <path>", "Override destination directory (defaults to CODEX_HOME/skills)")
    .option("--force", "Overwrite existing installed skill")
    .action(async function installSkillAction(options: InstallSkillOptions) {
      const format = resolveOutputFormat(this);
      const sourceDir = findBundledSkillDir();
      const targetRootDir = path.resolve(options.targetDir ?? resolveDefaultCodexSkillsDir());
      const { destinationDir, overwritten } = await installSkillFiles({
        sourceDir,
        targetRootDir,
        force: options.force === true
      });

      emitResult(
        format,
        {
          ok: true,
          command: "install-skill",
          data: {
            skill: AGENTIC_SKILL_NAME,
            source: sourceDir,
            destination: destinationDir,
            overwritten,
            usage: "Use $agentic-revcat in your prompt."
          }
        },
        {
          summaryRows: [
            {
              skill: AGENTIC_SKILL_NAME,
              status: overwritten ? "updated" : "installed",
              destination: destinationDir
            }
          ]
        }
      );
    });
}

export function resolveDefaultCodexSkillsDir(
  env: NodeJS.ProcessEnv = process.env,
  homeDir: string = os.homedir()
): string {
  const codexHome = env.CODEX_HOME?.trim();
  const baseDir = codexHome && codexHome.length > 0 ? codexHome : path.join(homeDir, ".codex");
  return path.join(baseDir, "skills");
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

export async function installSkillFiles(input: InstallSkillInput): Promise<InstallSkillResult> {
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
  if (alreadyExists) {
    await rm(destinationDir, { recursive: true, force: true });
  }

  await cp(input.sourceDir, destinationDir, { recursive: true });

  return {
    destinationDir,
    overwritten: alreadyExists
  };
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
