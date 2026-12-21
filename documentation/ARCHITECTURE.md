# Unified Business Management SaaS Platform — System Architecture

## 1. Architectural Style & Core Principles

The **Unified Business Management Platform** is designed as a **multi-tenant modular monolithic SaaS** built on the MERN stack with strict TypeScript (`strict: true`) across both `client/` and `server/`.

### Why a Modular Monolith (No Microservices / Kubernetes Initially)
- Preserves atomic **ACID transactions across Inventory, Sales, Purchases, Accounting Ledger, Gold Loans, and Rental Payments** within a single MongoDB replica-set transaction boundary.
- Eliminates distributed network hops, duplicated auth/tenant context propagation, and operational overhead during rapid module delivery.
- Enforces clean domain boundaries inside `server/src/modules/<module>/` (`model`, `controller`, `service`, `routes`, `validation`, `tests`) so individual modules remain cohesive and maintainable.

---

## 2. Multi-Tenant Hierarchy & Tenant Isolation Model

```
User (Global Identity)
  └── OrganizationMember (Role at Org level)
        └── Organization (Billing/Subscription Boundary)
              ├── Business 1 (e.g., ABC Textile — TEXTILE)
              │     ├── Branches
              │     ├── BusinessMember (Role + Branch Scope + Granular Permissions)
              │     ├── BusinessConfiguration (Single Source of Truth)
              │     ├── Inventory, StockBalances, StockMovements
              │     ├── Customers, Suppliers, Sales, Purchases, Payments
              │     └── Accounting Ledger & Audit Logs
              ├── Business 2 (e.g., ABC Jewellery — JEWELLERY)
              └── Business 3 (e.g., ABC Properties — RENTAL)
```

### Mandatory Security Invariants
1. **Zero Client Trust for Tenant Scope:** Never rely solely on a `businessId` header/param from the frontend. Middleware resolves authenticated `userId` from JWT, checks active `BusinessMember` (and `OrganizationMember`) records in MongoDB, and attaches verified `tenantContext` (`userId`, `organizationId`, `businessId`, `branchIds`, `role`, `permissions`).
2. **Row-Level Tenant Isolation:** Every business-scoped collection includes an indexed `businessId: ObjectId` field. Service and repository queries always include `{ businessId, isDeleted: { $ne: true } }`.
3. **Cross-Tenant Leakage Prevention:** Automated integration tests verify that users authenticated for Business A receive `403 Forbidden` or `404 Not Found` when attempting to read or mutate Business B resources.
4. **Immutable Audit Trail:** Every security-sensitive and financial mutation emits an `AuditLog` record containing `actorUserId`, `organizationId`, `businessId`, `action`, `resourceType`, `resourceId`, `before`, `after`, `ipAddress`, and `requestId`.

---

## 3. Single Source of Truth for Business Categories & Modules

The backend exposes a canonical catalog (`BUSINESS_CATEGORIES`) covering all 11 supported categories:

| Code | Display Name | Specialized Capabilities Enabled by Default |
|---|---|---|
| `TEXTILE` | Textile & Clothing | Variants (size/color/fabric), roll/meter/piece units, wholesale + retail pricing |
| `GROCERY` | Grocery & Kirana | Weight/volume units (kg, g, l, packet), batch/expiry tracking, fast POS billing |
| `HARDWARE` | Hardware Store | Multi-unit conversions (piece, box, kg, meter), bulk contractor billing |
| `ELECTRICAL` | Electrical Shop | Brand/model specs, warranty serial tracking, GST HSN billing |
| `MOBILE` | Mobile & Accessories | IMEI/serial tracking, repair/accessory bundles, warranty notes |
| `MEDICAL` | Medical / Pharmacy | Batch number, expiry alerts, schedule drug flags, GST HSN tax slabs |
| `JEWELLERY` | Jewellery Shop | Gold/silver purity (18K/22K/24K), gross/net/stone weight, wastage, making charges, daily metal rates, catalogue sharing |
| `WHOLESALE` | Wholesale Distributor | Multi-tier pricing, merchant/salesperson tracking, credit limits, dispatch bills |
| `GOLD_LOAN` | Gold Loan Business | Customer KYC, pledged item photos, purity/weight valuation, monthly interest schedules, principal/interest receipts |
| `RENTAL` | Rental Management | Houses, shops, commercial, land, vehicles, machinery, equipment; deposits, recurring rent schedules, late fees, online rent checkout |
| `OTHER` | Custom Business | Configurable modules, custom units, and extensible fields |

---

## 4. Financial Precision & Transaction Integrity

1. **No Floating-Point Money Math:** All monetary values (prices, discounts, CGST/SGST/IGST amounts, loan principals, interest, rent, security deposits, payments, ledger debits/credits) are stored and computed in **integer paise** (`1 INR = 100 paise`) or Mongoose `Decimal128` at storage boundaries, avoiding IEEE-754 floating-point rounding drift.
2. **Weights & Rates:** Jewellery weights (`grossWeightMg`, `netWeightMg`, `stoneWeightMg`) are stored in **integer milligrams** (`1 gram = 1000 mg`) and purity/wastage/tax rates in **basis points** (`1% = 100 bps`).
3. **Server-Authoritative Calculations:** The backend ignores client-submitted line totals, tax totals, and grand totals; it recalculates everything from authoritative DB product rates, tax slabs, and validated discounts inside the transaction.
4. **Invoice Snapshots & Immutability:** `Sale` and `Purchase` documents store immutable snapshots of customer/supplier details, business GSTIN/address, HSN codes, unit prices, and tax breakdowns at invoice issuance time. Financial transactions (`Payment`, `LoanPayment`, `RentPayment`, ledger entries) are append-only; corrections use reversals, credit notes, or debit notes.
5. **MongoDB Transactions:** Multi-document operations (e.g., creating a `Sale` + decrementing `StockBalance` + appending `StockMovement` + recording `Payment` + writing accounting entries) execute inside `mongoose.startSession()` + `session.withTransaction(...)`.
   - **Important Deployment Note:** MongoDB multi-document ACID transactions require a **replica-set** deployment (provided in `docker-compose.yml` via `--replSet rs0` and natively in MongoDB Atlas). The `/api/v1/health` endpoint reports whether the connected MongoDB topology supports transactions (`replicaSet` vs `standalone`).

---

## 5. External Integrations (Adapter Pattern)

External services are abstracted behind clean TypeScript adapter interfaces under `server/src/integrations/`:

- **Storage Adapter (`StorageAdapter`)**: AWS S3 implementation (production) + explicitly configured local disk fallback for dev/test when AWS credentials are absent.
- **Notification Adapters (`EmailAdapter`, `WhatsAppAdapter`, `SmsOtpAdapter`)**: Clean provider interfaces (`Nodemailer/SES`, `WhatsApp Cloud API / Twilio`, `MSG91 / Twilio`). Unconfigured adapters return structured `CONFIG_MISSING` diagnostics rather than pretending messages were delivered in production.
- **Payment Gateway Adapter (`PaymentGatewayAdapter`)**: Razorpay / Stripe style interface with signature verification, webhook idempotency keys, and order/payment state reconciliation.
- **GST / E-Invoice Adapter (`GstProviderAdapter`)**: Prepares GSTR-1 / GSTR-3B / HSN summaries and abstracts authorized GSP / NIC e-Invoice API calls. Clearly marks compliance exports vs authorized live filing.

---

## 6. High-Level Request Flow

```
React (Vite + TS + TanStack Query + Axios)
   │  HTTPS + Bearer JWT + X-Business-Id + X-Request-Id
   ▼
Express API (/api/v1)
   ├── RequestId + Helmet + CORS + Compression + Morgan Logger
   ├── Zod Request Validation Middleware
   ├── Auth Middleware (JWT verify + active user/session check)
   ├── Tenant Scope Middleware (verify BusinessMember + Role + Permission)
   ├── Subscription Feature & Quota Guard
   ├── Controller -> Service -> Mongoose Models (inside Replica-Set Tx when mutating state)
   └── Centralized Error Handler + Standardized JSON Response Envelope
```

### Standardized API Response Envelope

```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100
  },
  "requestId": "uuid-v4",
  "timestamp": "2026-12-20T00:00:00.000Z"
}
```

Error responses use:

```json
{
  "success": false,
  "message": "Validation failed",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": []
  },
  "requestId": "uuid-v4",
  "timestamp": "2026-12-20T00:00:00.000Z"
}
```

---

## 7. AWS Production Deployment Blueprint (Phase 11)

- **Frontend:** Vite static build hosted on **AWS Amplify** (or S3 + CloudFront) with ACM SSL and Route 53 DNS.
- **Backend:** Containerized Node.js/Express TypeScript app running on **AWS ECS Fargate** (or **AWS App Runner**), auto-scaled behind ALB with ACM SSL.
- **Database:** **MongoDB Atlas** (M10+ replica set cluster with automated continuous backups & point-in-time recovery).
- **Cache & Queues:** Redis (ElastiCache / managed Redis) + **BullMQ** for scheduled rent/loan/low-stock reminders, PDF generation, and notification retries.
- **Object Storage:** **AWS S3** with presigned URLs for product photos, pledged gold KYC photos, rental asset images, agreement documents, and generated PDF invoices.
- **Security & Observability:** **AWS Secrets Manager** for runtime secrets, **AWS CloudWatch** logs/metrics/alarms, GitHub Actions CI/CD pipelines.
