import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { groupDirectory, letterFile, packLetter } from "../src/riderDirectory.js";

export async function buildRiderDirectory(root, apiBase, riders) {
  async function get(route) {
    const response = await fetch(apiBase + route, {signal: AbortSignal.timeout(45000)});
    if (!response.ok) throw new Error(route + " returned " + response.status);
    return response.json();
  }
  const [index, countries, featured] = await Promise.all([
    get("/api/riders/index"), get("/countries"), get("/api/riders/featured")
  ]);
  if (!index.riders?.length || index.riderCount !== index.riders.length ||
      !Array.isArray(countries) || !Array.isArray(featured)) {
    throw new Error("Incomplete rider directory");
  }
  for (const rider of index.riders) riders.set(String(rider.RiderID), rider);
  const groups = groupDirectory(index.riders);
  const letters = Object.keys(groups).sort();
  const directory = path.join(root, "rider-directory");
  await mkdir(directory, {recursive: true});
  const built = Date.now();
  const initial = {
    built, letters, countries, featured, riderCount: index.riderCount,
    first: packLetter(groups[letters[0]]),
  };
  for (const letter of letters.slice(1)) {
    await writeFile(path.join(directory, letterFile(letter)), JSON.stringify({
      built, letter, ...packLetter(groups[letter])
    }));
  }
  const json = JSON.stringify(initial);
  await writeFile(path.join(directory, "index.json"), json);
  console.log(`Rider directory: ${index.riderCount} riders, ${letters.length} groups, ${Buffer.byteLength(json)} initial bytes.`);
  return json.replaceAll("<", "\\u003c");
}
