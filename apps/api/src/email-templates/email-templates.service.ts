import { isWorkspaceAdmin, workspaceRoleOf } from "@crm/auth";
import { type Db, Prisma as PrismaNamespace } from "@crm/db";
import {
	EMAIL_TEMPLATE_LIMITS,
	type EmailTemplate,
	type EmailTemplateCreateInput,
	type EmailTemplateUpdateInput,
} from "@crm/validation/email-templates";
import {
	ConflictException,
	ForbiddenException,
	Injectable,
	NotFoundException,
} from "@nestjs/common";
import { InjectDatabase } from "../database/database.constants";

type TemplateRow = {
	id: string;
	name: string;
	subject: string;
	body: string;
	createdById: string | null;
	updatedAt: Date;
};

@Injectable()
export class EmailTemplatesService {
	constructor(@InjectDatabase() private readonly db: Db) {}

	async list(userId: string): Promise<EmailTemplate[]> {
		const [rows, admin] = await Promise.all([
			this.db.emailTemplate.findMany({
				orderBy: { updatedAt: "desc" },
				take: EMAIL_TEMPLATE_LIMITS.list,
			}),
			this.isAdmin(userId),
		]);
		return rows.map((row) => this.serialize(row, userId, admin));
	}

	async create(
		input: EmailTemplateCreateInput,
		userId: string,
	): Promise<EmailTemplate> {
		try {
			const row = await this.db.emailTemplate.create({
				data: { ...input, createdById: userId },
			});
			return this.serialize(row, userId, await this.isAdmin(userId));
		} catch (error) {
			throw this.translate(error);
		}
	}

	async update(
		input: EmailTemplateUpdateInput,
		userId: string,
	): Promise<EmailTemplate> {
		const admin = await this.mayChange(input.id, userId);
		try {
			const row = await this.db.emailTemplate.update({
				where: { id: input.id },
				data: { name: input.name, subject: input.subject, body: input.body },
			});
			return this.serialize(row, userId, admin);
		} catch (error) {
			throw this.translate(error, input.id);
		}
	}

	async delete(id: string, userId: string): Promise<{ id: string }> {
		await this.mayChange(id, userId);
		try {
			await this.db.emailTemplate.delete({ where: { id } });
		} catch (error) {
			throw this.translate(error, id);
		}
		return { id };
	}

	private async isAdmin(userId: string): Promise<boolean> {
		return isWorkspaceAdmin(await workspaceRoleOf(userId, this.db));
	}

	private async mayChange(id: string, userId: string): Promise<boolean> {
		const [row, admin] = await Promise.all([
			this.db.emailTemplate.findUnique({
				where: { id },
				select: { createdById: true },
			}),
			this.isAdmin(userId),
		]);
		if (!row) throw new NotFoundException(`No email template with id ${id}.`);
		if (!admin && row.createdById !== userId) {
			throw new ForbiddenException(
				"Only the person who saved this template, or an owner or admin, can change it.",
			);
		}
		return admin;
	}

	private serialize(
		row: TemplateRow,
		userId: string,
		admin: boolean,
	): EmailTemplate {
		return {
			id: row.id,
			name: row.name,
			subject: row.subject,
			body: row.body,
			canEdit: admin || row.createdById === userId,
			updatedAt: row.updatedAt.toISOString(),
		};
	}

	private translate(cause: unknown, id?: string): never {
		if (cause instanceof PrismaNamespace.PrismaClientKnownRequestError) {
			if (cause.code === "P2002") {
				throw new ConflictException(
					"A template with that name already exists. Pick another name.",
				);
			}
			if (cause.code === "P2025") {
				throw new NotFoundException(`No email template with id ${id}.`);
			}
		}
		throw cause;
	}
}
