# Infrastructure Directory

This directory holds containerization, local infrastructure provisioning scripts, and AWS deployment definitions (added incrementally through Phase 11).

Planned contents:
- `docker/` — Production multi-stage Dockerfiles for `client` and `server`
- `aws/` — ECS Fargate / App Runner task specs, IAM policy templates, S3 bucket policies, and CloudWatch alarm templates
- `ci/` — CI/CD reference pipelines synced with `.github/workflows/`
