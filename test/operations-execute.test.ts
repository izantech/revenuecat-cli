import { describe, expect, it } from "vitest";

import { CliError } from "../src/errors";
import {
  assertMutationAllowed,
  executeOperation,
  parseKeyValuePairs
} from "../src/operations/execute";
import { OperationDefinition } from "../src/operations/types";

describe("operation execution helpers", () => {
  it("blocks mutating operations without --apply --yes", () => {
    const operation: OperationDefinition = {
      operationId: "create-app",
      method: "POST",
      path: "/projects/{project_id}/apps",
      tag: "App",
      scopes: [],
      supportsExpand: false,
      listResponse: false,
      hasBody: true,
      bodyRequired: true,
      responseMode: "json",
      parameters: [
        {
          name: "project_id",
          location: "path",
          required: true,
          primitive: "string",
          isArray: false
        }
      ]
    };

    expect(() =>
      assertMutationAllowed(operation, false, false, {
        body: { name: "ExampleApp" }
      })
    ).toThrow(CliError);

    expect(() =>
      assertMutationAllowed(operation, true, true, {
        body: { name: "ExampleApp" }
      })
    ).not.toThrow();
  });

  it("supports repeated key=value pairs", () => {
    const parsed = parseKeyValuePairs(["expand=product", "expand=entitlement", "limit=20"]);

    expect(parsed).toEqual({
      expand: ["product", "entitlement"],
      limit: "20"
    });
  });

  it("validates body requirements before request", async () => {
    const operation: OperationDefinition = {
      operationId: "create-app",
      method: "POST",
      path: "/projects/{project_id}/apps",
      tag: "App",
      scopes: [],
      supportsExpand: false,
      listResponse: false,
      hasBody: true,
      bodyRequired: true,
      responseMode: "json",
      parameters: [
        {
          name: "project_id",
          location: "path",
          required: true,
          primitive: "string",
          isArray: false
        }
      ]
    };

    await expect(
      executeOperation(
        {
          projectId: "proj_1",
          client: {
            request: async () => ({})
          }
        } as any,
        operation,
        {
          pathParams: {},
          queryParams: {}
        }
      )
    ).rejects.toMatchObject({
      code: "missing_body"
    });
  });
});
