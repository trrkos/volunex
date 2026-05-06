# ML RAG Assistant

## 1. Goal

Phase 5 adds a Volunex assistant that answers user questions from real platform data. It retrieves relevant opportunities first, then asks an optional LLM to answer only from that context.

## 2. Architecture

```text
frontend
  -> backend POST /assistant/chat
  -> backend pgvector/E5 retrieval over opportunities
  -> ml-service POST /assistant/rag-chat
  -> LLM provider or deterministic fallback
  -> frontend answer + referenced opportunity cards
```

The backend owns retrieval because it already has PostgreSQL access and authenticated user context.

## 3. Providers

`LLM_PROVIDER=disabled` is the default. The assistant does not call a model and returns a safe fallback based on retrieved opportunities.

`LLM_PROVIDER=ollama` calls an Ollama-compatible `/api/chat` endpoint.

`LLM_PROVIDER=openai_compatible` calls `{LLM_BASE_URL}/chat/completions` with an optional bearer token from `LLM_API_KEY`.

## 4. Privacy

The backend sends only minimal opportunity context to the ML service: id, title, description, category, location/city, date, organization name, and detail path.

It does not send email, phone, full profile, auth tokens, or organization contact data to the LLM. Logs contain metadata only and do not include full user messages or prompts.

## 5. Prompt Safety

The system prompt instructs the model to answer only from the provided context, not invent projects, contacts, dates, or organizations, avoid medical/legal promises, and avoid asking for unnecessary personal data.

The ML service filters `referenced_opportunity_ids` so the response cannot reference IDs outside the retrieved context.

## 6. Fallback Behavior

When the LLM is disabled or unavailable, `RAGAssistant` returns `method=rule_based_fallback`.

If context exists, it lists the top retrieved opportunities. If context is empty, it says that suitable options were not found in the retrieved context.

## 7. Run With Disabled Provider

```env
LLM_PROVIDER=disabled
LLM_TIMEOUT_SECONDS=30
LLM_MAX_CONTEXT_CHARS=6000
LLM_MAX_ANSWER_CHARS=1200
```

This mode needs no model and no API key.

## 8. Run With Ollama

```env
LLM_PROVIDER=ollama
LLM_BASE_URL=http://host.docker.internal:11434
LLM_MODEL=qwen2.5:3b
```

Start Ollama on the host and pull the configured model before switching the provider.

## 9. Limitations

LLMs may still hallucinate despite prompt constraints, so referenced IDs are filtered and the UI shows cards from backend context.

Answer quality depends on retrieval quality and opportunity embeddings.

The provider is disabled by default.

There is no long-term memory yet.

There is no streaming response yet.
