"use client";

import { useState } from "react";
import {
  Bold,
  Italic,
  Link2,
  ImageIcon,
  Table2,
  List,
  Quote,
  ListOrdered,
  Undo2,
  Redo2,
  Eraser,
  Code2,
  Clipboard,
  AlignLeft,
  AlignCenter,
} from "lucide-react";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TurndownService from "turndown";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";

import { runAccessibilityChecks } from "../utils/rich-text/accessibilityRules";
import { cleanPastedHtml } from "../utils/rich-text/pasteCleaner";

const TOOLBAR_BUTTON_CLASS =
  "flex items-center justify-center gap-1.5 px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-md hover:bg-gray-100 transition disabled:cursor-not-allowed disabled:opacity-50";

const EDITOR_CLASS =
  "min-h-[280px] w-full p-4 text-sm text-gray-800 outline-none " +
  "[&_p]:my-2 " +
  "[&_h2]:my-3 [&_h2]:text-2xl [&_h2]:font-bold " +
  "[&_h3]:my-3 [&_h3]:text-xl [&_h3]:font-bold " +
  "[&_h4]:my-2 [&_h4]:text-lg [&_h4]:font-semibold " +
  "[&_h5]:my-2 [&_h5]:text-base [&_h5]:font-semibold " +
  "[&_blockquote]:my-3 " +
  "[&_blockquote]:border-l-4 " +
  "[&_blockquote]:border-gray-300 " +
  "[&_blockquote]:pl-4 " +
  "[&_blockquote]:italic " +
  "[&_blockquote]:text-gray-600 " +
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 " +
  "[&_table]:my-4 " +
  "[&_table]:w-full " +
  "[&_table]:border-collapse " +
  "[&_table]:table-fixed " +
  "[&_th]:border [&_th]:border-gray-300 " +
  "[&_th]:bg-gray-100 " +
  "[&_th]:px-3 [&_th]:py-2 " +
  "[&_th]:text-left [&_th]:font-semibold " +
  "[&_td]:border [&_td]:border-gray-300 " +
  "[&_td]:px-3 [&_td]:py-2 " +
  "[&_td]:align-top " +
  "[&_th_p]:my-0 " +
  "[&_td_p]:my-0 " +
  "[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 " +
  "[&_li]:my-1 " +
  "[&_a]:text-blue-600 [&_a]:underline [&_a]:underline-offset-2 [&_a]:cursor-pointer";

const turndownService = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  emDelimiter: "*",
  strongDelimiter: "**",
});



turndownService.addRule("centeredBlock", {
  filter(node) {
    const supportedTags = ["P", "H2", "H3", "H4", "H5"];

    return (
      supportedTags.includes(node.nodeName) &&
      node.style?.textAlign === "center"
    );
  },

  replacement(content, node) {
    const tag = node.nodeName;

    const headingLevels = {
      H2: "## ",
      H3: "### ",
      H4: "#### ",
      H5: "##### ",
    };

    const prefix = headingLevels[tag] || "";
    const cleanContent = content.trim();

    return `\n\n:::\n${prefix}${cleanContent}\n:::\n\n`;
  },
});


turndownService.addRule("tiptapTable", {
  filter(node) {
    return node.nodeName === "TABLE";
  },

  replacement(content, node) {
    const rows = Array.from(node.querySelectorAll("tr"));

    if (rows.length === 0) {
      return "";
    }

    const getCellMarkdown = (cell) => {
      const markdown = turndownService
        .turndown(cell.innerHTML)
        .replace(/\n+/g, " ")
        .replace(/\|/g, "\\|")
        .trim();

      return markdown;
    };

    const tableRows = rows.map((row) => {
      return Array.from(row.children)
        .filter(
          (cell) =>
            cell.nodeName === "TH" ||
            cell.nodeName === "TD",
        )
        .map(getCellMarkdown);
    });

    if (tableRows.length === 0) {
      return "";
    }

    const columnCount = Math.max(
      ...tableRows.map((row) => row.length),
    );

    const normalizedRows = tableRows.map((row) => {
      const cells = [...row];

      while (cells.length < columnCount) {
        cells.push("");
      }

      return cells;
    });

    const header = normalizedRows[0];

    const separator = Array(columnCount).fill("---");

    const body = normalizedRows.slice(1);

    const formatRow = (row) =>
      `| ${row.join(" | ")} |`;

    const markdownRows = [
      formatRow(header),
      formatRow(separator),
      ...body.map(formatRow),
    ];

    return `\n\n${markdownRows.join("\n")}\n\n`;
  },
});

const createEmptyLinkForm = () => ({
  url: "",
  selectedText: "",
  from: null,
  to: null,
});

const normalizeUrl = (value = "") => {
  const url = value.trim();

  if (!url) return "";

  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("mailto:") ||
    url.startsWith("tel:") ||
    url.startsWith("#") ||
    url.startsWith("/")
  ) {
    return url;
  }

  return `https://${url}`;
};

const getCurrentTextStyle = (editor) => {
  if (!editor) return "paragraph";

  if (editor.isActive("heading", { level: 2 })) return "h2";
  if (editor.isActive("heading", { level: 3 })) return "h3";
  if (editor.isActive("heading", { level: 4 })) return "h4";
  if (editor.isActive("heading", { level: 5 })) return "h5";

  return "paragraph";
};

const getIssueTextClass = (severity) => {
  if (severity === "error") return "text-red-700";
  if (severity === "suggestion") return "text-blue-700";

  return "text-amber-700";
};

export default function RichTextEditor() {
  const [showMarkdown, setShowMarkdown] = useState(false);

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkMode, setLinkMode] = useState("insert");
  const [linkForm, setLinkForm] = useState(createEmptyLinkForm);
  const [imageModalOpen, setImageModalOpen] = useState(false);

  const [imageForm, setImageForm] = useState({
    src: "",
    alt: "",
    title: "",
  });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3, 4, 5],
        },

        link: {
          openOnClick: false,
          enableClickSelection: true,
        },

        code: false,
        codeBlock: false,
      }),

      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),

      Image.configure({
        inline: false,
        allowBase64: false,
      }),

      TableKit.configure({
        table: {
          resizable: false,
        },
      }),
    ],



    content: "",
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,

    editorProps: {
      attributes: {
        class: EDITOR_CLASS,
        role: "textbox",
        "aria-label": "Rich text editor",
        "aria-multiline": "true",
      },

      transformPastedHTML(html) {
        return cleanPastedHtml(html);
      },
    },
  });

  const markdown = editor
    ? turndownService.turndown(editor.getHTML())
    : "";

  const accessibilityIssues = runAccessibilityChecks(editor);

  const currentTextStyle = getCurrentTextStyle(editor);

  const linkButtonDisabled = !editor;

  const closeLinkModal = () => {
    setLinkModalOpen(false);
    setLinkMode("insert");
    setLinkForm(createEmptyLinkForm());
  };

  const closeImageModal = () => {
    setImageModalOpen(false);

    setImageForm({
      src: "",
      alt: "",
      title: "",
    });
  };

  const handleImageSubmit = (event) => {
    event.preventDefault();

    if (!editor) return;

    const src = imageForm.src.trim();
    const alt = imageForm.alt.trim();
    const title = imageForm.title.trim();

    if (!src || !alt) return;

    editor
      .chain()
      .focus()
      .setImage({
        src,
        alt,
        title: title || null,
      })
      .run();

    closeImageModal();
  };

  const handleTextStyleChange = (event) => {
    if (!editor) return;

    const value = event.target.value;

    if (value === "paragraph") {
      editor.chain().focus().setParagraph().run();
      return;
    }

    const level = Number(value.replace("h", ""));

    editor
      .chain()
      .focus()
      .setHeading({ level })
      .run();
  };

  const handleOpenLinkModal = () => {
    if (!editor) return;

    const isEditingLink = editor.isActive("link");

    if (isEditingLink) {
      const previousUrl =
        editor.getAttributes("link").href || "";

      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .run();

      const { from, to } = editor.state.selection;

      const selectedText = editor.state.doc.textBetween(
        from,
        to,
        " ",
      );

      setLinkMode("edit");

      setLinkForm({
        url: previousUrl,
        selectedText,
        from,
        to,
      });

      setLinkModalOpen(true);
      return;
    }

    const { from, to } = editor.state.selection;

    const selectedText = editor.state.doc
      .textBetween(from, to, " ")
      .trim();

    if (!selectedText) return;

    setLinkMode("insert");

    setLinkForm({
      url: "",
      selectedText,
      from,
      to,
    });

    setLinkModalOpen(true);
  };

  const handleLinkSubmit = (event) => {
    event.preventDefault();

    if (!editor) return;

    const url = normalizeUrl(linkForm.url);

    if (
      !url ||
      !linkForm.selectedText ||
      linkForm.from === null ||
      linkForm.to === null
    ) {
      return;
    }

    // Restore the original text selection saved before opening the modal.
    editor.commands.setTextSelection({
      from: linkForm.from,
      to: linkForm.to,
    });

    // Apply the link directly to that selection.
    editor.commands.setLink({
      href: url,
    });

    // console.log("Link applied:", linkApplied);
    // console.log("Editor HTML:", editor.getHTML());

    editor.commands.focus();

    closeLinkModal();
  };

  const handleRemoveLink = () => {
    if (!editor) return;

    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .unsetLink()
      .run();

    closeLinkModal();
  };

  const handleClearFormatting = () => {
    editor
      ?.chain()
      .focus()
      .unsetAllMarks()
      .clearNodes()
      .run();
  };

  const handleCopyMarkdown = async () => {
    if (!markdown) return;

    await navigator.clipboard.writeText(markdown);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">
          Rich Text Editor
        </h2>

        <p className="mt-1 text-sm text-gray-600">
          Create formatted content and export clean Markdown.
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <select
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 outline-none"
          aria-label="Text style"
          value={currentTextStyle}
          onChange={handleTextStyleChange}
          disabled={!editor}
        >
          <option value="paragraph">Paragraph</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="h4">Heading 4</option>
          <option value="h5">Heading 5</option>
        </select>


        <button
          type="button"
          onClick={() =>
            editor?.chain().focus().setTextAlign("left").run()
          }
          disabled={!editor}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor && !editor.isActive({ textAlign: "center" })
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Align left"
          aria-label="Align left"
          aria-pressed={
            editor ? !editor.isActive({ textAlign: "center" }) : false
          }
        >
          <AlignLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor?.chain().focus().setTextAlign("center").run()
          }
          disabled={!editor}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive({ textAlign: "center" })
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Align center"
          aria-label="Align center"
          aria-pressed={
            editor?.isActive({ textAlign: "center" }) || false
          }
        >
          <AlignCenter className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor?.chain().focus().toggleBold().run()
          }

          disabled={!editor}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive("bold")
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Bold"
          aria-label="Bold"
          aria-pressed={editor?.isActive("bold") || false}
        >
          <Bold className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor?.chain().focus().toggleItalic().run()
          }
          disabled={!editor}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive("italic")
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Italic"
          aria-label="Italic"
          aria-pressed={editor?.isActive("italic") || false}
        >
          <Italic className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor?.chain().focus().toggleBlockquote().run()
          }
          disabled={!editor}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive("blockquote")
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Blockquote"
          aria-label="Blockquote"
          aria-pressed={editor?.isActive("blockquote") || false}
        >
          <Quote className="h-4 w-4" />
        </button>

        <button
          type="button"
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={handleOpenLinkModal}
          disabled={linkButtonDisabled}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive("link")
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Add or edit link"
          aria-label="Add or edit link"
          aria-pressed={editor?.isActive("link") || false}
        >
          <Link2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => setImageModalOpen(true)}
          disabled={!editor}
          className={TOOLBAR_BUTTON_CLASS}
          title="Insert image"
          aria-label="Insert image"
        >
          <ImageIcon className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor
              ?.chain()
              .focus()
              .insertTable({
                rows: 3,
                cols: 3,
                withHeaderRow: true,
              })
              .run()
          }
          disabled={!editor}
          className={TOOLBAR_BUTTON_CLASS}
          title="Insert table"
          aria-label="Insert table"
        >
          <Table2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor
              ?.chain()
              .focus()
              .toggleBulletList()
              .run()
          }
          disabled={!editor}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive("bulletList")
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Bullet list"
          aria-label="Bullet list"
          aria-pressed={
            editor?.isActive("bulletList") || false
          }
        >
          <List className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor
              ?.chain()
              .focus()
              .toggleOrderedList()
              .run()
          }
          disabled={!editor}
          className={`${TOOLBAR_BUTTON_CLASS} ${editor?.isActive("orderedList")
            ? "border-blue-400 bg-blue-50 text-blue-600"
            : ""
            }`}
          title="Ordered list"
          aria-label="Ordered list"
          aria-pressed={
            editor?.isActive("orderedList") || false
          }
        >
          <ListOrdered className="h-4 w-4" />
        </button>

        <div className="mx-1 h-6 w-px bg-gray-300" />

        <button
          type="button"
          onClick={() =>
            editor?.chain().focus().undo().run()
          }
          disabled={!editor}
          className={TOOLBAR_BUTTON_CLASS}
          title="Undo"
          aria-label="Undo"
        >
          <Undo2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            editor?.chain().focus().redo().run()
          }
          disabled={!editor}
          className={TOOLBAR_BUTTON_CLASS}
          title="Redo"
          aria-label="Redo"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleClearFormatting}
          disabled={!editor}
          className={TOOLBAR_BUTTON_CLASS}
          title="Clear formatting"
          aria-label="Clear formatting"
        >
          <Eraser className="h-4 w-4" />

        </button>
      </div>

{editor?.isActive("table") && (
  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
    <span className="mr-1 text-sm font-medium text-gray-700">
      Table
    </span>

    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() =>
        editor.chain().focus().addRowAfter().run()
      }
      className={TOOLBAR_BUTTON_CLASS}
    >
      Add Row
    </button>

    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() =>
        editor.chain().focus().deleteRow().run()
      }
      className={TOOLBAR_BUTTON_CLASS}
    >
      Delete Row
    </button>

    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() =>
        editor.chain().focus().addColumnAfter().run()
      }
      className={TOOLBAR_BUTTON_CLASS}
    >
      Add Column
    </button>

    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() =>
        editor.chain().focus().deleteColumn().run()
      }
      className={TOOLBAR_BUTTON_CLASS}
    >
      Delete Column
    </button>

    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() =>
        editor.chain().focus().deleteTable().run()
      }
      className={`${TOOLBAR_BUTTON_CLASS} border-red-300 text-red-600 hover:bg-red-50`}
    >
      Delete Table
    </button>
  </div>
)}


      {/* Link Modal */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/30 px-4">
          <div
            className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-5 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rich-link-modal-title"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                closeLinkModal();
              }
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="rich-link-modal-title"
                  className="text-base font-semibold text-gray-900"
                >
                  {linkMode === "edit"
                    ? "Edit Link"
                    : "Insert Link"}
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  Selected text:{" "}
                  <span className="text-gray-700">
                    {linkForm.selectedText ||
                      "No text selected"}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={closeLinkModal}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-gray-300 text-gray-500 transition hover:bg-gray-100"
                aria-label="Close link dialog"
              >
                ×
              </button>
            </div>

            <form
              className="mt-5"
              onSubmit={handleLinkSubmit}
            >
              <div>
                <label
                  htmlFor="rich-link-url"
                  className="mb-1.5 block text-sm font-medium text-gray-800"
                >
                  URL
                </label>

                <input
                  id="rich-link-url"
                  type="text"
                  autoFocus
                  value={linkForm.url}
                  onChange={(event) =>
                    setLinkForm((current) => ({
                      ...current,
                      url: event.target.value,
                    }))
                  }
                  placeholder="https://example.com"
                  className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={
                    !linkForm.url.trim() ||
                    !linkForm.selectedText
                  }
                  className="rounded-md bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {linkMode === "edit"
                    ? "Update Link"
                    : "Add Link"}
                </button>

                {linkMode === "edit" && (
                  <button
                    type="button"
                    onClick={handleRemoveLink}
                    className="rounded-md border border-red-300 px-4 py-2 text-sm text-red-600 transition hover:bg-red-50"
                  >
                    Remove Link
                  </button>
                )}

                <button
                  type="button"
                  onClick={closeLinkModal}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* Image Modal */}
      {imageModalOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/30 px-4">
          <div
            className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-5 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rich-image-modal-title"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                closeImageModal();
              }
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="rich-image-modal-title"
                  className="text-base font-semibold text-gray-900"
                >
                  Insert Image
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  Add an image using its URL and descriptive alternative text.
                </p>
              </div>

              <button
                type="button"
                onClick={closeImageModal}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-gray-300 text-gray-500 transition hover:bg-gray-100"
                aria-label="Close image dialog"
              >
                ×
              </button>
            </div>

            <form
              className="mt-5 space-y-4"
              onSubmit={handleImageSubmit}
            >
              <div>
                <label
                  htmlFor="rich-image-src"
                  className="mb-1.5 block text-sm font-medium text-gray-800"
                >
                  Image URL
                </label>

                <input
                  id="rich-image-src"
                  type="text"
                  autoFocus
                  value={imageForm.src}
                  onChange={(event) =>
                    setImageForm((current) => ({
                      ...current,
                      src: event.target.value,
                    }))
                  }
                  placeholder="https://example.com/image.jpg"
                  className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label
                  htmlFor="rich-image-alt"
                  className="mb-1.5 block text-sm font-medium text-gray-800"
                >
                  Alt Text
                </label>

                <input
                  id="rich-image-alt"
                  type="text"
                  value={imageForm.alt}
                  onChange={(event) =>
                    setImageForm((current) => ({
                      ...current,
                      alt: event.target.value,
                    }))
                  }
                  placeholder="Describe the image"
                  className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />

                <p className="mt-1 text-xs text-gray-500">
                  Required for accessibility.
                </p>
              </div>

              <div>
                <label
                  htmlFor="rich-image-title"
                  className="mb-1.5 block text-sm font-medium text-gray-800"
                >
                  Title
                  <span className="ml-1 font-normal text-gray-500">
                    (optional)
                  </span>
                </label>

                <input
                  id="rich-image-title"
                  type="text"
                  value={imageForm.title}
                  onChange={(event) =>
                    setImageForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="Optional image title"
                  className="w-full rounded-md border border-gray-300 px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={
                    !imageForm.src.trim() ||
                    !imageForm.alt.trim()
                  }
                  className="rounded-md bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Insert Image
                </button>

                <button
                  type="button"
                  onClick={closeImageModal}
                  className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* Editor */}
      <div className="overflow-hidden rounded-lg border border-gray-300 bg-white shadow-sm focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">
        <EditorContent editor={editor} />
      </div>

      {/* Accessibility */}
      <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
        <p className="text-sm font-medium text-gray-700">
          Accessibility
        </p>

        {accessibilityIssues.length === 0 ? (
          <p className="mt-1 text-sm text-green-700">
            No accessibility suggestions found.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {accessibilityIssues.map((issue, index) => (
              <li
                key={`${issue.ruleId}-${index}`}
                className={`text-sm ${getIssueTextClass(
                  issue.severity,
                )}`}
              >
                <span className="font-medium">
                  {issue.label}:
                </span>{" "}
                {issue.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Markdown Preview */}
      {showMarkdown && (
        <div className="rounded-lg border border-gray-300 bg-gray-50 p-4">
          <pre className="whitespace-pre-wrap break-words font-mono text-sm text-gray-700">
            {markdown}
          </pre>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() =>
            setShowMarkdown((current) => !current)
          }
          className="flex items-center gap-2 rounded-md border border-blue-500 px-4 py-2 text-sm text-blue-600 transition hover:bg-blue-50"
        >
          <Code2 className="h-4 w-4" />
          {showMarkdown
            ? "Hide Markdown"
            : "View Markdown"}
        </button>

        <button
          type="button"
          onClick={handleCopyMarkdown}
          disabled={!markdown}
          className="flex items-center gap-2 rounded-md bg-blue-500 px-4 py-2 text-sm text-white shadow transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Clipboard className="h-4 w-4" />
          Copy Markdown
        </button>
      </div>
    </div>
  );
}



