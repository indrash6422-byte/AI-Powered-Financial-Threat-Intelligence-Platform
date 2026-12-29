# Fixes applied

## Portability fixes
- Removed machine-specific `A:/jarvis/...` paths from the RAG document loaders, fraud model loaders, database seeding, synthetic-data generation, and model-training defaults.
- All defaults now resolve from the project directory using `pathlib`, so the project can run from a different Windows folder, Linux, macOS, or inside Docker.
- Database seeding now writes generated synthetic transactions to the project's `data/` directory.

## Validation
- Python source files pass `compileall` syntax validation.
- Full backend tests could not be executed in this environment because runtime packages (`bcrypt`, `passlib`, `faiss-cpu`, and `chromadb`) are not installed and package downloads are unavailable.
- Frontend production build could not be completed here: the archived `node_modules` is missing the Linux Rollup optional binary. A clean `npm ci` on a network-enabled machine/container should restore the platform-specific dependency.

## Run locally (Windows PowerShell)
1. Open a terminal in the project directory.
2. Create and activate a virtual environment:
   `py -3.12 -m venv .venv`
   `\.venv\Scripts\Activate.ps1`
3. Install backend dependencies:
   `python -m pip install -r backend/requirements.txt`
4. Start the API:
   `$env:PYTHONPATH = "backend;."`
   `python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000`
5. In another terminal:
   `cd frontend`
   `npm ci`
   `npm run dev -- --host 127.0.0.1`

Open `http://127.0.0.1:5173`. API docs: `http://127.0.0.1:8000/docs`.

Demo analyst credentials (as documented by the project): `analyst@finsecure.com` / `AnalystPass123!`; demo MFA code: `123456`.
