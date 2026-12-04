"use client";

import { Badge } from "@crm/ui/components/badge";
import { Button } from "@crm/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@crm/ui/components/card";
import { Field, FieldLabel } from "@crm/ui/components/field";
import { FormattedText } from "@crm/ui/components/formatted-text";
import { Input } from "@crm/ui/components/input";
import { Link as TextLink } from "@crm/ui/components/link";
import { SimpleTable, SimpleTableRow } from "@crm/ui/components/simple-table";
import { Skeleton } from "@crm/ui/components/skeleton";
import { Spinner } from "@crm/ui/components/spinner";
import { StatusIndicator } from "@crm/ui/components/status-indicator";
import { TableCell } from "@crm/ui/components/table";
import { TablePagination } from "@crm/ui/components/table-pagination";
import { Tabs, TabsList, TabsTrigger } from "@crm/ui/components/tabs";
import { ToggleGroup, ToggleGroupItem } from "@crm/ui/components/toggle-group";
import { useMutation, useQuery } from "@tanstack/react-query";
import NextLink from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useId, useState } from "react";
import { toast } from "sonner";
import { LocalDateTime } from "@/components/local-date-time";
import { ConfirmDialog } from "@/components/outreach/confirm-dialog";
import {
	CrmCell,
	useAddToCrm,
	useCrmMatches,
} from "@/components/unifers/add-to-crm";
import { CampaignReplyAlerts } from "@/components/unifers/campaign-reply-alerts";
import { EmailPreviewDialog } from "@/components/unifers/email-preview-dialog";
import {
	ReplyDialog,
	type ReplyTarget,
} from "@/components/unifers/reply-dialog";
import { UnifersPage } from "@/components/unifers/unifers-page";
import { WaitingBadge } from "@/components/unifers/waiting-badge";
import { downloadText } from "@/lib/download";
import { COUNT, DATE_TIME } from "@/lib/outreach/format";
import { useTRPC } from "@/lib/trpc/client";
import { campaignsApi, repliesApi } from "@/lib/unifers/api";
import { unifersKeys, useUnifersCache } from "@/lib/unifers/cache";
import {
	LEAD_EVENT_LABEL,
	UNIFERS_CAMPAIGN_STATUS,
} from "@/lib/unifers/labels";
import {
	allCampaignLeads,
	leadsCsv,
	leadsCsvFilename,
} from "@/lib/unifers/leads-csv";
import {
	campaignStart,
	mergeReplies,
	REPLY_FILTERS,
	type ReplyFilter,
	type ShownReply,
	WAITING_LABEL,
} from "@/lib/unifers/replies";
import {
	type CampaignAction,
	type CampaignAnalytics,
	LEAD_EVENTS,
} from "@/lib/unifers/schemas";
import { UNIFERS } from "@/lib/unifers/unifers-config";
import { useWorkspaceUrl } from "@/lib/use-workspace-url";

const PERCENT = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

export type SavedEmail = { subject: string; body: string; waitDays: number };

export type SavedEmails =
	| { kind: "saved"; list: SavedEmail[] }
	| { kind: "missing" }
	| { kind: "unreadable"; message: string };

export type SavedAudience = { id: string; name: string } | null;

export function UnifersCampaignDetail({
	id,
	emails,
	audience,
}: {
	id: number;
	emails: SavedEmails;
	audience: SavedAudience;
}) {
	const analytics = useQuery({
		queryKey: unifersKeys.analytics(id),
		queryFn: () => campaignsApi.analytics(id),
		refetchInterval: UNIFERS.refresh.activeMs,
	});
	const name = analytics.data?.campaign.name ?? "Campaign";

	return (
		<UnifersPage
			title={
				<span className="flex items-center gap-2">
					{name}
					<Badge variant="outline">Unifers</Badge>
				</span>
			}
			description="Sent with Unifers. Numbers refresh every few seconds."
		>
			{analytics.isPending ? (
				<Skeleton className="h-64 w-full rounded-lg" />
			) : analytics.isError ? (
				<p className="text-destructive text-xs">{analytics.error.message}</p>
			) : (
				<Detail
					id={id}
					data={analytics.data}
					emails={emails}
					audience={audience}
				/>
			)}
		</UnifersPage>
	);
}

function Detail({
	id,
	data,
	emails,
	audience,
}: {
	id: number;
	data: CampaignAnalytics;
	emails: SavedEmails;
	audience: SavedAudience;
}) {
	const href = useWorkspaceUrl();
	const trpc = useTRPC();
	const workspace = useQuery(trpc.workspace.get.queryOptions());
	const isAdmin = workspace.data?.canChangeRoles ?? false;
	const cache = useUnifersCache();
	const scheduleId = useId();
	const [scheduleAt, setScheduleAt] = useState("");
	const [cancelling, setCancelling] = useState(false);
	const { campaign, leads, email } = data;
	const status = UNIFERS_CAMPAIGN_STATUS[campaign.status];

	const change = useMutation({
		mutationFn: ({
			action,
			startAt,
		}: {
			action: CampaignAction;
			startAt?: string;
		}) => campaignsApi.setStatus(id, action, startAt),
		onSuccess: async (result) => {
			await cache.everything();
			setCancelling(false);
			toast.success(
				`Now ${UNIFERS_CAMPAIGN_STATUS[result.campaign.status].label.toLowerCase()}.`,
			);
		},
		onError: (error) => toast.error(error.message),
	});

	const canStart = ["draft", "scheduled", "paused"].includes(campaign.status);
	const canPause = ["active", "scheduled"].includes(campaign.status);
	const canCancel = ["active", "paused"].includes(campaign.status);
	const scheduleValid =
		scheduleAt !== "" && new Date(scheduleAt).getTime() > Date.now();

	const tiles = [
		["Leads", leads.total, `${COUNT.format(leads.enrolled)} in the sequence`],
		[
			"Sent",
			email.sent,
			`${PERCENT.format(email.rates.deliveredPctOfSent)}% delivered`,
		],
		[
			"Opened",
			email.opened,
			`${PERCENT.format(email.rates.openedPctOfDelivered)}% of delivered`,
		],
		[
			"Clicked",
			email.clicked,
			`${PERCENT.format(email.rates.clickedPctOfDelivered)}% of delivered`,
		],
		[
			"Replied",
			email.replied,
			`${PERCENT.format(email.rates.repliedPctOfDelivered)}% of delivered`,
		],
		[
			"Bounced",
			email.bounced,
			`${PERCENT.format(email.rates.bouncedPctOfSent)}% of sent`,
		],
	] as const;

	const saved = emails.kind === "saved" ? emails.list : [];
	const emailSteps = data.steps.filter((step) => step.type !== "wait");
	const savedFor = (stepId: string) => {
		const position = emailSteps.findIndex((step) => step.id === stepId);
		return position >= 0 ? (saved[position] ?? null) : null;
	};

	return (
		<div className="flex flex-col gap-6">
			<Card>
				<CardHeader>
					<CardTitle>
						<StatusIndicator tone={status.tone} label={status.label} />
					</CardTitle>
					<CardDescription>
						{campaign.senders.length
							? `From ${campaign.senders.join(", ")}.`
							: "From your default Unifers mailbox."}{" "}
						{campaign.sendWindow?.start && campaign.sendWindow.end
							? `Sends ${campaign.sendWindow.start}–${campaign.sendWindow.end} ${campaign.sendWindow.timeZone ?? "UTC"}.`
							: "Sends at any time."}
						{campaign.scheduledStartAt && campaign.status === "scheduled"
							? ` Starts ${new Date(campaign.scheduledStartAt).toLocaleString()}.`
							: ""}
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-4">
					{audience ? (
						<p className="text-sm">
							Leads list:{" "}
							<TextLink asChild>
								<NextLink
									href={href(
										`/outreach/audiences?list=${encodeURIComponent(audience.id)}`,
									)}
								>
									{audience.name}
								</NextLink>
							</TextLink>
						</p>
					) : (
						<p className="text-muted-foreground text-xs">
							The CRM has no leads list for this campaign. It saves the list for
							campaigns created in the wizard from now on.
						</p>
					)}
					<CampaignReplyAlerts campaignId={id} name={campaign.name} />
					{campaign.lastError ? (
						<p className="text-destructive text-sm">{campaign.lastError}</p>
					) : null}
					{isAdmin ? (
						<div className="flex flex-wrap items-end gap-3">
							<Button
								size="sm"
								disabled={!canStart || change.isPending}
								onClick={() => change.mutate({ action: "start" })}
							>
								{campaign.status === "paused" ? "Resume" : "Start now"}
							</Button>
							<Button
								variant="outline"
								size="sm"
								disabled={!canPause || change.isPending}
								onClick={() => change.mutate({ action: "pause" })}
							>
								Pause
							</Button>
							<Button
								variant="outline"
								size="sm"
								disabled={!canCancel || change.isPending}
								onClick={() => setCancelling(true)}
							>
								Cancel campaign
							</Button>
							{campaign.status === "draft" ||
							campaign.status === "scheduled" ? (
								<>
									<Field className="w-auto">
										<FieldLabel htmlFor={scheduleId}>Schedule for</FieldLabel>
										<Input
											id={scheduleId}
											type="datetime-local"
											value={scheduleAt}
											onChange={(event) => setScheduleAt(event.target.value)}
										/>
									</Field>
									<Button
										variant="outline"
										size="sm"
										disabled={!scheduleValid || change.isPending}
										onClick={() =>
											change.mutate({
												action: "start",
												startAt: new Date(scheduleAt).toISOString(),
											})
										}
									>
										Schedule
									</Button>
								</>
							) : null}
						</div>
					) : (
						<p className="text-muted-foreground text-sm">
							Only an owner or an admin can start, schedule, pause or cancel
							this campaign.
						</p>
					)}
				</CardContent>
			</Card>

			<div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
				{tiles.map(([label, value, note]) => (
					<Card key={label}>
						<CardHeader>
							<CardDescription>{label}</CardDescription>
							<CardTitle>{COUNT.format(value)}</CardTitle>
							<CardDescription>{note}</CardDescription>
						</CardHeader>
					</Card>
				))}
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Steps</CardTitle>
					<CardDescription>
						Where leads are in the sequence, and how each email did. Click
						Preview to see an email as a lead sees it.
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-3">
					{emails.kind === "missing" ? (
						<p className="text-muted-foreground text-xs">
							The CRM has no copy of these emails. It saves them for campaigns
							created from the CRM after this update.
						</p>
					) : emails.kind === "unreadable" ? (
						<p className="text-destructive text-xs">{emails.message}</p>
					) : null}
					<SimpleTable
						columns={[
							{ id: "step", header: "Step" },
							{ id: "waiting", header: "Waiting here", align: "right" },
							{ id: "sent", header: "Sent", align: "right" },
							{ id: "opened", header: "Opened", align: "right" },
							{ id: "replied", header: "Replied", align: "right" },
							{ id: "bounced", header: "Bounced", align: "right" },
							{ id: "preview", header: "" },
						]}
					>
						{data.steps.map((step) => (
							<SimpleTableRow key={step.id}>
								<TableCell className="max-w-72 truncate px-3">
									{step.type === "wait"
										? `Wait ${step.wait ?? ""}`
										: (step.subject ?? step.id)}
								</TableCell>
								<TableCell className="px-3 text-right tabular-nums">
									{COUNT.format(step.waiting)}
								</TableCell>
								<TableCell className="px-3 text-right tabular-nums">
									{step.email ? COUNT.format(step.email.sent) : "—"}
								</TableCell>
								<TableCell className="px-3 text-right tabular-nums">
									{step.email ? COUNT.format(step.email.opened) : "—"}
								</TableCell>
								<TableCell className="px-3 text-right tabular-nums">
									{step.email ? COUNT.format(step.email.replied) : "—"}
								</TableCell>
								<TableCell className="px-3 text-right tabular-nums">
									{step.email ? COUNT.format(step.email.bounced) : "—"}
								</TableCell>
								<TableCell className="px-3 text-right">
									{step.type === "wait" ? null : (
										<StepPreview email={savedFor(step.id)} />
									)}
								</TableCell>
							</SimpleTableRow>
						))}
					</SimpleTable>
				</CardContent>
			</Card>

			<LeadsByEvent
				id={id}
				name={campaign.name}
				since={campaignStart(campaign.createdAt)}
			/>

			<ConfirmDialog
				open={cancelling}
				title={`Cancel “${campaign.name}”?`}
				description="It stops for good. Leads still in the sequence leave it. This cannot be undone."
				action="Cancel campaign"
				pending={change.isPending}
				onConfirm={() => change.mutate({ action: "cancel" })}
				onClose={() => setCancelling(false)}
			/>
		</div>
	);
}

function StepPreview({ email }: { email: SavedEmail | null }) {
	if (!email) return null;
	return (
		<EmailPreviewDialog
			email={{
				subject: email.subject,
				body: email.body,
				note: "The email as sent to Unifers, with the sign-off and footer. Placeholders show sample values.",
			}}
		/>
	);
}

function LeadsByEvent({
	id,
	name,
	since,
}: {
	id: number;
	name: string;
	since: string | null;
}) {
	const trpc = useTRPC();
	const href = useWorkspaceUrl();
	const [event, setEvent] = useQueryState(
		"event",
		parseAsStringLiteral(LEAD_EVENTS).withDefault("replied"),
	);
	const [page, setPage] = useState(1);
	const [replying, setReplying] = useState<ReplyTarget | null>(null);
	const [filter, setFilter] = useState<ReplyFilter>("all");
	const { leadsPageSize } = UNIFERS;
	const offset = (page - 1) * leadsPageSize;

	const leads = useQuery({
		queryKey: unifersKeys.leads(id, event, offset),
		queryFn: () => campaignsApi.leads(id, event, offset),
		placeholderData: (previous) => previous,
		refetchInterval: UNIFERS.refresh.listMs,
	});

	const emails =
		event === "replied"
			? (leads.data?.leads ?? []).map((lead) => lead.email)
			: [];
	const replies = useQuery({
		...trpc.contacts.unifersReplies.queryOptions({ emails, since }),
		enabled: emails.length > 0,
		refetchInterval: UNIFERS.refresh.listMs,
	});
	const tenant = useQuery({
		queryKey: [...unifersKeys.replies, "campaign", id, offset, emails],
		queryFn: () => repliesApi.fromTenant({ emails, since }),
		enabled: emails.length > 0,
		refetchInterval: UNIFERS.refresh.listMs,
		retry: false,
	});
	const replyOf = mergeReplies(
		tenant.data?.replies ?? [],
		replies.data?.replies ?? [],
	);
	const tenantData = tenant.data?.configured ? tenant.data : null;
	const tenantOn = tenantData !== null;
	const loadingReplies =
		replies.isPending || (tenant.isPending && emails.length > 0);
	const missing = emails.filter((email) => !replyOf.has(email.toLowerCase()));
	const waitingOnUs = emails.filter(
		(email) => replyOf.get(email.toLowerCase())?.waitingOn === "us",
	).length;
	const filtering = event === "replied" && tenantOn && filter === "us";
	const people = (leads.data?.leads ?? []).map((lead) => ({
		email: lead.email,
		name: lead.name,
	}));
	const crm = useCrmMatches(people);
	const addToCrm = useAddToCrm(`${LEAD_EVENT_LABEL[event]} in “${name}”`);
	const notInCrm = people.filter((person) => !crm.contactOf(person.email));
	const exportLeads = useMutation({
		mutationFn: () => allCampaignLeads(id, event),
		onSuccess: (all) => {
			downloadText(leadsCsvFilename(name, event), leadsCsv(all));
			toast.success(
				`Downloaded ${COUNT.format(all.length)} ${LEAD_EVENT_LABEL[event].toLowerCase()} leads.`,
			);
		},
		onError: (error) => toast.error(error.message),
	});
	const shownLeads = (leads.data?.leads ?? []).filter(
		(lead) =>
			!filtering || replyOf.get(lead.email.toLowerCase())?.waitingOn === "us",
	);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Leads by what they did</CardTitle>
				<CardDescription>
					Pick an event to see who it happened to, and at which email. Replied
					shows what each person wrote, read from the sending mailboxes.
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				<Tabs
					value={event}
					onValueChange={(next) => {
						const match = LEAD_EVENTS.find((item) => item === next);
						if (match) {
							setEvent(match);
							setPage(1);
						}
					}}
				>
					<TabsList>
						{LEAD_EVENTS.map((item) => (
							<TabsTrigger key={item} value={item}>
								{LEAD_EVENT_LABEL[item]}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
				<div className="flex flex-wrap items-center justify-between gap-2">
					{event === "replied" && tenantOn ? (
						<ToggleGroup
							type="single"
							variant="outline"
							size="sm"
							spacing={1}
							value={filter}
							onValueChange={(next) => {
								const match = REPLY_FILTERS.find((item) => item === next);
								if (match) setFilter(match);
							}}
						>
							<ToggleGroupItem value="all">All replies</ToggleGroupItem>
							<ToggleGroupItem value="us">
								{WAITING_LABEL.us} ({COUNT.format(waitingOnUs)})
							</ToggleGroupItem>
						</ToggleGroup>
					) : (
						<span />
					)}
					<div className="flex flex-wrap gap-2">
						<Button
							variant="outline"
							size="sm"
							disabled={exportLeads.isPending || !leads.data?.total}
							onClick={() => exportLeads.mutate()}
						>
							{exportLeads.isPending ? (
								<Spinner data-icon="inline-start" />
							) : null}
							Download CSV
						</Button>
						{notInCrm.length > 0 && !crm.loading ? (
							<Button
								variant="outline"
								size="sm"
								disabled={addToCrm.isPending}
								onClick={() => addToCrm.mutate(notInCrm)}
							>
								{addToCrm.isPending ? (
									<Spinner data-icon="inline-start" />
								) : null}
								Add {COUNT.format(notInCrm.length)} on this page to CRM
							</Button>
						) : null}
					</div>
				</div>
				{leads.isPending ? (
					<Skeleton className="h-32 w-full rounded-lg" />
				) : leads.isError ? (
					<p className="text-destructive text-xs">{leads.error.message}</p>
				) : leads.data.leads.length === 0 ? (
					<p className="text-muted-foreground text-sm">Nobody yet.</p>
				) : shownLeads.length === 0 ? (
					<p className="text-muted-foreground text-sm">
						Nobody on this page is waiting on us.
					</p>
				) : (
					<SimpleTable
						columns={[
							{ id: "person", header: "Person" },
							{ id: "steps", header: "Emails" },
							...(event === "replied"
								? [{ id: "reply", header: "Their reply" }]
								: []),
							{ id: "crm", header: "CRM" },
						]}
					>
						{shownLeads.map((lead) => (
							<SimpleTableRow key={lead.email}>
								<TableCell className="max-w-72 px-3">
									<p className="truncate">{lead.name || lead.email}</p>
									<p className="truncate text-muted-foreground text-xs">
										{lead.email}
									</p>
								</TableCell>
								<TableCell className="px-3 text-muted-foreground text-xs">
									{lead.steps.join(", ") || "—"}
								</TableCell>
								{event === "replied" ? (
									<TableCell className="min-w-72 px-3 align-top">
										<ReplyCell
											reply={replyOf.get(lead.email.toLowerCase()) ?? null}
											loading={loadingReplies}
											contactHref={(contactId) =>
												href(`/contacts/${contactId}`)
											}
											onReply={(reply) =>
												setReplying({ ...reply, leadName: lead.name || null })
											}
										/>
									</TableCell>
								) : null}
								<TableCell className="px-3 align-top">
									<CrmCell
										person={{ email: lead.email, name: lead.name }}
										contactId={crm.contactOf(lead.email)}
										loading={crm.loading}
										adding={addToCrm.isPending}
										onAdd={(person) => addToCrm.mutate([person])}
									/>
								</TableCell>
							</SimpleTableRow>
						))}
					</SimpleTable>
				)}
				{(leads.data?.total ?? 0) > leadsPageSize ? (
					<TablePagination
						page={page}
						totalPages={Math.ceil((leads.data?.total ?? 0) / leadsPageSize)}
						pageSize={leadsPageSize}
						total={leads.data?.total ?? 0}
						onPageChange={setPage}
						loading={leads.isFetching}
					/>
				) : null}
				{event === "replied" && replies.isError ? (
					<p className="text-destructive text-xs">{replies.error.message}</p>
				) : null}
				{event === "replied" && tenant.isError ? (
					<p className="text-destructive text-xs">{tenant.error.message}</p>
				) : null}
				{event === "replied" && tenantData
					? tenantData.failed.map((failure) => (
							<p key={failure.mailbox} className="text-destructive text-xs">
								Could not read {failure.mailbox}: {failure.reason}
							</p>
						))
					: null}
				{event === "replied" && tenantData ? (
					<p className="text-muted-foreground text-xs">
						Read live from {COUNT.format(tenantData.mailboxes.length)} Unifers
						mailbox{tenantData.mailboxes.length === 1 ? "" : "es"} in your
						Microsoft tenant.
					</p>
				) : null}
				{event === "replied" &&
				(replies.data?.scope ?? tenant.data?.scope) === "own" ? (
					<p className="text-muted-foreground text-xs">
						You see replies that reached your own mailbox. Owners and admins see
						replies from every sending mailbox.
					</p>
				) : null}
				{event === "replied" &&
				!tenantOn &&
				replies.isSuccess &&
				missing.length > 0 ? (
					<p className="text-muted-foreground text-xs">
						Unifers does not share reply text. The CRM shows it once the mailbox
						that sent the campaign is connected in{" "}
						<TextLink asChild>
							<NextLink href={href("/settings/connections")}>
								Settings → Connections
							</NextLink>
						</TextLink>{" "}
						and has synced.
					</p>
				) : null}
			</CardContent>
			<ReplyDialog target={replying} onClose={() => setReplying(null)} />
		</Card>
	);
}

function ReplyCell({
	reply,
	loading,
	contactHref,
	onReply,
}: {
	reply: ShownReply | null;
	loading: boolean;
	contactHref: (contactId: string) => string;
	onReply: (reply: Omit<ReplyTarget, "leadName">) => void;
}) {
	if (loading) return <Skeleton className="h-8 w-full" />;
	if (!reply) {
		return (
			<p className="text-muted-foreground text-xs">No reply text found.</p>
		);
	}
	return (
		<div className="flex flex-col gap-1">
			<WaitingBadge on={reply.waitingOn} />
			<p className="text-muted-foreground text-xs">
				<LocalDateTime date={reply.sentAt} options={DATE_TIME} />
				{reply.mailbox ? ` · to ${reply.mailbox}` : null}
				{reply.webLink ? (
					<>
						{" · "}
						<TextLink href={reply.webLink} target="_blank" rel="noreferrer">
							Open in Outlook
						</TextLink>
					</>
				) : null}
				{reply.contactId ? (
					<>
						{" · "}
						<TextLink asChild>
							<NextLink href={contactHref(reply.contactId)}>
								Open contact
							</NextLink>
						</TextLink>
					</>
				) : null}
			</p>
			<FormattedText text={reply.text || reply.subject || "(empty)"} />
			{reply.mailbox && reply.messageId ? (
				<div>
					<Button
						variant="outline"
						size="sm"
						onClick={() =>
							onReply({
								email: reply.email,
								subject: reply.subject,
								text: reply.text,
								mailbox: reply.mailbox ?? "",
								mailboxName: reply.mailboxName,
								messageId: reply.messageId ?? "",
							})
						}
					>
						Open conversation
					</Button>
				</div>
			) : null}
		</div>
	);
}
