import { useEffect, useSyncExternalStore } from "react";
import { apiUrl } from "./api";
import { groupDirectory, letterFile, unpackLetter } from "./riderDirectory";

const listeners = new Set();
let state = { letters: [], groups: {}, countries: [], featured: [], riderCount: null };
const pending = new Map();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function read() { return state; }
function update(data) {
  state = {...state, ...data};
  listeners.forEach(listener => listener());
}

export function initialDirectory(data) {
  if (!data.letters?.length || !data.built) throw new Error("Incomplete directory");
  const {first, ...directory} = data;
  return {...directory, groups: {[data.letter || data.letters[0]]: unpackLetter(first)}};
}

function initialize(data) {
  update(initialDirectory(data));
}

const inline = typeof document !== "undefined" && document.getElementById("rider-directory");
if (inline) {
  try { initialize(JSON.parse(inline.textContent)); } catch { /* try the standalone file */ }
}

async function get(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error("Directory request failed: " + response.status);
  return response.json();
}

function once(key, load) {
  if (!pending.has(key)) pending.set(key, load().finally(() => pending.delete(key)));
  return pending.get(key);
}

// Local dev, older deployments or an unavailable snapshot can use the live API.
// Independent requests let the list appear even if featured riders are slow.
function refresh() {
  return once("live", async () => {
    const results = await Promise.allSettled([
      get(apiUrl("/api/riders/index")).then(index => {
        const groups = groupDirectory(index.riders);
        update({groups, letters: Object.keys(groups).sort(), riderCount: index.riderCount,
          built: Date.now(), error: false});
      }),
      get(apiUrl("/countries")).then(countries => update({countries})),
      get(apiUrl("/api/riders/featured")).then(featured => update({featured})),
    ]);
    if (results[0].status === "rejected") update({error: true});
  });
}

export function prepareDirectory() {
  if (state.built) {
    if (Date.now() - state.built > 86400000) return refresh();
    return;
  }
  return once("initial", async () => {
    try {
      initialize(await get("/rider-directory/index.json"));
      if (Date.now() - state.built > 86400000) await refresh();
    } catch { await refresh(); }
  });
}

export function prepareLetter(letter) {
  if (!state.letters.includes(letter) || state.groups[letter]) return;
  const built = state.built;
  return once(letter, async () => {
    try {
      const data = await get("/rider-directory/" + letterFile(letter));
      if (built !== state.built) return;
      if (data.built !== built || data.letter !== letter) throw new Error("Directory changed");
      update({groups: {...state.groups, [letter]: unpackLetter(data)}});
    } catch { await refresh(); }
  });
}

export function useRiderDirectory(requestedLetter, view, initial) {
  const directory = useSyncExternalStore(subscribe, read, () => initial ?? state);
  const selectedLetter = directory.letters.includes(requestedLetter)
    ? requestedLetter : directory.letters[0];
  useEffect(() => { prepareDirectory(); }, []);
  useEffect(() => {
    if (view === "lastname" && selectedLetter) prepareLetter(selectedLetter);
  }, [selectedLetter, view]);
  return {...directory, selectedLetter, retry: refresh};
}
