import { describe, expect, it } from "vitest";

import { maskApiKey, resolveOptionValues } from "../src/runtime";

describe("runtime option resolution", () => {
  it("applies precedence CLI > env > profile", () => {
    const values = resolveOptionValues({
      options: {
        projectId: "proj_from_cli",
        apiKey: "sk_cli_123",
        apiBaseUrl: "https://api.cli.example/v2",
        timeoutMs: "9000",
        format: "json"
      },
      env: {
        REVENUECAT_PROJECT_ID: "proj_from_env",
        REVENUECAT_SECRET_API_KEY: "sk_env_123",
        REVENUECAT_API_BASE_URL: "https://api.env.example/v2"
      },
      profile: {
        projectId: "proj_from_profile",
        apiBaseUrl: "https://api.profile.example/v2",
        timeoutMs: 7000
      }
    });

    expect(values.projectId).toBe("proj_from_cli");
    expect(values.apiKey).toBe("sk_cli_123");
    expect(values.apiBaseUrl).toBe("https://api.cli.example/v2");
    expect(values.timeoutMs).toBe(9000);
    expect(values.format).toBe("json");
  });

  it("falls back to env and profile", () => {
    const values = resolveOptionValues({
      options: {},
      env: {
        REVENUECAT_PROJECT_ID: "proj_from_env",
        REVENUECAT_API_KEY: "sk_env_456"
      },
      profile: {
        projectId: "proj_from_profile",
        timeoutMs: 5000
      }
    });

    expect(values.projectId).toBe("proj_from_env");
    expect(values.apiKey).toBe("sk_env_456");
    expect(values.timeoutMs).toBe(5000);
  });

  it("masks keys safely", () => {
    expect(maskApiKey("sk_abcdefghijklmnop")).toBe("sk_a...mnop");
    expect(maskApiKey("")).toBe("-");
  });
});
