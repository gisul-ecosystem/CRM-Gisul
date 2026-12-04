"use client";

import { Badge } from "@crm/ui/components/badge";
import { Button } from "@crm/ui/components/button";
import {
	Card,
	CardAction,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@crm/ui/components/card";
import { Link as TextLink } from "@crm/ui/components/link";
import { SimpleTable, SimpleTableRow } from "@crm/ui/components/simple-table";
import { Skeleton } from "@crm/ui/components/skeleton";
import { StatCard } from "@crm/ui/components/stat-card";
import { StatusIndicator } from "@crm/ui/components/status-indicator";
import { TableCell } from "@crm/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@crm/ui/components/tabs";
import { useQueries, useQuery } from "@tanstack/react-query";
import NextLink from "next/link";
import { useRef, useState } from "react";
import { useUnifersHealth } from "@/components/unifers/unifers-page";
import { COUNT } from "@/lib/outreach/format";
import { campaignsApi } from "@/lib/unifers/api";
import { unifersKeys } from "@/lib/unifers/cache";
import {
	LEAD_EVENT_LABEL,
	UNIFERS_ACCOUNT_STATUS,
	UNIFERS_CAMPAIGN_STATUS,
} from "@/lib/unifers/labels";
import {
	campaignTotals,
	peopleTotals,
	percentOf,
	type UnifersTotals,
} from "@/lib/unifers/overview";
import { campaignPeople } from "@/lib/unifers/overview-people";
import type { CampaignAnalytics } from "@/lib/unifers/schemas";
import { unifersRouteId } from "@/lib/unifers/sender";
import { UNIFERS } from "@/lib/unifers/unifers-config";
import { useWorkspaceUrl } from "@/lib/use-workspace-url";

const PERCENT = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

const PEOPLE_EVENTS = ["opened", "clicked", "replied"] as const;
type PeopleEvent = (typeof PEOPLE_EVENTS)[number];

type OverviewTotals = UnifersTotals & { enrollments: number };

const KPIS: {
	label: string;
	event?: PeopleEvent;
	value: (totals: OverviewTotals) => number;
	note: (totals: OverviewTotals) => string;
}[] = [
	{
		label: "Campaigns",
		value: (t) => t.campaigns,
		note: (t) => `${COUNT.format(t.running)} running`,
	},
	{
		label: "Leads",
		value: (t) => t.leads,
		note: (t) =>
			`Different people emailed · ${COUNT.format(t.enrollments)} enrollments`,
	},
	{
		label: "Sent",
		value: (t) => t.sent,
		note: (t) => `${PERCENT.format(percentOf(t.delivered, t.sent))}% delivered`,
	},
	{
		label: "Opened",
		event: "opened",
		value: (t) => t.opened,
		note: (t) =>
			`${PERCENT.format(percentOf(t.opened, t.delivered))}% of delivered`,
	},
	{
		label: "Clicked",
		event: "clicked",
		value: (t) => t.clicked,
		note: (t) =>
			`${PERCENT.format(percentOf(t.clicked, t.delivered))}% of delivered`,
	},
	{
		label: "Replied",
		event: "replied",
		value: (t) => t.replied,
		note: (t) =>
			`${PERCENT.format(percentOf(t.replied, t.delivered))}% of delivered`,
	},
	{
		label: "Bounced",
		value: (t) => t.bounced,
		note: (t) => `${PERCENT.format(percentOf(t.bounced, t.sent))}% of sent`,
	},
];

export function UnifersOverview() {
	const [who, setWho] = useState<PeopleEvent | null>(null);
	const peopleRef = useRef<HTMLDivElement>(null);
	const show = (event: PeopleEvent) => {
		setWho((current) => (current === event ? null : event));
		requestAnimationFrame(() =>
			peopleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
		);
	};
	const campaigns = useQuery({
		queryKey: unifersKeys.overviewCampaigns,
		queryFn: () => campaignsApi.list(0, UNIFERS.overview.maxCampaigns),
		refetchInterval: UNIFERS.refresh.listMs,
	});

	const started = (campaigns.data?.campaigns ?? []).filter(
		(campaign) => campaign.status !== "draft",
	);

	const analytics = useQueries({
		queries: started.map((campaign) => ({
			queryKey: unifersKeys.analytics(campaign.id),
			queryFn: () => campaignsApi.analytics(campaign.id),
			refetchInterval: UNIFERS.refresh.listMs,
		})),
	});

	const loaded = analytics.flatMap((result) =>
		result.data ? [result.data] : [],
	);
	const loading = analytics.some((result) => result.isPending);

	const people = useQuery({
		queryKey: unifersKeys.overviewPeople(
			loaded.map((data) => data.campaign.id),
		),
		queryFn: () => campaignPeople(loaded),
		enabled: !campaigns.isPending && !loading,
		refetchInterval: UNIFERS.overview.peopleRefreshMs,
	});

	if (campaigns.isPending) return <Skeleton className="h-48 w-full" />;
	if (campaigns.isError) {
		return (
			<p className="text-destructive text-xs">{campaigns.error.message}</p>
		);
	}

	const failed = analytics.filter((result) => result.isError).length;
	const counted = campaignTotals(loaded);
	const unique = people.data ? peopleTotals(people.data) : null;
	const totals: OverviewTotals | null = unique
		? { ...counted, ...unique, leads: unique.sent, enrollments: counted.leads }
		: null;
	const byId = new Map(loaded.map((data) => [data.campaign.id, data]));
	const shown = campaigns.data.campaigns.length;
	const total = campaigns.data.total;

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-1">
				{total > shown ? (
					<p className="text-muted-foreground text-xs">
						Totals cover the newest {COUNT.format(shown)} of{" "}
						{COUNT.format(total)} Unifers campaigns.
					</p>
				) : null}
				<p className="text-muted-foreground text-xs">
					A person in more than one campaign counts once.
				</p>
				{people.isError ? (
					<p className="text-destructive text-xs">
						Unifers did not return the people in these campaigns.{" "}
						{people.error.message}
					</p>
				) : null}
				{failed > 0 ? (
					<p className="text-destructive text-xs">
						Unifers did not return the stats of {COUNT.format(failed)}{" "}
						campaigns. The totals leave them out.
					</p>
				) : null}
			</div>

			<Card>
				<div className="grid grid-cols-2 divide-x divide-y md:grid-cols-4 xl:grid-cols-7 xl:divide-y-0">
					{KPIS.map((kpi) => (
						<StatCard
							key={kpi.label}
							label={kpi.label}
							value={totals ? COUNT.format(kpi.value(totals)) : "…"}
							description={totals ? kpi.note(totals) : undefined}
							onPress={
								kpi.event ? () => kpi.event && show(kpi.event) : undefined
							}
							pressed={kpi.event !== undefined && who === kpi.event}
						/>
					))}
				</div>
			</Card>

			<div ref={peopleRef}>
				{who ? (
					<PeopleByEvent
						event={who}
						onEvent={setWho}
						onClose={() => setWho(null)}
						campaigns={campaigns.data.campaigns}
						byId={byId}
					/>
				) : null}
			</div>

			<CampaignStats
				campaigns={campaigns.data.campaigns}
				byId={byId}
				loading={loading}
			/>
			<Mailboxes />
		</div>
	);
}

function PeopleByEvent({
	event,
	onEvent,
	onClose,
	campaigns,
	byId,
}: {
	event: PeopleEvent;
	onEvent: (event: PeopleEvent) => void;
	onClose: () => void;
	campaigns: CampaignAnalytics["campaign"][];
	byId: ReadonlyMap<number, CampaignAnalytics>;
}) {
	const href = useWorkspaceUrl();
	const withEvent = campaigns.filter(
		(campaign) => (byId.get(campaign.id)?.email[event] ?? 0) > 0,
	);
	const results = useQueries({
		queries: withEvent.map((campaign) => ({
			queryKey: unifersKeys.leads(campaign.id, event, 0),
			queryFn: () => campaignsApi.leads(campaign.id, event, 0),
			refetchInterval: UNIFERS.refresh.listMs,
		})),
	});
	const loading = results.some((result) => result.isPending);
	const failed = results.filter((result) => result.isError).length;
	const rows = withEvent.flatMap((campaign, index) =>
		(results[index]?.data?.leads ?? []).map((lead) => ({ campaign, lead })),
	);
	const cut = withEvent.filter(
		(_, index) =>
			(results[index]?.data?.total ?? 0) >
			(results[index]?.data?.leads.length ?? 0),
	);
	const label = LEAD_EVENT_LABEL[event].toLowerCase();
	const campaignHref = (id: number) =>
		href(`/outreach/campaigns/${unifersRouteId(id)}?event=${event}`);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Who {label}</CardTitle>
				<CardDescription>
					People who {label} an email, across the campaigns above. Click a
					person or a campaign to open that campaign on its {label} list.
				</CardDescription>
				<CardAction>
					<Button variant="ghost" size="sm" onClick={onClose}>
						Hide
					</Button>
				</CardAction>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				<Tabs
					value={event}
					onValueChange={(next) => {
						const match = PEOPLE_EVENTS.find((item) => item === next);
						if (match) onEvent(match);
					}}
				>
					<TabsList>
						{PEOPLE_EVENTS.map((item) => (
							<TabsTrigger key={item} value={item}>
								{LEAD_EVENT_LABEL[item]}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
				{failed > 0 ? (
					<p className="text-destructive text-xs">
						Unifers did not return the people of {COUNT.format(failed)}{" "}
						campaigns. They are left out.
					</p>
				) : null}
				{cut.length > 0 ? (
					<p className="text-muted-foreground text-xs">
						Each campaign shows its first {COUNT.format(UNIFERS.leadsPageSize)}{" "}
						people here. Open{" "}
						{cut.map((campaign) => `“${campaign.name}”`).join(", ")} to see
						everyone.
					</p>
				) : null}
				{loading && rows.length === 0 ? (
					<Skeleton className="h-24 w-full" />
				) : rows.length === 0 ? (
					<p className="text-muted-foreground text-xs">
						Nobody has {label} an email yet.
					</p>
				) : (
					<SimpleTable
						columns={[
							{ id: "person", header: "Person" },
							{ id: "email", header: "Email" },
							{ id: "campaign", header: "Campaign" },
							{ id: "steps", header: "Which email" },
						]}
					>
						{rows.map(({ campaign, lead }) => (
							<SimpleTableRow key={`${campaign.id}-${lead.email}`}>
								<TableCell className="max-w-56 px-3">
									<TextLink asChild variant="quiet">
										<NextLink
											href={campaignHref(campaign.id)}
											className="truncate font-medium"
										>
											{lead.name || lead.email}
										</NextLink>
									</TextLink>
								</TableCell>
								<TableCell className="px-3 text-muted-foreground text-xs">
									{lead.email}
								</TableCell>
								<TableCell className="max-w-64 px-3">
									<TextLink asChild variant="quiet">
										<NextLink
											href={campaignHref(campaign.id)}
											className="truncate"
										>
											{campaign.name}
										</NextLink>
									</TextLink>
								</TableCell>
								<TableCell className="px-3 text-muted-foreground text-xs">
									{lead.steps.join(", ") || "—"}
								</TableCell>
							</SimpleTableRow>
						))}
					</SimpleTable>
				)}
			</CardContent>
		</Card>
	);
}

function CampaignStats({
	campaigns,
	byId,
	loading,
}: {
	campaigns: CampaignAnalytics["campaign"][];
	byId: ReadonlyMap<number, CampaignAnalytics>;
	loading: boolean;
}) {
	const href = useWorkspaceUrl();

	return (
		<Card>
			<CardHeader>
				<CardTitle>Campaigns</CardTitle>
				<CardDescription>What each Unifers campaign has sent.</CardDescription>
				<CardAction>
					<Button asChild variant="outline" size="sm">
						<NextLink href={href("/outreach/campaigns?sender=unifers")}>
							All campaigns
						</NextLink>
					</Button>
				</CardAction>
			</CardHeader>
			<CardContent>
				{campaigns.length === 0 ? (
					<p className="text-muted-foreground text-xs">
						No Unifers campaign yet.
					</p>
				) : (
					<SimpleTable
						columns={[
							{ id: "name", header: "Campaign" },
							{ id: "status", header: "Status" },
							{ id: "leads", header: "Leads", align: "right" },
							{ id: "sent", header: "Sent", align: "right" },
							{ id: "opened", header: "Opened", align: "right" },
							{ id: "replied", header: "Replied", align: "right" },
							{ id: "bounced", header: "Bounced", align: "right" },
						]}
					>
						{campaigns.map((campaign) => {
							const stats = byId.get(campaign.id);
							const status = UNIFERS_CAMPAIGN_STATUS[campaign.status];
							const cell = (value: number | undefined) =>
								value === undefined
									? campaign.status === "draft" || !loading
										? "—"
										: "…"
									: COUNT.format(value);
							return (
								<SimpleTableRow key={campaign.id}>
									<TableCell className="max-w-72 px-3">
										<span className="flex min-w-0 items-center gap-2">
											<TextLink asChild variant="quiet">
												<NextLink
													href={href(
														`/outreach/campaigns/${unifersRouteId(campaign.id)}`,
													)}
													className="truncate font-medium"
												>
													{campaign.name}
												</NextLink>
											</TextLink>
										</span>
									</TableCell>
									<TableCell className="px-3">
										<StatusIndicator
											tone={status.tone}
											label={status.label}
											size="sm"
										/>
									</TableCell>
									<TableCell className="px-3 text-right tabular-nums">
										{COUNT.format(campaign.leadCount)}
									</TableCell>
									<TableCell className="px-3 text-right tabular-nums">
										{cell(stats?.email.sent)}
									</TableCell>
									<TableCell className="px-3 text-right tabular-nums">
										{cell(stats?.email.opened)}
									</TableCell>
									<TableCell className="px-3 text-right tabular-nums">
										{cell(stats?.email.replied)}
									</TableCell>
									<TableCell className="px-3 text-right tabular-nums">
										{cell(stats?.email.bounced)}
									</TableCell>
								</SimpleTableRow>
							);
						})}
					</SimpleTable>
				)}
			</CardContent>
		</Card>
	);
}

function Mailboxes() {
	const accounts = useUnifersHealth();

	return (
		<Card>
			<CardHeader>
				<CardTitle>Mailboxes</CardTitle>
				<CardDescription>
					The mailboxes Unifers sends from. Connect one in the campaign wizard.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{!accounts.data ? (
					<Skeleton className="h-24 w-full" />
				) : accounts.data.accounts.length === 0 ? (
					<p className="text-muted-foreground text-xs">
						No Unifers mailbox yet.
					</p>
				) : (
					<SimpleTable
						columns={[
							{ id: "email", header: "Mailbox" },
							{ id: "name", header: "From name" },
							{ id: "status", header: "Status" },
						]}
					>
						{accounts.data.accounts.map((account) => {
							const status = UNIFERS_ACCOUNT_STATUS[account.status];
							return (
								<SimpleTableRow key={account.email}>
									<TableCell className="px-3 font-medium">
										<span className="flex items-center gap-2">
											{account.email}
											{account.isDefault ? (
												<Badge variant="outline">Default</Badge>
											) : null}
										</span>
										{account.lastError ? (
											<p className="text-destructive text-xs">
												{account.lastError}
											</p>
										) : null}
									</TableCell>
									<TableCell className="px-3 text-muted-foreground text-xs">
										{account.fromName || "—"}
									</TableCell>
									<TableCell className="px-3">
										<StatusIndicator
											tone={status.tone}
											label={status.label}
											size="sm"
										/>
									</TableCell>
								</SimpleTableRow>
							);
						})}
					</SimpleTable>
				)}
			</CardContent>
		</Card>
	);
}
