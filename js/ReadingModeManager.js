// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class ReadingModeManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {HTMLElement | null} */
    this.toggleReadingModeBtn = document.getElementById('toggle-reading-mode');
    /** @type {HTMLElement | null} */
    this.toggleReadingModeBtnMobile = document.getElementById('toggle-reading-mode-mobile');
    /** @type {(() => void) | null} */
    this.scrollListener = null; // Store reference to scroll listener for cleanup.

    /** @type {{ position: string; right: string; left: string; transform: string; zIndex: string; bottom: string } | null} */
    this.originalMobileDropdownStyles = null;
    /** @type {{ justifyContent: string; gap: string } | null} */
    this.originalNavContainerStyles = null;

    this.bindEvents();
  }

  /**
   * Bind click events to reading mode toggle buttons.
   * @returns {void}
   */
  bindEvents() {
    // Reading mode toggle event (inside modal).
    if (this.toggleReadingModeBtn) {
      // console.log('Binding click event to reading mode toggle button');
      this.toggleReadingModeBtn.addEventListener('click', (e) => {
        // console.log('Reading mode toggle clicked!', e);
        e.preventDefault();
        e.stopPropagation();
        this.toggleReadingMode();
      });
    } else {
      console.warn('Toggle reading mode button not found!');
    }

    if (this.toggleReadingModeBtnMobile) {
      this.toggleReadingModeBtnMobile.addEventListener('click', (e) => {
        e.preventDefault();
        this.toggleReadingMode();
        this.slideViewer.mobileManager.closeMobileMenu();
      });
    }
  }

  /**
   * Toggle between reading mode and slide mode.
   * @returns {void}
   */
  toggleReadingMode() {
    // console.log('toggleReadingMode called, current mode:', this.slideViewer.isReadingMode);
    this.slideViewer.isReadingMode = !this.slideViewer.isReadingMode;
    // console.log('new mode:', this.slideViewer.isReadingMode);

    // Clear heading cache when switching modes.
    if (this.slideViewer.searchManager) {
      this.slideViewer.searchManager.headingPositionsCache = null;
    }

    this.applyReadingMode();
  }

  /**
   * Apply the current reading mode state to the UI.
   * @returns {void}
   */
  applyReadingMode() {
    const toggleBtn = this.toggleReadingModeBtn;

    if (this.slideViewer.isReadingMode) {
      // Reading mode: Show the entire original document content.
      this.showOriginalDocument();

      // Rebuild TOC for reading mode (must happen after showOriginalDocument).
      setTimeout(() => {
        this.slideViewer.tocManager.createTableOfContents();
        this.slideViewer.updateProgress();
        this.addReadingModeScrollListener();
      }, 100);

      if (toggleBtn) {
        toggleBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
            <path d="M9 3v18M15 3v18"/>
          </svg>
          Slide Mode
        `;
        toggleBtn.title = 'Switch to slide mode';
      }
      // Hide navigation controls in reading mode.
      this.slideViewer.prevBtn.style.display = 'none';
      this.slideViewer.nextBtn.style.display = 'none';
      this.slideViewer.slideCounter.style.display = 'none';
      this.slideViewer.slideNumberIndicator.style.display = 'none';
      if (this.slideViewer.prevBtnMobile) this.slideViewer.prevBtnMobile.style.display = 'none';
      if (this.slideViewer.nextBtnMobile) this.slideViewer.nextBtnMobile.style.display = 'none';
      if (this.slideViewer.slideCounterMobile) this.slideViewer.slideCounterMobile.style.display = 'none';
      // Hide slide overview buttons in reading mode.
      if (this.slideViewer.thumbnailManager.showThumbnailsBtn) this.slideViewer.thumbnailManager.showThumbnailsBtn.style.display = 'none';
      if (this.slideViewer.thumbnailManager.showThumbnailsBtnMobile) this.slideViewer.thumbnailManager.showThumbnailsBtnMobile.style.display = 'none';
      // Hide bookmark button in reading mode.
      if (this.slideViewer.bookmarkManager) this.slideViewer.bookmarkManager.updateReadingModeVisibility(true);
      // Collapse the left sidebar in reading mode.
      this.slideViewer.tocSidebar.classList.add('collapsed');
      // Fix mobile menu positioning in reading mode.
      this.fixMobileMenuPositioning();
    } else {
      // Slide mode: Reset slide content styling and show current slide.
      this.slideViewer.slideContent.classList.remove('fb-slide__content-reading-mode');
      this.slideViewer.showSlide(this.slideViewer.currentSlide);

      // Rebuild TOC for slide mode.
      this.slideViewer.tocManager.createTableOfContents();
      this.removeReadingModeScrollListener();
      this.slideViewer.updateProgress();

      if (toggleBtn) {
        toggleBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
          </svg>
          Reading Mode
        `;
        toggleBtn.title = 'Switch to reading mode';
      }
      // Show navigation controls in slide mode.
      this.slideViewer.prevBtn.style.display = '';
      this.slideViewer.nextBtn.style.display = '';
      this.slideViewer.slideCounter.style.display = '';
      this.slideViewer.slideNumberIndicator.style.display = '';
      if (this.slideViewer.prevBtnMobile) this.slideViewer.prevBtnMobile.style.display = '';
      if (this.slideViewer.nextBtnMobile) this.slideViewer.nextBtnMobile.style.display = '';
      if (this.slideViewer.slideCounterMobile) this.slideViewer.slideCounterMobile.style.display = '';
      // Show slide overview buttons in slide mode.
      if (this.slideViewer.thumbnailManager.showThumbnailsBtn) this.slideViewer.thumbnailManager.showThumbnailsBtn.style.display = '';
      if (this.slideViewer.thumbnailManager.showThumbnailsBtnMobile) this.slideViewer.thumbnailManager.showThumbnailsBtnMobile.style.display = '';
      // Show bookmark button in slide mode.
      if (this.slideViewer.bookmarkManager) this.slideViewer.bookmarkManager.updateReadingModeVisibility(false);
      // Restore sidebar state in slide mode (don't force expand, keep user's preference).
      // Restore mobile menu positioning.
      this.restoreMobileMenuPositioning();
    }
  }

  /**
   * Clone the original article content and display it in reading mode.
   * @returns {void}
   */
  showOriginalDocument() {
    this.slideViewer.slideContent.innerHTML = '';
    this.slideViewer.slideContent.classList.add('fb-slide__content-reading-mode');

    // Get the original document content (before slide parsing), honoring the
    // configured container selector and applying the same cleanup as
    // parseSlides (viewer UI, nested modal, TOC remnants, excluded elements).
    const articleContent = this.slideViewer.findArticleContent();
    if (!articleContent) {
      console.warn('Could not find original article content');
      return;
    }

    const originalContent = this.slideViewer.cleanContentClone(articleContent);

    // Remove any Starlight anchor links.
    originalContent.querySelectorAll('.sl-anchor-link').forEach(link => link.remove());

    // Create container for the original document.
    const readingContainer = document.createElement('div');
    readingContainer.className = 'fb-slide__reading-mode-content';

    readingContainer.appendChild(originalContent);
    this.slideViewer.slideContent.appendChild(readingContainer);
  }


  /**
   * Add a throttled scroll listener for reading mode progress updates.
   * @returns {void}
   */
  addReadingModeScrollListener() {
    if (this.scrollListener) {
      this.removeReadingModeScrollListener();
    }

    // rAF-based throttle with a trailing update: at most one progress update
    // per frame, and the final scroll position is always reflected (a plain
    // leading-edge throttle leaves the bar lagging the last scroll event).
    let scheduled = false;
    this.scrollListener = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        if (this.slideViewer.isReadingMode) {
          this.slideViewer.updateProgress();
        }
      });
    };

    this.slideViewer.slideContent.addEventListener('scroll', this.scrollListener);
  }

  /**
   * Remove the reading mode scroll listener.
   * @returns {void}
   */
  removeReadingModeScrollListener() {
    if (this.scrollListener) {
      this.slideViewer.slideContent.removeEventListener('scroll', this.scrollListener);
      this.scrollListener = null;
    }
  }

  /**
   * Fix mobile menu positioning for reading mode layout.
   * @returns {void}
   */
  fixMobileMenuPositioning() {
    // Get mobile dropdown elements
    const mobileDropdown = document.getElementById('mobile-dropdown-menu');
    const mobileNavContainer = /** @type {HTMLElement | null} */ (document.querySelector('.fb-slide__nav-mobile'));
    const mobileDropdownContainer = /** @type {HTMLElement | null} */ (document.querySelector('.fb-slide__mobile-dropdown-container'));

    if (mobileDropdown && mobileNavContainer) {
      // Store original positioning for restoration
      if (!this.originalMobileDropdownStyles) {
        this.originalMobileDropdownStyles = {
          position: mobileDropdown.style.position || '',
          right: mobileDropdown.style.right || '',
          left: mobileDropdown.style.left || '',
          transform: mobileDropdown.style.transform || '',
          zIndex: mobileDropdown.style.zIndex || '',
          bottom: mobileDropdown.style.bottom || ''
        };
      }

      // Store original nav container styles
      if (!this.originalNavContainerStyles) {
        this.originalNavContainerStyles = {
          justifyContent: mobileNavContainer.style.justifyContent || '',
          gap: mobileNavContainer.style.gap || ''
        };
      }

      // Position dropdown in the middle of the screen
      mobileDropdown.style.position = 'fixed';
      mobileDropdown.style.right = 'auto';
      mobileDropdown.style.left = '50%';
      mobileDropdown.style.transform = 'translateX(-50%)';
      mobileDropdown.style.zIndex = '10000';
      mobileDropdown.style.bottom = '80px'; // Position above the navigation bar

      // Center the nav container (which contains the button)
      mobileNavContainer.style.justifyContent = 'center';
      mobileNavContainer.style.gap = '1rem';

      // Ensure the dropdown container is positioned properly
      if (mobileDropdownContainer) {
        mobileDropdownContainer.style.position = 'relative';
      }
    }
  }

  /**
   * Restore mobile menu positioning after leaving reading mode.
   * @returns {void}
   */
  restoreMobileMenuPositioning() {
    // Restore original mobile dropdown positioning
    const mobileDropdown = document.getElementById('mobile-dropdown-menu');
    const mobileNavContainer = /** @type {HTMLElement | null} */ (document.querySelector('.fb-slide__nav-mobile'));
    const mobileDropdownContainer = /** @type {HTMLElement | null} */ (document.querySelector('.fb-slide__mobile-dropdown-container'));

    if (mobileDropdown && this.originalMobileDropdownStyles) {
      mobileDropdown.style.position = this.originalMobileDropdownStyles.position;
      mobileDropdown.style.right = this.originalMobileDropdownStyles.right;
      mobileDropdown.style.left = this.originalMobileDropdownStyles.left;
      mobileDropdown.style.transform = this.originalMobileDropdownStyles.transform;
      mobileDropdown.style.zIndex = this.originalMobileDropdownStyles.zIndex;
      mobileDropdown.style.bottom = this.originalMobileDropdownStyles.bottom;
    }

    if (mobileNavContainer && this.originalNavContainerStyles) {
      mobileNavContainer.style.justifyContent = this.originalNavContainerStyles.justifyContent;
      mobileNavContainer.style.gap = this.originalNavContainerStyles.gap;
    }

    if (mobileDropdownContainer) {
      mobileDropdownContainer.style.position = '';
    }
  }
}
