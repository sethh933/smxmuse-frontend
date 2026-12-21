import { apiUrl } from "./api";

export const sessionPath = "/api/admin/session";

export async function adminFetch(path, options = {}) {
  const response = await fetch(apiUrl(path), {
    ...options,
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    headers: { ...options.headers, "X-News-Admin": "1" }
  });
  if (response.status === 401 && path !== sessionPath) {
    window.dispatchEvent(new Event("news-session-expired"));
  }
  return response;
}
