import logging
import re
import time
from collections import Counter
from datetime import date, timedelta
from typing import Callable, Dict, Iterable, List, Optional, Tuple

from bs4 import BeautifulSoup

from ..config import Settings
from ..fetch import Fetcher
from ..geo import COUNTRIES
from ..relevance_config import RELEVANCE
from ..store import Candidate, Store
from ..util import extract_domain, is_blocked
from .search import SERPER_URL, SWITCH, TAVILY_URL, _lists, providers

log = logging.getLogger(__name__)

SEARCH = RELEVANCE["search"]
RESOLVE = RELEVANCE["resolve"]
SERPER_NEWS_URL = "https://google.serper.dev/news"
BRAVE_URL = "https://api.search.brave.com/res/v1/web/search"
_WORD = re.compile(r"[a-z0-9]+")


class Searcher:
    def __init__(self, s: Settings, fetcher: Fetcher, budget: int, label: str):
        self.apis = providers(s)
        self.fetcher = fetcher
        self.budget = budget
        self.used = 0
        self.label = label
        self.stopped = False

    def ready(self) -> bool:
        return bool(self.apis) and not self.stopped and self.used < self.budget

    def run(self, q: str, country: str, news: bool = False) -> Optional[List[Dict[str, str]]]:
        while self.ready():
            name, key = self.apis[0]
            status, rows = _query(name, key, self.fetcher, q, country, news)
            time.sleep(SEARCH["pause_s"])
            if status in SWITCH:
                log.warning("%s: %s cannot search now (HTTP %s)", self.label, name, status)
                self.apis = self.apis[1:]
                continue
            self.used += 1
            if status != 200:
                log.warning("%s: search %r failed: HTTP %s", self.label, q, status)
                return []
            return rows
        if not self.apis:
            self.stopped = True
        return None


def _query(name: str, key: str, fetcher: Fetcher, q: str, country: str, news: bool):
    code = COUNTRIES.get(country, {}).get("code", "IN")
    if name == "serper":
        body = {"q": q, "gl": code.lower(), "num": SEARCH["results"]}
        if news:
            body["tbs"] = SEARCH["news_window"]
        status, data = fetcher.post_json(SERPER_NEWS_URL if news else SERPER_URL, body,
                                         headers={"X-API-KEY": key, "Content-Type": "application/json"})
        items = (data or {}).get("news" if news else "organic", []) if isinstance(data, dict) else []
        return status, [{"url": r.get("link", ""), "title": r.get("title", ""), "snippet": r.get("snippet", "")}
                        for r in items]
    if name == "tavily":
        body = {"query": q, "max_results": SEARCH["results"], "search_depth": "basic",
                "topic": "news" if news else "general"}
        status, data = fetcher.post_json(TAVILY_URL, body,
                                         headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        items = (data or {}).get("results", []) if isinstance(data, dict) else []
        return status, [{"url": r.get("url", ""), "title": r.get("title", ""), "snippet": r.get("content", "")}
                        for r in items]
    status, data, _ = fetcher.get_json(BRAVE_URL, params={"q": q, "count": SEARCH["results"], "search_lang": "en"},
                                       headers={"X-Subscription-Token": key, "Accept": "application/json"})
    items = ((data or {}).get("web") or {}).get("results") or [] if isinstance(data, dict) else []
    return status, [{"url": r.get("url", ""), "title": r.get("title", ""), "snippet": r.get("description", "")}
                    for r in items]


def name_tokens(name: str) -> List[str]:
    return [w for w in _WORD.findall((name or "").lower())
            if len(w) >= RESOLVE["min_stem"] and w not in RESOLVE["generic_words"]]


def matches_name(domain: str, name: str) -> bool:
    stem = re.sub(r"[^a-z0-9]", "", domain.split(".")[0].lower())
    joined = "".join(_WORD.findall((name or "").lower()))
    tokens = name_tokens(name)
    if len(stem) < RESOLVE["min_stem"]:
        return False
    return any(t in stem for t in tokens) or (len(joined) >= RESOLVE["min_stem"] and stem in joined)


def usable_domain(domain: str, skip: set) -> bool:
    return bool(domain) and domain not in RESOLVE["skip_hosts"] and domain not in skip and not is_blocked(domain)


def domain_from_page(fetcher: Fetcher, url: str, name: str, skip: set) -> str:
    html = fetcher.get_html(url)
    if not html:
        return ""
    found = Counter()
    for a in BeautifulSoup(html, "lxml").find_all("a", href=True):
        d = extract_domain(a["href"])
        if usable_domain(d, skip):
            found[d] += 1
    named = [d for d, _ in found.most_common() if matches_name(d, name)]
    return named[0] if named else ""


def domain_from_search(searcher: Searcher, name: str, country: str, skip: set) -> str:
    rows = searcher.run(f'"{name}" official website', country)
    for r in rows or []:
        d = extract_domain(r.get("url", ""))
        if usable_domain(d, skip) and matches_name(d, name):
            return d
    return ""


def _due(done: Dict[str, str], q: str) -> bool:
    last = done.get(q)
    if not last:
        return True
    try:
        return date.fromisoformat(last) <= date.today() - timedelta(days=SEARCH["repeat_days"])
    except ValueError:
        return True


def plan(words: Iterable[str], countries: Iterable[str], build: Callable[[str, str], str]) -> List[Tuple[str, str]]:
    return [(build(w, c), c) for w in words for c in countries]


def collect(s: Settings, store: Store, searcher: Searcher, queries: List[Tuple[str, str]], cursor: str,
            news: bool, pick: Callable[[Dict[str, str], str], Optional[Dict[str, str]]],
            limit: int) -> List[Candidate]:
    cursors = store.state.setdefault("cursors", {})
    done: Dict[str, str] = dict(cursors.get(cursor) or {})
    names: Dict[str, str] = dict(cursors.get("signal_domains") or {})
    known = set(store.df["domain"]) | set(store.state.get("rejected", {}))
    skip = _lists(getattr(s, "profile", "gpu"))[2]
    out: List[Candidate] = []
    seen = set()
    for q, country in queries:
        if len(out) >= limit or not searcher.ready():
            break
        if not _due(done, q):
            continue
        rows = searcher.run(q, country, news)
        if rows is None:
            break
        done[q] = date.today().isoformat()
        new = 0
        for row in rows:
            hit = pick(row, q)
            if not hit:
                continue
            key = f"{hit['name'].lower()}|{country}"
            domain = names.get(key, None)
            if domain is None:
                domain = hit.get("domain") or ""
                if not domain and hit.get("page"):
                    domain = domain_from_page(searcher.fetcher, hit["page"], hit["name"], skip)
                if not domain and searcher.ready():
                    domain = domain_from_search(searcher, hit["name"], country, skip)
                names[key] = domain
            if not domain or domain in seen or domain in known or not usable_domain(domain, skip):
                continue
            seen.add(domain)
            new += 1
            out.append(Candidate(name=hit["name"], domain=domain, source=hit["source"], signal=hit["signal"],
                                 signal_url=row.get("url", ""), source_ref=hit["ref"]))
            if len(out) >= limit:
                break
        log.info("%s %r: %d new companies", searcher.label, q, new)
    cursors[cursor] = done
    cursors["signal_domains"] = names
    log.info("%s: %d searches used of %d, %d new companies", searcher.label, searcher.used, searcher.budget, len(out))
    return out
