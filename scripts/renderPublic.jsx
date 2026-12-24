import { BrandMark, CountryFlag, ResultRider } from "../src/ResultIdentity.jsx";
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
function Race({page, groups, riders}) {
  return (
    <div className="race-page" style={{padding: 20}} data-archive-preview="">
      <section className="race-hero">
        <div className="race-hero-copy">
          <p className="race-hero-kicker">{page.jsonLd?.sport} Results</p>
          <h1 className="race-title">{page.heading}</h1>
          <div className="race-meta">{page.jsonLd?.startDate}</div>
        </div>
      </section>
      <nav className="race-quick-links" aria-label="Race result sections">
        {Object.entries(groups ?? {}).map(([title, links]) => links.map(([href, label]) =>
          <Link key={href} to={href}>{title === "Season" ? "Season Results" : label}</Link>))}
      </nav>
      <div className="race-initial-results">
        {page.resultSections?.map(section => (
          <section key={section.heading} data-result-class={section.heading.split(" ")[0]}>
            <h3 className="class-header">{section.heading}</h3>
            <div className="rider-table-wrapper">
              <table className="rider-stats result-identity-table">
                <thead><tr><th className="pos">Pos</th><th className="rider">Rider</th>
                  <th className="result-country-col">Country</th><th className="result-brand-col">Brand</th>
                  {section.showMotos && <><th>Moto 1</th><th>Moto 2</th></>}
                </tr></thead>
                <tbody>{section.rows.map((row, index) => {
                  const id = row.riderHref.match(/(\d+)$/)?.[1];
                  const rider = riders.get(id);
                  return <tr key={index}>
                    <td className="pos">{row.position}</td>
                    <td className="rider"><ResultRider riderId={id} name={row.rider} imageUrl={rider?.ImageURL}
                      country={rider?.Country} brand={row.brand} /></td>
                    <td className="result-country-col"><CountryFlag country={rider?.Country} /></td>
                    <td className="result-brand-col"><BrandMark brand={row.brand} /></td>
                    {section.showMotos && <><td>{row.moto1}</td><td>{row.moto2}</td></>}
                  </tr>;
                })}</tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function content(page, snapshot, groups, riders) {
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
  if (path.startsWith("/race/")) return <Race page={page} groups={groups} riders={riders} />;
  if (path.startsWith("/rider/")) return <RiderProfileLoading initialSnapshot={snapshot} riderId={snapshot.riderId} suffix={path.split("/")[3]} />;
  if (path === "/riders" || page.letter) return <CountriesPage initial={page.directory ? initialDirectory(JSON.parse(page.directory)) : {countries: page.countries, letters: [], groups: {}, featured: []}} />;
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

export function PublicPage({page, snapshot, groups, riders}) {
  return (
    <MemoryRouter initialEntries={[page.path]}>
      <div className="app-wrapper" data-initial-layout="">
        <Navbar />
        <div className="page-container">
          {content(page, snapshot, groups, riders)}
          <ArchiveNavigation initialGroups={groups} />
        </div>
      </div>
    </MemoryRouter>
  );
}
