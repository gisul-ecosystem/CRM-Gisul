"use client";

import { Button } from "@crm/ui/components/button";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@crm/ui/components/command";
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "@crm/ui/components/field";
import { Input } from "@crm/ui/components/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@crm/ui/components/popover";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";
import {
	EmailPreviewDialog,
	type PreviewEmail,
} from "@/components/unifers/email-preview-dialog";
import { useCrmCache } from "@/lib/trpc/cache";
import { useTRPC } from "@/lib/trpc/client";
import { emailBody, emailHasText, emailText } from "@/lib/unifers/email-html";

export type TemplateContent = { subject: string; body: string };

export function EmailTemplateControls({
	subject,
	body,
	onApply,
	preview,
}: TemplateContent & {
	onApply: (content: TemplateContent) => void;
	preview?: PreviewEmail;
}) {
	return (
		<div className="flex flex-wrap gap-2">
			<UseTemplate current={{ subject, body }} onApply={onApply} />
			<SaveTemplate subject={subject} body={body} />
			{preview ? (
				<EmailPreviewDialog
					email={preview}
					disabled={!emailHasText(preview.body)}
				/>
			) : null}
		</div>
	);
}

function UseTemplate({
	current,
	onApply,
}: {
	current: TemplateContent;
	onApply: (content: TemplateContent) => void;
}) {
	const trpc = useTRPC();
	const cache = useCrmCache();
	const [open, setOpen] = useState(false);
	const templates = useQuery({
		...trpc.emailTemplates.list.queryOptions(),
		enabled: open,
	});
	const remove = useMutation(
		trpc.emailTemplates.delete.mutationOptions({
			onSuccess: async () => {
				await cache.emailTemplates();
				toast.success("Template deleted.");
			},
			onError: (error) => toast.error(error.message),
		}),
	);

	const apply = (content: TemplateContent, name: string) => {
		const previous = current;
		onApply(content);
		setOpen(false);
		toast.success(`“${name}” applied.`, {
			action: { label: "Undo", onClick: () => onApply(previous) },
		});
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button type="button" variant="outline" size="sm">
					Use a template
				</Button>
			</PopoverTrigger>
			<PopoverContent align="start">
				<Command>
					<CommandInput placeholder="Search templates" />
					<CommandList>
						<CommandEmpty>
							{templates.isPending
								? "Loading templates…"
								: templates.isError
									? templates.error.message
									: "No saved templates yet. Write an email, then click Save as template."}
						</CommandEmpty>
						<CommandGroup>
							{(templates.data ?? []).map((template) => (
								<CommandItem
									key={template.id}
									value={`${template.name} ${template.subject}`}
									onSelect={() =>
										apply(
											{ subject: template.subject, body: template.body },
											template.name,
										)
									}
								>
									<div className="flex min-w-0 flex-1 flex-col">
										<span className="truncate">{template.name}</span>
										<span className="truncate text-muted-foreground">
											{template.subject || emailText(template.body).trim()}
										</span>
									</div>
									<EmailPreviewDialog
										email={{
											subject: template.subject,
											body: emailBody(template.body),
											note: "The saved template. The sign-off and footer are added when you send. Placeholders show sample values.",
										}}
									/>
									{template.canEdit ? (
										<Button
											type="button"
											variant="ghost"
											size="sm"
											disabled={remove.isPending}
											onPointerDown={(event) => event.stopPropagation()}
											onClick={(event) => {
												event.stopPropagation();
												remove.mutate({ id: template.id });
											}}
										>
											Delete
										</Button>
									) : null}
								</CommandItem>
							))}
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
}

function SaveTemplate({ subject, body }: TemplateContent) {
	const id = useId();
	const trpc = useTRPC();
	const cache = useCrmCache();
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");
	const templates = useQuery({
		...trpc.emailTemplates.list.queryOptions(),
		enabled: open,
	});
	const trimmed = name.trim();
	const existing = (templates.data ?? []).find(
		(template) => template.name.toLowerCase() === trimmed.toLowerCase(),
	);

	const done = async (message: string) => {
		await cache.emailTemplates();
		toast.success(message);
		setOpen(false);
	};
	const create = useMutation(
		trpc.emailTemplates.create.mutationOptions({
			onSuccess: (template) => done(`Saved as “${template.name}”.`),
			onError: (error) => toast.error(error.message),
		}),
	);
	const update = useMutation(
		trpc.emailTemplates.update.mutationOptions({
			onSuccess: (template) => done(`“${template.name}” replaced.`),
			onError: (error) => toast.error(error.message),
		}),
	);
	const busy = create.isPending || update.isPending;
	const blocked = existing !== undefined && !existing.canEdit;

	const save = () => {
		if (!trimmed || blocked) return;
		if (existing) {
			update.mutate({ id: existing.id, name: existing.name, subject, body });
		} else {
			create.mutate({ name: trimmed, subject, body });
		}
	};

	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				if (next) setName(subject.trim());
				setOpen(next);
			}}
		>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={!emailHasText(body)}
				>
					Save as template
				</Button>
			</PopoverTrigger>
			<PopoverContent align="start">
				<form
					onSubmit={(event) => {
						event.preventDefault();
						save();
					}}
				>
					<FieldGroup>
						<Field>
							<FieldLabel htmlFor={id}>Template name</FieldLabel>
							<Input
								id={id}
								autoFocus
								value={name}
								placeholder="VPS offer for AI startups"
								onChange={(event) => setName(event.target.value)}
							/>
							<FieldDescription>
								{blocked
									? "Someone else saved a template with this name. Pick another name."
									: existing
										? "A template with this name exists. Saving replaces it."
										: "Everyone in the workspace can use it. The subject and the body are saved, with their formatting, links and buttons."}
							</FieldDescription>
						</Field>
						<div>
							<Button
								type="submit"
								size="sm"
								disabled={!trimmed || blocked || busy}
							>
								{existing && !blocked ? "Replace template" : "Save template"}
							</Button>
						</div>
					</FieldGroup>
				</form>
			</PopoverContent>
		</Popover>
	);
}
