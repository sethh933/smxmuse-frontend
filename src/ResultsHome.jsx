import { initialArchive } from "./archiveSnapshot";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiUrl } from "./api";
import Seo from "./SiteSeo";

export default function ResultsHome({initialYears}) {
  const [sport, setSport] = useState("sx");
  const [yearsBySport, setYearsBySport] = useState(() => initialYears ?? initialArchive("/results")?.years ?? {});
  const years = yearsBySport[sport] ?? [];
  const [openDecade, setOpenDecade] = useState(null);

  function selectSport(next) {
    if (sport === next) return;
    setOpenDecade(null);
    setSport(next);
  }

  useEffect(() => {
    const controller = new AbortController();
    const sportId = {sx: 1, mx: 2, smx: 3, wmx: 4}[sport];
    fetch(apiUrl(`/api/years?sport_id=${sportId}`), {signal: controller.signal})
      .then(res => res.json())
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data)) setYearsBySport(current => ({...current, [sport]: data}));
      })
      .catch(err => {
        if (!controller.signal.aborted) console.error(err);
      });
    return () => controller.abort();
  }, [sport]);

  const totalYears = years.length;
  const newestYear = years.length > 0 ? Math.max(...years) : null;
  const oldestYear = years.length > 0 ? Math.min(...years) : null;
  const sportLabel = sport === "sx" ? "Supercross" : sport === "mx" ? "Motocross" : sport === "smx" ? "SMX" : "WMX";

  return (
    <div className="results-container results-home" aria-busy={!years.length}>
      <Seo
        title={`Race Results Archive - ${sportLabel}`}
        description={`Browse ${sportLabel} race results by decade and season, then jump into full round-by-round result pages.`}
        path="/results"
      />
      <section className="results-home-hero">
        <p className="results-home-kicker">Archive browser</p>
        <h1>Race Results</h1>
        <p className="results-home-intro">
          Pick a sport, then click a decade to dive into each year and open every round from the archive.
        </p>

        <div className="results-home-toolbar">
          <div className="toggle-buttons results-toggle-buttons">
            <button
              onClick={() => selectSport("sx")}
              className={sport === "sx" ? "active" : ""}
            >
              SX
            </button>

            <button
              onClick={() => selectSport("mx")}
              className={sport === "mx" ? "active" : ""}
            >
              MX
            </button>

            <button
              onClick={() => selectSport("smx")}
              className={sport === "smx" ? "active" : ""}
            >
              SMX
            </button>

            <button
              onClick={() => selectSport("wmx")}
              className={sport === "wmx" ? "active" : ""}
            >
              WMX
            </button>
          </div>

          <div className="results-home-summary">
            <div className="results-home-summary-card">
              <span>Sport</span>
              <strong>{sportLabel}</strong>
            </div>
            <div className="results-home-summary-card">
              <span>Years</span>
              <strong>{totalYears || "--"}</strong>
            </div>
            <div className="results-home-summary-card">
              <span>Range</span>
              <strong>
                {oldestYear && newestYear ? `${oldestYear}-${newestYear}` : "--"}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {Object.entries(yearsBySport).map(([code, seasons]) => (
        <Decades key={code} sport={code} years={seasons} active={code === sport}
          openDecade={openDecade} setOpenDecade={setOpenDecade} />
      ))}
    </div>
  );
}

function Decades({sport, years, active, openDecade, setOpenDecade}) {
  // 🔥 Group years into decades
  const groupedDecades = years.reduce((acc, year) => {
    const decade = Math.floor(year / 10) * 10;

    if (!acc[decade]) acc[decade] = [];
    acc[decade].push(year);

    return acc;
  }, {});

  const decades = Object.entries(groupedDecades)
    .sort((a, b) => b[0] - a[0]) // newest decade first
    .map(([decade, years]) => ({
      label: `${decade}s`,
      years: years.sort((a, b) => b - a)
    }));

  return (
      <div className="accordion-wrapper results-accordion" hidden={!active}>
        {decades.map((decade) => (
          <div
            key={decade.label}
            className={`decade-card ${openDecade === decade.label ? "open" : ""}`}
          >
            <div
              className="decade-header"
              onClick={() =>
                setOpenDecade(openDecade === decade.label ? null : decade.label)
              }
            >
              <div className="decade-header-copy">
                <span className="decade-label">{decade.label}</span>
                <span className="decade-subtitle">
                  {decade.years.length} {decade.years.length === 1 ? "season" : "seasons"}
                </span>
              </div>
              <span className={`decade-chevron ${openDecade === decade.label ? "open" : ""}`}>
                {openDecade === decade.label ? "−" : "+"}
              </span>
            </div>

            <div className="year-row" hidden={openDecade !== decade.label}>
                {decade.years.map((year) => (
                  <Link
                    key={year}
                    className="year-button"
                    to={`/results/${sport}/${year}`}
                  >
                    {year}
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </div>
  );
}
