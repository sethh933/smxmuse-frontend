import { ArchiveLoading } from "./ArchiveNavigation";
import { useParams, Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { apiUrl } from "./api";
import Seo from "./SiteSeo";
import { buildRacePath, buildRiderPath } from "./seo";
import { formatCalendarDate } from "./dateUtils";

function getChampionLabel(sport, classId, coastId) {
  if (sport === "sx") {
    if (classId === 1) return "Premier Class Champion";
    if (classId === 2 && coastId === 1) return "250 West Champion";
    if (classId === 2 && coastId === 2) return "250 East Champion";
    if (classId === 2) return "250 Champion";
  }

  if (sport === "mx") {
    if (classId === 1) return "450 Champion";
    if (classId === 2) return "250 Champion";
    if (classId === 3) return "500 Champion";
  }

  if (sport === "smx") {
    if (classId === 1) return "450 SMX Champion";
    if (classId === 2) return "250 SMX Champion";
  }

  if (sport === "wmx") return "WMX Champion";

  return "Champion";
}

export default function ResultsYear() {
  const { sport, year } = useParams();
  return <SeasonSchedule key={sport + "/" + year} sport={sport} year={year} />;
}

function SeasonSchedule({ sport, year }) {
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [races, setRaces] = useState([]);
  const [champions, setChampions] = useState([]);
  const [isMobileSchedule, setIsMobileSchedule] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 640 : false
  );

  const sportId = sport === "sx" ? 1 : sport === "mx" ? 2 : sport === "smx" ? 3 : 4;
  const sportLabel = sport === "sx" ? "Supercross" : sport === "mx" ? "Motocross" : sport === "smx" ? "SMX" : "WMX";
  const pageTitle = sport === "mx"
    ? `${year} AMA Pro Motocross Results, Schedule & Winners`
    : `${year} ${sportLabel} Results`;
  const pageHeading = sport === "mx"
    ? `${year} Pro Motocross Results`
    : `${year} ${sportLabel} Results`;

  useEffect(() => {
    const controller = new AbortController();

    async function rows(path) {
      const response = await fetch(apiUrl(path), {signal: controller.signal});
      if (!response.ok) throw new Error("Season request failed");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Invalid season response");
      return data;
    }

    Promise.all([
      rows(`/api/races?sport_id=${sportId}&year=${year}`),
      rows(`/api/season-champions?sport_id=${sportId}&year=${year}`).catch(() => [])
    ]).then(([raceData, championData]) => {
      if (controller.signal.aborted) return;
      setRaces(raceData);
      setChampions(championData);
      setLoading(false);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [sportId, year]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 640px)");
    const handleChange = (event) => setIsMobileSchedule(event.matches);


    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const championCards = useMemo(
    () =>
      champions.map((champion) => ({
        ...champion,
        label: getChampionLabel(sport, champion.classid, champion.coastid)
      })),
    [champions, sport]
  );

  if (loading) {
    return (
      <>
        <ArchiveLoading>
          <div className="page-container">
            <h1>{pageHeading}</h1>
            {!failed && <p>Loading races...</p>}
          </div>
        </ArchiveLoading>
        {failed && <p role="alert">Live schedule unavailable. <a href={window.location.href}>Retry</a></p>}
      </>
    );
  }

  return (
    <div className="schedule-container results-year-page">
      <Seo
        title={pageTitle}
        description={`Browse every round from the ${year} ${sportLabel} season, plus season champions and the full archive schedule.`}
        path={`/results/${sport}/${year}`}
      />
      <section className="results-year-hero">
        <p className="results-home-kicker">Season archive</p>
        <h1>
          {pageHeading}
        </h1>
        <p className="results-year-intro">
          Open any round from the {year} {sportLabel.toLowerCase()} season, or start with the
          championship picture before diving into the schedule.
        </p>
      </section>

      {championCards.length > 0 && (
        <section className="results-year-champions">
          <div className="results-year-section-heading">
            <p className="results-home-kicker">Season champions</p>
            <h2>Who finished the year on top.</h2>
          </div>

          <div className="results-year-champion-grid">
            {championCards.map((champion) => (
              <Link
                key={`${champion.classid}-${champion.coastid ?? "all"}-${champion.riderid}`}
                className="results-year-champion-card"
                to={buildRiderPath(champion.riderid, champion.fullname)}
              >
                <span className="results-year-champion-label">{champion.label}</span>
                <img
                  src={champion.imageurl || "/smxmuselogo.png"}
                  alt={champion.fullname}
                  className="results-year-champion-image"
                />
                <strong>{champion.fullname}</strong>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="results-year-schedule">
        <div className="results-year-section-heading">
          <p className="results-home-kicker">Season schedule</p>
          <h2>Pick a round to view the full race page.</h2>
        </div>

        <div className={`schedule-header ${isMobileSchedule ? "schedule-header-mobile" : ""}`}>
          {isMobileSchedule ? (
            <>
              <div>Round</div>
              <div>Venue</div>
              <div>Date</div>
            </>
          ) : (
            <>
              <div>Round</div>
              <div>Track</div>
              <div>Location</div>
              <div>Date</div>
            </>
          )}
        </div>

        <div className="schedule-list">
          {races.map((race) => (
            <Link
              key={race.race_id}
              className={`schedule-row ${isMobileSchedule ? "schedule-row-mobile" : ""}`}
              to={buildRacePath(race.race_id, race.track_name, year, {
                sportId,
                city: race.city
              })}
            >
              <div className="schedule-round">{race.round}</div>
              {isMobileSchedule ? (
                <div className="schedule-venue">
                  <div className="schedule-track">{race.track_name}</div>
                  <div className="schedule-location">
                    {race.city}, {race.state}
                  </div>
                </div>
              ) : (
                <>
                  <div className="schedule-track">{race.track_name}</div>
                  <div className="schedule-location">
                    {race.city}, {race.state}
                  </div>
                </>
              )}
              <div className="schedule-date">
                {formatCalendarDate(race.race_date, {
                  month: "short",
                  day: "numeric"
                })}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
