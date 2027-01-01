// Copyright (c) 2024-2026 frostybee. MIT License.
// @ts-check
import { SearchManager } from "./SearchManager.js";
import { ReadingModeManager } from "./ReadingModeManager.js";
import { ThumbnailManager } from "./ThumbnailManager.js";
import { MobileMenuManager } from "./MobileMenuManager.js";
import { FullscreenManager } from "./FullscreenManager.js";
import { FontManager } from "./FontManager.js";
import { TOCManager } from "./TOCManager.js";
import { LaserPointerManager } from "./LaserPointerManager.js";
import { KeyboardHelpManager } from "./KeyboardHelpManager.js";
import { ThemeManager } from "./ThemeManager.js";
import { ThemeUIController } from "./ThemeUIController.js";
import { ThemeToggleManager } from "./ThemeToggleManager.js";
import { BookmarkManager } from "./BookmarkManager.js";
import { FragmentManager } from "./FragmentManager.js";
import { PresenterManager, copyOf } from "./PresenterManager.js";

/**
 * @typedef {{ containerSelector: string; slideBreakers: string; excludeElements: string; includeStarlight: boolean; contentFilter: string; slideTitle: string; standalone: boolean; exitUrl: string; preSplit: boolean; overview: boolean; hash: boolean; startSlide: number; hostMessages: boolean }} SlideViewerConfig
 */

export class SlideViewer {
  constructor() {
    // Lightweight initialization - only essential properties
    /** @type {(HTMLElement | Element)[]} */
    this.slides = [];
    /** @type {{text: string, lowerText: string, headingText: string, headingLevel: string, bodyText: string, wordCount: number}[]} */
    this.slideTextCache = [];
    /** @type {number} */
    this.currentSlide = 0;
    /** @type {boolean} */
    this.isReadingMode = false;
    /** @type {HTMLElement[]} */
    this.focusableElements = [];
    /** @type {HTMLElement | null} */
    this.firstFocusableElement = null;
    /** @type {HTMLElement | null} */
    this.lastFocusableElement = null;
    /** @type {Element | null} */
    this.previousActiveElement = null;
    /** @type {boolean} */
    this.isFullyInitialized = false; // Flag to track lazy initialization

    // Stable bound handlers so add/removeEventListener operate on the same
    // function reference (a fresh .bind() per call would never unregister).
    /** @type {(event: KeyboardEvent) => void} */
    this.boundTrapFocus = this.trapFocus.bind(this);
    /** @type {(event: KeyboardEvent) => void} */
    this.boundTrapGotoModalFocus = this.trapGotoModalFocus.bind(this);

    // Define blacklisted HTML elements that should NOT be included in slides
    /** @type {Set<string>} */
    this.blacklistedSlideElements = new Set([
      "SCRIPT", // JavaScript code
      "STYLE", // CSS styles
      "NOSCRIPT", // Fallback content
      "META", // Metadata
      "LINK", // External resources
      "BASE", // Base URL
      "TITLE", // Page title
      "HEAD", // Document head
      "HTML", // Root element
      "BODY", // Document body
    ]);

    // Only get essential elements for initial setup
    /** @type {HTMLElement | null} */
    this.modal = document.getElementById("slide-viewer-modal");
    /** @type {HTMLElement | null} */
    this.startBtn = document.getElementById("start-slideshow");

    // Read configuration from data attributes with fallbacks
    /** @type {SlideViewerConfig} */
    this.config = {
      containerSelector:
        this.modal?.dataset.containerSelector ||
        ".sl-markdown-content, main .content, article",
      slideBreakers: this.modal?.dataset.slideBreakers || "hr, h1, h2, h3",
      excludeElements:
        this.modal?.dataset.excludeElements || "script, style, noscript",
      includeStarlight: this.modal?.dataset.includeStarlight !== "false",
      contentFilter: this.modal?.dataset.contentFilter || "",
      slideTitle: this.modal?.dataset.slideTitle || "Slide Viewer Component",
      // Standalone mode: the page IS the presentation. The viewer opens
      // automatically on load (no trigger button) and closing navigates
      // to exitUrl instead of hiding the viewer.
      standalone: this.modal?.dataset.standalone === "true",
      exitUrl: this.modal?.dataset.exitUrl || "",
      // Pre-split decks (`data-slides="sections"`): each direct
      // `<section class="fb-slide">` child of the container is one slide,
      // kept whole with its attributes (such as `data-md-start`).
      preSplit: this.modal?.dataset.slides === "sections",
      // `data-overview="false"` leaves out the generated overview slide,
      // so slide indices match the sections.
      overview: this.modal?.dataset.overview !== "false",
      // `data-hash="true"` keeps the place in the address as `#/N` or
      // `#/N.F` (slide and fragment, from 1), read again on open.
      hash: this.modal?.dataset.hash === "true",
      // `data-start-slide`: the slide (from 1) to open on when the address
      // names none.
      startSlide: Math.max(1, parseInt(this.modal?.dataset.startSlide || "1", 10) || 1),
      // `data-host-messages="true"`: in a frame, take commands from the
      // parent window and tell it of every move (see `bindHostMessages`).
      hostMessages: this.modal?.dataset.hostMessages === "true",
    };
    // The presenter window (`#presenter`) keeps its address as it is.
    if (this.config.preSplit && window.location.hash === "#presenter") {
      this.config.hash = false;
    }

    /** @type {number} The fragment shown on the current slide, 0 for none. */
    this.currentFragment = 0;
    /** @type {boolean} Every fragment is shown, as in an editor preview. */
    this.revealingAll = false;

    // Validate and normalize configuration
    this.validateConfig();

    // Only bind the start button initially - everything else is lazy loaded
    this.bindStartButton();

    // Properties initialized in initializeOnDemand
    /** @type {HTMLElement | null} */
    this.slideContent = null;
    /** @type {HTMLElement | null} */
    this.totalSlidesEl = null;
    /** @type {HTMLElement | null} */
    this.slideNumberIndicator = null;
    /** @type {HTMLElement | null} */
    this.prevBtn = null;
    /** @type {HTMLElement | null} */
    this.nextBtn = null;
    /** @type {HTMLElement | null} */
    this.closeBtn = null;
    /** @type {HTMLElement | null} */
    this.laserPointerBtn = null;
    /** @type {HTMLElement | null} */
    this.laserPointerBtnMobile = null;
    /** @type {HTMLElement | null} */
    this.slideCounter = null;
    /** @type {HTMLInputElement | null} */
    this.slideInput = null;
    /** @type {HTMLElement | null} */
    this.gotoModal = null;
    /** @type {HTMLInputElement | null} */
    this.gotoInput = null;
    /** @type {HTMLElement | null} */
    this.gotoConfirm = null;
    /** @type {HTMLElement | null} */
    this.gotoCancel = null;
    /** @type {HTMLElement | null} */
    this.progressFill = null;
    /** @type {HTMLElement | null} */
    this.navigation = null;
    /** @type {HTMLElement | null} */
    this.mainArea = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.navAutoHideTimeout = null;
    /** @type {number} */
    this.navAutoHideDelay = 3000;
    /** @type {HTMLElement | null} */
    this.ariaLiveRegion = null;
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    this.slideInputTimeout = undefined;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.showSlideTimeout = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.errorTooltipTimeout = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.announceTimeout = null;

    // Manager instances (initialized on demand)
    /** @type {SearchManager | null} */
    this.searchManager = null;
    /** @type {ReadingModeManager | null} */
    this.readingModeManager = null;
    /** @type {ThumbnailManager | null} */
    this.thumbnailManager = null;
    /** @type {MobileMenuManager | null} */
    this.mobileManager = null;
    /** @type {FullscreenManager | null} */
    this.fullscreenManager = null;
    /** @type {FontManager | null} */
    this.fontManager = null;
    /** @type {TOCManager | null} */
    this.tocManager = null;
    /** @type {LaserPointerManager | null} */
    this.laserPointerManager = null;
    /** @type {KeyboardHelpManager | null} */
    this.keyboardHelpManager = null;
    /** @type {ThemeManager | null} */
    this.themeManager = null;
    /** @type {ThemeUIController | null} */
    this.themeUIController = null;
    /** @type {ThemeToggleManager | null} */
    this.themeToggleManager = null;
    /** @type {BookmarkManager | null} */
    this.bookmarkManager = null;
    /** @type {FragmentManager | null} */
    this.fragmentManager = null;
    /** @type {PresenterManager | null} */
    this.presenterManager = null;
    /** @type {HTMLElement | null} The strip of the slide's notes, `n`. */
    this.notesStrip = null;

    // Backward compatibility properties
    /** @type {HTMLElement | null} */
    this.tocSidebar = null;
    /** @type {HTMLElement | null} */
    this.tocContent = null;
    /** @type {HTMLElement | null} */
    this.prevBtnMobile = null;
    /** @type {HTMLElement | null} */
    this.nextBtnMobile = null;
    /** @type {HTMLElement | null} */
    this.slideCounterMobile = null;

    // Goto modal focus tracking
    /** @type {Element | null} */
    this.gotoModalPreviousFocus = null;
    /** @type {HTMLElement[]} */
    this.gotoModalFocusableElements = [];
    /** @type {HTMLElement | null} */
    this.gotoModalFirstFocusable = null;
    /** @type {HTMLElement | null} */
    this.gotoModalLastFocusable = null;

    // Standalone mode: open immediately, no trigger button required.
    if (this.config.standalone && this.modal) {
      this.openSlideshow();
    }
  }

  /**
   * Validate and normalize the configuration, using defaults for empty values.
   * @returns {void}
   */
  // Validate and normalize configuration
  validateConfig() {
    // Ensure containerSelector is not empty
    if (!this.config.containerSelector?.trim()) {
      console.warn("SlideViewer: Empty containerSelector, using default");
      this.config.containerSelector =
        ".sl-markdown-content, main .content, article";
    }

    // Ensure slideBreakers is not empty
    if (!this.config.slideBreakers?.trim()) {
      console.warn("SlideViewer: Empty slideBreakers, using default");
      this.config.slideBreakers = "hr, h1, h2, h3";
    }

    // Normalize excludeElements (can be empty)
    this.config.excludeElements = this.config.excludeElements?.trim() || "";

    // console.log("SlideViewer configuration:", this.config);
  }

  /**
   * Check if an HTML element is allowed in slides (not blacklisted or excluded).
   * @param {Element} element - The element to check.
   * @returns {boolean} Whether the element is allowed.
   */
  // Helper method to check if an element is allowed in slides
  isElementAllowed(element) {
    const tagName = element.tagName;

    // Element is not allowed if it's in the blacklist
    if (this.blacklistedSlideElements.has(tagName)) {
      return false;
    }

    // Element is not allowed if it matches excludeElements selector
    if (
      this.config.excludeElements &&
      element.matches &&
      element.matches(this.config.excludeElements)
    ) {
      return false;
    }

    return true;
  }

  /**
   * Create an ARIA live region for screen reader announcements.
   * @returns {HTMLDivElement} The created live region element.
   */
  createAriaLiveRegion() {
    const liveRegion = document.createElement("div");
    liveRegion.setAttribute("aria-live", "polite");
    liveRegion.setAttribute("aria-atomic", "true");
    liveRegion.setAttribute("aria-relevant", "additions text");
    liveRegion.className = "sr-only";
    liveRegion.id = "slide-announcements";
    document.body.appendChild(liveRegion);
    return liveRegion;
  }

  /**
   * Set up ARIA attributes for modal, buttons, slide content, and navigation.
   * @returns {void}
   */
  setupAccessibility() {
    // Set up modal ARIA attributes.
    if (this.modal) {
      this.modal.setAttribute("role", "dialog");
      this.modal.setAttribute("aria-modal", "true");
      this.modal.setAttribute("tabindex", "-1"); // Takes the focus on open.
      this.modal.setAttribute("aria-labelledby", "slideshow-title");
      this.modal.setAttribute("aria-describedby", "slideshow-description");
    }

    // Add hidden title and description for screen readers.
    if (!document.getElementById("slideshow-title")) {
      const title = document.createElement("h2");
      title.id = "slideshow-title";
      title.className = "sr-only";
      title.textContent = "Slideshow Viewer";
      this.modal.appendChild(title);
    }

    if (!document.getElementById("slideshow-description")) {
      const description = document.createElement("div");
      description.id = "slideshow-description";
      description.className = "sr-only";
      description.textContent =
        "Interactive slideshow viewer. Use arrow keys to navigate, Escape to close.";
      this.modal.appendChild(description);
    }

    // Set up button ARIA labels.
    if (this.prevBtn) {
      this.prevBtn.setAttribute("aria-label", "Previous slide");
    }
    if (this.nextBtn) {
      this.nextBtn.setAttribute("aria-label", "Next slide");
    }
    if (this.closeBtn) {
      this.closeBtn.setAttribute("aria-label", "Close slideshow");
    }
    if (this.startBtn) {
      this.startBtn.setAttribute("aria-label", "Start slideshow presentation");
    }
    if (this.laserPointerBtn) {
      this.laserPointerBtn.setAttribute(
        "aria-label",
        "Toggle laser pointer (L)"
      );
      this.laserPointerBtn.setAttribute("aria-pressed", "false");
    }
    if (this.laserPointerBtnMobile) {
      this.laserPointerBtnMobile.setAttribute(
        "aria-label",
        "Toggle laser pointer"
      );
      this.laserPointerBtnMobile.setAttribute("aria-pressed", "false");
    }

    // Set up slide content region.
    if (this.slideContent) {
      this.slideContent.setAttribute("role", "region");
      this.slideContent.setAttribute("aria-label", "Slide content");
      this.slideContent.setAttribute("aria-live", "polite");
      this.slideContent.id = "slide-content"; // Ensure ID for skip links.
    }

    // Set up slide controls region.
    const controlsContainer = this.modal.querySelector(
      ".slide-controls, .fb-slide__controls"
    );
    if (controlsContainer) {
      controlsContainer.setAttribute("role", "region");
      controlsContainer.setAttribute("aria-label", "Slide navigation controls");
      controlsContainer.id = "slide-controls"; // Ensure ID for skip links.
    }

    // Set up goto modal accessibility.
    if (this.gotoModal) {
      this.gotoModal.setAttribute("role", "dialog");
      this.gotoModal.setAttribute("aria-modal", "true");
      this.gotoModal.setAttribute("aria-labelledby", "goto-modal-title");

      // Add hidden title for goto modal.
      if (!document.getElementById("goto-modal-title")) {
        const gotoTitle = document.createElement("h3");
        gotoTitle.id = "goto-modal-title";
        gotoTitle.className = "sr-only";
        gotoTitle.textContent = "Go to slide";
        this.gotoModal.appendChild(gotoTitle);
      }
    }

    // Set up slide input accessibility.
    if (this.slideInput) {
      this.slideInput.setAttribute("aria-label", "Current slide number");
      this.slideInput.setAttribute("role", "spinbutton");
    }

    if (this.gotoInput) {
      this.gotoInput.setAttribute(
        "aria-label",
        "Enter slide number to navigate to"
      );
      this.gotoInput.setAttribute("role", "spinbutton");
    }

    // Set up progress indicator.
    if (this.progressFill && this.progressFill.parentElement) {
      this.progressFill.parentElement.setAttribute("role", "progressbar");
      this.progressFill.parentElement.setAttribute(
        "aria-label",
        "Slide progress"
      );
      this.progressFill.parentElement.setAttribute("aria-valuemin", "0");
      this.progressFill.parentElement.setAttribute("aria-valuemax", "100");
    }
  }

  /**
   * Update the list of focusable elements within the modal for focus trapping.
   * @returns {void}
   */
  updateFocusableElements() {
    const focusableSelectors = [
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "a[href]",
      '[tabindex]:not([tabindex="-1"])',
    ];

    this.focusableElements = /** @type {HTMLElement[]} */ (Array.from(
      this.modal.querySelectorAll(focusableSelectors.join(", "))
    ).filter((el) => {
      return (
        /** @type {HTMLElement} */ (el).offsetWidth > 0 && /** @type {HTMLElement} */ (el).offsetHeight > 0 && !el.closest(".hidden")
      );
    }));

    this.firstFocusableElement = this.focusableElements[0];
    this.lastFocusableElement =
      this.focusableElements[this.focusableElements.length - 1];
  }

  /**
   * Trap focus within the modal when Tab or Shift+Tab is pressed.
   * @param {KeyboardEvent} event - The keyboard event.
   * @returns {void}
   */
  trapFocus(event) {
    if (event.key !== "Tab") return;

    // Recompute lazily on Tab: slide content changes often and computing
    // visibility (offsetWidth/offsetHeight) on every slide change forces
    // layout for no benefit when the keyboard is not in use.
    this.updateFocusableElements();

    if (event.shiftKey) {
      // Shift + Tab
      if (
        document.activeElement === this.firstFocusableElement ||
        document.activeElement === this.modal
      ) {
        event.preventDefault();
        this.lastFocusableElement.focus();
      }
    } else {
      // Tab
      if (document.activeElement === this.lastFocusableElement) {
        event.preventDefault();
        this.firstFocusableElement.focus();
      }
    }
  }

  /**
   * Announce a message to screen readers via the ARIA live region. Owns a
   * single clear timer so rapid announcements do not wipe each other out.
   * @param {string} message - The message to announce.
   * @returns {void}
   */
  announce(message) {
    if (!this.ariaLiveRegion) return;
    if (this.announceTimeout) clearTimeout(this.announceTimeout);
    this.ariaLiveRegion.textContent = message;

    // Clear the message after announcement to allow repeated announcements.
    this.announceTimeout = setTimeout(() => {
      this.ariaLiveRegion.textContent = "";
      this.announceTimeout = null;
    }, 1000);
  }

  /**
   * Announce a slide change to screen readers via the ARIA live region.
   * @param {number} slideNumber - The 1-based slide number.
   * @param {number} totalSlides - The total number of slides.
   * @returns {void}
   */
  announceSlideChange(slideNumber, totalSlides) {
    this.announce(`Slide ${slideNumber} of ${totalSlides}`);
  }

  /**
   * Update the list of focusable elements within the goto modal.
   * @returns {void}
   */
  updateGotoModalFocusableElements() {
    const focusableSelectors = [
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "a[href]",
      '[tabindex]:not([tabindex="-1"])',
    ];

    this.gotoModalFocusableElements = /** @type {HTMLElement[]} */ (Array.from(
      this.gotoModal.querySelectorAll(focusableSelectors.join(", "))
    ).filter((el) => {
      return /** @type {HTMLElement} */ (el).offsetWidth > 0 && /** @type {HTMLElement} */ (el).offsetHeight > 0;
    }));

    this.gotoModalFirstFocusable = this.gotoModalFocusableElements[0];
    this.gotoModalLastFocusable =
      this.gotoModalFocusableElements[
        this.gotoModalFocusableElements.length - 1
      ];
  }

  /**
   * Trap focus within the goto modal when Tab or Shift+Tab is pressed.
   * @param {KeyboardEvent} event - The keyboard event.
   * @returns {void}
   */
  trapGotoModalFocus(event) {
    if (event.key !== "Tab") return;

    if (event.shiftKey) {
      // Shift + Tab
      if (document.activeElement === this.gotoModalFirstFocusable) {
        event.preventDefault();
        this.gotoModalLastFocusable.focus();
      }
    } else {
      // Tab
      if (document.activeElement === this.gotoModalLastFocusable) {
        event.preventDefault();
        this.gotoModalFirstFocusable.focus();
      }
    }
  }

  /**
   * Bind the start button click to open the slideshow.
   * @returns {void}
   */
  // Lightweight method to only bind the start button
  bindStartButton() {
    if (this.startBtn) {
      this.startBtn.addEventListener("click", () => {
        // console.log("Start button clicked - initializing slideshow");
        this.openSlideshow();
      });
    }
  }

  /**
   * Perform full initialization of all managers and UI on first use.
   * @returns {void}
   */
  // Heavy initialization moved here - only called when slideshow is actually opened
  initializeOnDemand() {
    if (this.isFullyInitialized) {
      return; // Already initialized
    }

    //console.log("Performing full SlideViewer initialization...");

    // Get all UI elements
    this.slideContent = document.getElementById("slide-content");
    this.totalSlidesEl = document.getElementById("total-slides");
    this.slideNumberIndicator = document.getElementById(
      "slide-number-indicator"
    );
    this.prevBtn = document.getElementById("prev-slide");
    this.nextBtn = document.getElementById("next-slide");
    this.closeBtn = document.getElementById("close-slideshow");
    this.laserPointerBtn = document.getElementById("toggle-laser-pointer");
    this.laserPointerBtnMobile = document.getElementById(
      "toggle-laser-pointer-mobile"
    );
    this.slideCounter = document.getElementById("slide-counter");
    this.slideInput = /** @type {HTMLInputElement | null} */ (document.getElementById("slide-input"));
    this.gotoModal = document.getElementById("goto-slide-modal");
    this.gotoInput = /** @type {HTMLInputElement | null} */ (document.getElementById("goto-slide-input"));
    this.gotoConfirm = document.getElementById("goto-confirm");
    this.gotoCancel = document.getElementById("goto-cancel");
    this.progressFill = document.getElementById("slide-progress-fill");
    this.navigation = /** @type {HTMLElement | null} */ (this.modal.querySelector(".fb-slide__navigation"));
    this.mainArea = /** @type {HTMLElement | null} */ (this.modal.querySelector(".fb-slide__main-area"));

    // Auto-hide navigation state
    this.navAutoHideTimeout = null;
    this.navAutoHideDelay = 3000; // 3 seconds of inactivity

    // Create ARIA live region for announcements
    this.ariaLiveRegion = this.createAriaLiveRegion();

    // Initialize managers
    this.searchManager = new SearchManager(this);
    this.readingModeManager = new ReadingModeManager(this);
    this.thumbnailManager = new ThumbnailManager(this);
    this.mobileManager = new MobileMenuManager(this);
    this.fullscreenManager = new FullscreenManager(this);
    this.fontManager = new FontManager(this);
    this.tocManager = new TOCManager(this);
    this.laserPointerManager = new LaserPointerManager(this);
    this.keyboardHelpManager = new KeyboardHelpManager(this);
    this.themeManager = new ThemeManager(this);
    this.themeUIController = new ThemeUIController(this);
    this.themeToggleManager = new ThemeToggleManager();
    this.bookmarkManager = new BookmarkManager(this);
    this.fragmentManager = new FragmentManager(this);
    this.presenterManager = new PresenterManager(this);

    // A deck in its course's colours has no theme picker or light/dark
    // toggle (`data-theme="sarde"`).
    if (this.themeManager.locked) {
      this.modal
        .querySelectorAll(
          ".fb-slide__theme-selector, #slide-independent-theme-toggle, #slide-independent-theme-toggle-mobile"
        )
        .forEach((control) => {
          /** @type {HTMLElement} */ (control).hidden = true;
          /** @type {HTMLElement} */ (control).style.display = "none";
        });
    }

    // Expose manager properties for backward compatibility
    this.tocSidebar = this.tocManager.tocSidebar;
    this.tocContent = this.tocManager.tocContent;
    this.prevBtnMobile = this.mobileManager.prevBtnMobile;
    this.nextBtnMobile = this.mobileManager.nextBtnMobile;
    this.slideCounterMobile = this.mobileManager.slideCounterMobile;


    // The deck runs in the direction of its content: the closest `dir`
    // around the container, else the page's. The modal is moved to
    // `<body>` on open, so it carries its own.
    const source = this.findArticleContent();
    const dirHolder = source?.closest("[dir]") || document.documentElement;
    this.modal.setAttribute("dir", dirHolder.getAttribute("dir") === "rtl" ? "rtl" : "ltr");

    // Parse slides and setup everything
    this.parseSlides();
    this.bindEvents();
    this.setupAccessibility();
    this.setupNavAutoHide();
    this.bindHostMessages();
    if (this.config.hash) {
      // Typing another `#/N` in the address moves the deck there.
      window.addEventListener("hashchange", () => {
        const place = this.placeFromHash();
        if (place) this.goTo(place.slide, place.fragment);
      });
    }

    // Hide start button if no slides found
    if (this.slides.length === 0 && this.startBtn) {
      this.startBtn.style.display = "none";
    }

    this.isFullyInitialized = true;
    // console.log("Full SlideViewer initialization complete");
  }

  /**
   * Find the article content element using the configured selector, with
   * fallback selectors when Starlight support is enabled.
   * @returns {Element | null} The article content element, or null.
   */
  findArticleContent() {
    let articleContent = document.querySelector(this.config.containerSelector);

    // If the custom selector fails and Starlight is enabled, try fallback selectors
    if (!articleContent && this.config.includeStarlight) {
      console.warn(
        `SlideViewer: Could not find content using selector: ${this.config.containerSelector}`
      );

      const fallbackSelectors = [
        ".sl-markdown-content",
        "main .content",
        "article",
        "main",
        ".content",
      ];
      for (const selector of fallbackSelectors) {
        articleContent = document.querySelector(selector);
        if (articleContent) {
          break;
        }
      }
    }

    return articleContent;
  }

  /**
   * Clone the article content and strip viewer UI, TOC remnants, and
   * configured excluded elements from the clone.
   * @param {Element} source - The article content element to clone.
   * @returns {Element} The cleaned clone.
   */
  cleanContentClone(source) {
    const content = /** @type {Element} */ (source.cloneNode(true));

    // Remove the slide viewer component itself.
    content.querySelector("#slide-viewer-trigger")?.remove();

    // Remove any slide viewer modal content that might have been included.
    content.querySelector("#slide-viewer-modal")?.remove();

    // Remove any TOC elements that might be included.
    content
      .querySelectorAll(".fb-slide__toc-sidebar, .fb-slide__toc-header")
      .forEach((el) => el.remove());

    // Remove excluded elements based on configuration.
    if (this.config.excludeElements) {
      content
        .querySelectorAll(this.config.excludeElements)
        .forEach((el) => el.remove());
    }

    return content;
  }

  /**
   * Parse slides from the article content based on configured break elements.
   * @returns {void}
   */
  parseSlides() {
    const articleContent = this.findArticleContent();

    if (!articleContent) {
      console.error(
        `SlideViewer: Could not find article content using any selector. Tried: ${this.config.containerSelector}`
      );
      return;
    }

    const content = this.cleanContentClone(articleContent);

    if (this.config.preSplit) {
      this.slides = Array.from(content.children).filter(
        (child) => child.tagName === "SECTION" && child.classList.contains("fb-slide")
      );
    } else {
      this.splitSlides(content);
    }

    // Create and insert preview slide as the first slide.
    if (this.slides.length > 0 && this.config.overview) {
      const previewSlide = this.thumbnailManager.createPreviewSlide(this.config.slideTitle);
      this.slides.unshift(previewSlide);
    }

    this.fragmentManager.measure();
    this.buildSlideTextCache();

    this.totalSlidesEl.textContent = this.slides.length.toString();
    this.mobileManager.updateMobileElements();

    // Update input max values.
    this.slideInput.setAttribute("max", this.slides.length.toString());
    this.gotoInput.setAttribute("max", this.slides.length.toString());

    this.tocManager.createTableOfContents();
  }

  /**
   * Cut `content` into slides at the configured break elements.
   * @param {Element} content - The cleaned clone of the article content.
   * @returns {void}
   */
  splitSlides(content) {
    const slideBreakElements = /** @type {Element} */ (content).querySelectorAll(
      this.config.slideBreakers
    );
    // console.log(
    //   `Found slide break elements (${this.config.slideBreakers}):`,
    //   slideBreakElements.length
    // );

    if (slideBreakElements.length === 0) {
      // No separators found, treat entire content as one slide
      this.slides = [/** @type {Element} */ (content)];
    } else {
      // Split content by configured slide break elements
      this.slides = [];
      let currentSlideContent = document.createElement("div");

      // Create a set of slide break tag names for efficient lookup
      /** @type {Set<string>} */
      const slideBreakTagNames = new Set();
      this.config.slideBreakers.split(",").forEach((selector) => {
        const trimmed = selector.trim();
        // Handle simple tag selectors (hr, h1, h2, etc.)
        if (/^[a-z][a-z0-9]*$/i.test(trimmed)) {
          slideBreakTagNames.add(trimmed.toUpperCase());
        }
      });

      Array.from(content.childNodes).forEach((node) => {
        const isSlideBreak =
          node.nodeType === Node.ELEMENT_NODE &&
          (slideBreakTagNames.has(/** @type {Element} */ (node).tagName) ||
            (/** @type {Element} */ (node).matches && /** @type {Element} */ (node).matches(this.config.slideBreakers)));

        if (isSlideBreak) {
          // Only add slides that have allowed HTML elements
          if (currentSlideContent.children.length > 0) {
            const hasAllowedContent = Array.from(
              currentSlideContent.children
            ).some((child) => this.isElementAllowed(child));

            if (hasAllowedContent) {
              this.slides.push(currentSlideContent);
            }
          }

          // Start new slide.
          currentSlideContent = document.createElement("div");

          // For headings, include them in the new slide; for HR and other elements, don't include them.
          if (/** @type {Element} */ (node).tagName && /^H[1-6]$/i.test(/** @type {Element} */ (node).tagName)) {
            currentSlideContent.appendChild(node.cloneNode(true));
          }
        } else {
          currentSlideContent.appendChild(node.cloneNode(true));
        }
      });

      // Add the last slide if it has allowed HTML elements.
      if (currentSlideContent.children.length > 0) {
        const hasAllowedContent = Array.from(currentSlideContent.children).some(
          (child) => this.isElementAllowed(child)
        );

        if (hasAllowedContent) {
          this.slides.push(currentSlideContent);
        }
      }
    }
  }

  /**
   * Build the per-slide text cache once so search, TOC, and bookmarks can
   * read plain-text data without re-walking or cloning slide DOM trees.
   * @returns {void}
   */
  buildSlideTextCache() {
    this.slideTextCache = this.slides.map((source) => {
      // Speaker notes are not part of what the audience can search.
      let slide = source;
      if (source.querySelector(".fb-slide__notes")) {
        slide = /** @type {Element} */ (source.cloneNode(true));
        slide.querySelectorAll(".fb-slide__notes").forEach((note) => note.remove());
      }
      const text = (slide.textContent || "").trim();
      const heading = slide.querySelector("h1, h2, h3, h4, h5, h6");
      const headingText = heading ? heading.textContent.trim() : "";
      const headingLevel = heading ? heading.tagName.toLowerCase() : "";

      // Text of the slide body with top-level headings excluded (used for
      // TOC previews).
      let bodyText = "";
      for (const child of slide.children) {
        if (/^H[1-6]$/.test(child.tagName)) continue;
        const childText = (child.textContent || "").trim();
        if (childText) {
          bodyText += (bodyText ? " " : "") + childText;
        }
      }

      return {
        text,
        lowerText: text.toLowerCase(),
        headingText,
        headingLevel,
        bodyText,
        wordCount: text.split(/\s+/).filter((word) => word.length > 0).length,
      };
    });
  }

  /**
   * Navigate to a specific slide by index.
   * @param {number} index - The 0-based slide index.
   * @param {number} [fragment=0] - The fragment to show, 0 for none.
   * @returns {void}
   */
  goToSlide(index, fragment = 0) {
    if (index >= 0 && index < this.slides.length) {
      this.currentSlide = index;
      this.currentFragment = fragment;
      this.showSlide(index);
      this.tocManager.updateTocSelection();
      this.updateProgress();
    }
  }

  /**
   * Update the progress bar based on current slide or scroll position.
   * @returns {void}
   */
  updateProgress() {
    if (!this.progressFill || this.slides.length === 0) return;

    /** @type {number} */
    let progress = 0;

    if (this.isReadingMode) {
      // For reading mode, calculate based on scroll position.
      const slideContent = this.slideContent;
      if (slideContent) {
        const scrollTop = slideContent.scrollTop;
        const scrollHeight = slideContent.scrollHeight;
        const clientHeight = slideContent.clientHeight;
        progress =
          scrollHeight > clientHeight
            ? (scrollTop / (scrollHeight - clientHeight)) * 100
            : 0;
      }
    } else {
      // For slide mode, count every step: each slide and its fragments.
      const steps = this.fragmentManager.progress();
      progress = (steps.at / steps.total) * 100;
    }

    const progressValue = Math.min(100, Math.max(0, progress));
    this.progressFill.style.width = `${progressValue}%`;

    // Update ARIA attributes for progress bar.
    if (this.progressFill.parentElement) {
      this.progressFill.parentElement.setAttribute(
        "aria-valuenow",
        Math.round(progressValue).toString()
      );
      this.progressFill.parentElement.setAttribute(
        "aria-valuetext",
        this.isReadingMode
          ? `${Math.round(progressValue)}% through current slide`
          : `Slide ${this.currentSlide + 1} of ${this.slides.length}`
      );
    }
  }

  /**
   * Start the auto-hide timer for navigation controls.
   * @returns {void}
   */
  // Auto-hide navigation methods
  startNavAutoHide() {
    if (this.navAutoHideTimeout) {
      clearTimeout(this.navAutoHideTimeout);
    }
    this.navAutoHideTimeout = setTimeout(() => {
      if (this.navigation && !this.isReadingMode) {
        this.navigation.classList.add("auto-hidden");
        // Also auto-fade the slide indicator
        if (this.slideNumberIndicator) {
          this.slideNumberIndicator.classList.add("auto-fade");
        }
      }
    }, this.navAutoHideDelay);
  }

  /**
   * Show navigation controls and restart the auto-hide timer.
   * @returns {void}
   */
  showNavigation() {
    if (this.navigation) {
      this.navigation.classList.remove("auto-hidden");
      this.navigation.classList.add("persistent");
      // Remove persistent after a short delay to allow auto-hide to work again
      setTimeout(() => {
        this.navigation.classList.remove("persistent");
        this.startNavAutoHide();
      }, 100);
    }
    if (this.slideNumberIndicator) {
      this.slideNumberIndicator.classList.remove("auto-fade");
    }
  }

  /**
   * Set up auto-hide behavior for navigation on mouse move and keyboard use.
   * @returns {void}
   */
  setupNavAutoHide() {
    if (!this.mainArea || !this.navigation) return;

    // Show navigation on mouse move
    this.mainArea.addEventListener("mousemove", () => {
      this.showNavigation();
    });

    // Show navigation on keyboard navigation
    document.addEventListener("keydown", (event) => {
      if (!this.modal.classList.contains("hidden")) {
        if (["ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
          this.showNavigation();
        }
      }
    });

    // Keep navigation visible when interacting with it
    this.navigation.addEventListener("mouseenter", () => {
      if (this.navAutoHideTimeout) {
        clearTimeout(this.navAutoHideTimeout);
      }
      this.navigation.classList.remove("auto-hidden");
    });

    this.navigation.addEventListener("mouseleave", () => {
      this.startNavAutoHide();
    });

    // Start the initial auto-hide timer
    this.startNavAutoHide();
  }

  /**
   * Bind all event listeners for navigation, keyboard shortcuts, and modal controls.
   * @returns {void}
   */
  bindEvents() {
    // console.log("Binding events to buttons...");

    // Start button is now handled in bindStartButton() method

    this.closeBtn.addEventListener("click", () => {
      // console.log("Close button clicked");
      this.closeSlideshow();
    });

    this.prevBtn.addEventListener("click", (event) => {
      // console.log("Prev button clicked");
      event.preventDefault();
      event.stopPropagation();
      this.retreat();
    });

    this.nextBtn.addEventListener("click", (event) => {
      // console.log("Next button clicked");
      event.preventDefault();
      event.stopPropagation();
      this.advance();
    });


    // Laser pointer button events
    if (this.laserPointerBtn) {
      this.laserPointerBtn.addEventListener("click", (event) => {
        // console.log("Laser pointer button clicked");
        event.preventDefault();
        event.stopPropagation();
        this.laserPointerManager.toggle();
      });
    }

    if (this.laserPointerBtnMobile) {
      this.laserPointerBtnMobile.addEventListener("click", (event) => {
        // console.log("Mobile laser pointer button clicked");
        event.preventDefault();
        event.stopPropagation();
        this.laserPointerManager.toggle();
      });
    }

    // Keyboard navigation.
    document.addEventListener("keydown", (event) => {
      if (!this.modal.classList.contains("hidden")) {
        // Don't trigger shortcuts when search input, goto input, or search modal input is focused.
        if (
          (this.searchManager.searchInput &&
            document.activeElement === this.searchManager.searchInput) ||
          (this.gotoInput && document.activeElement === this.gotoInput) ||
          (this.searchManager.searchModalInput &&
            document.activeElement === this.searchManager.searchModalInput)
        ) {
          return;
        }

        // Don't trigger navigation shortcuts when in reading mode.
        if (this.isReadingMode) {
          // Allow Escape and search shortcuts in reading mode.
          if (event.key === "Escape") {
            this.handleEscape(event);
          } else if (
            (event.key === "/" || event.key === "f" || event.key === "F") &&
            this.searchManager.searchModal.classList.contains("hidden") &&
            this.gotoModal.classList.contains("hidden")
          ) {
            event.preventDefault();
            this.searchManager.openSearchModal();
          } else if (
            (event.key === "l" || event.key === "L") &&
            this.searchManager.searchModal.classList.contains("hidden") &&
            this.gotoModal.classList.contains("hidden")
          ) {
            event.preventDefault();
            this.laserPointerManager.toggle();
          } else if (
            (event.key === "s" || event.key === "S") &&
            this.searchManager.searchModal.classList.contains("hidden") &&
            this.gotoModal.classList.contains("hidden") &&
            this.laserPointerManager.isActive
          ) {
            event.preventDefault();
            this.laserPointerManager.openSettingsModal();
          } else if (
            (event.key === "b" || event.key === "B") &&
            this.searchManager.searchModal.classList.contains("hidden") &&
            this.gotoModal.classList.contains("hidden")
          ) {
            if (this.bookmarkManager.handleKeyPress(event)) {
              // Event was handled by bookmark manager.
            }
          }
          return;
        }

        switch (event.key) {
          case "Escape":
            this.handleEscape(event);
            break;
          case "ArrowLeft":
          case "ArrowRight":
          case "PageUp":
          case "PageDown":
          case "Backspace":
          case " ":
          case "Enter":
            if (this.gotoModal.classList.contains("hidden")) {
              const forward = this.isForwardKey(event.key);
              if (forward === null || this.isActivationKeyOnControl(event)) break;
              event.preventDefault();
              if (forward) {
                this.advance();
              } else {
                this.retreat();
              }
            }
            break;
          case "p":
          case "P":
            if (
              this.gotoModal.classList.contains("hidden") &&
              this.searchManager.searchModal.classList.contains("hidden")
            ) {
              event.preventDefault();
              this.presenterManager.open();
            }
            break;
          case "n":
          case "N":
            if (
              this.gotoModal.classList.contains("hidden") &&
              this.searchManager.searchModal.classList.contains("hidden")
            ) {
              event.preventDefault();
              this.toggleNotes();
            }
            break;
          case "g":
          case "G":
            if (this.gotoModal.classList.contains("hidden")) {
              event.preventDefault();
              this.openGotoModal();
            }
            break;
          case "/":
          case "f":
          case "F":
            if (
              this.searchManager.searchModal.classList.contains("hidden") &&
              this.gotoModal.classList.contains("hidden")
            ) {
              event.preventDefault();
              this.searchManager.openSearchModal();
            }
            break;
          case "Home":
            if (this.gotoModal.classList.contains("hidden")) {
              event.preventDefault();
              this.goToSlide(0); // Go to slide overview (first slide).
            }
            break;
          case "End":
            if (this.gotoModal.classList.contains("hidden")) {
              event.preventDefault();
              this.goToSlide(this.slides.length - 1); // Go to last slide.
            }
            break;
          case "l":
          case "L":
            if (
              this.gotoModal.classList.contains("hidden") &&
              this.searchManager.searchModal.classList.contains("hidden")
            ) {
              event.preventDefault();
              this.laserPointerManager.toggle();
            }
            break;
          case "s":
          case "S":
            if (
              this.gotoModal.classList.contains("hidden") &&
              this.searchManager.searchModal.classList.contains("hidden") &&
              this.laserPointerManager.isActive
            ) {
              event.preventDefault();
              this.laserPointerManager.openSettingsModal();
            }
            break;
          case "b":
          case "B":
            if (
              this.gotoModal.classList.contains("hidden") &&
              this.searchManager.searchModal.classList.contains("hidden")
            ) {
              if (this.bookmarkManager.handleKeyPress(event)) {
                // Event was handled by bookmark manager.
              }
            }
            break;
        }
      }
    });

    // Close modal when clicking outside.
    this.modal.addEventListener("click", (event) => {
      if (event.target === this.modal) {
        this.closeSlideshow();
      }
    });

    // Thumbnail navigation via delegation: the overview slide is re-cloned
    // into the DOM on every render, so per-thumbnail listeners would be lost.
    this.slideContent.addEventListener("click", (event) => {
      const thumbnail = /** @type {HTMLElement} */ (event.target).closest(
        ".fb-slide__thumbnail"
      );
      if (!thumbnail) return;
      const slideNumber = parseInt(
        thumbnail.getAttribute("data-slide-number") || "",
        10
      );
      if (!isNaN(slideNumber)) {
        event.preventDefault();
        this.goToSlide(slideNumber - 1);
      }
    });

    // Clickable counter functionality.
    this.slideCounter.addEventListener("click", (event) => {
      if (
        event.target === this.slideCounter ||
        this.slideCounter.contains(/** @type {Node} */ (event.target))
      ) {
        this.activateSlideInput();
      }
    });

    // Right-click context menu for counter.
    this.slideCounter.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      this.openGotoModal();
    });

    // Slide input functionality.
    this.slideInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        this.goToSlideFromInput(this.slideInput);
      } else if (e.key === "Escape") {
        // Stop propagation so the document-level Escape handler does not
        // also close the next overlay in the same keypress.
        e.stopPropagation();
        this.deactivateSlideInput();
      }
    });

    // Handle spinner buttons and direct input changes.
    this.slideInput.addEventListener("input", () => {
      if (!this.slideInput.hasAttribute("readonly")) {
        // Small delay to allow for rapid clicking of spinner buttons.
        clearTimeout(this.slideInputTimeout);
        this.slideInputTimeout = setTimeout(() => {
          this.goToSlideFromInput(this.slideInput);
        }, 500);
      }
    });

    this.slideInput.addEventListener("change", () => {
      if (!this.slideInput.hasAttribute("readonly")) {
        clearTimeout(this.slideInputTimeout);
        this.goToSlideFromInput(this.slideInput);
      }
    });

    this.slideInput.addEventListener("blur", () => {
      clearTimeout(this.slideInputTimeout);
      this.deactivateSlideInput();
    });

    // Goto modal functionality.
    if (this.gotoConfirm) {
      this.gotoConfirm.addEventListener("click", () => {
        // console.log("Goto confirm clicked");
        this.goToSlideFromInput(this.gotoInput);
      });
    } else {
      console.error("gotoConfirm button not found!");
    }

    if (this.gotoCancel) {
      this.gotoCancel.addEventListener("click", () => {
        // console.log("Goto cancel clicked");
        this.closeGotoModal();
      });
    } else {
      console.error("gotoCancel button not found!");
    }

    this.gotoInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        this.goToSlideFromInput(this.gotoInput);
      } else if (e.key === "Escape") {
        // Stop propagation so the document-level Escape handler does not
        // also close the next overlay in the same keypress.
        e.stopPropagation();
        this.closeGotoModal();
      }
    });

    // Close goto modal only when clicking the backdrop, not the dialog content.
    this.gotoModal.addEventListener("click", (event) => {
      if (event.target === this.gotoModal) {
        this.closeGotoModal();
      }
    });
  }

  /**
   * Close the topmost open overlay on Escape, or the slideshow when none is open.
   * @param {KeyboardEvent} event - The keyboard event.
   * @returns {void}
   */
  handleEscape(event) {
    event.preventDefault();
    if (
      this.keyboardHelpManager &&
      !this.keyboardHelpManager.helpModal.classList.contains("hidden")
    ) {
      this.keyboardHelpManager.closeHelpModal();
    } else if (
      this.searchManager.searchModal &&
      !this.searchManager.searchModal.classList.contains("hidden")
    ) {
      this.searchManager.closeSearchModal();
    } else if (!this.gotoModal.classList.contains("hidden")) {
      this.closeGotoModal();
    } else if (!this.slideInput.hasAttribute("readonly")) {
      this.deactivateSlideInput();
    } else if (
      this.bookmarkManager &&
      this.bookmarkManager.bookmarkPanel &&
      !this.bookmarkManager.bookmarkPanel.classList.contains("hidden")
    ) {
      this.bookmarkManager.closePanel();
    } else {
      this.closeSlideshow();
    }
  }

  /**
   * Open the slideshow modal and initialize if needed.
   * @returns {void}
   */
  openSlideshow() {
    // Initialize all components on first use
    this.initializeOnDemand();

    if (this.slides.length === 0) return;

    // Store the currently focused element to restore later.
    this.previousActiveElement = document.activeElement;

    const start = this.startPlace();
    this.currentSlide = start.slide;
    this.currentFragment = start.fragment;
    // Ensure modal is properly positioned.
    if (this.modal.parentNode !== document.body) {
      document.body.appendChild(this.modal);
    }
    this.modal.classList.remove("hidden");

    // Force proper positioning regardless of fullscreen state.
    this.modal.style.position = "fixed";
    this.modal.style.top = "0";
    this.modal.style.left = "0";
    this.modal.style.width = "100vw";
    this.modal.style.height = "100vh";

    // If reading mode was active when modal was closed, reapply it.
    if (this.isReadingMode) {
      this.readingModeManager.applyReadingMode();
    } else {
      this.showSlide(this.currentSlide);
    }

    this.updateProgress();
    document.body.style.overflow = "hidden";

    // Apply saved font size when slideshow opens.
    this.fontManager.applyFontSize();

    // Apply saved theme when slideshow opens.
    this.themeManager.applyTheme();

    // Check for theme compatibility conflicts after opening.
    this.themeManager.checkThemeCompatibility();

    // Request fullscreen mode. Skipped in standalone mode: the viewer opens
    // on page load without a user gesture, so the request would be blocked
    // by the browser (and the page already fills the viewport).
    if (!this.config.standalone) {
      this.fullscreenManager.requestFullscreen();
    }

    // Restart the auto-hide timer (listeners are bound once during init).
    this.startNavAutoHide();

    // Setup focus management.
    this.updateFocusableElements();

    // Add focus trap event listener.
    this.modal.addEventListener("keydown", this.boundTrapFocus);

    // Focus the deck itself.
    setTimeout(() => {
      this.nextBtn.style.pointerEvents = "auto";
      this.prevBtn.style.pointerEvents = "auto";

      // Focus the dialog and not one of its buttons: Space and Enter press
      // a focused button, and here they must go to the next slide.
      this.modal.focus({ preventScroll: true });
    }, 200);

    // A deck file with nowhere to go back to has no close button.
    if (this.config.standalone && !this.config.exitUrl) {
      // The viewer's CSS gives the buttons a display of their own, so
      // `hidden` alone would not hide them.
      for (const button of [this.closeBtn, this.mobileManager.closeBtnMobile]) {
        if (button) {
          button.hidden = true;
          button.style.display = "none";
        }
      }
    }

    // Announce slideshow opening.
    this.announceSlideChange(this.currentSlide + 1, this.slides.length);
  }

  /**
   * The place to open on: the address's `#/N.F` when `data-hash` is on and
   * it names a slide, else `data-start-slide`.
   * @returns {{slide: number, fragment: number}} 0-based slide, fragment.
   */
  startPlace() {
    const last = this.slides.length - 1;
    return (
      this.placeFromHash() || {
        slide: Math.min(last, this.config.startSlide - 1),
        fragment: 0,
      }
    );
  }

  /**
   * The place the address names as `#/N` or `#/N.F`, when `data-hash` is
   * on; `null` otherwise.
   * @returns {{slide: number, fragment: number} | null}
   */
  placeFromHash() {
    if (!this.config.hash) return null;
    const match = /^#\/(\d+)(?:\.(\d+))?$/.exec(window.location.hash);
    if (!match) return null;
    return {
      slide: Math.min(this.slides.length - 1, Math.max(0, parseInt(match[1], 10) - 1)),
      fragment: match[2] ? parseInt(match[2], 10) : 0,
    };
  }

  /**
   * Where the deck is: the shown slide and fragment, and how many slides.
   * @returns {{slide: number, fragment: number, slides: number}}
   */
  current() {
    return {
      slide: this.currentSlide,
      fragment: this.currentFragment,
      slides: this.slides.length,
    };
  }

  /**
   * Show slide `slide` (from 0) at fragment `fragment`, for a host page.
   * @param {number} slide - The 0-based slide index.
   * @param {number} [fragment=0] - The fragment to show, 0 for none.
   * @returns {void}
   */
  goTo(slide, fragment = 0) {
    if (slide === this.currentSlide && fragment === this.currentFragment) return;
    this.goToSlide(slide, fragment);
  }

  /**
   * Show every fragment at once, as an editor preview does, or go back to
   * revealing them one by one.
   * @param {boolean} on - Whether every fragment shows.
   * @returns {void}
   */
  revealAll(on) {
    this.revealingAll = on;
    if (this.modal) {
      this.modal.toggleAttribute("data-reveal-all", on);
    }
    this.fragmentManager?.applyCurrent();
  }

  /**
   * Tell listeners where the deck now is: the `slideviewer:slidechange`
   * event on `document`, the address when `data-hash` is on, and the
   * parent window when `data-host-messages` is on.
   * @returns {void}
   */
  notifySlideChange() {
    const place = this.current();
    const detail = { ...place, fragments: this.fragmentCount(this.currentSlide) };
    document.dispatchEvent(new CustomEvent("slideviewer:slidechange", { detail }));
    if (this.config.hash) {
      const hash =
        place.fragment > 0
          ? `#/${place.slide + 1}.${place.fragment}`
          : `#/${place.slide + 1}`;
      if (window.location.hash !== hash) {
        history.replaceState(null, "", hash);
      }
    }
    if (this.config.hostMessages && window.parent !== window) {
      window.parent.postMessage({ type: "slideviewer:slidechange", ...detail }, "*");
    }
    this.presenterManager?.onSlideChange(place);
  }

  /**
   * How many fragment steps slide `index` has.
   * @param {number} index - The 0-based slide index.
   * @returns {number}
   */
  fragmentCount(index) {
    return this.fragmentManager ? this.fragmentManager.count(index) : 0;
  }

  /**
   * Reveal the next fragment of the slide, else go to the next slide.
   * @returns {void}
   */
  advance() {
    if (this.currentFragment < this.fragmentCount(this.currentSlide)) {
      this.currentFragment++;
      this.fragmentManager.applyCurrent();
      this.updateProgress();
      this.notifySlideChange();
    } else {
      this.nextSlide();
    }
  }

  /**
   * Hide the last fragment shown, else go to the previous slide with all
   * its fragments shown.
   * @returns {void}
   */
  retreat() {
    if (this.currentFragment > 0) {
      this.currentFragment--;
      this.fragmentManager.applyCurrent();
      this.updateProgress();
      this.notifySlideChange();
    } else if (this.currentSlide > 0) {
      this.goToSlide(this.currentSlide - 1, this.fragmentCount(this.currentSlide - 1));
    } else {
      this.announce("Already at first slide");
    }
  }

  /**
   * Show or hide the strip of the current slide's notes.
   * @returns {void}
   */
  toggleNotes() {
    if (!this.notesStrip) {
      this.notesStrip = document.createElement("aside");
      this.notesStrip.className = "fb-slide__notes-strip";
      this.notesStrip.setAttribute("aria-label", "Speaker notes");
      this.notesStrip.hidden = true;
      this.mainArea?.appendChild(this.notesStrip);
    }
    this.notesStrip.hidden = !this.notesStrip.hidden;
    this.updateNotesStrip();
  }

  /**
   * Fill the notes strip with the current slide's notes.
   * @returns {void}
   */
  updateNotesStrip() {
    if (!this.notesStrip || this.notesStrip.hidden) return;
    const slide = this.slides[this.currentSlide];
    const notes = slide ? Array.from(slide.querySelectorAll(".fb-slide__notes")) : [];
    this.notesStrip.innerHTML = "";
    if (notes.length === 0) {
      this.notesStrip.textContent = "No notes on this slide.";
      return;
    }
    this.notesStrip.replaceChildren(...notes.map(copyOf));
  }

  /**
   * Whether `key` moves forward (true), back (false), or neither (null).
   * In a right-to-left deck the arrows swap, so ArrowLeft moves forward.
   * @param {string} key - The `KeyboardEvent.key` value.
   * @returns {boolean | null}
   */
  isForwardKey(key) {
    const rtl = this.modal?.getAttribute("dir") === "rtl";
    switch (key) {
      case "ArrowRight":
        return !rtl;
      case "ArrowLeft":
        return rtl;
      case "PageDown":
      case " ":
      case "Enter":
        return true;
      case "PageUp":
      case "Backspace":
        return false;
      default:
        return null;
    }
  }

  /**
   * Whether `event` is Space or Enter on a button, a link or a field, which
   * must keep doing what it does there.
   * @param {KeyboardEvent} event - The key press.
   * @returns {boolean}
   */
  isActivationKeyOnControl(event) {
    if (event.key !== " " && event.key !== "Enter" && event.key !== "Backspace") {
      return false;
    }
    const active = document.activeElement;
    return Boolean(
      active && active.closest("button, a[href], input, textarea, select, [contenteditable]")
    );
  }

  /**
   * In a frame, with `data-host-messages="true"`: take `slideviewer:goto`
   * and `slideviewer:reveal-all` from the parent window, and post a
   * `slideviewer:source` message with the source range of the clicked
   * element that carries `data-md-start`.
   * @returns {void}
   */
  bindHostMessages() {
    if (!this.config.hostMessages || window.parent === window) return;
    window.addEventListener("message", (event) => {
      if (event.source !== window.parent) return;
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "slideviewer:goto" && Number.isInteger(data.slide)) {
        this.goTo(data.slide, Number.isInteger(data.fragment) ? data.fragment : 0);
      } else if (data.type === "slideviewer:reveal-all") {
        this.revealAll(Boolean(data.on));
      }
    });
    this.slideContent.addEventListener("click", (event) => {
      const target = /** @type {HTMLElement} */ (event.target);
      const source = target.closest("[data-md-start]");
      if (!source) return;
      window.parent.postMessage(
        {
          type: "slideviewer:source",
          start: parseInt(source.getAttribute("data-md-start") || "", 10),
          end: parseInt(source.getAttribute("data-md-end") || "", 10),
          slide: this.currentSlide,
        },
        "*"
      );
    });
  }

  /**
   * Close the slideshow modal, restore focus, and clean up state.
   * @returns {void}
   */
  closeSlideshow() {
    // Standalone mode: the page IS the presentation, so closing means
    // leaving the page (back to the deck gallery).
    if (this.config.standalone && this.config.exitUrl) {
      window.location.href = this.config.exitUrl;
      return;
    }
    // A deck file with no exit address stays open: it is the whole page.
    if (this.config.standalone) {
      return;
    }

    this.modal.classList.add("hidden");
    document.body.style.overflow = "";

    // Clear auto-hide timer
    if (this.navAutoHideTimeout) {
      clearTimeout(this.navAutoHideTimeout);
      this.navAutoHideTimeout = null;
    }
    // Reset navigation visibility
    if (this.navigation) {
      this.navigation.classList.remove("auto-hidden", "persistent");
    }

    // Remove focus trap event listener.
    this.modal.removeEventListener("keydown", this.boundTrapFocus);

    // Restore focus to the element that was focused before opening.
    if (this.previousActiveElement && /** @type {HTMLElement} */ (this.previousActiveElement).focus) {
      /** @type {HTMLElement} */ (this.previousActiveElement).focus();
    }

    // Clear search when closing slideshow.
    if (
      this.searchManager.searchInput &&
      this.searchManager.searchInput.value.trim()
    ) {
      this.searchManager.clearSearch();
    }

    // Deactivate laser pointer when closing slideshow.
    if (this.laserPointerManager.isActive) {
      this.laserPointerManager.deactivate();
    }

    // Exit fullscreen if currently in fullscreen.
    this.fullscreenManager.exitFullscreen();

    // Note: themeToggleManager is intentionally NOT destroyed here. Managers
    // are created once in initializeOnDemand and reused across open/close
    // cycles, so tearing down its listeners would leave a dead toggle on
    // reopen.

    // Announce slideshow closing.
    this.announce("Slideshow closed");
  }

  /**
   * Display a specific slide by index with transition animation.
   * @param {number} index - The 0-based slide index to display.
   * @returns {void}
   */
  showSlide(index) {
    // Cancel any pending transition so rapid navigation only renders the
    // final slide instead of queueing one DOM replacement per keypress.
    if (this.showSlideTimeout) {
      clearTimeout(this.showSlideTimeout);
    }
    this.slideContent.classList.add("transitioning");

    this.showSlideTimeout = setTimeout(() => {
      this.showSlideTimeout = null;
      this.slideContent.innerHTML = "";
      const slideClone = this.slides[index].cloneNode(true);

      // Remove Starlight anchor links from headings.
      const anchorLinks = /** @type {Element} */ (slideClone).querySelectorAll(".sl-anchor-link");
      if (anchorLinks.length > 0) {
        anchorLinks.forEach((link) => link.remove());
      }

      this.slideContent.appendChild(slideClone);
      // Step through the fragments of the slide on screen only.
      this.currentFragment = Math.min(this.currentFragment, this.fragmentCount(index));
      this.fragmentManager.apply(/** @type {Element} */ (slideClone), this.currentFragment);
      this.updateNotesStrip();
      this.slideInput.value = (index + 1).toString();
      this.mobileManager.updateSlideNumber(index + 1);
      this.slideNumberIndicator.textContent = (index + 1).toString();

      // Hide/show slide number indicator based on mode.
      if (this.isReadingMode) {
        this.slideNumberIndicator.style.display = "none";
      } else {
        this.slideNumberIndicator.style.display = "";
      }

      // Animate the slide counter.
      const slideCounter = this.slideInput.parentElement;
      slideCounter.classList.add("animating");
      setTimeout(() => {
        slideCounter.classList.remove("animating");
      }, 2000);

      // Animate the slide number indicator.
      this.slideNumberIndicator.classList.add("animating");
      setTimeout(() => {
        this.slideNumberIndicator.classList.remove("animating");
      }, 600);

      // Update navigation buttons.
      /** @type {HTMLButtonElement} */ (this.prevBtn).disabled = index === 0;
      /** @type {HTMLButtonElement} */ (this.nextBtn).disabled = index === this.slides.length - 1;

      // Scroll to top of slide.
      const slideWrapper = this.slideContent.parentElement;
      slideWrapper.scrollTop = 0;

      this.slideContent.classList.remove("transitioning");
      this.tocManager.updateTocSelection();
      this.laserPointerManager.onSlideChange();
      this.bookmarkManager.onSlideChange();

      // Announce slide change for screen readers.
      this.announceSlideChange(index + 1, this.slides.length);
      this.notifySlideChange();
    }, 150);
  }

  /**
   * Navigate to the next slide.
   * @returns {void}
   */
  nextSlide() {
    if (this.currentSlide < this.slides.length - 1) {
      this.currentSlide++;
      this.currentFragment = 0;
      this.showSlide(this.currentSlide);
      this.updateProgress();
    } else {
      // Announce when at last slide.
      this.announce("Already at last slide");
    }
  }

  /**
   * Navigate to the previous slide.
   * @returns {void}
   */
  previousSlide() {
    if (this.currentSlide > 0) {
      this.currentSlide--;
      this.currentFragment = 0;
      this.showSlide(this.currentSlide);
      this.updateProgress();
    } else {
      // Announce when at first slide.
      this.announce("Already at first slide");
    }
  }

  /**
   * Navigate to a slide by its 1-based number.
   * @param {number} slideNumber - The 1-based slide number.
   * @returns {boolean} Whether the navigation was successful.
   */
  // Go to slide functionality.
  goToSlideNumber(slideNumber) {
    const index = parseInt(String(slideNumber)) - 1; // Convert to 0-based index.
    if (index >= 0 && index < this.slides.length) {
      this.goToSlide(index);
      return true;
    }
    return false;
  }

  /**
   * Navigate to a slide from an input element's value, with validation and error feedback.
   * @param {HTMLInputElement} inputElement - The input element containing the slide number.
   * @returns {void}
   */
  goToSlideFromInput(inputElement) {
    const slideNumber = parseInt(inputElement.value);

    // Custom validation.
    if (
      isNaN(slideNumber) ||
      slideNumber < 1 ||
      slideNumber > this.slides.length
    ) {
      // Show error feedback with helpful message.
      console.log(
        `Invalid slide number: ${inputElement.value}. Must be between 1 and ${this.slides.length}`
      );

      // Add error styling using CSS classes.
      const isSlideInput = inputElement.classList.contains("fb-slide__input");
      const errorClass = isSlideInput
        ? "fb-slide__input-error"
        : "fb-slide__goto-input-error";
      inputElement.classList.add(errorClass);

      // Show tooltip with error message, replacing any existing one and its
      // pending removal timer so rapid invalid entries do not stack.
      const existingTooltip =
        inputElement.parentElement.querySelector(".fb-slide__error-tooltip");
      if (existingTooltip) existingTooltip.remove();
      if (this.errorTooltipTimeout) clearTimeout(this.errorTooltipTimeout);

      const tooltip = document.createElement("div");
      tooltip.className = "fb-slide__error-tooltip";
      tooltip.textContent = `Enter a number between 1 and ${this.slides.length}`;
      tooltip.setAttribute("role", "alert");
      tooltip.setAttribute("aria-live", "assertive");
      tooltip.id = `error-tooltip-${Date.now()}`;

      // Link tooltip to input for screen readers.
      inputElement.setAttribute("aria-describedby", tooltip.id);
      inputElement.setAttribute("aria-invalid", "true");

      // Ensure parent container has relative positioning.
      inputElement.parentElement.classList.add(
        "fb-slide__error-tooltip-container"
      );
      inputElement.parentElement.appendChild(tooltip);

      this.errorTooltipTimeout = setTimeout(() => {
        inputElement.classList.remove(errorClass);
        inputElement.removeAttribute("aria-describedby");
        inputElement.removeAttribute("aria-invalid");
        if (tooltip.parentElement) {
          tooltip.remove();
        }
        inputElement.parentElement.classList.remove(
          "fb-slide__error-tooltip-container"
        );
      }, 2000);

      inputElement.select();
      return;
    }

    // Valid input - proceed with navigation.
    if (this.goToSlideNumber(slideNumber)) {
      // Announce successful navigation.
      this.announce(`Navigated to slide ${slideNumber}`);

      this.deactivateSlideInput();
      this.closeGotoModal();
    }
  }

  /**
   * Activate the slide input for direct number entry.
   * @returns {void}
   */
  activateSlideInput() {
    this.slideInput.removeAttribute("readonly");
    this.slideInput.value = (this.currentSlide + 1).toString();
    this.slideInput.focus();
    this.slideInput.select();
  }

  /**
   * Deactivate the slide input and restore readonly state.
   * @returns {void}
   */
  deactivateSlideInput() {
    this.slideInput.setAttribute("readonly", "true");
    this.slideInput.value = (this.currentSlide + 1).toString();
  }

  /**
   * Open the "go to slide" modal dialog.
   * @returns {void}
   */
  openGotoModal() {
    // Store current focus for restoration.
    this.gotoModalPreviousFocus = document.activeElement;

    this.gotoModal.classList.remove("hidden");
    this.gotoInput.value = (this.currentSlide + 1).toString();

    // Update focusable elements for goto modal.
    this.updateGotoModalFocusableElements();

    // Add focus trap for goto modal.
    this.gotoModal.addEventListener("keydown", this.boundTrapGotoModalFocus);

    this.gotoInput.focus();
    this.gotoInput.select();

    // Announce modal opening.
    this.announce("Go to slide dialog opened");
  }

  /**
   * Close the "go to slide" modal dialog and restore focus.
   * @returns {void}
   */
  closeGotoModal() {
    this.gotoModal.classList.add("hidden");
    this.gotoInput.value = "";

    // Remove focus trap.
    this.gotoModal.removeEventListener("keydown", this.boundTrapGotoModalFocus);

    // Restore focus.
    if (this.gotoModalPreviousFocus && /** @type {HTMLElement} */ (this.gotoModalPreviousFocus).focus) {
      /** @type {HTMLElement} */ (this.gotoModalPreviousFocus).focus();
    }

    // Announce modal closing.
    this.announce("Go to slide dialog closed");
  }
}

/**
 * Initialize the SlideViewer instance.
 * @returns {void}
 */
// Initialize the SlideViewer.
export function initSlideViewer() {
  try {
    // Kept for a host page: `window.slideViewer.goTo(…)` and the rest.
    /** @type {any} */ (window).slideViewer = new SlideViewer();
  } catch (error) {
    console.error("SlideViewer initialization failed:", error);
  }
}

// Initialize when DOM is loaded.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initSlideViewer);
} else {
  // DOM is already loaded, initialize immediately.
  initSlideViewer();
}
