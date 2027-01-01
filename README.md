# SlideViewer

A zero-dependency, vanilla JavaScript component that converts web page content into an interactive slide presentation. Built with native ES modules and CSS custom properties.

## Features

- Splits page content into slides at configurable breakpoints (headings, horizontal rules), or takes slides already split into `<section>` elements
- Fragments revealed one step at a time, speaker notes, and a presenter view in a second window
- Right-to-left decks: the layout and the arrow keys follow the page's `dir`
- Table of contents sidebar with slide navigation
- In-slide search with highlighting
- Reading mode (scrollable single-page view)
- 6 color themes (Default, Dracula, GitHub, Discord, One Dark, Ocean) with light/dark variants
- Bookmarks with per-page persistence
- Laser pointer / annotation tool with freehand, circle, rectangle, and line shapes
- Font size adjustment (60% to 500%)
- Fullscreen support
- Thumbnail overview grid
- Mobile-responsive with dropdown menu
- Keyboard shortcuts (press `?` to see all)
- ARIA labels, focus trapping, and screen reader announcements

## Files

### JavaScript (`js/`)

| File | Description |
|------|-------------|
| `SlideViewer.js` | Main orchestrator. Parses content into slides, handles navigation. |
| `BookmarkManager.js` | Per-URL bookmark persistence via localStorage |
| `FontManager.js` | Font size adjustment with CSS custom property `--font-scale` |
| `FullscreenManager.js` | Cross-browser Fullscreen API wrapper |
| `KeyboardHelpManager.js` | `?`-triggered keyboard shortcuts modal |
| `LaserPointerManager.js` | Canvas-based annotation overlay |
| `MobileMenuManager.js` | Mobile dropdown menu and compact navigation |
| `ReadingModeManager.js` | Toggle between paginated slides and scroll view |
| `SearchManager.js` | Slide search with debounced input and match highlighting |
| `ThemeManager.js` | Named theme management with light/dark variants |
| `ThemeToggleManager.js` | Independent light/dark toggle |
| `ThemeUIController.js` | Theme selector dropdown and mobile cycle button |
| `ThumbnailManager.js` | Slide overview grid |
| `TOCManager.js` | Table of contents sidebar for both slide and reading modes |
| `FragmentManager.js` | Fragments of the slide on screen, step by step |
| `PresenterManager.js` | Presenter view in a second window, kept in step with the deck |

### CSS (`css/`)

| File | Description |
|------|-------------|
| `slideviewer-index.css` | Aggregator (import this one file to get everything) |
| `slideviewer.css` | Layout, typography, navigation, and core styles |
| `slideviewer-themes.css` | Theme definitions and CSS custom properties |
| `slideviewer-modals.css` | Search, go-to-slide, laser pointer, and keyboard help modals |
| `slideviewer-toc.css` | Table of contents sidebar styles |
| `slideviewer-bookmarks.css` | Bookmark panel and indicators |
| `slideviewer-decks.css` | Fragments, speaker notes, the presenter view, right-to-left motion |

### Bundle (`dist/`) and examples

| File | Description |
|------|-------------|
| `dist/slideviewer.js` | The whole viewer as one ES module with no imports, made by `build/bundle.mjs` |
| `dist/slideviewer.css` | Every sheet in one file |
| `dist/deck-inline.html` | The example deck as one file, for opening from disk (`build/inline-example.mjs`) |
| `examples/deck.html`, `examples/deck-rtl.html` | Pre-split example decks, made from `examples/content/` by `build/examples.mjs` |
| `examples/host.html` | A page that frames `deck.html` and drives it with host messages |

## Usage

### 1. Include the CSS

```html
<link rel="stylesheet" href="path/to/slideviewer/css/slideviewer-index.css">
```

Or via CSS `@import`:
```css
@import "path/to/slideviewer/css/slideviewer-index.css";
```

### 2. Add the modal markup

Copy the template from `examples/modal-template.html` into your page. Customize the `data-*` attributes on `#slide-viewer-modal`:

| Attribute | Default | Description |
|-----------|---------|-------------|
| `data-container-selector` | `.sl-markdown-content, main .content, article` | CSS selector for the content element to convert |
| `data-slide-breakers` | `hr, h1, h2, h3` | Elements that mark slide boundaries |
| `data-exclude-elements` | `script, style, noscript` | Elements to strip from slides |
| `data-include-starlight` | `true` | Include Starlight-style fallback selectors |
| `data-content-filter` | (empty) | Additional content filter selector |
| `data-slide-title` | `Slide Viewer Component` | Title for the presentation |

### 3. Add a trigger button

```html
<button id="start-slideshow">Start Slideshow</button>
```

### 4. Load the JavaScript

```html
<script type="module">
  async function initSlideViewer() {
    const { SlideViewer } = await import('path/to/slideviewer/js/SlideViewer.js');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('slide-viewer-modal');
    const startButton = document.getElementById('start-slideshow');
    if (modal && startButton) {
      initSlideViewer();
    }
  });
</script>
```

## Pre-split decks

An app that writes the deck itself, such as Sarde Maker, gives each slide as
a `<section class="fb-slide">` directly inside the container and turns on
the options it needs with `data-*` attributes on `#slide-viewer-modal`.
Without these attributes the viewer splits the page as before.

```html
<div class="deck-source" hidden>
  <section class="fb-slide" data-md-start="0" data-md-end="120" data-minutes="5">
    <h2>What happens on a request?</h2>
    <ul>
      <li>The browser sends a request</li>
      <li class="fb-slide__fragment">The server runs the route</li>
    </ul>
    <aside class="fb-slide__notes">Ask what a route is.</aside>
  </section>
</div>
<div id="slide-viewer-modal" class="fb-slide__modal hidden"
  data-container-selector=".deck-source"
  data-slides="sections" data-overview="false" data-standalone="true"
  data-hash="true" data-host-messages="true" data-theme="sarde">
  …the rest of examples/modal-template.html…
</div>
```

| Attribute | Effect |
|-----------|--------|
| `data-slides="sections"` | Each direct `<section class="fb-slide">` child of the container is one slide, kept whole with its attributes |
| `data-overview="false"` | No overview slide first, so slide indices match the sections; the thumbnails button is hidden |
| `data-standalone="true"` | Opens on load; with no `data-exit-url`, the close button is hidden and the deck stays open |
| `data-hash="true"` | Keeps the place in the address as `#/N` or `#/N.F` (slide and fragment, from 1), opens there, and follows edits to the address |
| `data-start-slide` | The slide (from 1) to open on when the address names none |
| `data-host-messages="true"` | In a frame, takes commands from the parent window and posts every move to it (below) |
| `data-theme="sarde"` | Draws in the `--sarde-*` colours of the page and hides the theme picker and the light/dark toggle |

**Fragments:** an element with the class `fb-slide__fragment` appears at a
step of its slide. Without `data-fragment-index` the fragments take steps
1, 2, 3, … in document order; with it, every fragment of that index appears
at that step. `data-fragment-only="2"`, `"2-3"` or `"2-"` shows an element at
those steps only, taking no room at the others. The progress bar counts
steps; thumbnails, the reading mode and the search show every fragment.

**Speaker notes:** `<aside class="fb-slide__notes">` never shows on the slide
and is left out of the search. `N` shows the current slide's notes in a strip
under it.

**Presenter view:** `P` opens a second window with the current slide, the
next step, the notes, the elapsed time, the clock, and, when slides carry
`data-minutes`, the time planned up to this slide. The two windows stay at the
same place: keys work in either. They talk over a `BroadcastChannel` and by
`postMessage`, so the view also works from a deck opened as a file.

**Right to left:** the viewer takes `dir` from the closest element around the
container that has one, or from `<html>`. In a right-to-left deck the layout
mirrors and the Left arrow moves forward.

### Host API

`window.slideViewer` is the viewer. A host page can call:

| Call | Effect |
|------|--------|
| `current()` | `{slide, fragment, slides}`: the slide (from 0), the fragment step, and the number of slides |
| `goTo(slide, fragment = 0)` | Shows that slide at that step |
| `revealAll(on)` | Shows every slide as at its last step, as an editor preview does, or steps again |

Every move dispatches `slideviewer:slidechange` on `document`, with the detail
`{slide, fragment, fragments, slides}`.

With `data-host-messages="true"` in a frame, the deck accepts these messages
from the parent window:

- `{type: "slideviewer:goto", slide, fragment}`
- `{type: "slideviewer:reveal-all", on}`

It posts these to the parent window:

- `{type: "slideviewer:slidechange", slide, fragment, fragments, slides}` after every move
- `{type: "slideviewer:source", start, end, slide}` when a click lands in an element with `data-md-start`, giving the nearest such element's `data-md-start` and `data-md-end`

`examples/host.html` drives `examples/deck.html` this way.

### Building the bundle

A deck saved as one HTML file cannot load modules from other files, so it
inlines the bundle. Rebuild it after changing `js/` or `css/`:

```sh
node build/bundle.mjs           # dist/slideviewer.js, dist/slideviewer.css
node build/inline-example.mjs   # dist/deck-inline.html
node build/examples.mjs         # examples/deck.html, examples/deck-rtl.html
```

`build/bundle.mjs` runs esbuild through `npx`, which downloads it the first
time; the repository installs nothing.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Arrow Left/Right` | Back/Forward a step: the next fragment, else the next slide (swapped in a right-to-left deck) |
| `Page Up/Page Down` | Back/Forward a step |
| `Space`, `Enter` | Forward a step |
| `Backspace` | Back a step |
| `N` | Show or hide the speaker notes |
| `P` | Open the presenter view (pre-split decks) |
| `Home/End` | First/Last slide |
| `G` | Go to slide number |
| `/`, `F` | Open search |
| `L` | Toggle laser pointer |
| `S` | Toggle laser pointer settings |
| `B` | Toggle bookmark on current slide |
| `Shift+B` | Toggle bookmark panel |
| `T` | Cycle theme |
| `?` | Show keyboard shortcuts |
| `Escape` | Close viewer / Close modal |

## License

MIT. See [LICENSE](LICENSE).
