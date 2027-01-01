<h1 align="center">SlideViewer</h1>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/JavaScript-ES_modules-f7df1e" alt="JavaScript: ES modules">
  <img src="https://img.shields.io/badge/Dependencies-none-brightgreen" alt="Dependencies: none">
</p>

<p align="center">
  <a href="#add-slideviewer-to-a-website"><strong>Get started</strong></a> &middot;
  <a href="#configure-the-viewer">Options</a> &middot;
  <a href="#writing-slides">Writing slides</a> &middot;
  <a href="#keyboard-shortcuts">Keyboard shortcuts</a>
</p>

<p align="center">
  Turns the content of a web page into a full-screen slide deck in the browser. Write a normal page, mark where each slide starts with headings or horizontal rules, and the viewer adds navigation, search, and themes.
</p>

SlideViewer is plain JavaScript and CSS with no dependencies. [Sarde](https://github.com/getsarde/sarde), a static site generator, uses it for its slide decks.

## Contents

- [Add SlideViewer to a website](#add-slideviewer-to-a-website)
- [How it works](#how-it-works)
- [Writing slides](#writing-slides)
- [Opening and closing the deck](#opening-and-closing-the-deck)
- [Configure the viewer](#configure-the-viewer)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Controlling the deck from code](#controlling-the-deck-from-code)
- [Development](#development)

## Features

- Slides made from the page's own content, or from `<section>` elements that are already split
- Table of contents, thumbnail overview, and search with highlighted matches
- Fragments that appear one step at a time, speaker notes, and a presenter view in a second window
- Reading mode, which shows the whole deck as one scrolling page
- Six color themes, each with a light and a dark variant
- Bookmarks, text size from 60% to 500%, fullscreen, and a laser pointer that draws on slides
- Right-to-left decks
- A compact toolbar and menu on small screens
- Focus trapping, ARIA labels, and screen reader announcements

## Add SlideViewer to a website

1. Copy `dist/slideviewer.js` and `dist/slideviewer.css` into your site, or [load them from a CDN](#loading-from-a-cdn).
2. Create a page with your content, a start button, and the viewer's markup:

   ```html
   <!doctype html>
   <html lang="en">
   <head>
     <meta charset="utf-8">
     <title>The water cycle</title>
     <link rel="stylesheet" href="slideviewer.css">
   </head>
   <body>
     <button type="button" id="start-slideshow">Start slideshow</button>

     <article>
       <h2>Evaporation</h2>
       <p>The sun heats water, which rises as vapor.</p>

       <h2>Condensation</h2>
       <p>The vapor cools and forms clouds.</p>
     </article>

     <!-- Paste the contents of examples/modal-template.html here. -->

     <script type="module" src="slideviewer.js"></script>
   </body>
   </html>
   ```

3. In the pasted markup, set the attributes of `#slide-viewer-modal` that describe your page:

   ```html
   data-container-selector="article"
   data-slide-breakers="h2"
   data-slide-title="The water cycle"
   ```

   [Configure the viewer](#configure-the-viewer) shows the other options, such as elements to leave out of the slides.

4. Open the page through a web server and select **Start slideshow**.

The deck has three slides: an overview with a thumbnail of each slide, then "Evaporation" and "Condensation".

### Loading from a CDN

jsDelivr serves the built files from this repository, so a page can use them without copying them:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/frostybee/slide-viewer@v1.1.0/dist/slideviewer.css">
<script type="module" src="https://cdn.jsdelivr.net/gh/frostybee/slide-viewer@v1.1.0/dist/slideviewer.js"></script>
```

The address names a version, so the files stay the same until you change it. The page still needs the markup from `examples/modal-template.html`. Use the template of the same version.

### Starting the viewer

Loading `slideviewer.js` creates the viewer. There is no constructor to call and no options object: every setting is a `data-*` attribute on `#slide-viewer-modal`. The running viewer is available as `window.slideViewer`, which [code on the page can control](#controlling-the-deck-from-code).

The viewer's markup must be in the page before the script runs, and the content must be there before the deck opens. On a site that adds them with JavaScript, load the script afterwards:

```js
// After the content and the viewer's markup are in the page
await import("/slideviewer.js");
```

### Opening the page from disk

Browsers do not load a JavaScript module file from a page opened from disk. To make a deck that works as a single file, put the contents of `dist/slideviewer.js` and `dist/slideviewer.css` inline in the page. `dist/deck-inline.html` is an example, and `build/inline-example.mjs` shows how to escape the two files.

## How it works

The script needs two things in the page:

- **The markup:** an element with the ID `slide-viewer-modal` that holds the toolbar, panels, and dialogs. The script does not create these. It finds each one by its ID, so keep the IDs and the `fb-slide__` classes when you change the template.
- **The content:** the first element that matches `data-container-selector`.

When the deck opens for the first time, the viewer:

1. Copies the content. The page itself does not change.
2. Removes the elements that match `data-exclude-elements` from the copy.
3. Splits the copy into slides.
4. Adds an overview slide at the start, unless `data-overview="false"`.
5. Builds the table of contents and the search data.

Because slides are copies, event listeners that a script added to the original elements do not work inside the deck. A page can have one viewer.

## Writing slides

### Splitting a page

`data-slide-breakers` is a list of selectors, separated by commas. Each matching element starts a new slide:

- A heading becomes the first element of the slide it starts.
- Any other element, such as `<hr>`, only marks the boundary and does not appear.

Only the direct children of the content element are checked, so a heading inside a `<div>` does not start a slide. Content before the first match becomes its own slide, and empty slides are dropped. When nothing matches, the whole content is one slide.

### Pre-split decks

An app that generates the deck can write each slide itself. Set `data-slides="sections"` and make each slide a `<section class="fb-slide">` directly inside the container:

```html
<div class="deck-source" hidden>
  <section class="fb-slide" data-minutes="5">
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
  data-slides="sections"
  data-overview="false"
  data-standalone="true">
  <!-- The rest of examples/modal-template.html -->
</div>
```

### Fragments

Add the class `fb-slide__fragment` to an element to reveal it at a later step of its slide. Fragments work in both kinds of deck.

| Attribute | Effect |
|-----------|--------|
| None | The fragments of a slide appear at steps 1, 2, 3, and so on, in document order. |
| `data-fragment-index="2"` | The fragment appears at step 2. Fragments with the same index appear together. |
| `data-fragment-only="2"` | The element shows at step 2 only and takes no room at the others. `"2-3"` sets a range, and `"2-"` means from step 2 on. |

The progress bar counts steps. Thumbnails, reading mode, and search include every fragment.

### Speaker notes

Put notes in `<aside class="fb-slide__notes">`. The deck never shows them on the slide, and search leaves them out. Press `N` to show the current slide's notes in a strip below it.

The deck hides notes only inside the viewer. If the original content is visible on the page, hide them there with your own CSS.

### Presenter view

In a pre-split deck, press `P` to open a second window with the current slide, the next step, the notes, the elapsed time, and the clock. When slides have `data-minutes`, it also shows the time planned up to the current slide. Moving in either window moves both.

The browser must allow the page to open a window. The presenter view also works in a deck opened from disk.

### Right-to-left decks

The deck takes its direction from the closest `dir` attribute around the content, or from `<html>`. In a right-to-left deck the layout is mirrored and the left arrow key moves forward.

## Opening and closing the deck

| | With a start button | Standalone |
|---|---|---|
| **Set up with** | An element with the ID `start-slideshow` | `data-standalone="true"` |
| **Opens** | When the reader selects the button, in fullscreen | When the page loads |
| **Closes** | Back to the page | Goes to `data-exit-url` |

Use standalone mode for a page that is only a deck. Without `data-exit-url`, a standalone deck has no close button and stays open.

## Configure the viewer

### Passing options

Pass options as `data-*` attributes on the `#slide-viewer-modal` element, which is the first element of the pasted template. Keep everything inside the element as it is.

```html
<div id="slide-viewer-modal" class="fb-slide__modal hidden"
  data-container-selector="#lesson"
  data-slide-breakers="h2, hr"
  data-exclude-elements="script, style, noscript, .comments, .ad, nav"
  data-slide-title="The water cycle"
  data-start-slide="2"
  data-hash="true">
  <!-- The rest of examples/modal-template.html -->
</div>
```

| Option in this example | What it does |
|------------------------|--------------|
| `data-container-selector="#lesson"` | Makes slides from the element with the ID `lesson`. |
| `data-slide-breakers="h2, hr"` | Starts a new slide at each `<h2>` and each `<hr>`. |
| `data-exclude-elements="…, .comments, .ad, nav"` | Leaves comments, ads, and navigation out of the slides. They stay on the page. |
| `data-slide-title="The water cycle"` | Sets the title of the overview slide. |
| `data-start-slide="2"` | Opens on the first content slide instead of the overview. |
| `data-hash="true"` | Keeps the current slide in the address, so a reader can link to it. |

`data-container-selector`, `data-slide-breakers`, and `data-exclude-elements` take CSS selectors, separated by commas. Your value replaces the default list, so include `script, style, noscript` when you exclude more elements.

Set the options before the script loads. The viewer does not follow later changes to them.

### Setting options from JavaScript

The viewer does not take an options object. To choose options in code, set the same attributes through `dataset`, then load the script:

```js
const viewer = document.getElementById("slide-viewer-modal");
viewer.dataset.containerSelector = "#lesson";
viewer.dataset.excludeElements = "script, style, noscript, .comments, .ad";

await import("/slideviewer.js");
```

Run this code in a module script, and do not also load `slideviewer.js` with a `<script>` tag. In `dataset`, an attribute name loses `data-` and is written in camel case, so `data-slide-breakers` becomes `slideBreakers`.

### Common setups

An article that readers can also open as slides, with a new slide at each `<h2>` and `<hr>`:

```html
<div id="slide-viewer-modal" class="fb-slide__modal hidden"
  data-container-selector="article"
  data-slide-breakers="h2, hr"
  data-slide-title="The water cycle">
  <!-- The rest of examples/modal-template.html -->
</div>
```

This page also needs a button with the ID `start-slideshow`.

A page that is only a deck, which opens by itself and returns to a list of lectures when closed:

```html
<div id="slide-viewer-modal" class="fb-slide__modal hidden"
  data-container-selector="article"
  data-slide-breakers="hr"
  data-slide-title="Lecture 3: The water cycle"
  data-standalone="true"
  data-exit-url="/lectures/"
  data-hash="true">
  <!-- The rest of examples/modal-template.html -->
</div>
```

With `data-hash="true"`, a link such as `/lectures/water-cycle/#/4` opens the deck on its fourth slide.

### All options

The defaults apply when an attribute is missing. `examples/modal-template.html` sets its own values for some of them, so check those after you paste it.

#### Content

| Attribute | Default | Description |
|-----------|---------|-------------|
| `data-container-selector` | `.sl-markdown-content, main .content, article` | Selector of the element to turn into slides. |
| `data-slide-breakers` | `hr, h1, h2, h3` | Elements that start a new slide. |
| `data-exclude-elements` | `script, style, noscript` | Elements to leave out of the slides. |
| `data-include-starlight` | `true` | When the container is not found, try the selectors `.sl-markdown-content`, `main .content`, `article`, `main`, and `.content`. |
| `data-slides` | (none) | `sections` takes each `<section class="fb-slide">` as a slide. See [Pre-split decks](#pre-split-decks). |
| `data-overview` | `true` | `false` leaves out the overview slide, so slide numbers match the content, and hides the thumbnails button. |
| `data-slide-title` | `Slide Viewer Component` | Title of the overview slide. |

The template also has `data-content-filter`, which has no effect.

#### Behavior

| Attribute | Default | Description |
|-----------|---------|-------------|
| `data-standalone` | `false` | `true` opens the deck when the page loads. |
| `data-exit-url` | (none) | Where closing a standalone deck goes. |
| `data-start-slide` | `1` | The slide to open on, counting from 1. |
| `data-hash` | `false` | `true` keeps the position in the address as `#/N`, or `#/N.F` with a fragment step. The deck opens there and follows changes to the address. |
| `data-theme` | (none) | `sarde` takes the deck's colors from the page's `--sarde-*` CSS variables, and hides the theme picker and the light/dark button. |
| `data-host-messages` | `false` | `true` exchanges messages with the parent window when the page is in a frame. See [From a parent window](#from-a-parent-window). |

### Saved settings

The viewer keeps the reader's theme, light/dark choice, text size, laser pointer settings, and bookmarks in `localStorage`. Bookmarks are saved per page path. The other settings apply to every deck on the same site.

## Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Arrow Right`, `Page Down`, `Space`, `Enter` | Next fragment or slide |
| `Arrow Left`, `Page Up`, `Backspace` | Previous fragment or slide |
| `Home` / `End` | First / last slide |
| `G` | Go to a slide number |
| `/`, `F` | Search |
| `T` | Next theme |
| `B` | Bookmark the current slide |
| `Shift+B` | Show or hide the bookmarks panel |
| `L` | Turn the laser pointer on or off |
| `S` | Laser pointer settings, while the pointer is on |
| `N` | Show or hide the speaker notes |
| `P` | Open the presenter view, in a pre-split deck |
| `?` | Show the shortcuts |
| `Escape` | Close the open dialog, or the deck |

The left and right arrow keys swap in a right-to-left deck.

`Space`, `Enter`, and `Backspace` do not change the slide while a button, link, or field has the focus. `Space` and `Enter` activate a focused button or link instead.

## Controlling the deck from code

### From the same page

The viewer is available as `window.slideViewer`. Call `goTo` and `revealAll` after the deck has opened.

| Call | Effect |
|------|--------|
| `openSlideshow()` | Opens the deck. |
| `closeSlideshow()` | Closes the deck, as the close button does. |
| `current()` | Returns `{slide, fragment, slides}`: the slide, counting from 0, the fragment step, and the number of slides. |
| `goTo(slide, fragment = 0)` | Shows a slide, counting from 0, at a fragment step. |
| `revealAll(on)` | `true` shows every slide as at its last step. `false` goes back to showing fragments one by one. |

Every move sends a `slideviewer:slidechange` event on `document`:

```js
document.addEventListener("slideviewer:slidechange", (event) => {
  const { slide, slides } = event.detail;
  console.log(`Slide ${slide + 1} of ${slides}`);
});
```

`event.detail` holds `slide`, `fragment`, `slides`, and `fragments`, the number of fragment steps on the slide.

### From a parent window

With `data-host-messages="true"`, a deck in a frame accepts these messages from its parent window:

- `{type: "slideviewer:goto", slide, fragment}`
- `{type: "slideviewer:reveal-all", on}`

It posts these messages to the parent window:

- `{type: "slideviewer:slidechange", slide, fragment, fragments, slides}` after every move.
- `{type: "slideviewer:source", start, end, slide}` when the reader clicks an element that has `data-md-start`, or is inside one. `start` and `end` are the values of its `data-md-start` and `data-md-end`, which an editor can use to find the matching source text.

`examples/host.html` controls `examples/deck.html` this way.

## Development

| Path | Contents |
|------|----------|
| `src/js/` | The source, as ES modules. `SlideViewer.js` is the entry point, and each other file handles one feature. |
| `src/css/` | The source styles. `slideviewer-index.css` imports the others. |
| `dist/` | The built files. They are committed, so a site can copy them without a build. |
| `examples/` | The markup template and example decks. |
| `build/` | The build scripts, which need Node.js. |

To try a change without building, serve the repository with a local web server and open `examples/deck.html` or `examples/deck-rtl.html`. Both load the source files.

After changing `src/` or `examples/`, rebuild the files that come from them:

```sh
node build/bundle.mjs           # dist/slideviewer.js and dist/slideviewer.css
node build/inline-example.mjs   # dist/deck-inline.html
node build/examples.mjs         # examples/deck.html and examples/deck-rtl.html
```

`build/bundle.mjs` runs esbuild through `npx`, which downloads it the first time.

To release a version, move the Unreleased entries in [CHANGELOG.md](CHANGELOG.md) under the new version, update the version in [Loading from a CDN](#loading-from-a-cdn), commit, then tag the commit and push the tag. Do not move a published tag, because the CDN keeps serving the files it has cached.

To update the copy in Sarde, commit the rebuilt files here, then run `go run ./tools/slideviewer-vendor` in the Sarde repository.

## License

SlideViewer is released under the [MIT License](LICENSE). Copyright (c) 2024-2026 FrostyBee.

You can use, change, and redistribute it for free, including in commercial and closed-source projects. Keep the copyright and license notice in copies of the code. `dist/slideviewer.js` and `dist/slideviewer.css` start with a short comment that names the copyright holder and the license, so leave that comment in place and include the [LICENSE](LICENSE) file when you redistribute them.

The software comes without a warranty. The LICENSE file has the full terms.
