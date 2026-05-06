# Recommendation Evaluation

## Warnings


## Main Table

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 395 | 0.0582 | 0.0491 | 0.1918 | 0.1230 | 0.1499 | 1.0000 | 7.6060 | ok |
| e5 | synthetic | 395 | 0.0714 | 0.0549 | 0.2182 | 0.1423 | 0.1711 | 1.0000 | 67.1290 | ok |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1309.3960 | partial_rerank_subset |
| production_hybrid | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 953.3340 | partial_rerank_subset |

## Cold-Start Table

| variant | source | cold_users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 91 | 0.0308 | 0.0231 | 0.1996 | 0.0995 | 0.0767 | 0.9700 | ok |
| e5 | synthetic | 91 | 0.0308 | 0.0242 | 0.2051 | 0.1191 | 0.1051 | 0.9800 | ok |
| e5_rerank | synthetic | 70 | 0.0257 | 0.0257 | 0.2571 | 0.1386 | 0.1039 | 0.9450 | partial_rerank_subset |
| production_hybrid | synthetic | 70 | 0.0314 | 0.0214 | 0.2143 | 0.1236 | 0.0958 | 0.9250 | partial_rerank_subset |

## Synthetic reranker subset comparison

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 100 | 0.0620 | 0.0540 | 0.2263 | 0.1287 | 0.1337 | 0.9950 | 7.6910 | fixed_subset |
| e5 | synthetic | 100 | 0.0720 | 0.0550 | 0.2265 | 0.1472 | 0.1647 | 0.9900 | 264.7480 | fixed_subset |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1289.1480 | fixed_subset |
| production_hybrid | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 919.2510 | fixed_subset |
