// Bundles the viewer into `dist/` for pages that cannot load modules from
// files, such as a deck saved as one HTML file and opened from disk:
//
//   node build/bundle.mjs
//
// writes `dist/slideviewer.js`, one ES module with no imports, and
// `dist/slideviewer.css`, every sheet of `src/css/slideviewer-index.css` in
// one. esbuild is fetched by npx the first time; nothing is installed in
// the repository.
import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ESBUILD = "esbuild@0.24.2";
const BANNER = "/* SlideViewer. Copyright (c) 2024-2026 frostybee. MIT License. */";

/** Runs esbuild with `args`, fixed strings, from the repository root. */
function esbuild(args) {
  execSync(`npx --yes ${ESBUILD} ${args.join(" ")}`, { cwd: root, stdio: "inherit" });
}

mkdirSync(join(root, "dist"), { recursive: true });
esbuild([
  "src/js/SlideViewer.js",
  "--bundle",
  "--format=esm",
  "--minify",
  "--target=es2022",
  `"--banner:js=${BANNER}"`,
  "--outfile=dist/slideviewer.js",
]);
esbuild([
  "src/css/slideviewer-index.css",
  "--bundle",
  "--minify",
  `"--banner:css=${BANNER}"`,
  "--outfile=dist/slideviewer.css",
]);
console.log("dist/slideviewer.js, dist/slideviewer.css");
