# CivicLens Clean Backend

FastAPI Python service for CivicLens Clean.

## Setup & Running

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements/dev.txt
uvicorn app.main:app --reload
```

## Health Endpoint

- `GET /health` -> `{"status": "ok", "service": "civiclens-backend"}`
- `GET /api/v1/health` -> `{"status": "ok", "service": "civiclens-backend"}`

## Testing

```powershell
pytest
```
