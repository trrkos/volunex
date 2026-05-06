from __future__ import annotations

import argparse
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT_DIR = ROOT / "evaluation_data"

CATEGORIES = [
    "ecology",
    "children",
    "elderly",
    "animals",
    "education",
    "culture",
    "sport",
    "medicine",
]

CITIES = {
    "Москва": (55.7558, 37.6173),
    "Санкт-Петербург": (59.9311, 30.3609),
    "Казань": (55.7961, 49.1064),
    "Екатеринбург": (56.8389, 60.6057),
    "Новосибирск": (55.0084, 82.9357),
}

SKILLS_BY_CATEGORY = {
    "ecology": ["sorting", "cleanup", "gardening", "eco education"],
    "children": ["mentoring", "teaching", "games", "child care"],
    "elderly": ["care", "conversation", "delivery", "support"],
    "animals": ["animal care", "walking", "shelter", "fundraising"],
    "education": ["teaching", "tutoring", "public speaking", "content"],
    "culture": ["events", "museum", "photography", "guiding"],
    "sport": ["coaching", "events", "first aid", "logistics"],
    "medicine": ["first aid", "care", "coordination", "support"],
}


def _jitter(value: float, rng: random.Random, amount: float = 0.05) -> float:
    return round(value + rng.uniform(-amount, amount), 6)


def _make_users(count: int, rng: random.Random) -> list[dict[str, Any]]:
    users = []
    city_names = list(CITIES.keys())
    for index in range(count):
        preferred = rng.sample(CATEGORIES, k=rng.choice([1, 2, 2, 3]))
        city = rng.choice(city_names)
        skills = sorted(
            set(
                skill
                for category in preferred
                for skill in rng.sample(SKILLS_BY_CATEGORY[category], k=2)
            )
        )
        lat, lng = CITIES[city]
        users.append(
            {
                "id": f"user_{index:04d}",
                "city": city,
                "lat": _jitter(lat, rng),
                "lng": _jitter(lng, rng),
                "preferred_categories": preferred,
                "skills": skills[:6],
                "bio": f"Interested in {' '.join(preferred)} volunteer projects in {city}.",
            }
        )
    return users


def _make_opportunities(count: int, rng: random.Random) -> list[dict[str, Any]]:
    opportunities = []
    city_names = list(CITIES.keys())
    for index in range(count):
        category = rng.choice(CATEGORIES)
        secondary = rng.choice([None, None, rng.choice(CATEGORIES)])
        categories = [category] if secondary is None or secondary == category else [category, secondary]
        city = rng.choice(city_names)
        skills = sorted(
            set(
                skill
                for item_category in categories
                for skill in rng.sample(SKILLS_BY_CATEGORY[item_category], k=2)
            )
        )
        lat, lng = CITIES[city]
        popularity = rng.lognormvariate(0.0, 0.75)
        opportunities.append(
            {
                "id": f"opp_{index:04d}",
                "title": f"{category.title()} volunteer opportunity {index}",
                "description": (
                    f"Help with {category} tasks in {city}. "
                    f"This project needs volunteers with {', '.join(skills[:3])}."
                ),
                "city": city,
                "lat": _jitter(lat, rng, 0.08),
                "lng": _jitter(lng, rng, 0.08),
                "categories": categories,
                "category": category,
                "skills": skills,
                "tags": skills + categories,
                "popularity": round(popularity, 4),
                "created_at": "2026-01-01T00:00:00+00:00",
            }
        )
    return opportunities


def _date_in_range(rng: random.Random, start: datetime, days: int) -> str:
    offset = timedelta(days=rng.randrange(days), seconds=rng.randrange(24 * 3600))
    return (start + offset).isoformat()


def _build_user_quotas(user_count: int, interaction_count: int, rng: random.Random) -> dict[int, int]:
    cold_count = max(1, int(user_count * 0.2))
    active_count = max(1, int(user_count * 0.2))
    quotas: dict[int, int] = {}

    for index in range(user_count):
        if index < cold_count:
            quotas[index] = rng.randint(1, 3)
        elif index < cold_count + active_count:
            quotas[index] = rng.randint(20, 35)
        else:
            quotas[index] = rng.randint(5, 12)

    adjustable = [index for index in range(cold_count, user_count)]
    while sum(quotas.values()) > interaction_count:
        index = rng.choice(adjustable)
        if quotas[index] > 1:
            quotas[index] -= 1
    while sum(quotas.values()) < interaction_count:
        index = rng.choice(adjustable)
        quotas[index] += 1
    return quotas


def _opportunity_weight(user: dict[str, Any], opportunity: dict[str, Any]) -> float:
    preferred = set(user["preferred_categories"])
    categories = set(opportunity["categories"])
    skills = set(user["skills"])
    opp_skills = set(opportunity["skills"])
    weight = float(opportunity["popularity"])
    if preferred & categories:
        weight *= 5.0
    if user["city"] == opportunity["city"]:
        weight *= 2.5
    if skills & opp_skills:
        weight *= 1.8
    return max(weight, 0.001)


def generate_dataset(
    seed: int = 42,
    users_count: int = 500,
    opportunities_count: int = 200,
    interactions_count: int = 5000,
) -> dict[str, Any]:
    rng = random.Random(seed)
    users = _make_users(users_count, rng)
    opportunities = _make_opportunities(opportunities_count, rng)
    quotas = _build_user_quotas(users_count, interactions_count, rng)

    train_start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    test_start = datetime(2026, 3, 18, tzinfo=timezone.utc)
    seen_pairs: set[tuple[str, str]] = set()
    applications: list[dict[str, Any]] = []

    weights_by_user = [
        [_opportunity_weight(user, opportunity) for opportunity in opportunities]
        for user in users
    ]

    for user_index, quota in quotas.items():
        user = users[user_index]
        user_weights = weights_by_user[user_index]
        for local_index in range(quota):
            for _ in range(opportunities_count * 2):
                opportunity = rng.choices(opportunities, weights=user_weights, k=1)[0]
                pair = (user["id"], opportunity["id"])
                if pair not in seen_pairs:
                    seen_pairs.add(pair)
                    break
            else:
                remaining = [opp for opp in opportunities if (user["id"], opp["id"]) not in seen_pairs]
                if not remaining:
                    continue
                opportunity = rng.choice(remaining)
                seen_pairs.add((user["id"], opportunity["id"]))

            is_cold = user_index < max(1, int(users_count * 0.2))
            is_test = (local_index == quota - 1 and quota > 1) if is_cold else rng.random() < 0.2
            applied_at = (
                _date_in_range(rng, test_start, 14)
                if is_test
                else _date_in_range(rng, train_start, 76)
            )
            status = rng.choices(
                ["PENDING", "APPROVED", "COMPLETED", "REJECTED"],
                weights=[0.45, 0.3, 0.15, 0.1],
                k=1,
            )[0]
            weight = 2.0 if status in {"APPROVED", "COMPLETED"} else 1.0 if status == "PENDING" else 0.3
            applications.append(
                {
                    "id": f"app_{len(applications):05d}",
                    "user_id": user["id"],
                    "volunteerId": user["id"],
                    "opportunity_id": opportunity["id"],
                    "opportunityId": opportunity["id"],
                    "status": status,
                    "weight": weight,
                    "applied_at": applied_at,
                    "appliedDate": applied_at,
                    "created_at": applied_at,
                }
            )

    applications.sort(key=lambda item: item["applied_at"])
    for index, application in enumerate(applications):
        application["id"] = f"app_{index:05d}"

    return {
        "metadata": {
            "seed": seed,
            "users": users_count,
            "opportunities": opportunities_count,
            "applications": len(applications),
        },
        "users": users,
        "opportunities": opportunities,
        "applications": applications,
    }


def write_dataset(dataset: dict[str, Any], output: Path) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(dataset, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate synthetic recommendation evaluation data.")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--users", type=int, default=500)
    parser.add_argument("--opportunities", type=int, default=200)
    parser.add_argument("--interactions", type=int, default=5000)
    parser.add_argument("--output", type=Path, default=None)
    args = parser.parse_args()

    dataset = generate_dataset(args.seed, args.users, args.opportunities, args.interactions)
    output = args.output or DEFAULT_OUTPUT_DIR / f"synthetic_eval_seed{args.seed}.json"
    write_dataset(dataset, output)
    print(
        json.dumps(
            {
                "output": str(output),
                "users": len(dataset["users"]),
                "opportunities": len(dataset["opportunities"]),
                "applications": len(dataset["applications"]),
                "seed": args.seed,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
