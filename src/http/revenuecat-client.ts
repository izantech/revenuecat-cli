import {
  PackageProductAssociation,
  RevenueCatActiveEntitlement,
  RevenueCatApp,
  RevenueCatCustomer,
  RevenueCatEntitlement,
  RevenueCatErrorBody,
  RevenueCatList,
  RevenueCatOffering,
  RevenueCatPackage,
  RevenueCatProduct,
  RevenueCatProject,
  RevenueCatPurchase,
  RevenueCatSubscription
} from "./types";

type QueryValue = string | number | boolean | null | undefined | Array<string | number | boolean>;

export type RevenueCatResponseMode = "json" | "empty" | "redirect";

type RequestOptions = {
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  attempts?: number;
  expectedStatuses?: number[];
  responseMode?: RevenueCatResponseMode;
};

export class RevenueCatApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryable: boolean;
  readonly docUrl: string | null;
  readonly backoffMs: number | null;

  constructor(
    message: string,
    options: {
      status: number;
      code: string;
      retryable: boolean;
      docUrl: string | null;
      backoffMs: number | null;
    }
  ) {
    super(message);
    this.name = "RevenueCatApiError";
    this.status = options.status;
    this.code = options.code;
    this.retryable = options.retryable;
    this.docUrl = options.docUrl;
    this.backoffMs = options.backoffMs;
  }
}

export type RevenueCatClientOptions = {
  apiKey: string;
  projectId: string;
  baseUrl?: string;
  timeoutMs?: number;
};

export class RevenueCatClient {
  readonly projectId: string;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly origin: string;

  constructor(options: RevenueCatClientOptions) {
    this.apiKey = options.apiKey;
    this.projectId = options.projectId;
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? "https://api.revenuecat.com/v2");
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.origin = new URL(this.baseUrl).origin;
  }

  async request<T>(method: string, pathOrUrl: string, options?: RequestOptions): Promise<T> {
    const attempts = options?.attempts ?? 3;
    const expectedStatuses = new Set(options?.expectedStatuses ?? []);
    const responseMode = options?.responseMode ?? "json";

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      const url = this.buildUrl(pathOrUrl, options?.query);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const response = await fetch(url, {
          method,
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": options?.body ? "application/json" : "application/json",
            ...(options?.headers ?? {})
          },
          body: options?.body ? JSON.stringify(options.body) : undefined,
          signal: controller.signal
        });

        clearTimeout(timeout);

        if (response.ok || expectedStatuses.has(response.status)) {
          if (responseMode === "redirect") {
            return {
              status: response.status,
              location: response.headers.get("location"),
              url: response.url
            } as T;
          }

          if (responseMode === "empty" || response.status === 204) {
            return {} as T;
          }

          const text = await response.text();
          if (!text) {
            return {} as T;
          }

          return JSON.parse(text) as T;
        }

        const apiError = await this.toApiError(response);

        if (attempt < attempts && shouldRetry(response.status, apiError.retryable)) {
          await delay(nextBackoffMs(apiError.backoffMs, attempt));
          continue;
        }

        throw apiError;
      } catch (error) {
        clearTimeout(timeout);

        if (error instanceof RevenueCatApiError) {
          throw error;
        }

        if (attempt < attempts && isNetworkRetryable(error)) {
          await delay(nextBackoffMs(null, attempt));
          continue;
        }

        throw error;
      }
    }

    throw new Error("Unreachable");
  }

  async listPage<T>(path: string, query?: Record<string, QueryValue>): Promise<RevenueCatList<T>> {
    return this.request<RevenueCatList<T>>("GET", path, { query });
  }

  async listAll<T>(path: string, query?: Record<string, QueryValue>): Promise<T[]> {
    const items: T[] = [];
    let nextPath: string | null = path;
    let nextQuery: Record<string, QueryValue> | undefined = query;

    while (nextPath) {
      const page: RevenueCatList<T> = await this.listPage<T>(nextPath, nextQuery);
      items.push(...page.items);
      nextPath = page.next_page ?? null;
      nextQuery = undefined;
    }

    return items;
  }

  async listProjects(limit = 50): Promise<RevenueCatProject[]> {
    return this.listAll<RevenueCatProject>("projects", { limit });
  }

  async listApps(limit = 50): Promise<RevenueCatApp[]> {
    return this.listAll<RevenueCatApp>(`projects/${encode(this.projectId)}/apps`, { limit });
  }

  async listProducts(params?: { appId?: string; limit?: number; all?: boolean }): Promise<RevenueCatProduct[]> {
    const query: Record<string, QueryValue> = {
      limit: params?.limit ?? 50,
      app_id: params?.appId
    };

    if (params?.all) {
      return this.listAll<RevenueCatProduct>(`projects/${encode(this.projectId)}/products`, query);
    }

    const firstPage = await this.listPage<RevenueCatProduct>(`projects/${encode(this.projectId)}/products`, query);
    return firstPage.items;
  }

  async createProduct(payload: {
    store_identifier: string;
    app_id: string;
    type: RevenueCatProduct["type"];
    display_name: string;
    title?: string;
    subscription?: {
      duration: string;
    };
  }): Promise<RevenueCatProduct> {
    return this.request<RevenueCatProduct>("POST", `projects/${encode(this.projectId)}/products`, {
      body: payload
    });
  }

  async deleteProduct(productId: string): Promise<void> {
    await this.request("DELETE", `projects/${encode(this.projectId)}/products/${encode(productId)}`);
  }

  async listOfferings(options?: { expand?: string[]; limit?: number }): Promise<RevenueCatOffering[]> {
    const query: Record<string, QueryValue> = {
      limit: options?.limit ?? 50,
      expand: options?.expand
    };

    return this.listAll<RevenueCatOffering>(`projects/${encode(this.projectId)}/offerings`, query);
  }

  async createOffering(payload: { lookup_key: string; display_name: string }): Promise<RevenueCatOffering> {
    return this.request<RevenueCatOffering>("POST", `projects/${encode(this.projectId)}/offerings`, {
      body: payload
    });
  }

  async updateOffering(offeringId: string, payload: { display_name?: string; is_current?: boolean }): Promise<RevenueCatOffering> {
    return this.request<RevenueCatOffering>("POST", `projects/${encode(this.projectId)}/offerings/${encode(offeringId)}`, {
      body: payload
    });
  }

  async listPackages(offeringId: string, options?: { expand?: string[]; limit?: number }): Promise<RevenueCatPackage[]> {
    const query: Record<string, QueryValue> = {
      limit: options?.limit ?? 50,
      expand: options?.expand
    };

    return this.listAll<RevenueCatPackage>(
      `projects/${encode(this.projectId)}/offerings/${encode(offeringId)}/packages`,
      query
    );
  }

  async createPackage(
    offeringId: string,
    payload: { lookup_key: string; display_name: string; position?: number }
  ): Promise<RevenueCatPackage> {
    return this.request<RevenueCatPackage>(
      "POST",
      `projects/${encode(this.projectId)}/offerings/${encode(offeringId)}/packages`,
      {
        body: payload
      }
    );
  }

  async updatePackage(packageId: string, payload: { display_name?: string; position?: number }): Promise<RevenueCatPackage> {
    return this.request<RevenueCatPackage>("POST", `projects/${encode(this.projectId)}/packages/${encode(packageId)}`, {
      body: payload
    });
  }

  async listPackageProducts(packageId: string, limit = 50): Promise<PackageProductAssociation[]> {
    return this.listAll<PackageProductAssociation>(
      `projects/${encode(this.projectId)}/packages/${encode(packageId)}/products`,
      { limit }
    );
  }

  async attachProductsToPackage(
    packageId: string,
    products: Array<{
      product_id: string;
      eligibility_criteria: string;
    }>
  ): Promise<void> {
    await this.request<RevenueCatPackage>(
      "POST",
      `projects/${encode(this.projectId)}/packages/${encode(packageId)}/actions/attach_products`,
      {
        body: {
          products
        }
      }
    );
  }

  async detachProductsFromPackage(packageId: string, productIds: string[]): Promise<void> {
    await this.request<RevenueCatPackage>(
      "POST",
      `projects/${encode(this.projectId)}/packages/${encode(packageId)}/actions/detach_products`,
      {
        body: {
          product_ids: productIds
        }
      }
    );
  }

  async listEntitlements(limit = 50): Promise<RevenueCatEntitlement[]> {
    return this.listAll<RevenueCatEntitlement>(`projects/${encode(this.projectId)}/entitlements`, { limit });
  }

  async listEntitlementProducts(entitlementId: string, limit = 50): Promise<RevenueCatProduct[]> {
    return this.listAll<RevenueCatProduct>(
      `projects/${encode(this.projectId)}/entitlements/${encode(entitlementId)}/products`,
      { limit }
    );
  }

  async attachProductsToEntitlement(entitlementId: string, productIds: string[]): Promise<void> {
    await this.request<RevenueCatEntitlement>(
      "POST",
      `projects/${encode(this.projectId)}/entitlements/${encode(entitlementId)}/actions/attach_products`,
      {
        body: {
          product_ids: productIds
        }
      }
    );
  }

  async detachProductsFromEntitlement(entitlementId: string, productIds: string[]): Promise<void> {
    await this.request<RevenueCatEntitlement>(
      "POST",
      `projects/${encode(this.projectId)}/entitlements/${encode(entitlementId)}/actions/detach_products`,
      {
        body: {
          product_ids: productIds
        }
      }
    );
  }

  async getCustomer(customerId: string): Promise<RevenueCatCustomer> {
    return this.request<RevenueCatCustomer>(
      "GET",
      `projects/${encode(this.projectId)}/customers/${encode(customerId)}`
    );
  }

  async listCustomerActiveEntitlements(customerId: string, limit = 50): Promise<RevenueCatActiveEntitlement[]> {
    return this.listAll<RevenueCatActiveEntitlement>(
      `projects/${encode(this.projectId)}/customers/${encode(customerId)}/active_entitlements`,
      { limit }
    );
  }

  async listCustomerSubscriptions(
    customerId: string,
    options?: {
      environment?: "production" | "sandbox";
      limit?: number;
    }
  ): Promise<RevenueCatSubscription[]> {
    return this.listAll<RevenueCatSubscription>(
      `projects/${encode(this.projectId)}/customers/${encode(customerId)}/subscriptions`,
      {
        environment: options?.environment,
        limit: options?.limit ?? 50
      }
    );
  }

  async listCustomerPurchases(
    customerId: string,
    options?: {
      environment?: "production" | "sandbox";
      limit?: number;
    }
  ): Promise<RevenueCatPurchase[]> {
    return this.listAll<RevenueCatPurchase>(
      `projects/${encode(this.projectId)}/customers/${encode(customerId)}/purchases`,
      {
        environment: options?.environment,
        limit: options?.limit ?? 50
      }
    );
  }

  async grantCustomerEntitlement(customerId: string, entitlementId: string, expiresAtMs: number): Promise<RevenueCatCustomer> {
    return this.request<RevenueCatCustomer>(
      "POST",
      `projects/${encode(this.projectId)}/customers/${encode(customerId)}/actions/grant_entitlement`,
      {
        body: {
          entitlement_id: entitlementId,
          expires_at: expiresAtMs
        }
      }
    );
  }

  async revokeCustomerEntitlement(customerId: string, entitlementId: string): Promise<RevenueCatCustomer> {
    return this.request<RevenueCatCustomer>(
      "POST",
      `projects/${encode(this.projectId)}/customers/${encode(customerId)}/actions/revoke_granted_entitlement`,
      {
        body: {
          entitlement_id: entitlementId
        }
      }
    );
  }

  private buildUrl(pathOrUrl: string, query?: Record<string, QueryValue>): string {
    let url: URL;

    if (/^https?:\/\//i.test(pathOrUrl)) {
      url = new URL(pathOrUrl);
    } else if (pathOrUrl.startsWith("/")) {
      // Generated OpenAPI paths are absolute ("/projects/..."), but the API is rooted at /v2.
      // Strip the leading slash so resolution stays under baseUrl (https://api.revenuecat.com/v2).
      url = new URL(pathOrUrl.replace(/^\/+/, ""), `${this.baseUrl}/`);
    } else {
      url = new URL(`${this.baseUrl}/${pathOrUrl.replace(/^\/+/, "")}`);
    }

    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null || value === "") {
          continue;
        }

        if (Array.isArray(value)) {
          for (const item of value) {
            url.searchParams.append(key, String(item));
          }
          continue;
        }

        url.searchParams.set(key, String(value));
      }
    }

    return url.toString();
  }

  private async toApiError(response: Response): Promise<RevenueCatApiError> {
    let parsed: RevenueCatErrorBody | null = null;

    try {
      const text = await response.text();
      if (text) {
        parsed = JSON.parse(text) as RevenueCatErrorBody;
      }
    } catch {
      parsed = null;
    }

    const type = parsed?.type ?? `http_${response.status}`;
    const message = parsed?.message ?? `RevenueCat request failed with status ${response.status}`;
    const retryable = parsed?.retryable ?? (response.status === 429 || response.status >= 500);
    const docUrl = parsed?.doc_url ?? null;
    const retryAfter = response.headers.get("Retry-After");
    const backoffMs =
      parsed?.backoff_ms ?? (retryAfter ? Number.parseInt(retryAfter, 10) * 1000 : Number.NaN);

    return new RevenueCatApiError(message, {
      status: response.status,
      code: type,
      retryable,
      docUrl,
      backoffMs: Number.isFinite(backoffMs) ? backoffMs : null
    });
  }
}

function shouldRetry(status: number, retryable: boolean): boolean {
  if (retryable) {
    return true;
  }

  return status === 429 || status >= 500;
}

function isNetworkRetryable(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return error.name === "AbortError" || error.name === "TypeError";
}

function nextBackoffMs(backoffFromApi: number | null, attempt: number): number {
  if (Number.isFinite(backoffFromApi) && backoffFromApi && backoffFromApi > 0) {
    return Math.min(backoffFromApi, 10_000);
  }

  const base = 250 * 2 ** (attempt - 1);
  const jitter = Math.floor(Math.random() * 150);
  return Math.min(base + jitter, 5000);
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
