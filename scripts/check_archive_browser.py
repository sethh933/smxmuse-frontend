"""Smoke-test the production build in a temporary Firefox profile with delayed local API fixtures."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import unquote, urlsplit
import mimetypes
import os

from selenium import webdriver
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support.ui import WebDriverWait

ROOT = Path(__file__).resolve().parents[1] / "dist"
FIXTURE = b"""<script>
const originalFetch = window.fetch.bind(window);
window.fetch = (url, options) => {
  if (String(url).startsWith("/rider-directory/")) return originalFetch(url, options);
  if (String(url).includes("999999999")) return Promise.resolve(Response.json({}, {status:404}));
  if (String(url).includes("999999998")) return Promise.resolve(Response.json({}, {status:503}));
  if (String(url).startsWith("/archive-links/")) return originalFetch(url, options);
  if (String(url).includes("/api/years?")) return Promise.resolve(Response.json([2026]));
  if (String(url).includes("/api/races?")) return new Promise(resolve => {
    window.finishSchedule = () => resolve(Response.json([{race_id:1,track_name:"Local test race",round:1,race_date:"2026-01-01"}]));
  });
  if (String(url).includes("/api/season-champions?")) return Promise.resolve(Response.json([]));
  return new Promise(() => {});
};
</script>"""


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        file = (ROOT / unquote(urlsplit(self.path).path).lstrip("/")).resolve()
        if file.is_dir():
            file /= "index.html"
        if "missing-99999999" in file.name or "missing-99999999" in file.parent.name:
            file = ROOT / "spa-shell.html"
        if not file.is_relative_to(ROOT) or not file.is_file():
            self.send_error(404)
            return
        body = file.read_bytes()
        if file.suffix == ".html":
            body = body.replace(b"<head>", b"<head>" + FIXTURE, 1)
            if file == ROOT / "index.html" or "freeze=1" in urlsplit(self.path).query:
                # Freeze the first paint until the test explicitly starts React.
                body = body.replace(b'<script type="module"', b'<script type="pending-module"')
        self.send_response(200)
        self.send_header("Content-Type", {".js": "text/javascript", ".css": "text/css"}.get(
            file.suffix, mimetypes.guess_type(file)[0] or "application/octet-stream"))
        self.send_header("Content-Security-Policy", "default-src 'self' 'unsafe-inline' data:")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def run(base):
    options = webdriver.FirefoxOptions()
    options.add_argument("-headless")
    service = Service(executable_path=os.environ.get("GECKODRIVER"))
    with webdriver.Firefox(service=service, options=options) as driver:
        wait = WebDriverWait(driver, 10)
        def elements(css):
            return driver.find_elements("css selector", css)
        for width in (1360, 420):
            driver.set_window_size(width, 880)
            driver.get(base + "/")
            driver.refresh()
            assert not elements(".archive-preview")
            assert elements(".navbar")[0].is_displayed()
            assert elements(".landing-news-panel")[0].is_displayed()
            assert len(elements("h1")) == 1
            lead = elements(".landing-news-lead h3")[0]
            title, position = lead.text, lead.rect
            driver.execute_script("""
                const script = document.createElement("script");
                script.type = "module";
                script.src = document.querySelector('script[type="pending-module"]').src;
                document.head.appendChild(script);
            """)
            wait.until(lambda d: elements(".affiliate-ad-impression"))
            current = elements(".landing-news-lead h3")[0]
            assert current.text == title
            assert current.rect == position, (position, current.rect)
            assert not elements(".archive-preview")
            article = next((ROOT / "news").glob("*/index.html")).parent.name
            for path, selector in [
                ("results/", ".results-home-hero"),
                ("results/sx/2026/", ".results-year-hero"),
                ("results/sx/2006/", ".results-year-hero"),
                ("results/smx/2026/", ".results-year-hero"),
                ("race/philadelphia-2024-1423/", ".race-hero"),
                ("season/sx/2026/450/", ".season-dashboard-hero"),
                ("race/fox-raceway-at-pala-2023-1/", ".race-hero"),
                ("news/", ".notes-hero"),
                ("news/" + article + "/", ".notes-post-header"),
                ("riders/", ".riders-hub-header"),
                ("riders/letter/l/", ".name-grid"),
                ("race/anaheim-2005-973/", ".race-hero"),
                ("rider/malcolm-stewart-2916/results/", ".career-overview-table"),
                ("riders/?view=countries", ".countries-grid"),
                ("riders/Australia/", ".country-header"),
                ("track/MX/unadilla-mx-1/", ".track-profile-hero"),
                ("about/", ".about-hero"),
                ("leaderboards/", ".leaderboards-hero"),
                ("compare/", "h1"),
                ("rider/jett-lawrence-1755/", ".rider-profile-hero"),
            ]:
                url = base + "/" + path + ("&" if "?" in path else "?") + "freeze=1"
                driver.get(url)
                assert elements("[data-initial-layout]") and not elements(".archive-preview"), path
                assert elements(".navbar")[0].is_displayed(), path
                assert elements(selector) and elements(selector)[0].is_displayed(), path
                before = elements(selector)[0].rect["y"]
                if "view=countries" in path:
                    assert not elements(".archive-links") and not elements(".name-grid")[0].is_displayed()
                driver.execute_script("""
                    const script = document.createElement("script");
                    script.type = "module";
                    script.src = document.querySelector('script[type="pending-module"]').src;
                    document.head.appendChild(script);
                """)
                wait.until(lambda d: not elements("[data-initial-layout]"))
                assert elements(selector) and elements(selector)[0].is_displayed(), path
                after = elements(selector)[0].rect["y"]
                assert abs(after - before) < 2, (path, width, before, after)
                assert driver.execute_script("return document.documentElement.scrollWidth <= innerWidth"), (width, path)
                if path.startswith("race/"):
                    assert not elements(".archive-links")
                    assert elements(".race-quick-links a") and elements(".rider-stats .result-rider-identity")
                if path == "results/sx/2006/":
                    assert elements("a.schedule-row") and not elements(".archive-preview")
                if path == "results/":
                    assert elements('.archive-links a[href^="/track/"]')
                    assert not elements('.archive-links a:not([href^="/track/"])')
                    control = elements(".archive-collection > summary")[0]
                    assert not elements(".archive-group")[0].is_displayed()
                    control.click()
                    assert elements(".archive-group")[0].is_displayed()
                    control.click()
                if "view=countries" in path:
                    assert not elements(".archive-links") and len(elements(".countries-grid")) == 1
            driver.get(base + "/riders/letter/l/")
            wait.until(lambda d: elements(".name-grid a[href='/rider/jett-lawrence-1755']"))
            assert len(elements(".alphabet-nav a")) == 26
            elements(".alphabet-nav a")[0].click()
            wait.until(lambda d: elements(".letter-header") and elements(".letter-header")[0].text == "A")
            driver.back()
            wait.until(lambda d: elements(".letter-header") and elements(".letter-header")[0].text == "L")
            print("PASS: refresh before and after React at width", width, flush=True)
        for path in ("race/missing-999999999", "rider/missing-999999999/results", "race/missing-999999998"):
            driver.get(base + "/" + path)
            wait.until(lambda d: elements('[role="alert"]'))
            robots = elements('meta[name="robots"]')
            assert ("noindex" in robots[0].get_attribute("content")) == ("999999999" in path)
        driver.get(base + "/results/sx/2026/")
        wait.until(lambda d: d.execute_script("return !!window.finishSchedule"))
        assert len(elements("h1")) == 1
        assert elements("a.schedule-row")[0].is_displayed()
        assert elements('.archive-links a[href^="/season/sx/2026/"]')
        driver.execute_script("window.finishSchedule()")
        wait.until(lambda d: "Local test race" in elements("a.schedule-row")[0].text)
        assert not elements(".archive-preview")
        assert len(elements("h1")) == 1
        driver.execute_script("""document.querySelector('.archive-links a[href="/results"]').click()""")
        wait.until(lambda d: elements(".results-toggle-buttons button"))
        elements(".results-toggle-buttons button")[1].click()
        wait.until(lambda d: elements(".results-accordion:not([hidden]) .decade-header"))[0].click()
        wait.until(lambda d: elements('a.year-button[href="/results/mx/2026"]'))[0].click()
        wait.until(lambda d: "/results/mx/2026" in d.current_url)
        assert not elements(".archive-preview")
        wait.until(lambda d: elements('.archive-links a[href="/results"]'))
        assert elements(".archive-links")[0].rect["y"] >= driver.execute_script("return innerHeight") - 60
        driver.get(base + "/race/fox-raceway-at-pala-2023-1/")
        wait.until(lambda d: not elements('.archive-preview nav[aria-label="Main"]'))
        assert elements(".race-initial-results table")[0].is_displayed()
        assert len(elements("h1")) == 1
        driver.get(base + "/rider/jett-lawrence-1755/results/")
        wait.until(lambda d: elements(".rider-profile-page table"))
        assert elements("h1")[0].text.lower() == "jett lawrence"
        assert elements("table tbody tr a[href^='/race/']")
        assert elements('link[rel="canonical"]')[0].get_attribute("href") == "https://smxmuse.com/rider/jett-lawrence-1755/results"
        assert driver.title == "Jett Lawrence Race Results & History | smxmuse"
        driver.get(base + "/rider/jett-lawrence-1755/")
        wait.until(lambda d: elements(".rider-profile-page table"))
        assert driver.title == "Jett Lawrence Stats – Supercross & Motocross | smxmuse"
        assert "Supercross:" in elements('meta[name="description"]')[0].get_attribute("content")
        assert elements("h1")[0].text.lower() == "jett lawrence"
        print("PASS: profile metadata, rider detail snapshot,  delayed schedule, live handoff, client navigation, stale preview guard and delayed race")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f"http://127.0.0.1:{server.server_port}")
        finally:
            server.shutdown()
