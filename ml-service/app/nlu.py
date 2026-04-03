"""
Rule-based NLU engine for the volunteer assistant chatbot.

Pure Python, no external LLM APIs. Uses pattern matching for intent
classification and template-based response generation.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Any


class Intent(str, Enum):
    SEARCH_OPPORTUNITIES = "search_opportunities"
    FILTER_BY_CATEGORY = "filter_by_category"
    FILTER_BY_TIME = "filter_by_time"
    ASK_ABOUT_PROCESS = "ask_about_process"
    GREETING = "greeting"
    FOLLOW_UP = "follow_up"
    THANKS = "thanks"
    UNKNOWN = "unknown"


@dataclass
class IntentResult:
    intent: Intent
    confidence: float
    entities: dict[str, Any] = field(default_factory=dict)


_INTENT_PATTERNS: dict[Intent, list[str]] = {
    Intent.GREETING: [
        r"\b(hello|hi|hey|привет|здравствуй|добрый\s*день|добрый\s*вечер|доброе\s*утро)\b",
    ],
    Intent.SEARCH_OPPORTUNITIES: [
        r"\b(find|looking\s*for|want\s*to\s*volunteer|help\s*with|interested\s*in|show\s*me)\b",
        r"\b(найти|ищу|хочу\s*помо[чгг]|хочу\s*волонтёр|покажи|подбери|подскаж|посоветуй|предложи|порекомендуй)\b",
        r"\b(где\s*можно|какие\s*есть|что\s*есть|есть\s*ли)\b",
    ],
    Intent.FILTER_BY_CATEGORY: [
        r"\b(ecology|ecolog|children|kids|animals|elderly|education|environment)\b",
        r"\b(эколог|дети|детьми|животн|пожил|старш|образован|обучени|природ|социальн|культур|спорт|голодающ|еда|питани)\b",
    ],
    Intent.FILTER_BY_TIME: [
        r"\b(weekend|evenings?|remote|online|morning)\b",
        r"\b(выходн|вечер|удалённ|удаленн|онлайн|утр[оа]|дистанц)\b",
    ],
    Intent.ASK_ABOUT_PROCESS: [
        r"\b(how\s*to\s*apply|how\s*does\s*it\s*work|what\s*do\s*i\s*need|registration)\b",
        r"\b(как\s*(подать|записаться|зарегистрироваться|откликнуться|участвовать|начать|попасть|присоединиться))\b",
        r"\b(процесс|шаги|этапы|условия|требования)\b",
    ],
    Intent.FOLLOW_UP: [
        r"\b(show\s*more|anything\s*else|other\s*options|next|more)\b",
        r"\b(ещё|покажи\s*ещё|другие\s*варианты|что-нибудь\s*ещё|другое|больше)\b",
    ],
    Intent.THANKS: [
        r"\b(thanks?|thank\s*you|спасибо|благодар)\b",
    ],
}

_CATEGORY_MAP: dict[str, str] = {
    "ecology": "Экология",
    "ecolog": "Экология",
    "environment": "Экология",
    "эколог": "Экология",
    "природ": "Экология",
    "children": "Образование",
    "kids": "Образование",
    "дети": "Образование",
    "детьми": "Образование",
    "education": "Образование",
    "образован": "Образование",
    "обучени": "Образование",
    "animals": "Помощь животным",
    "животн": "Помощь животным",
    "elderly": "Социальная помощь",
    "пожил": "Социальная помощь",
    "старш": "Социальная помощь",
    "социальн": "Социальная помощь",
    "культур": "Культура",
    "спорт": "Спорт",
    "голодающ": "Помощь голодающим",
    "еда": "Помощь голодающим",
    "питани": "Помощь голодающим",
}

_TIME_FILTER_MAP: dict[str, str] = {
    "weekend": "weekend",
    "выходн": "weekend",
    "evening": "evening",
    "вечер": "evening",
    "remote": "remote",
    "online": "remote",
    "удалённ": "remote",
    "удаленн": "remote",
    "онлайн": "remote",
    "дистанц": "remote",
    "morning": "morning",
    "утр": "morning",
}


class IntentClassifier:
    """Pattern-based intent classifier."""

    def classify(self, text: str) -> IntentResult:
        lower = text.lower().strip()
        scores: dict[Intent, float] = {}

        for intent, patterns in _INTENT_PATTERNS.items():
            for pattern in patterns:
                if re.search(pattern, lower, re.IGNORECASE):
                    scores[intent] = scores.get(intent, 0) + 1.0

        if not scores:
            return IntentResult(intent=Intent.UNKNOWN, confidence=0.0)

        best = max(scores, key=lambda k: scores[k])
        entities: dict[str, Any] = {}

        if best in (Intent.SEARCH_OPPORTUNITIES, Intent.FILTER_BY_CATEGORY):
            cats = self._extract_categories(lower)
            if cats:
                entities["categories"] = cats
                if best == Intent.SEARCH_OPPORTUNITIES:
                    best = Intent.FILTER_BY_CATEGORY

        if best == Intent.FILTER_BY_TIME:
            time_filters = self._extract_time_filters(lower)
            if time_filters:
                entities["time_filters"] = time_filters

        if best == Intent.SEARCH_OPPORTUNITIES:
            entities["query"] = text.strip()

        confidence = min(scores[best] / 2.0, 1.0)
        return IntentResult(intent=best, confidence=confidence, entities=entities)

    @staticmethod
    def _extract_categories(text: str) -> list[str]:
        found: list[str] = []
        for keyword, category in _CATEGORY_MAP.items():
            if re.search(rf"\b{keyword}", text, re.IGNORECASE) and category not in found:
                found.append(category)
        return found

    @staticmethod
    def _extract_time_filters(text: str) -> list[str]:
        found: list[str] = []
        for keyword, filt in _TIME_FILTER_MAP.items():
            if re.search(rf"\b{keyword}", text, re.IGNORECASE) and filt not in found:
                found.append(filt)
        return found


_GREETING_RESPONSES = [
    "Привет! Я — ваш волонтёрский ассистент. Расскажите, что вас интересует, и я подберу подходящие возможности.",
    "Здравствуйте! Я помогу найти идеальную волонтёрскую возможность. Чем вы хотели бы заниматься?",
]

_PROCESS_RESPONSE = (
    "Вот как это работает:\n"
    "1. Найдите интересную возможность (я могу помочь!)\n"
    "2. Нажмите «Откликнуться» на странице возможности\n"
    "3. Заполните короткую анкету\n"
    "4. Организатор рассмотрит заявку и свяжется с вами\n\n"
    "Хотите, чтобы я подобрал что-нибудь для вас?"
)

_THANKS_RESPONSE = "Рад помочь! Если будут ещё вопросы — обращайтесь."

_UNKNOWN_RESPONSE = (
    "Я пока не совсем понял запрос. Попробуйте описать, "
    "какое волонтёрство вас интересует, или выберите один из вариантов ниже."
)

_DEFAULT_SUGGESTIONS = [
    "Найти возможности рядом",
    "Экология и природа",
    "Как подать заявку?",
]


class ResponseGenerator:
    """Template-based response generation."""

    def generate(
        self,
        intent_result: IntentResult,
        search_results: list[dict[str, Any]] | None = None,
        user_context: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        intent = intent_result.intent

        if intent == Intent.GREETING:
            import random
            return {
                "reply": random.choice(_GREETING_RESPONSES),
                "opportunities": None,
                "followUpSuggestions": self._greeting_suggestions(user_context),
            }

        if intent == Intent.ASK_ABOUT_PROCESS:
            return {
                "reply": _PROCESS_RESPONSE,
                "opportunities": None,
                "followUpSuggestions": [
                    "Найти возможности",
                    "Экология",
                    "Образование",
                ],
            }

        if intent == Intent.THANKS:
            return {
                "reply": _THANKS_RESPONSE,
                "opportunities": None,
                "followUpSuggestions": _DEFAULT_SUGGESTIONS,
            }

        if intent in (
            Intent.SEARCH_OPPORTUNITIES,
            Intent.FILTER_BY_CATEGORY,
            Intent.FILTER_BY_TIME,
            Intent.FOLLOW_UP,
        ):
            return self._search_response(intent_result, search_results, user_context)

        return {
            "reply": _UNKNOWN_RESPONSE,
            "opportunities": None,
            "followUpSuggestions": _DEFAULT_SUGGESTIONS,
        }

    def _search_response(
        self,
        intent_result: IntentResult,
        search_results: list[dict[str, Any]] | None,
        user_context: dict[str, Any] | None,
    ) -> dict[str, Any]:
        if search_results:
            count = len(search_results)
            word = self._pluralize(count)
            reply = f"Нашёл {count} {word}! Вот лучшие варианты:"
            suggestions = self._result_suggestions(search_results, user_context)
        else:
            reply = "К сожалению, по вашему запросу ничего не нашлось. Попробуйте другие критерии."
            suggestions = _DEFAULT_SUGGESTIONS

        return {
            "reply": reply,
            "opportunities": search_results,
            "followUpSuggestions": suggestions,
        }

    @staticmethod
    def _pluralize(n: int) -> str:
        if 11 <= n % 100 <= 19:
            return "возможностей"
        last = n % 10
        if last == 1:
            return "возможность"
        if 2 <= last <= 4:
            return "возможности"
        return "возможностей"

    @staticmethod
    def _greeting_suggestions(user_context: dict[str, Any] | None) -> list[str]:
        suggestions = []
        if user_context:
            cats = user_context.get("preferredCategories", [])
            if cats:
                suggestions.append(cats[0])
            city = user_context.get("city")
            if city:
                suggestions.append(f"Возможности в {city}")
        suggestions.append("Показать все возможности")
        return suggestions[:3] or _DEFAULT_SUGGESTIONS

    @staticmethod
    def _result_suggestions(
        results: list[dict[str, Any]],
        user_context: dict[str, Any] | None,
    ) -> list[str]:
        suggestions = ["Покажи ещё"]
        categories_seen: set[str] = set()
        for r in results:
            for cat in r.get("categories", []):
                categories_seen.add(cat)
        unseen = [c for c in ["Экология", "Образование", "Социальная помощь"] if c not in categories_seen]
        if unseen:
            suggestions.append(unseen[0])
        suggestions.append("Как подать заявку?")
        return suggestions[:3]


def build_search_query(intent_result: IntentResult, original_text: str) -> str:
    """Build a search query string from intent entities and original text."""
    parts: list[str] = []

    categories = intent_result.entities.get("categories", [])
    if categories:
        parts.extend(categories)

    time_filters = intent_result.entities.get("time_filters", [])
    for tf in time_filters:
        if tf == "remote":
            parts.append("удалённо онлайн")
        elif tf == "weekend":
            parts.append("выходные")
        elif tf == "evening":
            parts.append("вечер")

    if not parts:
        parts.append(original_text)

    return " ".join(parts)
