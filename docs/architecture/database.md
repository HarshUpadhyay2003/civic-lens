# Database Strategy & Spatial Schema (`docs/architecture/database.md`)

## System of Record

- **Database**: PostgreSQL 16+ (via Supabase)
- **Geospatial Engine**: PostGIS Extension (`postgis`)
- **Vector Search Engine**: `pgvector` (Planned for V1 visual similarity)

## Relational & Spatial Data Schema (V0.3 / V1 Baseline)

### 1. `administrative_areas` Table
```sql
CREATE TABLE administrative_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  area_type VARCHAR(20) NOT NULL, -- 'CITY', 'WARD', 'BLOCK', 'LOCALITY', 'AREA'
  parent_id UUID REFERENCES administrative_areas(id),
  boundary GEOMETRY(Polygon, 4326),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_admin_boundary ON administrative_areas USING GIST (boundary);
```

### 2. `incidents` Table (Physical Incidents)
```sql
CREATE TABLE incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location GEOMETRY(Point, 4326) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  gps_accuracy_meters DOUBLE PRECISION NOT NULL,
  category VARCHAR(50) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'NEW',
  ward_id UUID REFERENCES administrative_areas(id),
  block_id UUID REFERENCES administrative_areas(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_incidents_location ON incidents USING GIST (location);
CREATE INDEX idx_incidents_ward ON incidents (ward_id);
```

### 3. `reports` Table (Citizen Evidence Reports)
```sql
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID REFERENCES incidents(id),
  image_url TEXT NOT NULL,
  location GEOMETRY(Point, 4326) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  gps_accuracy_meters DOUBLE PRECISION NOT NULL,
  location_source VARCHAR(30) DEFAULT 'device_geolocation',
  category VARCHAR(50) NOT NULL,
  user_confirmed BOOLEAN DEFAULT TRUE,
  captured_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reports_location ON reports USING GIST (location);
CREATE INDEX idx_reports_incident ON reports (incident_id);
```

## PostGIS Spatial Queries

### Server-Side Ward/Block Lookup:
```sql
SELECT id, name, area_type 
FROM administrative_areas 
WHERE ST_Contains(boundary, ST_SetSRID(ST_Point(longitude, latitude), 4326));
```

### Nearby Incident Candidate Lookup (100m Radius):
```sql
SELECT id, category, status, ST_Distance(location, ST_SetSRID(ST_Point(:lng, :lat), 4326)::geography) AS distance_meters
FROM incidents
WHERE ST_DWithin(location, ST_SetSRID(ST_Point(:lng, :lat), 4326)::geography, 100)
ORDER BY distance_meters ASC;
```
