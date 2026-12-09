// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class TOCManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {HTMLElement | null} */
    this.tocSidebar = document.getElementById('slide-toc-sidebar');
    /** @type {HTMLElement | null} */
    this.tocContent = document.getElementById('slide-toc-content');
    /** @type {HTMLElement | null} */
    this.tocToggleBtn = document.getElementById('toggle-toc');
    /** @type {number | undefined} */
    this.pendingTocScrollPosition = undefined;

    this.bindEvents();
  }

  /**
   * Bind toggle and click events for the TOC sidebar.
   * @returns {void}
   */
  bindEvents() {
    if (!this.tocToggleBtn || !this.tocSidebar || !this.tocContent) {
      console.warn('TOCManager: TOC elements not found, skipping event binding');
      return;
    }

    // TOC toggle functionality.
    this.tocToggleBtn.addEventListener('click', () => {
      const wasCollapsed = this.tocSidebar.classList.contains('collapsed');
      this.tocSidebar.classList.toggle('collapsed');

      // If expanding and we have a pending scroll position, apply it.
      if (wasCollapsed && this.pendingTocScrollPosition !== undefined) {
        setTimeout(() => {
          this.tocContent.scrollTo({
            top: this.pendingTocScrollPosition,
            behavior: 'smooth'
          });
        }, 300); // Wait for expansion animation.
      }
    });

    // Click on collapsed sidebar to expand.
    this.tocSidebar.addEventListener('click', (event) => {
      if (this.tocSidebar.classList.contains('collapsed')) {
        // Don't toggle if clicking on the toggle button itself (prevent double toggle).
        if (!this.tocToggleBtn.contains(/** @type {Node} */ (event.target))) {
          this.tocSidebar.classList.remove('collapsed');

          // Apply pending scroll position when expanding.
          if (this.pendingTocScrollPosition !== undefined) {
            setTimeout(() => {
              this.tocContent.scrollTo({
                top: this.pendingTocScrollPosition,
                behavior: 'smooth'
              });
            }, 300); // Wait for expansion animation.
          }
        }
      }
    });
  }

  /**
   * Create the table of contents based on the current mode (slide or reading).
   * @returns {void}
   */
  createTableOfContents() {
    // console.log('Creating table of contents...');
    this.tocContent.innerHTML = '';

    if (this.slideViewer.isReadingMode) {
      this.createReadingModeTOC();
    } else {
      this.createSlideModeTOC();
    }
  }

  /**
   * Create TOC entries for slide mode from parsed slides.
   * @returns {void}
   */
  createSlideModeTOC() {
    this.slideViewer.slides.forEach((slide, index) => {
      // Read the slide's text data from the shared cache built in parseSlides.
      const cacheEntry = this.slideViewer.slideTextCache[index];
      /** @type {string} */
      let title = `Slide ${index + 1}`;
      /** @type {string} */
      let headingLevel = 'h2';

      // Special handling for the preview slide (first slide), when the
      // deck has one.
      if (index === 0 && this.slideViewer.config.overview) {
        title = 'Table of Contents';
        headingLevel = 'h1';
      } else if (cacheEntry && cacheEntry.headingText) {
        title = cacheEntry.headingText;
        headingLevel = cacheEntry.headingLevel || 'h2';
      }

      // Create container for number + item.
      const tocItemContainer = document.createElement('div');
      tocItemContainer.className = `fb-slide__toc-item-container ${headingLevel}`;

      // Create the clickable item.
      const tocItem = document.createElement('button');
      tocItem.className = `fb-slide__toc-item ${headingLevel}`;
      tocItem.setAttribute('data-slide-index', index.toString());

      // Create number element (inside the button).
      const numberElement = document.createElement('span');
      numberElement.className = 'fb-slide__toc-item-number';
      numberElement.textContent = (index + 1).toString();

      // Create title element with enhanced structure.
      const titleElement = document.createElement('div');
      titleElement.className = 'fb-slide__toc-item-title';

      // Main title.
      const mainTitle = document.createElement('div');
      mainTitle.className = 'fb-slide__toc-item-main-title';
      mainTitle.textContent = title;

      // Meta information.
      const metaElement = document.createElement('div');
      metaElement.className = 'fb-slide__toc-item-meta';

      // Reading time estimate.
      const readingTime = document.createElement('span');
      readingTime.className = 'fb-slide__toc-reading-time';
      const wordCount = cacheEntry ? cacheEntry.wordCount : this.estimateWordCount(slide);
      const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));

      // Create SVG icon for reading time
      const clockIcon = document.createElement('span');
      clockIcon.className = 'fb-slide__toc-icon';
      clockIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/></svg>`;

      readingTime.appendChild(clockIcon);
      readingTime.appendChild(document.createTextNode(`${readingTimeMinutes} min`));

      // Bookmark indicator (if slide is bookmarked).
      const bookmarkIndicator = document.createElement('span');
      bookmarkIndicator.className = 'fb-slide__toc-bookmark-indicator';
      bookmarkIndicator.style.display = 'none'; // Hidden by default, shown when bookmarked

      // Create SVG icon for bookmark (filled star like thumbnails)
      const starIcon = document.createElement('span');
      starIcon.className = 'fb-slide__toc-icon';
      starIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/></svg>`;

      bookmarkIndicator.appendChild(starIcon);
      bookmarkIndicator.appendChild(document.createTextNode('Bookmarked'));

      metaElement.appendChild(readingTime);
      metaElement.appendChild(bookmarkIndicator);

      titleElement.appendChild(mainTitle);
      titleElement.appendChild(metaElement);

      // Add chart icon for h1 items
      if (headingLevel === 'h1') {
        const chartIcon = document.createElement('span');
        chartIcon.className = 'fb-slide__toc-h1-icon';
        chartIcon.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>`;
        tocItem.appendChild(chartIcon);
      }

      // Create hover preview.
      const previewElement = document.createElement('div');
      previewElement.className = 'fb-slide__toc-item-preview';

      const previewContent = document.createElement('div');
      previewContent.className = 'fb-slide__toc-preview-content';

      // Preview text comes from the shared cache (headings stripped there),
      // avoiding a deep clone of every slide just to read its text.
      const previewText = (cacheEntry && cacheEntry.bodyText) || 'No content preview available';
      previewContent.textContent = previewText.length > 200 ?
        previewText.substring(0, 200) + '...' : previewText;

      previewElement.appendChild(previewContent);

      tocItem.appendChild(numberElement);
      tocItem.appendChild(titleElement);
      tocItem.appendChild(previewElement);

      tocItem.addEventListener('click', () => {
        this.slideViewer.goToSlide(index);
        tocItem.blur();
      });

      // Hover effects are now handled by global CSS.

      tocItemContainer.appendChild(tocItem);

      this.tocContent.appendChild(tocItemContainer);
      // console.log('Added TOC item:', title, 'with classes:', tocItemContainer.className);
    });

    // console.log('TOC items created, total:', this.slideViewer.slides.length);
    this.updateTocSelection();
    // Update bookmark indicators after TOC creation.
    setTimeout(() => this.updateBookmarkIndicators(), 100);
  }

  /**
   * Create TOC entries for reading mode from headings in the document.
   * @returns {void}
   */
  createReadingModeTOC() {
    // Find all headings in the reading mode content.
    const readingContent = document.querySelector('.fb-slide__reading-mode-content');
    if (!readingContent) {
      console.warn('No reading mode content found for TOC generation');
      return;
    }

    const headings = readingContent.querySelectorAll('h1, h2, h3, h4, h5, h6');
    // console.log('Found headings in reading mode:', headings.length);

    headings.forEach((heading, index) => {
      const title = heading.textContent.trim();
      const headingLevel = heading.tagName.toLowerCase();

      // Create unique ID for heading if it doesn't have one.
      if (!heading.id) {
        // Create a more descriptive ID based on the heading text.
        const cleanTitle = title.toLowerCase()
          .replace(/[^\w\s-]/g, '') // Remove special characters.
          .replace(/\s+/g, '-') // Replace spaces with hyphens.
          .slice(0, 50); // Limit length.
        heading.id = `reading-${cleanTitle}-${index}`;
      }

      // console.log('Processing heading:', title, 'with ID:', heading.id);

      // Create container for number + item.
      const tocItemContainer = document.createElement('div');
      tocItemContainer.className = `fb-slide__toc-item-container ${headingLevel}`;

      // Create the clickable item.
      const tocItem = document.createElement('button');
      tocItem.className = `fb-slide__toc-item ${headingLevel}`;
      tocItem.setAttribute('data-heading-id', heading.id);

      // Create number element (inside the button).
      const numberElement = document.createElement('span');
      numberElement.className = 'fb-slide__toc-item-number';
      numberElement.textContent = (index + 1).toString();

      // Create title element with enhanced structure.
      const titleElement = document.createElement('div');
      titleElement.className = 'fb-slide__toc-item-title';

      // Main title.
      const mainTitle = document.createElement('div');
      mainTitle.className = 'fb-slide__toc-item-main-title';
      mainTitle.textContent = title;

      // Meta information.
      const metaElement = document.createElement('div');
      metaElement.className = 'fb-slide__toc-item-meta';

      // Reading time estimate for section.
      const readingTime = document.createElement('span');
      readingTime.className = 'fb-slide__toc-reading-time';
      const sectionWordCount = this.estimateHeadingSectionWordCount(/** @type {HTMLElement} */ (heading));
      const readingTimeMinutes = Math.max(1, Math.ceil(sectionWordCount / 200));

      // Create SVG icon for reading time
      const clockIcon = document.createElement('span');
      clockIcon.className = 'fb-slide__toc-icon';
      clockIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12,6 12,12 16,14"/></svg>`;

      readingTime.appendChild(clockIcon);
      readingTime.appendChild(document.createTextNode(`${readingTimeMinutes} min`));

      metaElement.appendChild(readingTime);
      titleElement.appendChild(mainTitle);
      titleElement.appendChild(metaElement);

      // Create hover preview for reading mode.
      const previewElement = document.createElement('div');
      previewElement.className = 'fb-slide__toc-item-preview';

      const previewContent = document.createElement('div');
      previewContent.className = 'fb-slide__toc-preview-content';

      // Extract preview text from section content.
      const sectionContent = this.getSectionContentAfterHeading(/** @type {HTMLElement} */ (heading));
      const previewText = sectionContent || 'No content preview available';
      previewContent.textContent = previewText.length > 200 ?
        previewText.substring(0, 200) + '...' : previewText;

      previewElement.appendChild(previewContent);

      tocItem.appendChild(numberElement);
      tocItem.appendChild(titleElement);
      tocItem.appendChild(previewElement);

      tocItem.addEventListener('click', () => {
        this.scrollToHeading(heading.id);
        tocItem.blur();
      });

      tocItemContainer.appendChild(tocItem);
      this.tocContent.appendChild(tocItemContainer);
      // console.log('Added reading mode TOC item:', title, 'with ID:', heading.id);
    });

    // console.log('Reading mode TOC items created, total:', headings.length);
  }

  /**
   * Scroll the slide content to the heading with the given ID.
   * @param {string} headingId - The DOM ID of the heading to scroll to.
   * @returns {void}
   */
  scrollToHeading(headingId) {
    // console.log('Attempting to scroll to heading:', headingId);
    const heading = document.getElementById(headingId);

    if (heading) {
      // console.log('Found heading element:', heading);

      // Find the scrollable container (the slide content area).
      const slideContent = /** @type {HTMLElement | null} */ (document.querySelector('.fb-slide__content'));

      if (slideContent) {
        // Check if this is the first TOC item - if so, scroll to top.
        const firstTocItem = this.tocContent.querySelector('.fb-slide__toc-item');
        const isFirstItem = firstTocItem && firstTocItem.getAttribute('data-heading-id') === headingId;

        if (isFirstItem) {
          // console.log('First TOC item clicked, scrolling to top');
          slideContent.scrollTo({
            top: 0,
            behavior: 'smooth'
          });
        } else {
          // For other items, get the heading's position relative to the document.
          const headingOffsetTop = this.getElementOffsetTop(heading, slideContent);
          const targetPosition = headingOffsetTop - 20; // 20px offset from top.

          // console.log('Current scroll position:', slideContent.scrollTop);
          // console.log('Target scroll position:', targetPosition);
          // console.log('Heading offset from container:', headingOffsetTop);

          slideContent.scrollTo({
            top: Math.max(0, targetPosition), // Ensure we don't scroll to negative position.
            behavior: 'smooth'
          });
        }
      } else {
        // Fallback to default scrollIntoView.
        // console.log('Using fallback scrollIntoView');
        heading.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }

      // Update active state.
      this.updateReadingModeTocSelection(headingId);
    } else {
      //  console.warn('Heading not found with ID:', headingId);
    }
  }

  /**
   * Calculate an element's offset top relative to a container.
   * @param {HTMLElement} element - The target element.
   * @param {HTMLElement} container - The scrollable container.
   * @returns {number} The offset top in pixels.
   */
  // Helper function to calculate element's offset relative to a container.
  getElementOffsetTop(element, container) {
    let offsetTop = 0;
    /** @type {HTMLElement | null} */
    let currentElement = element;

    while (currentElement && currentElement !== container) {
      offsetTop += currentElement.offsetTop;
      currentElement = /** @type {HTMLElement | null} */ (currentElement.offsetParent);
    }

    return offsetTop;
  }

  /**
   * Update the active TOC item in reading mode by heading ID.
   * @param {string} activeHeadingId - The ID of the currently active heading.
   * @returns {void}
   */
  updateReadingModeTocSelection(activeHeadingId) {
    const tocItems = this.tocContent.querySelectorAll('.fb-slide__toc-item');
    tocItems.forEach(item => {
      const headingId = item.getAttribute('data-heading-id');
      const isActive = headingId === activeHeadingId;
      item.classList.toggle('active', isActive);

      if (isActive) {
        this.scrollTocToActiveItem(/** @type {HTMLElement} */ (item));
      }
    });
  }

  /**
   * Update the active TOC item in slide mode based on current slide index.
   * @returns {void}
   */
  updateTocSelection() {
    const tocItems = this.tocContent.querySelectorAll('.fb-slide__toc-item');
    tocItems.forEach((item, index) => {
      const isActive = index === this.slideViewer.currentSlide;
      item.classList.toggle('active', isActive);

      if (isActive) {
        // Auto-scroll the TOC to show the active item.
        this.scrollTocToActiveItem(/** @type {HTMLElement} */ (item));
      }
      // Active/inactive styling is now handled by global CSS.
    });
  }

  /**
   * Scroll the TOC container to make the active item visible.
   * @param {HTMLElement} activeItem - The active TOC item element.
   * @returns {void}
   */
  scrollTocToActiveItem(activeItem) {
    if (!activeItem) {
      return;
    }

    // Always calculate and store the scroll position for the active item.
    const tocContainer = this.tocContent;
    const containerHeight = tocContainer.offsetHeight || 300; // Fallback height.
    const itemHeight = activeItem.offsetHeight || 60; // Fallback height.
    const scrollOffset = activeItem.offsetTop - (containerHeight / 2) + (itemHeight / 2);

    // Store the calculated scroll position.
    this.pendingTocScrollPosition = Math.max(0, scrollOffset);

    // Only perform the actual scroll if TOC is expanded.
    if (this.tocSidebar.classList.contains('collapsed')) {
      return;
    }

    // Use a small delay to ensure the DOM has updated after any transitions.
    setTimeout(() => {
      // Double-check that TOC is still expanded.
      if (this.tocSidebar.classList.contains('collapsed')) {
        return;
      }

      const containerRect = tocContainer.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();

      // Calculate if the item is visible in the container.
      const isVisible = itemRect.top >= containerRect.top &&
                       itemRect.bottom <= containerRect.bottom;

      if (!isVisible) {
        // Smooth scroll to the calculated position.
        tocContainer.scrollTo({
          top: this.pendingTocScrollPosition,
          behavior: 'smooth'
        });
      }
    }, 50);
  }

  /**
   * Estimate the word count in a slide element.
   * @param {HTMLElement | Element} slide - The slide element.
   * @returns {number} The estimated word count.
   */
  // Helper function to estimate word count in a slide.
  estimateWordCount(slide) {
    const textContent = slide.textContent || '';
    // Simple word count: split by whitespace and filter empty strings.
    const words = textContent.trim().split(/\s+/).filter(word => word.length > 0);
    return words.length;
  }

  /**
   * Estimate the word count for a heading's section (until the next same-or-higher-level heading).
   * @param {HTMLElement} heading - The heading element.
   * @returns {number} The estimated word count for the section.
   */
  // Helper function to estimate word count for a heading section.
  estimateHeadingSectionWordCount(heading) {
    let wordCount = 0;
    let currentElement = heading.nextElementSibling;

    // Count words until we reach another heading of the same or higher level.
    const headingLevel = parseInt(heading.tagName.charAt(1));

    while (currentElement) {
      const isHeading = /^H[1-6]$/.test(currentElement.tagName);

      if (isHeading) {
        const currentLevel = parseInt(currentElement.tagName.charAt(1));
        if (currentLevel <= headingLevel) {
          break; // Stop at same or higher level heading.
        }
      }

      if (currentElement.textContent) {
        const words = currentElement.textContent.trim().split(/\s+/).filter(word => word.length > 0);
        wordCount += words.length;
      }

      currentElement = currentElement.nextElementSibling;
    }

    return wordCount;
  }

  /**
   * Get the text content of a section after a heading, for use as a preview.
   * @param {HTMLElement} heading - The heading element.
   * @returns {string} The section text content (up to 300 characters).
   */
  // Helper function to get section content after a heading for preview.
  getSectionContentAfterHeading(heading) {
    let content = '';
    let currentElement = heading.nextElementSibling;

    // Get content until we reach another heading of the same or higher level.
    const headingLevel = parseInt(heading.tagName.charAt(1));

    while (currentElement && content.length < 300) {
      const isHeading = /^H[1-6]$/.test(currentElement.tagName);

      if (isHeading) {
        const currentLevel = parseInt(currentElement.tagName.charAt(1));
        if (currentLevel <= headingLevel) {
          break; // Stop at same or higher level heading.
        }
      }

      if (currentElement.textContent) {
        const elementText = currentElement.textContent.trim();
        if (elementText) {
          content += (content ? ' ' : '') + elementText;
        }
      }

      currentElement = currentElement.nextElementSibling;
    }

    return content;
  }

  /**
   * Update bookmark indicators for all TOC items based on current bookmarks.
   * @returns {void}
   */
  // Method to update bookmark indicators for TOC items.
  updateBookmarkIndicators() {
    if (!this.slideViewer.bookmarkManager) return;

    const tocItems = this.tocContent.querySelectorAll('.fb-slide__toc-item-container');
    tocItems.forEach((container, index) => {
      const bookmarkIndicator = /** @type {HTMLElement | null} */ (container.querySelector('.fb-slide__toc-bookmark-indicator'));
      if (bookmarkIndicator) {
        const isBookmarked = this.slideViewer.bookmarkManager.bookmarks.has(index);
        bookmarkIndicator.style.display = isBookmarked ? 'flex' : 'none';
      }
    });
  }
}
