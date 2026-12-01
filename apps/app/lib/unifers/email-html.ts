import { signEmail } from "./campaign-draft";
import { UNIFERS } from "./unifers-config";

const TAG = /^\s*<(p|ul|ol|h[1-6]|blockquote)\b/i;
const FORMATTING =
	/<(a|strong|b|em|i|u|s|strike|del|span|mark|ul|ol|li|h[1-6]|blockquote)\b/i;
const EMPTY_TAIL = /(?:<p\b[^>]*>(?:\s|&nbsp;| |<br\s*\/?>)*<\/p>)+$/i;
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

function isHtml(value: string): boolean {
	return TAG.test(value);
}

export function textToEmailHtml(text: string): string {
	return text
		.split(/\r?\n/)
		.map((line) => `<p>${escapeHtml(line)}</p>`)
		.join("");
}

function editorHtml(value: string): string {
	return isHtml(value) ? value : textToEmailHtml(value);
}

function withoutEmptyTail(html: string): string {
	return html.replace(EMPTY_TAIL, "");
}

export function emailText(html: string): string {
	if (!isHtml(html)) return html;
	return html
		.replace(/<\/p>\s*<\/li>/gi, "</li>")
		.replace(/<li\b[^>]*>(?:\s*<p\b[^>]*>)?/gi, "• ")
		.replace(/<\/(p|li|h[1-6])>|<br\s*\/?>/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(
			/&(amp|lt|gt|quot|#39|nbsp);/g,
			(entity) => ENTITIES[entity] ?? entity,
		)
		.replace(/ /g, " ")
		.replace(/\n$/, "");
}

export function emailHasText(html: string): boolean {
	return emailText(html).trim() !== "";
}

export function emailIsFormatted(html: string): boolean {
	return isHtml(html) && FORMATTING.test(html);
}

function paragraphs(parts: string[]): string {
	return parts.map((line) => `<p>${line}</p>`).join("");
}

export type EmailEnding = { name: string | null; footer: string };

export function signedEmailHtml(html: string, ending: EmailEnding): string {
	const body = editorHtml(html);
	const footer = withoutEmptyTail(editorHtml(ending.footer));
	const text = emailText(body);
	const footerText = emailText(footer).trim();
	if (!emailIsFormatted(body) && !emailIsFormatted(footer)) {
		return textToEmailHtml(
			signEmail(text, { name: ending.name, footer: footerText }),
		);
	}
	const signed = withoutEmptyTail(body);
	const base = text.trimEnd();
	if (footerText && base.endsWith(footerText)) return signed;
	const signature = ending.name
		? [escapeHtml(UNIFERS.signOff), escapeHtml(ending.name)]
		: [];
	const signatureText = `${UNIFERS.signOff}\n${ending.name ?? ""}`;
	const named =
		!signature.length ||
		base.includes(UNIFERS.senderPlaceholder) ||
		base.endsWith(signatureText);
	const parts = [signed];
	const hasContent = signed !== "";
	if (!named) {
		parts.push(paragraphs([...(hasContent ? [""] : ["", ""]), ...signature]));
	}
	if (footerText) {
		const underName =
			signature.length > 0 && (!named || base.endsWith(signatureText));
		if (!underName && (hasContent || !named)) parts.push(paragraphs([""]));
		parts.push(footer);
	}
	return parts.join("");
}

export function emailHtml(html: string): string {
	return withoutEmptyTail(editorHtml(html))
		.replace(/<li\b([^>]*)>\s*<p\b[^>]*>/gi, "<li$1>")
		.replace(/<\/p>\s*<\/li>/gi, "</li>")
		.replace(/<p\b[^>]*>/gi, "")
		.replace(/<\/p>/gi, "<br>")
		.replace(/<br>$/, "");
}

export function emailBody(html: string): string {
	return emailIsFormatted(html) ? emailHtml(html) : emailText(html).trimEnd();
}

export function bodyForUnifers(html: string, ending: EmailEnding): string {
	return emailBody(signedEmailHtml(html, ending));
}
