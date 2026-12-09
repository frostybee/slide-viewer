// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check

/**
 * The presenter view of a pre-split deck: a second window, opened with
 * `p`, that shows the current slide, the next step, the speaker notes and
 * a timer, and moves with the deck.
 *
 * The two windows keep the same place by sending each other
 * `{type: "slideviewer:sync", slide, fragment}` messages, over a
 * `BroadcastChannel` named after the deck's address and by `postMessage`
 * to the other window: a deck opened from `file://` may have an opaque
 * origin, which the channel does not reach. Each message carries its
 * window's id and a sequence number, so a window ignores its own messages
 * and those it has already applied.
 */
export class PresenterManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {string} This window's id in the messages. */
    this.id = Math.random().toString(36).slice(2);
    /** @type {number} */
    this.seq = 0;
    /** @type {Record<string, number>} The last sequence number seen per window. */
    this.lastSeen = {};
    /** @type {boolean} This window is the presenter view. */
    this.isPresenter = slideViewer.config.preSplit && window.location.hash === "#presenter";
    /** @type {string} The deck's address, without its hash. */
    this.deckUrl = window.location.href.split("#")[0];
    /** @type {Window | null} The other window, once known. */
    this.peer = this.isPresenter ? window.opener : null;
    /** @type {{slide: number, fragment: number} | null} A place just applied from the other window, not to send back. */
    this.remote = null;
    /** @type {boolean} The presenter sends nothing until it has the deck's place. */
    this.ready = !this.isPresenter;
    /** @type {BroadcastChannel | null} */
    this.channel = null;
    /** @type {HTMLElement | null} */
    this.layout = null;
    /** @type {number} When the timer started, in ms. */
    this.started = Date.now();
    /** @type {number | null} When the timer was paused, in ms. */
    this.pausedAt = null;
    /** @type {ReturnType<typeof setInterval> | null} */
    this.tick = null;

    if (!slideViewer.config.preSplit) return;
    try {
      this.channel = new BroadcastChannel(`slideviewer:${this.deckUrl}`);
      this.channel.onmessage = (event) => this.receive(event.data, null);
    } catch {
      this.channel = null;
    }
    window.addEventListener("message", (event) => {
      const source = /** @type {Window | null} */ (event.source);
      if (source && (source === window.opener || source === this.peer)) {
        this.receive(event.data, source);
      }
    });
    if (this.isPresenter) {
      this.send({ type: "slideviewer:hello" });
      // With no deck window to answer, the presenter leads on its own.
      setTimeout(() => {
        this.ready = true;
      }, 1000);
    }
  }

  /**
   * Open the presenter view in a second window, from the deck window.
   * @returns {void}
   */
  open() {
    if (!this.slideViewer.config.preSplit || this.isPresenter) return;
    const opened = window.open(`${this.deckUrl}#presenter`, "slideviewer-presenter");
    if (opened) {
      this.peer = opened;
    } else {
      this.slideViewer.announce("The browser blocked the presenter window");
    }
  }

  /**
   * Send `message` to the other window, by every way that may reach it.
   * @param {Record<string, unknown>} message
   * @returns {void}
   */
  send(message) {
    const stamped = { ...message, from: this.id, seq: ++this.seq };
    this.channel?.postMessage(stamped);
    try {
      this.peer?.postMessage(stamped, "*");
    } catch {
      // The other window was closed.
    }
  }

  /**
   * Apply a message from the other window.
   * @param {any} data - The message.
   * @param {Window | null} source - The window it came from, when known.
   * @returns {void}
   */
  receive(data, source) {
    if (!data || typeof data !== "object" || data.from === this.id) return;
    if (typeof data.from !== "string" || !Number.isInteger(data.seq)) return;
    if ((this.lastSeen[data.from] ?? 0) >= data.seq) return;
    this.lastSeen[data.from] = data.seq;
    if (source) this.peer = source;

    if (data.type === "slideviewer:hello") {
      const place = this.slideViewer.current();
      this.send({ type: "slideviewer:sync", slide: place.slide, fragment: place.fragment });
      return;
    }
    if (data.type !== "slideviewer:sync") return;
    if (!Number.isInteger(data.slide) || !Number.isInteger(data.fragment)) return;
    this.ready = true;
    const place = this.slideViewer.current();
    if (place.slide === data.slide && place.fragment === data.fragment) return;
    this.remote = { slide: data.slide, fragment: data.fragment };
    this.slideViewer.goTo(data.slide, data.fragment);
  }

  /**
   * The deck moved: redraw the presenter view, and tell the other window
   * unless the move came from it.
   * @param {{slide: number, fragment: number}} place
   * @returns {void}
   */
  onSlideChange(place) {
    if (this.isPresenter) this.render();
    const remote = this.remote;
    this.remote = null;
    if (remote && remote.slide === place.slide && remote.fragment === place.fragment) return;
    if (!this.ready) return;
    this.send({ type: "slideviewer:sync", slide: place.slide, fragment: place.fragment });
  }

  /**
   * Build the presenter layout over the slide view.
   * @returns {void}
   */
  build() {
    const layout = document.createElement("div");
    layout.className = "fb-slide__presenter";
    layout.innerHTML = `
      <section class="fb-slide__presenter-current" aria-label="Current slide">
        <div class="fb-slide__presenter-slide fb-slide__content"></div>
      </section>
      <section class="fb-slide__presenter-next" aria-label="Next">
        <h2 class="fb-slide__presenter-label">Next</h2>
        <div class="fb-slide__presenter-slide fb-slide__content"></div>
      </section>
      <section class="fb-slide__presenter-notes" aria-label="Speaker notes">
        <h2 class="fb-slide__presenter-label">Notes</h2>
        <div class="fb-slide__presenter-notes-body"></div>
      </section>
      <footer class="fb-slide__presenter-bar">
        <span class="fb-slide__presenter-place"></span>
        <span class="fb-slide__presenter-elapsed" aria-live="off"></span>
        <span class="fb-slide__presenter-plan"></span>
        <span class="fb-slide__presenter-clock"></span>
        <button type="button" class="fb-slide__presenter-pause">Pause</button>
        <button type="button" class="fb-slide__presenter-reset">Reset</button>
      </footer>`;
    this.slideViewer.modal.appendChild(layout);
    this.layout = layout;
    layout.querySelector(".fb-slide__presenter-pause").addEventListener("click", () => this.togglePause());
    layout.querySelector(".fb-slide__presenter-reset").addEventListener("click", () => {
      this.started = Date.now();
      this.pausedAt = this.pausedAt === null ? null : this.started;
      this.updateTimes();
    });
    this.tick = setInterval(() => this.updateTimes(), 1000);
  }

  /**
   * Pause or resume the timer.
   * @returns {void}
   */
  togglePause() {
    if (this.pausedAt === null) {
      this.pausedAt = Date.now();
    } else {
      this.started += Date.now() - this.pausedAt;
      this.pausedAt = null;
    }
    const button = this.layout?.querySelector(".fb-slide__presenter-pause");
    if (button) button.textContent = this.pausedAt === null ? "Pause" : "Resume";
    this.updateTimes();
  }

  /**
   * Draw the current slide, the next step and the notes.
   * @returns {void}
   */
  render() {
    if (!this.layout) this.build();
    const viewer = this.slideViewer;
    const { slide, fragment, slides } = viewer.current();
    const count = viewer.fragmentCount(slide);
    const [current, next] = /** @type {HTMLElement[]} */ (
      Array.from(this.layout.querySelectorAll(".fb-slide__presenter-slide"))
    );
    this.show(current, slide, fragment);
    if (fragment < count) {
      this.show(next, slide, fragment + 1);
    } else if (slide + 1 < slides) {
      this.show(next, slide + 1, 0);
    } else {
      next.textContent = "End of the deck";
    }

    const notesBody = this.layout.querySelector(".fb-slide__presenter-notes-body");
    const notes = Array.from(viewer.slides[slide]?.querySelectorAll(".fb-slide__notes") || []);
    if (notes.length) {
      notesBody.replaceChildren(...notes.map(copyOf));
    } else {
      notesBody.textContent = "No notes on this slide.";
    }

    const step = count > 0 ? `, step ${fragment} of ${count}` : "";
    this.layout.querySelector(".fb-slide__presenter-place").textContent =
      `Slide ${slide + 1} of ${slides}${step}`;
    this.updateTimes();
  }

  /**
   * Show slide `index` at step `step` in `pane`, without its notes.
   * @param {HTMLElement} pane
   * @param {number} index
   * @param {number} step
   * @returns {void}
   */
  show(pane, index, step) {
    const copy = /** @type {Element} */ (this.slideViewer.slides[index].cloneNode(true));
    copy.querySelectorAll(".fb-slide__notes").forEach((note) => note.remove());
    this.slideViewer.fragmentManager.apply(copy, step);
    pane.replaceChildren(copy);
  }

  /**
   * Write the elapsed time, the planned time and the clock.
   * @returns {void}
   */
  updateTimes() {
    if (!this.layout) return;
    const now = this.pausedAt ?? Date.now();
    const elapsed = Math.max(0, Math.floor((now - this.started) / 1000));
    this.layout.querySelector(".fb-slide__presenter-elapsed").textContent = clock(elapsed);
    this.layout.querySelector(".fb-slide__presenter-clock").textContent =
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    // The planned time, when slides give their minutes (`data-minutes`):
    // the minutes of the slides before this one, out of the whole deck.
    const minutes = this.slideViewer.slides.map(
      (s) => parseFloat(s.getAttribute("data-minutes") || "") || 0
    );
    const total = minutes.reduce((sum, m) => sum + m, 0);
    const plan = this.layout.querySelector(".fb-slide__presenter-plan");
    if (total > 0) {
      const before = minutes
        .slice(0, this.slideViewer.currentSlide)
        .reduce((sum, m) => sum + m, 0);
      plan.textContent = `Planned ${clock(before * 60)} of ${clock(total * 60)}`;
    } else {
      plan.textContent = "";
    }
  }
}

/**
 * A `<div>` holding copies of `note`'s children.
 * @param {Element} note
 * @returns {HTMLDivElement}
 */
export function copyOf(note) {
  const copy = document.createElement("div");
  copy.append(...Array.from(note.childNodes).map((child) => child.cloneNode(true)));
  return copy;
}

/**
 * `seconds` as `m:ss`, or `h:mm:ss` past an hour.
 * @param {number} seconds
 * @returns {string}
 */
function clock(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const pad = (n) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
