# CivicLens Clean — Storage & Persistence Architecture

## 1. Executive Summary

This document details the storage and persistence architecture for CivicLens Clean, covering the current baseline (V0), performance characteristics, trade-offs, and the provider-neutral roadmap for future external object storage integration.

In accordance with **Ponytail Engineering Principles** and V0 scope constraints:
- Active runtime persistence retains client-compressed inline Base64 data URLs in PostgreSQL and IndexedDB.
- No external cloud storage provider (AWS S3, Google Cloud Storage, Cloudflare R2) is prematurely introduced in this milestone.
- The system is architected for seamless future migration without breaking existing database schemas or client contracts.

---

## 2. Current Implementation (V0 Milestone)

### 2.1 Storage Pipeline
```
[Citizen Camera / Gallery]
           │
           ▼
[Client-Side Canvas Optimizer] (Max 1280px, 0.8 quality WebP/JPEG)
  - Raw Camera Capture: ~3.0 - 5.0 MB
  - Optimized Payload: ~250 - 450 KB (9x - 12x reduction)
           │
           ▼
[Next.js POST /api/reports Handler]
  - Payload Size Gate: Max 5 MB strict limit (HTTP 413)
  - Mandatory GPS Gate: Validated coordinates & locationStatus
  - ID Collision Prevention: UUID primary key with HTTP 409 Conflict rejection
           │
           ▼
[PostgreSQL 17 + PostGIS 3.5]
  - Table: `reports`
  - Column `image`: TEXT (stores inline Base64 data URL)
  - Column `geom`: GEOMETRY(Point, 4326) with Spatial GiST index
           │
           ▼
[Client IndexedDB Cache]
  - `reports` store caches offline view
  - Images returned with lightweight `idb:<id>` pointer to avoid round-trip payload bloat
```

### 2.2 Empirical Performance Metrics (Stage 4 / Stage 7 Benchmarks)

| Stage / Component | Measured Duration | Notes |
|---|---|---|
| Client Image Optimization | 110 – 140 ms | Canvas WebP/JPEG compression |
| HTTP Request Body Read | 0.8 – 1.8 ms | Node.js / Next.js HTTP parser |
| JSON Parsing & Validation | 0.05 – 0.2 ms | Schema & coordinate bounding check |
| PostgreSQL Connection Acquire | 0.1 – 0.4 ms | Node-postgres `pg.Pool` connection |
| PostGIS INSERT & Spatial Index | 10 – 35 ms | Transactional commit with spatial index |
| Total Server Execution | 15 – 45 ms | Sub-50ms execution on local/LAN benchmarks |

---

## 3. Trade-Off Analysis

### 3.1 Advantages of Current Inline Architecture
1. **Zero External Infrastructure**: Self-contained within PostgreSQL and local Docker; no S3 bucket provisioning, IAM roles, or CORS configuration required during early physical testing.
2. **Atomic Consistency**: The image and geospatial metadata are persisted in a single ACID database transaction. No orphan objects or incomplete submissions.
3. **Simplicity (Ponytail Ladder)**: Native platform types and database constraints handle persistence without microservices or third-party SDK dependencies.

### 3.2 Limitations & Scaling Constraints
1. **Base64 Overhead**: Base64 encoding introduces ~33% byte expansion over raw binary storage.
2. **PostgreSQL TOAST Overhead**: Rows exceeding ~2 KB trigger PostgreSQL TOAST (The Oversized-Attribute Storage Technique). While TOAST pages are stored out-of-line, sequential scans on tables with heavy TOAST attributes consume additional disk I/O.
3. **Network Payload on Multi-Report Fetches**: Fetching many reports with full inline Base64 images requires pagination and client-side thumbnail optimization.

---

## 4. Target Architecture: Provider-Neutral Object Storage Migration

When CivicLens Clean transitions to hosted cloud deployment, the image storage layer will evolve into a provider-neutral presigned upload model.

### 4.1 Presigned Upload Architecture
```
1. Client requests upload authorization:
   POST /api/reports/upload-url
   Body: { mimeType: "image/webp", byteLength: 350000, sha256: "..." }

2. Server generates presigned PUT URL:
   Returns: { uploadUrl: "https://<storage-bucket>/...", objectKey: "reports/2026/10/...", publicUrl: "..." }

3. Client uploads binary directly to bucket:
   PUT <uploadUrl> (Header: Content-Type: image/webp)

4. Client submits report metadata with objectKey:
   POST /api/reports
   Body: { id: "REP-...", objectKey: "reports/2026/10/...", latitude: 28.6139, ... }

5. Server verifies object exists in bucket and records metadata in PostgreSQL.
```

### 4.2 Database Schema Evolution
The database schema will support dual-mode backward compatibility:

```sql
-- Migration: Add object storage reference fields
ALTER TABLE reports
  ADD COLUMN IF NOT EXISTS image_url VARCHAR(512),
  ADD COLUMN IF NOT EXISTS image_key VARCHAR(256),
  ADD COLUMN IF NOT EXISTS image_sha256 CHAR(64),
  ADD COLUMN IF NOT EXISTS image_size_bytes INTEGER,
  ADD COLUMN IF NOT EXISTS image_mime_type VARCHAR(64);

-- Existing `image` (TEXT) is retained during transition.
-- In dual-mode:
-- IF image_url IS NOT NULL THEN use image_url
-- ELSE use image (Base64 data URL)
```

### 4.3 Provider-Neutral Storage Interface
To prevent vendor lock-in, the backend storage adapter will adhere to a minimal standard interface:

```typescript
export interface ObjectStorageProvider {
  createPresignedUploadUrl(params: {
    objectKey: string;
    mimeType: string;
    maxBytes: number;
    expiresInSeconds: number;
  }): Promise<{ uploadUrl: string; publicUrl: string }>;

  verifyObjectExists(objectKey: string): Promise<boolean>;

  deleteObject(objectKey: string): Promise<void>;
}
```

This interface can be implemented with any S3-compatible API (AWS S3, Google Cloud Storage with S3 interoperability, Cloudflare R2, or self-hosted MinIO).
