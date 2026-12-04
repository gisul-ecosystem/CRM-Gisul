import { describe, expect, it } from "bun:test";
import {
	decodeAudience,
	encodeAudience,
} from "../lib/unifers/campaign-audience";

describe("campaign audience header", () => {
	it("reads back the list it wrote, with any characters in the name", () => {
		const audience = { id: "65f1a2", name: "CTOs · Bengaluru, “Q4”" };
		expect(decodeAudience(encodeAudience(audience))).toEqual(audience);
	});

	it("reads no header as no list", () => {
		expect(decodeAudience(null)).toBeNull();
	});

	it("refuses a header that is not a list", () => {
		expect(() => decodeAudience("not-json")).toThrow("not valid JSON");
		expect(() =>
			decodeAudience(encodeURIComponent(JSON.stringify({ id: "" }))),
		).toThrow("unreadable");
	});
});
