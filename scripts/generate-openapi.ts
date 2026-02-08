import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import { parse } from "yaml";

import type { CommandMapEntry, OperationDefinition, OperationParameter, ParameterPrimitive, ResponseMode } from "../src/operations/types";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

type OpenApiDocument = {
  info?: {
    title?: string;
    version?: string;
  };
  openapi?: string;
  paths?: Record<string, Record<string, any>>;
  components?: {
    parameters?: Record<string, any>;
    requestBodies?: Record<string, any>;
    responses?: Record<string, any>;
    schemas?: Record<string, any>;
  };
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const packageRoot = path.resolve(__dirname, "..");
const fallbackWorkspaceRoot = path.resolve(__dirname, "../../..");
const workspaceRoot = fs.existsSync(path.join(packageRoot, "plugin-redoc-0.yaml"))
  ? packageRoot
  : fallbackWorkspaceRoot;
const specPath = path.resolve(workspaceRoot, "plugin-redoc-0.yaml");
const generatedDir = path.resolve(packageRoot, "src/generated");
const docsDir = path.resolve(packageRoot, "docs");

const EXPECTED_OPERATION_COUNT = 81;

const METHOD_ORDER = ["get", "post", "put", "patch", "delete"] as const;

const COMMAND_SEGMENTS: Record<string, string[]> = {
  "create-paywall": ["paywalls", "create"],
  "list-app-public-api-keys": ["apps", "public-api-keys"],
  "list-projects": ["projects", "list"],
  "create-project": ["projects", "create"],
  "list-apps": ["apps", "list"],
  "create-app": ["apps", "create"],
  "get-app": ["apps", "get"],
  "update-app": ["apps", "update"],
  "delete-app": ["apps", "delete"],
  "get-app-storekit-config": ["apps", "storekit-config"],
  "list-collaborators": ["collaborators", "list"],
  "list-customers": ["customers", "list"],
  "create-customer": ["customers", "create"],
  "get-customer": ["customers", "get"],
  "delete-customer": ["customers", "delete"],
  "transfer-customer-data": ["customers", "transfer"],
  "grant-customer-entitlement": ["customers", "grant-entitlement"],
  "revoke-customer-granted-entitlement": ["customers", "revoke-entitlement"],
  "assign-customer-offering": ["customers", "assign-offering"],
  "list-webhook-integrations": ["integrations", "webhooks", "list"],
  "create-webhook-integration": ["integrations", "webhooks", "create"],
  "get-webhook-integration": ["integrations", "webhooks", "get"],
  "update-webhook-integration": ["integrations", "webhooks", "update"],
  "delete-webhook-integration": ["integrations", "webhooks", "delete"],
  "get-product": ["products", "get"],
  "delete-product": ["products", "delete"],
  "create-product-in-store": ["products", "create-in-store"],
  "list-products": ["products", "list"],
  "create-product": ["products", "create"],
  "list-virtual-currencies": ["virtual-currencies", "list"],
  "create-virtual-currency": ["virtual-currencies", "create"],
  "get-virtual-currency": ["virtual-currencies", "get"],
  "update-virtual-currency": ["virtual-currencies", "update"],
  "delete-virtual-currency": ["virtual-currencies", "delete"],
  "get-entitlement": ["entitlements", "get"],
  "update-entitlement": ["entitlements", "update"],
  "delete-entitlement": ["entitlements", "delete"],
  "list-entitlements": ["entitlements", "list"],
  "create-entitlement": ["entitlements", "create"],
  "get-products-from-entitlement": ["entitlements", "products"],
  "attach-products-to-entitlement": ["entitlements", "attach-products"],
  "detach-products-from-entitlement": ["entitlements", "detach-products"],
  "get-offering": ["offerings", "get"],
  "update-offering": ["offerings", "update"],
  "delete-offering": ["offerings", "delete"],
  "list-offerings": ["offerings", "list"],
  "create-offering": ["offerings", "create"],
  "get-package": ["packages", "get"],
  "update-package": ["packages", "update"],
  "delete-package-from-offering": ["packages", "delete"],
  "list-packages": ["packages", "list"],
  "create-packages": ["packages", "create"],
  "get-products-from-package": ["packages", "products"],
  "attach-products-to-package": ["packages", "attach-products"],
  "detach-products-from-package": ["packages", "detach-products"],
  "get-subscription": ["subscriptions", "get"],
  "get-play-store-or-app-store-subscription-transactions": ["subscriptions", "transactions"],
  "refund-play-store-subscription-transaction": ["subscriptions", "transactions-refund"],
  "list-subscription-entitlements": ["subscriptions", "entitlements"],
  "cancel-subscription": ["subscriptions", "cancel"],
  "refund-subscription": ["subscriptions", "refund"],
  "get-authorized-subscription-management-url": ["subscriptions", "management-url"],
  "list-subscriptions": ["subscriptions", "list"],
  "get-purchase": ["purchases", "get"],
  "list-purchase-entitlements": ["purchases", "entitlements"],
  "refund-purchase": ["purchases", "refund"],
  "list-purchases": ["purchases", "list"],
  "list-customer-active-entitlements": ["customers", "active-entitlements"],
  "list-customer-aliases": ["customers", "aliases"],
  "list-virtual-currencies-balances": ["virtual-currencies", "balances"],
  "create-virtual-currencies-transaction": ["virtual-currencies", "create-transaction"],
  "update-virtual-currencies-balance": ["virtual-currencies", "update-balance"],
  "list-customer-attributes": ["customers", "attributes"],
  "set-customer-attributes": ["customers", "set-attributes"],
  "list-customer-invoices": ["invoices", "list"],
  "get-invoice": ["invoices", "get"],
  "get-overview-metrics": ["metrics", "overview"],
  "get-chart-data": ["charts", "data"],
  "get-chart-options": ["charts", "options"],
  "search-subscriptions": ["subscriptions", "search"],
  "search-purchases": ["purchases", "search"]
};

async function main(): Promise<void> {
  const specRaw = await fs.promises.readFile(specPath, "utf8");
  const specHash = sha256(specRaw);
  const document = parse(specRaw) as OpenApiDocument;

  const operations = collectOperations(document);

  if (operations.length !== EXPECTED_OPERATION_COUNT) {
    throw new Error(`Expected ${EXPECTED_OPERATION_COUNT} operations but found ${operations.length}.`);
  }

  const commandMap: CommandMapEntry[] = operations.map((operation) => {
    const segments = COMMAND_SEGMENTS[operation.operationId];
    if (!segments) {
      throw new Error(`No command mapping configured for operationId: ${operation.operationId}`);
    }
    return {
      operationId: operation.operationId,
      segments
    };
  });

  await fs.promises.mkdir(generatedDir, { recursive: true });

  await fs.promises.writeFile(
    path.join(generatedDir, "operations.ts"),
    `${generatedHeader()}\nimport type { OperationDefinition } from "../operations/types";\n\nexport const OPERATIONS: OperationDefinition[] = ${toTsLiteral(
      operations
    )};\n\nexport const OPERATIONS_BY_ID = new Map<string, OperationDefinition>(\n  OPERATIONS.map((operation) => [operation.operationId, operation])\n);\n`,
    "utf8"
  );

  await fs.promises.writeFile(
    path.join(generatedDir, "command-map.ts"),
    `${generatedHeader()}\nimport type { CommandMapEntry } from "../operations/types";\n\nexport const COMMAND_MAP: CommandMapEntry[] = ${toTsLiteral(
      commandMap
    )};\n\nexport const COMMAND_MAP_BY_OPERATION_ID = new Map<string, CommandMapEntry>(\n  COMMAND_MAP.map((entry) => [entry.operationId, entry])\n);\n`,
    "utf8"
  );

  const specMetadata = {
    openapi: document.openapi ?? "unknown",
    title: document.info?.title ?? "Unknown",
    version: document.info?.version ?? "unknown",
    operationCount: operations.length,
    specHash
  };

  await fs.promises.writeFile(path.join(generatedDir, "spec-metadata.json"), `${JSON.stringify(specMetadata, null, 2)}\n`, "utf8");

  await generateOpenApiTypes();
  await generateDocs(operations, commandMap, specMetadata.specHash);

  console.log(`Generated RevenueCat artifacts from ${path.relative(workspaceRoot, specPath)} (${operations.length} operations).`);
}

function collectOperations(document: OpenApiDocument): OperationDefinition[] {
  const paths = document.paths ?? {};
  const operations: OperationDefinition[] = [];

  for (const [pathTemplate, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== "object") {
      continue;
    }

    const pathLevelParameters = resolveParameters(document, pathItem.parameters ?? []);

    for (const method of METHOD_ORDER) {
      const rawOperation = pathItem[method];
      if (!rawOperation || typeof rawOperation !== "object") {
        continue;
      }

      const operation = resolveRef(document, rawOperation);
      const operationId = asString(operation.operationId);
      if (!operationId) {
        continue;
      }

      const operationParameters = resolveParameters(document, operation.parameters ?? []);
      const mergedParameters = mergeParameters(pathLevelParameters, operationParameters)
        .filter((parameter) => parameter.in === "path" || parameter.in === "query")
        .map((parameter) => normalizeParameter(document, parameter))
        .sort((a, b) => {
          if (a.location !== b.location) {
            return a.location === "path" ? -1 : 1;
          }
          return a.name.localeCompare(b.name);
        });

      const requestBody = resolveMaybeRef(document, operation.requestBody);
      const successResponse = pickSuccessResponse(document, operation.responses ?? {});
      const responseMode = resolveResponseMode(document, successResponse);
      const listResponse = resolveListResponse(document, successResponse, mergedParameters);
      const supportsExpand = mergedParameters.some((parameter) => parameter.location === "query" && parameter.name === "expand");

      operations.push({
        operationId,
        method: method.toUpperCase() as OperationDefinition["method"],
        path: pathTemplate,
        summary: asString(operation.summary) || undefined,
        tag: Array.isArray(operation.tags) && operation.tags.length > 0 ? String(operation.tags[0]) : "Unknown",
        scopes: Array.isArray(operation["x-scopes"]) ? operation["x-scopes"].map((scope: unknown) => String(scope)) : [],
        rateLimitDomain: asString(operation["x-revenuecat-rate-limiting-domain"]) || undefined,
        releaseStatus: asString(operation["x-release-status"]) || undefined,
        supportsExpand,
        listResponse,
        hasBody: Boolean(requestBody),
        bodyRequired: Boolean(requestBody?.required),
        responseMode,
        parameters: mergedParameters
      });
    }
  }

  return operations.sort((a, b) => a.operationId.localeCompare(b.operationId));
}

function resolveParameters(document: OpenApiDocument, parameters: unknown[]): any[] {
  if (!Array.isArray(parameters)) {
    return [];
  }

  return parameters
    .map((parameter) => resolveMaybeRef(document, parameter))
    .filter((parameter): parameter is Record<string, unknown> => Boolean(parameter) && typeof parameter === "object");
}

function mergeParameters(pathLevel: any[], operationLevel: any[]): any[] {
  const byKey = new Map<string, any>();

  for (const parameter of pathLevel) {
    const key = `${parameter.in}:${parameter.name}`;
    byKey.set(key, parameter);
  }

  for (const parameter of operationLevel) {
    const key = `${parameter.in}:${parameter.name}`;
    byKey.set(key, parameter);
  }

  return Array.from(byKey.values());
}

function normalizeParameter(document: OpenApiDocument, parameter: Record<string, unknown>): OperationParameter {
  const location = String(parameter.in) as OperationParameter["location"];
  const name = String(parameter.name);
  const required = location === "path" ? true : Boolean(parameter.required);
  const description = asString(parameter.description) || undefined;

  const schema = resolveSchema(document, parameter.schema);
  const normalizedSchema = normalizeSchema(document, schema);

  return {
    name,
    location,
    required,
    description,
    primitive: normalizedSchema.primitive,
    isArray: normalizedSchema.isArray,
    enumValues: normalizedSchema.enumValues
  };
}

function resolveSchema(document: OpenApiDocument, schema: unknown): Record<string, unknown> | null {
  const resolved = resolveMaybeRef(document, schema);
  if (!resolved || typeof resolved !== "object") {
    return null;
  }
  return resolved as Record<string, unknown>;
}

function normalizeSchema(document: OpenApiDocument, schema: Record<string, unknown> | null): {
  primitive: ParameterPrimitive;
  isArray: boolean;
  enumValues?: string[];
} {
  if (!schema) {
    return { primitive: "unknown", isArray: false };
  }

  if (schema.type === "array") {
    const itemSchema = resolveSchema(document, schema.items);
    const item = normalizeSchema(document, itemSchema);
    return {
      primitive: item.primitive,
      isArray: true,
      enumValues: item.enumValues
    };
  }

  const rawType = typeof schema.type === "string" ? schema.type : "unknown";
  const primitive = isPrimitive(rawType) ? rawType : "unknown";
  const enumValues = Array.isArray(schema.enum) ? schema.enum.map((value) => String(value)) : undefined;

  return {
    primitive,
    isArray: false,
    enumValues
  };
}

function isPrimitive(value: string): value is ParameterPrimitive {
  return value === "string" || value === "integer" || value === "number" || value === "boolean" || value === "object";
}

function pickSuccessResponse(document: OpenApiDocument, responses: Record<string, unknown>): {
  statusCode: string;
  value: Record<string, unknown>;
} | null {
  const candidates = Object.entries(responses)
    .map(([statusCode, raw]) => {
      const value = resolveMaybeRef(document, raw);
      if (!value || typeof value !== "object") {
        return null;
      }
      return { statusCode, value: value as Record<string, unknown> };
    })
    .filter((value): value is { statusCode: string; value: Record<string, unknown> } => value !== null)
    .filter((entry) => /^\d+$/.test(entry.statusCode) && (entry.statusCode.startsWith("2") || entry.statusCode.startsWith("3")))
    .sort((a, b) => Number.parseInt(a.statusCode, 10) - Number.parseInt(b.statusCode, 10));

  return candidates[0] ?? null;
}

function resolveResponseMode(
  document: OpenApiDocument,
  successResponse: { statusCode: string; value: Record<string, unknown> } | null
): ResponseMode {
  if (!successResponse) {
    return "empty";
  }

  if (successResponse.statusCode.startsWith("3")) {
    return "redirect";
  }

  if (!successResponse.value.content || typeof successResponse.value.content !== "object") {
    return "empty";
  }

  if ((successResponse.value.content as Record<string, unknown>)["application/json"]) {
    return "json";
  }

  return "empty";
}

function resolveListResponse(
  document: OpenApiDocument,
  successResponse: { statusCode: string; value: Record<string, unknown> } | null,
  parameters: OperationParameter[]
): boolean {
  if (parameters.some((parameter) => parameter.location === "query" && parameter.name === "starting_after")) {
    return true;
  }

  if (!successResponse || !successResponse.value.content || typeof successResponse.value.content !== "object") {
    return false;
  }

  const content = successResponse.value.content as Record<string, unknown>;
  const appJson = content["application/json"] as Record<string, unknown> | undefined;
  if (!appJson || typeof appJson !== "object") {
    return false;
  }

  const schema = resolveSchema(document, appJson.schema);
  if (!schema) {
    return false;
  }

  if (typeof appJson.schema === "object" && appJson.schema && typeof (appJson.schema as Record<string, unknown>).$ref === "string") {
    const ref = String((appJson.schema as Record<string, unknown>).$ref);
    if (/\/List[A-Za-z0-9_]+$/.test(ref)) {
      return true;
    }
  }

  if (schema.type === "object" && typeof schema.properties === "object" && schema.properties) {
    const properties = schema.properties as Record<string, unknown>;
    if ("items" in properties && "next_page" in properties) {
      return true;
    }
  }

  return false;
}

function resolveMaybeRef(document: OpenApiDocument, value: unknown): any {
  if (!value || typeof value !== "object") {
    return value;
  }

  const ref = (value as Record<string, unknown>).$ref;
  if (typeof ref !== "string") {
    return value;
  }

  return resolveRef(document, ref);
}

function resolveRef(document: OpenApiDocument, value: unknown): any {
  if (!value || typeof value !== "object") {
    return value;
  }

  const ref = (value as Record<string, unknown>).$ref;
  if (typeof ref !== "string") {
    return value;
  }

  if (!ref.startsWith("#/")) {
    throw new Error(`Unsupported $ref target: ${ref}`);
  }

  const segments = ref
    .slice(2)
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));

  let cursor: any = document;
  for (const segment of segments) {
    if (!cursor || typeof cursor !== "object" || !(segment in cursor)) {
      throw new Error(`Unable to resolve $ref: ${ref}`);
    }
    cursor = cursor[segment];
  }

  return cursor;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toTsLiteral(value: Json): string {
  return JSON.stringify(value, null, 2);
}

function generatedHeader(): string {
  return "/* eslint-disable */\n// @generated by scripts/generate-openapi.ts\n// Do not edit manually.";
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function generateOpenApiTypes(): Promise<void> {
  const require = createRequire(import.meta.url);
  const packageJsonPath = require.resolve("openapi-typescript/package.json");
  const packageDir = path.dirname(packageJsonPath);
  const cliCandidates = [
    path.join(packageDir, "bin/cli.js"),
    path.join(packageDir, "bin/cli.cjs"),
    path.join(packageDir, "dist/cli.js"),
    path.join(packageDir, "dist/cli.cjs")
  ];

  const cliPath = cliCandidates.find((candidate) => fs.existsSync(candidate));
  if (!cliPath) {
    throw new Error("Unable to locate openapi-typescript CLI entrypoint.");
  }

  const target = path.join(generatedDir, "openapi-types.ts");

  execFileSync(process.execPath, [cliPath, specPath, "-o", target], {
    cwd: packageRoot,
    stdio: "inherit"
  });

  const generated = await fs.promises.readFile(target, "utf8");
  await fs.promises.writeFile(target, `${generatedHeader()}\n${generated}`, "utf8");
}

async function generateDocs(
  operations: OperationDefinition[],
  commandMap: CommandMapEntry[],
  specHash: string
): Promise<void> {
  await fs.promises.mkdir(docsDir, { recursive: true });

  const commandByOperationId = new Map(commandMap.map((entry) => [entry.operationId, entry]));

  const commandReferenceLines = [
    "# Command Reference (Generated)",
    "",
    `Source spec: \`${path.relative(workspaceRoot, specPath)}\``,
    `Spec hash: \`${specHash}\``,
    "",
    "| Operation ID | Command | Method | Path | Tag |",
    "| --- | --- | --- | --- | --- |",
    ...operations.map((operation) => {
      const command = commandByOperationId.get(operation.operationId)?.segments.join(" ") ?? "-";
      return `| \`${operation.operationId}\` | \`${command}\` | \`${operation.method}\` | \`${operation.path}\` | ${operation.tag} |`;
    }),
    ""
  ];

  await fs.promises.writeFile(path.join(docsDir, "command-reference.md"), `${commandReferenceLines.join("\n")}`, "utf8");

  const scopeLines = [
    "# Scope Matrix (Generated)",
    "",
    `Source spec: \`${path.relative(workspaceRoot, specPath)}\``,
    `Spec hash: \`${specHash}\``,
    "",
    "| Operation ID | Required scopes |",
    "| --- | --- |",
    ...operations.map((operation) => {
      const scopes = operation.scopes.length > 0 ? operation.scopes.map((scope) => `\`${scope}\``).join(", ") : "-";
      return `| \`${operation.operationId}\` | ${scopes} |`;
    }),
    ""
  ];

  await fs.promises.writeFile(path.join(docsDir, "scope-matrix.md"), `${scopeLines.join("\n")}`, "utf8");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
