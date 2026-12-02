"use client";

import { Button } from "@crm/ui/components/button";
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@crm/ui/components/dialog";
import { useState } from "react";
import { fillPlaceholders, previewDocument } from "@/lib/unifers/email-preview";

export type PreviewEmail = { subject: string; body: string; note?: string };

export function EmailPreviewDialog({
	email,
	label = "Preview",
	disabled,
}: {
	email: PreviewEmail;
	label?: string;
	disabled?: boolean;
}) {
	const [open, setOpen] = useState(false);
	const subject = fillPlaceholders(email.subject).trim() || "(no subject)";
	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={disabled}
					onPointerDown={(event) => event.stopPropagation()}
					onClick={(event) => event.stopPropagation()}
				>
					{label}
				</Button>
			</DialogTrigger>
			<DialogContent className="sm:max-w-(--container-sheet)">
				<DialogHeader>
					<DialogTitle>{subject}</DialogTitle>
					<DialogDescription>
						{email.note ??
							"How a lead sees this email. Placeholders show sample values."}
					</DialogDescription>
				</DialogHeader>
				<DialogBody>
					{open ? (
						<iframe
							title={`Preview of ${subject}`}
							sandbox="allow-popups allow-popups-to-escape-sandbox"
							srcDoc={previewDocument(email.body)}
							className="h-96 w-full rounded-md border"
						/>
					) : null}
				</DialogBody>
			</DialogContent>
		</Dialog>
	);
}
