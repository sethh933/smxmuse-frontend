// One formatter for build-time HTML, the loading state and live React pages.
// Only use the combined rows returned by career_overviews, never season totals.
export function riderMetadata(fullName, section = "", overview = []) {
  const name = fullName.trim();
  if (section === "results") return {
    title: `${name} Race Results & History`,
    description: `Browse ${name}’s race results by track, date and class, including finishes, bike brands and qualifying results where available.`,
  };
  if (section === "points") return {
    title: `${name} Points Standings & Championship History`,
    description: `Explore ${name}’s championship standings by season and class, including final positions and points where available.`,
  };
  const rows = (overview || []).filter(row => row.starts > 0 && row.label);
  if (!rows.length) return {
    title: `${name} Stats & Racing History`,
    description: `Explore ${name}’s rider profile, racing history and available career statistics on smxmuse.`,
  };
  const sports = rows.slice(0, 2).map(row => row.label).join(" & ");
  const totals = rows.slice(0, 2).map(row => {
    const starts = row.starts === 1 ? "start" : "starts";
    const wins = row.wins == null ? "" : `${row.wins} ${row.wins === 1 ? "win" : "wins"} in `;
    return `${row.label}: ${wins}${row.starts} ${starts}`;
  });
  return {
    title: `${name} Stats – ${sports}`,
    description: `${name} career stats. ${totals.join(". ")}. See podiums, average finishes and race results.`,
  };
}
