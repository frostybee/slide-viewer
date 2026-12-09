// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class BookmarkManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {Set<number>} */
    this.bookmarks = new Set();
    /** @type {string} */
    this.storageKey = `slide-bookmarks-${window.location.pathname}`;

    /** @type {HTMLButtonElement | null} */
    this.bookmarkBtn = null;
    /** @type {HTMLDivElement | null} */
    this.bookmarkPanel = null;
    /** @type {HTMLElement | null} */
    this.bookmarkList = null;
    /** @type {HTMLButtonElement | null} */
    this.bookmarkToggle = null;
    /** @type {HTMLElement | null} */
    this.bookmarkEmpty = null;

    this.init();
  }

  /**
   * Initialize by loading bookmarks, creating UI, and binding events.
   * @returns {void}
   */
  init() {
    this.loadBookmarks();
    this.createBookmarkUI();
    this.bindEvents();
  }

  /**
   * Create all bookmark UI elements (toggle button, star button, panel) and insert them into the DOM.
   * @returns {void}
   */
  createBookmarkUI() {
    // Create bookmark toggle button for toolbar.
    this.bookmarkToggle = /** @type {HTMLButtonElement} */ (document.createElement('button'));
    this.bookmarkToggle.className = 'fb-slide__nav-btn fb-slide__compact-btn fb-slide__bookmark-toggle';
    this.bookmarkToggle.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
      </svg>
      <span class="fb-slide__bookmark-count">0</span>
    `;
    this.bookmarkToggle.setAttribute('aria-label', 'Toggle bookmarks panel');
    this.bookmarkToggle.setAttribute('title', 'Bookmarks (Shift+B)');

    // Create bookmark star button for current slide.
    this.bookmarkBtn = /** @type {HTMLButtonElement} */ (document.createElement('button'));
    this.bookmarkBtn.className = 'fb-slide__bookmark-btn';
    this.bookmarkBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>
      </svg>
    `;
    this.bookmarkBtn.setAttribute('aria-label', 'Bookmark this slide');
    this.bookmarkBtn.setAttribute('title', 'Bookmark slide (B)');

    // Create bookmark panel.
    this.bookmarkPanel = /** @type {HTMLDivElement} */ (document.createElement('div'));
    this.bookmarkPanel.className = 'fb-slide__bookmark-panel hidden';
    this.bookmarkPanel.innerHTML = `
      <div class="fb-slide__bookmark-header">
        <h3>Bookmarks</h3>
        <button class="fb-slide__bookmark-close" aria-label="Close bookmarks panel">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="fb-slide__bookmark-content">
        <div class="fb-slide__bookmark-list"></div>
        <div class="fb-slide__bookmark-empty hidden">
          <p>No bookmarks yet. Press 'B' to bookmark the current slide.</p>
        </div>
      </div>
    `;

    this.bookmarkList = this.bookmarkPanel.querySelector('.fb-slide__bookmark-list');
    this.bookmarkEmpty = this.bookmarkPanel.querySelector('.fb-slide__bookmark-empty');

    // Insert bookmark elements into the DOM.
    const modal = this.slideViewer.modal;
    const slideControls = modal.querySelector('.fb-slide__controls');
    const slideHeader = modal.querySelector('.fb-slide__header');

    if (slideControls) {
      const prevButton = slideControls.querySelector('#prev-slide');
      const overviewButton = slideControls.querySelector('#show-thumbnails');

      if (prevButton && overviewButton && overviewButton.parentNode) {
        // Insert in the same zone as the overview button
        overviewButton.parentNode.insertBefore(this.bookmarkToggle, overviewButton);
      } else if (prevButton && prevButton.parentNode) {
        // Insert after prev button in its zone
        prevButton.parentNode.insertBefore(this.bookmarkToggle, prevButton.nextSibling);
      } else {
        // Fallback: find primary zone or use slideControls
        const primaryZone = slideControls.querySelector('.fb-slide__nav-primary');
        if (primaryZone) {
          primaryZone.appendChild(this.bookmarkToggle);
        } else {
          slideControls.insertBefore(this.bookmarkToggle, slideControls.firstChild);
        }
      }
    }

    if (slideHeader) {
      slideHeader.appendChild(this.bookmarkBtn);
    }

    modal.appendChild(this.bookmarkPanel);
  }

  /**
   * Bind click events for bookmark toggle, star button, and panel close.
   * @returns {void}
   */
  bindEvents() {
    // Bookmark toggle button.
    this.bookmarkToggle.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.togglePanel();
    });

    // Bookmark current slide button.
    this.bookmarkBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.toggleBookmark(this.slideViewer.currentSlide);
      this.bookmarkBtn.blur();
    });

    // Close panel button.
    const closeBtn = this.bookmarkPanel.querySelector('.fb-slide__bookmark-close');
    closeBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.closePanel();
    });

    // Close panel when clicking outside.
    this.bookmarkPanel.addEventListener('click', (event) => {
      if (event.target === this.bookmarkPanel) {
        this.closePanel();
      }
    });
  }

  /**
   * Load bookmarks from localStorage.
   * @returns {void}
   */
  loadBookmarks() {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        this.bookmarks = new Set(JSON.parse(saved));
      }
    } catch (error) {
      console.warn('Could not load bookmarks:', error);
      this.bookmarks = new Set();
    }
  }

  /**
   * Save current bookmarks to localStorage.
   * @returns {void}
   */
  saveBookmarks() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([...this.bookmarks]));
    } catch (error) {
      console.warn('Could not save bookmarks:', error);
    }
  }

  /**
   * Toggle the bookmark state for a given slide.
   * @param {number} slideIndex - The 0-based slide index.
   * @returns {void}
   */
  toggleBookmark(slideIndex) {
    if (this.bookmarks.has(slideIndex)) {
      this.removeBookmark(slideIndex);
    } else {
      this.addBookmark(slideIndex);
    }
  }

  /**
   * Add a bookmark for the given slide index.
   * @param {number} slideIndex - The 0-based slide index.
   * @returns {void}
   */
  addBookmark(slideIndex) {
    this.bookmarks.add(slideIndex);
    this.saveBookmarks();
    this.updateUI();
    this.updateBookmarksList();
    this.updateThumbnailBookmarkIndicators();

    // Update TOC bookmark indicators
    if (this.slideViewer.tocManager) {
      this.slideViewer.tocManager.updateBookmarkIndicators();
    }

    // Announce to screen readers.
    this.slideViewer.announce(`Slide ${slideIndex + 1} bookmarked`);
  }

  /**
   * Remove a bookmark for the given slide index.
   * @param {number} slideIndex - The 0-based slide index.
   * @returns {void}
   */
  removeBookmark(slideIndex) {
    this.bookmarks.delete(slideIndex);
    this.saveBookmarks();
    this.updateUI();
    this.updateBookmarksList();
    this.updateThumbnailBookmarkIndicators();

    // Update TOC bookmark indicators
    if (this.slideViewer.tocManager) {
      this.slideViewer.tocManager.updateBookmarkIndicators();
    }

    // Announce to screen readers.
    this.slideViewer.announce(`Slide ${slideIndex + 1} bookmark removed`);
  }

  /**
   * Update the bookmark button and toggle UI state based on current slide.
   * @returns {void}
   */
  updateUI() {
    const currentSlide = this.slideViewer.currentSlide;
    const isBookmarked = this.bookmarks.has(currentSlide);

    // Update bookmark button.
    this.bookmarkBtn.classList.toggle('bookmarked', isBookmarked);
    this.bookmarkBtn.setAttribute('aria-label',
      isBookmarked ? 'Remove bookmark from this slide' : 'Bookmark this slide'
    );


    // Update bookmark count.
    const count = this.bookmarks.size;
    const countEl = this.bookmarkToggle.querySelector('.fb-slide__bookmark-count');
    /** @type {HTMLElement} */ (countEl).textContent = count.toString();
    /** @type {HTMLElement} */ (countEl).style.display = count > 0 ? 'inline' : 'none';

    this.bookmarkToggle.setAttribute('aria-label',
      `Toggle bookmarks panel (${count} bookmark${count !== 1 ? 's' : ''})`
    );
  }

  /**
   * Rebuild the bookmarks list inside the panel.
   * @returns {void}
   */
  updateBookmarksList() {
    const sortedBookmarks = [...this.bookmarks].sort((a, b) => a - b);

    if (sortedBookmarks.length === 0) {
      this.bookmarkList.innerHTML = '';
      this.bookmarkEmpty.classList.remove('hidden');
      return;
    }

    this.bookmarkEmpty.classList.add('hidden');
    this.bookmarkList.innerHTML = '';

    sortedBookmarks.forEach(slideIndex => {
      const slideNumber = slideIndex + 1;

      // Preview text comes from the shared per-slide cache; textContent
      // assignment below keeps content with literal markup rendering as text.
      const cacheEntry = this.slideViewer.slideTextCache[slideIndex];
      let previewText = '';
      if (cacheEntry) {
        if (cacheEntry.headingText) {
          previewText = cacheEntry.headingText;
        } else {
          previewText = cacheEntry.text.slice(0, 100).trim();
          if (cacheEntry.text.length > 100) previewText += '...';
        }
      }

      const item = document.createElement('div');
      item.className = 'fb-slide__bookmark-item';
      item.dataset.slide = slideIndex.toString();
      item.tabIndex = 0;

      const info = document.createElement('div');
      info.className = 'fb-slide__bookmark-info';

      const number = document.createElement('div');
      number.className = 'fb-slide__bookmark-number';
      number.textContent = `Slide ${slideNumber}`;

      const preview = document.createElement('div');
      preview.className = 'fb-slide__bookmark-preview';
      preview.textContent = previewText;

      info.appendChild(number);
      info.appendChild(preview);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'fb-slide__bookmark-remove';
      removeBtn.setAttribute('aria-label', `Remove bookmark from slide ${slideNumber}`);
      removeBtn.dataset.slide = slideIndex.toString();
      removeBtn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      `;
      removeBtn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.removeBookmark(slideIndex);
      });

      item.appendChild(info);
      item.appendChild(removeBtn);

      item.addEventListener('click', (event) => {
        // Don't navigate if clicking the remove button.
        if (/** @type {HTMLElement} */ (event.target).closest('.fb-slide__bookmark-remove')) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        this.slideViewer.goToSlide(slideIndex);
        this.closePanel();
      });

      this.bookmarkList.appendChild(item);
    });
  }

  /**
   * Toggle the bookmarks panel open or closed.
   * @returns {void}
   */
  togglePanel() {
    if (this.bookmarkPanel.classList.contains('hidden')) {
      this.openPanel();
    } else {
      this.closePanel();
    }
  }

  /**
   * Open the bookmarks panel and focus the first item.
   * @returns {void}
   */
  openPanel() {
    this.bookmarkPanel.classList.remove('hidden');
    this.updateBookmarksList();

    // Focus first bookmark or close button.
    setTimeout(() => {
      const firstBookmark = /** @type {HTMLElement | null} */ (this.bookmarkList.querySelector('.fb-slide__bookmark-item'));
      const closeBtn = /** @type {HTMLElement | null} */ (this.bookmarkPanel.querySelector('.fb-slide__bookmark-close'));

      if (firstBookmark) {
        // Items are built with tabIndex = 0, so focus() works.
        firstBookmark.focus();
      } else if (closeBtn) {
        closeBtn.focus();
      }
    }, 100);

    // Announce panel opening.
    this.slideViewer.announce('Bookmarks panel opened');
  }

  /**
   * Close the bookmarks panel and return focus to the toggle.
   * @returns {void}
   */
  closePanel() {
    this.bookmarkPanel.classList.add('hidden');

    // Return focus to bookmark toggle.
    this.bookmarkToggle.focus();

    // Announce panel closing.
    this.slideViewer.announce('Bookmarks panel closed');
  }

  /**
   * Handle keyboard shortcuts for bookmarking.
   * @param {KeyboardEvent} event - The keyboard event.
   * @returns {boolean} Whether the event was handled.
   */
  // Handle keyboard shortcuts.
  handleKeyPress(event) {
    // 'B' key to toggle bookmark for current slide.
    if (event.key === 'b' || event.key === 'B') {
      if (!event.shiftKey) {
        event.preventDefault();
        this.toggleBookmark(this.slideViewer.currentSlide);
        return true;
      }
    }

    // 'Shift+B' to toggle bookmarks panel.
    if ((event.key === 'b' || event.key === 'B') && event.shiftKey) {
      event.preventDefault();
      this.togglePanel();
      return true;
    }

    return false;
  }

  /**
   * Called when the current slide changes to update bookmark button state.
   * @returns {void}
   */
  // Called when slide changes to update bookmark button state.
  onSlideChange() {
    this.updateUI();

    // Hide bookmark button on slide overview page (slide 0), when the deck
    // has one.
    const onOverview =
      this.slideViewer.config.overview && this.slideViewer.currentSlide === 0;
    if (this.bookmarkBtn) {
      this.bookmarkBtn.style.display = onOverview ? 'none' : '';
    }

    // Update thumbnail bookmark indicators if on overview page.
    if (onOverview) {
      this.updateThumbnailBookmarkIndicators();
    }
  }

  /**
   * Update bookmark star indicators on thumbnail elements in the overview page.
   * @returns {void}
   */
  // Update bookmark indicators on thumbnails in overview page.
  updateThumbnailBookmarkIndicators() {
    const thumbnails = document.querySelectorAll('.fb-slide__thumbnail');

    thumbnails.forEach(thumbnail => {
      const slideNumber = parseInt(/** @type {HTMLElement} */ (thumbnail).dataset.slideNumber);
      const slideIndex = slideNumber - 1; // Convert to 0-based index.
      const isBookmarked = this.bookmarks.has(slideIndex);

      // Remove existing bookmark indicator.
      const existingIndicator = thumbnail.querySelector('.fb-slide__thumbnail-bookmark');
      if (existingIndicator) {
        existingIndicator.remove();
      }

      // Add bookmark indicator if slide is bookmarked.
      if (isBookmarked) {
        const bookmarkIndicator = document.createElement('div');
        bookmarkIndicator.className = 'fb-slide__thumbnail-bookmark';
        bookmarkIndicator.innerHTML = `
          <svg viewBox="0 0 24 24" fill="currentColor" stroke="none">
            <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>
          </svg>
        `;
        bookmarkIndicator.setAttribute('aria-label', `Slide ${slideNumber} is bookmarked`);
        thumbnail.appendChild(bookmarkIndicator);
      }
    });
  }

  /**
   * Export bookmarks data for external use.
   * @returns {{ url: string; bookmarks: number[]; timestamp: string }}
   */
  // Get bookmarks for export.
  exportBookmarks() {
    return {
      url: window.location.pathname,
      bookmarks: [...this.bookmarks],
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Import bookmarks from external data.
   * @param {{ bookmarks?: number[] }} data - The bookmark data to import.
   * @returns {void}
   */
  // Import bookmarks.
  importBookmarks(data) {
    if (data.bookmarks && Array.isArray(data.bookmarks)) {
      this.bookmarks = new Set(data.bookmarks);
      this.saveBookmarks();
      this.updateUI();
      this.updateBookmarksList();
      this.updateThumbnailBookmarkIndicators();
    }
  }

  /**
   * Show or hide bookmark elements based on reading mode state.
   * @param {boolean} isReadingMode - Whether reading mode is active.
   * @returns {void}
   */
  // Show/hide bookmark elements based on reading mode.
  updateReadingModeVisibility(isReadingMode) {
    if (this.bookmarkBtn) {
      this.bookmarkBtn.style.display = isReadingMode ? 'none' : '';
    }
    if (this.bookmarkToggle) {
      this.bookmarkToggle.style.display = isReadingMode ? 'none' : '';
    }
  }
}
