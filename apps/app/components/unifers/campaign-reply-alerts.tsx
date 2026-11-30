"use client";

import {
	Field,
	FieldContent,
	FieldDescription,
	FieldLabel,
} from "@crm/ui/components/field";
import { Switch } from "@crm/ui/components/switch";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId } from "react";
import { toast } from "sonner";
import { useTRPC } from "@/lib/trpc/client";

export function CampaignReplyAlerts({
	campaignId,
	name,
}: {
	campaignId: number;
	name: string;
}) {
	const trpc = useTRPC();
	const queryClient = useQueryClient();
	const id = useId();
	const state = useQuery(
		trpc.replyAlerts.campaign.queryOptions({ campaignId }),
	);
	const save = useMutation(
		trpc.replyAlerts.setCampaign.mutationOptions({
			onSuccess: async (result) => {
				await Promise.all([
					queryClient.invalidateQueries({
						queryKey: trpc.replyAlerts.campaign.queryKey({ campaignId }),
					}),
					queryClient.invalidateQueries({
						queryKey: trpc.replyAlerts.settings.queryKey(),
					}),
				]);
				toast.success(
					result.on
						? "Replies to this campaign now send an alert."
						: "Replies to this campaign no longer send an alert.",
				);
			},
			onError: (error) => toast.error(error.message),
		}),
	);

	if (!state.data) return null;
	const { on, fromCrm, canEdit } = state.data;

	return (
		<Field orientation="horizontal">
			<Switch
				id={id}
				checked={on}
				disabled={!canEdit || save.isPending}
				onCheckedChange={(next) => save.mutate({ campaignId, name, on: next })}
			/>
			<FieldContent>
				<FieldLabel htmlFor={id}>Reply alerts for this campaign</FieldLabel>
				<FieldDescription>
					{on
						? "When a lead in this campaign replies, the people in Settings → General → Reply alerts get an email."
						: fromCrm
							? "Alerts are off for this campaign. Its replies send no email."
							: "This campaign was not created in the CRM, so its replies send no alert. Turn this on to alert on them too."}
				</FieldDescription>
			</FieldContent>
		</Field>
	);
}
