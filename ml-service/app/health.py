import os

from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
def health():
    use_bert = os.getenv("USE_BERT", "true").lower() not in ("0", "false", "no", "off")
    return {
        "status": "ok",
        "service": "ml-service",
        "version": "3.0.0",
        "bert_enabled": use_bert,
    }
