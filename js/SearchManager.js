// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check

/**
 * @typedef {{ element: HTMLElement; text: string; level: string; position: number }} HeadingCacheEntry
 * @typedef {{ node: Text; index: number; text: string }} TextMatch
 */

export class SearchManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.searchTimeout = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.sidebarSearchTimeout = null;
    /** @type {HeadingCacheEntry[] | null} */
    this.headingPositionsCache = null;
    /** @type {number} */
    this.selectedResultIndex = -1;

    // DOM elements.
    /** @type {HTMLInputElement | null} */
    this.searchInput = /** @type {HTMLInputElement | null} */ (document.getElementById('slide-search-input'));
    /** @type {HTMLElement | null} */
    this.clearSearchBtn = document.getElementById('clear-search');
    /** @type {HTMLElement | null} */
    this.searchModal = document.getElementById('slideviewer-search-modal');
    /** @type {HTMLInputElement | null} */
    this.searchModalInput = /** @type {HTMLInputElement | null} */ (document.getElementById('slideviewer-search-modal-input'));
    /** @type {HTMLElement | null} */
    this.searchModalClose = document.getElementById('slideviewer-search-modal-close');
    /** @type {HTMLElement | null} */
    this.searchModalClear = document.getElementById('slideviewer-search-modal-clear');
    /** @type {HTMLElement | null} */
    this.searchResultsCount = document.getElementById('slideviewer-search-results-count');
    /** @type {HTMLElement | null} */
    this.searchResultsList = document.getElementById('slideviewer-search-results-list');

    this.bindEvents();
  }

  /**
   * Bind event listeners for search inputs and modals.
   * @returns {void}
   */
  bindEvents() {
    // Search functionality (debounced: each search walks every slide and
    // rewrites TOC visibility, so per-keystroke execution is wasteful).
    if (this.searchInput) {
      this.searchInput.addEventListener('input', (e) => {
        if (this.sidebarSearchTimeout) {
          clearTimeout(this.sidebarSearchTimeout);
        }
        this.sidebarSearchTimeout = setTimeout(() => {
          this.performSearch(/** @type {HTMLInputElement} */ (e.target).value);
        }, 200);
      });
    }

    if (this.clearSearchBtn) {
      this.clearSearchBtn.addEventListener('click', () => {
        this.clearSearch();
      });
    }

    // Search modal functionality.
    if (this.searchModalClose) {
      this.searchModalClose.addEventListener('click', () => {
        this.closeSearchModal();
      });
    }

    if (this.searchModalClear) {
      this.searchModalClear.addEventListener('click', () => {
        this.clearSearchModal();
      });
    }

    if (this.searchModalInput) {
      this.searchModalInput.addEventListener('input', (e) => {
        // Clear previous timeout.
        if (this.searchTimeout) {
          clearTimeout(this.searchTimeout);
        }

        // Debounce search to avoid excessive DOM operations.
        this.searchTimeout = setTimeout(() => {
          this.performSearchModal(/** @type {HTMLInputElement} */ (e.target).value);
        }, 300); // Wait 300ms after user stops typing.
      });

      this.searchModalInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          // Stop propagation so the document-level Escape handler does not
          // also close the next overlay in the same keypress.
          e.stopPropagation();
          this.closeSearchModal();
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          this.navigateResults(1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          this.navigateResults(-1);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          this.selectCurrentResult();
        }
      });
    }

    // Close search modal when clicking outside.
    if (this.searchModal) {
      this.searchModal.addEventListener('click', (event) => {
        if (event.target === this.searchModal) {
          this.closeSearchModal();
        }
      });
    }
  }

  /**
   * Perform a search across slides and update the TOC.
   * @param {string} query - The search query string.
   * @returns {void}
   */
  performSearch(query) {
    // Only search if slideshow is open.
    if (this.slideViewer.modal.classList.contains('hidden')) {
      return;
    }

    const trimmedQuery = query.trim().toLowerCase();

    // Show/hide clear button based on query.
    if (this.clearSearchBtn) {
      if (trimmedQuery) {
        this.clearSearchBtn.classList.add('visible');
      } else {
        this.clearSearchBtn.classList.remove('visible');
      }
    }

    if (!trimmedQuery) {
      // Clear search results and show all TOC items.
      this.clearSearchResults();
      return;
    }

    // Search across all slides.
    this.searchAllSlides(trimmedQuery);
  }

  /**
   * Search through all slides for the given query and update the TOC.
   * @param {string} query - The lowercase search query.
   * @returns {void}
   */
  searchAllSlides(query) {
    /** @type {number[]} */
    const matchingSlides = [];

    // Search the cached slide text. Index 0 is the overview slide, which
    // contains thumbnail copies of every slide's text and would match
    // nearly any query, so it is always skipped.
    const cache = this.slideViewer.slideTextCache;
    for (let index = 1; index < cache.length; index++) {
      if (cache[index].lowerText.includes(query)) {
        matchingSlides.push(index);
      }
    }

    // console.log(`Found ${matchingSlides.length} slides matching "${query}":`, matchingSlides);

    // Update TOC to show only matching slides.
    this.updateTOCWithSearchResults(matchingSlides, query);

    // If we have matches and user is not on a matching slide, go to first match.
    if (matchingSlides.length > 0 && !matchingSlides.includes(this.slideViewer.currentSlide)) {
      this.slideViewer.goToSlide(matchingSlides[0]);
    }
  }

  /**
   * Update the TOC and thumbnail grid to show only matching slides.
   * @param {number[]} matchingSlides - Array of matching slide indices.
   * @param {string} query - The search query.
   * @returns {void}
   */
  updateTOCWithSearchResults(matchingSlides, query) {
    // Filter TOC items.
    const tocItems = this.slideViewer.tocContent.querySelectorAll('.fb-slide__toc-item-container');
    // console.log('Found TOC items for filtering:', tocItems.length);

    tocItems.forEach((item, index) => {
      const isMatch = matchingSlides.includes(index);

      if (isMatch) {
        // Show matching slides and add search match class.
        /** @type {HTMLElement} */ (item).style.display = '';
        item.classList.add('fb-slide__search-match');

        // Highlight the search term in the title.
        const titleElement = item.querySelector('.fb-slide__toc-item-title');
        if (titleElement) {
          this.highlightText(/** @type {HTMLElement} */ (titleElement), query);
        }
      } else {
        // Hide non-matching slides.
        /** @type {HTMLElement} */ (item).style.display = 'none';
        item.classList.remove('fb-slide__search-match');
      }
    });

    // Also filter thumbnail grid if it exists.
    this.updateThumbnailGridWithSearchResults(matchingSlides);
  }

  /**
   * Update the thumbnail grid to show only matching slides.
   * @param {number[]} matchingSlides - Array of matching slide indices.
   * @returns {void}
   */
  updateThumbnailGridWithSearchResults(matchingSlides) {
    // Find thumbnail grid (usually in the first slide if it's a preview slide).
    const thumbnailGrid = this.slideViewer.slideContent.querySelector('.fb-slide__preview-grid');
    if (!thumbnailGrid) {
      // console.log('No thumbnail grid found to filter');
      return;
    }

    const thumbnails = thumbnailGrid.querySelectorAll('.fb-slide__thumbnail');
    // console.log('Found thumbnails for filtering:', thumbnails.length);

    thumbnails.forEach((thumbnail, index) => {
      // Note: thumbnail index might be offset by 1 if there's a preview slide.
      // Check if this thumbnail corresponds to a matching slide.
      const slideIndex = index + 1; // Adjust for preview slide offset
      const isMatch = matchingSlides.includes(slideIndex);

      if (isMatch) {
        // Show matching thumbnail and add search match class.
        /** @type {HTMLElement} */ (thumbnail).style.display = '';
        thumbnail.classList.add('fb-slide__search-match');
        // console.log(`Thumbnail ${index} highlighted as match`);
      } else {
        // Hide non-matching thumbnail.
        /** @type {HTMLElement} */ (thumbnail).style.display = 'none';
        thumbnail.classList.remove('fb-slide__search-match');
        // console.log(`Thumbnail ${index} hidden`);
      }
    });
  }

  /**
   * Clear search result styling from the thumbnail grid.
   * @returns {void}
   */
  clearThumbnailGridSearchResults() {
    const thumbnailGrid = this.slideViewer.slideContent.querySelector('.fb-slide__preview-grid');
    if (!thumbnailGrid) return;

    const thumbnails = thumbnailGrid.querySelectorAll('.fb-slide__thumbnail');
    thumbnails.forEach(thumbnail => {
      // Clear search state.
      /** @type {HTMLElement} */ (thumbnail).style.display = '';
      thumbnail.classList.remove('fb-slide__search-match');
    });
  }

  /**
   * Clear all search result highlights and restore TOC items visibility.
   * @returns {void}
   */
  clearSearchResults() {
    const tocItems = this.slideViewer.tocContent.querySelectorAll('.fb-slide__toc-item-container');

    tocItems.forEach(item => {
      // Clear search state.
      /** @type {HTMLElement} */ (item).style.display = '';
      item.classList.remove('fb-slide__search-match');

      // Remove highlights from title.
      const titleElement = item.querySelector('.fb-slide__toc-item-title');
      if (titleElement) {
        this.removeHighlights(/** @type {HTMLElement} */ (item));
      }
    });

    // Also clear thumbnail grid.
    this.clearThumbnailGridSearchResults();
  }

  /**
   * Build a DocumentFragment of text nodes and mark elements highlighting
   * case-insensitive occurrences of the query. Text is never parsed as HTML,
   * so content containing literal markup renders as text.
   * @param {string} text - The plain text to highlight within.
   * @param {string} query - The query string to highlight.
   * @param {string} markClass - The CSS class for the mark elements.
   * @returns {DocumentFragment}
   */
  buildHighlightFragment(text, query, markClass) {
    const fragment = document.createDocumentFragment();
    if (!query) {
      fragment.appendChild(document.createTextNode(text));
      return fragment;
    }

    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    let pos = 0;
    let matchIndex;
    while ((matchIndex = lowerText.indexOf(lowerQuery, pos)) !== -1) {
      if (matchIndex > pos) {
        fragment.appendChild(document.createTextNode(text.slice(pos, matchIndex)));
      }
      const mark = document.createElement('mark');
      mark.className = markClass;
      mark.textContent = text.slice(matchIndex, matchIndex + lowerQuery.length);
      fragment.appendChild(mark);
      pos = matchIndex + lowerQuery.length;
    }
    if (pos < text.length) {
      fragment.appendChild(document.createTextNode(text.slice(pos)));
    }
    return fragment;
  }

  /**
   * Highlight matching text within an element.
   * @param {HTMLElement} element - The element to highlight text in.
   * @param {string} query - The query string to highlight.
   * @returns {void}
   */
  highlightText(element, query) {
    if (!query) return;

    const originalText = element.dataset.originalText || element.textContent;
    element.dataset.originalText = originalText;

    element.textContent = '';
    element.appendChild(
      this.buildHighlightFragment(originalText, query, 'fb-slide__search-highlight')
    );
  }

  /**
   * Remove text highlights from a container element.
   * @param {HTMLElement} container - The container to remove highlights from.
   * @returns {void}
   */
  removeHighlights(container) {
    const titleElement = /** @type {HTMLElement | null} */ (container.querySelector('.fb-slide__toc-item-title'));
    if (!titleElement) return;

    if (titleElement.dataset.originalText) {
      titleElement.textContent = titleElement.dataset.originalText;
      delete titleElement.dataset.originalText;
    }
  }

  /**
   * Clear the search input and results, then refocus.
   * @returns {void}
   */
  clearSearch() {
    if (this.sidebarSearchTimeout) {
      clearTimeout(this.sidebarSearchTimeout);
      this.sidebarSearchTimeout = null;
    }
    this.searchInput.value = '';
    this.clearSearchBtn.classList.remove('visible');
    this.clearSearchResults();
    this.searchInput.focus();
  }

  // Search modal methods.
  /**
   * Open the search modal and prepare it for input.
   * @returns {void}
   */
  openSearchModal() {
    if (!this.searchModal) return;

    this.searchModal.classList.remove('hidden');
    this.searchModalInput.value = '';
    this.searchModalInput.focus();
    this.clearSearchModalResults();
    this.searchResultsCount.textContent = this.slideViewer.isReadingMode ?
      'Enter a search keyword to find content' : 'Enter a search keyword to find slides';
  }

  /**
   * Close the search modal and clear its state.
   * @returns {void}
   */
  closeSearchModal() {
    if (!this.searchModal) return;

    this.searchModal.classList.add('hidden');
    this.searchModalInput.value = '';
    this.clearSearchModalResults();
  }

  /**
   * Clear the search modal input and results.
   * @returns {void}
   */
  clearSearchModal() {
    if (!this.searchModalInput) return;

    this.searchModalInput.value = '';
    this.searchModalInput.focus();
    this.clearSearchModalResults();
    this.searchResultsCount.textContent = 'Enter a search keyword to find slides';
  }

  /**
   * Perform search within the modal (dispatches to reading or slide mode search).
   * @param {string} query - The search query.
   * @returns {void}
   */
  performSearchModal(query) {
    const trimmedQuery = query.trim().toLowerCase();

    if (!trimmedQuery) {
      this.clearSearchModalResults();
      this.searchResultsCount.textContent = this.slideViewer.isReadingMode ?
        'Enter a search keyword to find content' : 'Enter a search keyword to find slides';
      return;
    }

    if (this.slideViewer.isReadingMode) {
      this.performReadingModeSearch(trimmedQuery);
    } else {
      this.performSlideSearch(trimmedQuery);
    }
  }

  /**
   * Search across slides and display results in the modal.
   * @param {string} query - The lowercase search query.
   * @returns {void}
   */
  performSlideSearch(query) {
    // Search the cached slide text, skipping the overview slide at index 0
    // (it duplicates every slide's text via its thumbnails).
    /** @type {{ index: number; title: string; snippet: string }[]} */
    const matchingSlides = [];
    const cache = this.slideViewer.slideTextCache;
    for (let index = 1; index < cache.length; index++) {
      const entry = cache[index];
      if (!entry.lowerText.includes(query)) continue;

      const title = entry.headingText || `Slide ${index + 1}`;

      // Get a snippet of matching content, preserving original casing.
      const snippet = this.extractSearchSnippet(entry.text, query);

      matchingSlides.push({
        index,
        title,
        snippet
      });
    }

    this.displaySearchModalResults(matchingSlides, query);
  }

  /**
   * Perform a search within reading mode content and highlight matches.
   * @param {string} query - The lowercase search query.
   * @returns {void}
   */
  performReadingModeSearch(query) {
    const readingContent = this.slideViewer.slideContent.querySelector('.fb-slide__reading-mode-content');

    if (!readingContent) {
      this.searchResultsCount.textContent = 'Reading mode content not found';
      this.searchResultsList.innerHTML = '';
      return;
    }

    // Clear previous highlights.
    this.clearReadingModeHighlights();

    // Find all text nodes containing the query.
    const matches = this.findTextMatches(/** @type {HTMLElement} */ (readingContent), query);

    if (matches.length === 0) {
      this.searchResultsCount.textContent = `No matches found for "${query}"`;
      this.searchResultsList.innerHTML = '';
      const noResults = document.createElement('div');
      noResults.className = 'fb-slide__search-no-results';
      noResults.textContent = 'No content found matching your search.';
      this.searchResultsList.appendChild(noResults);
      return;
    }

    // Resolve section headings BEFORE highlighting: highlighting replaces
    // the matched text nodes, and detached nodes cannot be traversed.
    const sectionInfos = matches.map((match) => this.findSectionHeading(match.node));

    // Highlight all matches in the document.
    this.highlightReadingModeMatches(matches, query);

    // Display results summary.
    this.displayReadingModeResults(matches, sectionInfos, query);
  }

  /**
   * Extract a snippet of text centered around the query match.
   * @param {string} text - The full text to extract from.
   * @param {string} query - The query to center the snippet on.
   * @param {number} [maxLength=150] - Maximum snippet length.
   * @returns {string} The extracted snippet.
   */
  extractSearchSnippet(text, query, maxLength = 150) {
    const queryIndex = text.toLowerCase().indexOf(query.toLowerCase());
    if (queryIndex === -1) return text.substring(0, maxLength) + '...';

    // Try to center the query in the snippet.
    const start = Math.max(0, queryIndex - Math.floor(maxLength / 2));
    const end = Math.min(text.length, start + maxLength);

    let snippet = text.substring(start, end);

    if (start > 0) snippet = '...' + snippet;
    if (end < text.length) snippet = snippet + '...';

    return snippet;
  }

  /**
   * Display slide search results in the modal.
   * @param {{ index: number; title: string; snippet: string }[]} matchingSlides - The matching slide results.
   * @param {string} query - The search query.
   * @returns {void}
   */
  displaySearchModalResults(matchingSlides, query) {
    this.searchResultsCount.textContent = `Found ${matchingSlides.length} slide${matchingSlides.length === 1 ? '' : 's'} matching "${query}"`;

    this.searchResultsList.innerHTML = '';
    this.selectedResultIndex = -1;

    if (matchingSlides.length === 0) {
      const noResults = document.createElement('div');
      noResults.className = 'fb-slide__search-no-results';
      noResults.textContent = 'No slides found matching your search.';
      this.searchResultsList.appendChild(noResults);
      return;
    }

    matchingSlides.forEach(({ index, title, snippet }, resultIndex) => {
      const resultItem = document.createElement('div');
      resultItem.className = 'fb-slide__search-result-item';
      resultItem.dataset.resultIndex = resultIndex.toString();
      resultItem.dataset.slideIndex = index.toString();

      const titleElement = document.createElement('div');
      titleElement.className = 'fb-slide__search-result-title';
      titleElement.textContent = title;

      const snippetElement = document.createElement('div');
      snippetElement.className = 'fb-slide__search-result-snippet';
      snippetElement.appendChild(
        this.buildHighlightFragment(snippet, query, 'fb-slide__search-highlight')
      );

      const slideNumber = document.createElement('div');
      slideNumber.className = 'fb-slide__search-result-number';
      slideNumber.textContent = `Slide ${index + 1}`;

      resultItem.appendChild(slideNumber);
      resultItem.appendChild(titleElement);
      resultItem.appendChild(snippetElement);

      // Add click handler to navigate to slide.
      resultItem.addEventListener('click', () => {
        this.slideViewer.goToSlide(index);
        this.closeSearchModal();
      });

      this.searchResultsList.appendChild(resultItem);
    });
  }

  /**
   * Find all text node matches for a query within a container.
   * @param {HTMLElement} container - The container to search within.
   * @param {string} query - The lowercase query string.
   * @returns {TextMatch[]} Array of text matches.
   */
  findTextMatches(container, query) {
    /** @type {TextMatch[]} */
    const matches = [];
    const walker = document.createTreeWalker(
      container,
      NodeFilter.SHOW_TEXT,
      {
        /** @param {Node} node */
        acceptNode: function(node) {
          // Skip empty text nodes and nodes within script/style elements.
          if (!node.textContent.trim() ||
              ['SCRIPT', 'STYLE'].includes(node.parentElement.tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    /** @type {Text | null} */
    let currentNode;
    while (currentNode = /** @type {Text | null} */ (walker.nextNode())) {
      const text = currentNode.textContent.toLowerCase();
      let index = 0;

      while ((index = text.indexOf(query, index)) !== -1) {
        matches.push({
          node: currentNode,
          index: index,
          text: currentNode.textContent
        });
        index += query.length;
      }
    }

    return matches;
  }

  /**
   * Highlight reading mode matches by replacing matched text nodes with
   * fragments of text nodes and mark elements (no wrapper element, no HTML
   * parsing). Iterates a copy in reverse so the shared matches array keeps
   * its document order for the results list.
   * @param {TextMatch[]} matches - The text matches to highlight.
   * @param {string} query - The search query.
   * @returns {void}
   */
  highlightReadingModeMatches(matches, query) {
    /** @type {Set<Text>} */
    const processedNodes = new Set();

    for (let i = matches.length - 1; i >= 0; i--) {
      const match = matches[i];
      if (processedNodes.has(match.node)) continue;
      processedNodes.add(match.node);

      const parent = match.node.parentNode;
      if (!parent) continue;

      const fragment = this.buildHighlightFragment(
        match.node.textContent,
        query,
        'fb-slide__reading-mode-highlight'
      );
      parent.replaceChild(fragment, match.node);
    }
  }

  /**
   * Display reading mode search results in the modal.
   * @param {TextMatch[]} matches - The text matches found, in document order.
   * @param {{ heading: string; level: string }[]} sectionInfos - Section info per match, resolved before highlighting.
   * @param {string} query - The search query.
   * @returns {void}
   */
  displayReadingModeResults(matches, sectionInfos, query) {
    this.searchResultsCount.textContent = `Found ${matches.length} match${matches.length === 1 ? '' : 'es'} for "${query}"`;

    this.searchResultsList.innerHTML = '';
    this.selectedResultIndex = -1;

    // Create simple results for each match.
    matches.forEach((match, index) => {
      const resultItem = document.createElement('div');
      resultItem.className = 'fb-slide__search-result-item fb-slide__reading-mode-result';
      resultItem.dataset.resultIndex = index.toString();

      const sectionInfo = sectionInfos[index] || { heading: '', level: '' };

      const titleElement = document.createElement('div');
      titleElement.className = 'fb-slide__search-result-title';
      titleElement.textContent = sectionInfo.heading || `Match ${index + 1}`;

      // Create a snippet around the match.
      const start = Math.max(0, match.index - 50);
      const end = Math.min(match.text.length, match.index + 100);
      const snippet = match.text.substring(start, end);

      const snippetElement = document.createElement('div');
      snippetElement.className = 'fb-slide__search-result-snippet';
      snippetElement.appendChild(
        this.buildHighlightFragment(snippet, query, 'fb-slide__search-highlight')
      );

      const matchCountElement = document.createElement('div');
      matchCountElement.className = 'fb-slide__search-result-number';
      matchCountElement.textContent = sectionInfo.level || 'Content';

      resultItem.appendChild(matchCountElement);
      resultItem.appendChild(titleElement);
      resultItem.appendChild(snippetElement);

      // Add click handler to scroll to this result's own match.
      resultItem.addEventListener('click', () => {
        this.scrollToReadingModeMatch(index);
        this.closeSearchModal();
      });

      this.searchResultsList.appendChild(resultItem);
    });
  }

  /**
   * Build a cache of all headings with their positions for efficient lookup.
   * @returns {HeadingCacheEntry[]}
   */
  buildHeadingCache() {
    // Build a cache of all headings with their positions for efficient lookup.
    const readingContent = document.querySelector('.fb-slide__reading-mode-content');
    if (!readingContent) return [];

    const allHeadings = Array.from(readingContent.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    return allHeadings.map(heading => ({
      element: /** @type {HTMLElement} */ (heading),
      text: heading.textContent.trim(),
      level: heading.tagName,
      position: /** @type {HTMLElement} */ (heading).offsetTop
    }));
  }

  /**
   * Find the nearest section heading for a given text node.
   * @param {Text} textNode - The text node to find the heading for.
   * @returns {{ heading: string; level: string }}
   */
  findSectionHeading(textNode) {
    // Build cache if not exists or if it's stale.
    if (!this.headingPositionsCache) {
      this.headingPositionsCache = this.buildHeadingCache();
    }

    // Start from the text node and work our way up and back to find the nearest heading.
    /** @type {HTMLElement | null} */
    let currentElement = textNode.parentElement;

    // First, check if we're inside a heading element.
    while (currentElement) {
      if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(currentElement.tagName)) {
        return {
          heading: currentElement.textContent.trim(),
          level: currentElement.tagName
        };
      }
      currentElement = currentElement.parentElement;
    }

    // If not inside a heading, look for previous sibling headings (fast DOM traversal).
    currentElement = textNode.parentElement;
    while (currentElement) {
      // Check previous siblings for headings.
      let sibling = currentElement.previousElementSibling;
      while (sibling) {
        if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(sibling.tagName)) {
          return {
            heading: sibling.textContent.trim(),
            level: sibling.tagName
          };
        }
        sibling = sibling.previousElementSibling;
      }

      // Move up to parent and continue search.
      currentElement = currentElement.parentElement;
    }

    // If no heading found in siblings, use cached heading positions.
    if (this.headingPositionsCache.length === 0) {
      return { heading: 'Content', level: 'DIV' };
    }

    // Get text node position using efficient method.
    const textNodePosition = textNode.parentElement ? textNode.parentElement.offsetTop : 0;

    // Find the last heading that appears before this text node using cached positions.
    /** @type {HeadingCacheEntry | null} */
    let closestHeading = null;
    for (const headingInfo of this.headingPositionsCache) {
      if (headingInfo.position <= textNodePosition) {
        closestHeading = headingInfo;
      } else {
        break; // Headings are in document order, so we can stop here.
      }
    }

    if (closestHeading) {
      return {
        heading: closestHeading.text,
        level: closestHeading.level
      };
    }

    // Fallback - use first heading.
    const firstHeading = this.headingPositionsCache[0];
    if (firstHeading) {
      return {
        heading: firstHeading.text,
        level: firstHeading.level
      };
    }

    return { heading: 'Content', level: 'DIV' };
  }

  /**
   * Scroll to a reading mode highlight by match index. Marks are queried in
   * document order, which matches the order of the results list.
   * @param {number} [index=0] - The 0-based match index to scroll to.
   * @returns {void}
   */
  scrollToReadingModeMatch(index = 0) {
    const highlights = document.querySelectorAll('.fb-slide__reading-mode-highlight');
    const target = highlights[index] || highlights[0];
    if (!target) return;

    target.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });

    // Add temporary focus styling.
    target.classList.add('fb-slide__highlight-focused');
    setTimeout(() => {
      target.classList.remove('fb-slide__highlight-focused');
    }, 2000);
  }

  /**
   * Remove all reading mode highlight marks from the document.
   * @returns {void}
   */
  clearReadingModeHighlights() {
    const highlights = document.querySelectorAll('.fb-slide__reading-mode-highlight');
    highlights.forEach(highlight => {
      const parent = highlight.parentNode;
      if (!parent) return;
      // Marks are direct children of the original parent (no wrapper), so
      // replacing them with text and normalizing restores the original DOM.
      parent.replaceChild(document.createTextNode(highlight.textContent), highlight);
      parent.normalize();
    });
  }

  /**
   * Clear search modal results and reset selection index.
   * @returns {void}
   */
  clearSearchModalResults() {
    if (this.searchResultsList) {
      this.searchResultsList.innerHTML = '';
    }
    this.selectedResultIndex = -1;

    // Clear reading mode highlights when closing/clearing search.
    if (this.slideViewer.isReadingMode) {
      this.clearReadingModeHighlights();
    }
  }

  /**
   * Navigate through search results by direction.
   * @param {number} direction - The direction to navigate (1 for down, -1 for up).
   * @returns {void}
   */
  navigateResults(direction) {
    const resultItems = this.searchResultsList.querySelectorAll('.fb-slide__search-result-item:not(.fb-slide__search-no-results)');
    if (resultItems.length === 0) return;

    // Remove current selection.
    if (this.selectedResultIndex >= 0 && resultItems[this.selectedResultIndex]) {
      resultItems[this.selectedResultIndex].classList.remove('fb-slide__search-result-selected');
    }

    // Update selected index.
    if (direction > 0) {
      this.selectedResultIndex = (this.selectedResultIndex + 1) % resultItems.length;
    } else {
      this.selectedResultIndex = this.selectedResultIndex <= 0 ? resultItems.length - 1 : this.selectedResultIndex - 1;
    }

    // Add selection to new item.
    if (resultItems[this.selectedResultIndex]) {
      resultItems[this.selectedResultIndex].classList.add('fb-slide__search-result-selected');
      /** @type {HTMLElement} */ (resultItems[this.selectedResultIndex]).scrollIntoView({ block: 'nearest' });
    }
  }

  /**
   * Select and activate the currently highlighted search result.
   * @returns {void}
   */
  selectCurrentResult() {
    const resultItems = this.searchResultsList.querySelectorAll('.fb-slide__search-result-item:not(.fb-slide__search-no-results)');
    if (this.selectedResultIndex >= 0 && resultItems[this.selectedResultIndex]) {
      const selectedItem = /** @type {HTMLElement} */ (resultItems[this.selectedResultIndex]);

      if (selectedItem.classList.contains('fb-slide__reading-mode-result')) {
        // Reading mode - scroll to the selected result's own match.
        const matchIndex = parseInt(selectedItem.dataset.resultIndex);
        this.scrollToReadingModeMatch(isNaN(matchIndex) ? 0 : matchIndex);
      } else {
        // Slide mode - navigate to slide.
        const slideIndex = parseInt(selectedItem.dataset.slideIndex);
        if (!isNaN(slideIndex)) {
          this.slideViewer.goToSlide(slideIndex);
        }
      }

      this.closeSearchModal();
    }
  }
}
