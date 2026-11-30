import { signEmail } from "./campaign-draft";
import { UNIFERS } from "./unifers-config";

const PARAGRAPH = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
const BREAK = /<br\s*\/?>/gi;
const FORMATTING = /<(a|strong|b|em|i|u)\b/i;
const ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
	"&nbsp;": " ",
};

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function plainText(inner: string): string {
	return inner
		.replace(BREAK, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(
			/&(amp|lt|gt|quot|#39|nbsp);/g,
			(entity) => ENTITIES[entity] ?? entity,
		)
		.replace(/ /g, " ");
}

function lines(html: string): string[] {
	const found = [...html.matchAll(PARAGRAPH)].map((match) => match[1] ?? "");
	if (found.length) return found;
	return html ? html.split(/\r?\n/).map(escapeHtml) : [];
}

export function textToEmailHtml(text: string): string {
	return text
		.split(/\r?\n/)
		.map((line) => `<p>${escapeHtml(line)}</p>`)
		.join("");
}

export function emailText(html: string): string {
	return lines(html).map(plainText).join("\n");
}

export function emailHasText(html: string): boolean {
	return emailText(html).trim() !== "";
}

export function emailIsFormatted(html: string): boolean {
	return lines(html).some((line) => FORMATTING.test(line));
}

function withoutTrailingBlanks(parts: string[]): string[] {
	let last = parts.length;
	while (last > 0 && plainText(parts[last - 1] ?? "").trim() === "") last--;
	return parts.slice(0, last);
}

function paragraphs(parts: string[]): string {
	return parts.map((line) => `<p>${line}</p>`).join("");
}

export type EmailEnding = { name: string | null; footer: string };

export function signedEmailHtml(html: string, ending: EmailEnding): string {
	const body = lines(html);
	const footer = withoutTrailingBlanks(lines(ending.footer));
	const text = body.map(plainText).join("\n");
	const footerText = footer.map(plainText).join("\n").trim();
	if (!emailIsFormatted(html) && !emailIsFormatted(ending.footer)) {
		return textToEmailHtml(
			signEmail(text, { name: ending.name, footer: footerText }),
		);
	}
	const signed = withoutTrailingBlanks(body);
	const base = text.trimEnd();
	if (footerText && base.endsWith(footerText)) return paragraphs(signed);
	const signature = ending.name
		? [escapeHtml(UNIFERS.signOff), escapeHtml(ending.name)]
		: [];
	const signatureText = signature.map(plainText).join("\n");
	const named =
		!signature.length ||
		base.includes(UNIFERS.senderPlaceholder) ||
		base.endsWith(signatureText);
	const out = [...signed];
	if (!named) out.push(...(out.length ? [""] : ["", ""]), ...signature);
	if (footer.length) {
		const underName =
			signature.length > 0 && (!named || base.endsWith(signatureText));
		out.push(...(underName || !out.length ? [] : [""]), ...footer);
	}
	return paragraphs(out);
}

export function emailHtml(html: string): string {
	return withoutTrailingBlanks(lines(html)).join("<br>");
}

export function emailBody(html: string): string {
	return emailIsFormatted(html) ? emailHtml(html) : emailText(html).trimEnd();
}

export function bodyForUnifers(html: string, ending: EmailEnding): string {
	return emailBody(signedEmailHtml(html, ending));
}
