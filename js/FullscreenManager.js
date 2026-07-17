// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class FullscreenManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {HTMLElement | null} */
    this.fullscreenBtn = document.getElementById('toggle-fullscreen');

    this.bindEvents();
  }

  /**
   * Bind click event to the fullscreen toggle button.
   * @returns {void}
   */
  bindEvents() {
    if (!this.fullscreenBtn) {
      return;
    }
    this.fullscreenBtn.addEventListener('click', (e) => {
      // Prevent if this was triggered by ESC key somehow.
      if (e.detail === 0 && (/** @type {KeyboardEvent} */ (/** @type {unknown} */ (e)).key === 'Escape' || /** @type {KeyboardEvent} */ (/** @type {unknown} */ (e)).code === 'Escape')) {
        return;
      }
      this.toggleFullscreen();
    });
  }

  /**
   * Toggle fullscreen mode on or off.
   * @returns {void}
   */
  toggleFullscreen() {
    if (this.isFullscreen()) {
      this.exitFullscreen();
    } else {
      this.requestFullscreen();
    }
  }

  /**
   * Check whether the document is currently in fullscreen mode.
   * @returns {boolean}
   */
  isFullscreen() {
    return !!(document.fullscreenElement ||
              /** @type {any} */ (document).mozFullScreenElement ||
              /** @type {any} */ (document).webkitFullscreenElement ||
              /** @type {any} */ (document).msFullscreenElement);
  }

  /**
   * Request the browser to enter fullscreen mode.
   * @returns {void}
   */
  requestFullscreen() {
    const element = /** @type {any} */ (document.documentElement);
    const request =
      element.requestFullscreen ||
      element.mozRequestFullScreen ||
      element.webkitRequestFullscreen ||
      element.msRequestFullscreen;
    if (!request) {
      return;
    }

    try {
      // Prefixed variants may return undefined instead of a promise.
      const result = request.call(element);
      if (result && typeof result.catch === 'function') {
        result.catch(/** @param {Error} err */ (err) => {
          console.log('Error attempting to enable fullscreen:', err);
        });
      }
    } catch (error) {
      console.log('Fullscreen request not available or failed:', error);
    }
  }

  /**
   * Exit fullscreen mode if currently active.
   * @returns {void}
   */
  exitFullscreen() {
    // Only attempt to exit fullscreen if we're actually in fullscreen mode.
    if (!this.isFullscreen()) {
      return;
    }

    const doc = /** @type {any} */ (document);
    const exit =
      doc.exitFullscreen ||
      doc.mozCancelFullScreen ||
      doc.webkitExitFullscreen ||
      doc.msExitFullscreen;
    if (!exit) {
      return;
    }

    try {
      // Prefixed variants may return undefined instead of a promise.
      const result = exit.call(doc);
      if (result && typeof result.catch === 'function') {
        result.catch(/** @param {Error} err */ (err) => {
          console.log('Error attempting to exit fullscreen:', err);
        });
      }
    } catch (error) {
      console.log('Fullscreen exit not available or failed:', error);
    }
  }
}
