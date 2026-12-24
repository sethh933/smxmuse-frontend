const sportNames = { sx: "Supercross", mx: "Motocross", smx: "SMX", wmx: "WMX" };

// Build both directions from actual published paths. Do not guess race slugs or classes.
export function buildArchiveLinks(pages) {
  const links = {};
  function add(from, group, to, label) {
    if (!pages.has(from) || !pages.has(to) || from === to) return;
    const groups = links[from] ??= {};
    const entries = groups[group] ??= [];
    if (!entries.some(([href]) => href === to)) entries.push([to, label]);
  }
  const countries = new Map();
  const tracks = new Map();
  for (const page of pages.values()) {
    const [, family, code] = page.path.split("/");
    if (family === "riders" && code) {
      countries.set(page.heading, page.path);
      // The real Countries tab has the country links. Its API combines UK nations.
      if (["England", "Scotland", "Wales"].includes(page.heading)) {
        add("/riders/United%20Kingdom", "United Kingdom", page.path, page.heading);
      }
      add(page.path, "Directory", "/riders", "All riders");
    }
    if (family === "track") {
      const key = code.toLowerCase() + "/" + page.heading;
      // Ambiguous venue names still appear in the full track directory.
      tracks.set(key, tracks.has(key) ? null : page.path);
      add("/results", sportNames[code.toLowerCase()] + " tracks", page.path, page.heading);
    }
  }
  for (const page of pages.values()) {
    const {path, heading} = page;
    const [, family, code, year] = path.split("/");
    if (family === "rider" && !year && !page.directoryOnly) {
      const country = countries.get(page.jsonLd?.nationality);
      add(country || "/riders", "Rider profiles", path, heading);
    }
    if (family === "season") {
      const results = "/results/" + code + "/" + year;
      add(pages.has(results) ? results : "/results", "Season standings", path, heading);
      add(path, "Schedule", results, year + " " + sportNames[code] + " results");
    }
    if (family !== "results" || !year) continue;

    add(path, "Archive", "/results", "All seasons");
    for (const race of page.schedule || []) {
      const track = tracks.get(code + "/" + race.track);
      add(race.href, "Season", path, year + " " + sportNames[code] + " results");
      if (track) {
        add(path, "Track history", track, race.track);
        add(race.href, "Track history", track, race.track);
        add(track, "Race results", path, year + " " + sportNames[code]);
      }
    }
  }
  for (const groups of Object.values(links)) {
    if (groups["Rider profiles"]?.length > 100) {
      const profiles = groups["Rider profiles"];
      delete groups["Rider profiles"];
      const byLetter = new Map();
      for (const entry of profiles) {
        const letter = entry[1].trim().split(/\s+/).at(-1)[0].toUpperCase();
        if (!byLetter.has(letter)) byLetter.set(letter, []);
        byLetter.get(letter).push(entry);
      }
      for (const letter of [...byLetter.keys()].sort()) {
        groups["Rider profiles · " + letter] = byLetter.get(letter);
      }
    }
    for (const entries of Object.values(groups)) {
      entries.sort(([,a], [,b]) => /^\d{4}/.test(a) && /^\d{4}/.test(b)
        ? b.localeCompare(a, "en") : a.localeCompare(b, "en"));
    }
  }
  for (const [code, name] of Object.entries(sportNames)) {
    const latest = [...pages.keys()].filter(path => path.startsWith("/results/" + code + "/")).sort().at(-1);
    if (latest) add("/", "Latest seasons", latest, latest.split("/").at(-1) + " " + name);
  }
  return links;
}
