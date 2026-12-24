import { groupDirectory, packLetter } from "../src/riderDirectory.js";
import { buildLegacyUrls } from "./legacyUrls.mjs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildRiderDirectory } from "./buildRiderDirectory.mjs";
import { archiveBucket } from "../src/archiveBucket.js";
import { checkBudget, verifyOutput } from "./deploymentBudget.mjs";
import { riderMetadata } from "../src/riderMetadata.js";
import { addRedirectPreviews } from "./redirectPreviews.mjs";
import { buildArchiveLinks } from "./archiveLinks.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { articlePlainText } from "../src/articlePlainText.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distRoot = path.join(projectRoot, "dist");
const sourceHtml = await readFile(path.join(distRoot, "index.html"), "utf8");
const siteUrl = "https://smxmuse.com";
const apiBase = (process.env.PRERENDER_API_URL || process.env.VITE_API_URL || "").replace(/\/+$/, "");

if (!apiBase && process.env.PRERENDER_SKIP_DYNAMIC !== "1") {
  throw new Error("Set VITE_API_URL or PRERENDER_API_URL so the build can load /seo/archive.json.");
}

const fallbackPages = [
  {
    path: "/",
    title: "Supercross, Motocross, SMX, and WMX Stats and Results",
    description: "Smxmuse is a Supercross, Motocross, SMX, and WMX stats archive with rider profiles, race results, season dashboards, comparisons, and all-time leaderboards.",
    heading: "Everything in one place, from the latest gate drop to all-time history.",
  },
  {
    path: "/about",
    title: "About smxmuse",
    description: "Learn what smxmuse covers, how the Supercross, Motocross, SMX, and WMX stats archive was built, and where to send feedback or business inquiries.",
  },
  {
    path: "/riders",
    title: "Browse Riders",
    description: "Browse the full smxmuse rider archive by last name or country, including featured riders and country pages.",
    heading: "Riders",
  },
  {
    path: "/results",
    title: "Supercross, Motocross, SMX, and WMX Race Results Archive",
    description: "Browse Supercross, Motocross, SMX, and WMX race results by decade and season, then open full round-by-round result pages.",
    heading: "Race Results",
  },
  {
    path: "/news",
    title: "Supercross and Motocross News and Analysis",
    description: "Read smxmuse Supercross and Motocross race notes, previews, recaps, and data-driven analysis.",
    heading: "Race Notes and Analysis",
  },
  {
    path: "/leaderboards",
    title: "All-Time Supercross, Motocross, SMX, and WMX Leaderboards",
    description: "Browse all-time smxmuse leaderboards for wins, podiums, starts, and career milestones across Supercross, Motocross, SMX, and WMX.",
    heading: "All Time Leaderboards",
  },
  {
    path: "/compare",
    title: "Compare Supercross, Motocross, SMX, and WMX Riders",
    description: "Compare Supercross, Motocross, SMX, and WMX riders head to head across career wins, podiums, starts, championships, and season statistics.",
    heading: "Rider Comparison",
  },
];

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function removeSeoTags(html) {
  return html
    .replace(/\s*<title>[\s\S]*?<\/title>/i, "")
    .replace(/\s*<meta\s+name=["'](?:description|robots|twitter:card|twitter:title|twitter:description|twitter:image)["'][^>]*>/gi, "")
    .replace(/\s*<meta\s+property=["'](?:og:title|og:description|og:type|og:url|og:image)["'][^>]*>/gi, "")
    .replace(/\s*<link\s+rel=["']canonical["'][^>]*>/gi, "")
    .replace(/\s*<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "");
}

function renderPage(page) {
  const riderRoute = page.path.match(/^\/rider\/([^/]+)(?:\/(results|points))?$/);
  const riderId = riderRoute?.[1].match(/(\d+)$/)?.[1];
  const canonical = `${siteUrl}${page.path === "/" ? "/" : page.path}`;
  const { title, description } = riderRoute
    ? riderMetadata(page.heading, riderRoute[2], page.careerOverview)
    : page;
  const fullTitle = `${title} | smxmuse`;
  const image = page.image || `${siteUrl}/smxmuselogo.png`;
  const type = page.type || "website";
  const tags = [
    // A single static URL serves several query-driven views. Select the correct
    // tab before first paint. Rules only target the unmounted server markup.
    page.path === "/riders" || page.letter ? `<script>{
      const params = new URLSearchParams(location.search);
      if (params.get("view") === "countries") document.documentElement.dataset.riderView = "countries";
      else if (params.has("letter") && params.get("letter").toUpperCase() !== "${page.letter || 'A'}") document.documentElement.dataset.riderView = "letter";
    }</script>` : "",
    page.path === "/news" ? `<script>{
      const params = new URLSearchParams(location.search);
      if (params.get("q") || params.get("type")) document.documentElement.dataset.filteredNews = "";
    }</script>` : "",
    `<title>${escapeHtml(fullTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    '<meta name="robots" content="index,follow" />',
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="${escapeHtml(type)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeHtml(fullTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
  ];

  if (page.jsonLd) {
    const json = JSON.stringify(page.jsonLd).replaceAll("<", "\\u003c");
    tags.push(`<script type="application/ld+json" data-seo-jsonld="true">${json}</script>`);
  }

  const groups = archiveLinks[page.path];
  const id = page.newsSnapshot ? "news-snapshot" : riderRoute ? "rider-profile-snapshot" : "archive-snapshot";
  const data = page.newsSnapshot ?? (riderRoute
    ? {riderId, heading: page.heading, path: page.path, careerOverview: page.careerOverview, detail: page.detail, title, description, image: page.image, type: page.type, jsonLd: page.jsonLd}
    : {path: page.path, groups, recent: page.recent, years: page.years, schedule: page.schedule});
  const snapshot = `<script type="application/json" id="${id}">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;
  const riderDirectory = page.directory
    ? `<script type="application/json" id="rider-directory">${page.directory}</script>`
    : "";
  const html = renderToStaticMarkup(createElement(PublicPage, {page, snapshot: data, groups, riders}));
  return removeSeoTags(sourceHtml)
    .replace("</head>", () => `    ${tags.join("\n    ")}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${html}</div>${snapshot}${riderDirectory}`);

}

function renderSpaShell() {
  const tags = [
    "<title>Supercross, Motocross, SMX, and WMX Stats and Results | smxmuse</title>",
    '<meta name="description" content="Explore Supercross, Motocross, SMX, and WMX rider stats, race results, season dashboards, and historical data on smxmuse." />',
    '<meta name="robots" content="index,follow" />',
  ];

  // This document is used only when Azure cannot find a prerendered route.
  // It intentionally has no canonical URL: React adds the route's real
  // canonical after it loads, instead of every fallback claiming to be home.
  return removeSeoTags(sourceHtml)
    .replace("</head>", () => `    ${tags.join("\n    ")}\n  </head>`)
    .replace(/<div id="root">[\s\S]*?<\/div>/i, '<div id="root"></div>');
}

function outputFileFor(routePath) {
  if (routePath === "/") return path.join(distRoot, "index.html");
  const safeSegments = routePath.split("/").filter(Boolean).map((segment) => decodeURIComponent(segment));
  return path.join(distRoot, ...safeSegments, "index.html");
}

let pages = fallbackPages;
const riders = new Map();
let stage = "baseline";
async function loadPages() {
  const response = process.env.PRERENDER_MANIFEST_FILE
    ? new Response(await readFile(process.env.PRERENDER_MANIFEST_FILE))
    : await fetch(`${apiBase}/seo/archive.json`, {signal: AbortSignal.timeout(90000)});
  if (!response.ok) {
    throw new Error(`Prerender manifest request failed with ${response.status}: ${response.statusText}`);
  }
  const manifest = await response.json();
  if (!Array.isArray(manifest.pages) || manifest.pages.length === 0) {
    throw new Error("Prerender manifest did not contain any pages.");
  }
  stage = manifest.coverage || "baseline";
  if (stage === "archive") {
    const paths = new Set(manifest.pages.map(page => page.path));
    const events = manifest.pages.flatMap(page => page.schedule || []);
    if (!events.length || events.some(event => !paths.has(event.href))) {
      throw new Error("Incomplete archive: every scheduled race must have its own page");
    }
    for (const section of ["points", "results"]) {
      const tables = manifest.pages.filter(page =>
        page.path.endsWith("/" + section) && page.detail?.rows?.length);
      if (tables.length < 200) throw new Error("Incomplete rider previews: " + section);
    }
  }
  checkBudget(stage, manifest.pages.length, 0);
  const config = JSON.parse(await readFile(path.join(distRoot, "staticwebapp.config.json"), "utf8"));
  pages = await addRedirectPreviews(manifest.pages, config.routes, apiBase);
  if (pages.some(page => /^\/rider\/[^/]+$/.test(page.path) && !Array.isArray(page.careerOverview))) {
    throw new Error("Rider career summaries are missing from the API. Deploy the rider SEO backend before building this frontend.");
  }

  const directory = pages.find(page => page.path === "/riders");
  if (directory) {
    try {
      directory.directory = await buildRiderDirectory(distRoot, apiBase, riders);
    } catch (error) {
      console.warn("Using live rider directory fallback:", error.message);
    }
  }

  // Fail the release if published news cannot be fetched in full. A successful
  // deployment must never silently replace articles with summary-only shells.
  async function newsJson(route) {
    const response = await fetch(`${apiBase}${route}`, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`News prerender failed: ${route} (${response.status})`);
    return response.json();
  }
  const posts = await newsJson("/api/notes");
  if (!Array.isArray(posts)) throw new Error("Invalid published news listing");

  const listing = pages.find(page => page.path === "/news");
  if (!listing) throw new Error("News index missing from manifest");
  listing.newsSnapshot = { posts };
  pages.find(page => page.path === "/").recent = posts.slice().sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3).map(({slug, date, type, title, summary}) => ({slug, date, type, title, summary}));
  for (const summary of posts) {
    const post = await newsJson(`/api/notes/${encodeURIComponent(summary.slug)}`);
    if (post?.slug !== summary.slug || !post.title || !Array.isArray(post.body)) {
      throw new Error(`Invalid full article: ${summary.slug}`);
    }
    const route = `/news/${post.slug}`;
    let page = pages.find(page => page.path === route);
    if (!page) { page = { path: route }; pages.push(page); }
    page.title = post.title;
    page.heading = post.title;
    page.description = articlePlainText(post.summary || `Read ${post.title} on smxmuse.`);
    page.type = "article";
    page.jsonLd = { ...page.jsonLd, "@context": "https://schema.org", "@type": "BlogPosting",
      headline: post.title, description: page.description, datePublished: post.date,
      author: { "@type": "Organization", name: "smxmuse" }, url: `${siteUrl}${route}` };
    page.newsSnapshot = { post };
  }
  console.log(`Rendered ${posts.length} full news articles and the news index.`);
}

if (process.env.PRERENDER_SKIP_DYNAMIC !== "1") await loadPages();
const uniquePages = new Map(pages.map(page => [page.path, page]));
const archiveLinks = buildArchiveLinks(uniquePages);
const hub = uniquePages.get("/riders");
hub.countries = pages.filter(page => page.path.startsWith("/riders/")).map(page => page.heading);
if (stage === "archive") {
  if (!hub.directory || !riders.size) throw new Error("Missing directory data for letter routes");
  const directory = JSON.parse(hub.directory);
  const grouped = groupDirectory([...riders.values()]);
  if (!directory.letters.length || directory.letters.some(letter => !/^[A-ZÖ]$/.test(letter))) {
    throw new Error("Unexpected rider directory alphabet");
  }
  for (const letter of directory.letters) {
    const path = "/riders/letter/" + (letter === "Ö" ? "oe" : letter.toLowerCase());
    uniquePages.set(path, {
      path, letter, heading: "Riders", title: "Riders by last name - " + letter,
      description: "Browse smxmuse rider profiles with last names beginning with " + letter + ".",
      directory: JSON.stringify({...directory, letter, first: packLetter(grouped[letter])}).replaceAll("<", "\\u003c"),
    });
  }
}
const years = {};
for (const path of uniquePages.keys()) {
  const match = path.match(/^\/results\/(sx|mx|smx|wmx)\/(\d{4})$/);
  if (match) (years[match[1]] ??= []).push(Number(match[2]));
}
uniquePages.get("/results").years = years;
const buckets = new Map();
for (const [route, groups] of Object.entries(archiveLinks)) {
  const key = archiveBucket(route);
  if (!buckets.has(key)) buckets.set(key, {});
  buckets.get(key)[route] = groups;
}
await mkdir(path.join(distRoot, "archive-links"), {recursive: true});
for (const [key, data] of buckets) {
  await writeFile(path.join(distRoot, "archive-links", key + ".json"), JSON.stringify(data), "utf8");
}
await writeFile(path.join(distRoot, "spa-shell.html"), renderSpaShell(), "utf8");

const renderer = await createServer({
  configFile: false, root: projectRoot, plugins: [react()],
  server: { middlewareMode: true, watch: null }, appType: "custom",
});
let PublicPage;
try {
  ({PublicPage} = await renderer.ssrLoadModule("/scripts/renderPublic.jsx"));
  for (const page of uniquePages.values()) {
    const outputFile = outputFileFor(page.path);
    await mkdir(path.dirname(outputFile), { recursive: true });
    await writeFile(outputFile, renderPage(page), "utf8");
  }
} finally {
  await renderer.close();
}

console.log(`Prerendered ${uniquePages.size.toLocaleString("en-US")} routes plus a neutral SPA fallback.`);

if (process.env.PRERENDER_SKIP_DYNAMIC !== "1") await buildLegacyUrls(distRoot, uniquePages, riders, apiBase);
await verifyOutput(distRoot, stage);
if (process.env.PRERENDER_SKIP_DYNAMIC !== "1") await import("./checkArchive.mjs");
