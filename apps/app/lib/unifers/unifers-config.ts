const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;

export const UNIFERS = {
	proxy: {
		crmPrefix: "/api/unifers",
		upstreamPrefix: "/client-apis",
		allowedRoots: ["email-accounts", "campaigns"],
		audienceHeader: "x-crm-audience-list",
	},
	defaultUrl: "https://api.unifers.ai",
	routePrefix: "u-",
	refresh: {
		listMs: MINUTE_MS,
		activeMs: 15 * SECOND_MS,
	},
	pageSize: 25,
	pickerSize: 100,
	overview: { maxCampaigns: 50, peopleRefreshMs: 5 * MINUTE_MS },
	leadsPageSize: 50,
	maxLeadsPerCall: 1000,
	audienceFetchLimit: 100,
	maxSteps: 8,
	defaultTimeZone: "Asia/Kolkata",
	defaultWindow: { start: "09:00", end: "18:00", days: [1, 2, 3, 4, 5] },
	followUpWaitDays: 3,
	singleSend: {
		namePrefix: "Email to",
		window: { start: "00:00", end: "23:59", days: [1, 2, 3, 4, 5, 6, 7] },
		stopConditions: { onReply: true, onClick: false },
		minFollowUpDays: 1,
	},
	signOff: "Regards,",
	footer: { maxChars: 500, storageKey: "unifers.campaign.footer" },
	tenantMail: {
		env: {
			tenantId: "UNIFERS_MAIL_TENANT_ID",
			clientId: "UNIFERS_MAIL_CLIENT_ID",
			clientSecret: "UNIFERS_MAIL_CLIENT_SECRET",
		},
		loginUrl: "https://login.microsoftonline.com",
		graphUrl: "https://graph.microsoft.com/v1.0",
		scope: "https://graph.microsoft.com/.default",
		readRoles: ["Mail.Read", "Mail.ReadWrite"],
		sendRoles: ["Mail.Send"],
		maxReplyChars: 4000,
		maxReplyHtmlChars: 40000,
		lookbackMs: 30 * DAY_MS,
		pageSize: 50,
		maxPages: 6,
		maxMailboxes: 25,
		maxLeads: 50,
		maxText: 2000,
		threadMax: 50,
		messageFields:
			"id,conversationId,isDraft,from,subject,bodyPreview,uniqueBody,receivedDateTime,sentDateTime,webLink",
		timeoutMs: 20 * SECOND_MS,
		tokenEarlyMs: MINUTE_MS,
	},
	senderPlaceholder: "{{sender.",
	draft: {
		sampleSize: 100,
		maxSamples: 5,
		firstName: "{{firstName | there}}",
		company: "{{company.name | your team}}",
	},
	linkColors: [
		{ label: "Blue", value: "#1a0dab" },
		{ label: "Brand green", value: "#006B4F" },
		{ label: "Black", value: "#111111" },
		{ label: "Grey", value: "#5f6368" },
		{ label: "Red", value: "#c5221f" },
		{ label: "Purple", value: "#681da8" },
	],
	preview: {
		lead: {
			firstName: "Asha",
			fullName: "Asha Kumar",
			jobTitle: "CTO",
			"company.name": "Acme AI",
			"sender.name": "Your name",
			"sender.firstName": "You",
		},
		documentStyle:
			"font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111111;background:#ffffff;margin:16px;word-wrap:break-word",
	},
	placeholders: [
		"{{firstName | there}}",
		"{{fullName}}",
		"{{jobTitle}}",
		"{{company.name}}",
	],
} as const;
