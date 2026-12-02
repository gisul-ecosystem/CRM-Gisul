import { z } from "zod";

export const campaignEmail = z.object({
	subject: z.string(),
	body: z.string(),
	waitDays: z.number().min(0),
});

export type CampaignEmail = z.infer<typeof campaignEmail>;

export const campaignEmails = z.array(campaignEmail);

export type CampaignEmails = z.infer<typeof campaignEmails>;

export const createCampaignRequest = z.object({
	sequence: campaignEmails.min(1),
});

export function parseCampaignEmails(value: unknown): CampaignEmails | null {
	if (value === null || value === undefined) return null;
	const parsed = campaignEmails.safeParse(value);
	if (!parsed.success) {
		throw new Error(
			`The saved campaign emails are unreadable: ${parsed.error.issues[0]?.message ?? "unknown shape"}.`,
		);
	}
	return parsed.data;
}
