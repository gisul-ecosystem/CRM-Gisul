import { audienceApi } from "@/lib/outreach/api";
import { campaignsApi } from "./api";
import type { DuplicateRule, LeadsResult, UnifersLead } from "./schemas";
import { UNIFERS } from "./unifers-config";

export type AudienceLeads = {
	leads: UnifersLead[];
	read: number;
	skipped: { suppressed: number; unsubscribed: number; bounced: number };
};

export async function audienceLeads(listId: string): Promise<AudienceLeads> {
	const leads: UnifersLead[] = [];
	const skipped = { suppressed: 0, unsubscribed: 0, bounced: 0 };
	let read = 0;
	for (let page = 1; ; page += 1) {
		const batch = await audienceApi.contacts({
			page,
			limit: UNIFERS.audienceFetchLimit,
			listId,
		});
		read += batch.data.length;
		for (const contact of batch.data) {
			if (contact.suppressed) {
				skipped.suppressed += 1;
				continue;
			}
			if (contact.status !== "active") {
				skipped[contact.status] += 1;
				continue;
			}
			const fullName = `${contact.firstName} ${contact.lastName}`.trim();
			leads.push({
				email: contact.email,
				...(fullName ? { fullName } : {}),
				...(contact.company ? { companyName: contact.company } : {}),
			});
		}
		if (batch.data.length === 0 || read >= batch.total) break;
	}
	return { leads, read, skipped };
}

export function audienceSummary(audience: AudienceLeads): string {
	const reasons = [
		audience.skipped.unsubscribed
			? `${audience.skipped.unsubscribed} unsubscribed`
			: "",
		audience.skipped.bounced ? `${audience.skipped.bounced} bounced` : "",
		audience.skipped.suppressed
			? `${audience.skipped.suppressed} on the suppression list`
			: "",
	].filter(Boolean);
	const head = `${audience.leads.length} of ${audience.read} contacts become leads.`;
	return reasons.length ? `${head} Left out: ${reasons.join(", ")}.` : head;
}

export function chunks<T>(items: readonly T[], size: number): T[][] {
	const out: T[][] = [];
	for (let i = 0; i < items.length; i += size)
		out.push(items.slice(i, i + size));
	return out;
}

export function emptyResult(): LeadsResult {
	return {
		received: 0,
		added: 0,
		alreadyInCampaign: 0,
		inOtherCampaign: 0,
		rejected: [],
	};
}

export function mergeResults(a: LeadsResult, b: LeadsResult): LeadsResult {
	return {
		received: a.received + b.received,
		added: a.added + b.added,
		alreadyInCampaign: a.alreadyInCampaign + b.alreadyInCampaign,
		inOtherCampaign: a.inOtherCampaign + b.inOtherCampaign,
		rejected: [...a.rejected, ...b.rejected],
	};
}

export async function addLeadsInBatches(
	campaignId: number,
	leads: readonly UnifersLead[],
	duplicateRule: DuplicateRule,
): Promise<LeadsResult> {
	let total = emptyResult();
	for (const batch of chunks(leads, UNIFERS.maxLeadsPerCall)) {
		const result = await campaignsApi.addLeads(
			campaignId,
			batch,
			duplicateRule,
		);
		total = mergeResults(total, result.leads);
	}
	return total;
}

export function leadsSummary(result: LeadsResult): string {
	return [
		`${result.added} added`,
		result.alreadyInCampaign ? `${result.alreadyInCampaign} already in it` : "",
		result.inOtherCampaign
			? `${result.inOtherCampaign} in another campaign`
			: "",
		result.rejected.length ? `${result.rejected.length} rejected` : "",
	]
		.filter(Boolean)
		.join(" · ");
}
