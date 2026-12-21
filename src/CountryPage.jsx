import { ArchiveLoading } from "./ArchiveNavigation";
import { useEffect, useState } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { apiUrl } from "./api";
import Seo from "./SiteSeo";
import { buildRiderPath, slugify } from "./seo";

const getCountryCode = (country) => {
  const map = {
    "United States": "us",
    "United Kingdom": "gb",
    "England": "gb-eng",
    "Wales": "gb-wls",
    "Scotland": "gb-sct",
    "Austria" : "at",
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
    "Venezuela": "ve"
  };

  return map[country] || null;
};

function CountryPage() {
  const { country } = useParams();
  return <CountryDirectory key={country} country={country} />;
}

function CountryDirectory({ country }) {
  const [data, setData] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedLetter = searchParams.get("letter")?.toUpperCase() || null;
  
  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl(`/countries/${encodeURIComponent(country)}`), {signal: controller.signal})
      .then(res => {
        if (!res.ok) throw new Error("Country request failed");
        return res.json();
      })
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data?.riders)) setData(data);
      })
      .catch(error => {
        if (!controller.signal.aborted) console.error(error);
      });
    return () => controller.abort();
  }, [country]);

  useEffect(() => {
    if (!data || data.country !== "United States" || !requestedLetter) return;

    const scrollKey = `country-riders-scroll:${data.country}:${requestedLetter}`;
    const savedScroll = sessionStorage.getItem(scrollKey);
    if (savedScroll === null) return;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo(0, Number(savedScroll));
        sessionStorage.removeItem(scrollKey);
      });
    });
  }, [data, requestedLetter]);

  if (!data) return <ArchiveLoading><div>Loading...</div></ArchiveLoading>;

  const isUSA = data.country === "United States";

  const groupedRiders = data.riders.reduce((acc, rider) => {
  const letter = rider.Last?.[0]?.toUpperCase() || "#";

  if (!acc[letter]) acc[letter] = [];
  acc[letter].push(rider);

  return acc;
}, {});

const letters = Object.keys(groupedRiders).sort();
const selectedLetter = isUSA && letters.includes(requestedLetter) ? requestedLetter : null;

  function rememberScroll() {
    if (isUSA && selectedLetter) {
      sessionStorage.setItem(
        `country-riders-scroll:${data.country}:${selectedLetter}`,
        String(window.scrollY)
      );
    }
  }

  const code = getCountryCode(data.country);

  return (
    <div className="page-container">
      <Seo
        title={`${data.country} Riders`}
        description={`Browse rider profiles from ${data.country} in the smxmuse Supercross and Motocross archive.`}
        path={`/riders/${slugify(data.country)}`}
        canonical={`/riders/${country}`}
      />

      {/* HEADER */}
      <div className="country-header">
  {code && (
    <img
      src={`https://flagcdn.com/${code}.svg`}
      alt={data.country}
      className="country-header-flag"
    />
  )}

  <div className="country-header-text">
    <h1>{data.country}</h1>
    <div className="rider-count">
      {data.riderCount} Riders
    </div>
  </div>
</div>

{isUSA && (
  <div className="alphabet-nav">
    {letters.map(letter => (
      <span
        key={letter}
        className={`alphabet-letter ${selectedLetter === letter ? "active" : ""}`}
        onClick={() => setSearchParams({ letter })}
      >
        {letter}
      </span>
    ))}
  </div>
)}

      {/* RIDER LIST */}
<div className="country-rider-list">

  {/* 🇺🇸 USA → A-Z behavior */}
  {isUSA && !selectedLetter && (
    <div className="letter-placeholder">
      Select a letter to view riders
    </div>
  )}

  {isUSA && selectedLetter && (
    <>
      <div className="letter-header">{selectedLetter}</div>

      <div className="name-grid">
        {groupedRiders[selectedLetter]?.map(rider => (
          <Link
            key={rider.RiderID}
            className="rider-row rider-row-clickable"
            to={buildRiderPath(rider.RiderID, rider.FullName)} onClick={rememberScroll}
          >
            <img
              src={rider.ImageURL}
              alt={rider.FullName}
              className="rider-avatar"
            />
            <span className="country-rider-text">
              {rider.FullName}
            </span>
          </Link>
        ))}
      </div>
    </>
  )}

  {/* 🌍 ALL OTHER COUNTRIES → normal list */}
  {!isUSA && (
    <div className="name-grid">
      {data.riders.map(rider => (
        <Link
          key={rider.RiderID}
          className="rider-row rider-row-clickable"
          to={buildRiderPath(rider.RiderID, rider.FullName)} onClick={rememberScroll}
        >
          <img
            src={rider.ImageURL}
            alt={rider.FullName}
            className="rider-avatar"
          />
          <span className="country-rider-text">
            {rider.FullName}
          </span>
        </Link>
      ))}
    </div>
  )}

</div>

    </div>
  );
}

export default CountryPage;
