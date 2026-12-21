const initial = typeof document === "undefined" ? null : document.querySelector("#archive-snapshot");
export const snapshot = initial && JSON.parse(initial.textContent);

export function initialArchive(path) {
  return snapshot?.path === path ? snapshot : null;
}
