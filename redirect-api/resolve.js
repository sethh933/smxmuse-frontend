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
