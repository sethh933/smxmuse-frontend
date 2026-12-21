import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Routes, Route, Link } from "react-router-dom";
import Navbar from "../src/Navbar.jsx";
import LandingPage from "../src/LandingPage.jsx";
import ArchiveNavigation from "../src/ArchiveNavigation.jsx";
import ResultsHome from "../src/ResultsHome.jsx";
import ResultsYear from "../src/ResultsYear.jsx";
import SeasonDashboard from "../src/SeasonDashboard.jsx";
import AboutPage from "../src/AboutPage.jsx";
import { LeaderboardsPage } from "../src/App.jsx";
import RiderComparison from "../src/RiderComparison.jsx";
import CountriesPage from "../src/CountriesPage.jsx";
import { initialDirectory } from "../src/useRiderDirectory.js";
import RiderProfileLoading from "../src/RiderProfileLoading.jsx";
import { NotesIndexPage, NotePostPage } from "../src/NotesPage.jsx";

// API-backed pages retain these sections while the interactive tables load.
function Race({page}) {
  return (
    <div className="race-page" style={{padding: 20}} data-archive-preview="">
      <section className="race-hero">
        <div className="race-hero-copy">
          <p className="race-hero-kicker">{page.jsonLd?.sport} Results</p>
          <h1 className="race-title">{page.heading}</h1>
          <div className="race-meta">{page.jsonLd?.startDate}</div>
        </div>
      </section>
      <div className="race-initial-results">
        {page.resultSections?.map(section => (
          <section key={section.heading} data-result-class={section.heading.split(" ")[0]}>
            <h2 className="section-header">{section.heading}</h2>
            <table>
              <thead><tr><th>Position</th><th>Rider</th><th>Brand</th>
                {section.showMotos && <><th>Moto 1</th><th>Moto 2</th></>}
              </tr></thead>
              <tbody>{section.rows.map((row, index) => (
                <tr key={index}>
                  <td>{row.position}</td><td><Link to={row.riderHref}>{row.rider}</Link></td><td>{row.brand}</td>
                  {section.showMotos && <><td>{row.moto1}</td><td>{row.moto2}</td></>}
                </tr>
              ))}</tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}

function content(page, snapshot) {
  const path = page.path;
  if (path === "/") return <LandingPage initialPosts={snapshot.recent} />;
  if (path === "/about") return <AboutPage />;
  if (path === "/compare") return <RiderComparison />;
  if (path === "/leaderboards") return <LeaderboardsPage />;
  if (path === "/news") return <NotesIndexPage initialPosts={snapshot.posts} />;
  if (path.startsWith("/news/")) return <RoutePage pattern="/news/:slug"><NotePostPage initialPost={snapshot.post} /></RoutePage>;
  if (path === "/results") return <ResultsHome initialYears={snapshot.years} />;
  if (path.startsWith("/results/")) return <RoutePage pattern="/results/:sport/:year"><ResultsYear initialSchedule={snapshot.schedule} /></RoutePage>;
  if (path.startsWith("/season/")) return <RoutePage pattern="/season/:sport/:year/:classId"><SeasonDashboard /></RoutePage>;
  if (path.startsWith("/race/")) return <Race page={page} />;
  if (path.startsWith("/rider/")) return <RiderProfileLoading initialSnapshot={snapshot} riderId={snapshot.riderId} suffix={path.split("/")[3]} />;
  if (path === "/riders") return <CountriesPage initial={page.directory ? initialDirectory(JSON.parse(page.directory)) : {countries: page.countries, letters: [], groups: {}, featured: []}} />;
  if (path.startsWith("/riders/")) return (
    <div className="page-container" data-archive-preview="">
      <div className="country-header"><div className="country-header-text">
        <h1>{page.heading}</h1><div className="rider-count">{page.body}</div>
      </div></div>
    </div>
  );
  if (path.startsWith("/track/")) return (
    <div className="track-profile-page" data-archive-preview="">
      <section className="track-profile-hero"><h1>{page.heading}</h1>
        <p className="track-profile-location">{page.body}</p>
      </section>
    </div>
  );
  throw new Error("No initial layout for " + path);
}

function RoutePage({pattern, children}) {
  return <Routes><Route path={pattern} element={children} /></Routes>;
}

export function renderPublic(page, snapshot, groups) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[page.path]}>
      <div className="app-wrapper" data-initial-layout="">
        <Navbar />
        <div className="page-container">
          {content(page, snapshot)}
          <ArchiveNavigation initialGroups={groups} />
        </div>
      </div>
    </MemoryRouter>
  );
}
