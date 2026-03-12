import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .health import router as health_router
from .matcher import match_candidates
from .models import (
    MatchRequest,
    MatchResponse,
    RecommendRequest,
    RecommendResponse,
    CFRecommendRequest,
    CFRecommendResponse,
    HybridRecommendRequest,
    HybridRecommendResponse,
    SentimentAnalyzeRequest,
    SentimentAnalyzeResponse,
    SentimentScore,
    OpportunitySentimentRequest,
    OpportunitySentimentResponse,
)
from .recommender import recommend
from .collaborative_filter import CollaborativeFilter
from .hybrid_recommender import hybrid_recommend
from .sentiment_analyzer import (
    batch_analyze,
    compute_opportunity_sentiment,
)

app = FastAPI(title="Volunex ML Service", version="3.0.0")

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


@app.post("/cf-recommend", response_model=CFRecommendResponse)
def cf_recommend_endpoint(req: CFRecommendRequest):
    """
    Pure Collaborative Filtering endpoint.
    Returns CF scores for candidate opportunities.
    """
    cf = CollaborativeFilter(n_factors=20)
    scores = cf.recommend(
        target_user_id=req.targetUserId,
        interactions=req.interactions,
        candidate_opp_ids=req.opportunityIds,
        top_n=req.topN,
    )
    return CFRecommendResponse(
        scores=scores,
        modelInfo={
            "algorithm": "SVD Matrix Factorization",
            "n_factors": 20,
            "interactions_used": len(req.interactions),
            "cf_available": len(req.interactions) >= 10,
        },
    )


@app.post("/hybrid-recommend", response_model=HybridRecommendResponse)
def get_hybrid_recommendations(req: HybridRecommendRequest):
    """
    Hybrid Recommender: BERT Neural Network + CF + Rules.
    Main production endpoint.
    """
    if req.weights and isinstance(req.weights, dict) and all(k in req.weights for k in ("bert", "cf", "rules")):
        weights = {"bert": req.weights["bert"], "cf": req.weights["cf"], "rules": req.weights["rules"]}
    else:
        weights = {"bert": req.bert_weight, "cf": req.cf_weight, "rules": req.rules_weight}
    results = hybrid_recommend(
        volunteer=req.volunteer,
        opportunities=req.opportunities,
        interactions=req.interactions,
        top_n=req.topN,
        weights=weights,
    )

    cf_available = len(req.interactions) >= 10
    algorithms_used = set(r.algorithm for r in results)

    if "hybrid" in algorithms_used:
        algo_label = "Hybrid (BERT + CF + Rules)"
    elif "bert_only" in algorithms_used:
        algo_label = "BERT Neural Network + Rules"
    else:
        algo_label = "Rule-based"

    return HybridRecommendResponse(
        recommendations=results,
        algorithmUsed=algo_label,
        cfAvailable=cf_available,
        modelInfo={
            "bert_model": "TF-IDF + cosine (text similarity)",
            "cf_algorithm": "SVD Matrix Factorization",
            "n_factors": 20,
            "interactions_count": len(req.interactions),
            "weights": weights,
            "cf_threshold": "10+ interactions required",
        },
    )


@app.get("/algorithms")
def list_algorithms():
    """Returns info about all ML algorithms in the system."""
    return {
        "algorithms": [
            {
                "id": "bert",
                "name": "BERT Sentence Transformer",
                "type": "Deep Learning / NLP",
                "model": "TF-IDF + cosine similarity",
                "parameters": "text-based",
                "description": "Semantic text similarity using TF-IDF embeddings",
                "endpoint": "/recommend",
            },
            {
                "id": "cf",
                "name": "Collaborative Filtering (SVD)",
                "type": "Matrix Factorization",
                "description": "Behavior-based: similar users liked similar opportunities",
                "endpoint": "/cf-recommend",
                "requires": "10+ user interactions",
            },
            {
                "id": "hybrid",
                "name": "Hybrid Recommender",
                "type": "Ensemble",
                "description": "BERT (40%) + CF (40%) + Rules (20%)",
                "endpoint": "/hybrid-recommend",
            },
            {
                "id": "sentiment",
                "name": "Sentiment Analysis",
                "type": "NLP / Lexicon-based",
                "description": "Анализ тональности отзывов волонтёров на русском языке",
                "endpoints": ["/sentiment/analyze", "/sentiment/opportunity"],
                "languages": ["ru"],
                "aspects": ["организация", "коммуникация", "команда", "задачи", "результат"],
            },
        ],
    }


@app.post("/sentiment/analyze", response_model=SentimentAnalyzeResponse)
def analyze_sentiment(req: SentimentAnalyzeRequest):
    """Analyze sentiment of one or more reviews."""
    reviews_input = [{"text": r.text, "rating": r.rating} for r in req.reviews]
    results = batch_analyze(reviews_input)
    aggregate = compute_opportunity_sentiment(results)
    return SentimentAnalyzeResponse(
        results=[
            SentimentScore(
                sentiment=r.sentiment,
                score=r.score,
                confidence=r.confidence,
                emotions=r.emotions,
                aspects=r.aspects,
                summary=r.summary,
            )
            for r in results
        ],
        aggregate=aggregate,
    )


@app.post("/sentiment/opportunity", response_model=OpportunitySentimentResponse)
def get_opportunity_sentiment(req: OpportunitySentimentRequest):
    """Get aggregated sentiment profile for an opportunity. Returns sentimentBoost for hybrid recommender."""
    reviews_input = [{"text": r.text, "rating": r.rating} for r in req.reviews]
    results = batch_analyze(reviews_input)
    agg = compute_opportunity_sentiment(results)
    overall = agg.get("overallScore")
    if overall is None:
        boost = 0.0
    else:
        boost = round(max(0.0, (overall - 0.5) * 0.3), 4)
    return OpportunitySentimentResponse(
        opportunityId=req.opportunityId,
        overallScore=agg.get("overallScore"),
        label=agg.get("label", "no_reviews"),
        reviewCount=agg.get("reviewCount", 0),
        positiveRatio=agg.get("positiveRatio", 0.0),
        negativeRatio=agg.get("negativeRatio", 0.0),
        topEmotions=agg.get("topEmotions", []),
        sentimentBoost=boost,
    )


@app.get("/sentiment/demo")
def sentiment_demo():
    """Demo endpoint — analyze hardcoded Russian reviews."""
    demo_reviews = [
        {"text": "Отличная организация, очень дружная команда! Обязательно вернусь.", "rating": 5},
        {"text": "Плохая коммуникация, непонятно что делать. Разочарован.", "rating": 2},
        {"text": "Нормально, ничего особенного. Задачи выполнили.", "rating": 3},
        {"text": "Вдохновляющий опыт! Спасибо организаторам за всё.", "rating": 5},
        {"text": "Не очень понравилось, было скучно.", "rating": 2},
    ]
    results = batch_analyze(demo_reviews)
    agg = compute_opportunity_sentiment(results)
    return {
        "reviews": [
            {
                "text": demo_reviews[i]["text"],
                "rating": demo_reviews[i]["rating"],
                "sentiment": r.sentiment,
                "score": r.score,
                "emotions": r.emotions,
                "aspects": r.aspects,
            }
            for i, r in enumerate(results)
        ],
        "aggregate": agg,
    }


@app.get("/model-info")
def model_info():
    """Returns ML service and algorithm metadata."""
    from .sentiment_analyzer import POSITIVE_WORDS, NEGATIVE_WORDS
    try:
        from .bert_embedder import is_available
        bert_active = is_available()
    except Exception:
        bert_active = False
    return {
        "service": "Volunex ML Service v3.0",
        "algorithms": {
            "bert": {
                "model": "cointegrated/rubert-tiny2 (Transformer)" if bert_active else "TF-IDF + cosine similarity",
                "architecture": "BERT (encoder) + mean pooling" if bert_active else "Bag-of-words",
                "dimensions": "312" if bert_active else "vocabulary-based",
                "languages": "ru" if bert_active else "any",
                "parameters": "~12M (enable with USE_BERT=true)" if not bert_active else "~12M",
            },
            "cf": {
                "algorithm": "SVD Matrix Factorization",
                "n_factors": 20,
                "type": "Collaborative Filtering",
            },
            "hybrid": {
                "type": "Ensemble",
                "weights": {"bert": 0.4, "cf": 0.4, "rules": 0.2},
            },
            "sentiment": {
                "algorithm": "Rule-based + Lexicon",
                "language": "Russian",
                "aspects": 5,
                "emotions": 5,
                "lexicon_size": f"{len(POSITIVE_WORDS) + len(NEGATIVE_WORDS)} words",
            },
        },
        "version": "3.0.0",
    }
