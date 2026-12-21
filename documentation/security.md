# Upayog Security Architecture & Controls

## 1. Authentication & Session Security
- Passwords hashed with `bcryptjs` (cost factor 12; configurable via env for test speed if needed).
- Short-lived JWT Access Tokens (`15m` default) + rotating Refresh Tokens (`7d` default) stored as SHA-256 hashes in `Session` collection with reuse-detection revocation.
- Mobile OTP & Email verification challenges stored hashed (`SHA-256`) with expiry and attempt counters.
- Dedicated rate limiting on `/api/v1/auth/*` endpoints.

## 2. Multi-Tenant & RBAC Isolation
- **Zero Client Trust:** Every tenant-scoped request resolves `userId` from verified JWT and looks up active `BusinessMember` + `OrganizationMember` records in MongoDB.
- Every business-owned schema carries an indexed `businessId: ObjectId`.
- Granular Role-Based Access Control (Owner, Admin, Manager, Merchant, Accountant, Inventory Manager, Salesperson, Staff) + explicit per-member overrides.
- Super-Admin Portal guarded by a separate `isPlatformSuperAdmin` platform boundary isolated from tenant RBAC.

## 3. Financial & Regulatory Safeguards
- All monetary values computed and stored in **integer paise** (`1 INR = 100 paise`); client-submitted totals are ignored.
- Sensitive KYC identifiers (Gold Loan & Tenant Aadhaar/PAN/ID references) encrypted at rest using **AES-256-GCM** (`KYC_ENCRYPTION_KEY`).
- Medical regulated/prescription medicines enforce explicit prescription verification flags rather than generic inventory permissions.
- Payment webhooks verify cryptographic HMAC signatures and enforce `Idempotency-Key` uniqueness.
- Immutable `AuditLog` entries capture security, financial, role, and business-switch actions.
