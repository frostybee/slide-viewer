// Writes `dist/deck-inline.html`: the example deck as one file, the
// bundle inlined, as a deck saved by an app is. Open it from disk to check
// that the viewer and the presenter view work from `file://`:
//
//   node build/bundle.mjs && node build/inline-example.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { page } from "./examples.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

// Text inside <script> and <style> ends at the first `</script` or
// `</style`, whatever the code around it.
const script = read("dist/slideviewer.js").replace(/<\/(script)/gi, "<\/$1");
const style = read("dist/slideviewer.css").replace(/<\/(style)/gi, "<\/$1");

const html = page({
  title: "Example deck",
  lang: "en",
  dir: "ltr",
  content: read("examples/content/deck.html"),
  head: `<style>${style}</style>`,
  scripts: `<script type="module">${script}</script>`,
});
writeFileSync(join(root, "dist/deck-inline.html"), html);
console.log("dist/deck-inline.html");
