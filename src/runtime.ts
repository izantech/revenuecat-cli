import path from "node:path";

import { Command } from "commander";

import { DEFAULT_CONFIG_PATH, RevenueCatCliConfig, RevenueCatCliProfile, loadConfigFile } from "./config";
import { findWorkspaceRoot } from "./env";
import { CliError } from "./errors";
import { RevenueCatClient } from "./http/revenuecat-client";
import { OutputFormat } from "./output";

export type RuntimeContext = {
  client: RevenueCatClient;
  format: OutputFormat;
  profileName: string;
  projectId: string;
  apiKey: string;
  apiBaseUrl: string;
  timeoutMs: number;
  config: RevenueCatCliConfig;
  selectedProfile: RevenueCatCliProfile;
  configPath: string;
  configExists: boolean;
};

export type ResolvedRuntimeInputs = {
  format: OutputFormat;
  profileName: string;
  projectId: string;
  apiKey: string;
  apiBaseUrl: string;
  timeoutMs: number;
  configPath: string;
  configExists: boolean;
  config: RevenueCatCliConfig;
  selectedProfile: RevenueCatCliProfile;
};

type GlobalOptions = {
  format?: OutputFormat;
  profile?: string;
  projectId?: string;
  apiKey?: string;
  apiBaseUrl?: string;
  timeoutMs?: string | number;
  config?: string;
};

export async function createRuntime(command: Command): Promise<RuntimeContext> {
  const resolved = await resolveRuntimeInputs(command);

  if (!resolved.projectId) {
    throw new CliError("Missing RevenueCat project id. Set REVENUECAT_PROJECT_ID or --project-id.", {
      code: "missing_project_id"
    });
  }

  if (!resolved.apiKey) {
    throw new CliError("Missing RevenueCat API key. Set REVENUECAT_SECRET_API_KEY or --api-key.", {
      code: "missing_api_key"
    });
  }

  if (!resolved.apiKey.startsWith("sk_")) {
    throw new CliError("RevenueCat API key must be a v2 secret key with prefix 'sk_'.", {
      code: "invalid_api_key_prefix"
    });
  }

  const client = new RevenueCatClient({
    apiKey: resolved.apiKey,
    projectId: resolved.projectId,
    baseUrl: resolved.apiBaseUrl,
    timeoutMs: resolved.timeoutMs
  });

  return {
    client,
    format: resolved.format,
    profileName: resolved.profileName,
    projectId: resolved.projectId,
    apiKey: resolved.apiKey,
    apiBaseUrl: resolved.apiBaseUrl,
    timeoutMs: resolved.timeoutMs,
    config: resolved.config,
    selectedProfile: resolved.selectedProfile,
    configPath: resolved.configPath,
    configExists: resolved.configExists
  };
}

export async function resolveRuntimeInputs(command: Command): Promise<ResolvedRuntimeInputs> {
  const options = command.optsWithGlobals() as GlobalOptions;
  const configPath = options.config ?? resolveDefaultConfigPath();
  const loadedConfig = await loadConfigFile(configPath);

  const profileName =
    options.profile?.trim() || process.env.REV_CAT_PROFILE?.trim() || loadedConfig.config.defaultProfile || "default";

  const selectedProfile = loadedConfig.config.profiles[profileName] ?? {};

  const values = resolveOptionValues({
    options,
    env: process.env,
    profile: selectedProfile
  });

  return {
    ...values,
    profileName,
    configPath: loadedConfig.path,
    configExists: loadedConfig.exists,
    config: loadedConfig.config,
    selectedProfile
  };
}

export function maskApiKey(value: string | undefined | null): string {
  if (!value) {
    return "-";
  }

  if (value.length <= 7) {
    return `${value.slice(0, 2)}***`;
  }

  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

export function normalizeCommandName(command: Command): string {
  const segments: string[] = [];
  let current: Command | null = command;

  while (current) {
    const name = current.name();
    if (name) {
      segments.push(name);
    }
    current = current.parent ?? null;
  }

  return segments.reverse().join(" ");
}

export function resolveDefaultConfigPath(cwd = process.cwd()): string {
  const workspaceRoot = findWorkspaceRoot(cwd) ?? cwd;
  return path.resolve(workspaceRoot, DEFAULT_CONFIG_PATH);
}

export function resolveOptionValues(input: {
  options: GlobalOptions;
  env: NodeJS.ProcessEnv;
  profile: RevenueCatCliProfile;
}): Pick<ResolvedRuntimeInputs, "format" | "projectId" | "apiKey" | "apiBaseUrl" | "timeoutMs"> {
  const format = normalizeFormat(input.options.format);
  const projectId =
    input.options.projectId?.trim() || input.env.REVENUECAT_PROJECT_ID?.trim() || input.profile.projectId?.trim() || "";

  const apiKey =
    input.options.apiKey?.trim() ||
    input.env.REVENUECAT_SECRET_API_KEY?.trim() ||
    input.env.REVENUECAT_API_KEY?.trim() ||
    "";

  const apiBaseUrl =
    input.options.apiBaseUrl?.trim() ||
    input.env.REVENUECAT_API_BASE_URL?.trim() ||
    input.profile.apiBaseUrl?.trim() ||
    "https://api.revenuecat.com/v2";

  const timeoutMs = parseTimeoutMs(input.options.timeoutMs, input.env.REVENUECAT_TIMEOUT_MS, input.profile.timeoutMs);

  return {
    format,
    projectId,
    apiKey,
    apiBaseUrl,
    timeoutMs
  };
}

function normalizeFormat(value: OutputFormat | undefined): OutputFormat {
  return value === "json" ? "json" : "table";
}

function parseTimeoutMs(
  optionValue: string | number | undefined,
  envValue: string | undefined,
  profileValue: number | undefined
): number {
  const raw = optionValue ?? envValue ?? profileValue;
  const fallback = 15000;

  if (raw === undefined) {
    return fallback;
  }

  const parsed = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(parsed) || parsed < 1000) {
    return fallback;
  }

  return parsed;
}
