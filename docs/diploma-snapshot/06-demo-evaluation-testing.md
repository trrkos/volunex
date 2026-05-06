# 06. Demo Dataset, Evaluation, Testing

## Demo Dataset Counts

Counts read from local PostgreSQL:

| Entity | Count |
|---|---:|
| users | 84 |
| organizations | 20 |
| opportunities | 184 |
| active opportunities | 169 |
| applications | 1200 |
| reviews | 360 |
| conversations | 56 |
| messages | 189 |
| moderation reports | 30 |
| hour entries | 95 |
| certificates | 6 |
| opportunities with embeddings | 0 |
| users with profile embeddings | 84 |

## Role Counts

| Role | Count |
|---|---:|
| VOLUNTEER | 61 |
| ORGANIZER | 20 |
| ADMIN | 1 |
| MODERATOR | 2 |

## Opportunity Category Coverage

| Category | Count |
|---|---:|
| animals | 20 |
| ecology | 19 |
| children | 17 |
| elderly | 17 |
| social | 15 |
| culture | 13 |
| events | 13 |
| health | 13 |
| online | 13 |
| education | 12 |
| medicine | 12 |
| sport | 12 |
| it | 3 |
| urban | 3 |
| mentorship | 2 |

## City Coverage

| City | Count |
|---|---:|
| Москва | 61 |
| Казань | 27 |
| Екатеринбург | 25 |
| Санкт-Петербург | 25 |
| Новосибирск | 23 |
| Удаленно | 14 |
| Удалённо | 8 |
| Подмосковье | 1 |

## Demo Scenario Coverage Counts

| Scenario | Count |
|---|---:|
| animals in Moscow | 8 |
| animals in Kazan | 6 |
| ecology weekend | 12 |
| children/education | 29 |
| elderly/social/health/medicine | 57 |
| online/remote | 22 |

## Demo Accounts And Privacy

Seed contains local demo accounts and safe local domains:

- `@dobro.local`
- `@volunex.local`
- `@example.local`

Known seed accounts include:

| Role | Example account |
|---|---|
| Admin | `admin@volunex.local` |
| Moderator | `moderator@volunex.local`, `moderator.demo001@dobro.local` |
| Organizer | `organizer@volunex.local`, `organizer.demo001@dobro.local`... |
| Volunteer | `volunteer@volunex.local`, `vol.demo001@dobro.local`... |

The seed file contains demo passwords for local walkthroughs. In the diploma report, include accounts only if the defense scenario requires them, and keep the privacy statement clear: synthetic data only, no real personal data.

## Dataset Privacy Constraints

- Demo dataset is synthetic and must not be presented as real platform activity.
- No real personal email domains are intentionally seeded.
- Organization names, addresses, contact emails and phones are synthetic demo values.
- Opportunity image URLs are generated placeholders/category covers, not real personal photos.
- Seed is deterministic/idempotent and updates `seed-*` records instead of creating duplicates.

## Embedding Backfill Note

Docs describe the existing script:

```powershell
$env:DATABASE_URL="postgresql://volunex:volunex_dev@localhost:5432/volunex?schema=public"
python ml-service/scripts/backfill_embeddings.py
```

This snapshot did not run it. Current local count shows opportunity embeddings missing (`0/184`) and user profile embeddings filled (`84/84`).

## Evaluation Results From Docs

Source: `docs/ML-EVALUATION.md` and `ml-service/evaluation_results`.

### Main Synthetic Results

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| tfidf | synthetic | 395 | 0.0582 | 0.0491 | 0.1918 | 0.1230 | 0.1499 | 1.0000 | 7.6060 | ok |
| e5 | synthetic | 395 | 0.0714 | 0.0549 | 0.2182 | 0.1423 | 0.1711 | 1.0000 | 67.1290 | ok |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1309.3960 | partial_rerank_subset |
| production_hybrid | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 953.3340 | partial_rerank_subset |

Interpretation from docs:

- E5 improves over TF-IDF on precision@5, recall@10, NDCG@10 and MRR@10 on the full synthetic set.
- Reranker/hybrid rows are CPU-limited partial subset runs and should not be compared as full-set claims.

### Fixed Synthetic Subset

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| tfidf | synthetic | 100 | 0.0620 | 0.0540 | 0.2263 | 0.1287 | 0.1337 | 0.9950 | 7.6910 | fixed_subset |
| e5 | synthetic | 100 | 0.0720 | 0.0550 | 0.2265 | 0.1472 | 0.1647 | 0.9900 | 264.7480 | fixed_subset |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1289.1480 | fixed_subset |
| production_hybrid | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 919.2510 | fixed_subset |

Docs conclusion: production hybrid has the best precision@5, precision@10, NDCG@10 and MRR@10 on this fixed subset, but with much higher CPU latency.

### DB Smoke Results

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| tfidf | db | 21 | 0.1429 | 0.1619 | 0.2866 | 0.2094 | 0.2755 | 1.0000 | 3.9790 | ok |
| e5 | db | 21 | 0.1238 | 0.1429 | 0.3264 | 0.1979 | 0.2309 | 0.8667 | 843.4340 | ok |
| e5_rerank | db | 21 | 0.1429 | 0.1429 | 0.3158 | 0.2103 | 0.2551 | 0.9000 | 1832.7740 | ok |
| production_hybrid | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | 838.5120 | ok |

DB smoke is explicitly small and indicative, not statistically robust.

### LightFM Results

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| production_hybrid_legacy | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 991.0750 | fixed_subset |
| production_hybrid_lightfm | synthetic | 100 | 0.0700 | 0.0560 | 0.2217 | 0.1472 | 0.1889 | 0.9650 | 1146.7000 | fixed_subset |
| production_hybrid_legacy | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | 939.0830 | ok |
| production_hybrid_lightfm | db | 21 | 0.2000 | 0.1476 | 0.3158 | 0.2238 | 0.2988 | 0.9333 | 846.5240 | ok |

Docs conclusion:

- LightFM did not outperform legacy SVD on the deterministic synthetic subset.
- DB smoke suggests possible improvements in precision@5, NDCG@10, MRR@10 and latency, but the dataset is too small for a primary quality claim.
- LightFM should be presented as optional CF engine validated in the production pipeline, not as unconditional improvement.

## Testing Matrix

| Уровень | Инструмент | Что проверяет | Команда |
|---|---|---|---|
| Frontend lint | ESLint | TS/React lint rules | `npm run lint` |
| Frontend build | Vite/TypeScript | Production frontend build | `npm run build` |
| Frontend unit | Vitest | Selected frontend utilities/components | `npm run test:run` |
| Browser E2E | Playwright | User flows and smoke scenarios | `npm run test:e2e` |
| Backend build | Nest/TypeScript | Backend compilation | `npm --prefix backend run build` |
| Backend lint | ESLint | Backend lint rules | `npm --prefix backend run lint` |
| Backend unit | Jest | Module specs, assistant/opportunities/auth/etc. | `npm --prefix backend test -- assistant.service.spec.ts opportunities.service.spec.ts --runInBand` |
| ML unit | pytest | ML service tests | `cd ml-service && python -m pytest -q` |
| Python compile | compileall | Syntax/import sanity | `cd ml-service && python -m compileall app scripts` |
| Docker health | Compose + health endpoints | Services running and healthy | `docker compose -f docker-compose.local-full.yml ps`, `GET /health` |
| Browser smoke | Playwright/browser automation/manual | Guest/volunteer/organizer/admin/moderation demo flows | Local browser on `localhost:3000` |
| Adversarial demo QA | Manual/API/browser checks | Search/assistant weak queries, raw labels, city logic, stale map cards | Scenario checklist |

## Current Health Snapshot

```text
docker compose local-full:
- backend: healthy
- frontend: healthy
- ml-service: healthy
- postgres: healthy
- redis: healthy

GET http://localhost:3001/health:
status ok; database ok; redis ok; ml ok

GET http://localhost:8000/health:
status ok; service ml-service; version 3.0.0; bert_enabled false

GET http://localhost:3000:
HTTP 200
```

## What Was Not Re-Run In This Documentation Pass

This pass did not re-run full lint/build/test suites because the user asked for a documentation snapshot and file generation. Existing test commands and documented results are captured above; service health and DB counts were checked read-only.
