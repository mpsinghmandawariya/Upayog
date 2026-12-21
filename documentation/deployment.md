# Upayog AWS Deployment & Operations Guide

## 1. Target AWS Production Architecture
- **Frontend:** React + Vite production bundle deployed to **AWS Amplify** (or S3 + CloudFront) with HTTPS via **AWS Certificate Manager (ACM)** and **Route 53**.
- **Backend:** Containerized Node.js + Express + TypeScript modular monolith running on **AWS ECS Fargate** or **AWS App Runner** behind an Application Load Balancer.
- **Database:** **MongoDB Atlas** (Replica Set M10+ for native ACID transactions, automated continuous backups & point-in-time recovery).
- **Queue / Cache:** Amazon ElastiCache (Redis) + BullMQ workers for scheduled rent, gold-loan, low-stock, and subscription reminders.
- **Object Storage:** **AWS S3** bucket (`upayog-prod-assets`) with private ACLs and presigned URLs for invoices, KYC photos, jewellery catalogues, and rental agreements.
- **Secrets & Monitoring:** **AWS Secrets Manager** (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `KYC_ENCRYPTION_KEY`, `MONGODB_URI`, payment/WhatsApp/SMTP keys) + **AWS CloudWatch** structured JSON logs & alarms.

## 2. Pre-Deployment Checklist
1. Set all secrets in AWS Secrets Manager (never commit `.env` files to Git).
2. Configure MongoDB Atlas IP access list / VPC peering and verify replica-set connection string (`retryWrites=true&w=majority`).
3. Configure S3 CORS & IAM role permissions for ECS task / App Runner instance role.
4. Set `CLIENT_ORIGIN` to the production Amplify/CloudFront HTTPS domain.
5. Configure live Payment Gateway, Email SMTP/SES, SMS OTP, WhatsApp Cloud API, and GST GSP credentials if enabling external delivery.
6. Run `npm run typecheck && npm run lint && npm run build && npm --prefix server test` via GitHub Actions CI before pushing Docker images.
