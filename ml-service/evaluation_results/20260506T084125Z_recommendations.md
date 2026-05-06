# Recommendation Evaluation

## Warnings

- Small evaluation set; results are indicative, not statistically robust.
- Small real dataset; DB evaluation is indicative only and not statistically robust.

## Main Table

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | db | 21 | 0.1429 | 0.1619 | 0.2866 | 0.2094 | 0.2755 | 1.0000 | 3.9790 | ok |
| e5 | db | 21 | 0.1238 | 0.1429 | 0.3264 | 0.1979 | 0.2309 | 0.8667 | 843.4340 | ok |
| e5_rerank | db | 21 | 0.1429 | 0.1429 | 0.3158 | 0.2103 | 0.2551 | 0.9000 | 1832.7740 | ok |
| production_hybrid | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | 838.5120 | ok |

## Cold-Start Table

| variant | source | cold_users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | db | 21 | 0.1429 | 0.1619 | 0.2866 | 0.2094 | 0.2755 | 1.0000 | ok |
| e5 | db | 21 | 0.1238 | 0.1429 | 0.3264 | 0.1979 | 0.2309 | 0.8667 | ok |
| e5_rerank | db | 21 | 0.1429 | 0.1429 | 0.3158 | 0.2103 | 0.2551 | 0.9000 | ok |
| production_hybrid | db | 21 | 0.1429 | 0.1571 | 0.3800 | 0.2225 | 0.2050 | 0.9333 | ok |
