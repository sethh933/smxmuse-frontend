import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { numericRiderDestination } from "../src/numericRiderRedirect.js";
import { legacyResponse } from "../redirect-api/resolve.js";

test("international spellings match the sitemap without changing section", () => {
  for (const name of ["cornelius-t-ndel", "cornelius-t%C3%B8ndel"]) {
    assert.equal(numericRiderDestination({ pathname: "/rider/" + name + "-5402/results" },
      5402, "Cornelius T\u00f8ndel"), "/rider/cornelius-tndel-5402/results");
  }
});

test("only the production www host changes, preserving the entire URL", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const hostname of ["www.smxmuse.com", "smxmuse.com", "localhost", "preview.azurestaticapps.net"]) {
    let next;
    runInNewContext(code, { URL, location: { hostname, href: "https://" + hostname + "//example.org/path?a=3#r", replace: url => next = url } });
    assert.equal(next, hostname === "www.smxmuse.com" ? "https://smxmuse.com//example.org/path?a=3#r" : undefined);
  }
});

const generated = new URL("../redirect-api/generated.json", import.meta.url);
test("built redirects keep canonical pages static and preserve rider tabs and filters",
  { skip: !existsSync(generated) && !process.env.CI }, () => {
    const archive = JSON.parse(readFileSync(generated));
    const { routes } = JSON.parse(readFileSync(new URL("../dist/staticwebapp.config.json", import.meta.url)));
    const prefixes = routes.filter(r => r.rewrite === "/api/legacy").map(r => r.route.slice(0,-1));
    const routed = path => prefixes.some(prefix => path.startsWith(prefix));
    const request = (path, method = "GET") => legacyResponse({ method,
      headers: new Headers({"x-ms-original-url": "https://smxmuse.com" + path + "?year=2022"}),
    }, archive);
    for (const [source, target] of Object.entries(archive.destinations)) {
      assert.ok(!routed(target), target);
      assert.ok(routed(source), source);
      assert.equal(request(source).headers.Location, target + "?year=2022");
    }
    for (const [source, target] of Object.entries({
      "/track/1/145": "/track/SX/three-rivers-stadium-145",
      "/race/12": "/race/fox-raceway-at-pala-2022-12",
      "/race/pontiac-silverdome-1992-1186": "/race/pontiac-1992-1186",
      "/race/the-dome-at-america-s-center-2012-862": "/race/st-louis-2012-862",
      "/rider/791/results": "/rider/ricky-dietrich-791/results",
      "/rider/1755/points/": "/rider/jett-lawrence-1755/points",
    })) {
      assert.ok(routed(source), source);
      assert.equal(request(source).status, 301);
      assert.equal(request(source,"HEAD").headers.Location, target + "?year=2022");
    }
    for (const invalid of ["/race/9999999", "/rider/791/foo", "/api/legacy", "//other.com"]) {
      assert.equal(request(invalid).body, archive.shell);
    }
  });

test("missing IDs require confirmation, outages stay retryable, known redirects skip the API", async () => {
  const { resolveRequest } = await import("../redirect-api/resolve.js");
  const archive = { destinations: {"/race/12": "/race/example-2022-12"}, shell: "<html></html>", apiBase: "https://api.example" };
  const request = path => ({method:"GET", headers:new Headers(), url:"https://smxmuse.com"+path});
  let calls = 0;
  const lookup = async url => {
    calls++;
    assert.equal(url,"https://api.example/seo/record/rider/999");
    return Response.json({exists:false});
  };
  assert.equal((await resolveRequest(request("/race/12"),archive,lookup)).status,301);
  assert.equal(calls,0);
  const missing = await resolveRequest(request("/rider/999/results"),archive,lookup);
  assert.equal(missing.status,404);
  assert.equal(missing.headers["X-Robots-Tag"],"noindex");
  assert.equal(calls,1);
  const fresh = await resolveRequest(request("/race/13"),archive,async () => Response.json({exists:true}));
  assert.equal(fresh.status,200);
  for (const failure of [async () => {throw new Error("offline")}, async () => new Response("",{status:500})]) {
    const retry = await resolveRequest(request("/race/13"),archive,failure);
    assert.equal(retry.status,503);
    assert.ok(!retry.headers["X-Robots-Tag"]);
  }
});
