import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { loadCliEnv, resolveSearchRoots } from "../src/env";

type Snapshot = Record<string, string | undefined>;

const TEST_KEYS = ["RC_TEST_LOCAL", "RC_TEST_ROOT", "RC_TEST_OVERRIDE"] as const;
const tmpDirs: string[] = [];

describe("env loader", () => {
  afterEach(() => {
    for (const key of TEST_KEYS) {
      delete process.env[key];
    }

    for (const dir of tmpDirs.splice(0, tmpDirs.length)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("adds workspace root after cwd when nested", () => {
    const root = createTempDir("rc-env-roots");
    const nested = path.join(root, "packages", "revenuecat-cli");
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(path.join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");

    const roots = resolveSearchRoots(nested);
    expect(roots).toEqual([nested, root]);
  });

  it("loads .env.local then .env without overriding existing process env", () => {
    const root = createTempDir("rc-env-load");
    const nested = path.join(root, "packages", "revenuecat-cli");
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(path.join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n");

    fs.writeFileSync(path.join(root, ".env.local"), "RC_TEST_ROOT=root-local\nRC_TEST_OVERRIDE=root-local\n");
    fs.writeFileSync(path.join(root, ".env"), "RC_TEST_ROOT=root-env\nRC_TEST_LOCAL=from-env\n");
    fs.writeFileSync(path.join(nested, ".env.local"), "RC_TEST_LOCAL=nested-local\n");

    process.env.RC_TEST_OVERRIDE = "already-set";

    const result = loadCliEnv({ cwd: nested });

    expect(result.loadedFiles).toEqual([
      path.join(nested, ".env.local"),
      path.join(root, ".env.local"),
      path.join(root, ".env")
    ]);
    expect(captureSnapshot()).toEqual({
      RC_TEST_LOCAL: "nested-local",
      RC_TEST_ROOT: "root-local",
      RC_TEST_OVERRIDE: "already-set"
    });
  });
});

function createTempDir(name: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
  tmpDirs.push(dir);
  return dir;
}

function captureSnapshot(): Snapshot {
  const snapshot: Snapshot = {};
  for (const key of TEST_KEYS) {
    snapshot[key] = process.env[key];
  }
  return snapshot;
}
