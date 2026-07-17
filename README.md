# SlideViewer

A zero-dependency, vanilla JavaScript component that converts web page content into an interactive slide presentation. Built with native ES modules and CSS custom properties.

## Features

- Splits page content into slides at configurable breakpoints (headings, horizontal rules)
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

### CSS (`css/`)

| File | Description |
|------|-------------|
| `slideviewer-index.css` | Aggregator (import this one file to get everything) |
| `slideviewer.css` | Layout, typography, navigation, and core styles |
| `slideviewer-themes.css` | Theme definitions and CSS custom properties |
| `slideviewer-modals.css` | Search, go-to-slide, laser pointer, and keyboard help modals |
| `slideviewer-toc.css` | Table of contents sidebar styles |
| `slideviewer-bookmarks.css` | Bookmark panel and indicators |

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

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Arrow Left/Right` | Previous/Next slide |
| `Home/End` | First/Last slide |
| `G` | Go to slide number |
| `/` | Open search |
| `F` | Toggle fullscreen |
| `L` | Toggle laser pointer |
| `S` | Toggle laser pointer settings |
| `B` | Toggle bookmark on current slide |
| `Shift+B` | Toggle bookmark panel |
| `T` | Cycle theme |
| `?` | Show keyboard shortcuts |
| `Escape` | Close viewer / Close modal |
