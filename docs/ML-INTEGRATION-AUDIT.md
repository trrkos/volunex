# ML Integration QA Audit — Volunex

## SECTION 1 — ML SERVICE CODE (8 checks)

```
[CHECK 1] Pydantic models complete
Status : ✅ PASS
File(s): ml-service/app/models.py
Evidence: All 9 models present: VolunteerProfile, OpportunityItem, RecommendRequest, RecommendationResult, RecommendResponse, CandidateProfile, MatchRequest, MatchResult, MatchResponse. RecommendRequest has topN: int = 10. RecommendationResult/MatchResult have score: float and reasons: list[str].
Risk    : —
Fix     : —
```

```
[CHECK 2] Recommender TF-IDF logic correct
Status : ✅ PASS
File(s): ml-service/app/recommender.py
Evidence: TfidfVectorizer(min_df=1, ngram_range=(1, 2), sublinear_tf=True). cosine_similarity(volunteer_vec, opp_matrix).flatten(). City boost: similarities[i] = min(1.0, similarities[i] + 0.15). Empty volunteer: return [RecommendationResult(..., score=0.5, reasons=["Заполните профиль..."])] for opportunities[:top_n]. top_indices = np.argsort(similarities)[::-1][:top_n]. top_n respected.
Risk    : —
Fix     : —
```

```
[CHECK 3] Matcher logic correct
Status : ✅ PASS
File(s): ml-service/app/matcher.py
Evidence: TfidfVectorizer(min_df=1, ngram_range=(1, 2), sublinear_tf=True). cosine_similarity(opp_vec, candidate_matrix).flatten(). City boost: min(1.0, similarities[i] + 0.15). sorted_indices = np.argsort(similarities)[::-1]. MatchResult(applicationId=c.applicationId, userId=c.userId, score=score, reasons=reasons).
Risk    : —
Fix     : —
```

```
[CHECK 4] FastAPI endpoints correct
Status : ✅ PASS
File(s): ml-service/app/main.py, ml-service/app/health.py
Evidence: POST /recommend (RecommendRequest → RecommendResponse), POST /match (MatchRequest → MatchResponse). app.include_router(health_router) → GET /health. CORSMiddleware with allow_origins=[os.getenv("ALLOWED_ORIGIN", "*")], allow_methods=["POST", "GET"], allow_headers=["*"].
Risk    : —
Fix     : —
```

```
[CHECK 5] Reasons generation — human readable Russian text
Status : ✅ PASS
File(s): ml-service/app/recommender.py, ml-service/app/matcher.py
Evidence: recommender _build_reasons: "Совпадение по категориям", "Совпадение по навыкам", "Ваш город", "Высокое текстовое сходство...", "Частичное сходство...", fallback "Подходит по общим параметрам"; return reasons[:3]. matcher _build_match_reasons: "Категории", "Навыки", "Город совпадает", "Высокое соответствие...", fallback "Базовое соответствие"; return reasons[:3].
Risk    : —
Fix     : —
```

```
[CHECK 6] Dockerfile correct
Status : ✅ PASS
File(s): ml-service/Dockerfile
Evidence: FROM python:3.11-slim. COPY requirements.txt . ; RUN pip install --no-cache-dir -r requirements.txt. COPY app/ ./app/. EXPOSE 8000. CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"].
Risk    : —
Fix     : —
```

```
[CHECK 7] requirements.txt complete
Status : ✅ PASS
File(s): ml-service/requirements.txt
Evidence: fastapi==0.111.0, uvicorn[standard]==0.29.0, scikit-learn==1.4.2, pandas==2.2.2, numpy==1.26.4, pydantic==2.7.1, pydantic-settings==2.2.1, httpx==0.27.0, python-dotenv==1.0.1. No conflicting versions.
Risk    : —
Fix     : —
```

```
[CHECK 8] Edge cases handled
Status : ✅ PASS
File(s): ml-service/app/recommender.py, ml-service/app/matcher.py, ml-service/app/main.py
Evidence: recommender: if not opportunities: return []. try: vectorizer.fit_transform(corpus) except ValueError: return []. matcher: if not candidates: return []. try/except ValueError. main.py: endpoints delegate to recommend()/match_candidates(); no bare raises; FastAPI handles validation and unhandled exceptions.
Risk    : —
Fix     : —
```

---

## SECTION 2 — DOCKER COMPOSE (3 checks)

```
[CHECK 9] ml-service added correctly
Status : ✅ PASS
File(s): docker-compose.yml
Evidence: ml-service service with build context ./ml-service, dockerfile Dockerfile, ports "8000:8000", restart: unless-stopped, networks: [volunex-network]. postgres, redis, backend, web unchanged (only backend env and networks added).
Risk    : —
Fix     : —
```

```
[CHECK 10] ML_SERVICE_URL injected into backend
Status : ✅ PASS
File(s): docker-compose.yml, backend/.env.example
Evidence: backend environment has ML_SERVICE_URL: ${ML_SERVICE_URL:-http://ml-service:8000}. backend/.env.example has "# ML_SERVICE_URL=http://localhost:8000" with comment.
Risk    : —
Fix     : —
```

```
[CHECK 11] docker compose config valid
Status : ✅ PASS
File(s): docker-compose.yml
Evidence: docker compose config runs successfully. All services use network volunex-network. No duplicate service names (postgres, redis, backend, ml-service, web).
Risk    : —
Fix     : —
```

---

## SECTION 3 — NESTJS INTEGRATION (6 checks)

```
[CHECK 12] MlModule and MlService created
Status : ✅ PASS
File(s): backend/src/modules/ml/ml.module.ts, backend/src/modules/ml/ml.service.ts
Evidence: MlModule: providers [MlService], exports [MlService]. MlService: baseUrl from config.get('ML_SERVICE_URL', 'http://localhost:8000'). getRecommendations() POST /recommend with AbortSignal.timeout(5000); catch returns []. getCandidateMatches() POST /match with AbortSignal.timeout(5000); catch returns [].
Risk    : —
Fix     : —
```

```
[CHECK 13] MlModule imported into RecommendationsModule
Status : ✅ PASS
File(s): backend/src/modules/recommendations/recommendations.module.ts
Evidence: imports: [OpportunitiesModule, MlModule].
Risk    : —
Fix     : —
```

```
[CHECK 14] RecommendationsService calls ML correctly
Status : ✅ PASS
File(s): backend/src/modules/recommendations/recommendations.service.ts
Evidence: volunteerProfile: userId, city, categories (preferredCategories from past applications), skills (user?.skills ?? []), bio. opportunitiesForMl from candidateOpps. mlService.getRecommendations({ volunteer, opportunities, topN }). If mlResults.length > 0: sort by mlScore desc; mlScore/mlReasons from mlMap, else null/[]. Else: rule-based sort. Return mlScore, mlReasons on each item. No throw when ML unavailable (MlService returns []).
Risk    : —
Fix     : —
```

```
[CHECK 15] ApplicationsService calls ML for candidate matching
Status : ✅ PASS
File(s): backend/src/modules/applications/applications.service.ts
Evidence: When query.opportunityId && slice.length > 0: candidates from slice (applicationId, userId, city, categories from pastCategoriesByUser, skills, bio). opportunity from row. mlService.getCandidateMatches({ opportunity, candidates }). mlByAppId map; sort by ml?.score ?? -1 desc. toApplicationResponse(row, ml ? { score, reasons } : undefined) → mlScore: ml?.score ?? null, mlReasons: ml?.reasons ?? []. Else branch: items = slice.map(r => toApplicationResponse(r)) → mlScore null, mlReasons [].
Risk    : —
Fix     : —
```

```
[CHECK 16] MlModule imported into ApplicationsModule
Status : ✅ PASS
File(s): backend/src/modules/applications/applications.module.ts
Evidence: imports: [PrismaModule, EventBusModule, MlModule].
Risk    : —
Fix     : —
```

```
[CHECK 17] NestJS lint and tests pass
Status : ✅ PASS
File(s): backend (lint/test run)
Evidence: cd backend && npm run lint exits 0. npm run test exits 0 (auth.service.spec 2 tests). MlService method signatures match: getRecommendations/getCandidateMatches called with correct payloads in recommendations.service and applications.service.
Risk    : —
Fix     : —
```

---

## SECTION 4 — FRONTEND (5 checks)

```
[CHECK 18] Types updated
Status : ✅ PASS
File(s): types.ts, api/contracts.ts
Evidence: types.ts Application has mlScore?: number | null; mlReasons?: string[]. Recommendation item shape (opportunity, reason, mlScore, mlReasons) is in contracts ListRecommendationsResult items; no separate Recommendation type in types.ts but API shape is complete in contracts.
Risk    : —
Fix     : —
```

```
[CHECK 19] api/contracts.ts updated
Status : ✅ PASS
File(s): api/contracts.ts
Evidence: ListRecommendationsResult items: { opportunity, reason, mlScore?, mlReasons? }. ListApplicationsResult = PageResult<Application>; Application (from types) has mlScore, mlReasons.
Risk    : —
Fix     : —
```

```
[CHECK 20] Recommendations page shows ML badge and reasons
Status : ✅ PASS
File(s): components/Recommendations.tsx
Evidence: {mlScore !== null && mlScore !== undefined && ( <div className="... bg-violet-50 border border-violet-200 text-violet-700 ..."> <span>Совпадение {Math.round(mlScore * 100)}%</span> </div> )}. {mlReasons && mlReasons.length > 0 && ( <ul> {mlReasons.map((reason, i) => <li ...><span className="text-violet-400">•</span><span>{reason}</span></li>)} </ul> )}. Null mlScore: condition hides badge (no crash).
Risk    : —
Fix     : —
```

```
[CHECK 21] Applicants page shows ML match badge
Status : ✅ PASS
File(s): components/ManageApplicants.tsx
Evidence: Section label "ML рейтинг" above badge. When app.mlScore != null: green (>=0.7), yellow (>=0.4), gray; "X% совпадение"; app.mlReasons?.[0] as subtitle. When mlScore null: fallback to match (score/reasonKey) or <span className="text-xs text-gray-300">—</span>.
Risk    : —
Fix     : —
```

```
[CHECK 22] api/mock.ts updated
Status : ✅ PASS
File(s): api/mock.ts
Evidence: mockListRecommendations: each item has mlScore: 0.82, mlReasons: ['Совпадение по категориям: экология', 'Ваш город совпадает', 'Высокое текстовое сходство с вашим профилем']. mockListApplications: items mapped with mlScore: 0.75, mlReasons: ['Навыки: помощь']. npm run check:mock exits 0.
Risk    : —
Fix     : —
```

---

## SECTION 5 — INTEGRATION & REGRESSION (3 checks)

```
[CHECK 23] Frontend lint passes
Status : ✅ PASS
File(s): root package.json, Recommendations.tsx, ManageApplicants.tsx
Evidence: npm run lint (eslint + tsc --noEmit) exits 0. Recommendations.tsx and ManageApplicants.tsx use mlScore !== null && mlScore !== undefined and mlReasons?.[0]; null handled without accessing property of null.
Risk    : —
Fix     : —
```

```
[CHECK 24] Graceful degradation verified in code
Status : ✅ PASS
File(s): backend/src/modules/ml/ml.service.ts, backend/src/modules/recommendations/recommendations.service.ts, backend/src/modules/applications/applications.service.ts, components/Recommendations.tsx, components/ManageApplicants.tsx
Evidence: MlService getRecommendations/getCandidateMatches: catch returns []. RecommendationsService: mlScore: ml?.score ?? null, mlReasons: ml?.reasons ?? []. ApplicationsService: toApplicationResponse(..., ml) sets mlScore: ml?.score ?? null, mlReasons: ml?.reasons ?? []. Frontend: conditional render on mlScore !== null && mlScore !== undefined; no property access on null.
Risk    : —
Fix     : —
```

```
[CHECK 25] No existing features broken
Status : ✅ PASS
File(s): e2e/*.spec.ts, backend/src/modules (auth, organizations, etc.), docker-compose.yml, backend/prisma/schema.prisma
Evidence: No changes to e2e test files. auth, organizations, moderation, admin, chat, notifications modules have no MlModule/MlService imports. docker compose config valid. npx prisma validate passes (schema unchanged).
Risk    : —
Fix     : —
```

---

## FINAL OUTPUT

### ML INTEGRATION AUDIT SUMMARY

| # | Check | Status |
|---|-------|--------|
| 1 | Pydantic models complete | ✅ |
| 2 | Recommender TF-IDF logic | ✅ |
| 3 | Matcher logic | ✅ |
| 4 | FastAPI endpoints | ✅ |
| 5 | Russian reasons text | ✅ |
| 6 | Dockerfile correct | ✅ |
| 7 | requirements.txt complete | ✅ |
| 8 | Edge cases handled | ✅ |
| 9 | ml-service in docker-compose | ✅ |
| 10 | ML_SERVICE_URL in backend env | ✅ |
| 11 | docker compose config valid | ✅ |
| 12 | MlModule and MlService | ✅ |
| 13 | MlModule in RecommendationsModule | ✅ |
| 14 | RecommendationsService ML call | ✅ |
| 15 | ApplicationsService ML call | ✅ |
| 16 | MlModule in ApplicationsModule | ✅ |
| 17 | NestJS lint and tests | ✅ |
| 18 | Types updated | ✅ |
| 19 | contracts.ts updated | ✅ |
| 20 | Recommendations page badge | ✅ |
| 21 | Applicants page badge | ✅ |
| 22 | mock.ts updated | ✅ |
| 23 | Frontend lint passes | ✅ |
| 24 | Graceful degradation | ✅ |
| 25 | No regressions | ✅ |

**Score: 25 / 25**

**Verdict:**  
**23–25 ✅ → ML integration complete, ready for demo.**

**Items to fix (if any):** None.
