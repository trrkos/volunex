# ML Recommendation Evaluation

## 1. Goal

This framework evaluates recommendation ranking quality for the diploma comparison table:

- TF-IDF baseline
- E5 embeddings
- E5 + cross-encoder reranking
- Production hybrid pipeline

The goal is to compare retrieval quality and latency without changing production ranking logic.

## 2. Dataset

Because the production/demo database contains only a limited number of users and opportunities, metrics on real data are reported as indicative smoke validation. The primary controlled comparison is performed on a synthetic dataset with realistic user preference patterns, category/city matching, cold-start users, and temporal interaction history.

В связи с недостаточным объёмом реальных эксплуатационных данных количественная оценка качества рекомендаций на production/demo-БД рассматривается как ориентировочная. Для контролируемого сравнения алгоритмов был сгенерирован синтетический датасет с реалистичными паттернами пользовательских предпочтений, категорий, городов и истории откликов.

Real DB source:

- Intended for smoke/indicative validation only.
- Current run: 29 users, 30 active candidate opportunities after filters, 97 applications, 21 users with test ground truth.
- Warning emitted by the script: `Small real dataset; DB evaluation is indicative only and not statistically robust.`

Synthetic controlled source:

- 500 users
- 200 opportunities
- 5000 applications/interactions
- Deterministic seed: 42
- Generated outside production DB under `ml-service/evaluation_data/`

Repeat seeds are not enabled in the current report because CPU reranking is slow; this is listed as a limitation.

## 3. Split

The evaluator uses a temporal split over application timestamps:

- Train interactions: applications before the test window.
- Test interactions: applications in the last `test_days` window.
- Default `test_days`: 14.
- If the temporal window produces no usable test set, the evaluator falls back to leave-last-out per user.
- Test interactions are never included in train, preventing leakage.

## 4. Variants

TF-IDF baseline:

- Local evaluation-only baseline.
- Uses `TfidfVectorizer` + cosine similarity.
- Query text is built from user profile fields.
- Document text is built from opportunity title, description, category, city, tags, and skills.

E5 embeddings:

- Uses `ml-service/app/embedder.py`.
- Encodes user profile text as query and opportunity text as passage.
- Uses cosine similarity.
- Excludes train-seen opportunities.
- If E5 is unavailable, the variant is marked failed instead of falling back to fake TF-IDF numbers.

E5 + cross-encoder reranking:

- Uses E5 top-50 candidates.
- Reranks with the existing cross-encoder `Reranker`.
- If the reranker is unavailable, the variant is marked failed or `reranker_unavailable`.
- Current synthetic run uses a 100-user subset for reranker-involved variants due CPU latency.

Production hybrid:

- Uses the existing in-process `hybrid_recommend` pipeline.
- Passes train interactions only.
- Does not pass test interactions.
- Keeps production semantic/reranker/sentiment logic unchanged.

Production hybrid legacy vs LightFM:

- `production_hybrid_legacy` forces the legacy SVD collaborative filtering fallback.
- `production_hybrid_lightfm` forces LightFM collaborative filtering.
- LightFM uses implicit interactions plus user and item content features.
- Item features include categories, skills/tags, city/location, and type/format when present.
- User features include profile categories, skills, and city; non-target users can also inherit features from their train interactions.
- Legacy SVD remains available as fallback through `CF_ENGINE=legacy` and as automatic fallback when LightFM training/inference fails.
- `CF_ENGINE=disabled` keeps semantic/rules behavior without collaborative filtering.

## 5. Metrics

- `precision@k`: relevant recommendations in top-k divided by k.
- `recall@k`: relevant recommendations in top-k divided by all relevant test items.
- `NDCG@k`: position-aware ranking quality with binary relevance.
- `MRR@k`: reciprocal rank of the first relevant recommendation.
- `catalog coverage@k`: share of catalog appearing in top-k recommendations.
- `avg_latency_ms`: average wall-clock latency per evaluated user for the variant.

Users with empty test ground truth are skipped and counted as `skipped_users`.

## 6. Results

Latest controlled synthetic run:

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 395 | 0.0582 | 0.0491 | 0.1918 | 0.1230 | 0.1499 | 1.0000 | 7.6060 | ok |
| e5 | synthetic | 395 | 0.0714 | 0.0549 | 0.2182 | 0.1423 | 0.1711 | 1.0000 | 67.1290 | ok |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1309.3960 | partial_rerank_subset |
| production_hybrid | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 953.3340 | partial_rerank_subset |

Interpretation:

- On the full synthetic evaluated set, E5 improves over TF-IDF on `precision@5`, `recall@10`, `NDCG@10`, and `MRR@10`.
- E5 reranker and production hybrid rows in the main table are partial CPU subset results and should not be directly compared with the 395-user TF-IDF/E5 rows as full-set claims.
- For reranker claims, use the fixed 100-user apples-to-apples subset below.

Synthetic reranker subset comparison:

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 100 | 0.0620 | 0.0540 | 0.2263 | 0.1287 | 0.1337 | 0.9950 | 7.6910 | fixed_subset |
| e5 | synthetic | 100 | 0.0720 | 0.0550 | 0.2265 | 0.1472 | 0.1647 | 0.9900 | 264.7480 | fixed_subset |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1289.1480 | fixed_subset |
| production_hybrid | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 919.2510 | fixed_subset |

On the fixed reranker subset, all four variants are evaluated on the same 100 users. In this run, E5 improves over TF-IDF on `precision@5`, `NDCG@10`, and `MRR@10`. The production hybrid pipeline has the best `precision@5`, `precision@10`, `NDCG@10`, and `MRR@10` on this subset, but with substantially higher CPU latency. The reranker improves `recall@10` and `NDCG@10` over E5 on this subset, while `precision@5` is slightly lower than E5.

Real DB smoke run:

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | db | 21 | 0.1429 | 0.1619 | 0.2866 | 0.2094 | 0.2755 | 1.0000 | 3.9790 | ok |
| e5 | db | 21 | 0.1238 | 0.1429 | 0.3264 | 0.1979 | 0.2309 | 0.8667 | 843.4340 | ok |
| e5_rerank | db | 21 | 0.1429 | 0.1429 | 0.3158 | 0.2103 | 0.2551 | 0.9000 | 1832.7740 | ok |
| production_hybrid | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | 838.5120 | ok |

The real DB table is not statistically robust and should not be used as the primary diploma claim.

## 7. LightFM Collaborative Filtering Evaluation

Phase 4 adds a LightFM collaborative filtering engine behind the production hybrid interface while keeping the legacy SVD CF path as fallback. The HTTP request/response contract remains backward-compatible; optional `cf_engine` and `cf_score` metadata are returned when collaborative scores are available.

LightFM is configured with `loss="warp"` and CPU execution. Raw LightFM logits are min-max normalized over the candidate set before being mixed into the hybrid score. If all candidate scores are equal, the normalized collaborative score is `0.5`, which avoids leaking raw logits into `finalScore`.

Latest synthetic run with separate production hybrid CF variants:

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production_hybrid_legacy | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 1037.9300 | partial_rerank_subset |
| production_hybrid_lightfm | synthetic | 100 | 0.0700 | 0.0560 | 0.2217 | 0.1472 | 0.1889 | 0.9650 | 1256.5210 | partial_rerank_subset |

Because the production hybrid variants involve cross-encoder reranking, the main synthetic rows above are capped to 100 users for CPU runtime and should not be presented as full-set claims.

Synthetic fixed subset comparison:

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production_hybrid_legacy | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 991.0750 | fixed_subset |
| production_hybrid_lightfm | synthetic | 100 | 0.0700 | 0.0560 | 0.2217 | 0.1472 | 0.1889 | 0.9650 | 1146.7000 | fixed_subset |

On this deterministic synthetic subset, LightFM does not outperform legacy SVD on `precision@5`, `ndcg@10`, `MRR@10`, or latency. The result is still useful because it validates that LightFM can run inside the production hybrid pipeline with normalized scores and fallback behavior, but it is not a quality win on this benchmark.

Synthetic cold-start slice:

| variant | source | cold_users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production_hybrid_legacy | synthetic | 70 | 0.0314 | 0.0214 | 0.2143 | 0.1236 | 0.0958 | 0.9250 | partial_rerank_subset |
| production_hybrid_lightfm | synthetic | 70 | 0.0257 | 0.0214 | 0.2143 | 0.1081 | 0.0769 | 0.9150 | partial_rerank_subset |

In the synthetic cold-start slice, LightFM did not improve `precision@5` or `ndcg@10`. Recall@10 and precision@10 were equal to legacy in this run, while MRR and coverage were lower.

Real DB smoke comparison:

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production_hybrid_legacy | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | 939.0830 | ok |
| production_hybrid_lightfm | db | 21 | 0.2000 | 0.1476 | 0.3158 | 0.2238 | 0.2988 | 0.9333 | 846.5240 | ok |

The DB smoke run is too small for a primary claim. It suggests LightFM can improve `precision@5`, `ndcg@10`, `MRR@10`, and latency on the current demo database, but it reduced `precision@10` and `recall@10`; the evaluator emits small-dataset warnings for this source.

LightFM limitations:

- The synthetic dataset is controlled and useful for comparison, but still simulated.
- The real database is small, so DB metrics are smoke validation only.
- LightFM may not outperform legacy SVD on every metric or every dataset.
- CPU runtime is higher than legacy SVD on the synthetic fixed subset.
- Small implicit interaction datasets can limit LightFM's advantage.
- LightFM requires native build tooling in the Docker image (`build-essential` and `libgomp1`) because it compiles a C/OpenMP extension.

## 8. Cold-Start Slice

Cold-start users are defined as users with fewer than 3 train interactions.

Synthetic cold-start results:

| variant | source | cold_users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 91 | 0.0308 | 0.0231 | 0.1996 | 0.0995 | 0.0767 | 0.9700 | ok |
| e5 | synthetic | 91 | 0.0308 | 0.0242 | 0.2051 | 0.1191 | 0.1051 | 0.9800 | ok |
| e5_rerank | synthetic | 70 | 0.0257 | 0.0257 | 0.2571 | 0.1386 | 0.1039 | 0.9450 | partial_rerank_subset |
| production_hybrid | synthetic | 70 | 0.0314 | 0.0214 | 0.2143 | 0.1236 | 0.0958 | 0.9250 | partial_rerank_subset |

## 9. Sentiment Model Validation

The neural sentiment model evaluates review text classification, not recommendation retrieval directly. It should not be included as a separate recommendation metrics column unless sentiment features directly affect ranking in the evaluated variant.

For sentiment, honest validation requires separate classification metrics such as accuracy, macro-F1, and per-class F1 on labeled reviews. In the current phase, sentiment has smoke coverage and fallback tests only. Without a labeled sentiment dataset, no fake accuracy or F1 should be reported.

## 10. Limitations

- The production/demo DB is too small for statistical significance.
- Synthetic data is controlled and useful for comparison, but it is still simulated.
- There are no manual relevance labels; held-out applications are used as implicit relevance.
- Repeat seeds 42, 43, 44 were not run in this report because CPU reranking is slow.
- Reranker-involved synthetic results were measured on a 100-user subset.
- E5/e5_rerank latency includes batch embedding time; production hybrid latency uses precomputed embeddings, matching the production cache design.
- Sentiment is evaluated separately unless it directly affects ranking.
- LightFM Phase 4 results should be reported as a legacy-vs-LightFM comparison, not as an unconditional improvement.

## 11. How To Reproduce

From `ml-service` with local dependencies installed:

```bash
python scripts/generate_synthetic_eval_data.py --seed 42 --users 500 --opportunities 200 --interactions 5000
python scripts/evaluate_recommendations.py --source synthetic --variants tfidf,e5,e5_rerank,production_hybrid
python scripts/evaluate_recommendations.py --source synthetic --variants tfidf,e5,e5_rerank,production_hybrid_legacy,production_hybrid_lightfm
python scripts/evaluate_recommendations.py --source db --variants tfidf,e5,e5_rerank,production_hybrid --test-days 14
python scripts/evaluate_recommendations.py --source db --variants production_hybrid_legacy,production_hybrid_lightfm --test-days 14
```

If the local Python environment lacks `sentence_transformers`, run evaluation in the Docker image:

```bash
docker run --rm -v ${PWD}/ml-service:/app -v volunex-hf-cache:/root/.cache/huggingface -w /app volunex-ml-service python scripts/evaluate_recommendations.py --source synthetic --variants tfidf,e5,e5_rerank,production_hybrid
docker run --rm -v ${PWD}/ml-service:/app -v volunex-hf-cache:/root/.cache/huggingface -w /app volunex-ml-service python scripts/evaluate_recommendations.py --source synthetic --variants tfidf,e5,e5_rerank,production_hybrid_legacy,production_hybrid_lightfm
docker run --rm --network volunex_default -e EVALUATION_DATABASE_URL=postgresql://volunex:volunex_dev@postgres:5432/volunex -v ${PWD}/ml-service:/app -v volunex-hf-cache:/root/.cache/huggingface -w /app volunex-ml-service python scripts/evaluate_recommendations.py --source db --variants tfidf,e5,e5_rerank,production_hybrid --test-days 14
docker run --rm --network volunex_default -e EVALUATION_DATABASE_URL=postgresql://volunex:volunex_dev@postgres:5432/volunex -v ${PWD}/ml-service:/app -v volunex-hf-cache:/root/.cache/huggingface -w /app volunex-ml-service python scripts/evaluate_recommendations.py --source db --variants production_hybrid_legacy,production_hybrid_lightfm --test-days 14
```

Generated outputs are stored in:

- `ml-service/evaluation_data/`
- `ml-service/evaluation_results/`
