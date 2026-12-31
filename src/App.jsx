import useArchiveUrl from "./useArchiveUrl";
import ArchiveNavigation, { ArchiveLoading } from "./ArchiveNavigation";
import AdminSession, { AdminDashboard } from "./AdminSession";
import { RaceSectionProvider } from "./RaceSectionAvailability";
import { useRaceSections } from "./raceSections";
import './App.css';
import { Fragment, useCallback, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useParams, Navigate } from "react-router-dom";
import SeasonDashboard from "./SeasonDashboard";
import Leaderboard1 from './Leaderboard1';
import Leaderboard2 from './Leaderboard2';
import Leaderboard3 from './Leaderboard3';
import Leaderboard4 from './Leaderboard4';
import RiderProfile from "./RiderProfile";
import MainEventSection from "./MainEventSection";
import TripleCrownMainsSection from "./TripleCrownMainsSection";
import HeatRacesSection from "./HeatRacesSection";
import LCQSection from "./LCQSection";
import QualifyingSection from "./QualifyingSection";
import RiderResults from "./RiderResults";
import MXOverallsSection from "./MXOverallsSection";
import MXQualifyingSection from "./MXQualifyingSection";
import MXConsiSection from "./MXConsiSection";
import SMXMotoSection from "./SMXMotoSection";
import MXMotoSection from "./MXMotoSection";
import WMXMotoSection from "./WMXMotoSection";
import WMXQualifyingSection from "./WMXQualifyingSection";
import SMXWildcardSection from "./SMXWildcardSection";
import LegacyMXRaceSessions from "./LegacyMXRaceSessions";
import RiderComparison from "./RiderComparison";
import TrackProfile from "./TrackProfile";
import CountriesPage from './CountriesPage';
import CountryPage from './CountryPage';
import Navbar from "./Navbar";
import { Link } from "react-router-dom";
import ResultsHome from './ResultsHome';
import ResultsYear from "./ResultsYear";
import RiderPoints from "./RiderPoints";
import SeasonRedirect from "./SeasonRedirect";
import { useLocation } from "react-router-dom";
import LandingPage from "./LandingPage";
import AboutPage from "./AboutPage";
import { NotesAdminListPage, NotesAdminPreviewPage } from "./NotesAdminListPage";
import NotesAdminPage from "./NotesAdminPage";
import NewsletterAdmin from "./NewsletterAdmin";
import GeneralArticlePage from "./GeneralArticlePage";
import { NotePostPage, NotesIndexPage } from "./NotesPage";
import { apiUrl } from "./api";
import Seo from "./SiteSeo";
import { buildAbsoluteUrl, buildRacePath, buildTrackPath, parseRaceId, parseRiderId, parseTrackId } from "./seo";
import { formatCalendarDate } from "./dateUtils";
import NotFoundPage from "./NotFoundPage";

function formatWeatherNumber(value, options = {}) {
  if (value === null || value === undefined || value === "") return null;

  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return null;

  return numericValue.toLocaleString("en-US", {
    maximumFractionDigits: options.maximumFractionDigits ?? 1,
    minimumFractionDigits: options.minimumFractionDigits ?? 0
  });
}

function getWeatherType(conditions, precipitation) {
  const conditionText = (conditions || "").toLowerCase();
  const precipValue = Number(precipitation);

  if (conditionText.includes("snow")) return "snow";
  if (
    conditionText.includes("rain") ||
    conditionText.includes("storm") ||
    conditionText.includes("shower") ||
    (Number.isFinite(precipValue) && precipValue > 0)
  ) {
    return "rain";
  }
  if (conditionText.includes("overcast") || conditionText.includes("cloudy")) {
    return conditionText.includes("partial") ? "partly-cloudy" : "cloudy";
  }
  if (conditionText.includes("clear") || conditionText.includes("sun")) return "clear";

  return "default";
}

function WeatherIcon({ type }) {
  return (
    <span className={`weather-icon weather-icon-${type}`} aria-hidden="true">
      <span className="weather-icon-sun" />
      <span className="weather-icon-cloud" />
      <span className="weather-icon-drops">
        <span />
        <span />
        <span />
      </span>
    </span>
  );
}

function RaceWeatherWidget({ raceHeader }) {
  const high = formatWeatherNumber(raceHeader.TemperatureHigh);
  const low = formatWeatherNumber(raceHeader.TemperatureLow);
  const precipitation = formatWeatherNumber(raceHeader.Precipitation, {
    maximumFractionDigits: 2
  });
  const conditions = raceHeader.Conditions?.trim();
  const hasWeather = high || low || precipitation || conditions;
  const weatherType = getWeatherType(conditions, raceHeader.Precipitation);

  if (!hasWeather) {
    return null;
  }

  return (
    <aside className="race-weather-widget" aria-label="Race day weather">
      <div className="race-weather-summary">
        <WeatherIcon type={weatherType} />
        <div className="race-weather-copy">
          <span>Race Weather</span>
          <strong>{conditions || "Weather logged"}</strong>
        </div>
      </div>

      <div className="race-weather-metrics">
        {(high || low) && (
          <div className="race-weather-metric">
            <span>Temp</span>
            <strong>
              {high ? <>{high}&deg;</> : "--"}
              <small> / </small>
              {low ? <>{low}&deg;</> : "--"}
            </strong>
          </div>
        )}

        {precipitation && (
          <div className="race-weather-metric">
            <span>Precip</span>
            <strong>{precipitation} in</strong>
          </div>
        )}
      </div>
    </aside>
  );
}


export function LeaderboardsPage() {
  const [sport, setSport] = useState("supercross");
  const [classId, setClassId] = useState(1);
  const [selectedRider, setSelectedRider] = useState(null);

  return (
    <div className="leaderboards-page">
      <Seo
        title="All-Time Supercross, Motocross, SMX, and WMX Leaderboards"
        description="Browse all-time smxmuse leaderboards for wins, podiums, starts, and career milestones across Supercross, Motocross, SMX, and WMX."
        path="/leaderboards"
      />
      <section className="leaderboards-hero">
        <h1>All Time Leaderboards</h1>
        <p className="leaderboards-intro">
          Switch between disciplines and classes to compare the riders who sit at the top of the
          all-time stat categories.
        </p>

        <div className="leaderboards-toggle-stack">
          <div className="toggle-buttons leaderboards-toggle-buttons">
            <button
              onClick={() => {
                setSport("supercross");
                setClassId(1);
              }}
              className={sport === "supercross" ? "active" : ""}
            >
              SX
            </button>

            <button
              onClick={() => {
                setSport("motocross");
                setClassId(1);
              }}
              className={sport === "motocross" ? "active" : ""}
            >
              MX
            </button>

            <button
              onClick={() => {
                setSport("smx");
                setClassId(1);
              }}
              className={sport === "smx" ? "active" : ""}
            >
              SMX
            </button>

            <button
              onClick={() => {
                setSport("wmx");
                setClassId(4);
              }}
              className={sport === "wmx" ? "active" : ""}
            >
              WMX
            </button>
          </div>

          {sport !== "wmx" && (
          <div className="toggle-buttons leaderboards-toggle-buttons">
            <button
              onClick={() => setClassId(1)}
              className={classId === 1 ? "active" : ""}
            >
              450
            </button>

            <button
              onClick={() => setClassId(2)}
              className={classId === 2 ? "active" : ""}
            >
              250
            </button>

            {sport === "motocross" && (
              <button
                onClick={() => setClassId(3)}
                className={classId === 3 ? "active" : ""}
              >
                500
              </button>
            )}
          </div>
          )}
        </div>
      </section>

      <div className="grid-container leaderboards-grid">
        <Leaderboard1
          sport={sport}
          classId={classId}
          selectedRider={selectedRider}
          setSelectedRider={setSelectedRider}
        />
        <Leaderboard2
          sport={sport}
          classId={classId}
          selectedRider={selectedRider}
          setSelectedRider={setSelectedRider}
        />
        <Leaderboard3
          sport={sport}
          classId={classId}
          selectedRider={selectedRider}
          setSelectedRider={setSelectedRider}
        />
        <Leaderboard4
          sport={sport}
          classId={classId}
          selectedRider={selectedRider}
          setSelectedRider={setSelectedRider}
        />
      </div>
    </div>
  );
}

function RacePage() {
  const availableSections = useRaceSections();
  const sectionTarget = group => Object.values(availableSections).find(section => section.group === group)?.id;
  const { raceid: raceParam } = useParams();
  const raceid = parseRaceId(raceParam);
  const [raceHeader, setRaceHeader] = useState(null);
  const [headerError, setHeaderError] = useState(null);
  const [mainReady, setMainReady] = useState(false);
  const [mainEvent450, setMainEvent450] = useState([]);
  const [mainEvent250, setMainEvent250] = useState([]);
  const [tripleCrownMains, setTripleCrownMains] = useState(null);
  const [mxClasses, setMxClasses] = useState([]);
  const [loadedOverallClasses, setLoadedOverallClasses] = useState(() => new Set());
  const [raceNotes, setRaceNotes] = useState([]);

  // Fetch header (this determines SX vs MX)
  useEffect(() => {
    fetch(apiUrl(`/api/race-header?raceid=${raceid}`))
      .then(res => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then(data => {
        if (!data?.SportID) throw new Error("Missing header");
        setRaceHeader(data);
      })
      .catch(err => setHeaderError(err.message === "404" ? "missing" : "temporary"));
  }, [raceid]);

  useEffect(() => {
  if (!raceHeader || ![2, 3, 4].includes(raceHeader.SportID)) return;

  fetch(apiUrl(`/api/race/mx-classes?raceid=${raceid}&sport_id=${raceHeader.SportID}`))
    .then(res => res.json())
    .then(data => {
      const classes = data.map(c => c.ClassID);

      // optional sort
      const order = raceHeader.SportID === 3 ? { 1: 1, 2: 2, 3: 3 } : { 1: 1, 3: 2, 2: 3, 4: 4 };

classes.sort((a, b) => order[a] - order[b]);

      setMxClasses(classes);
    })
    .catch(err => console.error(err));
}, [raceHeader, raceid]);

  // RacePageRouteWrapper remounts this page and its section state for each race ID.

  useEffect(() => {
    let cancelled = false;

    fetch(apiUrl(`/api/notes?race_id=${raceid}`))
      .then(res => {
        if (!res.ok) {
          throw new Error(`Race notes request failed with ${res.status}`);
        }

        return res.json();
      })
      .then(data => {
        if (!cancelled) {
          setRaceNotes(Array.isArray(data) ? data : []);
        }
      })
      .catch(err => {
        console.error(err);

        if (!cancelled) {
          setRaceNotes([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [raceid]);

  const handleOverallLoaded = useCallback((classId) => {
    setLoadedOverallClasses((previous) => {
      const next = new Set(previous);
      next.add(classId);
      return next;
    });
  }, []);

  // Fetch SX main event ONLY if SX
  useEffect(() => {
    if (!raceHeader || raceHeader.SportID !== 1) return;

    fetch(apiUrl(`/api/race/main-event?raceid=${raceid}`))
      .then(res => {
        if (!res.ok) throw new Error("Main event request failed");
        return res.json();
      })
      .then(data => {
        setMainReady(true);
        setMainEvent450(data.class450 || []);
        setMainEvent250(data.class250 || []);
      })
      .catch(err => console.error(err));
  }, [raceHeader, raceid]);

  useEffect(() => {
    if (!raceHeader || raceHeader.SportID !== 1 || raceHeader.TripleCrownID !== 1) {
      return;
    }

    fetch(apiUrl(`/api/race/triple-crown-mains?raceid=${raceid}`))
      .then(res => res.json())
      .then(data => setTripleCrownMains(data))
      .catch(err => console.error(err));
  }, [raceHeader, raceid]);

  const racePath = raceHeader && buildRacePath(raceid, raceHeader.TrackName, raceHeader.Year, {
    sportId: raceHeader.SportID, city: raceHeader.City,
  });
  useArchiveUrl(raceHeader?.Year && (raceHeader.City || raceHeader.TrackName) ? racePath : null);
  if (headerError === "missing") return <>
    <Seo title="Race not found" path={"/race/" + raceParam} robots="noindex,follow" />
    <p role="alert">Race not found. <Link to="/results">Browse race results</Link></p>
  </>;
  if (headerError) return <>
    <ArchiveLoading />
    <p role="alert">Race data is temporarily unavailable. <button onClick={() => window.location.reload()}>Try again</button></p>
  </>;
  if (!raceHeader) return <ArchiveLoading><p>Loading...</p></ArchiveLoading>;

  const isSX = raceHeader.SportID === 1;
  const isSMX = raceHeader.SportID === 3;
  const isWMX = raceHeader.SportID === 4;
  const smxOverallsReady =
    !isSMX ||
    (mxClasses.length > 0 && mxClasses.every((classId) => loadedOverallClasses.has(classId)));
  const sportLabel = isSX ? "Supercross" : isSMX ? "SMX" : isWMX ? "WMX" : "Motocross";
  const venueTypeLabel = raceHeader.Indoors === 1 ? "Indoor" : "Open air";
  const raceDisplayName = raceHeader.RaceDisplayName || (isSX && raceHeader.City ? raceHeader.City : raceHeader.TrackName);
  const motocrossClassNames = [...mxClasses]
    .sort((a, b) => a - b)
    .map((classId) => ({ 1: "450", 2: "250", 3: "500" })[classId] || `Class ${classId}`);
  const motocrossClassSuffix = motocrossClassNames.length > 0
    ? ` - ${motocrossClassNames.join(" & ")}`
    : "";
  const raceSeoTitle = raceHeader.SportID === 2
    ? `${raceHeader.Year} ${raceDisplayName} Pro Motocross Results${motocrossClassSuffix}`
    : `${raceHeader.Year} ${raceDisplayName} ${sportLabel} Results`;
  const raceHeading = raceHeader.SportID === 2
    ? `${raceHeader.Year} ${raceDisplayName} Pro Motocross Results`
    : `${raceHeader.Year} ${raceDisplayName} ${sportLabel} Results`;
  const preRaceNote = raceNotes.find((note) => note.type === "preRace");
  const raceRecapNote = raceNotes.find((note) => note.type === "raceRecap");

  return (
    <div className="race-page" style={{ padding: 20 }}>
      <Seo
        title={raceSeoTitle}
        description={`View round ${raceHeader.Round} results, race data, and class breakdowns from ${raceDisplayName} in the ${raceHeader.Year} ${sportLabel} season.`}
        path={racePath}
        type="article"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "SportsEvent",
          name: `${raceHeader.Year} ${raceDisplayName} ${sportLabel}`,
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          sport: sportLabel,
          startDate: raceHeader.RaceDate,
          ...((raceHeader.City || raceHeader.State) && {
            location: {
              "@type": "Place",
              name: raceHeader.TrackName,
              address: {
                "@type": "PostalAddress",
                ...(raceHeader.City && { addressLocality: raceHeader.City }),
                ...(raceHeader.State && { addressRegion: raceHeader.State })
              }
            }
          }),
          url: buildAbsoluteUrl(racePath)
        }}
      />

      <section className="race-hero">
      <div className="race-hero-copy">
      <p className="race-hero-kicker">{sportLabel} Results</p>
      <h1 className="race-title">
        <Link to={buildTrackPath(raceHeader.SportID, raceHeader.TrackID, raceHeader.TrackName)}>
          {raceHeading}
        </Link>
      </h1>

      {isSX && <p className="race-venue-name">{raceHeader.TrackName}</p>}
      <div className="race-meta" aria-label="Race details">
        <span>Round {raceHeader.Round} of {raceHeader.MaxRound}</span>
        <span>{formatCalendarDate(raceHeader.RaceDate, {
          month: "long",
          day: "numeric",
          year: "numeric"
        })}</span>
        {raceHeader.City && <span>{raceHeader.City}</span>}
        {isSX && <span className="race-meta-venue">{venueTypeLabel}</span>}
        {`Round ${raceHeader.Round} of ${raceHeader.MaxRound} • ${raceHeader.Year}`}
      </div>
      </div>

      <RaceWeatherWidget raceHeader={raceHeader} />

      {(preRaceNote || raceRecapNote) && (
        <div className="race-notes-links" aria-label="Race notes">
          {preRaceNote && (
            <Link to={`/news/${preRaceNote.slug}`}>Pre-Race Notes</Link>
          )}
          {raceRecapNote && (
            <Link to={`/news/${raceRecapNote.slug}`}>Race Recap</Link>
          )}
        </div>
      )}
      </section>

      <nav className="race-quick-links" aria-label="Race result sections">
        {(isSX ? [1, 2].filter(id => (id === 1 ? mainEvent450 : mainEvent250)?.length) : mxClasses).filter(id => sectionTarget(`results-${id}`)).map(id => (
          <a key={id} href={`#${sectionTarget(`results-${id}`)}`}>{({1: "450", 2: "250", 3: "500", 4: "WMX"})[id] || id} Results</a>
        ))}
        {sectionTarget("heats") && <a href={`#${sectionTarget("heats")}`}>Heats &amp; LCQs</a>}
        {sectionTarget("motos") && <a href={`#${sectionTarget("motos")}`}>Motos</a>}
        {sectionTarget("qualifying") && <a href={`#${sectionTarget("qualifying")}`}>Qualifying</a>}
        <Link to={`/results/${({1: "sx", 2: "mx", 3: "smx", 4: "wmx"})[raceHeader.SportID]}/${raceHeader.Year}`}>Season Results</Link>
      </nav>
      {isSX ? (
        <>
          {/* SUPERcross */}
          {!mainReady && <ArchiveLoading resultsOnly>{null}</ArchiveLoading>}
          <MainEventSection
            class450={mainEvent450}
            class250={mainEvent250}
            raceId={raceid}
            raceCoastId={raceHeader.CoastID}
            raceYear={raceHeader.Year}
            sportId={raceHeader.SportID}
            tripleCrownId={raceHeader.TripleCrownID}
          />
          <HeatRacesSection classid={1} raceCoastId={raceHeader.CoastID} />
          <HeatRacesSection classid={2} raceCoastId={raceHeader.CoastID} />
          {raceHeader.TripleCrownID === 1 && (
            <TripleCrownMainsSection
              mains={tripleCrownMains}
              raceId={raceid}
              raceCoastId={raceHeader.CoastID}
              raceYear={raceHeader.Year}
              sportId={raceHeader.SportID}
            />
          )}
          <LCQSection classid={1} raceCoastId={raceHeader.CoastID} />
          <LCQSection classid={2} raceCoastId={raceHeader.CoastID} />
          <QualifyingSection classid={1} sportId={1} raceCoastId={raceHeader.CoastID} />
          <QualifyingSection classid={2} sportId={1} raceCoastId={raceHeader.CoastID} />
        </>
      ) : (
        <>
          {/* MOTOcross / SMX */}

{!mxClasses.length && <ArchiveLoading resultsOnly>{null}</ArchiveLoading>}
{mxClasses.map(classId => (
  <MXOverallsSection
    key={`overall-${classId}`}
    raceId={raceid}
    classId={classId}
    sportId={raceHeader.SportID}
    onLoaded={isSMX ? handleOverallLoaded : undefined}
  />
))}
{isSMX && smxOverallsReady && mxClasses.map(classId => (
  <Fragment key={`smx-motos-${classId}`}>
    <SMXMotoSection raceId={raceid} classId={classId} moto={1} />
    <SMXMotoSection raceId={raceid} classId={classId} moto={2} />
  </Fragment>
))}

{!isSMX && !isWMX && mxClasses.map(classId => (
  <Fragment key={`mx-motos-${classId}`}>
    <MXMotoSection raceId={raceid} classId={classId} moto={1} />
    <MXMotoSection raceId={raceid} classId={classId} moto={2} />
  </Fragment>
))}

{isWMX && (
  <>
    <WMXMotoSection raceId={raceid} moto={1} />
    <WMXMotoSection raceId={raceid} moto={2} />
    <WMXMotoSection raceId={raceid} moto={3} />
    <WMXQualifyingSection raceId={raceid} />
  </>
)}

{!isSMX && !isWMX && (
  <LegacyMXRaceSessions raceId={raceid} year={raceHeader.Year} />
)}


{!isWMX && (!isSMX || smxOverallsReady) && mxClasses.map(classId => (
  <MXQualifyingSection
    key={`qual-${classId}`}
    raceId={raceid}
    classId={classId}
    sportId={raceHeader.SportID}
  />
))}

{!isWMX && (isSMX && smxOverallsReady ? mxClasses.map(classId => (
  <SMXWildcardSection key={`wildcard-${classId}`} raceId={raceid} classId={classId} />
)) : !isSMX && mxClasses.map(classId => (
  <MXConsiSection key={`consi-${classId}`} raceId={raceid} classId={classId} />
)))}
        </>
      )}
    </div>
  );
}

function SeasonRouteWrapper() {
  const location = useLocation();
  return <SeasonDashboard key={location.pathname} />;
}

function RiderProfileRouteWrapper() {
  const { riderId } = useParams();
  return <RiderProfile key={parseRiderId(riderId)} />;
}

function RiderResultsRouteWrapper() {
  const { riderId } = useParams();
  return <RiderResults key={parseRiderId(riderId)} />;
}

function RiderPointsRouteWrapper() {
  const { riderId } = useParams();
  return <RiderPoints key={parseRiderId(riderId)} />;
}

function TrackProfileRouteWrapper() {
  const { track_id } = useParams();
  return <TrackProfile key={parseTrackId(track_id)} />;
}

function RacePageRouteWrapper() {
  const { raceid } = useParams();
  return <RaceSectionProvider key={parseRaceId(raceid)}><RacePage /></RaceSectionProvider>;
}

function LegacyCountryRedirect() {
  const { country } = useParams();
  return <Navigate to={`/riders/${country}`} replace />;
}

function LegacyNoteRedirect() {
  const { slug } = useParams();
  return <Navigate to={slug ? `/news/${slug}` : "/news"} replace />;
}

function NavigateToAdminNews({ mode }) {
  const { slug } = useParams();
  return <Navigate to={`/admin/news/${mode}/${slug}`} replace />;
}

function App() {
  return (
    <BrowserRouter>
      <div className="app-wrapper">
        <Navbar />
        <div className="page-container">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/news" element={<NotesIndexPage />} />
          <Route path="/news/:slug" element={<NotePostPage />} />
          <Route path="/notes" element={<LegacyNoteRedirect />} />
          <Route path="/notes/:slug" element={<LegacyNoteRedirect />} />
          <Route element={<AdminSession />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/newsletter" element={<NewsletterAdmin />} />
            <Route path="/admin/news" element={<NotesAdminListPage />} />
            <Route path="/admin/news/preview/:slug" element={<NotesAdminPreviewPage />} />
            <Route path="/admin/news/edit/:slug" element={<NotesAdminPage />} />
            <Route path="/admin/news/new" element={<NotesAdminPage />} />
            <Route path="/admin/news/general" element={<GeneralArticlePage />} />
            <Route path="/admin/news/general/:slug" element={<GeneralArticlePage />} />
          </Route>
          <Route path="/admin/notes" element={<Navigate to="/admin/news" replace />} />
          <Route path="/admin/notes/preview/:slug" element={<NavigateToAdminNews mode="preview" />} />
          <Route path="/admin/notes/edit/:slug" element={<NavigateToAdminNews mode="edit" />} />
          <Route path="/admin/notes/new" element={<Navigate to="/admin/news/new" replace />} />
          <Route path="/leaderboards" element={<LeaderboardsPage />} />
            <Route path="/season" element={<SeasonRedirect />} />
            <Route
  path="/season/:sport/:year/:classId"
  element={<SeasonRouteWrapper />}
/>
            <Route path="/race/:raceid" element={<RacePageRouteWrapper />} />
            <Route path="/rider/:riderId" element={<RiderProfileRouteWrapper />} />
            <Route path="/rider/:riderId/results" element={<RiderResultsRouteWrapper />} />
            <Route path="/compare" element={<RiderComparison />} />
            <Route path="/track/:sport_id/:track_id" element={<TrackProfileRouteWrapper />} />
            <Route path="/riders" element={<CountriesPage />} />
            <Route path="/riders/letter/:letter" element={<CountriesPage />} />
            <Route path="/riders/:country" element={<CountryPage />} />
            <Route path="/countries" element={<Navigate to="/riders" replace />} />
            <Route path="/countries/:country" element={<LegacyCountryRedirect />} />
            <Route path="/results" element={<ResultsHome />} />
            <Route path="/results/:sport/:year" element={<ResultsYear />} />
            <Route path="/rider/:riderId/points" element={<RiderPointsRouteWrapper />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <ArchiveNavigation />
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;
