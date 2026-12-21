import { archiveBucket } from "./archiveBucket";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./archive.css";

const initial = typeof document === "undefined" ? null : document.querySelector("#archive-snapshot");
const snapshot = initial && JSON.parse(initial.textContent);
const preview = typeof document === "undefined" ? null : document.querySelector("[data-archive-preview]");
const requests = new Map();

function routeKey(pathname) {
  return pathname.replace(/\/$/, "") || "/";
}

// Keep the original preview while data loads, but never reuse it on another route.
export function ArchiveLoading({children, resultsOnly = false, raceClass}) {
  const {pathname} = useLocation();
  if (preview && routeKey(pathname) === snapshot?.path) {
    const nodes = resultsOnly
      ? [...preview.querySelectorAll("[data-result-class]")].filter(section =>
          !raceClass || section.dataset.resultClass === String(raceClass))
      : [preview];
    if (nodes.length) {
      return <div className={resultsOnly ? "archive-preview" : undefined} ref={node => {
        if (!node || node.firstChild) return;
        for (const source of nodes) {
          const clone = source.cloneNode(true);
          // The live site header has already mounted.
          clone.querySelector('nav[aria-label="Main"]')?.remove();
          node.append(clone);
        }
      }} />;
    }
  }
  return children;
}

export default function ArchiveNavigation({initialGroups}) {
  const path = routeKey(useLocation().pathname);
  const [index, setIndex] = useState(null);
  const direct = path === snapshot?.path;
  const bucket = archiveBucket(path);
  const eligible = path === "/" || /^\/(?:results|riders|track|season|race)(?:\/|$)/.test(path);
  useEffect(() => {
    if (direct || !eligible || index?.bucket === bucket) return;
    let active = true;
    if (!requests.has(bucket)) {
      requests.set(bucket, fetch(`/archive-links/${bucket}.json`).then(response => {
        if (!response.ok) throw new Error("Archive unavailable");
        return response.json();
      }));
    }
    requests.get(bucket).then(data => {
      if (active) setIndex({bucket, data});
    }).catch(() => { requests.delete(bucket); });
    return () => { active = false; };
  }, [bucket, direct, eligible, index]);

  const groups = initialGroups ?? (direct ? snapshot.groups : index?.data[path]);
  if (!groups) return null;
  return (
    <nav className="archive-links" aria-label="Explore the archive">
      {Object.entries(groups).map(([title, links]) => (
        <details key={path + title} open={links.length <= 12}>
          <summary>{title}</summary>
          <div>{links.map(([href, label]) => <Link key={href} to={href}>{label}</Link>)}</div>
        </details>
      ))}
    </nav>
  );
}
