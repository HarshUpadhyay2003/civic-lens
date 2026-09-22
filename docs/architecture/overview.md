# System Architecture Overview

## Architecture & Hierarchy Diagram

```text
+-------------------------------------------------------------------------+
| Progressive Web Application (web/ Next.js 15 PWA)                       |
| Mobile Camera Capture -> Real GPS (Accuracy Radius) -> 7 Categories     |
+-------------------------------------------------------------------------+
                                     |
                                REST API
                                     v
+-------------------------------------------------------------------------+
| FastAPI Backend Service (backend/)                                      |
| Multi-Signal Candidate Matcher <-> PostGIS Spatial Ward/Block Lookup    |
+-------------------------------------------------------------------------+
                                     |
                                PostgreSQL + PostGIS
                                     v
+-------------------------------------------------------------------------+
| Supabase Relational System of Record & Storage                          |
| City -> Ward -> Block -> Physical Incident -> Supporting Reports (1:N)  |
+-------------------------------------------------------------------------+
```

## Core Principles

1. **Ponytail Principles**: Minimal implementation, zero premature infrastructure (no Redis, Celery, K8s, Pinecone for V0).
2. **Domain Boundary**: ONLY cleanliness and garbage intelligence.
3. **Spatial Precision**: Distance is a matching signal, NOT proof of identity. Accuracy radius is stored and displayed without fabrication.
4. **No Workforce Dispatch**: Supports authority workflows without replacing workforce management systems.
