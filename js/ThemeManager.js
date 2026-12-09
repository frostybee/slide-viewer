// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class ThemeManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;

    // Available themes with their display names.
    /** @type {Record<string, string>} */
    this.themes = {
      'default': 'Default',
      'dracula': 'Dracula',
      'github': 'GitHub',
      'discord': 'Discord',
      'onedark': 'One Dark',
      'ocean': 'Ocean'
    };

    /**
     * A deck written with `data-theme="sarde"` draws in the colours of its
     * course's theme: the picker and the light/dark toggle do nothing.
     * @type {boolean}
     */
    this.locked = slideViewer.modal?.dataset.theme === 'sarde';

    /** @type {string} */
    this.currentTheme = this.locked ? 'sarde' : this.loadTheme();

    this.bindEvents();
  }

  /**
   * Bind event listeners for theme changes and light/dark toggle.
   * @returns {void}
   */
  bindEvents() {
    // Listen for theme selector changes.
    document.addEventListener('theme-changed', (e) => {
      this.setTheme(/** @type {CustomEvent<{theme: string}>} */ (e).detail.theme);
    });

    // Listen for light/dark toggle changes from ThemeToggleManager
    window.addEventListener('slideThemeChanged', (e) => {
      this.handleLightDarkToggle(/** @type {CustomEvent<{theme: string}>} */ (e).detail.theme);
    });
  }

  /**
   * Set the active theme by name.
   * @param {string} theme - The theme key to activate.
   * @returns {void}
   */
  setTheme(theme) {
    if (this.locked) return;
    if (!this.themes[theme]) {
      console.warn(`Theme "${theme}" not found. Available themes:`, Object.keys(this.themes));
      return;
    }

    this.currentTheme = theme;
    this.applyTheme();
    this.saveTheme();

    // Dispatch event for other components.
    document.dispatchEvent(new CustomEvent('theme-applied', {
      detail: { theme: this.currentTheme }
    }));
  }

  /**
   * Apply the current theme CSS classes to the modal and slide container.
   * @returns {void}
   */
  applyTheme() {
    const modal = this.slideViewer.modal;
    const slideContainer = /** @type {HTMLElement | null} */ (document.querySelector('.fb-slide__container'));

    if (!modal) return;

    // Apply to both modal and container like ThemeToggleManager does
    const containers = [modal, slideContainer].filter(Boolean);

    // Get the effective theme (considering light/dark variants)
    const effectiveTheme = this.getEffectiveTheme();

    containers.forEach(container => {
      // Remove all existing theme classes.
      Object.keys(this.themes).forEach(theme => {
        container.classList.remove(`fb-slide__theme-${theme}`);
        container.classList.remove(`fb-slide__theme-${theme}-light`); // Also remove light variants
      });

      // Also remove old legacy theme classes from ThemeToggleManager
      container.classList.remove('fb-slide__theme-light');
      container.classList.remove('fb-slide__theme-dark');
      container.classList.remove('fb-slide__theme-default-dark'); // Remove old incorrect naming

      // Add the effective theme class.
      container.classList.add(`fb-slide__theme-${effectiveTheme}`);
    });

    // Also set on document for global theme awareness.
    document.documentElement.setAttribute('data-slide-theme', effectiveTheme);
  }

  /**
   * Check theme compatibility (no longer needed, kept for API compatibility).
   * @returns {void}
   */
  checkThemeCompatibility() {
    // No longer needed - all themes work with both light and dark Starlight modes
    // since they have light/dark variants controlled by the toggle
  }

  /**
   * Get the current theme name.
   * @returns {string}
   */
  getCurrentTheme() {
    return this.currentTheme;
  }

  /**
   * Handle a light/dark toggle change by re-applying the current theme.
   * @param {string} toggleTheme - The new toggle theme ('light' or 'dark').
   * @returns {void}
   */
  handleLightDarkToggle(toggleTheme) {
    // Re-apply current theme to pick up the new light/dark variant
    this.applyTheme();
  }

  /**
   * Get the effective theme name including light/dark variant suffix.
   * @returns {string}
   */
  getEffectiveTheme() {
    if (this.locked) return 'sarde';
    // Get the light/dark state from ThemeToggleManager
    const themeToggleManager = this.slideViewer.themeToggleManager;
    const isLightMode = themeToggleManager?.getCurrentTheme() === 'light';

    // All themes now have light/dark variants
    const themesWithVariants = ['default', 'dracula', 'github', 'discord', 'onedark', 'ocean'];

    if (themesWithVariants.includes(this.currentTheme)) {
      /** @type {string} */
      let effectiveTheme;
      // All themes now follow the same pattern: base = dark, -light = light
      effectiveTheme = isLightMode ? `${this.currentTheme}-light` : this.currentTheme;
      return effectiveTheme;
    }

    // Fallback (shouldn't happen with current themes)
    return this.currentTheme;
  }

  /**
   * Get the current Starlight theme from the document.
   * @returns {string}
   */
  getStarlightTheme() {
    return document.documentElement.dataset.theme || 'light';
  }

  /**
   * Get all available themes as a name-to-label map.
   * @returns {Record<string, string>}
   */
  getAvailableThemes() {
    // All themes are now always available since they have light/dark variants
    return { ...this.themes };
  }

  /**
   * Cycle to the next available theme.
   * @returns {string} The newly activated theme key.
   */
  cycleTheme() {
    const availableThemes = this.getAvailableThemes();
    const themeKeys = Object.keys(availableThemes);
    const currentIndex = themeKeys.indexOf(this.currentTheme);
    const nextIndex = (currentIndex + 1) % themeKeys.length;
    const nextTheme = themeKeys[nextIndex];
    this.setTheme(nextTheme);
    return nextTheme;
  }

  /**
   * Load the saved theme from localStorage.
   * @returns {string} The saved theme key or 'default'.
   */
  loadTheme() {
    try {
      const savedTheme = localStorage.getItem('slideViewer-theme');
      if (savedTheme && this.themes[savedTheme]) {
        return savedTheme;
      }
      // Handle legacy theme names
      if (savedTheme === 'light') {
        return 'default';
      }
      if (savedTheme === 'dark') {
        return 'default';
      }
    } catch (error) {
      console.log('Error loading theme from localStorage:', error);
    }

    // Default theme for all Starlight modes
    return 'default';
  }

  /**
   * Save the current theme to localStorage.
   * @returns {void}
   */
  saveTheme() {
    try {
      localStorage.setItem('slideViewer-theme', this.currentTheme);
    } catch (error) {
      console.log('Error saving theme to localStorage:', error);
    }
  }
}
