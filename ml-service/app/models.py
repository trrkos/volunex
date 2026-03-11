from pydantic import BaseModel
from typing import Optional


class VolunteerProfile(BaseModel):
    userId: str
    city: Optional[str] = None
    categories: list[str] = []  # from past applications
    skills: list[str] = []
    bio: Optional[str] = None


class OpportunityItem(BaseModel):
    id: str
    title: str
    description: str
    city: Optional[str] = None
    categories: list[str] = []
    skills: list[str] = []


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
