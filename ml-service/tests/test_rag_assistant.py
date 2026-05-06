from __future__ import annotations

from app.llm_client import LLMClient
from app.rag_assistant import RAGAssistant


class StaticLLMClient(LLMClient):
    provider_name = "test"

    def __init__(self, response: str | None):
        self.response = response
        self.calls = 0

    def generate(self, system_prompt: str, messages: list[dict[str, str]], timeout_seconds: int = 30) -> str | None:
        self.calls += 1
        return self.response


def context_items() -> list[dict]:
    return [
        {
            "id": "opp-1",
            "title": "Animal shelter weekend help",
            "description": "Help walk dogs and sort supplies.",
            "category": "animals",
            "city": "Moscow",
        },
        {
            "id": "opp-2",
            "title": "Park cleanup",
            "description": "Collect litter in a city park.",
            "category": "ecology",
            "location": "Kazan",
        },
    ]


def test_empty_context_returns_rule_based_fallback_and_no_ids():
    assistant = RAGAssistant(llm_client=StaticLLMClient(None))

    result = assistant.answer("Хочу помочь животным", [])

    assert result["method"] == "rule_based_fallback"
    assert result["referenced_opportunity_ids"] == []
    assert result["context_count"] == 0


def test_llm_success_returns_rag():
    assistant = RAGAssistant(
        llm_client=StaticLLMClient(
            '{"answer":"Try Animal shelter weekend help.","referenced_opportunity_ids":["opp-1"]}'
        )
    )

    result = assistant.answer("animals in Moscow", context_items())

    assert result["method"] == "rag"
    assert result["answer"] == "Try Animal shelter weekend help."
    assert result["referenced_opportunity_ids"] == ["opp-1"]


def test_returned_referenced_ids_are_filtered_to_context_only():
    assistant = RAGAssistant(
        llm_client=StaticLLMClient(
            '{"answer":"Use the shelter option.","referenced_opportunity_ids":["opp-1","made-up"]}'
        )
    )

    result = assistant.answer("animals", context_items())

    assert result["referenced_opportunity_ids"] == ["opp-1"]


def test_llm_failure_returns_deterministic_fallback():
    client = StaticLLMClient(None)
    assistant = RAGAssistant(llm_client=client)

    result = assistant.answer("animals", context_items())

    assert client.calls == 1
    assert result["method"] == "rule_based_fallback"
    assert result["referenced_opportunity_ids"] == ["opp-1", "opp-2"]
    assert "Animal shelter weekend help" in result["answer"]


def test_answer_is_trimmed_to_max_length():
    assistant = RAGAssistant(
        llm_client=StaticLLMClient(
            '{"answer":"' + ("A" * 100) + '","referenced_opportunity_ids":["opp-1"]}'
        ),
        max_answer_chars=20,
    )

    result = assistant.answer("animals", context_items())

    assert result["method"] == "rag"
    assert len(result["answer"]) <= 20
    assert result["answer"].endswith("…")
