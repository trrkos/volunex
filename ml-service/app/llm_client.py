from __future__ import annotations

import logging
import os
from abc import ABC, abstractmethod
from typing import Any

import httpx

logger = logging.getLogger(__name__)


ALLOWED_PROVIDERS = {"disabled", "ollama", "openai_compatible"}


def _read_timeout(default: int = 30) -> int:
    raw = os.getenv("LLM_TIMEOUT_SECONDS", str(default)).strip()
    try:
        value = int(raw)
        return value if value > 0 else default
    except ValueError:
        return default


class LLMClient(ABC):
    provider_name: str | None = None

    @abstractmethod
    def generate(
        self,
        system_prompt: str,
        messages: list[dict[str, str]],
        timeout_seconds: int = 30,
    ) -> str | None:
        """Return generated text, or None when the provider is unavailable."""


class DisabledLLMClient(LLMClient):
    provider_name = "disabled"

    def generate(
        self,
        system_prompt: str,
        messages: list[dict[str, str]],
        timeout_seconds: int = 30,
    ) -> str | None:
        return None


class OllamaLLMClient(LLMClient):
    provider_name = "ollama"

    def __init__(self, base_url: str | None = None, model: str | None = None):
        self.base_url = (base_url or os.getenv("LLM_BASE_URL") or "http://localhost:11434").rstrip("/")
        self.model = model or os.getenv("LLM_MODEL") or "qwen2.5:3b"

    def generate(
        self,
        system_prompt: str,
        messages: list[dict[str, str]],
        timeout_seconds: int = 30,
    ) -> str | None:
        payload = {
            "model": self.model,
            "stream": False,
            "messages": [{"role": "system", "content": system_prompt}, *messages],
        }
        return _post_with_retry(
            url=f"{self.base_url}/api/chat",
            payload=payload,
            timeout_seconds=timeout_seconds,
            provider=self.provider_name,
            extract_text=lambda data: (
                data.get("message", {}).get("content")
                if isinstance(data.get("message"), dict)
                else data.get("response")
            ),
        )


class OpenAICompatibleLLMClient(LLMClient):
    provider_name = "openai_compatible"

    def __init__(
        self,
        base_url: str | None = None,
        api_key: str | None = None,
        model: str | None = None,
    ):
        self.base_url = (base_url or os.getenv("LLM_BASE_URL") or "").rstrip("/")
        self.api_key = api_key if api_key is not None else os.getenv("LLM_API_KEY", "")
        self.model = model or os.getenv("LLM_MODEL") or "qwen2.5:3b"

    def generate(
        self,
        system_prompt: str,
        messages: list[dict[str, str]],
        timeout_seconds: int = 30,
    ) -> str | None:
        if not self.base_url:
            logger.warning("LLM provider openai_compatible is missing LLM_BASE_URL")
            return None

        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        payload = {
            "model": self.model,
            "messages": [{"role": "system", "content": system_prompt}, *messages],
            "temperature": 0.2,
        }
        return _post_with_retry(
            url=f"{self.base_url}/chat/completions",
            payload=payload,
            timeout_seconds=timeout_seconds,
            provider=self.provider_name,
            headers=headers,
            extract_text=lambda data: _extract_openai_text(data),
        )


def build_llm_client() -> LLMClient:
    provider = os.getenv("LLM_PROVIDER", "disabled").strip().lower() or "disabled"
    if provider not in ALLOWED_PROVIDERS:
        logger.warning("Unsupported LLM_PROVIDER=%s; falling back to disabled", provider)
        provider = "disabled"
    if provider == "ollama":
        return OllamaLLMClient()
    if provider == "openai_compatible":
        return OpenAICompatibleLLMClient()
    return DisabledLLMClient()


def _post_with_retry(
    *,
    url: str,
    payload: dict[str, Any],
    timeout_seconds: int,
    provider: str,
    extract_text,
    headers: dict[str, str] | None = None,
) -> str | None:
    timeout = httpx.Timeout(timeout_seconds)
    for attempt in range(2):
        try:
            response = httpx.post(url, json=payload, headers=headers, timeout=timeout)
            if response.status_code >= 400:
                raise httpx.HTTPStatusError(
                    f"HTTP {response.status_code}",
                    request=response.request,
                    response=response,
                )
            data = response.json()
            text = extract_text(data)
            if isinstance(text, str) and text.strip():
                return text.strip()
            logger.warning("%s LLM returned an empty response", provider)
            return None
        except Exception as exc:
            if attempt == 0:
                logger.warning("%s LLM request failed; retrying once: %s", provider, exc.__class__.__name__)
                continue
            logger.warning("%s LLM unavailable after retry: %s", provider, exc.__class__.__name__)
            return None
    return None


def _extract_openai_text(data: dict[str, Any]) -> str | None:
    choices = data.get("choices")
    if not isinstance(choices, list) or not choices:
        return None
    first = choices[0]
    if not isinstance(first, dict):
        return None
    message = first.get("message")
    if isinstance(message, dict) and isinstance(message.get("content"), str):
        return message["content"]
    if isinstance(first.get("text"), str):
        return first["text"]
    return None


def llm_timeout_seconds() -> int:
    return _read_timeout(30)
