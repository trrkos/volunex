# 05. ML And AI Components

## ML/AI Component Table

| Component | Type | Реализация | Fallback | Где используется |
|---|---|---|---|---|
| E5 embeddings | Neural ML | `intfloat/multilingual-e5-base`, 768 dimensions, sentence-transformers | If precomputed missing, runtime E5; if unavailable, TF-IDF for recommendation similarity | Profile/opportunity semantic similarity, pgvector retrieval |
| pgvector/HNSW | Vector search infrastructure | PostgreSQL `vector(768)` columns, migration `add_pgvector_embeddings` | DB lexical/filtering fallback when embeddings missing | AI-search, assistant retrieval, recommendations |
| Cross-encoder reranking | Neural ML | `cross-encoder/mmarco-mMiniLMv2-L12-H384-v1`, CPU, optional env toggle | If unavailable, base ranking remains | Hybrid recommendations and evaluation variants |
| Neural sentiment | Neural ML | `cointegrated/rubert-tiny-sentiment-balanced`, transformers pipeline | Lexicon sentiment fallback | Reviews sentiment |
| Lexicon sentiment | Rule-based/interpretable layer | Russian sentiment lexicon, negations, intensifiers, aspects/emotions | Baseline fallback always available | Reviews, sentiment aggregate, sentimentBoost |
| LightFM CF | Classical ML | LightFM WARP, content features, normalized candidate scores | Legacy SVD CF or skipped if not enough data | Hybrid recommendations, evaluation |
| Legacy CF | Classical fallback | SVD matrix factorization via scipy | Empty/no CF if data insufficient | `/cf-recommend`, hybrid fallback |
| Hybrid recommender | Ensemble | E5/semantic + CF + rules + review affinity + optional rerank | Rules/semantic fallback depending on available data | Backend recommendations API |
| Intent extraction | Rule-based query understanding | `assistant-query-intent.ts`, synonyms, city/topic/format slots | Clarification response for weak queries | AI-search and assistant |
| RAG assistant | LLM-ready architecture | Retrieval in backend + ML `/assistant/rag-chat`, context-limited prompt | `rule_based_fallback` with referenced context only | ChatAssistant |
| LLM client | Optional provider layer | disabled, Ollama, OpenAI-compatible | disabled by default | RAG assistant |
| Evaluation | Offline metrics | `evaluate_recommendations.py`, synthetic/db sources | Variants marked failed instead of fake fallback numbers | ML evaluation report |

## ML Service Endpoints

| Endpoint | Request | Response | Purpose |
|---|---|---|---|
| `GET /health` | none | status/service/version/bert flag | ML healthcheck |
| `POST /embed` | `{ texts: string[], type: "query"|"passage" }` | `{ embeddings: number[][] }` | E5 embeddings |
| `POST /assistant/rag-chat` | message, context items, conversation history | answer, method, referenced ids, context count, provider | RAG assistant answer/fallback |
| `POST /recommend` | volunteer, opportunities, topN | recommendations with score/reasons | Semantic recommendation baseline |
| `POST /match` | opportunity, candidates | ranked candidate matches | Candidate matching |
| `POST /cf-recommend` | target user, interactions, opportunity ids, topN | CF scores and modelInfo | Pure legacy CF endpoint |
| `POST /hybrid-recommend` | volunteer, opportunities, interactions, review texts/map, weights, topN | hybrid scores, reasons, modelInfo | Production recommendation endpoint |
| `POST /recommendations/cf-only` | hybrid request | hybrid response in CF-only mode | A/B/evaluation |
| `POST /recommendations/bert-only` | hybrid request | hybrid response in BERT-only mode | A/B/evaluation |
| `GET /algorithms` | none | algorithm descriptions | Metadata |
| `POST /sentiment/analyze` | reviews and optional opportunityId | per-review sentiment + aggregate | Review sentiment |
| `POST /sentiment/opportunity` | opportunityId + reviews | aggregate sentiment and sentimentBoost | Opportunity sentiment |
| `GET /sentiment/demo` | none | demo sentiment results | Demo endpoint |
| `POST /review-profile` | review texts | top keywords | Review profile keywords |
| `POST /search` | query, opportunities, topN | natural search results | ML-side natural search |
| `GET /model-info` | none | algorithm/model metadata | Diagnostics |

Additional router modules exist for assistant, predictions, tagging, DNA, crisis, mission and scheduling.

## Recommendations Flow

1. Frontend opens `/recommendations` and calls backend `GET /recommendations`.
2. Backend loads volunteer profile, city/skills/categories/history, candidate active opportunities and interactions.
3. Backend sends candidate payload to ML `/hybrid-recommend`.
4. ML combines semantic score, CF score, rule score, review affinity and optional reranking.
5. Backend sanitizes UI-facing reasons, removes technical markers from visible fields and returns cards.
6. Frontend renders cards with reasons/reasonDetails.

## AI-Search Flow

1. Frontend `/search` sends user phrase to backend `POST /opportunities/search`.
2. Backend extracts intent: categories, city, format, weak query state.
3. For clear queries it applies category/city/format filters before semantic/ranking logic.
4. For weak queries it asks clarification instead of returning random confident cards.
5. Backend returns matched opportunities, relevance labels/scores and safe explanation.
6. Frontend displays cards without raw category keys.

## Assistant Flow

1. Frontend `ChatAssistant` stores local conversation history and quick-action state.
2. User sends a message or typed quick action.
3. Frontend avoids sending service quick-action labels such as `Уточнить город` and `Показать другие темы` as search queries.
4. Backend `POST /assistant/chat` receives message plus fresh client history.
5. Backend merges conversation slots: last topic, last city, last format and last meaningful query.
6. Backend retrieves context opportunities from DB using intent-aware filters.
7. Backend calls ML `/assistant/rag-chat` with message, context items and recent history.
8. ML uses configured LLM if available, otherwise deterministic fallback.
9. Backend returns answer, context count, referencedOpportunityIds and cards.

## Sentiment Flow

1. Volunteer submits review.
2. Backend review flow can call ML `/sentiment/analyze`.
3. ML tries neural sentiment if enabled.
4. Lexicon analyzer provides aspects/emotions/summary and fallback label.
5. Review sentiment fields can store label, score, emotions, aspects and `analyzedAt`.
6. Opportunity sentiment aggregate can contribute `sentimentBoost` for recommendations.

## Current Runtime Notes

- ML `/health` reports `bert_enabled=false` in the local Docker environment.
- The newer E5 `Embedder` is independent from the older `USE_BERT` toggle and loads `intfloat/multilingual-e5-base` lazily when `/embed` or E5 code paths need it.
- `LLM_PROVIDER=disabled` is the default; assistant fallback is expected and valid for demo if no local/external LLM is configured.

## Classification For Diploma

| Feature | Classification |
|---|---|
| E5 embeddings | Neural NLP representation learning |
| Cross-encoder reranking | Neural ranking model |
| Neural sentiment | Neural text classification |
| LightFM | Classical recommender / matrix factorization with content features |
| Legacy SVD CF | Classical collaborative filtering |
| TF-IDF | Classical NLP baseline |
| Intent extraction / slot filling | Rule-based query understanding |
| RAG assistant | Retrieval-augmented LLM-ready architecture |
| Rule-based assistant fallback | Deterministic fallback, not generative AI |
