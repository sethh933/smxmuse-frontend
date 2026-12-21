import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { prepareLetter, useRiderDirectory } from "./useRiderDirectory";
import Seo from "./SiteSeo";
import { buildRiderPath } from "./seo";

const getCountryCode = (country) => {
  const map = {
    "United States": "us",
    "United Kingdom": "gb",
    "England": "gb-eng",
    "Wales": "gb-wls",
    "Scotland": "gb-sct",
    "Argentina": "ar",
    "Australia": "au",
    "Belgium": "be",
    "Bolivia": "bo",
    "Brazil": "br",
    "Canada": "ca",
    "Chile": "cl",
    "Colombia": "co",
    "Costa Rica": "cr",
    "Czechia": "cz",
    "Denmark": "dk",
    "Dominican Republic": "do",
    "Ecuador": "ec",
    "Estonia": "ee",
    "Finland": "fi",
    "France": "fr",
    "Germany": "de",
    "Guatemala": "gt",
    "Honduras": "hn",
    "Ireland": "ie",
    "Iran": "ir",
    "Isle of Man": "im",
    "Italy": "it",
    "Japan": "jp",
    "Latvia": "lv",
    "Lithuania": "lt",
    "Mexico": "mx",
    "Mongolia": "mn",
    "Netherlands": "nl",
    "New Zealand": "nz",
    "Norway": "no",
    "Portugal": "pt",
    "Puerto Rico": "pr",
    "Russia": "ru",
    "South Africa": "za",
    "South Korea": "kr",
    "Spain": "es",
    "Sweden": "se",
    "Switzerland": "ch",
    "Uganda": "ug",
    "Ukraine": "ua",
    "Uruguay": "uy",
    "Venezuela": "ve",
    "Austria": "at"
  };

  return map[country] || null;
};

function FeaturedRiders({ riders }) {
  const [isMobileFeaturedLayout, setIsMobileFeaturedLayout] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 640 : false
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 640px)");
    const handleChange = (event) => setIsMobileFeaturedLayout(event.matches);


    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  if (!riders.length) return null;

  return (
    <section className="featured-riders-section">
      <div className="featured-riders-header">
        <h2>Featured Riders</h2>
        <p>Quick access to a few of the riders who have been guessed the most in smxmuse grids during the past week.</p>
      </div>

      <div
        className="featured-riders-grid"
        style={
          isMobileFeaturedLayout
            ? undefined
            : { gridTemplateColumns: `repeat(${riders.length}, minmax(0, 1fr))` }
        }
      >
        {riders.map((rider) => (
          <Link
            key={rider.RiderID}
            className="featured-rider-card"
            to={buildRiderPath(rider.RiderID, rider.FullName)}
          >
            <img
              src={rider.ImageURL}
              alt={rider.FullName}
              className="featured-rider-image"
              decoding="async"
            />
            <span className="featured-rider-name">{rider.FullName}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function CountriesPage({initial}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "countries" ? "countries" : "lastname";
  const requestedLetter = searchParams.get("letter")?.toUpperCase();
  const {countries, featured: featuredRiders, riderCount, letters, groups, selectedLetter, error, retry} =
    useRiderDirectory(requestedLetter, view, initial);
  const rows = groups[selectedLetter];

  useEffect(() => {
    if (view !== "lastname" || !rows) return;

    const scrollKey = `riders-hub-scroll:${selectedLetter}`;
    const savedScroll = sessionStorage.getItem(scrollKey);
    if (savedScroll === null) return;

    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        window.scrollTo(0, Number(savedScroll));
        sessionStorage.removeItem(scrollKey);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [rows, selectedLetter, view]);

  function selectLetter(letter) {
    setSearchParams({ letter });
  }

  function rememberScroll() {
    if (selectedLetter) {
      sessionStorage.setItem(`riders-hub-scroll:${selectedLetter}`, String(window.scrollY));
    }
  }

  return (
    <div className="page-container riders-hub">
      <Seo
        title="Browse Riders"
        description="Browse the full smxmuse rider archive by last name or country, including featured riders and country pages."
        path="/riders"
      />
      <div className="riders-hub-header">
        <h1>Riders</h1>
        <div className="rider-count">{riderCount == null ? "Loading riders…" : `${riderCount.toLocaleString()} Riders`}</div>
      </div>

      <div className="rider-nav riders-hub-nav">
        <button
          type="button"
          className={`rider-nav-button ${view === "lastname" ? "active" : ""}`}
          onClick={() => setSearchParams(selectedLetter ? { letter: selectedLetter } : {})}
        >
          Last Name
        </button>

        <button
          type="button"
          className={`rider-nav-button ${view === "countries" ? "active" : ""}`}
          onClick={() => setSearchParams({ view: "countries", ...(selectedLetter ? { letter: selectedLetter } : {}) })}
        >
          Countries
        </button>
      </div>

      {view === "lastname" && (
        <FeaturedRiders riders={featuredRiders} />
      )}

      {view === "lastname" && (
        <section className="riders-panel">
          <div className="riders-panel-header">
            <h2>Browse by last name</h2>
            <p>Jump into the archive alphabetically across every rider in the database.</p>
          </div>

          <div className="alphabet-nav">
            {letters.map((letter) => (
              <span
                key={letter}
                className={`alphabet-letter ${selectedLetter === letter ? "active" : ""}`}
                onMouseEnter={() => prepareLetter(letter)}
                onClick={() => selectLetter(letter)}
              >
                {letter}
              </span>
            ))}
          </div>

          {rows ? (
            <>
              <div className="letter-header">{selectedLetter}</div>

              <div className="name-grid">
                {rows.map((rider) => (
                  <Link
                    key={rider.RiderID}
                    className="rider-row rider-row-clickable"
                    to={buildRiderPath(rider.RiderID, rider.FullName)} onClick={rememberScroll}
                  >
                    <img
                      src={rider.ImageURL}
                      alt={rider.FullName}
                      className="rider-avatar"
                      loading="lazy" decoding="async"
                    />
                    <span className="country-rider-text">
                      {rider.FullName}
                    </span>
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <div className="letter-placeholder" role="status">
              {error ? <button type="button" onClick={retry}>Retry loading riders</button> : "Loading riders…"}
            </div>
          )}
        </section>
      )}
      <section className="riders-panel" hidden={view !== "countries"}>
          <div className="riders-panel-header">
            <h2>Browse by country</h2>
            <p>Open a country page to get the same rider layout you already use on each nation page.</p>
          </div>

          <div className="countries-grid">
            {countries.map((country) => {
              const code = getCountryCode(country);

              return (
                <Link
                  key={country}
                  className="country-item"
                  to={`/riders/${encodeURIComponent(country)}`}
                >
                  {code && (
                    <img
                      src={`https://flagcdn.com/w40/${code}.png`}
                      alt={country}
                      className="country-flag"
                      loading="lazy" decoding="async"
                    />
                  )}
                  <span>{country}</span>
                </Link>
              );
            })}
          </div>
      </section>
    </div>
  );
}

export default CountriesPage;
