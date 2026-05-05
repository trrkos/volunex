from __future__ import annotations

import os
from collections.abc import Iterable

import psycopg
from pgvector.psycopg import register_vector
from psycopg.rows import dict_row

from app.embedder import Embedder

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://volunex:volunex_dev@localhost:5432/volunex?schema=public",
)
BATCH_SIZE = int(os.getenv("EMBEDDING_BACKFILL_BATCH_SIZE", "32"))
EMBEDDING_DIMENSIONS = 768


def join_text(parts: Iterable[str | None]) -> str:
    return " ".join(part.strip() for part in parts if part and part.strip())


def vector_literal(embedding: list[float]) -> str:
    if len(embedding) != EMBEDDING_DIMENSIONS:
        raise ValueError(f"Expected {EMBEDDING_DIMENSIONS} dimensions, got {len(embedding)}")
    return "[" + ",".join(str(float(value)) for value in embedding) + "]"


def chunks(items: list[dict], size: int) -> Iterable[list[dict]]:
    for index in range(0, len(items), size):
        yield items[index : index + size]


def backfill_opportunities(conn, embedder: Embedder) -> int:
    rows = conn.execute(
        """
        SELECT id, title, description, location, category, tags
        FROM opportunities
        WHERE embedding IS NULL
        ORDER BY created_at NULLS LAST, id
        """
    ).fetchall()
    updated = 0
    for batch in chunks(rows, BATCH_SIZE):
        texts = [
            join_text([
                row["title"],
                row["description"],
                row["location"],
                row["category"],
                *(row["tags"] or []),
            ])
            for row in batch
        ]
        embeddings = embedder.embed_texts(texts, type="passage")
        if embeddings is None:
            raise RuntimeError("Embedder unavailable while backfilling opportunities")
        for row, embedding in zip(batch, embeddings.tolist(), strict=True):
            conn.execute(
                "UPDATE opportunities SET embedding = %s::vector WHERE id = %s",
                (vector_literal(embedding), row["id"]),
            )
            updated += 1
        conn.commit()
    return updated


def backfill_users(conn, embedder: Embedder) -> int:
    rows = conn.execute(
        """
        SELECT id, city, skills, bio
        FROM users
        WHERE profile_embedding IS NULL
        ORDER BY created_at, id
        """
    ).fetchall()
    updated = 0
    for batch in chunks(rows, BATCH_SIZE):
        texts = [
            join_text([
                row["city"],
                *(row["skills"] or []),
                row["bio"],
            ])
            for row in batch
        ]
        embeddings = embedder.embed_texts(texts, type="passage")
        if embeddings is None:
            raise RuntimeError("Embedder unavailable while backfilling users")
        for row, embedding in zip(batch, embeddings.tolist(), strict=True):
            conn.execute(
                "UPDATE users SET profile_embedding = %s::vector WHERE id = %s",
                (vector_literal(embedding), row["id"]),
            )
            updated += 1
        conn.commit()
    return updated


def main() -> None:
    embedder = Embedder()
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        register_vector(conn)
        opportunity_count = backfill_opportunities(conn, embedder)
        user_count = backfill_users(conn, embedder)
    print(f"Backfilled opportunities: {opportunity_count}")
    print(f"Backfilled users: {user_count}")


if __name__ == "__main__":
    main()
