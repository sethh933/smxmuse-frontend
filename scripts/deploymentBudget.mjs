import { readdir, stat } from "node:fs/promises";
import path from "node:path";

// Below Azure's 15,000 files and 250 MB single-environment Free limits.
// Lower stage budgets prevent an unintended jump in directory count.
const stages = { archive: 6000, baseline: 2500, first: 3200, medium: 7000, full: 13500 };

export function checkBudget(stage, files, bytes) {
  if (!Object.hasOwn(stages, stage)) throw new Error("Unknown coverage stage: " + stage);
  if (files > stages[stage] || bytes > 200_000_000) {
    throw new Error(`Deployment stopped: ${stage} has ${files} files and ${bytes} bytes. Reduce PRERENDER_COVERAGE before retrying.`);
  }
}

export async function verifyOutput(root, stage) {
  let files = 0, bytes = 0;
  async function scan(dir) {
    for (const entry of await readdir(dir, {withFileTypes:true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await scan(file);
      else {
        files++;
        bytes += (await stat(file)).size;
      }
    }
  }
  await scan(root);
  checkBudget(stage, files, bytes);
  console.log(`Deployment check: ${stage}, ${files} files, ${(bytes / 1e6).toFixed(2)} MB.`);
}
