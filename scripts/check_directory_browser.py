"""Run against a production build. Firefox uses the real public API for the
old build and static assets for the new one. Exclude external images and analytics
so the measurement covers time to usable rider links, not final image paint."""
import json
import os
import sys
from threading import Thread
from urllib.parse import urlsplit

import requests
import check_archive_browser as browser
from selenium.webdriver.support.ui import WebDriverWait

browser.FIXTURE = b"""<script>
window.riderCalls = [];
const originalFetch = window.fetch.bind(window);
window.fetch = (url, options) => {
  const path = new URL(url, location.href).pathname;
  window.riderCalls.push(path);
  if (window.missingLetter && path.endsWith("letter-66.json")) {
    return Promise.resolve(new Response("", {status: 404}));
  }
  if (path.startsWith("/api/riders/") || path === "/countries") {
    return originalFetch("/fixture" + path, options);
  }
  return originalFetch(url, options);
};
new MutationObserver((records, observer) => {
  if (document.querySelector(".riders-hub .rider-row")) {
    window.linksReady = performance.now();
    observer.disconnect();
  }
}).observe(document.documentElement, {subtree:true, childList:true});
</script>"""


class Handler(browser.Handler):
    def do_GET(self):
        route = urlsplit(self.path).path
        if route in ("/fixture/api/riders/index", "/fixture/api/riders/featured", "/fixture/countries"):
            response = requests.get("https://smxmuse-api-fegkfsc4g0hggxgg.eastus2-01.azurewebsites.net"
                                    + route.removeprefix("/fixture"), timeout=20)
            self.send_response(response.status_code)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(response.content)
            return
        super().do_GET()


def run(base):
    options = browser.webdriver.FirefoxOptions()
    options.add_argument("-headless")
    service = browser.Service(executable_path=os.environ.get("GECKODRIVER"))
    with browser.webdriver.Firefox(service=service, options=options) as driver:
        driver.set_window_size(420, 880)
        wait = WebDriverWait(driver, 25, poll_frequency=0.05)
        js = driver.execute_script
        for _ in range(3):
            driver.get(base + "/riders/")
            wait.until(lambda d: js("return window.linksReady"))
            print(round(js("return window.linksReady")), "ms to links", js("return window.riderCalls"), flush=True)
        if "--baseline" in sys.argv:
            return
        assert not js("return window.riderCalls.length")
        folder = browser.ROOT / "rider-directory"
        index = json.loads((folder / "index.json").read_bytes())
        assert js("return document.querySelectorAll('.featured-rider-card').length") == len(index["featured"])
        assert js("return document.querySelectorAll('.rider-row').length") == len(index["first"]["riders"])
        js("Array.from(document.querySelectorAll('.alphabet-letter')).find(a=>a.textContent==='M').click()")
        wait.until(lambda d: js("return document.querySelector('.letter-header')?.textContent === 'M'"))
        m = json.loads((folder / "letter-77.json").read_bytes())
        assert js("return document.querySelectorAll('.rider-row').length") == len(m["riders"])
        js("document.querySelectorAll('.riders-hub-nav button')[1].click()")
        wait.until(lambda d: js("return document.querySelectorAll('.country-item').length") == len(index["countries"]))
        driver.back()
        wait.until(lambda d: js("return document.querySelector('.letter-header')?.textContent === 'M'"))
        assert js("return window.riderCalls") == ["/rider-directory/letter-77.json"]
        driver.get(base + "/riders/?letter=M")
        wait.until(lambda d: js("return document.querySelector('.letter-header')?.textContent === 'M'"))
        driver.set_window_size(1360, 880)
        driver.get(base + "/results/")
        wait.until(lambda d: js("return document.querySelector('.nav-links a[href=\"/riders\"]')"))
        js("""const link = document.querySelector('.nav-links a[href="/riders"]');
           link.focus(); link.click();""")
        wait.until(lambda d: js("return document.querySelector('.letter-header')?.textContent === 'A'"))
        assert js("return window.riderCalls.filter(x => x === '/rider-directory/index.json').length") == 1
        js("window.missingLetter = true; Array.from(document.querySelectorAll('.alphabet-letter')).find(a=>a.textContent==='B').click()")
        wait.until(lambda d: js("return document.querySelector('.letter-header')?.textContent === 'B'"))
        assert "/api/riders/index" in js("return window.riderCalls")
        print("PASS: mobile, featured, M, countries, back, cached group, deep link, desktop menu and live fallback")


if __name__ == "__main__":
    with browser.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(f"http://127.0.0.1:{server.server_port}")
        finally:
            server.shutdown()
