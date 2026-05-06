# Recommendation Evaluation

## Warnings


## Main Table

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 395 | 0.0582 | 0.0491 | 0.1918 | 0.1230 | 0.1499 | 1.0000 | 7.3770 | ok |
| e5 | synthetic | 395 | 0.0714 | 0.0549 | 0.2182 | 0.1423 | 0.1711 | 1.0000 | 74.2670 | ok |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1365.2020 | partial_rerank_subset |
| production_hybrid_legacy | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 1037.9300 | partial_rerank_subset |
| production_hybrid_lightfm | synthetic | 100 | 0.0700 | 0.0560 | 0.2217 | 0.1472 | 0.1889 | 0.9650 | 1256.5210 | partial_rerank_subset |

## Cold-Start Table

| variant | source | cold_users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 91 | 0.0308 | 0.0231 | 0.1996 | 0.0995 | 0.0767 | 0.9700 | ok |
| e5 | synthetic | 91 | 0.0308 | 0.0242 | 0.2051 | 0.1191 | 0.1051 | 0.9800 | ok |
| e5_rerank | synthetic | 70 | 0.0257 | 0.0257 | 0.2571 | 0.1386 | 0.1039 | 0.9450 | partial_rerank_subset |
| production_hybrid_legacy | synthetic | 70 | 0.0314 | 0.0214 | 0.2143 | 0.1236 | 0.0958 | 0.9250 | partial_rerank_subset |
| production_hybrid_lightfm | synthetic | 70 | 0.0257 | 0.0214 | 0.2143 | 0.1081 | 0.0769 | 0.9150 | partial_rerank_subset |

## Synthetic fixed subset comparison

| variant | source | users | precision@5 | precision@10 | recall@10 | ndcg@10 | mrr@10 | coverage@10 | avg_latency_ms | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| tfidf | synthetic | 100 | 0.0620 | 0.0540 | 0.2263 | 0.1287 | 0.1337 | 0.9950 | 7.6500 | fixed_subset |
| e5 | synthetic | 100 | 0.0720 | 0.0550 | 0.2265 | 0.1472 | 0.1647 | 0.9900 | 292.7730 | fixed_subset |
| e5_rerank | synthetic | 100 | 0.0700 | 0.0540 | 0.2406 | 0.1510 | 0.1641 | 0.9950 | 1338.6990 | fixed_subset |
| production_hybrid_legacy | synthetic | 100 | 0.0780 | 0.0570 | 0.2247 | 0.1554 | 0.1987 | 0.9700 | 991.0750 | fixed_subset |
| production_hybrid_lightfm | synthetic | 100 | 0.0700 | 0.0560 | 0.2217 | 0.1472 | 0.1889 | 0.9650 | 1146.7000 | fixed_subset |
