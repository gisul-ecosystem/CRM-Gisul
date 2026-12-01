"use client";

import { Button } from "@crm/ui/components/button";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@crm/ui/components/field";
import { Input } from "@crm/ui/components/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@crm/ui/components/popover";
import { Switch } from "@crm/ui/components/switch";
import { textareaVariants } from "@crm/ui/components/textarea";
import { Toggle } from "@crm/ui/components/toggle";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@crm/ui/components/toggle-group";
import { cn } from "@crm/ui/lib/utils";
import Link from "@tiptap/extension-link";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { Fragment, Slice } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import {
	type Editor,
	EditorContent,
	Node,
	useEditor,
	useEditorState,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
	BaselineIcon,
	BoldIcon,
	ItalicIcon,
	LinkIcon,
	ListIcon,
	ListOrderedIcon,
	RectangleHorizontalIcon,
	StrikethroughIcon,
	UnderlineIcon,
} from "lucide-react";
import { useEffect, useId, useState } from "react";

export type RichTextColor = { label: string; value: string };

const PASTE = {
	spacedBlocks: new Set([
		"P",
		"H1",
		"H2",
		"H3",
		"H4",
		"H5",
		"H6",
		"UL",
		"OL",
		"BLOCKQUOTE",
		"TABLE",
	]),
	wrappers: new Set(["BODY", "DIV", "B", "SECTION", "ARTICLE", "MAIN"]),
	noBottomMargin: /margin-bottom:\s*0(?![.\d]*[1-9])/i,
	plainBlack: /^(#000(000)?|rgb\(0,\s*0,\s*0\)|black|windowtext)$/i,
} as const;

function dropBlackText(root: HTMLElement) {
	for (const element of Array.from(root.querySelectorAll<HTMLElement>("[style]"))) {
		if (PASTE.plainBlack.test(element.style.color.trim())) {
			element.style.removeProperty("color");
		}
	}
}

function spaceBlocks(parent: Element, document: Document) {
	const children = Array.from(parent.children);
	children.forEach((child, index) => {
		if (PASTE.wrappers.has(child.tagName)) spaceBlocks(child, document);
		const next = children[index + 1];
		if (
			next &&
			PASTE.spacedBlocks.has(child.tagName) &&
			PASTE.spacedBlocks.has(next.tagName) &&
			child.textContent?.trim() &&
			!PASTE.noBottomMargin.test(child.getAttribute("style") ?? "")
		) {
			child.after(document.createElement("p"));
		}
	});
}

function cleanPastedHtml(html: string): string {
	if (typeof DOMParser === "undefined") return html;
	const document = new DOMParser().parseFromString(html, "text/html");
	dropBlackText(document.body);
	spaceBlocks(document.body, document);
	return document.body.innerHTML;
}

type LinkStyle = { color: string; underline: boolean };

const StyledLink = Link.extend({
	addAttributes() {
		return {
			...this.parent?.(),
			style: {
				default: null,
				parseHTML: (element) => element.getAttribute("style"),
				renderHTML: (attributes) =>
					attributes.style ? { style: attributes.style } : {},
			},
		};
	},
});

function linkStyle(style: LinkStyle): string {
	return `color:${style.color};text-decoration:${style.underline ? "underline" : "none"}`;
}

function readLinkStyle(
	style: unknown,
	fallback: LinkStyle,
): LinkStyle {
	if (typeof style !== "string") return fallback;
	const color = /color:\s*([^;]+)/i.exec(style)?.[1]?.trim();
	const decoration = /text-decoration:\s*([^;]+)/i.exec(style)?.[1]?.trim();
	return {
		color: color ?? fallback.color,
		underline: decoration ? decoration !== "none" : fallback.underline,
	};
}

const EMAIL_BUTTON = {
	text: "#ffffff",
	padding: "10px 20px",
	margin: "6px 0",
	radius: "4px",
	border: "2px",
	weight: 600,
	variants: ["filled", "outline"],
} as const;

type ButtonVariant = (typeof EMAIL_BUTTON.variants)[number];

function isButtonVariant(value: unknown): value is ButtonVariant {
	return EMAIL_BUTTON.variants.some((variant) => variant === value);
}

function buttonCss(
	color: string,
	variant: ButtonVariant,
): Record<string, string> {
	const filled = variant === "filled";
	return {
		display: "inline-block",
		padding: EMAIL_BUTTON.padding,
		margin: EMAIL_BUTTON.margin,
		borderRadius: EMAIL_BUTTON.radius,
		border: `${EMAIL_BUTTON.border} solid ${color}`,
		backgroundColor: filled ? color : "transparent",
		color: filled ? EMAIL_BUTTON.text : color,
		fontWeight: String(EMAIL_BUTTON.weight),
		textDecoration: "none",
	};
}

function buttonStyle(color: string, variant: ButtonVariant): string {
	return Object.entries(buttonCss(color, variant))
		.map(
			([key, value]) =>
				`${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`,
		)
		.join(";");
}

const EmailButton = Node.create({
	name: "emailButton",
	group: "block",
	atom: true,
	selectable: true,
	draggable: true,
	addAttributes() {
		return {
			href: { default: "", rendered: false },
			text: { default: "", rendered: false },
			color: { default: "", rendered: false },
			variant: { default: "filled", rendered: false },
		};
	},
	parseHTML() {
		return [
			{
				tag: "p[data-email-button]",
				priority: 60,
				getAttrs: (element) => {
					const anchor = element.querySelector("a");
					if (!anchor) return false;
					const variant = element.getAttribute("data-variant");
					return {
						href: anchor.getAttribute("href") ?? "",
						text: anchor.textContent ?? "",
						color: element.getAttribute("data-color") ?? "",
						variant: isButtonVariant(variant) ? variant : "filled",
					};
				},
			},
		];
	},
	renderHTML({ node }) {
		const variant = isButtonVariant(node.attrs.variant)
			? node.attrs.variant
			: "filled";
		const color = String(node.attrs.color);
		return [
			"p",
			{
				"data-email-button": "",
				"data-color": color,
				"data-variant": variant,
			},
			[
				"a",
				{
					href: String(node.attrs.href),
					target: "_blank",
					rel: "noopener noreferrer",
					style: buttonStyle(color, variant),
				},
				String(node.attrs.text),
			],
		];
	},
});

function normaliseUrl(raw: string): string | null {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	if (/^mailto:/i.test(trimmed)) return trimmed;
	const withScheme = /^https?:\/\//i.test(trimmed)
		? trimmed
		: `https://${trimmed}`;
	try {
		const url = new URL(withScheme);
		if (!url.hostname.includes(".")) return null;
		return url.toString();
	} catch {
		return null;
	}
}

type RichTextEditorProps = {
	id?: string;
	value: string;
	onChange: (html: string) => void;
	colors: readonly RichTextColor[];
	insertables?: readonly string[];
	disabled?: boolean;
	"aria-invalid"?: boolean;
};

function RichTextEditor({
	id,
	value,
	onChange,
	colors,
	insertables = [],
	disabled = false,
	"aria-invalid": invalid,
}: RichTextEditorProps) {
	const editor = useEditor({
		immediatelyRender: false,
		editable: !disabled,
		extensions: [
			StarterKit.configure({
				heading: false,
				blockquote: false,
				codeBlock: false,
				code: false,
				horizontalRule: false,
				link: false,
			}),
			TextStyle,
			Color,
			StyledLink.configure({
				openOnClick: false,
				autolink: false,
				linkOnPaste: true,
				defaultProtocol: "https",
				HTMLAttributes: {
					target: "_blank",
					rel: "noopener noreferrer",
					class: null,
				},
			}),
			EmailButton,
		],
		content: value,
		editorProps: {
			attributes: {
				...(id ? { id } : {}),
				role: "textbox",
				"aria-multiline": "true",
				...(invalid ? { "aria-invalid": "true" } : {}),
				class: cn(
					textareaVariants(),
					"min-h-40 flex-col whitespace-pre-wrap break-words [&_.ProseMirror-selectednode]:outline-2 [&_.ProseMirror-selectednode]:outline-ring [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:min-h-[1lh] [&_ul]:list-disc [&_ul]:pl-5",
				),
			},
			transformPastedHTML: cleanPastedHtml,
			clipboardTextParser: (text, _context, _plain, view) => {
				const { schema } = view.state;
				const paragraph = schema.nodes.paragraph;
				if (!paragraph) return Slice.empty;
				const paragraphs = text
					.replace(/\r\n?/g, "\n")
					.split("\n")
					.map((line) =>
						paragraph.create(null, line ? schema.text(line) : undefined),
					);
				return new Slice(Fragment.from(paragraphs), 1, 1);
			},
		},
		onUpdate: ({ editor: current }) => onChange(current.getHTML()),
	});

	useEffect(() => {
		if (!editor || editor.isDestroyed) return;
		if (editor.getHTML() !== value) {
			editor.commands.setContent(value, { emitUpdate: false });
		}
	}, [editor, value]);

	useEffect(() => {
		editor?.setEditable(!disabled);
	}, [editor, disabled]);

	const active = useEditorState({
		editor,
		selector: ({ editor: current }) => ({
			bold: current?.isActive("bold") ?? false,
			italic: current?.isActive("italic") ?? false,
			underline: current?.isActive("underline") ?? false,
			strike: current?.isActive("strike") ?? false,
			bullets: current?.isActive("bulletList") ?? false,
			numbers: current?.isActive("orderedList") ?? false,
			color: String(current?.getAttributes("textStyle").color ?? ""),
			link: current?.isActive("link") ?? false,
			button: current?.isActive("emailButton") ?? false,
		}),
	});

	return (
		<div className="flex flex-col gap-2">
			<div className="flex flex-wrap items-center gap-1">
				<Toggle
					size="sm"
					aria-label="Bold"
					disabled={!editor || disabled}
					pressed={active?.bold ?? false}
					onPressedChange={() => editor?.chain().focus().toggleBold().run()}
				>
					<BoldIcon />
				</Toggle>
				<Toggle
					size="sm"
					aria-label="Italic"
					disabled={!editor || disabled}
					pressed={active?.italic ?? false}
					onPressedChange={() => editor?.chain().focus().toggleItalic().run()}
				>
					<ItalicIcon />
				</Toggle>
				<Toggle
					size="sm"
					aria-label="Underline"
					disabled={!editor || disabled}
					pressed={active?.underline ?? false}
					onPressedChange={() =>
						editor?.chain().focus().toggleUnderline().run()
					}
				>
					<UnderlineIcon />
				</Toggle>
				<Toggle
					size="sm"
					aria-label="Strikethrough"
					disabled={!editor || disabled}
					pressed={active?.strike ?? false}
					onPressedChange={() => editor?.chain().focus().toggleStrike().run()}
				>
					<StrikethroughIcon />
				</Toggle>
				<Toggle
					size="sm"
					aria-label="Bulleted list"
					disabled={!editor || disabled}
					pressed={active?.bullets ?? false}
					onPressedChange={() =>
						editor?.chain().focus().toggleBulletList().run()
					}
				>
					<ListIcon />
				</Toggle>
				<Toggle
					size="sm"
					aria-label="Numbered list"
					disabled={!editor || disabled}
					pressed={active?.numbers ?? false}
					onPressedChange={() =>
						editor?.chain().focus().toggleOrderedList().run()
					}
				>
					<ListOrderedIcon />
				</Toggle>
				{editor ? (
					<TextColorControl
						editor={editor}
						current={active?.color ?? ""}
						colors={colors}
						disabled={disabled}
					/>
				) : null}
				{editor ? (
					<LinkControl
						editor={editor}
						editing={active?.link ?? false}
						colors={colors}
						disabled={disabled}
					/>
				) : null}
				{editor ? (
					<ButtonControl
						editor={editor}
						editing={active?.button ?? false}
						colors={colors}
						disabled={disabled}
					/>
				) : null}
				{insertables.map((text) => (
					<Button
						key={text}
						type="button"
						variant="outline"
						size="sm"
						disabled={!editor || disabled}
						onClick={() =>
							editor?.chain().focus().insertContent({ type: "text", text }).run()
						}
					>
						{text}
					</Button>
				))}
			</div>
			<EditorContent editor={editor} />
		</div>
	);
}

function TextColorControl({
	editor,
	current,
	colors,
	disabled,
}: {
	editor: Editor;
	current: string;
	colors: readonly RichTextColor[];
	disabled: boolean;
}) {
	const [open, setOpen] = useState(false);
	const pick = (color: string | null) => {
		const chain = editor.chain().focus();
		(color ? chain.setColor(color) : chain.unsetColor()).run();
		setOpen(false);
	};
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Toggle
					size="sm"
					aria-label="Text colour"
					pressed={current !== ""}
					disabled={disabled}
				>
					<BaselineIcon />
				</Toggle>
			</PopoverTrigger>
			<PopoverContent align="start">
				<FieldGroup>
					<Field>
						<FieldLabel>Text colour</FieldLabel>
						<ToggleGroup
							type="single"
							variant="outline"
							size="sm"
							value={current}
							onValueChange={(color) => pick(color || null)}
						>
							{colors.map((color) => (
								<ToggleGroupItem
									key={color.value}
									value={color.value}
									aria-label={color.label}
									title={color.label}
								>
									<span
										className="size-3 rounded-sm"
										style={{ backgroundColor: color.value }}
									/>
								</ToggleGroupItem>
							))}
						</ToggleGroup>
					</Field>
					<div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => pick(null)}
						>
							Default colour
						</Button>
					</div>
				</FieldGroup>
			</PopoverContent>
		</Popover>
	);
}

type LinkDraft = {
	from: number;
	to: number;
	url: string;
	text: string;
	style: LinkStyle;
	bold: boolean;
	existing: boolean;
};

function LinkControl({
	editor,
	editing,
	colors,
	disabled,
}: {
	editor: Editor;
	editing: boolean;
	colors: readonly RichTextColor[];
	disabled: boolean;
}) {
	const ids = { url: useId(), text: useId(), underline: useId(), bold: useId() };
	const fallback: LinkStyle = {
		color: colors[0]?.value ?? "#1a0dab",
		underline: true,
	};
	const [draft, setDraft] = useState<LinkDraft | null>(null);
	const [error, setError] = useState("");

	const open = () => {
		const existing = editor.isActive("link");
		if (existing) editor.chain().extendMarkRange("link").run();
		const { from, to } = editor.state.selection;
		const attributes = editor.getAttributes("link");
		setError("");
		setDraft({
			from,
			to,
			url: existing && typeof attributes.href === "string" ? attributes.href : "",
			text: editor.state.doc.textBetween(from, to, " "),
			style: existing ? readLinkStyle(attributes.style, fallback) : fallback,
			bold: editor.isActive("bold"),
			existing,
		});
	};

	const apply = () => {
		if (!draft) return;
		const href = normaliseUrl(draft.url);
		if (!href) {
			setError("Enter a web address, like https://racko.ai.");
			return;
		}
		const text = draft.text.trim() || href;
		const keep = editor.state.doc
			.resolve(draft.from)
			.marks()
			.filter((mark) => mark.type.name === "italic" || mark.type.name === "underline")
			.map((mark) => ({ type: mark.type.name }));
		editor
			.chain()
			.focus()
			.insertContentAt(
				{ from: draft.from, to: draft.to },
				{
					type: "text",
					text,
					marks: [
						{ type: "link", attrs: { href, style: linkStyle(draft.style) } },
						...(draft.bold ? [{ type: "bold" }] : []),
						...keep,
					],
				},
			)
			.run();
		setDraft(null);
	};

	const remove = () => {
		if (!draft) return;
		editor
			.chain()
			.focus()
			.setTextSelection({ from: draft.from, to: draft.to })
			.unsetLink()
			.run();
		setDraft(null);
	};

	return (
		<Popover
			open={draft !== null}
			onOpenChange={(next) => (next ? open() : setDraft(null))}
		>
			<PopoverTrigger asChild>
				<Toggle
					size="sm"
					aria-label={editing ? "Edit link" : "Add link"}
					pressed={editing}
					disabled={disabled}
				>
					<LinkIcon />
					{editing ? "Edit link" : "Link"}
				</Toggle>
			</PopoverTrigger>
			<PopoverContent align="start">
				{draft ? (
					<form
						onSubmit={(event) => {
							event.preventDefault();
							apply();
						}}
					>
						<FieldGroup>
							<Field data-invalid={error ? true : undefined}>
								<FieldLabel htmlFor={ids.url}>Web address</FieldLabel>
								<Input
									id={ids.url}
									autoFocus
									value={draft.url}
									placeholder="https://racko.ai"
									aria-invalid={error ? true : undefined}
									onChange={(event) =>
										setDraft({ ...draft, url: event.target.value })
									}
								/>
								{error ? <FieldError>{error}</FieldError> : null}
							</Field>
							<Field>
								<FieldLabel htmlFor={ids.text}>Text to show</FieldLabel>
								<Input
									id={ids.text}
									value={draft.text}
									placeholder="The address itself"
									onChange={(event) =>
										setDraft({ ...draft, text: event.target.value })
									}
								/>
							</Field>
							<Field>
								<FieldLabel>Colour</FieldLabel>
								<ToggleGroup
									type="single"
									variant="outline"
									size="sm"
									value={draft.style.color}
									onValueChange={(color) => {
										if (color)
											setDraft({ ...draft, style: { ...draft.style, color } });
									}}
								>
									{colors.map((color) => (
										<ToggleGroupItem
											key={color.value}
											value={color.value}
											aria-label={color.label}
											title={color.label}
										>
											<span
												className="size-3 rounded-sm"
												style={{ backgroundColor: color.value }}
											/>
										</ToggleGroupItem>
									))}
								</ToggleGroup>
							</Field>
							<Field orientation="horizontal">
								<Switch
									id={ids.underline}
									checked={draft.style.underline}
									onCheckedChange={(underline) =>
										setDraft({ ...draft, style: { ...draft.style, underline } })
									}
								/>
								<FieldLabel htmlFor={ids.underline}>Underline</FieldLabel>
							</Field>
							<Field orientation="horizontal">
								<Switch
									id={ids.bold}
									checked={draft.bold}
									onCheckedChange={(bold) => setDraft({ ...draft, bold })}
								/>
								<FieldLabel htmlFor={ids.bold}>Bold</FieldLabel>
							</Field>
							<div className="flex gap-2">
								<Button type="submit" size="sm">
									{draft.existing ? "Save link" : "Add link"}
								</Button>
								{draft.existing ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={remove}
									>
										Remove link
									</Button>
								) : null}
							</div>
						</FieldGroup>
					</form>
				) : null}
			</PopoverContent>
		</Popover>
	);
}

type ButtonDraft = {
	at: number | null;
	url: string;
	text: string;
	color: string;
	variant: ButtonVariant;
};

function ButtonControl({
	editor,
	editing,
	colors,
	disabled,
}: {
	editor: Editor;
	editing: boolean;
	colors: readonly RichTextColor[];
	disabled: boolean;
}) {
	const ids = { url: useId(), text: useId() };
	const fallbackColor = colors[0]?.value ?? "#1a0dab";
	const [draft, setDraft] = useState<ButtonDraft | null>(null);
	const [error, setError] = useState("");

	const open = () => {
		const { selection } = editor.state;
		const node =
			selection instanceof NodeSelection &&
			selection.node.type.name === "emailButton"
				? selection.node
				: null;
		setError("");
		setDraft(
			node
				? {
						at: selection.from,
						url: String(node.attrs.href),
						text: String(node.attrs.text),
						color: String(node.attrs.color) || fallbackColor,
						variant: isButtonVariant(node.attrs.variant)
							? node.attrs.variant
							: "filled",
					}
				: {
						at: null,
						url: "",
						text: "",
						color: fallbackColor,
						variant: "filled",
					},
		);
	};

	const apply = () => {
		if (!draft) return;
		const href = normaliseUrl(draft.url);
		const text = draft.text.trim();
		if (!text) {
			setError("Enter the text for the button.");
			return;
		}
		if (!href) {
			setError("Enter a web address, like https://racko.ai.");
			return;
		}
		const attrs = { href, text, color: draft.color, variant: draft.variant };
		if (draft.at === null) {
			editor
				.chain()
				.focus()
				.insertContent({ type: "emailButton", attrs })
				.run();
		} else {
			editor
				.chain()
				.focus()
				.setNodeSelection(draft.at)
				.updateAttributes("emailButton", attrs)
				.run();
		}
		setDraft(null);
	};

	const remove = () => {
		if (!draft || draft.at === null) return;
		editor
			.chain()
			.focus()
			.setNodeSelection(draft.at)
			.deleteSelection()
			.run();
		setDraft(null);
	};

	return (
		<Popover
			open={draft !== null}
			onOpenChange={(next) => (next ? open() : setDraft(null))}
		>
			<PopoverTrigger asChild>
				<Toggle
					size="sm"
					aria-label={editing ? "Edit button" : "Add button"}
					pressed={editing}
					disabled={disabled}
				>
					<RectangleHorizontalIcon />
					{editing ? "Edit button" : "Button"}
				</Toggle>
			</PopoverTrigger>
			<PopoverContent align="start">
				{draft ? (
					<form
						onSubmit={(event) => {
							event.preventDefault();
							apply();
						}}
					>
						<FieldGroup>
							<Field>
								<FieldLabel htmlFor={ids.text}>Button text</FieldLabel>
								<Input
									id={ids.text}
									autoFocus
									value={draft.text}
									placeholder="Book a demo"
									onChange={(event) =>
										setDraft({ ...draft, text: event.target.value })
									}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor={ids.url}>Opens</FieldLabel>
								<Input
									id={ids.url}
									value={draft.url}
									placeholder="https://racko.ai/demo"
									onChange={(event) =>
										setDraft({ ...draft, url: event.target.value })
									}
								/>
							</Field>
							<Field>
								<FieldLabel>Colour</FieldLabel>
								<ToggleGroup
									type="single"
									variant="outline"
									size="sm"
									value={draft.color}
									onValueChange={(color) => {
										if (color) setDraft({ ...draft, color });
									}}
								>
									{colors.map((color) => (
										<ToggleGroupItem
											key={color.value}
											value={color.value}
											aria-label={color.label}
											title={color.label}
										>
											<span
												className="size-3 rounded-sm"
												style={{ backgroundColor: color.value }}
											/>
										</ToggleGroupItem>
									))}
								</ToggleGroup>
							</Field>
							<Field>
								<FieldLabel>Style</FieldLabel>
								<ToggleGroup
									type="single"
									variant="outline"
									size="sm"
									value={draft.variant}
									onValueChange={(variant) => {
										if (isButtonVariant(variant))
											setDraft({ ...draft, variant });
									}}
								>
									<ToggleGroupItem value="filled">Filled</ToggleGroupItem>
									<ToggleGroupItem value="outline">Outline</ToggleGroupItem>
								</ToggleGroup>
							</Field>
							<Field>
								<FieldLabel>Preview</FieldLabel>
								<div>
									<span style={buttonCss(draft.color, draft.variant)}>
										{draft.text.trim() || "Button text"}
									</span>
								</div>
							</Field>
							{error ? <FieldError>{error}</FieldError> : null}
							<div className="flex gap-2">
								<Button type="submit" size="sm">
									{draft.at === null ? "Add button" : "Save button"}
								</Button>
								{draft.at !== null ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={remove}
									>
										Remove button
									</Button>
								) : null}
							</div>
						</FieldGroup>
					</form>
				) : null}
			</PopoverContent>
		</Popover>
	);
}

export { RichTextEditor };
