# Recommendation Evaluation

## Warnings

- Small evaluation set; results are indicative, not statistically robust.
- Small real dataset; DB evaluation is indicative only and not statistically robust.

## Main Table

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production_hybrid_legacy | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | 939.0830 | ok |
| production_hybrid_lightfm | db | 21 | 0.2000 | 0.1476 | 0.3158 | 0.2238 | 0.2988 | 0.9333 | 846.5240 | ok |

## Cold-Start Table

| variant | source | cold_users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| production_hybrid_legacy | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | ok |
| production_hybrid_lightfm | db | 21 | 0.2000 | 0.1476 | 0.3158 | 0.2238 | 0.2988 | 0.9333 | ok |
