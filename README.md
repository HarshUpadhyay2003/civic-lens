# CivicLens Clean (`civiclens-clean`)

AI-powered cleanliness incident intelligence and resolution verification platform.

## Scope & Mission

**Scope**: ONLY garbage and cleanliness issues.

**Core Definition**:
> CivicLens Clean turns citizen-generated evidence of garbage and cleanliness issues into structured, location-aware incidents that help sanitation teams understand, prioritize, resolve, and verify cleanliness problems.

**Mission**:
> To help communities and sanitation teams work together to identify cleanliness issues, organize reliable evidence, coordinate resolution, and verify outcomes—making cleanliness management more structured, measurable, and effective.

**Core Workflow**:
`Capture → Understand → Validate → Consolidate → Prioritize → Report → Resolve → Verify → Learn`

*(Note: There is NO worker assignment stage. CivicLens supports existing authority workflows rather than replacing them.)*

## Repository Structure

- `web/`: Next.js 15 PWA frontend (TypeScript + Tailwind CSS)
- `backend/`: FastAPI Python backend service
- `ai/`: AI models, preprocessing, inference abstractions, and datasets
- `infrastructure/`: Docker & deployment scripts
- `docs/`: Comprehensive project documentation

## Quick Start (Local Development)

### Frontend
```powershell
cd web
npm install
npm run dev
```

### Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements/dev.txt
uvicorn app.main:app --reload
```

### Mobile Field Testing (HTTPS Tunnel)
To test high-accuracy GPS and camera capture on a physical phone over cellular networks:
```powershell
cd web
npm run dev:host
# In a second terminal window:
npm run tunnel
```
See [`docs/development/field-testing-tunnel.md`](./docs/development/field-testing-tunnel.md) for full developer field testing instructions.

## Engineering Guidelines

This repository follows **Ponytail** principles for minimal, necessary code without over-engineering or premature infrastructure. See [`AGENTS.md`](./AGENTS.md) for full guidelines.
