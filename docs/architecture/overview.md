# System Architecture Overview

## Architecture Diagram

```text
+-----------------------+           +-------------------------+
| Next.js PWA Client    | <-------> | FastAPI Backend Service |
| (web/)                |   REST    | (backend/)              |
+-----------------------+           +-------------------------+
                                                 |
                                                 v
                                    +-------------------------+
                                    | Supabase PostgreSQL     |
                                    | + PostGIS + Storage     |
                                    +-------------------------+
```

## Core Principles

1. **Ponytail Principles**: Minimal implementation, zero premature infrastructure (no Redis, Celery, K8s, Pinecone, or microservices for V0).
2. **Strict Domain Boundary**: ONLY cleanliness and garbage intelligence.
3. **No Worker Assignment**: Supports authority workflows without replacing workforce management systems.
