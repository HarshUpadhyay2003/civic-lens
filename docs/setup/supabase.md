# Supabase Strategy & Setup Guide

## Architecture Overview

**System of Record**: Supabase PostgreSQL + PostGIS (Geospatial)
**Object Storage**: Supabase Storage (`civiclens-evidence` bucket)
**Authentication**: Supabase Auth (JWT / Client-safe anon key)

## Setup Steps (PLANNED)

1. **Create Supabase Project**:
   - Create project in Supabase dashboard.
   - Obtain `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

2. **Enable PostgreSQL Extensions**:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```

3. **Storage Bucket**:
   - Create a public/private storage bucket named `civiclens-evidence`.
   - Set mime-type restrictions (`image/jpeg`, `image/png`, `image/webp`).
   - Set max file upload size limit (e.g. 10MB).

4. **Environment Variables**:
   - Add keys to local `.env`.
   - `SUPABASE_SERVICE_ROLE_KEY` must strictly remain on the backend service. Never expose to client/web application.
