# Upayog API Documentation (`/api/v1`)

- **Base URL (Local Dev):** `http://localhost:5000/api/v1`
- **Swagger UI:** `http://localhost:5000/api/v1/docs`
- **OpenAPI Spec JSON:** `http://localhost:5000/api/v1/openapi.json`

## Implemented Endpoint Groups

| Prefix | Module | Key Capabilities |
|---|---|---|
| `/health`, `/health/db` | Health | Liveness, MongoDB ping latency, replica-set transaction status |
| `/system/meta`, `/business-types` | System | Single source of truth for 11 business categories, roles, units, payment modes |
| `/auth` | Authentication | Register, login, OTP send/verify, forgot/reset password, refresh rotation, logout |
| `/users` | User Profile | `GET/PATCH /me`, change password, active sessions list & revoke |
| `/organizations` | Organizations | Create, list, inspect, update organizations |
| `/businesses` | Businesses | Create with dynamic config, list accessible, switch active business, update, archive |
| `/branches` | Branches | Multi-branch CRUD per business |
| `/roles`, `/permissions` | RBAC | Granular permission catalog, system & custom roles |
| `/employees` | Employees | Add/link employee logins, role/branch assignments, suspend/activate, activity logs |
| `/categories`, `/inventory`, `/stock` | Inventory | Categories, products, dynamic attributes, opening/adjustments, branch transfers, movement ledger, low-stock, expiry, valuation |
| `/customers`, `/suppliers` | Parties | Customer & supplier CRUD, search, ledgers |
| `/sales` | Sales & POS | Server-authoritative GST billing, Medical Rx check, PDF invoice, WhatsApp/Email share payload, returns, cancellations |
| `/purchases` | Purchases | Supplier purchase bills, auto stock-in, input tax records, purchase returns |
| `/payments` | Payments | Cash/UPI/Bank/Card settlements, gateway order adapter, HMAC-SHA256 webhook verification, refunds |
| `/accounting` | Accounting | Chart of accounts, strictly balanced journal entries, general ledger, trial balance, P&L, balance sheet, expenses |
| `/gst` | GST | Output vs Input tax summary, HSN summary, CSV & Excel exports |
| `/jewellery` | Jewellery | Gold/Silver daily rates, per-gram + wastage + making charges + 3% GST valuation, public catalogue links |
| `/gold-loans` | Gold Loans | Encrypted Aadhaar/PAN KYC, pledged gold items, monthly interest, repayments, pledged item release |
| `/rental` | Rental | Assets (houses/shops/land/vehicles/equipment), tenants, agreements, rent schedules, partial/online rent pay, PDF, renewals/termination, maintenance |
| `/reports` | Reports | Dashboard KPIs, daily sales trend, payment breakdown, CSV/XLSX/PDF exports |
| `/notifications` | Notifications | In-app notifications, Socket.IO real-time events, reminder scan |
| `/subscriptions` | SaaS Billing | Free/Basic/Professional/Enterprise plans, org quota usage, plan upgrades |
| `/admin` | Super-Admin | Isolated platform admin portal (users, orgs, businesses, plans, revenue, audit logs) |
| `/attachments` | Storage | Multipart upload validation + integration readiness diagnostics |
