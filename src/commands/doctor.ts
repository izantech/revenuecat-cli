import { Command } from "commander";

import { RevenueCatClient, RevenueCatApiError } from "../http/revenuecat-client";
import { emitResult } from "../output";
import { maskApiKey, resolveRuntimeInputs } from "../runtime";

type CheckResult = {
  check: string;
  status: "pass" | "fail" | "warn";
  detail: string;
};

export function registerDoctorCommand(program: Command): void {
  program
    .command("doctor")
    .description("Validate RevenueCat CLI configuration and API access")
    .action(async function doctorAction() {
      const runtime = await resolveRuntimeInputs(this);
      const checks: CheckResult[] = [];
      const warnings: string[] = [];

      checks.push({
        check: "config_file",
        status: runtime.configExists ? "pass" : "warn",
        detail: runtime.configExists ? runtime.configPath : `not found (${runtime.configPath})`
      });

      checks.push({
        check: "project_id",
        status: runtime.projectId ? "pass" : "fail",
        detail: runtime.projectId || "missing"
      });

      const hasApiKey = Boolean(runtime.apiKey);
      checks.push({
        check: "api_key_present",
        status: hasApiKey ? "pass" : "fail",
        detail: hasApiKey ? maskApiKey(runtime.apiKey) : "missing"
      });

      const keyLooksValid = hasApiKey && runtime.apiKey.startsWith("sk_");
      checks.push({
        check: "api_key_prefix",
        status: keyLooksValid ? "pass" : hasApiKey ? "fail" : "warn",
        detail: hasApiKey ? (keyLooksValid ? "sk_" : "expected sk_ (v2 secret key)") : "not checked"
      });

      let apiConnectivity = "not_checked";
      if (runtime.projectId && hasApiKey && keyLooksValid) {
        try {
          const client = new RevenueCatClient({
            apiKey: runtime.apiKey,
            projectId: runtime.projectId,
            baseUrl: runtime.apiBaseUrl,
            timeoutMs: runtime.timeoutMs
          });

          const projects = await client.listProjects(50);
          const project = projects.find((item) => item.id === runtime.projectId);

          checks.push({
            check: "api_auth",
            status: "pass",
            detail: `connected (${projects.length} project(s) visible)`
          });

          checks.push({
            check: "project_access",
            status: project ? "pass" : "fail",
            detail: project ? `${project.name} (${project.id})` : `project ${runtime.projectId} not visible`
          });

          apiConnectivity = "ok";
        } catch (error) {
          const detail =
            error instanceof RevenueCatApiError
              ? `${error.status} ${error.code}: ${error.message}`
              : error instanceof Error
                ? error.message
                : String(error);

          checks.push({
            check: "api_auth",
            status: "fail",
            detail
          });

          apiConnectivity = "failed";
        }
      }

      if (!runtime.configExists) {
        warnings.push("Config file is optional but recommended for stable defaults.");
      }

      if (apiConnectivity === "not_checked") {
        warnings.push("API connectivity was skipped because credentials are incomplete.");
      }

      const ok = checks.every((item) => item.status !== "fail");

      emitResult(runtime.format, {
        ok,
        command: "doctor",
        data: {
          projectId: runtime.projectId || null,
          apiKey: maskApiKey(runtime.apiKey),
          configPath: runtime.configPath,
          configExists: runtime.configExists,
          apiBaseUrl: runtime.apiBaseUrl,
          timeoutMs: runtime.timeoutMs,
          checks
        },
        warnings
      }, {
        tableRows: checks.map((item) => ({
          check: item.check,
          status: item.status,
          detail: item.detail
        }))
      });

      if (!ok) {
        process.exitCode = 1;
      }
    });
}
