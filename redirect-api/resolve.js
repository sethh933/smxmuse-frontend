export function legacyResponse(request, { destinations, shell }) {
  const original = request.headers.get("x-ms-original-url") || request.url;
  const url = URL.parse(original, "https://smxmuse.com");
  const path = url?.pathname.replace(/(?:\/index\.html|\/)$/, "");
  const section = path?.match(/^\/rider\/[^/]+(\/(?:results|points))$/)?.[1] || "";
  const target = path && destinations[path.slice(0, path.length - section.length)];
  if (typeof target === "string" && target.startsWith("/") && !target.startsWith("//") && target + section !== path) {
    return { status: 301, headers: { Location: target + section + url.search } };
  }
  // Keep unknown IDs and other unmatched addresses on the existing SPA fallback.
  return { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    body: request.method === "HEAD" ? undefined : shell };
}

// A build-time miss alone cannot distinguish a new record from a bad link.
export async function resolveRequest(request, archive, lookup = fetch) {
  const response = legacyResponse(request, archive);
  if (response.status !== 200) return response;
  const original = request.headers.get("x-ms-original-url") || request.url;
  const path = URL.parse(original, "https://smxmuse.com")?.pathname;
  const match = path?.match(/^\/(race|rider)\/(?:[^/]+-)?(\d+)(?:\/(?:points|results))?(?:\/index\.html|\/)?$/);
  if (!match) return response;
  const [, kind, id] = match;
  try {
    const check = await lookup(archive.apiBase + "/seo/record/" + kind + "/" + id,
      { signal: AbortSignal.timeout(4000) });
    if (check.ok) {
      const { exists } = await check.json();
      if (exists === true) return response;
      if (exists === false) return { ...response, status: 404,
        headers: { ...response.headers, "X-Robots-Tag": "noindex" } };
    }
  } catch { /* An outage must never retire a valid URL. */ }
  return { ...response, status: 503, headers: { ...response.headers, "Retry-After": "60" } };
}
