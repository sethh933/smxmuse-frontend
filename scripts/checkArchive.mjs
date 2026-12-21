import { riderMetadata } from "../src/riderMetadata.js";
import { archiveBucket } from "../src/archiveBucket.js";
import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const read = file => readFileSync(path.join(root, file), "utf8");
const normalize = url => decodeURI(url).replace(/\/$/, "") || "/";
const pages = new Map();
for (const file of readdirSync(root, {recursive:true})) {
  if (path.basename(file) !== "index.html") continue;
  const html = read(file);
  const route = normalize("/" + path.dirname(file).replaceAll("\\", "/").replace(/^\.$/, ""));
  assert(!html.includes("seo-prerender-shell") && !html.includes('class="archive-preview"'), route);
  assert.equal((html.match(/class="navbar"/g) || []).length, 1, route);
  assert.equal((html.match(/<link rel="canonical"/g) || []).length, 1, route);
  const canonical = html.match(/<link rel="canonical" href="https:\/\/smxmuse.com([^"]+)"/)?.[1];
  assert.equal(normalize(canonical), route);
  const links = new Set([...html.matchAll(/<a\s[^>]*?href="(\/[^"]*)"/g)]
    .map(match => normalize(match[1].split(/[?#]/)[0])));
  pages.set(route, links);
  if (route.startsWith("/rider/")) {
    const snapshot = JSON.parse(html.match(/id="rider-profile-snapshot">(.+?)<\/script>/)[1]);
    assert.equal(snapshot.path, route);
    const expected = riderMetadata(snapshot.heading, route.split("/")[3], snapshot.careerOverview);
    assert.equal(snapshot.title, expected.title, route);
    assert.equal(snapshot.description, expected.description, route);
    assert.equal((html.match(/<meta name="description"/g) || []).length, 1, route);
    assert.equal((html.match(/<title>/g) || []).length, 1, route);
    assert(!html.includes("undefined Stats"), route);
  }
  if (html.includes("data-archive-preview")) {
    assert.equal((html.match(/<h1\b/g) || []).length, 1, route);
    const snapshot = JSON.parse(html.match(/id="archive-snapshot">(.+?)<\/script>/)[1]);
    assert.equal(normalize(snapshot.path), route);
  }
}
const index = {};
for (const file of readdirSync(path.join(root, "archive-links"))) {
  const bucket = JSON.parse(read("archive-links/" + file));
  for (const route of Object.keys(bucket)) assert.equal(archiveBucket(route) + ".json", file);
  Object.assign(index, bucket);
}
for (const [route, groups] of Object.entries(index)) {
  for (const [href, label] of Object.values(groups).flat()) {
    assert(label && pages.has(normalize(href)), route + " -> " + href);
    assert(pages.get(normalize(route)).has(normalize(href)), route + " missing " + href);
  }
}
for (const {route, redirect} of JSON.parse(read("staticwebapp.config.json")).routes) {
  if (!redirect?.startsWith("/rider/")) continue;
  const html = read(redirect.slice(1) + "/index.html");
  const snapshot = JSON.parse(html.match(/id="rider-profile-snapshot">(.+?)<\/script>/)[1]);
  assert.equal(snapshot.path, redirect);
  assert.equal(snapshot.riderId, route.split("/")[2]);
  assert(html.includes("<table") || snapshot.detail?.emptyMessage, redirect);
}
const seen = new Set(["/"]);
for (const route of seen) {
  for (const target of pages.get(route) || []) seen.add(target);
}
const missing = [...pages.keys()].filter(route => !seen.has(route));
assert.deepEqual(missing, [], "Unreachable pages: " + missing.slice(0, 8).join(", "));
assert(!read("spa-shell.html").includes("archive-snapshot"));
console.log(pages.size, "generated pages reachable from home,", seen.size, "total paths discovered");
