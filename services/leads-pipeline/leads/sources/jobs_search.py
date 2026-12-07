import logging
import re
from typing import Dict, List, Optional
from urllib.parse import unquote

from ..config import Settings
from ..fetch import Fetcher
from ..relevance_config import RELEVANCE
from ..store import Candidate, Store
from .signal_search import Searcher, collect, matches_name

log = logging.getLogger(__name__)

JOBS = RELEVANCE["jobs"]
BOARDS = {name: {**board, "rx": re.compile(board["slug"], re.I)} for name, board in JOBS["boards"].items()}
_TITLE_TAIL = re.compile(r"\s*[|\-–@•]\s*(?:lever|greenhouse|ashby|workable|wellfound|jobs?|careers?).*$", re.I)
_GH_TITLE = re.compile(r"^job application for\s+(.+?)\s+at\s+.+$", re.I)


def slug_name(slug: str) -> str:
    words = re.split(r"[-_.%\s]+", unquote(slug))
    return " ".join(w.capitalize() for w in words if w)


def job_title(title: str, company: str) -> str:
    title = (title or "").strip()
    gh = _GH_TITLE.match(title)
    if gh:
        return gh.group(1).strip()
    title = _TITLE_TAIL.sub("", title).strip()
    head, sep, rest = title.partition(" - ")
    if sep and rest and matches_name(head.replace(" ", "") + ".x", company):
        return rest.strip()
    return title


def board_of(url: str):
    for name, board in BOARDS.items():
        m = board["rx"].search(url or "")
        if m:
            return name, board, m.group(1)
    return None


def pick(row: Dict[str, str], q: str) -> Optional[Dict[str, str]]:
    found = board_of(row.get("url", ""))
    if not found:
        return None
    name, board, slug = found
    company = slug_name(slug)
    if not company:
        return None
    role = job_title(row.get("title", ""), company) or q
    return {"name": company, "page": board["home"].format(slug=slug), "source": "jobs",
            "signal": f"Hiring: {role[:120]} ({name})", "ref": f"jobs:{name}:{slug}"}


def discover(s: Settings, fetcher: Fetcher, store: Store, limit: int) -> List[Candidate]:
    words = JOBS["words"].get(getattr(s, "profile", "gpu"), [])
    budget = getattr(s, "job_searches_per_run", 0)
    searcher = Searcher(s, fetcher, budget, "jobs")
    if not words or not searcher.ready():
        log.info("jobs: off (needs a search key and JOB_SEARCHES_PER_RUN > 0)")
        return []
    countries = getattr(s, "countries", ("India",))
    queries = [(f'site:{board["site"]} "{w}" {c}', c)
               for w in words for c in countries for board in BOARDS.values()]
    return collect(s, store, searcher, queries, "jobs_done", False, pick, limit)
