"""PostgreSQL persistence for agent-uploaded files.

PostgreSQL is used when DATABASE_URL is configured (Docker Compose).
Without DATABASE_URL, the existing local filesystem storage is retained.
"""
from __future__ import annotations

import os
from typing import Optional

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()


def enabled() -> bool:
    return bool(DATABASE_URL)


def _connect():
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not configured.")
    import psycopg
    return psycopg.connect(DATABASE_URL, connect_timeout=5)


def initialize() -> None:
    if not enabled():
        return
    with _connect() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS agent_uploads (
                filename TEXT PRIMARY KEY,
                content BYTEA NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        """)


def save_upload(filename: str, content: bytes) -> None:
    initialize()
    with _connect() as conn:
        conn.execute("""
            INSERT INTO agent_uploads (filename, content) VALUES (%s, %s)
            ON CONFLICT (filename)
            DO UPDATE SET content = EXCLUDED.content, created_at = NOW()
        """, (filename, content))


def list_uploads() -> list[str]:
    initialize()
    with _connect() as conn:
        rows = conn.execute(
            "SELECT filename FROM agent_uploads ORDER BY filename"
        ).fetchall()
    return [row[0] for row in rows]


def read_upload(filename: str) -> Optional[bytes]:
    initialize()
    with _connect() as conn:
        row = conn.execute(
            "SELECT content FROM agent_uploads WHERE filename = %s", (filename,)
        ).fetchone()
    return bytes(row[0]) if row else None


def health() -> bool:
    if not enabled():
        return False
    with _connect() as conn:
        conn.execute("SELECT 1")
    return True
