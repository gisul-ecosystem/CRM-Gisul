import { z } from "zod";

export const EMAIL_TEMPLATE_LIMITS = {
	name: 120,
	subject: 300,
	body: 100_000,
	list: 200,
} as const;

const templateName = z
	.string()
	.trim()
	.min(1, "A template needs a name.")
	.max(EMAIL_TEMPLATE_LIMITS.name);

export const emailTemplateCreateInput = z.object({
	name: templateName,
	subject: z.string().max(EMAIL_TEMPLATE_LIMITS.subject),
	body: z.string().max(EMAIL_TEMPLATE_LIMITS.body),
});

export type EmailTemplateCreateInput = z.infer<typeof emailTemplateCreateInput>;

export const emailTemplateUpdateInput = emailTemplateCreateInput.extend({
	id: z.string().min(1),
});

export type EmailTemplateUpdateInput = z.infer<typeof emailTemplateUpdateInput>;

export const emailTemplateIdInput = z.object({ id: z.string().min(1) });

export type EmailTemplateIdInput = z.infer<typeof emailTemplateIdInput>;

export const emailTemplate = z.object({
	id: z.string(),
	name: z.string(),
	subject: z.string(),
	body: z.string(),
	canEdit: z.boolean(),
	updatedAt: z.string(),
});

export type EmailTemplate = z.infer<typeof emailTemplate>;

export const emailTemplateList = z.array(emailTemplate);

export const emailTemplateDeleted = z.object({ id: z.string() });
