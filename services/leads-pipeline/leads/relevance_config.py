DAY_S = 86_400

RELEVANCE = {
    "search": {
        "repeat_days": 30,
        "pause_s": 1.0,
        "news_window": "qdr:m",
        "results": 10,
    },
    "jobs": {
        "boards": {
            "lever": {"site": "jobs.lever.co", "slug": r"jobs\.lever\.co/([A-Za-z0-9._-]+)",
                      "home": "https://jobs.lever.co/{slug}"},
            "greenhouse": {"site": "boards.greenhouse.io",
                           "slug": r"(?:boards|job-boards)\.greenhouse\.io/([A-Za-z0-9._-]+)",
                           "home": "https://boards.greenhouse.io/{slug}"},
            "ashby": {"site": "jobs.ashbyhq.com", "slug": r"jobs\.ashbyhq\.com/([A-Za-z0-9._%-]+)",
                      "home": "https://jobs.ashbyhq.com/{slug}"},
            "workable": {"site": "apply.workable.com", "slug": r"apply\.workable\.com/([A-Za-z0-9._-]+)",
                         "home": "https://apply.workable.com/{slug}"},
            "wellfound": {"site": "wellfound.com/company", "slug": r"wellfound\.com/company/([A-Za-z0-9._-]+)",
                          "home": "https://wellfound.com/company/{slug}"},
        },
        "words": {
            "gpu": ["CUDA", "MLOps engineer", "LLM fine-tuning", "GPU infrastructure", "deep learning engineer",
                    "computer vision engineer", "machine learning infrastructure", "model training engineer"],
            "training": ["lab administrator", "cloud technical trainer", "DevOps trainer", "cybersecurity trainer",
                         "AWS trainer", "lab engineer training"],
            "gaming": ["Unreal Engine developer", "technical artist", "build engineer game", "game server engineer",
                       "esports tournament manager", "Pixel Streaming"],
            "aaptor": ["walk-in drive software", "bulk hiring developers", "campus hiring engineers",
                       "hiring freshers software engineer", "technical recruiter", "talent acquisition tech hiring"],
            "kanonkode": ["learning and development manager technology", "L&D manager", "technical trainer",
                          "capability development lead", "corporate trainer software", "training and placement officer"],
        },
    },
    "news": {
        "words": {
            "gpu": ["AI startup raises seed", "launches large language model", "builds foundation model",
                    "generative AI startup raises", "computer vision startup raises", "AI drug discovery startup raises"],
            "training": ["launches cloud computing course", "launches cybersecurity training programme",
                         "opens new training centre IT", "skilling partnership AWS", "launches DevOps bootcamp"],
            "gaming": ["game studio raises", "esports tournament prize pool announced", "gaming cafe opens",
                       "game studio launches new title", "cloud gaming launch"],
            "aaptor": ["opens global capability centre", "opens new development centre", "to hire engineers this year",
                       "mass hiring freshers IT", "new tech hub to hire"],
            "kanonkode": ["launches AI upskilling programme", "to upskill employees in AI", "opens global capability centre",
                          "sets up AI centre of excellence", "college launches AI course"],
        },
        "verbs": ("raises", "raised", "secures", "bags", "opens", "launches", "unveils", "sets up", "to hire",
                  "plans to hire", "will hire", "expands", "inaugurates", "announces", "partners", "signs",
                  "builds", "releases", "introduces", "to upskill", "hosts"),
        "max_name_words": 5,
        "not_companies": {"govt", "government", "centre", "center", "ministry", "state", "india", "report",
                          "study", "survey", "startups", "companies", "firms", "investors", "nasscom", "rbi",
                          "sebi", "meity", "cabinet", "pm", "cm"},
    },
    "resolve": {
        "skip_hosts": {"lever.co", "greenhouse.io", "ashbyhq.com", "workable.com", "wellfound.com", "angel.co",
                       "linkedin.com", "twitter.com", "x.com", "facebook.com", "instagram.com", "youtube.com",
                       "glassdoor.com", "glassdoor.co.in", "indeed.com", "naukri.com", "github.com", "medium.com",
                       "crunchbase.com", "tracxn.com", "google.com", "apple.com", "microsoft.com", "w3.org",
                       "cloudflare.com", "gstatic.com", "googleapis.com", "wikipedia.org", "bloomberg.com",
                       "zaubacorp.com", "ambitionbox.com", "instahyre.com", "cutshort.io", "builtin.com"},
        "generic_words": {"technologies", "technology", "tech", "labs", "lab", "inc", "pvt", "private", "limited",
                          "ltd", "llp", "llc", "solutions", "software", "systems", "india", "global", "group",
                          "services", "the", "and", "company", "corp", "corporation", "ventures", "studio",
                          "studios", "games", "ai"},
        "min_stem": 3,
    },
    "qualify": {
        "key_env": "ANTHROPIC_API_KEY",
        "model": "claude-opus-5-5",
        "effort": "low",
        "max_tokens": 2_000,
        "timeout_s": 60,
        "max_retries": 2,
        "max_calls_per_run": 150,
        "skip_intent_score": 5,
        "text_chars": 4_000,
        "titles": 15,
        "repeat_days": 90,
        "strong_fit": 7,
        "points": ((8, 4), (6, 2)),
        "fallback_beta": "server-side-fallback-2026-07-01",
        "schema": {
            "type": "object",
            "properties": {
                "fit": {"type": "integer"},
                "reason": {"type": "string"},
            },
            "required": ["fit", "reason"],
            "additionalProperties": False,
        },
        "rubric": (
            "You judge whether a company is a likely buyer for one product. Read the website text and open job "
            "titles. Score fit from 0 to 10. 9-10: the text shows the exact need now. 6-8: a clear need, but "
            "no direct proof. 3-5: the industry fits, but nothing shows the need. 0-2: a wrong industry, a "
            "vendor or competitor of the product, a reseller, a news or listing site, or a company too large "
            "to buy from a small vendor. Judge only from the text. Write the reason in one sentence of at most "
            "25 words, and name the evidence you used."
        ),
        "products": {
            "gpu": ("Racko: dedicated GPU and bare-metal compute on hardware Gisul owns, at a predictable monthly "
                    "cost. A good buyer trains, fine-tunes or serves its own AI models, or runs rendering, "
                    "simulation, computer vision or scientific computing. Bad buyers: companies that only call "
                    "OpenAI or similar APIs, wet-lab biotech, services agencies, GPU cloud providers, and large "
                    "enterprises."),
            "training": ("Racko lab VMs: a ready lab environment per learner for cloud, DevOps, cybersecurity, data "
                         "and AI courses. A good buyer is a training institute, bootcamp, college department or "
                         "authorised training partner that runs hands-on technical courses. Bad buyers: schools, "
                         "tuition centres, non-technical courses, and edtech platforms with only recorded video."),
            "competitors": ("Racko: dedicated GPU and bare-metal compute as an alternative to the cloud the company "
                            "uses now. A good buyer runs AI, rendering or HPC workloads on a rented GPU cloud. Bad "
                            "buyers: the cloud providers themselves, resellers, and large enterprises."),
            "gaming": ("Racko for gaming: GPU cloud PCs and vGPU workstations for game studios, esports organisers, "
                       "gaming cafes, cloud gaming and Pixel Streaming. A good buyer builds games, runs tournaments "
                       "or streams 3D content. Bad buyers: gaming news sites, betting sites, toy shops and "
                       "game publishers that only market titles."),
            "aaptor": ("Aaptor: an AI skills-assessment platform for technical hiring and for skill-gap checks of "
                       "staff. A good buyer hires tech people at volume (IT services, global capability centres, "
                       "staffing firms, product companies, college placement cells). Bad buyers: companies with "
                       "few tech roles, assessment vendors, and job boards."),
            "kanonkode": ("KanonKode: live instructor-led tech training in AI, data, full stack, cloud, DevOps and "
                          "cybersecurity, for companies and colleges. A good buyer must upskill tech teams (IT "
                          "services, global capability centres, enterprises going digital) or is an engineering "
                          "college. Bad buyers: training providers that compete, schools, and non-tech companies."),
            "aaptor_competitors": ("Aaptor as an alternative to the assessment tool the company uses now. A good "
                                   "buyer screens tech candidates at volume. Bad buyers: assessment vendors and "
                                   "job boards."),
            "kanonkode_competitors": ("KanonKode as an alternative to the training provider the company uses now. "
                                      "A good buyer trains tech staff or students. Bad buyers: training "
                                      "providers that compete and non-tech companies."),
        },
    },
    "quality": {
        "relevant_intents": ("medium", "high"),
        "relevant_fit": 6,
    },
}

MIN_FIT_DEFAULT = 5
MIN_FIT_OFF_PROFILES = ("competitors", "aaptor_competitors", "kanonkode_competitors")
JOB_SEARCHES_DEFAULT = 20
NEWS_SEARCHES_DEFAULT = 10
