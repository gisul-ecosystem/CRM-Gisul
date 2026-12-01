import { Module } from "@nestjs/common";
import { TrpcModule } from "../trpc/trpc.module";
import { EmailTemplatesRouter } from "./email-templates.router";
import { EmailTemplatesService } from "./email-templates.service";

@Module({
	imports: [TrpcModule],
	providers: [EmailTemplatesService, EmailTemplatesRouter],
})
export class EmailTemplatesModule {}
