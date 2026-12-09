// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check

/**
 * Fragments: parts of a slide revealed one step at a time.
 *
 * A fragment is an element with the class `fb-slide__fragment`. Without
 * `data-fragment-index`, the fragments of a slide take steps 1, 2, 3, … in
 * document order; with it, the fragment shows from that step on, and
 * fragments with the same index show together. An element with
 * `data-fragment-only="2"` or `"2-3"` or `"2-"` shows at those steps only
 * and takes no room at the others.
 *
 * Only the slide on screen steps through its fragments: thumbnails, the
 * reading mode and the search show them all.
 */
export class FragmentManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {number[]} The number of steps of each slide. */
    this.counts = [];
  }

  /**
   * Count the steps of every slide, once the slides are parsed.
   * @returns {void}
   */
  measure() {
    this.counts = this.slideViewer.slides.map((slide) => this.stepsOf(slide));
  }

  /**
   * The number of steps of slide `index`.
   * @param {number} index - The 0-based slide index.
   * @returns {number}
   */
  count(index) {
    return this.counts[index] || 0;
  }

  /**
   * The steps of `slide`: the highest step any of its fragments uses.
   * @param {Element} slide - A slide element.
   * @returns {number}
   */
  stepsOf(slide) {
    let steps = 0;
    for (const { from, to } of this.ranges(slide)) {
      steps = Math.max(steps, from, Number.isFinite(to) ? to : from);
    }
    return steps;
  }

  /**
   * Each fragment of `slide` with the steps it shows at, from `from` to
   * `to` (Infinity for "from then on").
   * @param {Element} slide - A slide element.
   * @returns {{element: HTMLElement, from: number, to: number, only: boolean}[]}
   */
  ranges(slide) {
    const fragments = /** @type {HTMLElement[]} */ (
      Array.from(slide.querySelectorAll(".fb-slide__fragment"))
    );
    let next = 1;
    return fragments.map((element) => {
      const only = element.dataset.fragmentOnly;
      if (only !== undefined) {
        const match = /^\s*(\d+)\s*(-\s*(\d*)\s*)?$/.exec(only);
        if (match) {
          const from = parseInt(match[1], 10);
          const to = match[2] ? (match[3] ? parseInt(match[3], 10) : Infinity) : from;
          return { element, from, to, only: true };
        }
      }
      const index = parseInt(element.dataset.fragmentIndex || "", 10);
      const from = Number.isInteger(index) && index > 0 ? index : next++;
      return { element, from, to: Infinity, only: false };
    });
  }

  /**
   * Show the fragments of `slide`, the slide on screen, as they are at
   * step `step`. When the viewer reveals all, the slide shows as at its
   * last step: every fragment, and the `only` ones of that step.
   * @param {Element} slide - The slide element on screen.
   * @param {number} step - The step, 0 for none revealed.
   * @returns {void}
   */
  apply(slide, step) {
    slide.classList.add("fb-slide__stepped");
    const at = this.slideViewer.revealingAll ? this.stepsOf(slide) : step;
    for (const { element, from, to } of this.ranges(slide)) {
      element.classList.toggle("is-visible", at >= from && at <= to);
    }
  }

  /**
   * Show the slide on screen at the viewer's current fragment.
   * @returns {void}
   */
  applyCurrent() {
    const shown = this.slideViewer.slideContent?.querySelector(".fb-slide__stepped");
    if (shown) {
      this.apply(shown, this.slideViewer.currentFragment);
    }
  }

  /**
   * The step the deck is at, counted over every slide from 1, and the
   * number of steps of the whole deck, for the progress bar.
   * @returns {{at: number, total: number}}
   */
  progress() {
    const viewer = this.slideViewer;
    let at = 0;
    let total = 0;
    viewer.slides.forEach((_, index) => {
      const steps = this.count(index) + 1;
      if (index < viewer.currentSlide) at += steps;
      total += steps;
    });
    return { at: at + viewer.currentFragment + 1, total };
  }
}
