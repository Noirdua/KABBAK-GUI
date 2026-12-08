/* html-safe.js — shared HTML escaping for template-built markup.
 * Must load before any UI module that assigns to innerHTML.
 *
 * Prefer the `html` tagged template over manual escaping: every ${...} is
 * escaped unless it is already SafeHtml, so new markup is safe by default.
 *
 *   el.innerHTML = html`<span title="${title}">${label}</span>`;
 *   el.innerHTML = html`<ul>${items.map((i) => html`<li>${i.name}</li>`)}</ul>`;
 *
 * Arrays are joined with no separator, so drop `.join("")` when the mapped
 * value is SafeHtml. Use `raw()` only for markup you already built safely.
 */
(() => {
  "use strict";

  const ENTITIES = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  class SafeHtml {
    constructor(value) {
      this.value = String(value);
    }

    toString() {
      return this.value;
    }
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value).replace(/[&<>"']/g, (character) => ENTITIES[character]);
  }

  function raw(value) {
    if (value instanceof SafeHtml) return value;
    return new SafeHtml(value === null || value === undefined ? "" : value);
  }

  function serialize(value) {
    if (value instanceof SafeHtml) return value.value;
    if (Array.isArray(value)) return value.map(serialize).join("");
    return escapeHtml(value);
  }

  function html(strings, ...values) {
    let out = strings[0];
    for (let index = 0; index < values.length; index += 1) {
      out += serialize(values[index]) + strings[index + 1];
    }
    return new SafeHtml(out);
  }

  // Rich user HTML (posts, profile text, editor content) must go through
  // sanitizeHtml before innerHTML. DOMPurify (node_modules/dompurify, loaded
  // before this file) removes scripts, event handlers and javascript: URLs.
  // If DOMPurify is missing the HTML is escaped instead (shown as text), so a
  // broken install degrades to plain text, never to script execution.
  const PURIFY_CONFIG = Object.freeze({
    ADD_ATTR: ["target"],
    FORBID_TAGS: ["style", "form"]
  });
  let purifyHooked = false;

  function sanitizeHtml(value) {
    const input = value === null || value === undefined ? "" : String(value);
    if (!input) return "";
    const purifier = window.DOMPurify;
    if (!purifier || typeof purifier.sanitize !== "function" || purifier.isSupported === false) {
      return escapeHtml(input);
    }
    if (!purifyHooked && typeof purifier.addHook === "function") {
      purifyHooked = true;
      purifier.addHook("afterSanitizeAttributes", (node) => {
        if (node.tagName === "A" && node.getAttribute("target") === "_blank") {
          node.setAttribute("rel", "noopener noreferrer");
        }
      });
    }
    return purifier.sanitize(input, PURIFY_CONFIG);
  }

  window.HtmlSafe = Object.freeze({ SafeHtml, escapeHtml, html, raw, sanitizeHtml });
})();
