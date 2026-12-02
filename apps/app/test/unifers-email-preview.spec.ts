import { describe, expect, it } from "bun:test";
import { parseCampaignEmails } from "@crm/validation/campaign-emails";
import {
	fillPlaceholders,
	previewBodyHtml,
	previewDocument,
} from "@/lib/unifers/email-preview";

describe("fillPlaceholders", () => {
	it("fills known fields, uses the fallback, and keeps unknown ones", () => {
		expect(fillPlaceholders("Hi {{firstName | there}}")).toBe("Hi Asha");
		expect(fillPlaceholders("At {{ company.name }}")).toBe("At Acme AI");
		expect(fillPlaceholders("{{city | your city}}")).toBe("your city");
		expect(fillPlaceholders("{{city}}")).toBe("{{city}}");
	});
});

describe("previewBodyHtml", () => {
	it("escapes plain text and keeps its line breaks", () => {
		expect(previewBodyHtml("Hi <team>\nRegards,")).toBe(
			"Hi &lt;team&gt;<br>Regards,",
		);
	});

	it("keeps formatted HTML as sent", () => {
		expect(previewBodyHtml("<strong>Hi</strong> {{firstName}}<br>x")).toBe(
			"<strong>Hi</strong> Asha<br>x",
		);
	});

	it("wraps the body in a full document", () => {
		expect(previewDocument("Hi")).toContain("<body");
		expect(previewDocument("Hi")).toContain(">Hi</body>");
	});
});

describe("parseCampaignEmails", () => {
	it("reads a saved sequence and treats a missing one as none", () => {
		expect(
			parseCampaignEmails([{ subject: "S", body: "B", waitDays: 0 }]),
		).toEqual([{ subject: "S", body: "B", waitDays: 0 }]);
		expect(parseCampaignEmails(null)).toBeNull();
	});

	it("throws on a sequence it cannot read", () => {
		expect(() => parseCampaignEmails([{ subject: 1 }])).toThrow(
			"The saved campaign emails are unreadable",
		);
	});
});
