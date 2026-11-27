export const VAGUE_LINK_TEXTS = [
  "click here",
  "here",
  "read more",
  "learn more",
  "more",
];

const accessibilityRules = [
  {
    id: "vague-link-text",
    label: "Vague link text",
    severity: "warning",
    enabled: true,

    check(editor) {
      const issues = [];

      editor.state.doc.descendants((node) => {
        if (!node.isText) return;

        const linkMark = node.marks.find(
          (mark) => mark.type.name === "link",
        );

        if (!linkMark) return;

        const linkText =
          node.text?.trim().toLowerCase() || "";

        if (VAGUE_LINK_TEXTS.includes(linkText)) {
          issues.push({
            message: `Link text "${node.text}" may not be descriptive enough.`,
          });
        }
      });

      return issues;
    },
  },

  {
  id: "raw-url-link-text",
  label: "Raw URL used as link text",
  severity: "warning",
  enabled: true,

  check(editor) {
    const issues = [];

    editor.state.doc.descendants((node) => {
      if (!node.isText) return;

      const linkMark = node.marks?.find(
        (mark) => mark.type.name === "link",
      );

      if (!linkMark) return;

      const linkText = node.text?.trim() || "";

      const looksLikeUrl =
        linkText.startsWith("http://") ||
        linkText.startsWith("https://") ||
        linkText.startsWith("www.");

      if (looksLikeUrl) {
        issues.push({
          message: `Link text "${linkText}" is a raw URL. Consider using descriptive link text instead.`,
          text: linkText,
          href: linkMark.attrs?.href || "",
        });
      }
    });

    return issues;
  },
},

{
  id: "skipped-heading-level",
  label: "Skipped heading level",
  severity: "warning",
  enabled: true,

  check(editor) {
    const issues = [];

    let previousLevel = null;

    editor.state.doc.descendants((node) => {
      if (node.type.name !== "heading") return;

      const currentLevel = node.attrs.level;

      if (
        previousLevel !== null &&
        currentLevel > previousLevel + 1
      ) {
        issues.push({
          message: `Heading "${node.textContent}" jumps from H${previousLevel} to H${currentLevel}. Consider using H${previousLevel + 1} instead.`,
          fromLevel: previousLevel,
          toLevel: currentLevel,
          text: node.textContent,
        });
      }

      previousLevel = currentLevel;
    });

    return issues;
  },
},


{
  id: "empty-heading",
  label: "Empty heading",
  severity: "warning",
  enabled: true,

  check(editor) {
    const issues = [];

    editor.state.doc.descendants((node) => {
      if (node.type.name !== "heading") return;

      const headingText = node.textContent.trim();

      if (!headingText) {
        issues.push({
          message: `An H${node.attrs.level} heading is empty. Add descriptive text or remove the heading.`,
          level: node.attrs.level,
        });
      }
    });

    return issues;
  },
},

{
  id: "duplicate-link-text-different-destination",
  label: "Same link text, different destination",
  severity: "warning",
  enabled: true,

  check(editor) {
    const issues = [];
    const linksByText = new Map();

    editor.state.doc.descendants((node) => {
      if (!node.isText) return;

      const linkMark = node.marks?.find(
        (mark) => mark.type.name === "link",
      );

      if (!linkMark) return;

      const linkText = node.text?.trim() || "";
      const href = linkMark.attrs?.href || "";

      if (!linkText || !href) return;

      const normalizedText = linkText.toLowerCase();

      if (!linksByText.has(normalizedText)) {
        linksByText.set(normalizedText, {
          text: linkText,
          destinations: new Set(),
        });
      }

      linksByText
        .get(normalizedText)
        .destinations.add(href);
    });

    linksByText.forEach(({ text, destinations }) => {
      if (destinations.size > 1) {
        issues.push({
          message: `Link text "${text}" points to multiple destinations. Consider making each link text more specific.`,
          text,
          destinations: Array.from(destinations),
        });
      }
    });

    return issues;
  },
},

{
  id: "image-missing-alt",
  label: "Image missing alt text",
  severity: "error",
  enabled: true,

  check(editor) {
    const issues = [];

    editor.state.doc.descendants((node) => {
      if (node.type.name !== "image") return;

      const alt = node.attrs.alt?.trim() || "";
      const src = node.attrs.src || "";

      if (!alt) {
        issues.push({
          message:
            "Image is missing alternative text. Add a descriptive alt text.",
          src,
        });
      }
    });

    return issues;
  },
},

{
  id: "table-without-header",
  label: "Table without header row",
  severity: "warning",
  enabled: true,

  check(editor) {
    const issues = [];

    editor.state.doc.descendants((node) => {
      if (node.type.name !== "table") return;

      const firstRow = node.firstChild;

      if (!firstRow) return;

      const hasHeader = firstRow.content.content.some(
        (cell) => cell.type.name === "tableHeader",
      );

      if (!hasHeader) {
        issues.push({
          message:
            "Table does not have a header row. Add descriptive column headers.",
        });
      }
    });

    return issues;
  },
},

{
  id: "empty-table-header",
  label: "Empty table header",
  severity: "warning",
  enabled: true,

  check(editor) {
    const issues = [];

    editor.state.doc.descendants((node) => {
      if (node.type.name !== "tableHeader") return;

      const text = node.textContent.trim();

      if (!text) {
        issues.push({
          message:
            "A table header cell is empty. Add a descriptive column heading.",
        });
      }
    });

    return issues;
  },
},

];



export function runAccessibilityChecks(editor) {
  if (!editor) return [];

  return accessibilityRules
    .filter((rule) => rule.enabled)
    .flatMap((rule) =>
      rule.check(editor).map((issue) => ({
        ...issue,
        ruleId: rule.id,
        label: rule.label,
        severity: rule.severity,
      })),
    );
}