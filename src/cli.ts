#!/usr/bin/env node
import { Command, CommanderError, Option } from "commander";

import { CliError, asErrorMessage } from "./errors";
import { loadCliEnv } from "./env";
import { RevenueCatApiError } from "./http/revenuecat-client";
import { emitResult } from "./output";
import { registerApiCommand } from "./commands/api";
import { registerDoctorCommand } from "./commands/doctor";
import { registerGeneratedCommands } from "./commands/generated";
import { registerInstallSkillCommand } from "./commands/install-skill";

export function buildProgram(): Command {
  const program = new Command();

  program
    .name("revcat")
    .description("RevenueCat API v2 CLI")
    .showHelpAfterError()
    .showSuggestionAfterError()
    .option("--config <path>", "Path to CLI config JSON")
    .option("--profile <name>", "Config profile name")
    .option("--project-id <id>", "RevenueCat project id")
    .option("--api-key <key>", "RevenueCat v2 secret API key (sk_...)")
    .option("--api-base-url <url>", "RevenueCat API base URL", "https://api.revenuecat.com/v2")
    .option("--timeout-ms <ms>", "Request timeout in milliseconds", "15000")
    .addOption(new Option("--format <format>", "Output format").choices(["table", "json"]).default("table"));

  registerDoctorCommand(program);
  registerApiCommand(program);
  registerInstallSkillCommand(program);
  registerGeneratedCommands(program);

  return program;
}

export async function run(argv = process.argv): Promise<void> {
  loadCliEnv();
  const program = buildProgram();
  await program.parseAsync(argv);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  run().catch((error) => {
    if (error instanceof CommanderError) {
      process.exit(error.exitCode);
      return;
    }

    const format = inferFormat(process.argv);

    if (error instanceof RevenueCatApiError) {
      emitResult(format, {
        ok: false,
        command: "runtime",
        errors: [
          {
            code: error.code,
            message: `${error.status} ${error.message}`,
            retryable: error.retryable,
            doc_url: error.docUrl ?? undefined
          }
        ]
      });
      process.exit(1);
      return;
    }

    if (error instanceof CliError) {
      emitResult(format, {
        ok: false,
        command: "runtime",
        errors: [
          {
            code: error.code,
            message: error.message
          }
        ]
      });
      process.exit(error.exitCode);
      return;
    }

    emitResult(format, {
      ok: false,
      command: "runtime",
      errors: [
        {
          code: "unknown_error",
          message: asErrorMessage(error)
        }
      ]
    });
    process.exit(1);
  });
}

function inferFormat(argv: string[]): "table" | "json" {
  const index = argv.findIndex((item) => item === "--format");
  if (index >= 0 && argv[index + 1] === "json") {
    return "json";
  }

  return argv.includes("--format=json") ? "json" : "table";
}
