import { z } from "zod";

export const LEAD_PROFILES = [
	"gpu",
	"training",
	"competitors",
	"gaming",
	"aaptor",
	"kanonkode",
	"aaptor_competitors",
	"kanonkode_competitors",
] as const;
export const COMPETITOR_PROFILES = [
	"competitors",
	"aaptor_competitors",
	"kanonkode_competitors",
] as const satisfies readonly (typeof LEAD_PROFILES)[number][];
export const LEAD_PRODUCTS = ["racko", "aaptor", "kanonkode"] as const;
export const LEAD_INTENTS = ["high", "medium", "low"] as const;
export const LEAD_SORTS = ["score", "company", "newest", "oldest"] as const;
export const REJECT_SCOPES = ["person", "company"] as const;
export type RejectScope = (typeof REJECT_SCOPES)[number];
export type LeadSort = (typeof LEAD_SORTS)[number];

export const leadProfile = z.enum(LEAD_PROFILES);
export const leadProduct = z.enum(LEAD_PRODUCTS);
export type LeadProduct = z.infer<typeof leadProduct>;
export type LeadProfile = z.infer<typeof leadProfile>;
type LeadIntent = (typeof LEAD_INTENTS)[number];

const leadSummary = z.object({
	companies: z.number(),
	people: z.number(),
	emails: z.number(),
	valid: z.number(),
	ready: z.number(),
	intent: z.object({
		high: z.number(),
		medium: z.number(),
		low: z.number(),
	}),
});

const lastRun = z.object({
	started: z.string().nullable(),
	finished: z.string().nullable(),
	newCompanies: z.number(),
	newPeople: z.number(),
	newReady: z.number(),
});

const sourceQuality = z.object({
	source: z.string(),
	companies: z.number(),
	relevant: z.number(),
	judged: z.number(),
	passed: z.number(),
});

export type SourceQuality = z.infer<typeof sourceQuality>;

const profileStatus = z.object({
	profile: leadProfile,
	product: leadProduct
		.nullish()
		.transform((value) => value ?? LEAD_PRODUCTS[0]),
	label: z.string(),
	noun: z.string(),
	running: z.boolean(),
	ours: z.boolean(),
	updated: z.string().nullable(),
	summary: leadSummary,
	lastRun: lastRun.nullable(),
	runAt: z.string(),
	batch: z.number(),
	maxBatch: z.number(),
	sources: z.array(z.string()),
	dailySources: z.array(z.string()),
	segments: z.array(z.string()),
	countries: z.array(z.string()),
	countryOptions: z
		.array(z.string())
		.nullish()
		.transform((value) => value ?? []),
	targetCountries: z
		.array(z.string())
		.nullish()
		.transform((value) => value ?? []),
	intents: z.array(z.string()),
	sourceQuality: z
		.array(sourceQuality)
		.nullish()
		.transform((value) => value ?? []),
});

export const pipelineStatus = z.object({
	profiles: z.array(profileStatus),
});

export const runLog = z.object({
	profile: leadProfile,
	running: z.boolean(),
	lines: z.array(z.string()),
});

export const rejectResult = z.object({
	ok: z.literal(true),
	removed: z.number(),
	message: z.string(),
});

export const okMessage = z.object({
	ok: z.literal(true),
	message: z.string(),
});

export const lead = z.object({
	company: z.string(),
	domain: z.string(),
	company_linkedin: z.string(),
	country: z.string(),
	segment: z.string(),
	intent: z.string(),
	intent_score: z.string(),
	intent_signals: z.string(),
	fit: z.string().default(""),
	fit_reason: z.string().default(""),
	early: z.string(),
	founded: z.string(),
	stage: z.string(),
	team_size: z.string(),
	source: z.string(),
	signal: z.string(),
	signal_url: z.string(),
	competitor: z.string().default(""),
	competitor_service: z.string().default(""),
	date_found: z.string(),
	full_name: z.string(),
	title: z.string(),
	linkedin_url: z.string(),
	email: z.string(),
	email_type: z.string(),
	verified_status: z.string(),
	phone: z.string(),
	score: z.string(),
	ready: z.string(),
	status: z.string(),
	last_updated: z.string(),
	find_people: z.string(),
});

export const leadLookup = z.object({
	matches: z.array(z.object({ profile: leadProfile, lead })),
});

export type LeadLookup = z.infer<typeof leadLookup>;

export const leadsPage = z.object({
	profile: leadProfile,
	total: z.number(),
	page: z.number(),
	pageSize: z.number(),
	rows: z.array(lead),
});

const choice = z.object({
	options: z.array(z.string()),
	selected: z.array(z.string()),
});

export const pipelineSettings = z.object({
	profile: leadProfile,
	label: z.string(),
	flags: z.array(
		z.object({ key: z.string(), label: z.string(), on: z.boolean() }),
	),
	numbers: z.array(
		z.object({
			key: z.string(),
			label: z.string(),
			min: z.number(),
			max: z.number(),
			value: z.string(),
		}),
	),
	texts: z.array(
		z.object({ key: z.string(), label: z.string(), value: z.string() }),
	),
	secrets: z.array(
		z.object({ key: z.string(), label: z.string(), set: z.boolean() }),
	),
	segments: choice,
	countries: choice,
	sources: z.object({
		options: z.array(z.string()),
		skipped: z.array(z.string()),
	}),
	earlyExempt: choice.nullable(),
});

export const SEARCH_MODES = ["browser", "api"] as const;
export type SearchMode = (typeof SEARCH_MODES)[number];

const customSearch = z.object({
	name: z.string(),
	slug: z.string(),
	what: z.array(z.string()),
	where: z.array(z.string()),
	mustHave: z.array(z.string()),
	exclude: z.array(z.string()),
	companies: z.number(),
	queries: z.array(z.string()),
	searchWith: z.enum(SEARCH_MODES).catch("browser"),
	skipDomains: z
		.array(z.string())
		.nullish()
		.transform((value) => value ?? []),
	startedAt: z.string(),
	found: z.number().nullable(),
	searched: z
		.number()
		.nullish()
		.transform((value) => value ?? null),
});

export const customSearchList = z.object({
	profile: leadProfile,
	running: z.boolean(),
	searches: z.array(customSearch),
	limits: z.object({
		max_name_chars: z.number(),
		max_what: z.number(),
		max_where: z.number(),
		max_words: z.number(),
		max_term_chars: z.number(),
		max_queries: z.number(),
		max_companies: z.number(),
		default_companies: z.number(),
	}),
});

export const customSearchPreview = z.object({
	queries: z.array(z.string()),
	slug: z.string(),
	maxQueries: z.number(),
});

export type CustomSearch = z.infer<typeof customSearch>;
export type CustomSearchList = z.infer<typeof customSearchList>;

export type CustomSearchInput = {
	profile: LeadProfile;
	name: string;
	what: string[];
	where: string[];
	mustHave: string[];
	exclude: string[];
	companies: number;
	searchWith: SearchMode;
	countries: string[];
};

export type ProfileStatus = z.infer<typeof profileStatus>;
export type PipelineStatus = z.infer<typeof pipelineStatus>;
export type Lead = z.infer<typeof lead>;
export type PipelineSettings = z.infer<typeof pipelineSettings>;

export type LeadFilters = {
	q: string;
	ready: boolean;
	hasEmail: boolean;
	intent: LeadIntent | null;
	segment: string | null;
	country: string | null;
	source: string | null;
	foundFrom: string | null;
	foundTo: string | null;
	sort: LeadSort;
	latest: boolean;
	perCompany: boolean;
};

export type SettingsUpdate = {
	profile: LeadProfile;
	flags: { [key: string]: boolean };
	numbers: { [key: string]: string };
	texts: { [key: string]: string };
	secrets: { [key: string]: string };
	clearSecrets: string[];
	segments: string[];
	countries: string[];
	skipSources: string[];
	earlyExempt: string[];
};
