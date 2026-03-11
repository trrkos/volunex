import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .health import router as health_router
from .matcher import match_candidates
from .models import MatchRequest, MatchResponse, RecommendRequest, RecommendResponse
from .recommender import recommend

app = FastAPI(title="Volunex ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("ALLOWED_ORIGIN", "*")],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

app.include_router(health_router)


@app.post("/recommend", response_model=RecommendResponse)
def get_recommendations(req: RecommendRequest):
    results = recommend(req.volunteer, req.opportunities, req.topN)
    return RecommendResponse(recommendations=results)


@app.post("/match", response_model=MatchResponse)
def get_matches(req: MatchRequest):
    results = match_candidates(req.opportunity, req.candidates)
    return MatchResponse(matches=results)
