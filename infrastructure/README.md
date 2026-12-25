# Infrastructure Directory

This directory holds containerization, CDN configuration, and AWS deployment definitions for **Upayog**.

## Contents
- `aws/cloudfront-cdn.json` — CloudFront CDN distribution with immutable caching on `/assets/*` (code-split Vite bundles) and `/uploads/*` media, plus pass-through routing to `/api/*`
- `aws/ecs-task-definition.json` — ECS Fargate container definition configured with readiness health probe (`/api/v1/health/ready`) and Secrets Manager bindings
- `aws/amplify.yml` — AWS Amplify build pipeline for frontend artifacts
- `aws/s3-cors-policy.json` — S3 bucket CORS policy for direct browser media uploads
- `../client/nginx.conf` — Nginx edge/origin cache rules (`public, max-age=31536000, immutable` on `/assets/` and `/uploads/`, `no-cache` on `/index.html`)

## Environment Setup
- Backend pooling & CDN: configure `MONGODB_MAX_POOL_SIZE`, `MONGODB_MIN_POOL_SIZE`, `MONGODB_MAX_IDLE_TIME_MS`, and `CDN_BASE_URL` in `server/.env`.
- Frontend CDN base URL: configure `VITE_CDN_BASE_URL` before running `npm --prefix client run build`.
