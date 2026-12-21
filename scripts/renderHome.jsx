import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import Navbar from "../src/Navbar.jsx";
import LandingPage from "../src/LandingPage.jsx";
import ArchiveNavigation from "../src/ArchiveNavigation.jsx";

// Match App's layout on the first paint, even while the JS bundle is in flight.
export function renderHome(posts, groups) {
  const recent = posts?.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
    .map(({slug, date, type, title, summary}) => ({slug, date, type, title, summary}));
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/"]}>
      <div className="app-wrapper">
        <Navbar />
        <div className="page-container">
          <LandingPage initialPosts={recent} />
          <ArchiveNavigation initialGroups={groups} />
        </div>
      </div>
    </MemoryRouter>
  );
  return { html, recent };
}
