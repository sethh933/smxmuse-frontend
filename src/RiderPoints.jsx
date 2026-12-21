import { riderMetadata } from "./riderMetadata";
import { riderRequest } from "./riderRequest";
import useNumericRiderRedirect from "./useNumericRiderRedirect";
import RiderProfileLoading from "./RiderProfileLoading";
import { useParams, Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { apiUrl } from "./api";
import Seo from "./SiteSeo";
import { buildRiderPath, parseRiderId } from "./seo";

const DISCIPLINE_ORDER = ["SX", "MX", "SMX", "WMX"];

function getPointsDiscipline(row) {
  const className = String(row.Class || "").toUpperCase();
  if (className.includes("WMX")) return "WMX";
  if (className.includes("SMX")) return "SMX";
  if (className.includes("SX")) return "SX";
  if (className.includes("MX")) return "MX";
  return null;
}

export default function RiderPoints() {
  const { riderId: riderParam } = useParams();
  const riderId = parseRiderId(riderParam);
  const location = useLocation();

  const [points, setPoints] = useState([]);
  const [riderData, setRiderData] = useState(null);
  useNumericRiderRedirect(riderId, riderData?.full_name);
  const [loadError, setLoadError] = useState(null);
  const [mode, setMode] = useState("Combined");

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      riderRequest(apiUrl(`/rider/${riderId}/race-results`), options),
      riderRequest(apiUrl(`/rider/${riderId}/points`), options),
    ]).then(([header, data]) => {
      if (controller.signal.aborted) return;
      if (!header?.rider?.full_name || !Array.isArray(data)) throw new Error("Invalid rider points");
      setRiderData(header.rider);
      setPoints(data);
      const disciplines = DISCIPLINE_ORDER.filter(discipline =>
        data.some(row => getPointsDiscipline(row) === discipline));
      setMode(disciplines.length === 1 ? disciplines[0] : "Combined");
    }).catch(error => { if (!controller.signal.aborted) setLoadError(error); });
    return () => controller.abort();
  }, [riderId]);

  const getCountryCode = (country) => {
    const map = {
      "United States": "us",
      "France": "fr",
      "Australia": "au",
      "Netherlands": "nl",
      "Germany": "de",
      "Italy": "it",
      "Iran": "ir",
      "Isle of Man": "im",
      "Canada": "ca",
      "Spain": "es",
    };
    return map[country] || "us";
  };

  const availableDisciplines = DISCIPLINE_ORDER.filter((discipline) =>
    points.some((row) => getPointsDiscipline(row) === discipline)
  );

  const filteredPoints = points.filter((row) =>
    mode === "Combined" || getPointsDiscipline(row) === mode
  );

  if (!riderData || loadError) return <RiderProfileLoading riderId={riderId} suffix="points" error={loadError} rider={riderData} />;

  return (
    <div className="rider-profile-page rider-points-page">
      {riderData && (
        <Seo
          {...riderMetadata(riderData.full_name, "points")}
          path={buildRiderPath(riderId, riderData.full_name, "points")}
          canonical={buildRiderPath(riderId, riderData.full_name, "points")}
          image={riderData.image_url}
        />
      )}
      {!riderData ? (
        <div>Loading...</div>
      ) : (
        <section className="rider-profile-hero">
          <div className="rider-header">
            <img
              src={riderData.image_url}
              alt={riderData.full_name}
              className="rider-profile-image"
            />

            <h1 className="rider-name">
              {riderData.full_name}
            </h1>

            <span
              className="rider-flag-tooltip"
              tabIndex={0}
              aria-label={riderData.country}
            >
              <img
                src={`https://flagcdn.com/w40/${getCountryCode(
                  riderData.country
                )}.png`}
                alt={riderData.country}
                className="rider-flag"
              />
              <span className="rider-flag-tooltip-bubble">{riderData.country}</span>
            </span>
          </div>

          <div className="rider-nav">
            <Link
              to={buildRiderPath(riderId, riderData.full_name)}
              className="rider-nav-button"
            >
              Career Stats
            </Link>

            <Link
              to={buildRiderPath(riderId, riderData.full_name, "results")}
              className="rider-nav-button"
            >
              Career Results
            </Link>

            <Link
              to={buildRiderPath(riderId, riderData.full_name, "points")}
              className={`rider-nav-button ${
                location.pathname.includes("/points") ? "active" : ""
              }`}
            >
              Points Standings
            </Link>
          </div>

          <div className="toggle-buttons rider-profile-toggle">
            {availableDisciplines.length > 1 && (
              <button
                className={mode === "Combined" ? "active" : ""}
                onClick={() => setMode("Combined")}
              >
                Combined
              </button>
            )}

            {availableDisciplines.map((discipline) => (
              <button
                key={discipline}
                className={mode === discipline ? "active" : ""}
                onClick={() => setMode(discipline)}
              >
                {discipline}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* TABLE */}
      <div className="rider-results-table-wrapper">
        <table className="rider-stats rider-points-table">
          {!points.length && <caption>No championship points history is recorded for {riderData.full_name}.</caption>}
          <thead>
            <tr>
              <th className="year-col">Year</th>
              <th className="result-col">Result</th>
              <th className="points-col">Points</th>
              {mode !== "WMX" && <th className="class-col">Class</th>}
              <th className="brand-col">Brand</th>
            </tr>
          </thead>

          <tbody>
            {filteredPoints.map((row, i) => (
              <tr key={i}>
                <td className="year-col">
  <Link
    to={`/season/${
      getPointsDiscipline(row)?.toLowerCase() || "sx"
    }/${row.Year}/${
      getPointsDiscipline(row) === "WMX"
        ? "wmx"
        : row.Class === "250SX W"
        ? "250W"
        : row.Class === "250SX E"
        ? "250E"
        : row.Class.includes("450")
        ? "450"
        : row.Class.includes("250")
        ? "250"
        : "500"
    }`}
    style={{ color: "#60a5fa", textDecoration: "none" }}
  >
    {row.Year}
  </Link>
</td>

                <td className="result-col">
                  {row.Result === "1"
                    ? "🏆 1"
                    : row.Result}
                </td>

                <td className="points-col">
                  {row.Points}
                  <div className="rider-points-mobile-meta">
                    {mode !== "WMX" && (
                      <span className="rider-points-mobile-class">{row.Class}</span>
                    )}
                    <span className="rider-points-mobile-brand">{row.Brand}</span>
                  </div>
                </td>

                {mode !== "WMX" && <td className="class-col">{row.Class}</td>}

                <td className="brand-col">{row.Brand}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
