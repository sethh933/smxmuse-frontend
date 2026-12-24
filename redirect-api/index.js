import { app } from "@azure/functions";
import { readFileSync } from "node:fs";
import { resolveRequest } from "./resolve.js";

const archive = JSON.parse(readFileSync(new URL("./generated.json", import.meta.url), "utf8"));
app.http("legacy", {
  methods: ["GET", "HEAD"],
  authLevel: "anonymous",
  handler: request => resolveRequest(request, archive),
});
