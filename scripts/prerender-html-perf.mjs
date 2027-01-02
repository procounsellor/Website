// Small, hydration-neutral rewrites of the prerendered HTML that make the
// first paint cheaper. Run from tag-prerendered-seo.mjs after react-snap.

const QUERY_STATE_SCRIPT = /<script\b[^>]*>\s*window\["__PC_QUERY_STATE__"\]=[\s\S]*?<\/script>/;

/**
 * react-snap writes the saved React Query state (lib/prerenderSnapshot) as the
 * first thing in <head>, ahead of the stylesheet and every preload. On a data
 * page that is 100 KB+ the browser has to receive and run before it even sees
 * the CSS. Nothing reads it until main.tsx hydrates, and the app is a module
 * script — deferred, so it runs only after the whole document is parsed — so
 * the end of <body> is just as early for the app and out of the way of
 * first paint.
 */
export function moveQueryStateToBodyEnd(html) {
  const match = html.match(QUERY_STATE_SCRIPT);
  if (!match) return { html, moved: false };
  const head = html.indexOf("</head>");
  // Only a copy that is in <head> needs moving (and the page must have a </body>).
  if (head === -1 || match.index > head || html.lastIndexOf("</body>") === -1) return { html, moved: false };
  const without = html.slice(0, match.index) + html.slice(match.index + match[0].length);
  const body = without.lastIndexOf("</body>");
  return { html: `${without.slice(0, body)}${match[0]}${without.slice(body)}`, moved: true };
}

const BODY_OPEN = /<body\b[^>]*>/i;

/**
 * Cloudflare's Email Obfuscation rewrites every address it finds, linked or
 * plain text, into a /cdn-cgi/l/email-protection link (a 404 to crawlers) plus
 * a decoder script, and the changed text breaks React's hydration. It leaves
 * anything between <!--email_off--> and <!--/email_off--> alone, so the whole
 * body is marked once. Both markers sit outside #root: React never sees them.
 */
export function shieldEmails(html) {
  const open = html.match(BODY_OPEN);
  const close = html.lastIndexOf("</body>");
  if (!open || close === -1 || html.includes("<!--email_off-->") || !/[\w.+-]+@[\w-]+\.\w/.test(html.slice(open.index))) {
    return { html, shielded: false };
  }
  const start = open.index + open[0].length;
  return { html: `${html.slice(0, start)}<!--email_off-->${html.slice(start, close)}<!--/email_off-->${html.slice(close)}`, shielded: true };
}

const STYLESHEET = /<link\b[^>]*\brel="stylesheet"[^>]*>/i;
const MODULE_PRELOAD = /<link\b[^>]*\brel="modulepreload"[^>]*>/gi;

/**
 * Vite's lazy-route loader adds a <link rel="modulepreload"> for every chunk a
 * page pulls in, and react-snap saves them all into the HTML: 77 on the home
 * page. On a slow phone they share the connection with the one stylesheet the
 * first paint waits for (measured on the home page, 1.6 Mbps and 4x CPU: CSS
 * done at 3.7 s instead of 1.5 s, first paint at 5.8 s instead of 3.0 s).
 * The app imports those chunks itself once it runs, and the build's own
 * preloads (written before the stylesheet in index.html) stay, so this only
 * drops the ones react-snap copied in after the stylesheet.
 */
export function dropRuntimeModulePreloads(html) {
  const head = html.indexOf("</head>");
  const css = html.search(STYLESHEET);
  if (head === -1 || css === -1 || css > head) return { html, count: 0 };
  let count = 0;
  const tail = html.slice(css, head).replace(MODULE_PRELOAD, () => {
    count += 1;
    return "";
  });
  return { html: html.slice(0, css) + tail + html.slice(head), count };
}

const IMG = /<img\b[^>]*>/gi;

/**
 * Most <img> tags in the saved HTML have no width/height (the header icons,
 * partner logos, campus photos), so the browser cannot reserve their space and
 * the layout shifts as each one loads; Lighthouse and crawl audits flag every
 * one. For a local image (src starting with one "/"), write its real pixel
 * size: CSS still sets the shown size, the attributes only give the browser
 * the aspect ratio up front. `sizeOf(path)` returns { width, height } or null;
 * remote images and tags that already have either attribute are left alone.
 * React 19 does not compare these attributes when it hydrates.
 *
 * Tailwind's base styles give every image `height: auto`, so the height
 * attribute never wins over CSS, but the width attribute does whenever no CSS
 * width is set. An image whose classes set only a height (a logo at `h-10`)
 * would then be drawn at its full pixel width and stretched, so those are
 * skipped: the attributes are only written when the classes set a width, or
 * set no size at all (the image then shows at the very size written).
 */
const HEIGHT_CLASS = /(^|\s)(?:[\w-]+:)*(?:h|max-h|min-h|size)-\S+/;
// max-w/min-w only bound the width; they do not set it.
const WIDTH_CLASS = /(^|\s)(?:[\w-]+:)*(?:w|size)-\S+/;

export function addImageDimensions(html, sizeOf) {
  let count = 0;
  const out = html.replace(IMG, (tag) => {
    if (/\s(width|height)\s*=/i.test(tag)) return tag;
    const cls = tag.match(/\sclass="([^"]*)"/i)?.[1] ?? "";
    if (HEIGHT_CLASS.test(cls) && !WIDTH_CLASS.test(cls)) return tag;
    const src = tag.match(/\ssrc="([^"]+)"/i)?.[1];
    if (!src || !src.startsWith("/") || src.startsWith("//")) return tag;
    const size = sizeOf(src.split(/[?#]/)[0]);
    if (!size || !(size.width > 0) || !(size.height > 0)) return tag;
    count += 1;
    const end = tag.endsWith("/>") ? tag.length - 2 : tag.length - 1;
    return `${tag.slice(0, end).replace(/\s+$/, "")} width="${size.width}" height="${size.height}"${tag.slice(end)}`;
  });
  return { html: out, count };
}
