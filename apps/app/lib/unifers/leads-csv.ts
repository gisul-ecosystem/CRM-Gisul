import { campaignsApi } from "./api";
import type { LeadEvent } from "./schemas";

export type CsvLead = { email: string; name: string; steps: string[] };

const CSV_HEADER = ["Name", "Email", "Emails"];

function csvCell(value: string) {
	const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
	return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function leadsCsv(leads: CsvLead[]) {
	const rows = leads.map((lead) => [
		lead.name,
		lead.email,
		lead.steps.join(", "),
	]);
	return [CSV_HEADER, ...rows]
		.map((row) => row.map(csvCell).join(","))
		.join("\r\n");
}

export function leadsCsvFilename(campaign: string, event: LeadEvent) {
	const slug =
		campaign
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "") || "campaign";
	return `${slug}-${event}.csv`;
}

export async function allCampaignLeads(id: number, event: LeadEvent) {
	const leads: CsvLead[] = [];
	let total = Number.POSITIVE_INFINITY;
	while (leads.length < total) {
		const page = await campaignsApi.leads(id, event, leads.length);
		total = page.total;
		if (page.leads.length === 0) break;
		leads.push(...page.leads);
	}
	const seen = new Set<string>();
	return leads.filter((lead) => {
		const key = lead.email.toLowerCase();
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}
