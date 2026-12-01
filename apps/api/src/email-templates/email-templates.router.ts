import {
	type EmailTemplateCreateInput,
	type EmailTemplateUpdateInput,
	emailTemplate,
	emailTemplateCreateInput,
	emailTemplateDeleted,
	emailTemplateIdInput,
	emailTemplateList,
	emailTemplateUpdateInput,
} from "@crm/validation/email-templates";
import { Inject } from "@nestjs/common";
import {
	Ctx,
	Input,
	Mutation,
	Query,
	Router,
	UseMiddlewares,
} from "nestjs-trpc";
import type { AuthedTrpcContext } from "../trpc/context.types";
import { AuthMiddleware } from "../trpc/middlewares/auth.middleware";
import { restMeta } from "../trpc/openapi";
import { EmailTemplatesService } from "./email-templates.service";

@Router({ alias: "emailTemplates" })
@UseMiddlewares(AuthMiddleware)
export class EmailTemplatesRouter {
	constructor(
		@Inject(EmailTemplatesService)
		private readonly templates: EmailTemplatesService,
	) {}

	@Query({
		output: emailTemplateList,
		meta: restMeta("GET", "/email-templates", ["Email Templates"]),
	})
	async list(@Ctx() ctx: AuthedTrpcContext) {
		return this.templates.list(ctx.user.id);
	}

	@Mutation({
		input: emailTemplateCreateInput,
		output: emailTemplate,
		meta: restMeta("POST", "/email-templates", ["Email Templates"]),
	})
	async create(
		@Ctx() ctx: AuthedTrpcContext,
		@Input() input: EmailTemplateCreateInput,
	) {
		return this.templates.create(input, ctx.user.id);
	}

	@Mutation({
		input: emailTemplateUpdateInput,
		output: emailTemplate,
		meta: restMeta("PATCH", "/email-templates/{id}", ["Email Templates"]),
	})
	async update(
		@Ctx() ctx: AuthedTrpcContext,
		@Input() input: EmailTemplateUpdateInput,
	) {
		return this.templates.update(input, ctx.user.id);
	}

	@Mutation({
		input: emailTemplateIdInput,
		output: emailTemplateDeleted,
		meta: restMeta("DELETE", "/email-templates/{id}", ["Email Templates"]),
	})
	async delete(@Ctx() ctx: AuthedTrpcContext, @Input("id") id: string) {
		return this.templates.delete(id, ctx.user.id);
	}
}
