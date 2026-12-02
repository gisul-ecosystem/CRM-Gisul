import { db } from "@crm/db";
import { parseCampaignEmails } from "@crm/validation/campaign-emails";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShellFallback } from "@/components/page-shell";
import { requireSession } from "@/lib/session";
import { parseUnifersRouteId } from "@/lib/unifers/route-id";
import { CampaignDetail } from "./campaign-detail";
import {
	type SavedEmails,
	UnifersCampaignDetail,
} from "./unifers-campaign-detail";

export const metadata: Metadata = {
	title: "Campaign",
};

export default function OutreachCampaignPage({
	params,
}: PageProps<"/[slug]/outreach/campaigns/[id]">) {
	return (
		<Suspense fallback={<PageShellFallback />}>
			<Campaign params={params} />
		</Suspense>
	);
}

async function Campaign({
	params,
}: Pick<PageProps<"/[slug]/outreach/campaigns/[id]">, "params">) {
	const [session, { id }] = await Promise.all([requireSession(), params]);
	const unifersId = parseUnifersRouteId(id);
	if (unifersId !== null) {
		return (
			<UnifersCampaignDetail
				id={unifersId}
				emails={await savedEmails(unifersId)}
			/>
		);
	}
	return <CampaignDetail id={id} viewerEmail={session.user.email} />;
}

async function savedEmails(campaignId: number): Promise<SavedEmails> {
	const row = await db.crmCampaign.findUnique({
		where: { campaignId },
		select: { sequence: true },
	});
	try {
		const list = parseCampaignEmails(row?.sequence);
		return list ? { kind: "saved", list } : { kind: "missing" };
	} catch (error) {
		return {
			kind: "unreadable",
			message: error instanceof Error ? error.message : String(error),
		};
	}
}
