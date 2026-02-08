import { describe, expect, it } from "vitest";

import { buildProgram } from "../src/cli";
import { COMMAND_MAP } from "../src/generated/command-map";

describe("generated command registration", () => {
  it("registers every mapped operation command", () => {
    const program = buildProgram();

    for (const entry of COMMAND_MAP) {
      const command = findCommand(program, entry.segments);
      expect(command, `missing command for ${entry.operationId}: ${entry.segments.join(" ")}`).toBeDefined();
      expect(typeof (command as any)?._actionHandler).toBe("function");
    }
  });
});

function findCommand(root: any, segments: string[]): any | undefined {
  let current = root;

  for (const segment of segments) {
    const next = current.commands.find((command: any) => command.name() === segment);
    if (!next) {
      return undefined;
    }
    current = next;
  }

  return current;
}
