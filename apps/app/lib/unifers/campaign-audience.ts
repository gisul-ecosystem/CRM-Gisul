import { z } from "zod";

export const campaignAudience = z.object({
	id: z.string().trim().min(1).max(120),
	name: z.string().trim().min(1).max(200),
});

export type CampaignAudience = z.infer<typeof campaignAudience>;

export function encodeAudience(audience: CampaignAudience): string {
	return encodeURIComponent(JSON.stringify(audience));
}

export function decodeAudience(header: string | null): CampaignAudience | null {
	if (!header) return null;
	let value: unknown;
	try {
		value = JSON.parse(decodeURIComponent(header));
	} catch {
		throw new Error("The audience list header is not valid JSON.");
	}
	const parsed = campaignAudience.safeParse(value);
	if (!parsed.success) {
		throw new Error(
			`The audience list header is unreadable: ${parsed.error.issues[0]?.message ?? "unknown shape"}.`,
		);
	}
	return parsed.data;
}
