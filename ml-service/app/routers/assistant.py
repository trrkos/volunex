"""
POST /assistant/chat — conversational volunteer assistant.

Uses rule-based NLU + existing TF-IDF RAG search.
No external LLM APIs.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

from ..nlu import IntentClassifier, ResponseGenerator, Intent, build_search_query
from ..rag_search import natural_search

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/assistant", tags=["assistant"])

_classifier = IntentClassifier()
_generator = ResponseGenerator()


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class UserContext(BaseModel):
    city: str | None = None
    skills: list[str] = Field(default_factory=list)
    preferredCategories: list[str] = Field(default_factory=list)


class ChatRequest(BaseModel):
    message: str
    userId: str
    history: list[ChatMessage] = Field(default_factory=list)
    userContext: UserContext | None = None
    opportunities: list[dict[str, Any]] = Field(default_factory=list)


class ChatResponse(BaseModel):
    reply: str
    opportunities: list[dict[str, Any]] | None = None
    intent: str
    followUpSuggestions: list[str]


@router.post("/chat", response_model=ChatResponse)
def assistant_chat(req: ChatRequest) -> ChatResponse:
    intent_result = _classifier.classify(req.message)

    search_results: list[dict[str, Any]] | None = None
    needs_search = intent_result.intent in (
        Intent.SEARCH_OPPORTUNITIES,
        Intent.FILTER_BY_CATEGORY,
        Intent.FILTER_BY_TIME,
        Intent.FOLLOW_UP,
    )

    if needs_search and req.opportunities:
        query = build_search_query(intent_result, req.message)
        raw_results = natural_search(query, req.opportunities, top_n=5)

        if raw_results:
            result_ids = {r["opportunityId"] for r in raw_results}
            search_results = []
            for opp in req.opportunities:
                if opp.get("id") in result_ids:
                    score = next(
                        (r["score"] for r in raw_results if r["opportunityId"] == opp.get("id")),
                        0,
                    )
                    search_results.append({**opp, "relevanceScore": score})
            search_results.sort(key=lambda x: x.get("relevanceScore", 0), reverse=True)

    user_ctx = (
        {
            "city": req.userContext.city,
            "skills": req.userContext.skills,
            "preferredCategories": req.userContext.preferredCategories,
        }
        if req.userContext
        else None
    )

    response = _generator.generate(intent_result, search_results, user_ctx)

    return ChatResponse(
        reply=response["reply"],
        opportunities=response.get("opportunities"),
        intent=intent_result.intent.value,
        followUpSuggestions=response.get("followUpSuggestions", []),
    )
