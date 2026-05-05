CREATE EXTENSION IF NOT EXISTS vector;

-- AlterTable
ALTER TABLE "opportunities" ADD COLUMN     "embedding" vector(768);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "profile_embedding" vector(768);

CREATE INDEX opportunities_embedding_hnsw
  ON opportunities USING hnsw (embedding vector_cosine_ops);

CREATE INDEX users_profile_embedding_hnsw
  ON users USING hnsw (profile_embedding vector_cosine_ops);
