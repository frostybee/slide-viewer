// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class KeyboardHelpManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {HTMLDivElement | null} */
    this.helpModal = null;
    /** @type {HTMLButtonElement | null} */
    this.helpButton = null;
    this.init();
  }

  /**
   * Initialize by creating the help modal, help button, and binding events.
   * @returns {void}
   */
  init() {
    this.createHelpModal();
    this.createHelpButton();
    this.bindEvents();
  }

  /**
   * Create the keyboard shortcuts help modal and append it to the slideshow modal.
   * @returns {void}
   */
  createHelpModal() {
    this.helpModal = document.createElement('div');
    this.helpModal.id = 'keyboard-help-modal';
    this.helpModal.className = 'fb-slide__help-modal hidden';
    this.helpModal.innerHTML = `
      <div class="fb-slide__help-content">
        <div class="fb-slide__modal-header">
          <h3 class="fb-slide__modal-title">Keyboard Shortcuts</h3>
          <button class="fb-slide__close-btn" id="close-help-modal">✕</button>
        </div>
        <div class="fb-slide__help-body">
          <div class="fb-slide__help-section">
            <h4>Navigation</h4>
            <div class="fb-slide__help-shortcuts">
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>←</kbd><kbd>→</kbd>
                </span>
                <span class="fb-slide__help-description">Back/Forward a step: fragment or slide</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Page Up</kbd><kbd>Page Down</kbd>
                </span>
                <span class="fb-slide__help-description">Back/Forward a step: fragment or slide</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Space</kbd><kbd>Enter</kbd>
                </span>
                <span class="fb-slide__help-description">Forward a step</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Backspace</kbd>
                </span>
                <span class="fb-slide__help-description">Back a step</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Home</kbd>
                </span>
                <span class="fb-slide__help-description">Go to first slide</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>End</kbd>
                </span>
                <span class="fb-slide__help-description">Go to last slide</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>G</kbd>
                </span>
                <span class="fb-slide__help-description">Go to specific slide</span>
              </div>
            </div>
          </div>

          <div class="fb-slide__help-section">
            <h4>Search & Tools</h4>
            <div class="fb-slide__help-shortcuts">
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>/</kbd><kbd>F</kbd>
                </span>
                <span class="fb-slide__help-description">Search slides</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>L</kbd>
                </span>
                <span class="fb-slide__help-description">Toggle laser pointer</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>T</kbd>
                </span>
                <span class="fb-slide__help-description">Cycle themes</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>S</kbd>
                </span>
                <span class="fb-slide__help-description">Laser pointer settings</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>B</kbd>
                </span>
                <span class="fb-slide__help-description">Bookmark current slide</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Shift</kbd><kbd>B</kbd>
                </span>
                <span class="fb-slide__help-description">Toggle bookmarks panel</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>N</kbd>
                </span>
                <span class="fb-slide__help-description">Show or hide the speaker notes</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>P</kbd>
                </span>
                <span class="fb-slide__help-description">Open the presenter view</span>
              </div>
            </div>
          </div>

          <div class="fb-slide__help-section">
            <h4>General</h4>
            <div class="fb-slide__help-shortcuts">
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Esc</kbd>
                </span>
                <span class="fb-slide__help-description">Close slideshow/modal</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Shift</kbd><kbd>?</kbd>
                </span>
                <span class="fb-slide__help-description">Show this help</span>
              </div>
            </div>
          </div>

          <div class="fb-slide__help-section">
            <h4>Search Modal</h4>
            <div class="fb-slide__help-shortcuts">
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>↑</kbd><kbd>↓</kbd>
                </span>
                <span class="fb-slide__help-description">Navigate results</span>
              </div>
              <div class="fb-slide__help-shortcut">
                <span class="fb-slide__help-keys">
                  <kbd>Enter</kbd>
                </span>
                <span class="fb-slide__help-description">Select result</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Append to the slideshow modal to ensure proper z-index stacking.
    const slideshowModal = this.slideViewer.modal;
    if (slideshowModal) {
      slideshowModal.appendChild(this.helpModal);
    } else {
      document.body.appendChild(this.helpModal);
    }
  }

  /**
   * Create the help button and insert it into the desktop navigation bar.
   * @returns {void}
   */
  createHelpButton() {
    // Add help button to the slide viewer modal navigation.
    const slideViewer = document.getElementById('slide-viewer-modal');
    if (slideViewer) {
      const navDesktop = slideViewer.querySelector('.fb-slide__nav-desktop');
      if (navDesktop) {
        this.helpButton = /** @type {HTMLButtonElement} */ (document.createElement('button'));
        this.helpButton.className = 'fb-slide__nav-btn fb-slide__compact-btn fb-slide__help-btn';
        this.helpButton.title = 'Keyboard shortcuts (Shift + ?)';
        this.helpButton.innerHTML = '?';

        // Insert before the close button (in its parent zone).
        const closeBtn = navDesktop.querySelector('#close-slideshow');
        if (closeBtn && closeBtn.parentNode) {
          closeBtn.parentNode.insertBefore(this.helpButton, closeBtn);
        } else {
          // Fallback: append to nav-exit zone or nav-desktop
          const exitZone = navDesktop.querySelector('.fb-slide__nav-exit');
          if (exitZone) {
            exitZone.appendChild(this.helpButton);
          } else {
            navDesktop.appendChild(this.helpButton);
          }
        }
      }
    }
  }

  /**
   * Bind event listeners for opening/closing the help modal.
   * @returns {void}
   */
  bindEvents() {
    // Help button click.
    if (this.helpButton) {
      this.helpButton.addEventListener('click', () => {
        this.openHelpModal();
      });
    }

    // Close button click.
    const closeBtn = this.helpModal.querySelector('#close-help-modal');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.closeHelpModal();
      });
    }

    // Close modal when clicking outside.
    this.helpModal.addEventListener('click', (event) => {
      if (event.target === this.helpModal) {
        this.closeHelpModal();
      }
    });

    // Keyboard shortcuts. Escape handling lives in SlideViewer.handleEscape,
    // which closes the topmost overlay (including this help modal) so a
    // single keypress never closes more than one layer.
    document.addEventListener('keydown', (event) => {
      // Shift + ? to open help modal.
      if (event.shiftKey && event.key === '?') {
        if (!this.slideViewer.modal.classList.contains('hidden')) {
          event.preventDefault();
          this.openHelpModal();
        }
      }
    });
  }

  /**
   * Open the keyboard help modal.
   * @returns {void}
   */
  openHelpModal() {
    if (this.helpModal) {
      this.helpModal.classList.remove('hidden');
    }
  }

  /**
   * Close the keyboard help modal.
   * @returns {void}
   */
  closeHelpModal() {
    if (this.helpModal) {
      this.helpModal.classList.add('hidden');
    }
  }
}
