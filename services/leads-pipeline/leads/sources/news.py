import logging
import re
from typing import Dict, List, Optional

from ..config import Settings
from ..fetch import Fetcher
from ..relevance_config import RELEVANCE
from ..store import Candidate, Store
from ..util import extract_domain
from .signal_search import Searcher, collect, matches_name, name_tokens, plan

log = logging.getLogger(__name__)

NEWS = RELEVANCE["news"]
_VERBS = "|".join(re.escape(v) for v in sorted(NEWS["verbs"], key=len, reverse=True))
_NAME = r"[A-Z0-9][\w&.'’+-]*"
HEADLINE = re.compile(rf"^(?:[\w\s,'’-]*?:\s*)?((?:{_NAME})(?:\s+(?:{_NAME})){{0,{NEWS['max_name_words'] - 1}}})"
                      rf"\s+(?:{_VERBS})\b")
_LEADING = re.compile(r"^(?:the|india'?s|indian|bengaluru-based|mumbai-based|delhi-based|hyderabad-based|"
                      r"pune-based|chennai-based|[a-z]+-based|startup|edtech|ai|gaming)\s+", re.I)


def company_from_headline(title: str) -> str:
    m = HEADLINE.search((title or "").strip())
    if not m:
        return ""
    name = m.group(1).strip(" .,'’")
    while True:
        cut = _LEADING.sub("", name)
        if cut == name:
            break
        name = cut
    if name.lower() in NEWS["not_companies"] or not name_tokens(name):
        return ""
    return name


def pick(row: Dict[str, str], q: str) -> Optional[Dict[str, str]]:
    title = row.get("title", "")
    name = company_from_headline(title)
    if not name:
        return None
    own = extract_domain(row.get("url", ""))
    return {"name": name, "domain": own if own and matches_name(own, name) else "", "source": "news",
            "signal": f"News: {title[:160]}", "ref": f"news:{q}"}


def discover(s: Settings, fetcher: Fetcher, store: Store, limit: int) -> List[Candidate]:
    words = NEWS["words"].get(getattr(s, "profile", "gpu"), [])
    searcher = Searcher(s, fetcher, getattr(s, "news_searches_per_run", 0), "news")
    if not words or not searcher.ready():
        log.info("news: off (needs a search key and NEWS_SEARCHES_PER_RUN > 0)")
        return []
    queries = plan(words, getattr(s, "countries", ("India",)), lambda w, c: f'"{w}" {c}')
    return collect(s, store, searcher, queries, "news_done", True, pick, limit)
