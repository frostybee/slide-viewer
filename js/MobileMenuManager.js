// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class MobileMenuManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;

    // Mobile navigation elements.
    /** @type {HTMLElement | null} */
    this.mobileMenuToggle = document.getElementById('mobile-menu-toggle');
    /** @type {HTMLElement | null} */
    this.mobileDropdownMenu = document.getElementById('mobile-dropdown-menu');
    /** @type {HTMLElement | null} */
    this.prevBtnMobile = document.getElementById('prev-slide-mobile');
    /** @type {HTMLElement | null} */
    this.nextBtnMobile = document.getElementById('next-slide-mobile');
    /** @type {HTMLElement | null} */
    this.slideCounterMobile = document.getElementById('slide-counter-mobile');
    /** @type {HTMLInputElement | null} */
    this.slideInputMobile = /** @type {HTMLInputElement | null} */ (document.getElementById('slide-input-mobile'));
    /** @type {HTMLElement | null} */
    this.totalSlidesMobile = document.getElementById('total-slides-mobile');

    // Mobile dropdown buttons.
    /** @type {HTMLElement | null} */
    this.decreaseFontBtnMobile = document.getElementById('slide-decrease-font-mobile');
    /** @type {HTMLElement | null} */
    this.increaseFontBtnMobile = document.getElementById('slide-increase-font-mobile');
    /** @type {HTMLElement | null} */
    this.closeBtnMobile = document.getElementById('close-slideshow-mobile');

    // Timeouts.
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.slideInputMobileTimeout = null;

    this.bindEvents();
  }

  /**
   * Bind all mobile navigation and menu events.
   * @returns {void}
   */
  bindEvents() {
    // Mobile navigation events.
    if (this.mobileMenuToggle && this.mobileDropdownMenu) {
      this.mobileMenuToggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.toggleMobileMenu();
      });

      // Close dropdown when clicking outside.
      document.addEventListener('click', (e) => {
        if (!this.mobileMenuToggle.contains(/** @type {Node} */ (e.target)) &&
            !this.mobileDropdownMenu.contains(/** @type {Node} */ (e.target))) {
          this.closeMobileMenu();
        }
      });
    }

    // Mobile navigation buttons.
    if (this.prevBtnMobile) {
      this.prevBtnMobile.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.slideViewer.previousSlide();
      });
    }

    if (this.nextBtnMobile) {
      this.nextBtnMobile.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.slideViewer.nextSlide();
      });
    }

    // Mobile slide counter.
    if (this.slideCounterMobile) {
      this.slideCounterMobile.addEventListener('click', (e) => {
        if (e.target === this.slideCounterMobile || this.slideCounterMobile.contains(/** @type {Node} */ (e.target))) {
          this.activateSlideInputMobile();
        }
      });

      this.slideCounterMobile.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.slideViewer.openGotoModal();
      });
    }

    // Mobile slide input.
    if (this.slideInputMobile) {
      this.slideInputMobile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.slideViewer.goToSlideFromInput(this.slideInputMobile);
        } else if (e.key === 'Escape') {
          this.deactivateSlideInputMobile();
        }
      });

      this.slideInputMobile.addEventListener('input', () => {
        if (!this.slideInputMobile.hasAttribute('readonly')) {
          clearTimeout(this.slideInputMobileTimeout);
          this.slideInputMobileTimeout = setTimeout(() => {
            this.slideViewer.goToSlideFromInput(this.slideInputMobile);
          }, 500);
        }
      });

      this.slideInputMobile.addEventListener('change', () => {
        if (!this.slideInputMobile.hasAttribute('readonly')) {
          clearTimeout(this.slideInputMobileTimeout);
          this.slideViewer.goToSlideFromInput(this.slideInputMobile);
        }
      });

      this.slideInputMobile.addEventListener('blur', () => {
        clearTimeout(this.slideInputMobileTimeout);
        this.deactivateSlideInputMobile();
      });
    }

    // Mobile dropdown buttons - with double-click reset functionality.
    if (this.decreaseFontBtnMobile) {
      this.decreaseFontBtnMobile.addEventListener('click', (e) => {
        e.preventDefault();
        // Use the font manager's click handler which includes double-click detection.
        this.slideViewer.fontManager.decreaseFontBtn.click();
        this.closeMobileMenu();
      });
    }

    if (this.increaseFontBtnMobile) {
      this.increaseFontBtnMobile.addEventListener('click', (e) => {
        e.preventDefault();
        // Use the font manager's click handler which includes double-click detection.
        this.slideViewer.fontManager.increaseFontBtn.click();
        this.closeMobileMenu();
      });
    }

    if (this.closeBtnMobile) {
      this.closeBtnMobile.addEventListener('click', (e) => {
        e.preventDefault();
        this.slideViewer.closeSlideshow();
      });
    }
  }

  // Mobile menu methods.
  /**
   * Toggle the mobile dropdown menu open or closed.
   * @returns {void}
   */
  toggleMobileMenu() {
    if (this.mobileDropdownMenu.classList.contains('hidden')) {
      this.openMobileMenu();
    } else {
      this.closeMobileMenu();
    }
  }

  /**
   * Open the mobile dropdown menu.
   * @returns {void}
   */
  openMobileMenu() {
    this.mobileDropdownMenu.classList.remove('hidden');
  }

  /**
   * Close the mobile dropdown menu.
   * @returns {void}
   */
  closeMobileMenu() {
    this.mobileDropdownMenu.classList.add('hidden');
  }

  // Mobile slide input methods.
  /**
   * Activate the mobile slide input for editing.
   * @returns {void}
   */
  activateSlideInputMobile() {
    if (this.slideInputMobile) {
      this.slideInputMobile.removeAttribute('readonly');
      this.slideInputMobile.value = (this.slideViewer.currentSlide + 1).toString();
      this.slideInputMobile.focus();
      this.slideInputMobile.select();
    }
  }

  /**
   * Deactivate the mobile slide input, restoring readonly state.
   * @returns {void}
   */
  deactivateSlideInputMobile() {
    if (this.slideInputMobile) {
      this.slideInputMobile.setAttribute('readonly', 'true');
      this.slideInputMobile.value = (this.slideViewer.currentSlide + 1).toString();
    }
  }

  /**
   * Update mobile elements with the total slide count and input max values.
   * @returns {void}
   */
  updateMobileElements() {
    if (this.totalSlidesMobile) {
      this.totalSlidesMobile.textContent = this.slideViewer.slides.length.toString();
    }

    // Update input max values.
    if (this.slideInputMobile) {
      this.slideInputMobile.setAttribute('max', this.slideViewer.slides.length.toString());
    }
  }

  /**
   * Update the displayed slide number on the mobile input.
   * @param {number} slideNumber - The 1-based slide number to display.
   * @returns {void}
   */
  updateSlideNumber(slideNumber) {
    if (this.slideInputMobile) {
      this.slideInputMobile.value = slideNumber.toString();
    }
  }
}
