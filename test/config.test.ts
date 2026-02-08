import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { loadConfigFile, mergeConfig } from "../src/config";
import { CliError } from "../src/errors";

describe("config", () => {
  it("returns defaults when config file does not exist", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "rc-cli-"));
    const configPath = path.join(tempDir, "missing.json");

    const result = await loadConfigFile(configPath);

    expect(result.exists).toBe(false);
    expect(result.config.defaultProfile).toBe("default");
    expect(result.config.profiles.default).toEqual({});
  });

  it("merges partial config over defaults", () => {
    const result = mergeConfig({
      defaultProfile: "prod",
      profiles: {
        prod: {
          projectId: "proj_custom",
          timeoutMs: 20000
        }
      }
    });

    expect(result.defaultProfile).toBe("prod");
    expect(result.profiles.default).toEqual({});
    expect(result.profiles.prod.projectId).toBe("proj_custom");
    expect(result.profiles.prod.timeoutMs).toBe(20000);
  });

  it("loads legacy config shape with project id fallback", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "rc-cli-"));
    const configPath = path.join(tempDir, "legacy.json");
    await fs.writeFile(configPath, JSON.stringify({ projectId: "proj_legacy" }, null, 2), "utf8");

    const result = await loadConfigFile(configPath);

    expect(result.exists).toBe(true);
    expect(result.config.defaultProfile).toBe("default");
    expect(result.config.profiles.default.projectId).toBe("proj_legacy");
  });

  it("throws for invalid JSON", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "rc-cli-"));
    const configPath = path.join(tempDir, "invalid.json");
    await fs.writeFile(configPath, "{", "utf8");

    await expect(loadConfigFile(configPath)).rejects.toBeInstanceOf(CliError);
  });
});
