# EdVyro Task 3 — Docker Containerisation

This setup runs the existing Flask portfolio backend and PostgreSQL together with Docker Compose.

## Requirements
- Docker Desktop (Windows/macOS) or Docker Engine + Docker Compose plugin (Linux).
- No local Python or PostgreSQL installation is needed.

## Run

1. Copy `.env.example` to `.env`.
2. Change `POSTGRES_PASSWORD` in `.env`. Add `GEMINI_API_KEY` only if you want Gemini-powered project features.
3. From the repository root, run:

```bash
docker compose up --build -d
```

4. Open:
   - Portfolio/API: http://localhost:5000
   - Health check: http://localhost:5000/api/health

Check containers and logs:

```bash
docker compose ps
docker compose logs -f app
docker compose logs -f db
```

Stop containers (keeps database data):

```bash
docker compose down
```

Stop and delete the database volume (permanently deletes stored uploads):

```bash
docker compose down -v
```

## Database persistence

The Flask agent's TXT/MD/CSV uploads are stored in the `agent_uploads` PostgreSQL table when `DATABASE_URL` is set by Compose. The named volume `portfolio-postgres-data` persists PostgreSQL data across container restarts. Outside Compose, when `DATABASE_URL` is not configured, the existing filesystem upload storage remains in use.

## Configuration

Compose passes `GEMINI_API_KEY`, `GEMINI_MODEL`, `ALLOWED_ORIGINS`, and PostgreSQL settings through environment variables. Secrets are not copied into the Docker image. Keep `.env` untracked; commit only `.env.example`.

## Image and container details

- Python base image: `python:3.12-slim`.
- PostgreSQL image: `postgres:17-alpine`.
- The Python image uses a dependency-wheel build stage and runs as a non-root `app` user.
- Both services have health checks; the app waits for PostgreSQL to become healthy.
- The database is not exposed on the host by default.

## Verify

```bash
docker compose config
docker compose up --build -d
docker compose ps
```

Then open `http://localhost:5000/api/health`. Upload a TXT, MD, or CSV file through the portfolio's Agent upload interface, restart the app with `docker compose restart app`, and confirm the file remains listed/readable. This checks that uploads are stored in PostgreSQL rather than only in the app container.
