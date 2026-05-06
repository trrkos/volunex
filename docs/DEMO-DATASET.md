# Demo Dataset

## Purpose

The Volunex demo dataset is built for local demos, QA smoke checks, and defense walkthroughs. It gives the catalog, recommendations, assistant retrieval, organizer inbox, moderation, reviews, hours, and certificates enough realistic synthetic data to show complete product flows.

## Synthetic Demo Data

This dataset is synthetic/demo data, not production data. It must not be presented as real platform activity.

All seeded demo accounts use safe local domains:

- `@dobro.local`
- `@volunex.local`
- `@example.local`

The seed must remain deterministic and idempotent. Re-running it should update the same `seed-*` records instead of creating duplicates.

## Coverage

Cities:

- Москва
- Санкт-Петербург
- Казань
- Екатеринбург
- Новосибирск

Categories:

- `animals`
- `ecology`
- `children`
- `elderly`
- `health`
- `medicine`
- `education`
- `culture`
- `sport`
- `social`
- `events`
- `online`

Seeded entities:

- Demo users across volunteer, organizer, moderator, and admin flows.
- 20 synthetic organizations with mixed verification states.
- A city/category opportunity matrix with public active records plus draft, hidden, closed, and archived examples.
- Large application history for recommendations and organizer candidate screens.
- Reviews with positive, neutral/mixed, and negative sentiment labels.
- Application conversations, messages, quick replies, assignments, and inbox metadata.
- Moderation reports for opportunity, message, duplicate, and outdated information scenarios.
- Hour entries and certificates for volunteer journey pages.

## Demo Scenarios Covered

- Animal volunteering in Moscow.
- Animal volunteering in Kazan.
- Ecology opportunities on weekends.
- Children mentoring and education.
- Elderly and pensioner support.
- Health and medicine navigation.
- Online volunteering from home.
- Organizer inbox with unread/read-style conversation data.
- Organizer candidate lists with many application statuses.
- Moderation reports with open, in-review, resolved, and rejected states.
- Reviews/sentiment smoke data with non-perfect feedback.
- Hours and certificates for a complete volunteer profile.

## Privacy

- No real personal data is intentionally seeded.
- No real personal email domains are used for seeded users.
- Organization names, contacts, addresses, and phone numbers are synthetic demo values.
- Opportunity images use generated placeholder URLs, not personal photos.

## How To Reseed

From the repository root:

```powershell
npm --prefix backend run seed
```

Do not use `migrate reset` for this dataset. The seed cleanup is scoped to demo prefixes such as `seed-org-*`, `seed-opp-*`, `seed-app-*`, `seed-review-*`, `seed-conv-*`, `seed-msg-*`, `seed-report-*`, `seed-hour-*`, and `seed-cert-*`.

## How To Backfill Embeddings

After reseeding opportunities, run the existing ML backfill script so new opportunities and demo user profiles can participate in pgvector retrieval:

```powershell
$env:DATABASE_URL="postgresql://volunex:volunex_dev@localhost:5432/volunex?schema=public"
python ml-service/scripts/backfill_embeddings.py
```

The script updates rows where embeddings are missing. It does not delete data.

## Limitations

- The dataset is optimized for demo relevance, not statistical realism.
- Local placeholder images are category covers, not real event photography.
- Moderation report targets are limited by the current schema target types.
- Recommendation quality still depends on successful ML service health and embedding backfill.
