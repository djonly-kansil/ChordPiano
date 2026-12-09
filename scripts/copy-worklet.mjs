import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public", { recursive: true });
copyFileSync(
  "node_modules/spessasynth_lib/dist/spessasynth_processor.min.js",
  "public/spessasynth_processor.min.js",
);
