import { emailIsFormatted } from "./email-html";
import { UNIFERS } from "./unifers-config";

const PLACEHOLDER = /\{\{\s*([\w.]+)\s*(?:\|\s*([^}]*?)\s*)?\}\}/g;
const SAMPLE: Record<string, string> = UNIFERS.preview.lead;

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

export function fillPlaceholders(text: string): string {
	return text.replace(
		PLACEHOLDER,
		(whole, key: string, fallback: string | undefined) =>
			SAMPLE[key] ?? fallback ?? whole,
	);
}

export function previewBodyHtml(body: string): string {
	const html =
		emailIsFormatted(body) || /<(p|br)\b/i.test(body)
			? body
			: escapeHtml(body).replace(/\r?\n/g, "<br>");
	return fillPlaceholders(html);
}

export function previewDocument(body: string): string {
	return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>p{margin:0}</style></head><body style="${UNIFERS.preview.documentStyle}">${previewBodyHtml(body)}</body></html>`;
}
