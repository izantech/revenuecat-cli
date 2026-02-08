import { Command } from "commander";

import { OPERATIONS_BY_ID } from "../generated/operations";
import { CliError } from "../errors";
import { emitResult } from "../output";
import {
  assertMutationAllowed,
  executeOperation,
  parseJsonBody,
  parseKeyValuePairs,
  type OperationExecutionInput
} from "../operations/execute";
import { OperationDefinition } from "../operations/types";
import { createRuntime, normalizeCommandName } from "../runtime";

export type OperationCommandOptions = {
  path?: string[];
  query?: string[];
  bodyJson?: string;
  bodyFile?: string;
  allPages?: boolean;
  limit?: string;
  startingAfter?: string;
  apply?: boolean;
  yes?: boolean;
};

export function addOperationExecutionOptions(command: Command, operation: OperationDefinition): Command {
  command.option("--path <key=value>", "Path parameter (repeatable)", collectRepeatable, []);
  command.option("--query <key=value>", "Query parameter (repeatable)", collectRepeatable, []);

  if (operation.hasBody) {
    command.option("--body-json <json>", "Request body as inline JSON string");
    command.option("--body-file <path>", "Path to JSON file with request body");
  }

  if (operation.listResponse) {
    command.option("--all-pages", "Fetch all pages via next_page links");
    command.option("--limit <n>", "Set query limit");
    command.option("--starting-after <cursor>", "Set query starting_after cursor");
  }

  if (operation.method === "POST" || operation.method === "DELETE") {
    command.option("--apply", "Execute mutating request");
    command.option("--yes", "Confirm execution for mutating request");
  }

  return command;
}

export async function runOperationCommand(
  command: Command,
  operationId: string,
  options: OperationCommandOptions,
  commandLabel?: string
): Promise<void> {
  const operation = OPERATIONS_BY_ID.get(operationId);
  if (!operation) {
    throw new CliError(`Unknown operation id: ${operationId}`, {
      code: "unknown_operation_id"
    });
  }

  const runtime = await createRuntime(command);

  const pathParams = parseKeyValuePairs(options.path ?? []);
  const queryParams = parseKeyValuePairs(options.query ?? []);

  if (options.limit && queryParams.limit === undefined) {
    queryParams.limit = options.limit;
  }

  if (options.startingAfter && queryParams.starting_after === undefined) {
    queryParams.starting_after = options.startingAfter;
  }

  const body = parseJsonBody(options.bodyJson, options.bodyFile);

  const executionInput: OperationExecutionInput = {
    pathParams,
    queryParams,
    body,
    allPages: options.allPages === true
  };

  assertMutationAllowed(operation, options.apply === true, options.yes === true, {
    operationId: operation.operationId,
    method: operation.method,
    path: operation.path,
    pathParams,
    queryParams,
    body
  });

  const data = await executeOperation(runtime, operation, executionInput);
  const rows = toTableRows(data);

  emitResult(
    runtime.format,
    {
      ok: true,
      command: commandLabel ?? normalizeCommandName(command),
      data
    },
    {
      tableRows: rows
    }
  );
}

function collectRepeatable(value: string, previous: string[]): string[] {
  return [...previous, value];
}

function toTableRows(value: unknown): Array<Record<string, unknown>> | undefined {
  if (!value) {
    return undefined;
  }

  if (Array.isArray(value)) {
    return value.map((item, index) => normalizeRow(item, index));
  }

  if (typeof value === "object") {
    const maybeList = value as { items?: unknown[] };
    if (Array.isArray(maybeList.items)) {
      return maybeList.items.map((item, index) => normalizeRow(item, index));
    }

    return [normalizeRow(value, 0)];
  }

  return [{ value }];
}

function normalizeRow(item: unknown, index: number): Record<string, unknown> {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return {
      index,
      value: item
    };
  }

  return item as Record<string, unknown>;
}
