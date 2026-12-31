# EdVyro Task 3 — Docker Containerisation

This project uses Docker Compose to run the Flask portfolio backend and a PostgreSQL database as separate services.

## Requirements
- Docker Desktop or Docker Engine with Docker Compose.
- No local Python or PostgreSQL installation is required.

## Run the application

1. Copy `.env.example` to `.env`.
2. Change the PostgreSQL password in `.env`.
3. Add your Gemini API key if required.
4. Run:

```bash
docker compose up --build -d

3. Keep `5. Open:` below those backticks.

This closes the code block correctly.

Then tap the green **Commit changes…** button and confirm the commit.

Tell me **Done** after committing.
5. Open:
- Application: http://localhost:5000
- Health check: http://localhost:5000/api/health

## Useful commands

Check services:
docker compose ps

View application logs:
docker compose logs -f app

View database logs:
docker compose logs -f db

Stop services:
docker compose down

## Database configuration

Docker Compose starts a PostgreSQL 17 database service and passes its connection URL through DATABASE_URL.

A Python database connection helper is provided in backend/database.py.

Note: The current Flask application does not yet use PostgreSQL for agent file storage. Existing agent uploads continue to use filesystem storage.

## Security

Do not commit your actual .env file or API keys. Commit only .env.example.
