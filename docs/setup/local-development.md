# Local Development Setup Guide

## Frontend Setup (`web`)

```powershell
cd web
npm install
npm run dev
```

Runs on [http://localhost:3000](http://localhost:3000).

## Backend Setup (`backend`)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements/dev.txt
uvicorn app.main:app --reload
```

Runs on [http://localhost:8000](http://localhost:8000). Health check at `http://localhost:8000/health`.

## Running Tests

### Backend Tests
```powershell
cd backend
.\.venv\Scripts\pytest
```

### Frontend Build Verification
```powershell
cd web
npm run build
```
