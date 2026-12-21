# Upayog — Unified Business Management SaaS Platform

A production-oriented, multi-tenant MERN + TypeScript SaaS platform enabling business owners to manage multiple enterprises—**Textile, Grocery, Hardware, Electrical, Mobile, Medical, Jewellery, Wholesale, Gold Loans, Rental Properties/Equipment, and Custom Businesses**—from a single account with strict tenant data isolation.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, Axios, TanStack Query, React Hook Form, Zod, Lucide React
- **Backend:** Node.js, Express, TypeScript, Mongoose ODM, Zod, Swagger/OpenAPI, Jest & Supertest
- **Database & Infrastructure:** MongoDB 8 (Replica Set for ACID transactions), Redis & BullMQ (background jobs), AWS S3 (attachments), Docker & AWS (ECS Fargate / App Runner, Amplify, Atlas)

## Repository Layout

```text
Upayog/
├── client/           # React + Vite + TypeScript frontend
├── server/           # Express + TypeScript + Mongoose modular monolith backend
├── documentation/    # Architecture, Database ER diagram, OpenAPI & Roadmap
├── infrastructure/   # Docker & AWS deployment manifests (Phase 11)
├── docker-compose.yml
└── README.md
```

## Documentation

- [System Architecture](documentation/ARCHITECTURE.md)
- [Database ER Diagram & 32-Collection Schema Design](documentation/DATABASE_ER_DIAGRAM.md)
- [API Documentation](documentation/API_DOCUMENTATION.md)
- [OpenAPI 3.0 Spec](documentation/openapi.yaml)
- [Security Architecture](documentation/security.md)
- [AWS Deployment Guide](documentation/deployment.md)
- [Development Roadmap](documentation/ROADMAP.md)

## Quick Start (Local Development — Phase 1)

### Prerequisites
- Node.js >= 20
- MongoDB 8.x (Local standalone for basic connectivity, or Replica Set via `docker compose up -d` for ACID transaction testing)

### 1. Configure Environment Variables
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### 2. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 3. Start Backend & Frontend
```bash
# Terminal 1 (Backend on http://localhost:5000)
cd server && npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd client && npm run dev
```

### 4. Verify Endpoints
- Frontend App: `http://localhost:5173`
- Backend Health: `http://localhost:5000/api/v1/health`
- MongoDB Health: `http://localhost:5000/api/v1/health/db`
- Swagger UI: `http://localhost:5000/api/v1/docs`

### 5. Run Verification Checks
```bash
# Backend checks
cd server
npm run typecheck
npm run lint
npm test

# Frontend checks
cd ../client
npm run typecheck
npm run lint
npm run build
```

## Current Phase Status

- **Phases 0–20 & 22:** Implemented and verified (Backend Jest/Supertest + Frontend Vitest/TypeScript/ESLint/Vite build).
- **Phase 21 (AWS Production Deployment):** Production Dockerfiles (`server/Dockerfile`, `client/Dockerfile`, `docker-compose.prod.yml`), GitHub Actions CI/CD (`.github/workflows/ci-cd.yml`), and AWS ECS Fargate / Amplify / S3 templates (`infrastructure/aws/`) ready for your AWS account credentials and MongoDB Atlas URI.
