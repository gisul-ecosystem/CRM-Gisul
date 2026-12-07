import json
import logging
import os
import threading
from datetime import date, timedelta
from typing import Dict, Iterable, Optional

import anthropic

from .relevance_config import RELEVANCE

log = logging.getLogger(__name__)

QUALIFY = RELEVANCE["qualify"]
_lock = threading.Lock()
_run = {"calls": 0, "skipped": 0, "input_tokens": 0, "output_tokens": 0, "client": None, "off": False}


def api_key() -> str:
    return (os.getenv(QUALIFY["key_env"]) or "").strip()


def enabled(min_fit: int) -> bool:
    return min_fit > 0 and bool(api_key()) and not _run["off"]


def fresh(cached: Optional[Dict]) -> bool:
    if not cached or cached.get("fit") is None:
        return False
    try:
        when = date.fromisoformat(cached.get("date", ""))
    except ValueError:
        return False
    return when > date.today() - timedelta(days=QUALIFY["repeat_days"])


def points(fit) -> int:
    try:
        value = int(fit)
    except (TypeError, ValueError):
        return 0
    return next((pts for floor, pts in QUALIFY["points"] if value >= floor), 0)


def strong(fit) -> bool:
    try:
        return int(fit) >= QUALIFY["strong_fit"]
    except (TypeError, ValueError):
        return False


def usage() -> Dict[str, int]:
    return {k: _run[k] for k in ("calls", "skipped", "input_tokens", "output_tokens")}


def note_skip() -> None:
    with _lock:
        _run["skipped"] += 1


def _client() -> anthropic.Anthropic:
    with _lock:
        if _run["client"] is None:
            _run["client"] = anthropic.Anthropic(api_key=api_key(), timeout=QUALIFY["timeout_s"],
                                                 max_retries=QUALIFY["max_retries"])
        return _run["client"]


def _take_call() -> bool:
    with _lock:
        if _run["off"] or _run["calls"] >= QUALIFY["max_calls_per_run"]:
            return False
        _run["calls"] += 1
        return True


def _stop(reason: str) -> None:
    with _lock:
        if not _run["off"]:
            log.warning("fit check: %s; it is off for the rest of this run", reason)
        _run["off"] = True


def _message(domain: str, texts: Iterable[str], titles: Iterable[str]) -> str:
    text = " ".join(t for t in texts if t)[: QUALIFY["text_chars"]]
    jobs = "; ".join(list(dict.fromkeys(t for t in titles if t))[: QUALIFY["titles"]]) or "none found"
    return f"Website: {domain}\nOpen job titles: {jobs}\nWebsite text:\n{text}"


def judge(profile: str, domain: str, texts: Iterable[str], titles: Iterable[str]) -> Optional[Dict]:
    product = QUALIFY["products"].get(profile)
    if not product or not _take_call():
        return None
    try:
        response = _client().beta.messages.create(
            model=QUALIFY["model"],
            max_tokens=QUALIFY["max_tokens"],
            system=f"{QUALIFY['rubric']}\n\nProduct: {product}",
            messages=[{"role": "user", "content": _message(domain, texts, titles)}],
            output_config={"effort": QUALIFY["effort"],
                           "format": {"type": "json_schema", "schema": QUALIFY["schema"]}},
            betas=[QUALIFY["fallback_beta"]],
            fallbacks="default",
        )
    except anthropic.AuthenticationError:
        _stop(f"Claude rejected the {QUALIFY['key_env']}")
        return None
    except anthropic.PermissionDeniedError:
        _stop("the Claude key has no access to the model")
        return None
    except anthropic.RateLimitError:
        log.warning("fit check: Claude rate limit reached for %s; the company is kept unjudged", domain)
        return None
    except anthropic.APIStatusError as error:
        log.warning("fit check: Claude answered HTTP %s for %s: %s", error.status_code, domain,
                    str(error.message)[:300])
        return None
    except anthropic.APIConnectionError as error:
        log.warning("fit check: Claude did not answer for %s: %s", domain, error)
        return None
    with _lock:
        _run["input_tokens"] += response.usage.input_tokens
        _run["output_tokens"] += response.usage.output_tokens
    if response.stop_reason != "end_turn":
        log.warning("fit check: Claude stopped with %s for %s; the company is kept unjudged",
                    response.stop_reason, domain)
        return None
    text = next((block.text for block in response.content if block.type == "text"), "")
    try:
        data = json.loads(text)
        fit = max(0, min(10, int(data["fit"])))
        reason = str(data.get("reason") or "").strip()
    except (ValueError, KeyError, TypeError):
        log.warning("fit check: the Claude reply for %s was not the expected JSON", domain)
        return None
    return {"fit": fit, "reason": reason, "date": date.today().isoformat()}
