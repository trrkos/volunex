"""
Offline evaluation of recommendation algorithms.

Compares TF-IDF, BERT (TF-IDF used as proxy when torch is absent), and Hybrid
on the synthetic dataset produced by generate_dataset.py.

Metrics:
  - Precision@K  — fraction of top-K results that are relevant
  - Recall@K     — fraction of relevant items found in top-K
  - NDCG@K       — normalized discounted cumulative gain (ranking quality)

Usage:
    python experiments/generate_dataset.py           # generate dataset first
    python experiments/evaluate.py
    python experiments/evaluate.py --topk 5 10 20 --out experiments/results
"""

import argparse
import json
import math
import sys
import time
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# ---------------------------------------------------------------------------
# Metric helpers
# ---------------------------------------------------------------------------


def precision_at_k(recommended: list[str], relevant: set[str], k: int) -> float:
    top_k = recommended[:k]
    hits = sum(1 for r in top_k if r in relevant)
    return hits / k if k > 0 else 0.0


def recall_at_k(recommended: list[str], relevant: set[str], k: int) -> float:
    if not relevant:
        return 0.0
    top_k = recommended[:k]
    hits = sum(1 for r in top_k if r in relevant)
    return hits / len(relevant)


def ndcg_at_k(recommended: list[str], relevant: set[str], k: int) -> float:
    top_k = recommended[:k]
    dcg = sum(
        1.0 / math.log2(rank + 2)
        for rank, item in enumerate(top_k)
        if item in relevant
    )
    ideal_hits = min(len(relevant), k)
    idcg = sum(1.0 / math.log2(rank + 2) for rank in range(ideal_hits))
    return dcg / idcg if idcg > 0 else 0.0


# ---------------------------------------------------------------------------
# Algorithm implementations
# ---------------------------------------------------------------------------


def build_corpus(opportunities: list[dict]) -> list[str]:
    texts = []
    for opp in opportunities:
        parts = [
            opp.get("title", ""),
            opp.get("description", ""),
            " ".join(opp.get("categories", [])),
            " ".join(opp.get("skills", [])),
            opp.get("city", ""),
        ]
        texts.append(" ".join(parts))
    return texts


def vol_query(vol: dict) -> str:
    return " ".join([
        vol.get("city", ""),
        " ".join(vol.get("categories", [])),
        " ".join(vol.get("skills", [])),
        vol.get("bio", ""),
    ])


def tfidf_recommend(
    vol: dict,
    opportunities: list[dict],
    top_n: int,
) -> list[str]:
    corpus = build_corpus(opportunities)
    query = vol_query(vol)
    vectorizer = TfidfVectorizer(min_df=1, ngram_range=(1, 2))
    docs = [query] + corpus
    tfidf = vectorizer.fit_transform(docs)
    scores = cosine_similarity(tfidf[0:1], tfidf[1:])[0]
    indexed = sorted(enumerate(scores), key=lambda x: x[1], reverse=True)
    return [opportunities[i]["id"] for i, _ in indexed[:top_n]]


def rules_score(vol: dict, opp: dict) -> float:
    city_score = 1.0 if vol.get("city") == opp.get("city") else 0.0
    vol_cats = set(vol.get("categories", []))
    opp_cats = set(opp.get("categories", []))
    cat_score = len(vol_cats & opp_cats) / max(len(vol_cats | opp_cats), 1)
    vol_skills = set(vol.get("skills", []))
    opp_skills = set(opp.get("skills", []))
    skill_score = len(vol_skills & opp_skills) / max(len(vol_skills | opp_skills), 1)
    return 0.3 * city_score + 0.4 * cat_score + 0.3 * skill_score


def hybrid_recommend(
    vol: dict,
    opportunities: list[dict],
    top_n: int,
    bert_weight: float = 0.4,
    rules_weight: float = 0.6,
) -> list[str]:
    """
    Hybrid = TF-IDF (as BERT proxy) + Rules.
    CF is omitted in offline eval (no real interaction matrix).
    """
    corpus = build_corpus(opportunities)
    query = vol_query(vol)
    vectorizer = TfidfVectorizer(min_df=1, ngram_range=(1, 2))
    docs = [query] + corpus
    tfidf = vectorizer.fit_transform(docs)
    bert_scores = cosine_similarity(tfidf[0:1], tfidf[1:])[0]

    combined = []
    for idx, opp in enumerate(opportunities):
        r = rules_score(vol, opp)
        b = float(bert_scores[idx])
        score = bert_weight * b + rules_weight * r
        combined.append((opp["id"], score))
    combined.sort(key=lambda x: x[1], reverse=True)
    return [opp_id for opp_id, _ in combined[:top_n]]


# ---------------------------------------------------------------------------
# Evaluation loop
# ---------------------------------------------------------------------------


def evaluate_algorithm(
    name: str,
    volunteers: list[dict],
    opportunities: list[dict],
    relevance_map: dict[str, set[str]],
    top_ks: list[int],
    recommend_fn,
) -> dict[str, Any]:
    max_k = max(top_ks)
    results: dict[int, dict[str, list[float]]] = {k: {"P": [], "R": [], "NDCG": []} for k in top_ks}

    t0 = time.time()
    for vol in volunteers:
        rel = relevance_map.get(vol["id"], set())
        if not rel:
            continue
        ranked = recommend_fn(vol, opportunities, max_k)
        for k in top_ks:
            results[k]["P"].append(precision_at_k(ranked, rel, k))
            results[k]["R"].append(recall_at_k(ranked, rel, k))
            results[k]["NDCG"].append(ndcg_at_k(ranked, rel, k))
    elapsed = time.time() - t0

    summary: dict[str, Any] = {"algorithm": name, "elapsed_sec": round(elapsed, 3)}
    for k in top_ks:
        p_mean = float(np.mean(results[k]["P"])) if results[k]["P"] else 0.0
        r_mean = float(np.mean(results[k]["R"])) if results[k]["R"] else 0.0
        ndcg_mean = float(np.mean(results[k]["NDCG"])) if results[k]["NDCG"] else 0.0
        summary[f"P@{k}"] = round(p_mean, 4)
        summary[f"R@{k}"] = round(r_mean, 4)
        summary[f"NDCG@{k}"] = round(ndcg_mean, 4)
    return summary


# ---------------------------------------------------------------------------
# Reporting
# ---------------------------------------------------------------------------


def print_table(results: list[dict], top_ks: list[int]):
    col_width = 10
    metrics = [f"P@{k}" for k in top_ks] + [f"R@{k}" for k in top_ks] + [f"NDCG@{k}" for k in top_ks] + ["elapsed_sec"]
    header = f"{'Algorithm':<20}" + "".join(f"{m:>{col_width}}" for m in metrics)
    print("\n" + "=" * len(header))
    print(header)
    print("=" * len(header))
    for r in results:
        row = f"{r['algorithm']:<20}" + "".join(f"{r.get(m, 0):>{col_width}.4f}" if m != 'elapsed_sec' else f"{r.get(m, 0):>{col_width}.3f}" for m in metrics)
        print(row)
    print("=" * len(header) + "\n")


def save_csv(results: list[dict], path: Path, top_ks: list[int]):
    metrics = ["algorithm"] + [f"P@{k}" for k in top_ks] + [f"R@{k}" for k in top_ks] + [f"NDCG@{k}" for k in top_ks] + ["elapsed_sec"]
    lines = [",".join(metrics)]
    for r in results:
        lines.append(",".join(str(r.get(m, "")) for m in metrics))
    path.write_text("\n".join(lines), encoding="utf-8")
    print(f"CSV saved -> {path}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------


def main():
    parser = argparse.ArgumentParser(description="Evaluate recommendation algorithms offline")
    parser.add_argument("--data", type=str, default="experiments/data")
    parser.add_argument("--out", type=str, default="experiments/results")
    parser.add_argument("--topk", type=int, nargs="+", default=[5, 10, 20])
    args = parser.parse_args()

    data_dir = Path(args.data)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    for fname in ("volunteers.json", "opportunities.json", "relevance.json"):
        if not (data_dir / fname).exists():
            print(f"[ERROR] {data_dir / fname} not found. Run generate_dataset.py first.")
            sys.exit(1)

    volunteers: list[dict] = json.loads((data_dir / "volunteers.json").read_text("utf-8"))
    opportunities: list[dict] = json.loads((data_dir / "opportunities.json").read_text("utf-8"))
    relevance_raw: list[dict] = json.loads((data_dir / "relevance.json").read_text("utf-8"))

    relevance_map: dict[str, set[str]] = {
        r["volunteerId"]: set(r["relevantOpportunities"]) for r in relevance_raw
    }

    n_with_rel = sum(1 for s in relevance_map.values() if s)
    print(f"Dataset: {len(volunteers)} volunteers, {len(opportunities)} opportunities")
    print(f"Volunteers with relevant opportunities: {n_with_rel}")
    print(f"Evaluating K = {args.topk}\n")

    algorithms = [
        ("TF-IDF", tfidf_recommend),
        ("Hybrid (TF-IDF+Rules)", lambda v, o, n: hybrid_recommend(v, o, n, bert_weight=0.5, rules_weight=0.5)),
        ("Rules-only", lambda v, o, n: sorted(
            o, key=lambda opp: rules_score(v, opp), reverse=True
        )[:n] and [x["id"] for x in sorted(o, key=lambda opp: rules_score(v, opp), reverse=True)[:n]]),
    ]

    # Try to include BERT if embed() works (one probe call avoids false positives on import)
    try:
        import sys as _sys
        _sys.path.insert(0, str(Path(__file__).parent.parent / "ml-service"))
        from app.bert_embedder import embed as bert_embed

        _probe = bert_embed(["probe"])
        if _probe is None:
            raise RuntimeError("embed() returned None (set USE_BERT=true, install torch+transformers, fix SSL if downloads fail)")

        def bert_recommend(vol: dict, opps: list[dict], top_n: int) -> list[str]:
            corpus = build_corpus(opps)
            query = vol_query(vol)
            texts = [query] + corpus
            embeddings = bert_embed(texts)
            if embeddings is None:
                return tfidf_recommend(vol, opps, top_n)
            scores = cosine_similarity(embeddings[0:1], embeddings[1:])[0]
            indexed = sorted(enumerate(scores), key=lambda x: x[1], reverse=True)
            return [opps[i]["id"] for i, _ in indexed[:top_n]]

        algorithms.insert(1, ("BERT (rubert-tiny2)", bert_recommend))
        print("BERT embeddings available; added BERT algorithm.")
    except Exception as e:
        print(f"BERT unavailable ({e}), skipping BERT algorithm.")

    all_results = []
    for name, fn in algorithms:
        print(f"Evaluating {name}... ", end="", flush=True)
        result = evaluate_algorithm(name, volunteers, opportunities, relevance_map, args.topk, fn)
        all_results.append(result)
        print(f"done ({result['elapsed_sec']}s)")

    print_table(all_results, args.topk)

    save_csv(all_results, out_dir / "metrics.csv", args.topk)
    (out_dir / "metrics.json").write_text(json.dumps(all_results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"JSON saved -> {out_dir / 'metrics.json'}")

    # Print winner
    best = max(all_results, key=lambda r: r.get(f"NDCG@{args.topk[-1]}", 0))
    print(f"\nBest algorithm by NDCG@{args.topk[-1]}: {best['algorithm']} "
          f"({best[f'NDCG@{args.topk[-1]}']:.4f})")


if __name__ == "__main__":
    main()
