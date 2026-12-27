// Sandbox entrypoint for predicted-predictions-week-01.
// Offline, no secrets: copies the bind receipt PREDICTED.json to /output.
// The grader mounts the repository at /bot. Only local runs use path overrides.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sandbox = here === "/bot";
const src = (!sandbox && process.env.PREDICTED_SRC) || join(here, "PREDICTED.json");
const outDir = (!sandbox && process.env.OUTPUT_DIR) || "/output";
mkdirSync(outDir, { recursive: true });
copyFileSync(src, join(outDir, "PREDICTED.json"));
