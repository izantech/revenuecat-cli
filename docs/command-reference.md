# Command Reference (Generated)

Source spec: `plugin-redoc-0.yaml`
Spec hash: `8cbf10a269dd7c25b18c53b7a955bf49982b2b78fd5b2441a7ff6106d1f49709`

| Operation ID | Command | Method | Path | Tag |
| --- | --- | --- | --- | --- |
| `assign-customer-offering` | `customers assign-offering` | `POST` | `/projects/{project_id}/customers/{customer_id}/actions/assign_offering` | Customer |
| `attach-products-to-entitlement` | `entitlements attach-products` | `POST` | `/projects/{project_id}/entitlements/{entitlement_id}/actions/attach_products` | Entitlement |
| `attach-products-to-package` | `packages attach-products` | `POST` | `/projects/{project_id}/packages/{package_id}/actions/attach_products` | Package |
| `cancel-subscription` | `subscriptions cancel` | `POST` | `/projects/{project_id}/subscriptions/{subscription_id}/actions/cancel` | Subscription |
| `create-app` | `apps create` | `POST` | `/projects/{project_id}/apps` | App |
| `create-customer` | `customers create` | `POST` | `/projects/{project_id}/customers` | Customer |
| `create-entitlement` | `entitlements create` | `POST` | `/projects/{project_id}/entitlements` | Entitlement |
| `create-offering` | `offerings create` | `POST` | `/projects/{project_id}/offerings` | Offering |
| `create-packages` | `packages create` | `POST` | `/projects/{project_id}/offerings/{offering_id}/packages` | Package |
| `create-paywall` | `paywalls create` | `POST` | `/projects/{project_id}/paywalls` | Paywall |
| `create-product` | `products create` | `POST` | `/projects/{project_id}/products` | Product |
| `create-product-in-store` | `products create-in-store` | `POST` | `/projects/{project_id}/products/{product_id}/create_in_store` | Product |
| `create-project` | `projects create` | `POST` | `/projects` | Project |
| `create-virtual-currencies-transaction` | `virtual-currencies create-transaction` | `POST` | `/projects/{project_id}/customers/{customer_id}/virtual_currencies/transactions` | Customer |
| `create-virtual-currency` | `virtual-currencies create` | `POST` | `/projects/{project_id}/virtual_currencies` | Virtual Currency |
| `create-webhook-integration` | `integrations webhooks create` | `POST` | `/projects/{project_id}/integrations/webhooks` | Integration |
| `delete-app` | `apps delete` | `DELETE` | `/projects/{project_id}/apps/{app_id}` | App |
| `delete-customer` | `customers delete` | `DELETE` | `/projects/{project_id}/customers/{customer_id}` | Customer |
| `delete-entitlement` | `entitlements delete` | `DELETE` | `/projects/{project_id}/entitlements/{entitlement_id}` | Entitlement |
| `delete-offering` | `offerings delete` | `DELETE` | `/projects/{project_id}/offerings/{offering_id}` | Offering |
| `delete-package-from-offering` | `packages delete` | `DELETE` | `/projects/{project_id}/packages/{package_id}` | Package |
| `delete-product` | `products delete` | `DELETE` | `/projects/{project_id}/products/{product_id}` | Product |
| `delete-virtual-currency` | `virtual-currencies delete` | `DELETE` | `/projects/{project_id}/virtual_currencies/{virtual_currency_code}` | Virtual Currency |
| `delete-webhook-integration` | `integrations webhooks delete` | `DELETE` | `/projects/{project_id}/integrations/webhooks/{webhook_integration_id}` | Integration |
| `detach-products-from-entitlement` | `entitlements detach-products` | `POST` | `/projects/{project_id}/entitlements/{entitlement_id}/actions/detach_products` | Entitlement |
| `detach-products-from-package` | `packages detach-products` | `POST` | `/projects/{project_id}/packages/{package_id}/actions/detach_products` | Package |
| `get-app` | `apps get` | `GET` | `/projects/{project_id}/apps/{app_id}` | App |
| `get-app-storekit-config` | `apps storekit-config` | `GET` | `/projects/{project_id}/apps/{app_id}/store_kit_config` | App |
| `get-authorized-subscription-management-url` | `subscriptions management-url` | `GET` | `/projects/{project_id}/subscriptions/{subscription_id}/authenticated_management_url` | Subscription |
| `get-chart-data` | `charts data` | `GET` | `/projects/{project_id}/charts/{chart_name}` | Charts & Metrics |
| `get-chart-options` | `charts options` | `GET` | `/projects/{project_id}/charts/{chart_name}/options` | Charts & Metrics |
| `get-customer` | `customers get` | `GET` | `/projects/{project_id}/customers/{customer_id}` | Customer |
| `get-entitlement` | `entitlements get` | `GET` | `/projects/{project_id}/entitlements/{entitlement_id}` | Entitlement |
| `get-invoice` | `invoices get` | `GET` | `/projects/{project_id}/customers/{customer_id}/invoices/{invoice_id}/file` | Invoice |
| `get-offering` | `offerings get` | `GET` | `/projects/{project_id}/offerings/{offering_id}` | Offering |
| `get-overview-metrics` | `metrics overview` | `GET` | `/projects/{project_id}/metrics/overview` | Charts & Metrics |
| `get-package` | `packages get` | `GET` | `/projects/{project_id}/packages/{package_id}` | Package |
| `get-play-store-or-app-store-subscription-transactions` | `subscriptions transactions` | `GET` | `/projects/{project_id}/subscriptions/{subscription_id}/transactions` | Subscription |
| `get-product` | `products get` | `GET` | `/projects/{project_id}/products/{product_id}` | Product |
| `get-products-from-entitlement` | `entitlements products` | `GET` | `/projects/{project_id}/entitlements/{entitlement_id}/products` | Entitlement |
| `get-products-from-package` | `packages products` | `GET` | `/projects/{project_id}/packages/{package_id}/products` | Package |
| `get-purchase` | `purchases get` | `GET` | `/projects/{project_id}/purchases/{purchase_id}` | Purchase |
| `get-subscription` | `subscriptions get` | `GET` | `/projects/{project_id}/subscriptions/{subscription_id}` | Subscription |
| `get-virtual-currency` | `virtual-currencies get` | `GET` | `/projects/{project_id}/virtual_currencies/{virtual_currency_code}` | Virtual Currency |
| `get-webhook-integration` | `integrations webhooks get` | `GET` | `/projects/{project_id}/integrations/webhooks/{webhook_integration_id}` | Integration |
| `grant-customer-entitlement` | `customers grant-entitlement` | `POST` | `/projects/{project_id}/customers/{customer_id}/actions/grant_entitlement` | Customer |
| `list-app-public-api-keys` | `apps public-api-keys` | `GET` | `/projects/{project_id}/apps/{app_id}/public_api_keys` | App |
| `list-apps` | `apps list` | `GET` | `/projects/{project_id}/apps` | App |
| `list-collaborators` | `collaborators list` | `GET` | `/projects/{project_id}/collaborators` | Collaborator |
| `list-customer-active-entitlements` | `customers active-entitlements` | `GET` | `/projects/{project_id}/customers/{customer_id}/active_entitlements` | Customer |
| `list-customer-aliases` | `customers aliases` | `GET` | `/projects/{project_id}/customers/{customer_id}/aliases` | Customer |
| `list-customer-attributes` | `customers attributes` | `GET` | `/projects/{project_id}/customers/{customer_id}/attributes` | Customer |
| `list-customer-invoices` | `invoices list` | `GET` | `/projects/{project_id}/customers/{customer_id}/invoices` | Invoice |
| `list-customers` | `customers list` | `GET` | `/projects/{project_id}/customers` | Customer |
| `list-entitlements` | `entitlements list` | `GET` | `/projects/{project_id}/entitlements` | Entitlement |
| `list-offerings` | `offerings list` | `GET` | `/projects/{project_id}/offerings` | Offering |
| `list-packages` | `packages list` | `GET` | `/projects/{project_id}/offerings/{offering_id}/packages` | Package |
| `list-products` | `products list` | `GET` | `/projects/{project_id}/products` | Product |
| `list-projects` | `projects list` | `GET` | `/projects` | Project |
| `list-purchase-entitlements` | `purchases entitlements` | `GET` | `/projects/{project_id}/purchases/{purchase_id}/entitlements` | Purchase |
| `list-purchases` | `purchases list` | `GET` | `/projects/{project_id}/customers/{customer_id}/purchases` | Customer |
| `list-subscription-entitlements` | `subscriptions entitlements` | `GET` | `/projects/{project_id}/subscriptions/{subscription_id}/entitlements` | Subscription |
| `list-subscriptions` | `subscriptions list` | `GET` | `/projects/{project_id}/customers/{customer_id}/subscriptions` | Customer |
| `list-virtual-currencies` | `virtual-currencies list` | `GET` | `/projects/{project_id}/virtual_currencies` | Virtual Currency |
| `list-virtual-currencies-balances` | `virtual-currencies balances` | `GET` | `/projects/{project_id}/customers/{customer_id}/virtual_currencies` | Customer |
| `list-webhook-integrations` | `integrations webhooks list` | `GET` | `/projects/{project_id}/integrations/webhooks` | Integration |
| `refund-play-store-subscription-transaction` | `subscriptions transactions-refund` | `POST` | `/projects/{project_id}/subscriptions/{subscription_id}/transactions/{transaction_id}/actions/refund` | Subscription |
| `refund-purchase` | `purchases refund` | `POST` | `/projects/{project_id}/purchases/{purchase_id}/actions/refund` | Purchase |
| `refund-subscription` | `subscriptions refund` | `POST` | `/projects/{project_id}/subscriptions/{subscription_id}/actions/refund` | Subscription |
| `revoke-customer-granted-entitlement` | `customers revoke-entitlement` | `POST` | `/projects/{project_id}/customers/{customer_id}/actions/revoke_granted_entitlement` | Customer |
| `search-purchases` | `purchases search` | `GET` | `/projects/{project_id}/purchases` | Purchase |
| `search-subscriptions` | `subscriptions search` | `GET` | `/projects/{project_id}/subscriptions` | Subscription |
| `set-customer-attributes` | `customers set-attributes` | `POST` | `/projects/{project_id}/customers/{customer_id}/attributes` | Customer |
| `transfer-customer-data` | `customers transfer` | `POST` | `/projects/{project_id}/customers/{customer_id}/actions/transfer` | Customer |
| `update-app` | `apps update` | `POST` | `/projects/{project_id}/apps/{app_id}` | App |
| `update-entitlement` | `entitlements update` | `POST` | `/projects/{project_id}/entitlements/{entitlement_id}` | Entitlement |
| `update-offering` | `offerings update` | `POST` | `/projects/{project_id}/offerings/{offering_id}` | Offering |
| `update-package` | `packages update` | `POST` | `/projects/{project_id}/packages/{package_id}` | Package |
| `update-virtual-currencies-balance` | `virtual-currencies update-balance` | `POST` | `/projects/{project_id}/customers/{customer_id}/virtual_currencies/update_balance` | Customer |
| `update-virtual-currency` | `virtual-currencies update` | `POST` | `/projects/{project_id}/virtual_currencies/{virtual_currency_code}` | Virtual Currency |
| `update-webhook-integration` | `integrations webhooks update` | `POST` | `/projects/{project_id}/integrations/webhooks/{webhook_integration_id}` | Integration |
