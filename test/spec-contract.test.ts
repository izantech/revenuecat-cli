import specMetadata from "../src/generated/spec-metadata.json";
import { COMMAND_MAP } from "../src/generated/command-map";
import { OPERATIONS } from "../src/generated/operations";

import { describe, expect, it } from "vitest";

describe("OpenAPI spec contract", () => {
  it("keeps operation count in sync with metadata", () => {
    expect(OPERATIONS).toHaveLength(specMetadata.operationCount);
    expect(specMetadata.operationCount).toBe(81);
  });

  it("maps every operation to exactly one command path", () => {
    const operationIds = new Set(OPERATIONS.map((operation) => operation.operationId));
    const mappedIds = new Set(COMMAND_MAP.map((entry) => entry.operationId));

    expect(mappedIds.size).toBe(operationIds.size);

    for (const operationId of operationIds) {
      expect(mappedIds.has(operationId)).toBe(true);
    }

    for (const operationId of mappedIds) {
      expect(operationIds.has(operationId)).toBe(true);
    }
  });

  it("has unique command segment paths", () => {
    const paths = COMMAND_MAP.map((entry) => entry.segments.join(" "));
    expect(new Set(paths).size).toBe(paths.length);
  });
});
