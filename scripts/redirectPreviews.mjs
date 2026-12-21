import { riderRequest } from "../src/riderRequest.js";
import { buildRiderPath } from "../src/seo.js";

// Keep the small, explicitly configured set of permanent redirects independent
// of changes to the API's career and recent-activity ranking cutoffs.
export async function addRedirectPreviews(pages, routes, apiBase) {
  const byPath = new Map(pages.map(page => [page.path, page]));
  const racePaths = new Map();
  for (const page of pages) {
    for (const race of page.schedule || []) racePaths.set(Number(race.raceId), race.href);
  }
  for (const {route, redirect} of routes) {
    const id = route.match(/^\/rider\/(\d+)\/index\.html$/)?.[1];
    if (!id || !redirect?.startsWith("/rider/")) continue;
    const base = apiBase + "/rider/" + id;
    const {rider, results} = await riderRequest(base + "/race-results");
    const name = rider?.full_name?.trim();
    if (!name || buildRiderPath(id, name) !== redirect || !Array.isArray(results)) {
      throw new Error("Invalid rider redirect identity: " + redirect);
    }
    if (!byPath.has(redirect)) {
      const {profileSeo, careerOverview} = await riderRequest(base + "/profile?sport=SX");
      if (profileSeo?.path !== redirect || !Array.isArray(careerOverview)) {
        throw new Error("Invalid profile snapshot: " + redirect);
      }
      byPath.set(redirect, {...profileSeo, heading: name, image: rider.image_url, type: "profile", careerOverview});
    }
    const points = await riderRequest(base + "/points");
    if (!Array.isArray(points)) throw new Error("Invalid standings: " + redirect);
    for (const suffix of ["results", "points"]) {
      const path = redirect + "/" + suffix;
      const isResults = suffix === "results";
      const title = name + (isResults ? " Career Results" : " Points Standings History");
      const page = byPath.get(path) || {
        path, heading: name, title, type: "profile", image: rider.image_url,
        description: isResults ? "Browse race-by-race finishes, classes and tracks for " + name + "."
          : "Explore championship finishes and season points by class for " + name + ".",
      };
      if (page.heading !== name) throw new Error("Mismatched rider detail page: " + path);
      page.detail = isResults ? {
        caption: "Recent race results",
        columns: ["Date", "Track", "Class", "Finish"],
        rows: results.slice(0, 10).map(row => ({
          cells: [row.RaceDate, row.TrackName, row.Class, row.Result],
          href: racePaths.get(Number(row.RaceID)),
        })),
      } : {
        caption: "Championship standings",
        columns: ["Year", "Class", "Finish", "Points"],
        rows: points.map(row => ({cells: [row.Year, row.Class, row.Result, row.Points]})),
      };
      if (isResults && !byPath.get(redirect).careerOverview?.length) {
        byPath.get(redirect).detail = page.detail;
      }
      if (!isResults && !points.length) {
        page.detail.emptyMessage = "No championship points history is recorded for " + name + ".";
      }
      byPath.set(path, page);
    }
  }
  return [...byPath.values()];
}
