import { buildRiderDirectory } from "./buildRiderDirectory.mjs";
import { archiveBucket } from "../src/archiveBucket.js";
import { checkBudget, verifyOutput } from "./deploymentBudget.mjs";
import { riderMetadata } from "../src/riderMetadata.js";
import { addRedirectPreviews } from "./redirectPreviews.mjs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
  throw new Error("Set VITE_API_URL or PRERENDER_API_URL so the build can load /seo/prerender.json.");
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
    page.newsHtml
      ? '<style data-prerender-style="true">.news-prerender-shell{display:block}</style>'
      : riderRoute
      ? '<style data-prerender-style="true">.seo-prerender-shell{max-width:1100px;margin:2rem auto;padding:2rem;text-align:center}.seo-prerender-shell nav a{margin:0 12px}</style>'
      : "",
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

  const heading = `<h1>${escapeHtml(page.heading || page.title)}</h1>`;
  const schedule = Array.isArray(page.schedule) && page.schedule.length > 0
    ? `<section><h2>Season Schedule, Results, and Winners</h2><table><thead><tr><th>Round</th><th>Track</th><th>Location</th><th>Date</th><th>Winners</th></tr></thead><tbody>${page.schedule.map((race) => `<tr><td>${escapeHtml(race.round)}</td><td><a href="${escapeHtml(race.href)}">${escapeHtml(race.track)}</a></td><td>${escapeHtml(race.location)}</td><td>${escapeHtml(race.date)}</td><td>${(race.winners || []).map((winner) => `<a href="${escapeHtml(winner.riderHref)}">${escapeHtml(winner.class)}: ${escapeHtml(winner.rider)}</a>`).join(", ")}</td></tr>`).join("")}</tbody></table></section>`
    : "";
  const resultSections = Array.isArray(page.resultSections)
    ? page.resultSections.map((section) => {
        const motoHeadings = section.showMotos ? "<th>Moto 1</th><th>Moto 2</th>" : "";
        const rows = (section.rows || []).map((row) => {
          const motoCells = section.showMotos
            ? `<td>${escapeHtml(row.moto1 ?? "")}</td><td>${escapeHtml(row.moto2 ?? "")}</td>`
            : "";
          return `<tr><td>${escapeHtml(row.position)}</td><td><a href="${escapeHtml(row.riderHref)}">${escapeHtml(row.rider)}</a></td><td>${escapeHtml(row.brand)}</td>${motoCells}</tr>`;
        }).join("");
        return `<section data-result-class="${escapeHtml(section.heading.split(" ")[0])}"><h2>${escapeHtml(section.heading)}</h2><table><thead><tr><th>Position</th><th>Rider</th><th>Brand</th>${motoHeadings}</tr></thead><tbody>${rows}</tbody></table></section>`;
      }).join("")
    : "";
  const overview = Array.isArray(page.careerOverview) && page.careerOverview.length
    ? `<section class="rider-career-overview" aria-label="Career overview"><table class="career-overview-table"><caption>Career summary <span>· All classes</span></caption><thead><tr>${["Discipline", "Starts", "Wins", "Podiums", "Avg Finish"].map(label => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${page.careerOverview.map(row => `<tr><th scope="row" title="${escapeHtml(row.label)}">${escapeHtml(row.code)}</th>${[row.starts, row.wins, row.podiums].map(value => `<td>${value == null ? "—" : escapeHtml(Number(value).toLocaleString("en-US"))}</td>`).join("")}<td>${row.averageFinish == null ? "—" : escapeHtml(Number(row.averageFinish).toFixed(2))}</td></tr>`).join("")}</tbody></table><p class="career-overview-footnote">SX main events · MX, SMX &amp; WMX overalls</p></section>`
    : "";
  const riderBasePath = riderRoute ? `/rider/${riderRoute[1]}` : "";
  const riderLinks = riderRoute
    ? `<nav aria-label="Rider profile"><a href="${escapeHtml(riderBasePath)}">Career Stats</a><a href="${escapeHtml(riderBasePath)}/results">Career Results</a><a href="${escapeHtml(riderBasePath)}/points">Points Standings</a></nav>`
    : "";
  const archive = !page.newsHtml && !riderRoute;
  const groups = archiveLinks[page.path];
  const directory = groups
    ? `<nav class="archive-links" aria-label="Explore the archive">${Object.entries(groups).map(([title, links]) =>
        `<details${links.length <= 12 ? " open" : ""}><summary>${escapeHtml(title)}</summary><div>${links.map(([href, label]) =>
          `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`).join("")}</div></details>`).join("")}</nav>`
    : "";
  const navigation = archive
    ? '<nav aria-label="Main"><a href="/">smxmuse</a><a href="/results">Race results</a><a href="/riders">Riders</a><a href="/leaderboards">Leaderboards</a><a href="/compare">Compare riders</a><a href="/news">News</a><a href="/about">About</a></nav>'
    : "";
  const shell = page.newsHtml
    ? `<main class="news-prerender-shell" data-prerendered="true">${page.newsHtml}</main>`
    : `<main class="seo-prerender-shell${archive ? " archive-preview" : ""}"${archive ? " data-archive-preview" : ""} data-prerendered="true">${navigation}${heading}${page.careerOverview ? "" : `<p>${escapeHtml(page.body || page.description)}</p>`}${riderLinks}${page.detailHtml || ""}${overview}${schedule}${resultSections}</main>`;
  const riderDirectory = page.directory
    ? `<script type="application/json" id="rider-directory">${page.directory}</script>`
    : "";
  const snapshot = page.newsSnapshot
    ? `<script type="application/json" id="news-snapshot">${JSON.stringify(page.newsSnapshot).replaceAll("<", "\\u003c")}</script>`
    : riderRoute
    ? `<script type="application/json" id="rider-profile-snapshot">${JSON.stringify({riderId, heading: page.heading, path: page.path, careerOverview: page.careerOverview, detail: page.detail, title, description, image: page.image, type: page.type, jsonLd: page.jsonLd}).replaceAll("<", "\\u003c")}</script>`
    : archive
    ? `<script type="application/json" id="archive-snapshot">${JSON.stringify({path: page.path, groups, recent: page.home?.recent}).replaceAll("<", "\\u003c")}</script>`
    : "";
  return removeSeoTags(sourceHtml)
    .replace("</head>", () => `    ${tags.join("\n    ")}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${page.home?.html ?? (shell + directory)}</div>${snapshot}${riderDirectory}`);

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
let stage = "baseline";
async function loadPages(renderer) {
  const response = process.env.PRERENDER_MANIFEST_FILE
    ? new Response(await readFile(process.env.PRERENDER_MANIFEST_FILE))
    : await fetch(`${apiBase}/seo/prerender.json`, {signal: AbortSignal.timeout(90000)});
  if (!response.ok) {
    throw new Error(`Prerender manifest request failed with ${response.status}: ${response.statusText}`);
  }
  const manifest = await response.json();
  if (!Array.isArray(manifest.pages) || manifest.pages.length === 0) {
    throw new Error("Prerender manifest did not contain any pages.");
  }
  stage = manifest.coverage || "baseline";
  checkBudget(stage, manifest.pages.length, 0);
  const config = JSON.parse(await readFile(path.join(distRoot, "staticwebapp.config.json"), "utf8"));
  pages = await addRedirectPreviews(manifest.pages, config.routes, apiBase);
  if (pages.some(page => /^\/rider\/[^/]+$/.test(page.path) && !Array.isArray(page.careerOverview))) {
    throw new Error("Rider career summaries are missing from the API. Deploy the rider SEO backend before building this frontend.");
  }

  const directory = pages.find(page => page.path === "/riders");
  if (directory) {
    try {
      directory.directory = await buildRiderDirectory(distRoot, apiBase);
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

  const { default: RiderDetailPreview } = await renderer.ssrLoadModule("/src/RiderDetailPreview.jsx");
  for (const page of pages) {
    if (page.detail) page.detailHtml = renderToStaticMarkup(createElement(RiderDetailPreview, {detail: page.detail}));
  }
  const { renderNews } = await renderer.ssrLoadModule("/scripts/renderNews.jsx");
  const listing = pages.find(page => page.path === "/news");
  if (!listing) throw new Error("News index missing from manifest");
  listing.newsSnapshot = { posts };
  listing.newsHtml = renderNews("/news", listing.newsSnapshot);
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
    page.newsHtml = renderNews(route, page.newsSnapshot);
  }
  console.log(`Rendered ${posts.length} full news articles and the news index.`);
}

const renderer = await createServer({
  configFile: false, root: projectRoot, plugins: [react()],
  server: { middlewareMode: true, watch: null }, appType: "custom",
});
let uniquePages, archiveLinks;
try {
  if (process.env.PRERENDER_SKIP_DYNAMIC !== "1") await loadPages(renderer);
  uniquePages = new Map(pages.map(page => [page.path, page]));
  archiveLinks = buildArchiveLinks(uniquePages);
  const { renderHome } = await renderer.ssrLoadModule("/scripts/renderHome.jsx");
  uniquePages.get("/").home = renderHome(uniquePages.get("/news")?.newsSnapshot?.posts, archiveLinks["/"]);
} finally {
  await renderer.close();
}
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

for (const page of uniquePages.values()) {
  const outputFile = outputFileFor(page.path);
  await mkdir(path.dirname(outputFile), { recursive: true });
  await writeFile(outputFile, renderPage(page), "utf8");
}

console.log(`Prerendered ${uniquePages.size.toLocaleString("en-US")} routes plus a neutral SPA fallback.`);

await verifyOutput(distRoot, stage);
if (process.env.PRERENDER_SKIP_DYNAMIC !== "1") await import("./checkArchive.mjs");
