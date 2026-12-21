# Database Design & Entity-Relationship Diagram

## 1. Core Database Conventions

- **Engine:** MongoDB 8.x + Mongoose 8.x ODM (Replica Set required for transactions).
- **Identifiers:** MongoDB `ObjectId` primary keys (`_id`) and foreign references.
- **Tenant Scoping:** Every business-scoped collection contains `businessId` (indexed, compound-indexed with primary query filters such as `{ businessId: 1, createdAt: -1 }`).
- **Soft Deletes:** Operational entities (`Product`, `Customer`, `Supplier`, `Branch`, `RentalAsset`, `JewelleryItem`, etc.) use `isDeleted: Boolean` and `deletedAt: Date` instead of destructive hard deletes.
- **Financial Storage:** Integer paise (`Number` safe up to ~90 trillion paise / ₹900 billion, or `Decimal128` where arbitrary precision is needed). Never JS floating-point arithmetic.
- **Immutable Records:** `StockMovement`, `Payment`, `LoanPayment`, `RentPayment`, `AuditLog`, and accounting ledger entries are strictly append-only.

---

## 2. Full 32-Collection Schema Inventory

### Identity & Multi-Tenancy
1. `User` — Global user credentials, mobile/email verification flags, profile metadata, active refresh token sessions.
2. `Organization` — Top-level SaaS account / billing entity owned by a user.
3. `OrganizationMember` — Maps `User` ↔ `Organization` with org-level role (`ORG_OWNER`, `ORG_ADMIN`, `ORG_BILLING`, `ORG_MEMBER`).
4. `Business` — Individual shop/enterprise under an organization (`businessType`, `name`, `gstin`, address, logo, status).
5. `BusinessMember` — Maps `User` ↔ `Business` with assigned `roleId`, optional `branchIds`, custom permission overrides, and merchant/salesperson flags.
6. `BusinessConfiguration` — Single business settings: financial year, invoice numbering prefix/sequence, GST state/registration type, industry-specific toggles, enabled modules.
7. `Branch` — Storefronts, warehouses, or regional offices belonging to a `Business`.
8. `Role` — System-seeded & custom business roles (`Business Owner`, `Administrator`, `Manager`, `Merchant`, `Accountant`, `Inventory Manager`, `Staff`).
9. `Permission` — Canonical permission keys (`inventory:write`, `sales:create`, `sales:discount`, `gold_loan:approve`, `rental:terminate`, `reports:export`, etc.).

### Core Inventory, Parties & Transactions
10. `Category` — Hierarchical product categories per `Business`.
11. `Product` — Goods/SKUs with barcode, HSN/SAC, unit (`piece`, `kg`, `g`, `m`, `l`, `box`, `packet`, `roll`, custom), GST rate, purchase/wholesale/retail prices, min stock threshold, industry attributes (`size`, `color`, `batchNo`, `expiryDate`, `imei`, etc.).
12. `StockBalance` — Current on-hand & reserved stock per `(businessId, branchId, productId)` with unique compound index.
13. `StockMovement` — Immutable stock ledger (`OPENING`, `PURCHASE`, `SALE`, `RETURN_IN`, `RETURN_OUT`, `ADJUSTMENT`, `TRANSFER_IN`, `TRANSFER_OUT`).
14. `Customer` — Retail/wholesale/loan/rental customers with GSTIN, customer type, credit limit, cached balance verified by ledger.
15. `Supplier` — Vendors with GSTIN, bank details, and payable ledger summary.
16. `Sale` — GST invoice header with immutable business & customer snapshots, subtotal, discounts, CGST/SGST/IGST breakdown, grand total, paid/due amounts, status (`DRAFT`, `ISSUED`, `PARTIAL`, `PAID`, `CANCELLED`).
17. `SaleItem` — Line items referencing `Sale` & `Product` (plus embedded snapshot on `Sale` for rapid PDF rendering & normalized analytics queries).
18. `Purchase` — Supplier purchase bill header, input GST summary, payment status.
19. `PurchaseItem` — Line items referencing `Purchase` & `Product`.
20. `Payment` — Unified payment transactions across `SALE`, `PURCHASE`, `REFUND`, `CREDIT_NOTE`, `DEBIT_NOTE`, supporting `CASH`, `UPI`, `BANK_TRANSFER`, `CARD`, `GATEWAY`, `CREDIT` with idempotency key & gateway metadata.

### Specialized Industry Modules (Jewellery, Gold Loans, Rentals)
21. `JewelleryItem` — Specialized stock (`metalType`: gold/silver/platinum, `purity`: 18K/22K/24K, `carat`, `grossWeightMg`, `netWeightMg`, `stoneWeightMg`, `makingChargeType/Value`, `wastageBps`, `huid`, photos).
22. `GoldLoan` — Unique loan ID, customer KYC snapshot, sanctioned principal, monthly interest rate (bps), start/maturity dates, status (`ACTIVE`, `OVERDUE`, `CLOSED`, `DEFAULTED`), outstanding principal & accrued interest.
23. `PledgedItem` — Individual gold ornaments pledged under a `GoldLoan`, with photographs, purity, gross/net weight, valuation, and release status.
24. `LoanPayment` — Immutable repayment ledger (`INTEREST`, `PRINCIPAL`, `FULL_SETTLEMENT`, `PENALTY`) for `GoldLoan`.
25. `RentalAsset` — Properties (`HOUSE`, `SHOP`, `COMMERCIAL`, `LAND`) and movable assets (`VEHICLE`, `MACHINERY`, `EQUIPMENT`, `OTHER`) with photos, registration/address metadata, and occupancy status.
26. `RentalAgreement` — Links `RentalAsset` + tenant (`Customer`/tenant details), security deposit, monthly/custom rent amount, due day, start/end dates, status (`ACTIVE`, `EXPIRED`, `TERMINATED`, `RENEWED`), uploaded agreement attachments.
27. `RentSchedule` — Generated billing periods (`dueDate`, `amountDuePaise`, `amountPaidPaise`, `lateFeePaise`, `status`).
28. `RentPayment` — Immutable rent payment receipts & gateway transaction links tied to `RentalAgreement` and `RentSchedule`.

### Platform Operations, Notifications & SaaS Governance
29. `Subscription` — Organization SaaS plan (`FREE`, `BASIC`, `PROFESSIONAL`, `ENTERPRISE`), billing cycle (`MONTHLY`, `YEARLY`), quotas (businesses, employees, storage), status, renewal/expiry dates, gateway history.
30. `Notification` — In-app, email, WhatsApp, and SMS alert log & queue status (low stock, payment/rent/gold loan reminders, invoices, subscription events).
31. `AuditLog` — Immutable security and business audit events.
32. `Attachment` — S3 / storage object registry (`key`, `bucket`, `mimeType`, `sizeBytes`, `entityType`, `entityId`, `uploadedBy`).

---

## 3. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    User ||--o{ OrganizationMember : belongs_to
    Organization ||--o{ OrganizationMember : has_members
    Organization ||--|| Subscription : subscribes
    Organization ||--o{ Business : owns

    Business ||--|| BusinessConfiguration : configured_by
    Business ||--o{ Branch : operates
    Business ||--o{ Role : defines
    Role ||--o{ Permission : grants
    Business ||--o{ BusinessMember : employs
    User ||--o{ BusinessMember : works_in
    Branch ||--o{ BusinessMember : scopes

    Business ||--o{ Category : organizes
    Category ||--o{ Product : classifies
    Product ||--o{ StockBalance : tracked_in
    Branch ||--o{ StockBalance : holds
    Product ||--o{ StockMovement : records_ledger

    Business ||--o{ Customer : serves
    Business ||--o{ Supplier : buys_from
    Business ||--o{ Sale : issues
    Customer ||--o{ Sale : purchases
    Sale ||--|{ SaleItem : contains
    Business ||--o{ Purchase : records
    Supplier ||--o{ Purchase : supplies
    Purchase ||--|{ PurchaseItem : contains
    Business ||--o{ Payment : settles

    Business ||--o{ JewelleryItem : stocks
    Business ||--o{ GoldLoan : issues
    Customer ||--o{ GoldLoan : borrows
    GoldLoan ||--|{ PledgedItem : secured_by
    GoldLoan ||--o{ LoanPayment : repaid_via

    Business ||--o{ RentalAsset : manages
    RentalAsset ||--o{ RentalAgreement : leased_under
    Customer ||--o{ RentalAgreement : rents
    RentalAgreement ||--|{ RentSchedule : schedules
    RentalAgreement ||--o{ RentPayment : collects

    Business ||--o{ Notification : emits
    Business ||--o{ AuditLog : audits
    Business ||--o{ Attachment : stores
```

---

## 4. Index Strategy Summary

- **Uniqueness Indexes:**
  - `User`: `{ email: 1 }`, `{ mobile: 1 }`
  - `OrganizationMember`: `{ organizationId: 1, userId: 1 }`
  - `BusinessMember`: `{ businessId: 1, userId: 1 }`
  - `Product`: `{ businessId: 1, sku: 1 }`, `{ businessId: 1, barcode: 1 }` (sparse)
  - `StockBalance`: `{ businessId: 1, branchId: 1, productId: 1 }`
  - `Sale`: `{ businessId: 1, invoiceNumber: 1 }`
  - `GoldLoan`: `{ businessId: 1, loanNumber: 1 }`
  - `Payment`: `{ businessId: 1, idempotencyKey: 1 }` (sparse)
- **Operational Query Indexes:**
  - `{ businessId: 1, isDeleted: 1, createdAt: -1 }` across transactional and master collections
  - `{ businessId: 1, status: 1, dueDate: 1 }` on `RentSchedule`, `GoldLoan`, `Sale`, `Purchase` for scheduled reminder jobs
  - Text/prefix indexes on `Product.name`, `Customer.name`, `Customer.mobile`, `Supplier.name` for sub-50ms billing lookup
