import { afterEach, describe, expect, it, vi } from "vitest";

import { RevenueCatApiError, RevenueCatClient } from "../src/http/revenuecat-client";

describe("RevenueCatClient", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns parsed JSON for successful requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ object: "project", id: "proj_1" }), {
        status: 200,
        headers: {
          "Content-Type": "application/json"
        }
      })
    );

    vi.stubGlobal("fetch", fetchMock);

    const client = new RevenueCatClient({
      apiKey: "sk_test",
      projectId: "proj_1"
    });

    const result = await client.request<{ object: string; id: string }>("GET", "projects/proj_1");

    expect(result.id).toBe("proj_1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries on rate limit responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            object: "error",
            type: "rate_limit_error",
            message: "Rate limit exceeded",
            retryable: true,
            backoff_ms: 1
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json"
            }
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ object: "list", items: [], next_page: null, url: "/v2/projects" }), {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        })
      );

    vi.stubGlobal("fetch", fetchMock);

    const client = new RevenueCatClient({
      apiKey: "sk_test",
      projectId: "proj_1"
    });

    const result = await client.request<{ object: string; items: unknown[] }>("GET", "projects", {
      attempts: 2
    });

    expect(result.object).toBe("list");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws RevenueCatApiError with normalized fields", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          object: "error",
          type: "resource_missing",
          message: "Resource not found",
          retryable: false,
          doc_url: "https://errors.rev.cat/resource-missing"
        }),
        {
          status: 404,
          headers: {
            "Content-Type": "application/json"
          }
        }
      )
    );

    vi.stubGlobal("fetch", fetchMock);

    const client = new RevenueCatClient({
      apiKey: "sk_test",
      projectId: "proj_1"
    });

    await expect(client.request("GET", "projects/proj_1/missing", { attempts: 1 })).rejects.toMatchObject({
      name: "RevenueCatApiError",
      code: "resource_missing",
      status: 404,
      retryable: false,
      docUrl: "https://errors.rev.cat/resource-missing"
    });
  });

  it("supports redirect response mode with explicit expected status", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: {
          Location: "https://billing.example.com/invoice/inv_123"
        }
      })
    );

    vi.stubGlobal("fetch", fetchMock);

    const client = new RevenueCatClient({
      apiKey: "sk_test",
      projectId: "proj_1"
    });

    const result = await client.request<{ status: number; location: string | null }>(
      "GET",
      "projects/proj_1/invoices/inv_123",
      {
        expectedStatuses: [302],
        responseMode: "redirect"
      }
    );

    expect(result.status).toBe(302);
    expect(result.location).toBe("https://billing.example.com/invoice/inv_123");
  });

  it("resolves leading-slash paths under /v2 base URL", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ object: "list", items: [], next_page: null, url: "/v2/projects/proj_1/apps" }), {
        status: 200,
        headers: {
          "Content-Type": "application/json"
        }
      })
    );

    vi.stubGlobal("fetch", fetchMock);

    const client = new RevenueCatClient({
      apiKey: "sk_test",
      projectId: "proj_1"
    });

    await client.request("GET", "/projects/proj_1/apps");

    const firstCall = fetchMock.mock.calls[0]?.[0];
    const url = firstCall instanceof URL ? firstCall.toString() : String(firstCall);
    expect(url).toContain("/v2/projects/proj_1/apps");
  });
});
