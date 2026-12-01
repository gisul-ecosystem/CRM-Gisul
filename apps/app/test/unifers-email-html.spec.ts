import { describe, expect, it } from "bun:test";
import {
	bodyForUnifers,
	emailHasText,
	emailIsFormatted,
	emailText,
	signedEmailHtml,
	textToEmailHtml,
} from "../lib/unifers/email-html";
import { tenantSendRequest } from "../lib/unifers/replies";
import { UNIFERS } from "../lib/unifers/unifers-config";

const NO_ENDING = { name: null, footer: "" };

describe("campaign email bodies from the visual editor", () => {
	it("turns written text into one paragraph per line", () => {
		expect(textToEmailHtml("Hi <Asha>,\n\nThanks")).toBe(
			"<p>Hi &lt;Asha&gt;,</p><p></p><p>Thanks</p>",
		);
	});

	it("sends an email without formatting as the same plain text as before", () => {
		const html =
			"<p>Hi {{firstName | there}},</p><p></p><p>Tom &amp; Jerry</p>";
		expect(emailIsFormatted(html)).toBe(false);
		expect(bodyForUnifers(html, NO_ENDING)).toBe(
			"Hi {{firstName | there}},\n\nTom & Jerry",
		);
	});

	it("sends links, bold, italic and underline as HTML with line breaks", () => {
		const html =
			'<p>Hi,</p><p>See <a target="_blank" rel="noopener noreferrer" href="https://racko.ai/?a=1&amp;b=2" style="color:#006B4F;text-decoration:none"><strong>our plans</strong></a> and <em>more</em>.</p><p></p>';
		expect(bodyForUnifers(html, NO_ENDING)).toBe(
			'Hi,<br>See <a target="_blank" rel="noopener noreferrer" href="https://racko.ai/?a=1&amp;b=2" style="color:#006B4F;text-decoration:none"><strong>our plans</strong></a> and <em>more</em>.',
		);
	});

	it("adds the sign-off and footer after a formatted email", () => {
		const html = "<p>Read <u>this</u>.</p>";
		expect(bodyForUnifers(html, { name: "Asha", footer: "Racko <team>" })).toBe(
			"Read <u>this</u>.<br><br>Regards,<br>Asha<br>Racko &lt;team&gt;",
		);
	});

	it("adds the sign-off to a plain email as text", () => {
		expect(bodyForUnifers("<p>Hello</p>", { name: "Asha", footer: "" })).toBe(
			"Hello\n\nRegards,\nAsha",
		);
	});

	it("sends a button as a styled link on its own line", () => {
		const button =
			'<a href="https://racko.ai/demo" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#006B4F;color:#ffffff">Book a demo</a>';
		const html = `<p>Hi,</p><p data-email-button="" data-color="#006B4F" data-variant="filled">${button}</p><p>Thanks</p>`;
		expect(emailIsFormatted(html)).toBe(true);
		expect(emailHasText(html)).toBe(true);
		expect(bodyForUnifers(html, NO_ENDING)).toBe(`Hi,<br>${button}<br>Thanks`);
	});

	it("puts a formatted footer under the name", () => {
		expect(
			bodyForUnifers("<p>Hello</p>", {
				name: "Asha",
				footer: "<p><strong>Racko</strong></p><p>racko.ai</p>",
			}),
		).toBe(
			"Hello<br><br>Regards,<br>Asha<br><strong>Racko</strong><br>racko.ai",
		);
	});

	it("starts a reply with the sign-off and a formatted footer", () => {
		expect(
			signedEmailHtml("", { name: "Asha", footer: "<p><em>Racko</em></p>" }),
		).toBe("<p></p><p></p><p>Regards,</p><p>Asha</p><p><em>Racko</em></p>");
	});

	it("checks a reply's length by its text, not its HTML", () => {
		const long = textToEmailHtml(
			"a".repeat(UNIFERS.tenantMail.maxReplyChars + 1),
		);
		const request = { mailbox: "a@racko.ai", messageId: "m1" };
		expect(
			tenantSendRequest.safeParse({
				...request,
				html: "<p><strong>Hi</strong></p>",
			}).success,
		).toBe(true);
		expect(
			tenantSendRequest.safeParse({ ...request, html: "<p></p>" }).success,
		).toBe(false);
		expect(
			tenantSendRequest.safeParse({ ...request, html: long }).success,
		).toBe(false);
	});

	it("sends lists, strikethrough and coloured text as HTML", () => {
		const html =
			'<p>What you get:</p><ul><li><p>NVMe storage</p></li><li><p><span style="color: #006B4F">Root access</span></p></li></ul><p><s>Old price</s> New price</p>';
		expect(emailIsFormatted(html)).toBe(true);
		expect(bodyForUnifers(html, NO_ENDING)).toBe(
			'What you get:<br><ul><li>NVMe storage</li><li><span style="color: #006B4F">Root access</span></li></ul><s>Old price</s> New price',
		);
		expect(emailText(html)).toBe(
			"What you get:\n• NVMe storage\n• Root access\nOld price New price",
		);
	});

	it("signs a list email after the last line", () => {
		expect(
			bodyForUnifers("<ul><li><p>One</p></li></ul><p></p>", {
				name: "Asha",
				footer: "",
			}),
		).toBe("<ul><li>One</li></ul><br>Regards,<br>Asha");
	});

	it("reads an old plain-text footer saved before the editor", () => {
		expect(
			bodyForUnifers("<p>Read <u>this</u>.</p>", {
				name: null,
				footer: "Racko\nracko.ai",
			}),
		).toBe("Read <u>this</u>.<br><br>Racko<br>racko.ai");
	});

	it("treats an empty editor as no body", () => {
		expect(emailHasText("<p></p>")).toBe(false);
		expect(emailHasText("<p>&nbsp;</p>")).toBe(false);
		expect(emailText("<p>a<br>b</p>")).toBe("a\nb");
	});
});
