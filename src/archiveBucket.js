// Keep the large rider directory separate from race and schedule navigation.
// Route-based buckets keep the file count bounded as the archive grows.
export function archiveBucket(path) {
  if (path === "/riders/United%20States") return "usa";
  const family = path.split("/")[1];
  if (family === "riders") return "countries";
  if (family !== "race" && family !== "track") return "seasons";
  const id = Number(path.match(/(\d+)$/)?.[1] || 0);
  return family + "-" + (id % 16);
}
