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
		const row = await db.crmCampaign.findUnique({
			where: { campaignId: unifersId },
			select: { sequence: true, audienceListId: true, audienceListName: true },
		});
		return (
			<UnifersCampaignDetail
				id={unifersId}
				emails={savedEmails(row?.sequence)}
				audience={
					row?.audienceListId && row.audienceListName
						? { id: row.audienceListId, name: row.audienceListName }
						: null
				}
			/>
		);
	}
	return <CampaignDetail id={id} viewerEmail={session.user.email} />;
}

function savedEmails(sequence: unknown): SavedEmails {
	try {
		const list = parseCampaignEmails(sequence);
		return list ? { kind: "saved", list } : { kind: "missing" };
	} catch (error) {
		return {
			kind: "unreadable",
			message: error instanceof Error ? error.message : String(error),
		};
	}
}
