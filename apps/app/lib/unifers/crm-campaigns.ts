import "server-only";
import { db } from "@crm/db";
import { createCampaignRequest } from "@crm/validation/campaign-emails";
import { createCampaignResponse } from "./schemas";
import { UNIFERS } from "./unifers-config";

export function createsCampaign(path: string, method: string): boolean {
	return (
		method.toUpperCase() === "POST" &&
		path === `${UNIFERS.proxy.upstreamPrefix}/campaigns`
	);
}

export async function recordCrmCampaign(
	upstream: Response,
	userId: string,
	request: unknown,
): Promise<void> {
	if (!upstream.ok) return;
	const parsed = createCampaignResponse.safeParse(
		await upstream.json().catch(() => null),
	);
	if (!parsed.success) return;
	const { id, name } = parsed.data.campaign;
	const sent = createCampaignRequest.safeParse(request);
	const sequence = sent.success ? sent.data.sequence : undefined;
	await db.crmCampaign.upsert({
		where: { campaignId: id },
		create: { campaignId: id, name, createdById: userId, sequence },
		update: { name, sequence },
	});
}
