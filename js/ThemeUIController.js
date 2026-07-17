// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check
export class ThemeUIController {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {import('./ThemeManager.js').ThemeManager} */
    this.themeManager = slideViewer.themeManager;

    // Desktop elements.
    /** @type {HTMLElement | null} */
    this.themeBtn = document.getElementById('slide-theme-btn');
    /** @type {HTMLElement | null} */
    this.themeDropdown = document.getElementById('slide-theme-dropdown');
    /** @type {NodeListOf<HTMLElement>} */
    this.themeItems = /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.fb-slide__theme-item'));

    // Mobile elements.
    /** @type {HTMLElement | null} */
    this.cycleMobileBtn = document.getElementById('cycle-theme-mobile');
    /** @type {HTMLElement | null} */
    this.mobileThemeText = document.getElementById('mobile-theme-text');

    /** @type {boolean} */
    this.isDropdownOpen = false;

    this.bindEvents();
    this.updateUI();
  }

  /**
   * Bind all event listeners for theme selection UI.
   * @returns {void}
   */
  bindEvents() {
    // Desktop theme button click.
    this.themeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleDropdown();
    });

    // Desktop theme item clicks.
    this.themeItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const selectedTheme = /** @type {HTMLElement} */ (item).dataset.theme;
        this.setTheme(selectedTheme);
        this.hideDropdown();
      });
    });

    // Mobile theme cycle button.
    this.cycleMobileBtn?.addEventListener('click', () => {
      const nextTheme = this.themeManager.cycleTheme();
      this.updateUI();
    });

    // Close dropdown when clicking outside.
    document.addEventListener('click', (e) => {
      if (this.isDropdownOpen && !this.themeBtn?.contains(/** @type {Node} */ (e.target)) && !this.themeDropdown?.contains(/** @type {Node} */ (e.target))) {
        this.hideDropdown();
      }
    });

    // Listen for theme changes from other sources.
    document.addEventListener('theme-applied', () => {
      this.updateUI();
    });

    // Keyboard shortcut - T key to cycle themes.
    document.addEventListener('keydown', (e) => {
      if (!this.slideViewer.modal.classList.contains('hidden')) {
        // Only when slideshow is open.
        if (e.key === 't' || e.key === 'T') {
          // Don't trigger if user is typing in inputs.
          if (document.activeElement?.tagName === 'INPUT' ||
              document.activeElement?.tagName === 'SELECT' ||
              document.activeElement?.tagName === 'TEXTAREA') {
            return;
          }

          e.preventDefault();
          const nextTheme = this.themeManager.cycleTheme();
          this.updateUI();
        }
      }
    });
  }

  /**
   * Dispatch a theme-changed event for the given theme.
   * @param {string} theme - The theme key to set.
   * @returns {void}
   */
  setTheme(theme) {
    // Dispatch custom event that ThemeManager listens for.
    document.dispatchEvent(new CustomEvent('theme-changed', {
      detail: { theme }
    }));
  }

  /**
   * Toggle the dropdown open or closed.
   * @returns {void}
   */
  toggleDropdown() {
    if (this.isDropdownOpen) {
      this.hideDropdown();
    } else {
      this.showDropdown();
    }
  }

  /**
   * Show the theme dropdown menu.
   * @returns {void}
   */
  showDropdown() {
    this.themeDropdown?.classList.remove('hidden');
    this.themeBtn?.classList.add('active');
    this.isDropdownOpen = true;

    // Update dropdown to show only available themes.
    this.updateDropdownItems();

    // Set current theme as selected.
    const currentTheme = this.themeManager.getCurrentTheme();
    this.updateActiveTheme(currentTheme);
  }

  /**
   * Hide the theme dropdown menu.
   * @returns {void}
   */
  hideDropdown() {
    this.themeDropdown?.classList.add('hidden');
    this.themeBtn?.classList.remove('active');
    this.isDropdownOpen = false;
  }

  /**
   * Update all UI elements to reflect the current theme state.
   * @returns {void}
   */
  updateUI() {
    const currentTheme = this.themeManager.getCurrentTheme();
    const themes = this.themeManager.getAvailableThemes();

    // Update dropdown items visibility.
    this.updateDropdownItems();

    // Update desktop dropdown selection.
    this.updateActiveTheme(currentTheme);

    // Update mobile theme text.
    if (this.mobileThemeText) {
      const themeName = themes[currentTheme] || currentTheme;
      this.mobileThemeText.textContent = `Theme: ${themeName}`;
    }

    // Update button title for accessibility.
    if (this.themeBtn) {
      const themeName = themes[currentTheme] || currentTheme;
      this.themeBtn.title = `Theme: ${themeName} (Press T to cycle)`;
    }
  }

  /**
   * Update dropdown items visibility based on available themes.
   * @returns {void}
   */
  updateDropdownItems() {
    const availableThemes = this.themeManager.getAvailableThemes();

    // Show/hide theme items based on availability.
    this.themeItems.forEach(item => {
      const themeName = item.dataset.theme;
      if (availableThemes[themeName]) {
        item.style.display = '';
        item.classList.remove('disabled');
      } else {
        item.style.display = '';
        item.classList.add('disabled');
      }
    });
  }

  /**
   * Update the active (selected) theme highlight in the dropdown.
   * @param {string} currentTheme - The currently active theme key.
   * @returns {void}
   */
  updateActiveTheme(currentTheme) {
    // Remove active class from all theme items.
    this.themeItems.forEach(item => {
      item.classList.remove('active');
    });

    // Queries are scoped to the dropdown: a document-wide [data-theme]
    // lookup would match the site's <html data-theme="..."> element first.
    const dropdown = this.themeDropdown;
    if (!dropdown) return;

    // Add active class to current theme item.
    let activeItem = /** @type {HTMLElement | null} */ (dropdown.querySelector(`[data-theme="${currentTheme}"]`));

    // Handle theme substitution cases - if the actual theme isn't available,
    // check if we should highlight the disabled theme that maps to this one
    if (!activeItem || activeItem.classList.contains('disabled')) {
      const starlightTheme = this.themeManager.getStarlightTheme();

      // If current theme is github and starlight is light, highlight dark theme as active.
      if (currentTheme === 'github' && starlightTheme === 'light') {
        const darkItem = /** @type {HTMLElement | null} */ (dropdown.querySelector(`[data-theme="dark"]`));
        if (darkItem) {
          activeItem = darkItem;
        }
      }
      // If current theme is dracula and starlight is dark, highlight light theme as active.
      else if (currentTheme === 'dracula' && starlightTheme === 'dark') {
        const lightItem = /** @type {HTMLElement | null} */ (dropdown.querySelector(`[data-theme="light"]`));
        if (lightItem) {
          activeItem = lightItem;
        }
      }
    }

    if (activeItem) {
      activeItem.classList.add('active');
    }
  }
}
