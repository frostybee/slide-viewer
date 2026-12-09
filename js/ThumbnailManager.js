// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class ThumbnailManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {HTMLElement | null} */
    this.showThumbnailsBtn = document.getElementById('show-thumbnails');
    /** @type {HTMLElement | null} */
    this.showThumbnailsBtnMobile = document.getElementById('show-thumbnails-mobile');

    this.bindEvents();
  }

  /**
   * Bind click events to thumbnail overview buttons.
   * @returns {void}
   */
  bindEvents() {
    // A deck without the overview slide has no thumbnails to show.
    if (!this.slideViewer.config.overview) {
      for (const button of [this.showThumbnailsBtn, this.showThumbnailsBtnMobile]) {
        if (button) {
          button.hidden = true;
          button.style.display = 'none';
        }
      }
      return;
    }

    // Show thumbnails button event.
    if (this.showThumbnailsBtn) {
      // console.log('Binding click event to show thumbnails button');
      this.showThumbnailsBtn.addEventListener('click', (e) => {
        // console.log('Show thumbnails button clicked!', e);
        e.preventDefault();
        e.stopPropagation();
        this.slideViewer.goToSlide(0); // Go to the first slide (thumbnails overview).
      });
    } else {
      console.warn('Show thumbnails button not found!');
    }

    if (this.showThumbnailsBtnMobile) {
      this.showThumbnailsBtnMobile.addEventListener('click', (e) => {
        e.preventDefault();
        this.slideViewer.goToSlide(0);
        this.slideViewer.mobileManager.closeMobileMenu();
      });
    }
  }

  /**
   * Create the preview/overview slide with a grid of slide thumbnails.
   * @param {string} [slideTitle='Slide Viewer Component'] - The title for the preview slide.
   * @returns {HTMLDivElement} The preview slide container element.
   */
  createPreviewSlide(slideTitle = 'Slide Viewer Component') {
    const previewContainer = document.createElement('div');
    previewContainer.className = 'fb-slide__preview-container';

    // Create title for preview slide using provided parameter or fallback.
    const title = document.createElement('h1');
    title.textContent = slideTitle;
    previewContainer.appendChild(title);

    // Create grid container.
    const grid = document.createElement('div');
    grid.className = 'fb-slide__preview-grid';

    // Grid layout is now handled by global CSS.

    // Create thumbnails for each slide (excluding the preview slide itself).
    // Since preview slide will be inserted at index 0, content slides will be at indices 1, 2, 3...
    this.slideViewer.slides.forEach((slide, index) => {
      const thumbnail = this.createSlideThumbnail(slide, index + 2); // Content slides start at 2 after preview insertion.
      grid.appendChild(thumbnail);
    });

    previewContainer.appendChild(grid);
    return previewContainer;
  }

  /**
   * Create a single slide thumbnail element with preview content.
   * @param {HTMLElement | Element} slide - The slide element to create a thumbnail for.
   * @param {number} slideNumber - The 1-based slide number for display.
   * @returns {HTMLDivElement} The thumbnail element.
   */
  createSlideThumbnail(slide, slideNumber) {
    const thumbnail = document.createElement('div');
    thumbnail.className = 'fb-slide__thumbnail';
    thumbnail.setAttribute('data-slide-number', slideNumber.toString());

    // Click navigation is handled by a delegated listener on the slide
    // content (see SlideViewer.bindEvents): thumbnails are re-cloned into
    // the DOM on every overview render, so element listeners would be lost.

    // Add slide number badge.
    const badge = document.createElement('div');
    badge.className = 'fb-slide__thumbnail-badge';
    badge.textContent = slideNumber.toString();
    // Badge styling handled by global CSS.
    thumbnail.appendChild(badge);

    // Create content preview.
    const content = document.createElement('div');
    content.className = 'fb-slide__thumbnail-content';
    // Content styling handled by global CSS.

    // Clone the slide content.
    const slideClone = slide.cloneNode(true);

    // Extract the first heading for prominent display.
    const heading = /** @type {Element} */ (slideClone).querySelector('h1, h2, h3, h4, h5, h6');
    /** @type {string} */
    let headingText = '';
    if (heading) {
      headingText = heading.textContent.trim();
      heading.remove(); // Remove from cloned content.
    }

    // Create heading element for thumbnail.
    if (headingText) {
      const thumbnailHeading = document.createElement('div');
      thumbnailHeading.className = 'fb-slide__thumbnail-heading';
      thumbnailHeading.textContent = headingText;
      // Heading styling handled by global CSS.
      content.appendChild(thumbnailHeading);
    }

    // Create body content container.
    const bodyContent = document.createElement('div');
    bodyContent.className = 'fb-slide__thumbnail-body';
    // Body content styling handled by global CSS.

    // Remove or simplify complex elements for thumbnail.
    const codeBlocks = /** @type {Element} */ (slideClone).querySelectorAll('pre, code');
    codeBlocks.forEach(block => {
      const placeholder = document.createElement('div');
      placeholder.textContent = '[Code Block]';
      placeholder.className = 'fb-slide__code-placeholder';
      block.parentNode.replaceChild(placeholder, block);
    });

    // Limit content length for thumbnail body.
    const remainingTextContent = /** @type {Element} */ (slideClone).textContent || '';
    if (remainingTextContent.length > 150) {
      /** @type {Element} */ (slideClone).textContent = remainingTextContent.substring(0, 150) + '...';
    }

    bodyContent.appendChild(/** @type {Node} */ (slideClone));
    content.appendChild(bodyContent);
    thumbnail.appendChild(content);

    return thumbnail;
  }
}
