import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildRiderPath, parseSportParam, slugify } from "../src/seo.js";

export async function buildLegacyUrls(root, pages, riders, apiBase) {
  const file = path.join(root, "staticwebapp.config.json");
  const config = JSON.parse(await readFile(file, "utf8"));
  const destinations = {};
  const aliases = new Map();
  for (const [id, rider] of riders) {
    const target = buildRiderPath(id, rider.FullName);
    if (!/^\/rider\/[a-z0-9-]+-\d+$/.test(target)) continue;
    destinations["/rider/" + id] = target;
    const old = slugify(rider.FullName);
    if (old) aliases.set("/rider/" + old + "-" + id, target);
  }
  if (!riders.size) {
    // The directory can fall back to live data. Recover its canonical URLs separately.
    const response = await fetch(apiBase + "/sitemap.xml", {signal: AbortSignal.timeout(60000)});
    if (!response.ok) throw new Error("Cannot recover legacy rider URLs from sitemap");
    const sitemap = await response.text();
    for (const [, target, id] of sitemap.matchAll(/<loc>https:\/\/smxmuse\.com(\/rider\/[a-z0-9-]+-(\d+))<\/loc>/g)) {
      destinations["/rider/" + id] = target;
    }
  }
  for (const page of pages.values()) {
    const track = page.path.match(/^\/track\/(SX|MX|SMX|WMX)\/[a-z0-9-]+-(\d+)$/);
    if (track) {
      destinations['/track/' + track[1] + '/' + track[2]] = page.path;
      destinations['/track/' + parseSportParam(track[1]) + '/' + track[2]] = page.path;
    }
    for (const race of page.schedule || []) {
      if (!/^\/race\/[a-z0-9-]+-\d+$/.test(race.href) || !race.href.endsWith("-" + race.raceId)) continue;
      destinations["/race/" + race.raceId] = race.href;
      const old = slugify(race.track);
      const year = race.href.match(/-(\d{4})-\d+$/)?.[1];
      if (year && old) aliases.set("/race/" + old + "-" + year + "-" + race.raceId, race.href);
    }
  }

  // Keep the static rules first. Use compact prefix rules for numeric URLs only.
  const prefixes = ["/race/", "/rider/", ...["SX","MX","SMX","WMX"].map(code => "/track/" + code + "/")];
  const patterns = prefixes.flatMap(prefix => Array.from({length: 10}, (_, i) => prefix + i));
  for (const id of [1,2,3,4]) patterns.push("/track/" + id + "/");
  const targets = new Set(Object.values(destinations));
  for (const prefix of patterns) {
    if ([...targets].some(target => target.startsWith(prefix))) continue;
    config.routes.push({route: prefix + "*", rewrite: "/api/legacy", methods: ["GET", "HEAD"]});
  }
  // Historical stadium names often differ from the current SX city slug.
  // Only use a prefix when it cannot intercept any current URL.
  const legacyPrefixes = new Set();
  const currentPrefixes = new Set();
  for (const target of targets) {
    if (!target.startsWith("/race/")) continue;
    for (let i = 6; i <= target.length; i++) currentPrefixes.add(target.slice(0, i));
  }
  for (const [alias, target] of aliases) {
    if (alias === target || targets.has(alias)) continue;
    destinations[alias] = target;
    // Include just enough of the year to distinguish same-venue canonical races.
    let prefix = alias.replace(/-\d{4}-\d+$/, "-");
    while (currentPrefixes.has(prefix) && prefix.length < alias.length) {
      prefix = alias.slice(0, prefix.length + 1);
    }
    if (!currentPrefixes.has(prefix) && ![...targets].some(current => current.startsWith(prefix))) {
      legacyPrefixes.add(prefix);
    }
  }
  config.platform = { ...config.platform, apiRuntime: "node:22" };
  for (const prefix of [...legacyPrefixes].sort((a,b) => a.length - b.length)) {
    config.routes.push({ route: prefix + "*", rewrite: "/api/legacy", methods: ["GET","HEAD"] });
  }
  const keys = Object.keys(destinations);
  for (const [pattern, minimum] of [[/^\/rider\/\d+$/, 6000], [/^\/race\/\d+$/, 1600], [/^\/track\/\d\//, 180]]) {
    if (keys.filter(key => pattern.test(key)).length < minimum) throw new Error("Incomplete URL lookup for " + pattern);
  }
  const json = JSON.stringify(config);
  if (Buffer.byteLength(json) >= 20000) throw new Error("Redirect config exceeds deployment budget");
  const shell = await readFile(path.join(root, "spa-shell.html"), "utf8");
  await writeFile(new URL("../redirect-api/generated.json", import.meta.url), JSON.stringify({destinations, shell, apiBase}));
  await writeFile(file, json);
  console.log("Legacy URL entries:", Object.keys(destinations).length, "config bytes:", Buffer.byteLength(json));
}
