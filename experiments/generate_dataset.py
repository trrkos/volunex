"""
Synthetic dataset generator for offline ML evaluation.

Generates volunteers, opportunities, interactions, and relevance labels
to evaluate recommendation algorithms (TF-IDF, BERT, Hybrid).

Usage:
    python experiments/generate_dataset.py
    python experiments/generate_dataset.py --volunteers 200 --opportunities 100 --seed 42

Output:
    experiments/data/volunteers.json
    experiments/data/opportunities.json
    experiments/data/interactions.json
    experiments/data/relevance.json   ← ground truth for evaluation
"""

import argparse
import json
import os
import random
from pathlib import Path

# ---------------------------------------------------------------------------
# Domain vocabulary
# ---------------------------------------------------------------------------

CATEGORIES = [
    "экология", "образование", "здоровье", "спорт", "искусство",
    "социальная поддержка", "животные", "ИТ", "наука", "культура",
]

SKILLS = [
    "общение", "организация", "дизайн", "программирование", "обучение",
    "медицина", "фотография", "перевод", "транспорт", "строительство",
]

CITIES = ["Москва", "Санкт-Петербург", "Казань", "Екатеринбург", "Новосибирск", "Краснодар"]

ADJECTIVES = [
    "Городская", "Районная", "Международная", "Местная", "Общественная",
    "Молодёжная", "Экологическая", "Культурная", "Спортивная", "Социальная",
]

OPPORTUNITY_TEMPLATES = [
    "{adj} акция по уборке {cat}",
    "Волонтёрство в сфере {cat}",
    "Помощь организации в области {cat}",
    "Проект по развитию {cat} в городе",
    "Обучение навыкам {cat}",
    "{adj} инициатива: {cat}",
    "Поддержка направления {cat}",
]

DESCRIPTIONS = [
    "Требуются активные волонтёры с желанием помочь. Опыт приветствуется.",
    "Присоединяйтесь к нашей команде и внесите вклад в развитие сообщества.",
    "Ищем неравнодушных людей для участия в важном социальном проекте.",
    "Отличная возможность получить новые навыки и познакомиться с единомышленниками.",
    "Ваша помощь очень важна! Вместе мы сделаем город лучше.",
    "Уникальный опыт волонтёрской деятельности в дружной команде.",
    "Принимаем волонтёров всех возрастов и уровней подготовки.",
]


# ---------------------------------------------------------------------------
# Generators
# ---------------------------------------------------------------------------

def generate_volunteers(n: int, rng: random.Random) -> list[dict]:
    volunteers = []
    for i in range(n):
        n_cats = rng.randint(1, 3)
        n_skills = rng.randint(1, 4)
        volunteers.append({
            "id": f"vol_{i:04d}",
            "city": rng.choice(CITIES),
            "categories": rng.sample(CATEGORIES, n_cats),
            "skills": rng.sample(SKILLS, n_skills),
            "bio": rng.choice(DESCRIPTIONS),
        })
    return volunteers


def generate_opportunities(n: int, rng: random.Random) -> list[dict]:
    opps = []
    for i in range(n):
        cat = rng.choice(CATEGORIES)
        adj = rng.choice(ADJECTIVES)
        template = rng.choice(OPPORTUNITY_TEMPLATES)
        title = template.format(adj=adj, cat=cat)
        n_skills = rng.randint(1, 3)
        opps.append({
            "id": f"opp_{i:04d}",
            "title": title,
            "description": rng.choice(DESCRIPTIONS),
            "city": rng.choice(CITIES),
            "categories": [cat] + (rng.sample([c for c in CATEGORIES if c != cat], rng.randint(0, 2))),
            "skills": rng.sample(SKILLS, n_skills),
        })
    return opps


def compute_relevance(vol: dict, opp: dict) -> float:
    """
    Ground-truth relevance score [0, 1] based on overlap of:
    - city (0.3 weight)
    - categories (0.4 weight)
    - skills (0.3 weight)
    """
    city_match = 1.0 if vol["city"] == opp["city"] else 0.0

    vol_cats = set(vol["categories"])
    opp_cats = set(opp["categories"])
    cat_overlap = len(vol_cats & opp_cats) / max(len(vol_cats | opp_cats), 1)

    vol_skills = set(vol["skills"])
    opp_skills = set(opp["skills"])
    skill_overlap = len(vol_skills & opp_skills) / max(len(vol_skills | opp_skills), 1)

    return round(0.3 * city_match + 0.4 * cat_overlap + 0.3 * skill_overlap, 4)


def generate_interactions(
    volunteers: list[dict],
    opportunities: list[dict],
    rng: random.Random,
    interaction_rate: float = 0.08,
) -> list[dict]:
    """
    Simulate past volunteer–opportunity interactions.
    Only ~interaction_rate fraction of all pairs get an interaction.
    """
    interactions = []
    for vol in volunteers:
        for opp in opportunities:
            if rng.random() > interaction_rate:
                continue
            rel = compute_relevance(vol, opp)
            # Bias: more relevant pairs are more likely to get high ratings
            rating = min(5, max(1, int(1 + 4 * rel + rng.gauss(0, 0.5))))
            interactions.append({
                "userId": vol["id"],
                "opportunityId": opp["id"],
                "rating": rating,
            })
    return interactions


def generate_relevance_labels(
    volunteers: list[dict],
    opportunities: list[dict],
) -> list[dict]:
    """
    For each volunteer, compute relevance against all opportunities.
    This is the ground truth used for Precision@K / NDCG evaluation.
    Relevance threshold: score >= 0.3 → relevant.
    """
    labels = []
    for vol in volunteers:
        opp_scores = [
            {"opportunityId": opp["id"], "relevance": compute_relevance(vol, opp)}
            for opp in opportunities
        ]
        opp_scores.sort(key=lambda x: x["relevance"], reverse=True)
        labels.append({
            "volunteerId": vol["id"],
            "relevantOpportunities": [
                o["opportunityId"] for o in opp_scores if o["relevance"] >= 0.3
            ],
            "scores": opp_scores,
        })
    return labels


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Generate synthetic Volunex dataset")
    parser.add_argument("--volunteers", type=int, default=100)
    parser.add_argument("--opportunities", type=int, default=60)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--out", type=str, default="experiments/data")
    args = parser.parse_args()

    rng = random.Random(args.seed)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    print(f"Generating {args.volunteers} volunteers, {args.opportunities} opportunities…")
    volunteers = generate_volunteers(args.volunteers, rng)
    opportunities = generate_opportunities(args.opportunities, rng)
    interactions = generate_interactions(volunteers, opportunities, rng)
    relevance = generate_relevance_labels(volunteers, opportunities)

    (out_dir / "volunteers.json").write_text(json.dumps(volunteers, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "opportunities.json").write_text(json.dumps(opportunities, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "interactions.json").write_text(json.dumps(interactions, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "relevance.json").write_text(json.dumps(relevance, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"  Volunteers:   {len(volunteers)}")
    print(f"  Opportunities:{len(opportunities)}")
    print(f"  Interactions: {len(interactions)}")
    print(f"  Relevance:    {len(relevance)} volunteer profiles")
    print(f"Saved to {out_dir}/")


if __name__ == "__main__":
    main()
