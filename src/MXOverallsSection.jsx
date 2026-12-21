import { ArchiveLoading } from "./ArchiveNavigation";
import { useRaceSection } from "./raceSections";
import React, { useEffect, useState } from "react";
import MXOverallsTable from "./MXOverallsTable";
import { apiUrl } from "./api";

function MXOverallsSection({ raceId, classId, sportId = 2, onLoaded }) {
  const [overalls, setOveralls] = useState([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const sectionId = useRaceSection(`results-${classId}`, !loading && Array.isArray(overalls) && overalls.length > 0);

  const getClassName = (classId) => {
    if (classId === 1) return "450";
    if (classId === 2) return "250";
    if (classId === 3) return "500";
    if (classId === 4) return "WMX";
    return classId;
  };

  useEffect(() => {
    let isCurrent = true;

    async function fetchOveralls() {
      setLoading(true);
      setFailed(false);

      try {
        const res = await fetch(
          apiUrl(`/api/race/overalls?raceid=${raceId}&classid=${classId}&sport_id=${sportId}`)
        );

        if (!res.ok) {
          throw new Error("API request failed");
        }

        const data = await res.json();

        if (!isCurrent) return;

        setOveralls(data);
        setLoading(false);
        onLoaded?.(classId);
      } catch (err) {
        if (!isCurrent) return;

        setFailed(true);
        console.error("Failed to fetch MX overalls:", err);
        setLoading(false);
        onLoaded?.(classId);
      }
    }

    fetchOveralls();

    return () => {
      isCurrent = false;
    };
  }, [raceId, classId, sportId, onLoaded]);

  if (loading || failed) return (
    <ArchiveLoading resultsOnly raceClass={getClassName(classId)}>
      <p>{failed ? "Overall results unavailable." : "Loading Overalls..."}</p>
    </ArchiveLoading>
  );

  return (
    <div id={sectionId} className="race-jump-target">
      <h2 className="section-header">
        {getClassName(classId)} Overall Results
      </h2>

      <MXOverallsTable data={overalls} />
    </div>
  );
}

export default MXOverallsSection;
