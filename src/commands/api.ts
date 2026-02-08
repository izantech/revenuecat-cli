import { Command } from "commander";

import { COMMAND_MAP_BY_OPERATION_ID } from "../generated/command-map";
import { OPERATIONS, OPERATIONS_BY_ID } from "../generated/operations";
import { CliError } from "../errors";
import { emitResult } from "../output";
import { resolveRuntimeInputs } from "../runtime";
import { addOperationExecutionOptions, OperationCommandOptions, runOperationCommand } from "./operation-runner";

type ListOperationsOptions = {
  tag?: string;
};

export function registerApiCommand(program: Command): void {
  const api = program.command("api").description("Inspect and run RevenueCat API v2 operations");

  api
    .command("operations")
    .description("List all available operations")
    .option("--tag <tag>", "Filter operations by tag")
    .action(async function operationsAction(options: ListOperationsOptions) {
      const runtime = await resolveRuntimeInputs(this);
      const items = OPERATIONS.filter((operation) => {
        if (!options.tag) {
          return true;
        }
        return operation.tag.toLowerCase() === options.tag.toLowerCase();
      }).map((operation) => {
        const mapping = COMMAND_MAP_BY_OPERATION_ID.get(operation.operationId);
        return {
          operation_id: operation.operationId,
          method: operation.method,
          path: operation.path,
          tag: operation.tag,
          command: mapping ? mapping.segments.join(" ") : "-",
          mutating: operation.method === "POST" || operation.method === "DELETE"
        };
      });

      emitResult(
        runtime.format,
        {
          ok: true,
          command: "api operations",
          data: {
            count: items.length,
            items
          }
        },
        {
          tableRows: items
        }
      );
    });

  api
    .command("show")
    .description("Show operation details")
    .argument("<operation-id>", "Operation id from the OpenAPI spec")
    .action(async function showAction(operationId: string) {
      const runtime = await resolveRuntimeInputs(this);
      const operation = OPERATIONS_BY_ID.get(operationId);
      if (!operation) {
        throw new CliError(`Unknown operation id: ${operationId}`, {
          code: "unknown_operation_id"
        });
      }

      const mapping = COMMAND_MAP_BY_OPERATION_ID.get(operation.operationId);
      const parameterRows = operation.parameters.map((parameter) => ({
        name: parameter.name,
        location: parameter.location,
        required: parameter.required,
        type: parameter.isArray ? `${parameter.primitive}[]` : parameter.primitive,
        enum: parameter.enumValues?.join(",") ?? ""
      }));

      emitResult(
        runtime.format,
        {
          ok: true,
          command: `api show ${operation.operationId}`,
          data: {
            ...operation,
            command: mapping ? mapping.segments : null
          }
        },
        {
          summaryRows: [
            {
              operation_id: operation.operationId,
              method: operation.method,
              path: operation.path,
              tag: operation.tag,
              has_body: operation.hasBody,
              body_required: operation.bodyRequired,
              list_response: operation.listResponse,
              supports_expand: operation.supportsExpand,
              command: mapping ? mapping.segments.join(" ") : "-"
            }
          ],
          tableRows: parameterRows
        }
      );
    });

  const run = api
    .command("run")
    .description("Execute one operation by operation-id")
    .argument("<operation-id>", "Operation id from the OpenAPI spec");

  addOperationExecutionOptions(
    run as unknown as Command,
    // permissive defaults so options are visible for generic runs.
    {
      operationId: "api-run",
      method: "POST",
      path: "",
      tag: "Internal",
      scopes: [],
      supportsExpand: false,
      listResponse: true,
      hasBody: true,
      bodyRequired: false,
      responseMode: "json",
      parameters: []
    }
  );

  run.action(async function runAction(operationId: string, options: OperationCommandOptions) {
    const operation = OPERATIONS_BY_ID.get(operationId);
    if (!operation) {
      throw new CliError(`Unknown operation id: ${operationId}`, {
        code: "unknown_operation_id"
      });
    }

    await runOperationCommand(this, operationId, options, `api run ${operationId}`);
  });
}
