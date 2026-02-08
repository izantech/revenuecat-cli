import fs from "node:fs";
import path from "node:path";

import { config as loadDotenv } from "dotenv";

const DOTENV_FILENAMES = [".env.local", ".env"] as const;

export type DotenvLoadResult = {
  loadedFiles: string[];
  roots: string[];
};

export function loadCliEnv(options?: { cwd?: string }): DotenvLoadResult {
  const cwd = path.resolve(options?.cwd ?? process.cwd());
  const roots = resolveSearchRoots(cwd);
  const loadedFiles: string[] = [];

  for (const root of roots) {
    for (const filename of DOTENV_FILENAMES) {
      const envPath = path.join(root, filename);
      if (!fs.existsSync(envPath)) {
        continue;
      }

      loadDotenv({
        path: envPath,
        override: false
      });
      loadedFiles.push(envPath);
    }
  }

  return {
    loadedFiles,
    roots
  };
}

export function resolveSearchRoots(cwd: string): string[] {
  const resolvedCwd = path.resolve(cwd);
  const roots = [resolvedCwd];
  const workspaceRoot = findWorkspaceRoot(resolvedCwd);

  if (workspaceRoot && workspaceRoot !== resolvedCwd) {
    roots.push(workspaceRoot);
  }

  return roots;
}

export function findWorkspaceRoot(startDir: string): string | null {
  let current = path.resolve(startDir);

  while (true) {
    if (looksLikeWorkspaceRoot(current)) {
      return current;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}

function looksLikeWorkspaceRoot(dir: string): boolean {
  return fs.existsSync(path.join(dir, "pnpm-workspace.yaml")) || fs.existsSync(path.join(dir, ".git"));
}
