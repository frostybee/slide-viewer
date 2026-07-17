// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
/**
 * ThemeToggleManager - Manages independent light/dark theme toggle for slide viewer
 * Independent from Starlight's theme system
 */
export class ThemeToggleManager {
  constructor() {
    /** @type {HTMLElement | null} */
    this.toggleBtn = null;
    /** @type {HTMLElement | null} */
    this.lightIcon = null;
    /** @type {HTMLElement | null} */
    this.darkIcon = null;

    // Mobile elements
    /** @type {HTMLElement | null} */
    this.toggleBtnMobile = null;
    /** @type {HTMLElement | null} */
    this.lightIconMobile = null;
    /** @type {HTMLElement | null} */
    this.darkIconMobile = null;
    /** @type {HTMLElement | null} */
    this.mobileText = null;

    /** @type {'light' | 'dark'} */
    this.currentTheme = 'light'; // default
    /** @type {string} */
    this.storageKey = 'slide-viewer-light-dark-toggle';

    // Stored handler ref so destroy() can unregister the same function
    // that was registered.
    /** @type {() => void} */
    this.boundToggleTheme = () => this.toggleTheme();

    this.init();
  }

  /**
   * Initialize the toggle by finding DOM elements, loading saved theme, and binding events.
   * @returns {void}
   */
  init() {
    // Get DOM elements - Desktop
    this.toggleBtn = document.getElementById('slide-independent-theme-toggle');
    this.lightIcon = document.getElementById('theme-icon-light');
    this.darkIcon = document.getElementById('theme-icon-dark');

    // Get DOM elements - Mobile
    this.toggleBtnMobile = document.getElementById('slide-independent-theme-toggle-mobile');
    this.lightIconMobile = document.getElementById('theme-icon-light-mobile');
    this.darkIconMobile = document.getElementById('theme-icon-dark-mobile');
    this.mobileText = document.getElementById('mobile-independent-theme-text');

    if (!this.toggleBtn && !this.toggleBtnMobile) {
      // console.warn('Theme toggle buttons not found');
      return;
    }

    // Load saved theme or default to light
    this.loadSavedTheme();

    // Set up event listeners
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', this.boundToggleTheme);
    }

    if (this.toggleBtnMobile) {
      this.toggleBtnMobile.addEventListener('click', this.boundToggleTheme);
    }

    // Apply initial theme
    this.applyTheme();
  }

  /**
   * Load theme preference from localStorage.
   * @returns {void}
   */
  loadSavedTheme() {
    const savedTheme = localStorage.getItem(this.storageKey);
    if (savedTheme && (savedTheme === 'light' || savedTheme === 'dark')) {
      this.currentTheme = savedTheme;
    }
  }

  /**
   * Save theme preference to localStorage.
   * @returns {void}
   */
  saveTheme() {
    localStorage.setItem(this.storageKey, this.currentTheme);
  }

  /**
   * Toggle between light and dark themes.
   * @returns {void}
   */
  toggleTheme() {
    this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
    this.applyTheme();
    this.saveTheme();
  }

  /**
   * Apply the current theme to the slide viewer UI and dispatch a change event.
   * @returns {void}
   */
  applyTheme() {
    // No longer apply theme classes directly - let ThemeManager handle all theme application
    // This manager only handles the light/dark toggle state and UI updates

    // Update button icons
    this.updateButtonIcons();

    // Update button tooltips and labels
    const lightLabel = 'Switch to dark theme';
    const darkLabel = 'Switch to light theme';
    const currentLabel = this.currentTheme === 'light' ? lightLabel : darkLabel;

    if (this.toggleBtn) {
      this.toggleBtn.setAttribute('title', currentLabel);
      this.toggleBtn.setAttribute('aria-label', currentLabel);
    }

    if (this.toggleBtnMobile) {
      this.toggleBtnMobile.setAttribute('aria-label', currentLabel);
    }

    // Update mobile text
    if (this.mobileText) {
      this.mobileText.textContent = `Light/Dark: ${this.currentTheme === 'light' ? 'Light' : 'Dark'}`;
    }

    // Dispatch custom event for ThemeManager to listen to
    window.dispatchEvent(new CustomEvent('slideThemeChanged', {
      detail: { theme: this.currentTheme }
    }));
  }

  /**
   * Update the toggle button icons based on current theme.
   * @returns {void}
   */
  updateButtonIcons() {
    // Update desktop icons
    if (this.lightIcon && this.darkIcon) {
      if (this.currentTheme === 'light') {
        // Show sun icon (currently light, click to go dark)
        this.lightIcon.style.display = 'block';
        this.darkIcon.style.display = 'none';
      } else {
        // Show moon icon (currently dark, click to go light)
        this.lightIcon.style.display = 'none';
        this.darkIcon.style.display = 'block';
      }
    }

    // Update mobile icons
    if (this.lightIconMobile && this.darkIconMobile) {
      if (this.currentTheme === 'light') {
        this.lightIconMobile.style.display = 'block';
        this.darkIconMobile.style.display = 'none';
      } else {
        this.lightIconMobile.style.display = 'none';
        this.darkIconMobile.style.display = 'block';
      }
    }
  }

  /**
   * Get current theme.
   * @returns {'light' | 'dark'}
   */
  getCurrentTheme() {
    return this.currentTheme;
  }

  /**
   * Set theme programmatically.
   * @param {'light' | 'dark'} theme - The theme to set.
   * @returns {void}
   */
  setTheme(theme) {
    if (theme === 'light' || theme === 'dark') {
      this.currentTheme = theme;
      this.applyTheme();
      this.saveTheme();
    }
  }

  /**
   * Check if dark theme is active.
   * @returns {boolean}
   */
  isDarkTheme() {
    return this.currentTheme === 'dark';
  }

  /**
   * Force apply theme - useful when slide viewer is just opened.
   * @returns {void}
   */
  forceApplyTheme() {
    this.applyTheme();
  }

  /**
   * Cleanup method to remove event listeners.
   * @returns {void}
   */
  destroy() {
    if (this.toggleBtn) {
      this.toggleBtn.removeEventListener('click', this.boundToggleTheme);
    }
    if (this.toggleBtnMobile) {
      this.toggleBtnMobile.removeEventListener('click', this.boundToggleTheme);
    }
  }
}
