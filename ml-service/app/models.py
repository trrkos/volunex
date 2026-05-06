from __future__ import annotations

from pydantic import BaseModel, Field
from typing import Literal, Optional


class VolunteerProfile(BaseModel):
    userId: str
    city: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    categories: list[str] = []  # from past applications
    skills: list[str] = []
    bio: Optional[str] = None
    embedding: Optional[list[float]] = None


class OpportunityItem(BaseModel):
    id: str
    title: str
    description: str
    city: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    categories: list[str] = []
    skills: list[str] = []
    embedding: Optional[list[float]] = None


class RecommendRequest(BaseModel):
    volunteer: VolunteerProfile
    opportunities: list[OpportunityItem]
    topN: int = 10


class RecommendationResult(BaseModel):
    opportunityId: str
    score: float  # 0.0 – 1.0
    reasons: list[str]  # top-3 human-readable reasons


class RecommendResponse(BaseModel):
    recommendations: list[RecommendationResult]


class EmbedRequest(BaseModel):
    texts: list[str]
    type: Literal["query", "passage"]


class EmbedResponse(BaseModel):
    embeddings: list[list[float]]


class AssistantContextItem(BaseModel):
    id: str
    title: str
    description: str | None = None
    category: str | None = None
    city: str | None = None
    location: str | None = None
    date: str | None = None
    startDate: str | None = None
    organizationName: str | None = None
    url: str | None = None
    detailPath: str | None = None


class AssistantHistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AssistantChatRequest(BaseModel):
    message: str
    context_items: list[AssistantContextItem]
    conversation_history: list[AssistantHistoryMessage] = []
    language: Literal["ru", "en"] | None = None


class AssistantChatResponse(BaseModel):
    answer: str
    method: Literal["rag", "rule_based_fallback"]
    referenced_opportunity_ids: list[str]
    context_count: int
    llm_provider: str | None = None


class CandidateProfile(BaseModel):
    applicationId: str
    userId: str
    city: Optional[str] = None
    categories: list[str] = []
    skills: list[str] = []
    bio: Optional[str] = None


class MatchRequest(BaseModel):
    opportunity: OpportunityItem
    candidates: list[CandidateProfile]


class MatchResult(BaseModel):
    applicationId: str
    userId: str
    score: float
    reasons: list[str]


class MatchResponse(BaseModel):
    matches: list[MatchResult]


# ─── Collaborative Filtering models ───────────────────────

class InteractionRecord(BaseModel):
    """One volunteer-opportunity interaction."""
    userId: str
    opportunityId: str
    weight: float = 1.0  # 1.0=applied, 2.0=approved, 0.5=viewed


class CFRecommendRequest(BaseModel):
    targetUserId: str
    interactions: list[InteractionRecord]  # ALL platform interactions
    opportunityIds: list[str]  # candidates to score
    topN: int = 10


class CFScore(BaseModel):
    opportunityId: str
    score: float  # 0.0–1.0
    similarUsers: int  # how many similar users liked this
    confidence: str  # "high" | "medium" | "low"
    engine: str | None = None


class CFRecommendResponse(BaseModel):
    scores: list[CFScore]
    modelInfo: dict  # metadata about the CF model


# ─── Hybrid models ────────────────────────────────────────

class HybridRecommendRequest(BaseModel):
    volunteer: VolunteerProfile
    opportunities: list[OpportunityItem]
    interactions: list[InteractionRecord] = []
    volunteerReviewTexts: list[str] = []
    opportunityReviewMap: dict[str, list[str]] = {}
    topN: int = 10
    weights: dict | None = None
    bert_weight: float = 0.4
    cf_weight: float = 0.4
    rules_weight: float = 0.2


class ReasonDetail(BaseModel):
    type: str  # "geo_distance" | "review_affinity" | "category" | "city" | "cf" | "bert"
    label: str
    km: Optional[float] = None
    similarity_pct: Optional[int] = None


class HybridScore(BaseModel):
    opportunityId: str
    title: str
    finalScore: float
    bertScore: float | None
    cfScore: float | None
    cf_engine: str | None = None
    cf_score: float | None = None
    ruleScore: float
    rerank_applied: bool = False
    rerank_score: float | None = None
    reasons: list[str]
    reasonDetails: list[ReasonDetail] = []
    algorithm: str  # "hybrid" | "bert_only" | "rules_only"


class HybridRecommendResponse(BaseModel):
    recommendations: list[HybridScore]
    algorithmUsed: str
    cfAvailable: bool
    modelInfo: dict


# ─── Sentiment Analysis models ────────────────────────────────

class ReviewInput(BaseModel):
    text: str | None = None
    rating: int | None = None  # 1–5


class SentimentAnalyzeRequest(BaseModel):
    reviews: list[ReviewInput]
    opportunityId: str | None = None


class SentimentScore(BaseModel):
    sentiment: str  # "positive" | "neutral" | "negative"
    score: float  # 0.0–1.0
    confidence: float
    emotions: list[str]
    aspects: dict
    summary: str
    analysis_method: str = "lexicon_only"
    neural_label: str | None = None
    neural_score: float | None = None
    sentiment_model: str | None = None


class SentimentAnalyzeResponse(BaseModel):
    results: list[SentimentScore]
    aggregate: dict


class OpportunitySentimentRequest(BaseModel):
    opportunityId: str
    reviews: list[ReviewInput]


class OpportunitySentimentResponse(BaseModel):
    opportunityId: str
    overallScore: float | None
    label: str
    reviewCount: int
    positiveRatio: float
    negativeRatio: float
    topEmotions: list[str]
    sentimentBoost: float


# ─── Review Profile models ────────────────────────────────

class ReviewProfileRequest(BaseModel):
    texts: list[str]


class ReviewProfileResponse(BaseModel):
    topKeywords: list[str]
    totalReviews: int
