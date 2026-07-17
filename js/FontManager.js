// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class FontManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;

    /** @type {number} */
    this.fontSize = this.loadFontSize(); // Load saved font size or use default.

    /** @type {HTMLElement | null} */
    this.decreaseFontBtn = document.getElementById('slide-decrease-font');
    /** @type {HTMLElement | null} */
    this.increaseFontBtn = document.getElementById('slide-increase-font');

    // Track double-click for reset functionality on decrease button.
    /** @type {number} */
    this.lastDecreaseClickTime = 0;
    /** @type {number} */
    this.resetThreshold = 500; // Milliseconds for double-click.


    this.bindEvents();
  }

  /**
   * Bind click events to font size buttons.
   * @returns {void}
   */
  bindEvents() {
    if (!this.decreaseFontBtn || !this.increaseFontBtn) {
      console.warn('FontManager: font buttons not found, skipping event binding');
      return;
    }

    this.decreaseFontBtn.addEventListener('click', () => {
      const currentTime = new Date().getTime();
      if (currentTime - this.lastDecreaseClickTime < this.resetThreshold) {
        // Double-click detected - reset font size.
        this.resetFontSize();
      } else {
        // Single click - decrease font size.
        this.adjustFontSize(-20);
      }
      this.lastDecreaseClickTime = currentTime;
    });

    this.increaseFontBtn.addEventListener('click', () => {
      this.adjustFontSize(20);
    });
  }

  /**
   * Adjust the font size by a given amount, clamped between 60 and 500.
   * @param {number} change - The amount to change the font size by.
   * @returns {void}
   */
  adjustFontSize(change) {
    const newSize = Math.max(60, Math.min(500, this.fontSize + change));
    this.fontSize = newSize;
    this.saveFontSize();
    this.applyFontSize();
  }

  /**
   * Reset font size to the default value of 100%.
   * @returns {void}
   */
  resetFontSize() {
    this.fontSize = 100;
    this.saveFontSize();
    this.applyFontSize();
  }

  /**
   * Apply the current font size as a CSS custom property on the slide container.
   * @returns {void}
   */
  applyFontSize() {
    const slideContainer = this.slideViewer.modal.querySelector('.fb-slide__content');
    if (slideContainer) {
      const scale = this.fontSize / 100;
      /** @type {HTMLElement} */ (slideContainer).style.setProperty('--font-scale', scale.toString());
    }
  }

  /**
   * Load the saved font size from localStorage.
   * @returns {number} The saved font size or 100 as default.
   */
  loadFontSize() {
    try {
      const savedSize = localStorage.getItem('slideViewer-fontSize');
      if (savedSize) {
        const parsedSize = parseInt(savedSize, 10);
        // Validate the saved size is within acceptable bounds.
        if (parsedSize >= 60 && parsedSize <= 500) {
          return parsedSize;
        }
      }
    } catch (error) {
      console.log('Error loading font size from localStorage:', error);
    }
    return 100; // Default font size percentage.
  }

  /**
   * Save the current font size to localStorage.
   * @returns {void}
   */
  saveFontSize() {
    try {
      localStorage.setItem('slideViewer-fontSize', this.fontSize.toString());
    } catch (error) {
      console.log('Error saving font size to localStorage:', error);
    }
  }
}
