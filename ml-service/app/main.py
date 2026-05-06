import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .health import router as health_router
from .routers.assistant import router as assistant_router
from .routers.predictions import router as predictions_router
from .routers.tagging import router as tagging_router
from .routers.dna import router as dna_router
from .routers.crisis import router as crisis_router
from .routers.mission import router as mission_router
from .routers.scheduling import router as scheduling_router
from .matcher import match_candidates
from .models import (
    MatchRequest,
    MatchResponse,
    RecommendRequest,
    RecommendResponse,
    EmbedRequest,
    EmbedResponse,
    AssistantChatRequest,
    AssistantChatResponse,
    CFRecommendRequest,
    CFRecommendResponse,
    HybridRecommendRequest,
    HybridRecommendResponse,
    SentimentAnalyzeRequest,
    SentimentAnalyzeResponse,
    SentimentScore,
    OpportunitySentimentRequest,
    OpportunitySentimentResponse,
    ReviewProfileRequest,
    ReviewProfileResponse,
)
from .recommender import recommend
from .embedder import Embedder
from .rag_assistant import RAGAssistant
from .collaborative_filter import CollaborativeFilter
from .hybrid_recommender import hybrid_recommend
from .sentiment_analyzer import (
    batch_analyze,
    compute_opportunity_sentiment,
)
from .rag_search import natural_search

app = FastAPI(title="Dobro ML Service", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("ALLOWED_ORIGIN", "*")],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(assistant_router)
app.include_router(predictions_router)
app.include_router(tagging_router)
app.include_router(dna_router, prefix="/dna", tags=["dna"])
app.include_router(crisis_router, prefix="/crisis", tags=["crisis"])
app.include_router(mission_router, prefix="/mission", tags=["mission"])
app.include_router(scheduling_router, prefix="/scheduling", tags=["scheduling"])


@app.post("/embed", response_model=EmbedResponse)
def embed_texts(req: EmbedRequest):
    embeddings = Embedder().embed_texts(req.texts, type=req.type)
    if embeddings is None:
        raise HTTPException(status_code=503, detail="Embedding model unavailable")
    return EmbedResponse(embeddings=embeddings.tolist())


@app.post("/assistant/rag-chat", response_model=AssistantChatResponse)
def assistant_rag_chat(req: AssistantChatRequest):
    result = RAGAssistant().answer(
        message=req.message,
        context_items=[item.model_dump() for item in req.context_items],
        conversation_history=[item.model_dump() for item in req.conversation_history],
    )
    return AssistantChatResponse(**result)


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
        volunteer_review_texts=req.volunteerReviewTexts,
        opportunity_review_map=req.opportunityReviewMap,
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


@app.post("/recommendations/cf-only", response_model=HybridRecommendResponse)
def cf_only_recommendations(req: HybridRecommendRequest):
    """CF-only recommender for A/B testing. Disables BERT/semantic scoring."""
    if not req.opportunities:
        return HybridRecommendResponse(
            recommendations=[], algorithmUsed="CF Only", cfAvailable=False, modelInfo={},
        )
    cf_available = len(req.interactions) >= 10
    results = hybrid_recommend(
        volunteer=req.volunteer,
        opportunities=req.opportunities,
        interactions=req.interactions,
        top_n=req.topN,
        weights={"bert": 0.0, "cf": 0.8, "rules": 0.2},
        volunteer_review_texts=req.volunteerReviewTexts,
        opportunity_review_map=req.opportunityReviewMap,
    )
    return HybridRecommendResponse(
        recommendations=results,
        algorithmUsed="CF Only",
        cfAvailable=cf_available,
        modelInfo={"mode": "cf-only", "weights": {"bert": 0.0, "cf": 0.8, "rules": 0.2}},
    )


@app.post("/recommendations/bert-only", response_model=HybridRecommendResponse)
def bert_only_recommendations(req: HybridRecommendRequest):
    """BERT/TF-IDF only recommender for A/B testing. Disables CF scoring."""
    if not req.opportunities:
        return HybridRecommendResponse(
            recommendations=[], algorithmUsed="BERT Only", cfAvailable=False, modelInfo={},
        )
    results = hybrid_recommend(
        volunteer=req.volunteer,
        opportunities=req.opportunities,
        interactions=[],
        top_n=req.topN,
        weights={"bert": 0.8, "cf": 0.0, "rules": 0.2},
        volunteer_review_texts=req.volunteerReviewTexts,
        opportunity_review_map=req.opportunityReviewMap,
    )
    return HybridRecommendResponse(
        recommendations=results,
        algorithmUsed="BERT Only",
        cfAvailable=False,
        modelInfo={"mode": "bert-only", "weights": {"bert": 0.8, "cf": 0.0, "rules": 0.2}},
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
                analysis_method=r.analysis_method,
                neural_label=r.neural_label,
                neural_score=r.neural_score,
                sentiment_model=r.sentiment_model,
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


@app.post("/review-profile", response_model=ReviewProfileResponse)
def get_review_profile(req: ReviewProfileRequest):
    """Extract top keywords from a user's review history via TF-IDF."""
    from sklearn.feature_extraction.text import TfidfVectorizer

    texts = [t for t in req.texts if t and t.strip()]
    if not texts:
        return ReviewProfileResponse(topKeywords=[], totalReviews=0)
    try:
        vectorizer = TfidfVectorizer(min_df=1, ngram_range=(1, 2), max_features=500)
        tfidf = vectorizer.fit_transform(texts)
        feature_names = vectorizer.get_feature_names_out()
        scores = tfidf.sum(axis=0).A1
        top_indices = scores.argsort()[::-1][:20]
        keywords = [str(feature_names[i]) for i in top_indices if scores[i] > 0]
        return ReviewProfileResponse(topKeywords=keywords, totalReviews=len(texts))
    except Exception:
        return ReviewProfileResponse(topKeywords=[], totalReviews=len(texts))


@app.post("/search")
def rag_search(req: dict):
    """Natural language search over opportunities using TF-IDF/BERT embeddings."""
    query = req.get("query", "")
    opportunities = req.get("opportunities", [])
    top_n = int(req.get("topN", 10))
    results = natural_search(query, opportunities, top_n)
    return {"query": query, "results": results, "count": len(results)}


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
        "service": "Dobro ML Service v3.0",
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
