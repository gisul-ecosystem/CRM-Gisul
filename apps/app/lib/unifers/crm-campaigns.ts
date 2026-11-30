import "server-only";
import { db } from "@crm/db";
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
): Promise<void> {
	if (!upstream.ok) return;
	const parsed = createCampaignResponse.safeParse(
		await upstream.json().catch(() => null),
	);
	if (!parsed.success) return;
	const { id, name } = parsed.data.campaign;
	await db.crmCampaign.upsert({
		where: { campaignId: id },
		create: { campaignId: id, name, createdById: userId },
		update: { name },
	});
}
