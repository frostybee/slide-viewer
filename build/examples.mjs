// Writes the example decks of `examples/` from the shell markup in
// `examples/modal-template.html` and the slides in `examples/content/`:
//
//   node build/examples.mjs
//
// Each deck is a pre-split page (`data-slides="sections"`) that loads the
// unbundled source, for checking the viewer over a local web server.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The viewer's shell markup with `attributes` on `#slide-viewer-modal`. */
export function shell(attributes) {
  const template = readFileSync(join(root, "examples/modal-template.html"), "utf8");
  const markup = template.replace(/^<!--[\s\S]*?-->\s*/, "");
  const open = /<div\s+id="slide-viewer-modal"[\s\S]*?>/;
  const attrs = Object.entries(attributes)
    .map(([name, value]) => `  ${name}="${value}"`)
    .join("\n");
  return markup.replace(
    open,
    `<div\n  id="slide-viewer-modal"\n  class="fb-slide__modal hidden"\n${attrs}\n>`
  );
}

/** A whole page: `content` (the sections) and the shell, in `lang`/`dir`. */
export function page({ title, lang, dir, content, head = "", scripts, theme }) {
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${head}
</head>
<body>
<div class="deck-source" hidden>
${content.trim()}
</div>
${shell({
  "data-container-selector": ".deck-source",
  "data-slides": "sections",
  "data-overview": "false",
  "data-standalone": "true",
  "data-hash": "true",
  "data-host-messages": "true",
  "data-slide-title": title,
  ...(theme ? { "data-theme": theme } : {}),
})}
${scripts}
</body>
</html>
`;
}

const decks = [
  { file: "deck.html", content: "content/deck.html", title: "Example deck", lang: "en", dir: "ltr" },
  {
    file: "deck-rtl.html",
    content: "content/deck-rtl.html",
    title: "عرض تجريبي",
    lang: "ar",
    dir: "rtl",
    // In a course's colours, as a Sarde deck is: the Modern theme's.
    theme: "sarde",
    style: ":root { --sarde-accent: #23373B; --sarde-ink: #1A1A1A; --sarde-muted: #5F6B6D; --sarde-quiet: rgb(246 246 246); --sarde-rule: rgb(205 205 205); }",
  },
];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const deck of decks) {
    const content = readFileSync(join(root, "examples", deck.content), "utf8");
    const html = page({
      ...deck,
      content,
      head:
        '<link rel="stylesheet" href="../src/css/slideviewer-index.css">' +
        (deck.style ? `
<style>${deck.style}</style>` : ""),
      scripts: '<script type="module" src="../src/js/SlideViewer.js"></script>',
    });
    writeFileSync(join(root, "examples", deck.file), html);
    console.log(`examples/${deck.file}`);
  }
}
