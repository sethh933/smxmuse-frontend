import { archiveBucket } from "./archiveBucket";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./archive.css";

import { snapshot } from "./archiveSnapshot";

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
      return <div className={resultsOnly ? "race-initial-results" : undefined} ref={node => {
        if (!node || node.firstChild) return;
        for (const source of nodes) {
          const clone = source.cloneNode(true);
          node.append(clone);
        }
      }} />;
    }
  }
  return resultsOnly ? children : <div aria-busy="true">{children}</div>;
}

export default function ArchiveNavigation({initialGroups}) {
  const path = routeKey(useLocation().pathname);
  const [index, setIndex] = useState(null);
  const direct = path === snapshot?.path;
  const bucket = archiveBucket(path);
  const eligible = path === "/" || (!path.startsWith("/riders/letter/") && /^\/(?:results|riders|track|season)(?:\/|$)/.test(path));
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
  if (!groups || path.startsWith("/race/")) return null;
  const entries = Object.entries(groups);
  const size = entries.reduce((sum, [, links]) => sum + links.length, 0);
  const directory = path === "/results" || path.startsWith("/riders/") || size > 12;
  const heading = path === "/results" ? "Browse by track"
    : path.startsWith("/riders/") ? "Rider directory"
    : path.startsWith("/track/") ? "Past seasons" : "Related results";
  const links = entries.map(([title, items]) => {
    const buttons = <div className="archive-buttons">
      {items.map(([href, label]) => <Link key={href} to={href}>{label}</Link>)}
    </div>;
    if (items.length > 12 || path === "/results") {
      return <details className="archive-group" key={title}>
        <summary>{title}<span>{items.length}</span></summary>
        {buttons}
      </details>;
    }
    return <div className="archive-row" key={title}>
      <span className="archive-kicker">{title}</span>
      {buttons}
    </div>;
  });
  return (
    <nav key={path} className="archive-links" aria-label="Explore the archive">
      {directory ? <details className="archive-collection">
        <summary>{heading}</summary>
        <div className="archive-sections">{links}</div>
      </details> : links}
    </nav>
  );
}
