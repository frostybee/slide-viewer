# Changelog

All notable changes to SlideViewer are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-31

The first public release. Version 1.0.0 was a plugin package for Sarde and was not published here. The changes below are since that version.

### Added

- **Pre-split decks:** an app can write each slide as a `<section class="fb-slide">` and set `data-slides="sections"`.
- **Fragments:** elements with the class `fb-slide__fragment` appear one step at a time.
- **Speaker notes:** `<aside class="fb-slide__notes">` holds notes that do not show on the slide. Press `N` to read them.
- **Presenter view:** in a pre-split deck, `P` opens a second window with the next step, the notes, and a timer.
- **Right-to-left decks:** the layout and the arrow keys follow the direction of the content.
- **More keys:** `Space` and `Enter` go forward, and `Backspace` goes back.
- **Options:** `data-start-slide` sets the slide to open on, `data-hash` keeps the position in the address, and `data-overview="false"` leaves out the overview slide.
- **Control from code:** `window.slideViewer` moves the deck, and `data-host-messages` lets a parent window control a deck in a frame.
- **Built files:** `dist/` holds the whole viewer as one script and one stylesheet, which jsDelivr also serves.

### Changed

- The deck takes the focus when it opens, instead of the close button.
- The source files are in `src/js/` and `src/css/`.
- SlideViewer is released under the MIT License.

[Unreleased]: https://github.com/frostybee/slide-viewer/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/frostybee/slide-viewer/releases/tag/v1.1.0
