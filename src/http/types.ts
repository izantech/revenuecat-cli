export type RevenueCatList<T> = {
  object: "list";
  items: T[];
  next_page?: string | null;
  url: string;
};

export type RevenueCatErrorBody = {
  object?: "error";
  type?: string;
  message?: string;
  retryable?: boolean;
  doc_url?: string;
  backoff_ms?: number;
  param?: string;
};

export type RevenueCatProject = {
  object: "project";
  id: string;
  name: string;
  created_at: number;
};

export type RevenueCatApp = {
  object: "app";
  id: string;
  name: string;
  type:
    | "amazon"
    | "app_store"
    | "mac_app_store"
    | "play_store"
    | "stripe"
    | "rc_billing"
    | "roku"
    | "paddle"
    | "test_store";
  project_id: string;
  created_at: number;
};

export type RevenueCatProduct = {
  object: "product";
  id: string;
  store_identifier: string;
  type: "subscription" | "one_time" | "consumable" | "non_consumable" | "non_renewing_subscription";
  display_name: string | null;
  app_id: string;
  created_at: number;
  subscription?: {
    duration?: string | null;
    grace_period_duration?: string | null;
    trial_duration?: string | null;
  } | null;
};

export type RevenueCatOffering = {
  object: "offering";
  id: string;
  lookup_key: string;
  display_name: string;
  is_current: boolean;
  created_at: number;
  packages?: RevenueCatList<RevenueCatPackage> | null;
};

export type RevenueCatPackage = {
  object: "package";
  id: string;
  lookup_key: string;
  display_name: string;
  position: number | null;
  created_at: number;
};

export type PackageProductAssociation = {
  product: RevenueCatProduct;
  eligibility_criteria: string;
};

export type RevenueCatEntitlement = {
  object: "entitlement";
  id: string;
  lookup_key: string;
  display_name: string;
  created_at: number;
};

export type RevenueCatCustomer = {
  object: "customer";
  id: string;
  created_at?: number;
  attributes?: unknown;
};

export type RevenueCatSubscription = {
  object: "subscription";
  id: string;
  product_id: string | null;
  gives_access: boolean;
  status: string;
  management_url: string | null;
  environment: "sandbox" | "production" | "unknown";
  store: string;
  current_period_ends_at: number | null;
};

export type RevenueCatPurchase = {
  object: "purchase";
  id: string;
  product_id: string;
  status: string;
  environment: "sandbox" | "production" | "unknown";
  purchased_at: number;
};

export type RevenueCatActiveEntitlement = {
  object?: string;
  id?: string;
  entitlement_id?: string;
  lookup_key?: string;
  display_name?: string;
  product_id?: string;
  expires_at?: number | null;
  expires_date?: number | null;
  ends_at?: number | null;
  [key: string]: unknown;
};
