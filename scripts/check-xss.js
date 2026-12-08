/* check-xss.js — jsdom check for the XSS hardening.
 *  1. HtmlSafe.sanitizeHtml (DOMPurify) strips script vectors from post/profile
 *     HTML and keeps normal formatting; without DOMPurify it escapes.
 *  2. index.html has a Content-Security-Policy without 'unsafe-inline' or
 *     'unsafe-eval' for scripts, no inline <script> blocks and no inline on*
 *     handlers, and every local script it references exists.
 *  3. The known rich-HTML sinks go through sanitizeHtml.
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert/strict");
const { JSDOM } = require("jsdom");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
let checks = 0;
const ok = (fn, label) => { fn(); checks += 1; console.log(`ok - ${label}`); };

const PAYLOADS = [
  `<img src=x onerror="window.__pwned=1">`,
  `<script>window.__pwned=2</script>`,
  `<a href="javascript:window.__pwned=3">x</a>`,
  `<a href=" JaVa&#x09;ScRiPt:window.__pwned=4">x</a>`,
  `<svg><script>window.__pwned=5</script></svg>`,
  `<svg onload="window.__pwned=6"></svg>`,
  `<iframe src="javascript:window.__pwned=7"></iframe>`,
  `<div onclick="window.__pwned=8" onmouseover="x()">t</div>`,
  `<math><mtext><table><mglyph><style><img src=x onerror="window.__pwned=9">`,
  `<form action="javascript:alert(1)"><button>go</button></form>`,
  `<style>body{display:none}</style>`,
  `<object data="javascript:alert(1)"></object><embed src="javascript:alert(1)">`
];

function makeWindow(withPurify) {
  const dom = new JSDOM("<!doctype html><div id=out></div>", { url: "https://gui.test/", runScripts: "outside-only" });
  if (withPurify) dom.window.eval(read("node_modules/dompurify/dist/purify.min.js"));
  dom.window.eval(read("app/html-safe.js"));
  return dom.window;
}

const win = makeWindow(true);
const { sanitizeHtml } = win.HtmlSafe;
ok(() => assert.equal(typeof win.DOMPurify?.sanitize, "function"), "DOMPurify loads in the page context");

ok(() => {
  const out = win.document.getElementById("out");
  for (const payload of PAYLOADS) {
    out.innerHTML = sanitizeHtml(payload);
    const htmlOut = out.innerHTML.toLowerCase();
    assert.equal(out.querySelector("script,iframe,object,embed,style,form"), null, payload);
    assert.ok(![...out.querySelectorAll("*")].some((el) => [...el.attributes].some((a) => a.name.startsWith("on"))), payload);
    assert.doesNotMatch(htmlOut.replace(/\s/g, ""), /javascript:/, payload);
  }
  assert.equal(win.__pwned, undefined);
}, `sanitizeHtml strips ${PAYLOADS.length} XSS payloads`);

ok(() => {
  const keep = `<p><strong>Bold</strong> <em>it</em> <a href="https://example.com" target="_blank">l</a> <img src="data:image/png;base64,iVBORw0KGgo=" alt="i"><span style="color:red" data-evidence-id="e1">\uE000ev</span></p><ul><li>a</li></ul><blockquote>q</blockquote>`;
  const out = win.document.createElement("div");
  out.innerHTML = sanitizeHtml(keep);
  assert.ok(out.querySelector("strong") && out.querySelector("em") && out.querySelector("ul li") && out.querySelector("blockquote"));
  assert.equal(out.querySelector("a").getAttribute("href"), "https://example.com");
  assert.equal(out.querySelector("a").getAttribute("rel"), "noopener noreferrer");
  assert.ok(out.querySelector("img").getAttribute("src").startsWith("data:image/png"));
  assert.equal(out.querySelector("span").getAttribute("style"), "color:red");
  assert.equal(out.querySelector("span").getAttribute("data-evidence-id"), "e1");
  assert.ok(out.textContent.includes("\uE000ev"));
}, "sanitizeHtml keeps normal post formatting");

ok(() => {
  const bare = makeWindow(false);
  assert.equal(bare.HtmlSafe.sanitizeHtml(`<img src=x onerror=alert(1)>`), "&lt;img src=x onerror=alert(1)&gt;");
}, "without DOMPurify, sanitizeHtml escapes instead of passing HTML through");

const indexHtml = read("index.html");
const indexDom = new JSDOM(indexHtml);
const doc = indexDom.window.document;

ok(() => {
  const meta = doc.querySelector('meta[http-equiv="Content-Security-Policy"]');
  assert.ok(meta, "CSP meta present");
  const policy = Object.fromEntries(meta.content.split(";").map((part) => part.trim().split(/\s+/)).filter((p) => p[0]).map((p) => [p[0], p.slice(1)]));
  assert.deepEqual(policy["script-src"], ["'self'", "blob:"]);
  assert.deepEqual(policy["object-src"], ["'none'"]);
  assert.ok(policy["base-uri"]);
  for (const [directive, values] of Object.entries(policy)) {
    assert.ok(!values.includes("'unsafe-eval'"), directive);
    if (directive !== "style-src") assert.ok(!values.includes("'unsafe-inline'"), directive);
  }
  const first = indexHtml.indexOf('http-equiv="Content-Security-Policy"');
  assert.ok(first > 0 && first < indexHtml.indexOf("<script"), "CSP meta comes before the first script");
}, "index.html CSP: script-src 'self' blob:, no unsafe-inline/eval for scripts");

ok(() => {
  const inline = [...doc.querySelectorAll("script:not([src])")].filter((s) => s.textContent.trim());
  assert.equal(inline.length, 0, "inline <script> blocks");
  const handlers = [...doc.querySelectorAll("*")].flatMap((el) => [...el.attributes].filter((a) => /^on/i.test(a.name)).map((a) => `${el.tagName}.${a.name}`));
  assert.deepEqual(handlers, [], "inline event handlers");
  assert.doesNotMatch(indexHtml, /href\s*=\s*["']\s*javascript:/i);
  for (const s of doc.querySelectorAll("script[src]")) {
    const src = s.getAttribute("src").split("?")[0];
    if (/^https?:|^\/\//.test(src)) assert.fail(`external script ${src}`);
    assert.ok(fs.existsSync(path.join(root, src)), `missing ${src}`);
  }
  const purifyAt = indexHtml.indexOf("dompurify/dist/purify.min.js");
  assert.ok(purifyAt > 0 && purifyAt < indexHtml.indexOf("app/html-safe.js"), "DOMPurify loads before html-safe.js");
}, "index.html has no inline scripts/handlers and all local scripts exist");

ok(() => {
  const profile = read("app/ui-profile.js");
  assert.match(profile, /node\.innerHTML = sanitizeRichHtml\(source\)/);
  assert.match(profile, /editor\.innerHTML = sanitizeRichHtml\(value\)/);
  assert.match(read("app/ui-post-editor.js"), /editor\.innerHTML = typeof sanitize === "function"/);
}, "post/profile HTML sinks go through sanitizeHtml");

console.log(`XSS check passed (${checks} checks).`);
