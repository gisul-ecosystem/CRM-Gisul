import { describe, expect, it } from "bun:test";
import { leadsCsv, leadsCsvFilename } from "@/lib/unifers/leads-csv";

describe("leadsCsv", () => {
	it("writes a header and one row per lead", () => {
		expect(
			leadsCsv([
				{ email: "asha@acme.ai", name: "Asha K", steps: ["Step 1", "Step 2"] },
			]),
		).toBe('Name,Email,Emails\r\nAsha K,asha@acme.ai,"Step 1, Step 2"');
	});

	it("quotes commas and quotes, and neutralises formulas", () => {
		expect(
			leadsCsv([{ email: "x@y.z", name: '=HYPERLINK("a")', steps: [] }]),
		).toBe('Name,Email,Emails\r\n"\'=HYPERLINK(""a"")",x@y.z,');
	});
});

describe("leadsCsvFilename", () => {
	it("names the file after the campaign and the event", () => {
		expect(leadsCsvFilename("VPS Offer — UAE!", "delivered")).toBe(
			"vps-offer-uae-delivered.csv",
		);
		expect(leadsCsvFilename("—", "opened")).toBe("campaign-opened.csv");
	});
});
