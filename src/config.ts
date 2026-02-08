import fs from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

import { CliError } from "./errors";

export type RevenueCatCliProfile = {
  projectId?: string;
  apiBaseUrl?: string;
  timeoutMs?: number;
};

export type RevenueCatCliConfig = {
  defaultProfile: string;
  profiles: Record<string, RevenueCatCliProfile>;
};

export type LoadedConfig = {
  path: string;
  exists: boolean;
  config: RevenueCatCliConfig;
};

export const DEFAULT_CONFIG_PATH = "config/revenuecat-cli.json";

const DEFAULT_CONFIG: RevenueCatCliConfig = {
  defaultProfile: "default",
  profiles: {
    default: {}
  }
};

const profileSchema = z.object({
  projectId: z.string().optional(),
  apiBaseUrl: z.string().url().optional(),
  timeoutMs: z.number().int().min(1000).optional()
}).strict();

const configSchema = z.object({
  defaultProfile: z.string().min(1).optional(),
  profiles: z.record(profileSchema).optional()
}).strict();

const legacySchema = z.object({
  projectId: z.string().optional(),
  offeringLookupKey: z.string().optional(),
  packages: z.unknown().optional(),
  entitlement: z.unknown().optional(),
  sync: z.unknown().optional()
});

export async function loadConfigFile(configPath: string): Promise<LoadedConfig> {
  const resolvedPath = path.resolve(configPath);

  try {
    const raw = await fs.readFile(resolvedPath, "utf8");
    const parsedJson = JSON.parse(raw) as unknown;

    const parsed = configSchema.safeParse(parsedJson);
    if (parsed.success) {
      return {
        path: resolvedPath,
        exists: true,
        config: mergeConfig(parsed.data)
      };
    }

    const legacy = legacySchema.safeParse(parsedJson);
    if (legacy.success) {
      return {
        path: resolvedPath,
        exists: true,
        config: fromLegacyConfig(legacy.data)
      };
    }

    throw new CliError(`Invalid RevenueCat CLI config at ${resolvedPath}`, {
      code: "invalid_config",
      details: {
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message
        }))
      }
    });
  } catch (error) {
    if (isMissingFileError(error)) {
      return {
        path: resolvedPath,
        exists: false,
        config: DEFAULT_CONFIG
      };
    }

    if (error instanceof SyntaxError) {
      throw new CliError(`Invalid JSON in RevenueCat CLI config at ${resolvedPath}`, {
        code: "invalid_config_json"
      });
    }

    throw error;
  }
}

export function mergeConfig(input: Partial<RevenueCatCliConfig>): RevenueCatCliConfig {
  const defaultProfile = input.defaultProfile?.trim() || DEFAULT_CONFIG.defaultProfile;

  const providedProfiles = input.profiles ?? {};
  const mergedProfiles: Record<string, RevenueCatCliProfile> = {
    ...DEFAULT_CONFIG.profiles
  };

  for (const [name, profile] of Object.entries(providedProfiles)) {
    mergedProfiles[name] = {
      projectId: profile.projectId?.trim() || undefined,
      apiBaseUrl: profile.apiBaseUrl?.trim() || undefined,
      timeoutMs: profile.timeoutMs
    };
  }

  if (!mergedProfiles[defaultProfile]) {
    mergedProfiles[defaultProfile] = {};
  }

  return {
    defaultProfile,
    profiles: mergedProfiles
  };
}

function fromLegacyConfig(input: { projectId?: string }): RevenueCatCliConfig {
  return {
    defaultProfile: "default",
    profiles: {
      default: {
        projectId: input.projectId?.trim() || undefined
      }
    }
  };
}

function isMissingFileError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return "code" in error && (error as NodeJS.ErrnoException).code === "ENOENT";
}
