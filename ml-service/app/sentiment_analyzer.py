"""
Sentiment Analysis for volunteer opportunity reviews.

Uses a lightweight rule-based + lexicon approach that works
without GPU and without additional model downloads.
Falls back gracefully if inputs are invalid.

For production: can swap in a transformer model like
"blanchefort/rubert-tiny-sentiment" for better accuracy.
"""

import logging
import os
import re
from dataclasses import dataclass

logger = logging.getLogger(__name__)

# ── Russian sentiment lexicon ─────────────────────────────────
POSITIVE_WORDS = {
    "отлично", "замечательно", "великолепно", "превосходно",
    "восхитительно", "блестяще", "потрясающе", "обожаю",
    "хорошо", "хороший", "хорошая", "хорошее", "хорошие",
    "отличный", "отличная", "отличное",
    "прекрасный", "прекрасная", "прекрасное",
    "замечательный", "замечательная",
    "интересный", "интересная", "интересно",
    "полезный", "полезная", "полезно",
    "дружный", "дружная", "дружелюбный",
    "профессиональный", "профессиональная",
    "организованный", "организованная",
    "вдохновляющий", "вдохновляющая",
    "рекомендую", "советую", "вернусь",
    "понравилось", "понравился", "понравилась",
    "доволен", "довольна",
    "рад", "рада", "счастлив", "счастлива",
    "спасибо", "благодарю", "благодарен",
    "позитивный", "позитивная", "позитивно",
    "эффективный", "результативный",
    "душевный", "тёплый", "тёплая",
    "мотивирующий", "вдохновил", "вдохновила",
}

NEGATIVE_WORDS = {
    "ужасно", "отвратительно", "кошмар", "катастрофа",
    "провал", "разочарование", "позор",
    "плохо", "плохой", "плохая", "плохое",
    "ужасный", "ужасная", "ужасное",
    "скучный", "скучная", "скучно",
    "неорганизованный", "неорганизованная",
    "непрофессиональный", "непрофессиональная",
    "бесполезный", "бесполезная", "бесполезно",
    "разочарован", "разочарована",
    "недовольный", "недовольна",
    "слабый", "слабая",
    "непонятный", "непонятная", "непонятно",
    "хаос", "беспорядок", "неразбериха",
    "грубый", "грубая", "грубо",
    "халтура", "небрежно", "небрежный",
    "обман", "обманули", "подвели",
    "пустая", "пустой", "зря",
    "нехватка",
}

NEGATIONS = {"не", "нет", "никак", "никогда", "ни", "без"}

INTENSIFIERS = {
    "очень": 1.5, "крайне": 1.7, "невероятно": 1.6,
    "супер": 1.5, "мега": 1.4, "чрезвычайно": 1.6,
    "совсем": 1.3, "абсолютно": 1.4, "полностью": 1.3,
}

ASPECT_KEYWORDS = {
    "организация": ["организация", "организовано", "организатор", "координация", "координатор", "управление"],
    "коммуникация": ["коммуникация", "общение", "связь", "информация", "объяснение", "инструкции", "ответили"],
    "команда": ["команда", "коллектив", "волонтёры", "люди", "участники", "атмосфера", "дружба"],
    "задачи": ["задачи", "работа", "деятельность", "активность", "занятие", "обязанности", "помощь"],
    "результат": ["результат", "итог", "польза", "эффект", "достижение", "изменения", "вклад"],
}

EMOTION_MAP = {
    "радость": ["рад", "рада", "счастлив", "счастлива", "радостно", "весело", "отлично", "замечательно", "восторг"],
    "энтузиазм": ["вдохновил", "вдохновила", "мотивировал", "вернусь", "рекомендую", "снова", "обязательно"],
    "благодарность": ["спасибо", "благодарю", "благодарен", "признателен"],
    "разочарование": ["разочарован", "разочарована", "расстроен", "ожидал", "ожидала", "думал", "думала"],
    "недовольство": ["недоволен", "недовольна", "плохо", "ужасно", "отвратительно", "кошмар"],
}


@dataclass
class SentimentResult:
    sentiment: str
    score: float
    confidence: float
    emotions: list
    aspects: dict
    summary: str
    analysis_method: str = "lexicon_only"
    neural_label: str | None = None
    neural_score: float | None = None
    sentiment_model: str | None = None


class LexiconSentimentAnalyzer:
    """
    Rule-based sentiment analyzer for Russian text.
    """

    def analyze(
        self,
        text: str | None,
        rating: int | None = None,
    ) -> SentimentResult:
        text_score = None
        if text and len(text.strip()) > 3:
            text_score = self._analyze_text(text.strip())

        rating_score = None
        if rating is not None and 1 <= rating <= 5:
            rating_score = (rating - 1) / 4.0

        if text_score is not None and rating_score is not None:
            final_score = text_score * 0.6 + rating_score * 0.4
            confidence = 0.85
        elif text_score is not None:
            final_score = text_score
            confidence = 0.70
        elif rating_score is not None:
            final_score = rating_score
            confidence = 0.80
        else:
            return SentimentResult(
                sentiment="neutral",
                score=0.5,
                confidence=0.0,
                emotions=[],
                aspects={},
                summary="Недостаточно данных для анализа",
            )

        final_score = round(min(1.0, max(0.0, final_score)), 4)

        if final_score >= 0.65:
            sentiment = "positive"
        elif final_score <= 0.35:
            sentiment = "negative"
        else:
            sentiment = "neutral"

        emotions = []
        aspects = {}
        if text:
            emotions = self._detect_emotions(text)
            aspects = self._detect_aspects(text)

        summary = self._build_summary(sentiment, final_score, emotions, aspects)

        return SentimentResult(
            sentiment=sentiment,
            score=final_score,
            confidence=round(confidence, 2),
            emotions=emotions,
            aspects=aspects,
            summary=summary,
        )

    def _tokenize(self, text: str) -> list:
        text = text.lower()
        text = re.sub(r"[^\w\s]", " ", text)
        return [t for t in text.split() if len(t) > 1]

    def _analyze_text(self, text: str) -> float:
        tokens = self._tokenize(text)
        if not tokens:
            return 0.5

        pos_score = 0.0
        neg_score = 0.0

        for i, token in enumerate(tokens):
            negated = any(tokens[j] in NEGATIONS for j in range(max(0, i - 2), i))
            intensifier = 1.0
            if i > 0 and tokens[i - 1] in INTENSIFIERS:
                intensifier = INTENSIFIERS[tokens[i - 1]]

            if token in POSITIVE_WORDS:
                if negated:
                    neg_score += 1.0 * intensifier
                else:
                    pos_score += 1.0 * intensifier
            elif token in NEGATIVE_WORDS:
                if negated:
                    pos_score += 0.5 * intensifier
                else:
                    neg_score += 1.0 * intensifier

        total = pos_score + neg_score
        if total == 0:
            return 0.5
        return pos_score / total

    def _detect_emotions(self, text: str) -> list:
        text_lower = text.lower()
        found = []
        for emotion, keywords in EMOTION_MAP.items():
            if any(kw in text_lower for kw in keywords):
                found.append(emotion)
        return found[:3]

    def _detect_aspects(self, text: str) -> dict:
        tokens = self._tokenize(text)
        aspects = {}
        for aspect, keywords in ASPECT_KEYWORDS.items():
            positions = [i for i, token in enumerate(tokens) if any(kw in token for kw in keywords)]
            if not positions:
                continue
            window_pos = 0.0
            window_neg = 0.0
            for pos in positions:
                window = tokens[max(0, pos - 3) : pos + 4]
                for token in window:
                    if token in POSITIVE_WORDS:
                        window_pos += 1
                    elif token in NEGATIVE_WORDS:
                        window_neg += 1
            if window_pos > window_neg:
                aspects[aspect] = "positive"
            elif window_neg > window_pos:
                aspects[aspect] = "negative"
            else:
                aspects[aspect] = "neutral"
        return aspects

    def _build_summary(self, sentiment: str, score: float, emotions: list, aspects: dict) -> str:
        pct = int(score * 100)
        if sentiment == "positive":
            base = f"Позитивный отзыв ({pct}%)"
        elif sentiment == "negative":
            base = f"Негативный отзыв ({pct}%)"
        else:
            base = f"Нейтральный отзыв ({pct}%)"
        parts = [base]
        if emotions:
            parts.append(f"Эмоции: {', '.join(emotions)}")
        pos_aspects = [k for k, v in aspects.items() if v == "positive"]
        neg_aspects = [k for k, v in aspects.items() if v == "negative"]
        if pos_aspects:
            parts.append(f"Плюсы: {', '.join(pos_aspects)}")
        if neg_aspects:
            parts.append(f"Минусы: {', '.join(neg_aspects)}")
        return ". ".join(parts)


SentimentAnalyzer = LexiconSentimentAnalyzer


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


class HybridSentimentAnalyzer:
    """Use neural sentiment for the overall label and lexicon for interpretation."""

    def __init__(
        self,
        lexicon_analyzer: LexiconSentimentAnalyzer | None = None,
        neural_analyzer=None,
    ) -> None:
        self.lexicon_analyzer = lexicon_analyzer or LexiconSentimentAnalyzer()
        self._neural_analyzer = neural_analyzer

    def analyze(
        self,
        text: str | None,
        rating: int | None = None,
    ) -> SentimentResult:
        lexicon_result = self.lexicon_analyzer.analyze(text, rating)
        neural_result = self._try_neural(text)

        if neural_result is None:
            lexicon_result.analysis_method = "lexicon_only"
            lexicon_result.neural_label = None
            lexicon_result.neural_score = None
            lexicon_result.sentiment_model = None
            return lexicon_result

        neural_label = neural_result["label"]
        neural_score = neural_result["score"]
        sentiment = neural_label
        score = self._contract_score(sentiment, neural_score)
        if (
            neural_label == "neutral"
            and lexicon_result.sentiment in {"positive", "negative"}
            and abs(lexicon_result.score - 0.5) >= 0.2
        ):
            sentiment = lexicon_result.sentiment
            score = lexicon_result.score
        summary = self.lexicon_analyzer._build_summary(
            sentiment,
            score,
            lexicon_result.emotions,
            lexicon_result.aspects,
        )

        return SentimentResult(
            sentiment=sentiment,
            score=score,
            confidence=neural_score,
            emotions=lexicon_result.emotions,
            aspects=lexicon_result.aspects,
            summary=summary,
            analysis_method="hybrid_neural_lexicon",
            neural_label=neural_label,
            neural_score=neural_score,
            sentiment_model=neural_result["model"],
        )

    def _try_neural(self, text: str | None) -> dict | None:
        if not _env_bool("ENABLE_NEURAL_SENTIMENT", True):
            return None
        if not text or not text.strip():
            return None

        try:
            analyzer = self._get_neural_analyzer()
            return analyzer.analyze(text)
        except Exception as exc:
            logger.warning("Neural sentiment unavailable, using lexicon fallback: %s", exc)
            return None

    def _get_neural_analyzer(self):
        if self._neural_analyzer is not None:
            return self._neural_analyzer
        from .sentiment_neural import get_neural_sentiment_analyzer

        return get_neural_sentiment_analyzer()

    @staticmethod
    def _contract_score(label: str, confidence: float) -> float:
        confidence = min(1.0, max(0.0, float(confidence)))
        if label == "positive":
            return round(0.5 + confidence * 0.5, 4)
        if label == "negative":
            return round(0.5 - confidence * 0.5, 4)
        return 0.5


_analyzer = HybridSentimentAnalyzer()


def analyze_review(text: str | None, rating: int | None = None) -> SentimentResult:
    return _analyzer.analyze(text, rating)


def batch_analyze(reviews: list[dict]) -> list[SentimentResult]:
    results = []
    for r in reviews:
        text = r.get("text")
        rating = r.get("rating")
        results.append(_analyzer.analyze(text, rating))

    return results


def compute_opportunity_sentiment(results: list[SentimentResult]) -> dict:
    if not results:
        return {
            "overallScore": None,
            "label": "no_reviews",
            "reviewCount": 0,
            "positiveRatio": 0.0,
        }

    scores = [r.score for r in results]
    avg = sum(scores) / len(scores)
    positive = sum(1 for r in results if r.sentiment == "positive")
    negative = sum(1 for r in results if r.sentiment == "negative")

    if avg >= 0.65:
        label = "positive"
    elif avg <= 0.35:
        label = "negative"
    else:
        label = "neutral"

    emotion_counts = {}
    for r in results:
        for e in r.emotions:
            emotion_counts[e] = emotion_counts.get(e, 0) + 1
    top_emotions = sorted(emotion_counts.keys(), key=lambda e: emotion_counts[e], reverse=True)[:3]

    return {
        "overallScore": round(avg, 4),
        "label": label,
        "reviewCount": len(results),
        "positiveRatio": round(positive / len(results), 2),
        "negativeRatio": round(negative / len(results), 2),
        "topEmotions": top_emotions,
    }
