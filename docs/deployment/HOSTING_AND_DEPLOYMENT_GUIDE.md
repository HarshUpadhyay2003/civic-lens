# CivicLens Clean — Provider-Neutral Hosting & Deployment Guide

## 1. Overview & Architecture

CivicLens Clean is designed with a **cloud-neutral, container-ready architecture**. It can be deployed to any modern cloud provider (AWS, GCP, Azure, DigitalOcean, Hetzner, Render, Fly.io, or self-hosted Linux VPS) without vendor lock-in.

The application topology consists of two primary services:
1. **Database Service**: PostgreSQL 17 with PostGIS 3.5 spatial extension.
2. **Web Application**: Next.js 16 (App Router + Turbopack) running on Node.js 20+ LTS.

---

## 2. Infrastructure Requirements

| Component | Minimum Specification | Recommended Production |
|---|---|---|
| CPU | 1 vCPU | 2+ vCPU |
| Memory | 1 GB RAM | 2–4 GB RAM |
| Disk Storage | 10 GB SSD | 20+ GB NVMe SSD |
| Operating System | Linux (Ubuntu 22.04+ / Alpine / Debian) | Containerized (Docker / OCI) |
| Database Engine | PostgreSQL 16+ with PostGIS 3.4+ | PostgreSQL 17 + PostGIS 3.5 |

---

## 3. Database Setup (PostgreSQL + PostGIS)

### Option A: Self-Hosted Docker Compose (Recommended for Staging / Self-Host)
A production-ready Docker Compose service is included in `docker/postgres/docker-compose.yaml`:

```bash
# Start PostgreSQL with PostGIS
cd docker/postgres
docker compose up -d

# Verify database health
docker compose ps
docker exec -it civiclens-postgres pg_isready -U civiclens -d civiclens
```

### Option B: Managed Database (AWS RDS, GCP Cloud SQL, Supabase, Neon)
1. Provision a PostgreSQL 16 or 17 instance.
2. Enable the PostGIS extension:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
3. Initialize the schema using the migration script:
   ```bash
   cd web
   npx tsx scripts/init-db.ts
   ```

---

## 4. Web Application Deployment

### 4.1 Standalone Node.js Service
```bash
# 1. Install production dependencies
cd web
npm ci --omit=dev

# 2. Build Next.js application
npm run build

# 3. Start production server
NODE_ENV=production PORT=3000 npm start
```

### 4.2 Production Dockerfile
The repository includes container specifications in `infrastructure/docker/`. Build and run:

```bash
docker build -t civiclens-clean-web -f infrastructure/docker/Dockerfile.web .
docker run -d -p 3000:3000 --env-file .env civiclens-clean-web
```

---

## 5. Environment Variables Configuration

Copy `.env.example` to `.env` or set these in your hosting environment's secret manager:

| Variable | Required | Description | Default / Example |
|---|---|---|---|
| `DATABASE_URL` | **Yes** | PostgreSQL connection URL with credentials | `postgresql://user:pass@host:5432/dbname` |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | **Yes** | Google Maps JavaScript API key for citizen map view | `AIzaSy...` |
| `RESEARCH_TELEMETRY_KEY` | Conditional | Secret key required to access `/api/dev/gps-telemetry` | Long random token (e.g. 32 chars) |
| `NEXT_PUBLIC_RESEARCH_KEY` | Optional | Client token for researchers using automated test runners | Matches `RESEARCH_TELEMETRY_KEY` |
| `NEXT_PUBLIC_ENABLE_DEBUG` | Optional | Toggle developer console and latency panels | `false` |
| `PORT` | Optional | Web application HTTP listening port | `3000` |
| `NODE_ENV` | **Yes** | Environment mode | `production` |

---

## 6. Pre-Flight Health & Verification Checklist

Before directing live citizen traffic:

1. **Verify Database Connectivity**:
   ```bash
   npx tsx scripts/test-phase2-report-persistence.ts
   ```
2. **Verify Mandatory GPS Gates**:
   ```bash
   npx tsx scripts/test-gps-location-gate.ts
   ```
3. **Verify Location Snapshot Immutability**:
   ```bash
   npx tsx scripts/test-immutable-location-snapshot.ts
   ```
4. **Verify Telemetry Security**:
   Ensure `/api/dev/gps-telemetry` returns `401 Unauthorized` (when keyed) or `403 Forbidden` (when unkeyed in production):
   ```bash
   curl -X POST http://localhost:3000/api/dev/gps-telemetry -H "Content-Type: application/json" -d "{}"
   # Expected: HTTP 401 or HTTP 403
   ```
5. **Verify PWA Assets**:
   Check `/manifest.json`, `/icons/icon-192.png`, and `/icons/icon-512.png` return `HTTP 200`.
