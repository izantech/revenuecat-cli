import fs from "node:fs";

import { CliError } from "../errors";
import { RuntimeContext } from "../runtime";
import { OperationDefinition, OperationParameter } from "./types";

type QueryValue = string | number | boolean | Array<string | number | boolean>;

export type OperationExecutionInput = {
  pathParams?: Record<string, unknown>;
  queryParams?: Record<string, unknown>;
  body?: unknown;
  allPages?: boolean;
};

export async function executeOperation(
  runtime: RuntimeContext,
  operation: OperationDefinition,
  input: OperationExecutionInput
): Promise<unknown> {
  if (operation.bodyRequired && input.body === undefined) {
    throw new CliError(`Operation ${operation.operationId} requires a request body.`, {
      code: "missing_body"
    });
  }

  if (!operation.hasBody && input.body !== undefined) {
    throw new CliError(`Operation ${operation.operationId} does not accept a request body.`, {
      code: "unexpected_body"
    });
  }

  const path = buildPath(operation, runtime, input.pathParams ?? {});
  const query = buildQuery(operation, input.queryParams ?? {});

  if (input.allPages && operation.method === "GET" && operation.listResponse) {
    return fetchAllPages(runtime, operation, path, query);
  }

  return runtime.client.request<unknown>(operation.method, path, {
    query,
    body: input.body,
    expectedStatuses: expectedStatusesFor(operation),
    responseMode: operation.responseMode
  });
}

export function operationRequiresMutationConfirmation(operation: OperationDefinition): boolean {
  return operation.method === "POST" || operation.method === "DELETE";
}

export function assertMutationAllowed(operation: OperationDefinition, apply: boolean, yes: boolean, preview: unknown): void {
  if (!operationRequiresMutationConfirmation(operation)) {
    return;
  }

  if (apply && yes) {
    return;
  }

  throw new CliError(
    `Operation ${operation.operationId} (${operation.method}) is mutating. Re-run with --apply --yes to execute.`,
    {
      code: "mutation_confirmation_required",
      exitCode: 2,
      details: {
        requiredFlags: ["--apply", "--yes"],
        preview
      }
    }
  );
}

export function parseJsonBody(rawBodyJson: string | undefined, rawBodyFile: string | undefined): unknown {
  if (!rawBodyJson && !rawBodyFile) {
    return undefined;
  }

  if (rawBodyJson && rawBodyFile) {
    throw new CliError("Use only one of --body-json or --body-file.", {
      code: "body_input_conflict"
    });
  }

  try {
    if (rawBodyJson) {
      return JSON.parse(rawBodyJson);
    }

    const content = fs.readFileSync(rawBodyFile as string, "utf8");
    return JSON.parse(content);
  } catch (error) {
    throw new CliError(`Invalid JSON body: ${error instanceof Error ? error.message : String(error)}`, {
      code: "invalid_body_json"
    });
  }
}

export function parseKeyValuePairs(entries: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const entry of entries) {
    const index = entry.indexOf("=");
    if (index <= 0) {
      throw new CliError(`Expected key=value pair but received: ${entry}`, {
        code: "invalid_key_value"
      });
    }

    const key = entry.slice(0, index).trim();
    const value = entry.slice(index + 1).trim();

    if (!key) {
      throw new CliError(`Expected key=value pair but received: ${entry}`, {
        code: "invalid_key_value"
      });
    }

    const existing = out[key];
    if (existing === undefined) {
      out[key] = value;
      continue;
    }

    if (Array.isArray(existing)) {
      out[key] = [...existing, value];
      continue;
    }

    out[key] = [existing, value];
  }

  return out;
}

function buildPath(operation: OperationDefinition, runtime: RuntimeContext, pathParams: Record<string, unknown>): string {
  const pathParameters = operation.parameters.filter((parameter) => parameter.location === "path");

  let path = operation.path;
  for (const parameter of pathParameters) {
    const token = `{${parameter.name}}`;
    const value = resolvePathParamValue(parameter, runtime, pathParams);
    path = path.replace(token, encodeURIComponent(String(value)));
  }

  return path;
}

function resolvePathParamValue(
  parameter: OperationParameter,
  runtime: RuntimeContext,
  pathParams: Record<string, unknown>
): unknown {
  if (parameter.name === "project_id") {
    return runtime.projectId;
  }

  const value = pathParams[parameter.name];
  if (value === undefined || value === null || value === "") {
    throw new CliError(`Missing required path parameter: ${parameter.name}`, {
      code: "missing_path_param"
    });
  }

  return coerceValue(parameter, value);
}

function buildQuery(operation: OperationDefinition, queryParams: Record<string, unknown>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};

  for (const parameter of operation.parameters) {
    if (parameter.location !== "query") {
      continue;
    }

    const raw = queryParams[parameter.name];
    if (raw === undefined || raw === null || raw === "") {
      if (parameter.required) {
        throw new CliError(`Missing required query parameter: ${parameter.name}`, {
          code: "missing_query_param"
        });
      }
      continue;
    }

    const coerced = coerceValue(parameter, raw);

    if (Array.isArray(coerced) && coerced.length === 0) {
      continue;
    }

    out[parameter.name] = coerced as QueryValue;
  }

  return out;
}

function coerceValue(parameter: OperationParameter, raw: unknown): string | number | boolean | Array<string | number | boolean> {
  if (parameter.isArray) {
    const values = toStringArray(raw);
    return values.map((value) => coercePrimitive(parameter, value));
  }

  if (typeof raw !== "string") {
    return coercePrimitive(parameter, String(raw));
  }

  return coercePrimitive(parameter, raw);
}

function coercePrimitive(parameter: OperationParameter, rawValue: string): string | number | boolean {
  const value = rawValue.trim();

  if (parameter.enumValues && parameter.enumValues.length > 0 && !parameter.enumValues.includes(value)) {
    throw new CliError(
      `Invalid value for ${parameter.name}: ${value}. Allowed values: ${parameter.enumValues.join(", ")}`,
      {
        code: "invalid_parameter_enum"
      }
    );
  }

  if (parameter.primitive === "integer") {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed)) {
      throw new CliError(`Expected integer for ${parameter.name} but received: ${value}`, {
        code: "invalid_parameter_integer"
      });
    }
    return parsed;
  }

  if (parameter.primitive === "number") {
    const parsed = Number.parseFloat(value);
    if (!Number.isFinite(parsed)) {
      throw new CliError(`Expected number for ${parameter.name} but received: ${value}`, {
        code: "invalid_parameter_number"
      });
    }
    return parsed;
  }

  if (parameter.primitive === "boolean") {
    if (["true", "1", "yes", "y"].includes(value.toLowerCase())) {
      return true;
    }
    if (["false", "0", "no", "n"].includes(value.toLowerCase())) {
      return false;
    }
    throw new CliError(`Expected boolean for ${parameter.name} but received: ${value}`, {
      code: "invalid_parameter_boolean"
    });
  }

  return value;
}

function toStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((value) => toStringArray(value));
  }

  const value = String(raw).trim();
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function expectedStatusesFor(operation: OperationDefinition): number[] {
  if (operation.responseMode === "redirect") {
    return [302];
  }
  return [];
}

async function fetchAllPages(
  runtime: RuntimeContext,
  operation: OperationDefinition,
  initialPath: string,
  initialQuery: Record<string, QueryValue>
): Promise<unknown> {
  const firstPage = await runtime.client.request<any>("GET", initialPath, {
    query: initialQuery,
    responseMode: "json"
  });

  if (!isListResponse(firstPage)) {
    return firstPage;
  }

  const items = [...firstPage.items];
  const pages = [firstPage.url];
  let next = firstPage.next_page;

  while (typeof next === "string" && next.length > 0) {
    const page = await runtime.client.request<any>("GET", next, {
      responseMode: "json"
    });

    if (!isListResponse(page)) {
      break;
    }

    items.push(...page.items);
    pages.push(page.url);
    next = page.next_page;
  }

  return {
    object: "list",
    url: firstPage.url,
    next_page: null,
    pages,
    items
  };
}

function isListResponse(value: unknown): value is { object: "list"; url: string; next_page?: string | null; items: unknown[] } {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return candidate.object === "list" && Array.isArray(candidate.items);
}
