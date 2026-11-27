export function cleanPastedHtml(html = "") {
  if (!html || typeof window === "undefined") {
    return html;
  }

  const parser = new DOMParser();
  const document = parser.parseFromString(html, "text/html");


  // Normalize headings to the levels supported by the editor.
  document.body.querySelectorAll("h1").forEach((heading) => {
    const replacement = document.createElement("h2");

    Array.from(heading.attributes).forEach((attribute) => {
      replacement.setAttribute(
        attribute.name,
        attribute.value,
      );
    });

    replacement.innerHTML = heading.innerHTML;
    heading.replaceWith(replacement);
  });

  document.body.querySelectorAll("h6").forEach((heading) => {
    const replacement = document.createElement("h5");

    Array.from(heading.attributes).forEach((attribute) => {
      replacement.setAttribute(
        attribute.name,
        attribute.value,
      );
    });

    replacement.innerHTML = heading.innerHTML;
    heading.replaceWith(replacement);
  });



  // Remove elements that should never enter the editor.
  document
    .querySelectorAll(
      [
        "script",
        "style",
        "meta",
        "link",
        "iframe",
        "object",
        "embed",
        "video",
        "audio",
        "picture",
        "svg",
        "canvas",
        "colgroup",
        "col",
      ].join(", "),
    )
    .forEach((element) => {
      element.remove();
    });

  document.body.querySelectorAll("*").forEach((element) => {
    const tagName = element.tagName;


    const imageSrc =
      tagName === "IMG"
        ? element.getAttribute("src")
        : null;

    const imageAlt =
      tagName === "IMG"
        ? element.getAttribute("alt")
        : null;

    const imageTitle =
      tagName === "IMG"
        ? element.getAttribute("title")
        : null;

    // Preserve the URL of links.
    const href =
      tagName === "A"
        ? element.getAttribute("href")
        : null;

    // Center is the only inline style we currently support.
    const textAlign = element.style?.textAlign
      ?.trim()
      .toLowerCase();

    const supportsAlignment = [
      "P",
      "H2",
      "H3",
      "H4",
      "H5",
    ].includes(tagName);

    // Remove all attributes brought from the external source.
    Array.from(element.attributes).forEach(
      (attribute) => {
        element.removeAttribute(attribute.name);
      },
    );

    // Restore only attributes/styles supported by our editor.
    if (tagName === "A" && href) {
      element.setAttribute("href", href);
    }

    if (tagName === "IMG" && imageSrc) {
      element.setAttribute("src", imageSrc);

      if (imageAlt) {
        element.setAttribute("alt", imageAlt);
      }

      if (imageTitle) {
        element.setAttribute("title", imageTitle);
      }
    }

    if (
      supportsAlignment &&
      textAlign === "center"
    ) {
      element.style.textAlign = "center";
    }
  });

  // Remove formatting-only wrappers while keeping their content.
  document.body
    .querySelectorAll("span, font")
    .forEach((element) => {
      element.replaceWith(...element.childNodes);
    });

  return document.body.innerHTML;
}