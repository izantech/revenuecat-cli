import { Command } from "commander";

import { COMMAND_MAP } from "../generated/command-map";
import { OPERATIONS_BY_ID } from "../generated/operations";
import { CliError } from "../errors";
import { OperationDefinition } from "../operations/types";
import { addOperationExecutionOptions, OperationCommandOptions, runOperationCommand } from "./operation-runner";

export function registerGeneratedCommands(program: Command): void {
  const entries = [...COMMAND_MAP].sort((a, b) => a.segments.join(" ").localeCompare(b.segments.join(" ")));

  for (const entry of entries) {
    const operation = OPERATIONS_BY_ID.get(entry.operationId);
    if (!operation) {
      throw new CliError(`Missing operation for command mapping: ${entry.operationId}`, {
        code: "invalid_command_mapping"
      });
    }

    registerMappedCommand(program, entry.segments, operation);
  }
}

function registerMappedCommand(program: Command, segments: string[], operation: OperationDefinition): void {
  let parent = program;

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const isLeaf = index === segments.length - 1;
    const existing = parent.commands.find((command) => command.name() === segment);

    if (isLeaf) {
      const command = existing ?? parent.command(segment);
      command.description(operation.summary ?? `${operation.method} ${operation.path}`);
      addOperationExecutionOptions(command, operation);

      command.action(async function generatedCommandAction(options: OperationCommandOptions) {
        await runOperationCommand(this, operation.operationId, options);
      });
      return;
    }

    parent = existing ?? parent.command(segment).description(`RevenueCat ${segment} operations`);
  }
}
