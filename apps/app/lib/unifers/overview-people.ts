import { allCampaignLeads } from "./leads-csv";
import type { PeopleByEvent } from "./overview";
import { type CampaignAnalytics, LEAD_EVENTS, type LeadEvent } from "./schemas";

async function eventEmails(
	analytics: readonly CampaignAnalytics[],
	event: LeadEvent,
) {
	const lists = await Promise.all(
		analytics
			.filter((data) => data.email[event] > 0)
			.map((data) => allCampaignLeads(data.campaign.id, event)),
	);
	return lists.flat().map((lead) => lead.email);
}

export async function campaignPeople(
	analytics: readonly CampaignAnalytics[],
): Promise<PeopleByEvent> {
	const lists = await Promise.all(
		LEAD_EVENTS.map((event) => eventEmails(analytics, event)),
	);
	const [sent, delivered, opened, clicked, replied] = lists;
	return {
		sent: sent ?? [],
		delivered: delivered ?? [],
		opened: opened ?? [],
		clicked: clicked ?? [],
		replied: replied ?? [],
	};
}
