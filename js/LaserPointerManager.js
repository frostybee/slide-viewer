// Copyright (c) 2024-2026 frostybee. All rights reserved.
// @ts-check

/**
 * @typedef {{ x: number; y: number }} Point
 * @typedef {{ points: Point[]; timestamp: number; type: 'freehand' }} FreehandPath
 * @typedef {{ type: 'circle' | 'rectangle' | 'line'; startPoint: Point; endPoint: Point; timestamp: number }} ShapePath
 * @typedef {FreehandPath | ShapePath} DrawPath
 * @typedef {{ color: string; glowColor: string; thickness: number; glowThickness: number; duration: number; reverseFade: boolean; shape: string }} LaserSettings
 */

export class LaserPointerManager {
  /**
   * @param {import('./SlideViewer.js').SlideViewer} slideViewer
   */
  constructor(slideViewer) {
    /** @type {import('./SlideViewer.js').SlideViewer} */
    this.slideViewer = slideViewer;
    /** @type {boolean} */
    this.isActive = false;
    /** @type {HTMLCanvasElement | null} */
    this.canvas = null;
    /** @type {CanvasRenderingContext2D | null} */
    this.ctx = null;
    /** @type {DrawPath[]} */
    this.highlights = [];
    /** @type {FreehandPath | null} */
    this.currentPath = null;
    /** @type {boolean} */
    this.isDrawing = false;
    /** @type {Point | null} */
    this.lastPoint = null;
    /** @type {number | null} */
    this.animationFrame = null;

    // Shape drawing state.
    /** @type {Point | null} */
    this.shapeStartPoint = null;
    /** @type {ShapePath | null} */
    this.previewShape = null;

    // Customizable settings with localStorage support.
    /** @type {LaserSettings} */
    this.settings = this.loadSettings();

    /** @type {HTMLDivElement | null} */
    this.settingsModal = null;

    /** @type {((e: KeyboardEvent) => void) | null} */
    this.escapeHandler = null;

    /** @type {ReturnType<typeof setTimeout> | undefined} */
    this.resizeTimeout = undefined;

    this.init();
  }

  /**
   * Initialize the laser pointer by creating the canvas, settings modal, and binding events.
   * @returns {void}
   */
  init() {
    this.createCanvas();
    this.createSettingsModal();
    this.bindEvents();
  }

  /**
   * Load laser pointer settings from localStorage, merging with defaults.
   * @returns {LaserSettings}
   */
  loadSettings() {
    /** @type {LaserSettings} */
    const defaultSettings = {
      color: '#ff6b35',
      glowColor: '#ffaa44',
      thickness: 3,
      glowThickness: 6,
      duration: 1500, // Milliseconds.
      reverseFade: false,
      shape: 'freehand' // Freehand, circle, rectangle, line.
    };

    try {
      const saved = localStorage.getItem('laser-pointer-settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Merge with defaults to handle new settings added in updates.
        const settings = { ...defaultSettings, ...parsed };
        // Recalculate dependent values.
        settings.glowThickness = settings.thickness * 2;
        settings.glowColor = this.adjustColor(settings.color, 30);
        return settings;
      }
    } catch (error) {
      console.warn('Failed to load laser pointer settings from localStorage:', error);
    }

    return defaultSettings;
  }

  /**
   * Save current laser pointer settings to localStorage.
   * @returns {void}
   */
  saveSettings() {
    try {
      localStorage.setItem('laser-pointer-settings', JSON.stringify(this.settings));
    } catch (error) {
      console.warn('Failed to save laser pointer settings to localStorage:', error);
    }
  }

  /**
   * Create the laser pointer canvas and append it to the slide content wrapper.
   * @returns {void}
   */
  createCanvas() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'laser-pointer-canvas';

    this.ctx = this.canvas.getContext('2d');

    // Make sure we're adding to the slide content wrapper, not the main container.
    const slideContentWrapper = this.slideViewer.slideContent.parentElement;
    slideContentWrapper.appendChild(this.canvas);
  }

  /**
   * Create the settings modal with controls for shape, color, thickness, duration, and reverse fade.
   * @returns {void}
   */
  createSettingsModal() {
    this.settingsModal = document.createElement('div');
    this.settingsModal.className = 'laser-pointer-settings-modal';
    this.settingsModal.innerHTML = `
      <div class="laser-pointer-settings-content">
        <div class="laser-pointer-settings-header">
          <h3 class="laser-pointer-settings-title">🔴 Laser Pointer Settings</h3>
          <button class="laser-pointer-settings-close">✕</button>
        </div>

        <div class="laser-pointer-setting-group">
          <label class="laser-pointer-setting-label">Shape</label>
          <select class="laser-pointer-shape-select">
            <option value="freehand" ${this.settings.shape === 'freehand' ? 'selected' : ''}>✏️ Freehand</option>
            <option value="circle" ${this.settings.shape === 'circle' ? 'selected' : ''}>⭕ Circle</option>
            <option value="rectangle" ${this.settings.shape === 'rectangle' ? 'selected' : ''}>⬜ Rectangle</option>
            <option value="line" ${this.settings.shape === 'line' ? 'selected' : ''}>📏 Line</option>
          </select>
          <div class="laser-pointer-setting-description">Choose drawing tool</div>
        </div>

        <div class="laser-pointer-setting-group">
          <label class="laser-pointer-setting-label">Color</label>
          <input type="color" class="laser-pointer-color-picker" value="${this.settings.color}">
          <div class="laser-pointer-setting-description">Choose the laser pointer color</div>
        </div>

        <div class="laser-pointer-setting-group">
          <label class="laser-pointer-setting-label">Thickness</label>
          <input type="range" class="laser-pointer-slider laser-pointer-thickness-slider"
                 min="1" max="10" step="1" value="${this.settings.thickness}">
          <span class="laser-pointer-slider-value">${this.settings.thickness}px</span>
          <div class="laser-pointer-setting-description">Adjust the line thickness</div>
        </div>

        <div class="laser-pointer-setting-group">
          <label class="laser-pointer-setting-label">Fade Duration</label>
          <input type="range" class="laser-pointer-slider laser-pointer-duration-slider"
                 min="500" max="5000" step="100" value="${this.settings.duration}">
          <span class="laser-pointer-slider-value">${this.settings.duration / 1000}s</span>
          <div class="laser-pointer-setting-description">How long lines stay visible</div>
        </div>

        <div class="laser-pointer-setting-group">
          <label class="laser-pointer-setting-label">Reverse Fade</label>
          <label class="laser-pointer-toggle">
            <input type="checkbox" class="laser-pointer-reverse-fade" ${this.settings.reverseFade ? 'checked' : ''}>
            <span class="laser-pointer-toggle-slider"></span>
          </label>
          <div class="laser-pointer-setting-description">Lines undraw from end back to start</div>
        </div>

        <div class="laser-pointer-preview">
          <div>Preview:</div>
          <canvas class="laser-pointer-preview-canvas" width="200" height="60"></canvas>
        </div>
      </div>
    `;

    // Append to the slideshow modal to ensure proper z-index stacking.
    const slideshowModal = this.slideViewer.modal;
    if (slideshowModal) {
      slideshowModal.appendChild(this.settingsModal);
    } else {
      document.body.appendChild(this.settingsModal);
    }
    this.bindSettingsEvents();

    // Initialize preview.
    setTimeout(() => this.updatePreview(), 100);
  }

  /**
   * Bind event listeners for the settings modal controls.
   * @returns {void}
   */
  bindSettingsEvents() {
    const shapeSelect = /** @type {HTMLSelectElement} */ (this.settingsModal.querySelector('.laser-pointer-shape-select'));
    const colorPicker = /** @type {HTMLInputElement} */ (this.settingsModal.querySelector('.laser-pointer-color-picker'));
    const thicknessSlider = /** @type {HTMLInputElement} */ (this.settingsModal.querySelector('.laser-pointer-thickness-slider'));
    const durationSlider = /** @type {HTMLInputElement} */ (this.settingsModal.querySelector('.laser-pointer-duration-slider'));
    const reverseFadeToggle = /** @type {HTMLInputElement} */ (this.settingsModal.querySelector('.laser-pointer-reverse-fade'));
    const closeBtn = /** @type {HTMLButtonElement} */ (this.settingsModal.querySelector('.laser-pointer-settings-close'));

    // Shape selector.
    shapeSelect.addEventListener('change', (e) => {
      this.settings.shape = /** @type {HTMLSelectElement} */ (e.target).value;
      this.updatePreview();
      this.saveSettings();
    });

    // Color picker.
    colorPicker.addEventListener('change', (e) => {
      this.settings.color = /** @type {HTMLInputElement} */ (e.target).value;
      this.settings.glowColor = this.adjustColor(/** @type {HTMLInputElement} */ (e.target).value, 30);
      this.updatePreview();
      this.saveSettings();
    });

    // Thickness slider.
    thicknessSlider.addEventListener('input', (e) => {
      this.settings.thickness = parseInt(/** @type {HTMLInputElement} */ (e.target).value);
      this.settings.glowThickness = this.settings.thickness * 2;
      const valueSpan = thicknessSlider.nextElementSibling;
      valueSpan.textContent = `${this.settings.thickness}px`;
      this.updatePreview();
      this.saveSettings();
    });

    // Duration slider.
    durationSlider.addEventListener('input', (e) => {
      this.settings.duration = parseInt(/** @type {HTMLInputElement} */ (e.target).value);
      const valueSpan = durationSlider.nextElementSibling;
      valueSpan.textContent = `${this.settings.duration / 1000}s`;
      this.saveSettings();
    });

    // Reverse fade toggle.
    reverseFadeToggle.addEventListener('change', (e) => {
      this.settings.reverseFade = /** @type {HTMLInputElement} */ (e.target).checked;
      this.saveSettings();
    });

    // Close button.
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      this.closeSettingsModal();
    });

    // Close on outside click.
    this.settingsModal.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === this.settingsModal) {
        this.closeSettingsModal();
      }
    });

    // Prevent laser pointer drawing when interacting with settings.
    const settingsContent = this.settingsModal.querySelector('.laser-pointer-settings-content');
    settingsContent.addEventListener('click', (e) => {
      e.stopPropagation();
    });
    settingsContent.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });
    settingsContent.addEventListener('mousemove', (e) => {
      e.stopPropagation();
    });
  }

  /**
   * Update the preview canvas to show a sample of the current settings.
   * @returns {void}
   */
  updatePreview() {
    const previewCanvas = /** @type {HTMLCanvasElement | null} */ (this.settingsModal.querySelector('.laser-pointer-preview-canvas'));
    if (!previewCanvas) return;

    const ctx = previewCanvas.getContext('2d');
    ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);

    // Set canvas styles.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw preview based on selected shape.
    const centerX = previewCanvas.width / 2;
    const centerY = previewCanvas.height / 2;

    if (this.settings.shape === 'freehand') {
      // Draw a curved line for freehand.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.thickness;
      ctx.globalAlpha = 0.9;

      ctx.beginPath();
      ctx.moveTo(20, centerY);
      ctx.quadraticCurveTo(centerX, centerY - 15, centerX + 50, centerY);
      ctx.quadraticCurveTo(centerX + 100, centerY + 15, 180, centerY);
      ctx.stroke();

      // Add glow.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.glowThickness;
      ctx.globalAlpha = 0.4;

      ctx.beginPath();
      ctx.moveTo(20, centerY);
      ctx.quadraticCurveTo(centerX, centerY - 15, centerX + 50, centerY);
      ctx.quadraticCurveTo(centerX + 100, centerY + 15, 180, centerY);
      ctx.stroke();
    } else if (this.settings.shape === 'line') {
      // Draw a straight line.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.thickness;
      ctx.globalAlpha = 0.9;

      ctx.beginPath();
      ctx.moveTo(30, centerY - 10);
      ctx.lineTo(170, centerY + 10);
      ctx.stroke();

      // Add glow.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.glowThickness;
      ctx.globalAlpha = 0.4;

      ctx.beginPath();
      ctx.moveTo(30, centerY - 10);
      ctx.lineTo(170, centerY + 10);
      ctx.stroke();
    } else if (this.settings.shape === 'rectangle') {
      // Draw a rectangle.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.thickness;
      ctx.globalAlpha = 0.9;

      ctx.beginPath();
      ctx.rect(40, centerY - 15, 120, 30);
      ctx.stroke();

      // Add glow.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.glowThickness;
      ctx.globalAlpha = 0.4;

      ctx.beginPath();
      ctx.rect(40, centerY - 15, 120, 30);
      ctx.stroke();
    } else if (this.settings.shape === 'circle') {
      // Draw a circle.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.thickness;
      ctx.globalAlpha = 0.9;

      ctx.beginPath();
      ctx.arc(centerX, centerY, 20, 0, 2 * Math.PI);
      ctx.stroke();

      // Add glow.
      ctx.strokeStyle = this.settings.color;
      ctx.lineWidth = this.settings.glowThickness;
      ctx.globalAlpha = 0.4;

      ctx.beginPath();
      ctx.arc(centerX, centerY, 20, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }

  /**
   * Adjust a hex color's brightness by a percentage amount.
   * @param {string} hex - The hex color string (e.g. '#ff6b35').
   * @param {number} amount - The percentage to adjust brightness (positive = lighter).
   * @returns {string} The adjusted hex color string.
   */
  adjustColor(hex, amount) {
    // Convert hex to RGB, adjust brightness, return hex.
    const num = parseInt(hex.replace("#", ""), 16);
    const amt = Math.round(2.55 * amount);
    const R = (num >> 16) + amt;
    const G = (num >> 8 & 0x00FF) + amt;
    const B = (num & 0x0000FF) + amt;
    return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
      (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
      (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
  }

  /**
   * Open the settings modal and add an escape key handler.
   * @returns {void}
   */
  openSettingsModal() {
    this.settingsModal.classList.add('visible');

    // Add escape key handler.
    this.escapeHandler = (e) => {
      if (e.key === 'Escape' && this.settingsModal.classList.contains('visible')) {
        e.preventDefault();
        e.stopPropagation();
        this.closeSettingsModal();
      }
    };
    document.addEventListener('keydown', this.escapeHandler, true);
  }

  /**
   * Close the settings modal and remove the escape key handler.
   * @returns {void}
   */
  closeSettingsModal() {
    this.settingsModal.classList.remove('visible');

    // Remove escape key handler.
    if (this.escapeHandler) {
      document.removeEventListener('keydown', this.escapeHandler, true);
      this.escapeHandler = null;
    }
  }

  /**
   * Bind mouse and window events for drawing on the canvas.
   * @returns {void}
   */
  bindEvents() {
    // Use the content wrapper for mouse events to capture the entire area.
    const contentWrapper = this.slideViewer.slideContent.parentElement;

    // Click to start drawing.
    contentWrapper.addEventListener('mousedown', (e) => {
      if (!this.isActive || this.settingsModal.classList.contains('visible')) return;
      e.preventDefault();
      e.stopPropagation();
      this.startDrawing(e);
    });

    // Continue drawing while mouse is pressed and moving.
    contentWrapper.addEventListener('mousemove', (e) => {
      if (!this.isActive || !this.isDrawing || this.settingsModal.classList.contains('visible')) return;
      e.preventDefault();
      this.updateTrail(e);
    });

    // Stop drawing when mouse is released.
    contentWrapper.addEventListener('mouseup', (e) => {
      if (!this.isActive || this.settingsModal.classList.contains('visible')) return;
      e.preventDefault();
      this.stopDrawing();
    });

    // Stop drawing when mouse leaves the area.
    contentWrapper.addEventListener('mouseleave', () => {
      if (!this.isActive) return;
      this.stopDrawing();
    });

    // Prevent context menu when laser pointer is active.
    contentWrapper.addEventListener('contextmenu', (e) => {
      if (this.isActive) {
        e.preventDefault();
      }
    });

    // Handle window resize
    window.addEventListener('resize', () => {
      if (this.isActive) {
        // Debounce resize events
        clearTimeout(this.resizeTimeout);
        this.resizeTimeout = setTimeout(() => {
          this.resizeCanvas();
        }, 100);
      }
    });
  }

  /**
   * Toggle the laser pointer on or off.
   * @returns {void}
   */
  toggle() {
    this.isActive = !this.isActive;

    if (this.isActive) {
      this.activate();
    } else {
      this.deactivate();
    }
  }

  /**
   * Activate the laser pointer mode.
   * @returns {void}
   */
  activate() {
    this.canvas.classList.add('active');
    this.slideViewer.slideContent.parentElement.classList.add('laser-pointer-mode');
    this.resizeCanvas();

    // Update button states
    this.updateButtonStates(true);

    // Show visual indicator.
    this.showModeIndicator();
  }

  /**
   * Deactivate the laser pointer mode.
   * @returns {void}
   */
  deactivate() {
    this.canvas.classList.remove('active');
    this.slideViewer.slideContent.parentElement.classList.remove('laser-pointer-mode');
    this.isDrawing = false;
    this.lastPoint = null;

    // Update button states
    this.updateButtonStates(false);

    // Stop animation frame.
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }

    // Hide visual indicator.
    this.hideModeIndicator();
  }

  /**
   * Resize the canvas to match the slide content wrapper dimensions.
   * @returns {void}
   */
  resizeCanvas() {
    // Size the canvas to match the entire content wrapper, scaled by the
    // device pixel ratio so strokes stay crisp on HiDPI displays.
    const wrapperRect = this.slideViewer.slideContent.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    // Position canvas to cover the entire wrapper.
    this.canvas.style.left = '0px';
    this.canvas.style.top = '0px';
    this.canvas.style.width = `${wrapperRect.width}px`;
    this.canvas.style.height = `${wrapperRect.height}px`;
    this.canvas.width = Math.round(wrapperRect.width * dpr);
    this.canvas.height = Math.round(wrapperRect.height * dpr);

    // Drawing code works in CSS pixels; the transform maps to device pixels.
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.redrawHighlights();
  }

  /**
   * Clear the canvas and redraw all existing highlights and paths.
   * @returns {void}
   */
  redrawHighlights() {
    if (!this.ctx) return;

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Redraw all existing paths.
    this.highlights.forEach(path => {
      this.drawPath(path);
    });

    // Draw current path being drawn.
    if (this.currentPath && this.currentPath.points.length >= 2) {
      this.drawPath(this.currentPath);
    }
  }

  /**
   * Begin a new drawing stroke at the given mouse position.
   * @param {MouseEvent} e - The mousedown event.
   * @returns {void}
   */
  startDrawing(e) {
    this.isDrawing = true;
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    this.lastPoint = {x, y};

    if (this.settings.shape === 'freehand') {
      // Start a new continuous path for freehand drawing.
      this.currentPath = {
        points: [{x, y}],
        timestamp: Date.now(),
        type: 'freehand'
      };
    } else {
      // For shapes, store the start point.
      this.shapeStartPoint = {x, y};
      this.previewShape = {
        type: /** @type {'circle' | 'rectangle' | 'line'} */ (this.settings.shape),
        startPoint: {x, y},
        endPoint: {x, y},
        timestamp: Date.now()
      };
    }

    // Start continuous rendering if not already running.
    if (!this.animationFrame) {
      this.startContinuousRender();
    }
  }

  /**
   * Stop the current drawing stroke and finalize the path.
   * @returns {void}
   */
  stopDrawing() {
    this.isDrawing = false;
    this.lastPoint = null;

    if (this.settings.shape === 'freehand') {
      // Finish the current path and add it to highlights.
      if (this.currentPath && this.currentPath.points.length > 1) {
        this.highlights.push(this.currentPath);
      }
      this.currentPath = null;
    } else {
      // Finish the shape and add it to highlights.
      if (this.previewShape && this.shapeStartPoint) {
        this.highlights.push(this.previewShape);
      }
      this.previewShape = null;
      this.shapeStartPoint = null;
    }
  }

  /**
   * Update the drawing trail with a new mouse position.
   * @param {MouseEvent} e - The mousemove event.
   * @returns {void}
   */
  updateTrail(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (this.settings.shape === 'freehand') {
      // Check if mouse moved enough to add a new point (for performance).
      if (this.lastPoint) {
        const distance = Math.sqrt(
          Math.pow(x - this.lastPoint.x, 2) + Math.pow(y - this.lastPoint.y, 2)
        );
        if (distance < 3) return; // Skip if movement is too small.
      }

      // Add point to current continuous path.
      if (this.currentPath) {
        this.currentPath.points.push({x, y});
      }
    } else {
      // Update shape preview.
      if (this.previewShape && this.shapeStartPoint) {
        this.previewShape.endPoint = {x, y};
      }
    }

    this.lastPoint = {x, y};

    // Start continuous rendering if not already running.
    if (!this.animationFrame) {
      this.startContinuousRender();
    }
  }


  /**
   * Draw a path (freehand or shape) on the canvas.
   * @param {DrawPath} path - The path object to draw.
   * @returns {void}
   */
  drawPath(path) {
    // Handle different path types.
    if (path.type === 'freehand') {
      this.drawFreehandPath(/** @type {FreehandPath} */ (path));
    } else if (path.type === 'circle' || path.type === 'rectangle' || path.type === 'line') {
      this.drawShape(/** @type {ShapePath} */ (path));
    }
  }

  /**
   * Draw a freehand path with glow and fade effects.
   * @param {FreehandPath} path - The freehand path to draw.
   * @returns {void}
   */
  drawFreehandPath(path) {
    if (!path.points || path.points.length < 1) return;

    this.ctx.save();
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';

    // Calculate age-based alpha for fading effect.
    const age = Date.now() - path.timestamp;
    const fadeTime = this.settings.duration;

    let alpha = 1;
    let drawPoints = path.points;

    // Handle current drawing path (no aging effects).
    const isCurrentPath = (path === this.currentPath);

    if (!isCurrentPath && this.settings.reverseFade) {
      // Reverse disappear: undraw the path from end to start.
      const progress = Math.min(1, age / fadeTime);

      if (progress >= 1) return; // Completely disappeared.

      // Calculate how much of the path to draw (undraw from end to start).
      const drawRatio = 1 - progress;
      const totalLength = path.points.length - 1; // Number of segments.
      const targetLength = drawRatio * totalLength;

      // Get the whole points up to the target.
      const wholePoints = Math.floor(targetLength);
      const fraction = targetLength - wholePoints;

      if (wholePoints >= path.points.length - 1) {
        // Nothing consumed yet: draw the full path.
        drawPoints = path.points;
      } else {
        // Create a smooth transition by interpolating the last point.
        drawPoints = path.points.slice(0, wholePoints + 1);

        if (fraction > 0 && wholePoints + 1 < path.points.length) {
          // Interpolate between the last kept point and the next point.
          const lastPoint = path.points[wholePoints];
          const nextPoint = path.points[wholePoints + 1];

          const interpolatedPoint = {
            x: lastPoint.x + (nextPoint.x - lastPoint.x) * fraction,
            y: lastPoint.y + (nextPoint.y - lastPoint.y) * fraction
          };

          drawPoints[drawPoints.length - 1] = interpolatedPoint;
        }
      }

      // Keep full alpha - no fading.
      alpha = 1;
    } else if (!isCurrentPath) {
      // Normal fade for completed paths.
      alpha = Math.max(0, 1 - (age / fadeTime));
      if (alpha <= 0) return;
    }

    // Need at least 2 points to draw a line.
    if (drawPoints.length < 2) return;

    // Draw main laser line.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.thickness;
    this.ctx.globalAlpha = alpha * 0.9;

    this.ctx.beginPath();
    this.drawSmoothCurve(drawPoints);
    this.ctx.stroke();

    // Add glow effect.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.glowThickness;
    this.ctx.globalAlpha = alpha * 0.4;

    this.ctx.beginPath();
    this.drawSmoothCurve(drawPoints);
    this.ctx.stroke();

    // Add bright center line.
    this.ctx.strokeStyle = this.settings.glowColor;
    this.ctx.lineWidth = Math.max(1, this.settings.thickness / 3);
    this.ctx.globalAlpha = alpha;

    this.ctx.beginPath();
    this.drawSmoothCurve(drawPoints);
    this.ctx.stroke();

    this.ctx.restore();
  }

  /**
   * Draw a geometric shape (line, rectangle, or circle) with glow and fade effects.
   * @param {ShapePath} shape - The shape path to draw.
   * @returns {void}
   */
  drawShape(shape) {
    if (!shape.startPoint || !shape.endPoint) return;

    this.ctx.save();
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';

    // Calculate age-based alpha for fading effect.
    const age = Date.now() - shape.timestamp;
    const fadeTime = this.settings.duration;

    let alpha = 1;
    const isCurrentShape = (shape === this.previewShape);

    if (!isCurrentShape) {
      alpha = Math.max(0, 1 - (age / fadeTime));
      if (alpha <= 0) return;
    }

    const { startPoint, endPoint } = shape;

    // Draw shape based on type.
    if (shape.type === 'line') {
      this.drawLine(startPoint, endPoint, alpha);
    } else if (shape.type === 'rectangle') {
      this.drawRectangle(startPoint, endPoint, alpha);
    } else if (shape.type === 'circle') {
      this.drawCircle(startPoint, endPoint, alpha);
    }

    this.ctx.restore();
  }

  /**
   * Draw a line between two points with glow effect.
   * @param {Point} start - The start point.
   * @param {Point} end - The end point.
   * @param {number} alpha - The opacity (0-1).
   * @returns {void}
   */
  drawLine(start, end, alpha) {
    // Draw main laser line.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.thickness;
    this.ctx.globalAlpha = alpha * 0.9;

    this.ctx.beginPath();
    this.ctx.moveTo(start.x, start.y);
    this.ctx.lineTo(end.x, end.y);
    this.ctx.stroke();

    // Add glow effect.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.glowThickness;
    this.ctx.globalAlpha = alpha * 0.4;

    this.ctx.beginPath();
    this.ctx.moveTo(start.x, start.y);
    this.ctx.lineTo(end.x, end.y);
    this.ctx.stroke();

    // Add bright center line.
    this.ctx.strokeStyle = this.settings.glowColor;
    this.ctx.lineWidth = Math.max(1, this.settings.thickness / 3);
    this.ctx.globalAlpha = alpha;

    this.ctx.beginPath();
    this.ctx.moveTo(start.x, start.y);
    this.ctx.lineTo(end.x, end.y);
    this.ctx.stroke();
  }

  /**
   * Draw a rectangle between two corner points with glow effect.
   * @param {Point} start - The start corner point.
   * @param {Point} end - The opposite corner point.
   * @param {number} alpha - The opacity (0-1).
   * @returns {void}
   */
  drawRectangle(start, end, alpha) {
    const width = end.x - start.x;
    const height = end.y - start.y;

    // Draw main laser line.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.thickness;
    this.ctx.globalAlpha = alpha * 0.9;

    this.ctx.beginPath();
    this.ctx.rect(start.x, start.y, width, height);
    this.ctx.stroke();

    // Add glow effect.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.glowThickness;
    this.ctx.globalAlpha = alpha * 0.4;

    this.ctx.beginPath();
    this.ctx.rect(start.x, start.y, width, height);
    this.ctx.stroke();

    // Add bright center line.
    this.ctx.strokeStyle = this.settings.glowColor;
    this.ctx.lineWidth = Math.max(1, this.settings.thickness / 3);
    this.ctx.globalAlpha = alpha;

    this.ctx.beginPath();
    this.ctx.rect(start.x, start.y, width, height);
    this.ctx.stroke();
  }

  /**
   * Draw a circle from a center point to a radius defined by the end point, with glow effect.
   * @param {Point} start - The center point.
   * @param {Point} end - A point on the circle's edge (defines radius).
   * @param {number} alpha - The opacity (0-1).
   * @returns {void}
   */
  drawCircle(start, end, alpha) {
    const radius = Math.sqrt(
      Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2)
    );

    // Draw main laser line.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.thickness;
    this.ctx.globalAlpha = alpha * 0.9;

    this.ctx.beginPath();
    this.ctx.arc(start.x, start.y, radius, 0, 2 * Math.PI);
    this.ctx.stroke();

    // Add glow effect.
    this.ctx.strokeStyle = this.settings.color;
    this.ctx.lineWidth = this.settings.glowThickness;
    this.ctx.globalAlpha = alpha * 0.4;

    this.ctx.beginPath();
    this.ctx.arc(start.x, start.y, radius, 0, 2 * Math.PI);
    this.ctx.stroke();

    // Add bright center line.
    this.ctx.strokeStyle = this.settings.glowColor;
    this.ctx.lineWidth = Math.max(1, this.settings.thickness / 3);
    this.ctx.globalAlpha = alpha;

    this.ctx.beginPath();
    this.ctx.arc(start.x, start.y, radius, 0, 2 * Math.PI);
    this.ctx.stroke();
  }

  /**
   * Draw a smooth curve through an array of points using quadratic Bezier curves.
   * @param {Point[]} points - The array of points to draw through.
   * @returns {void}
   */
  drawSmoothCurve(points) {
    if (points.length < 2) return;

    this.ctx.moveTo(points[0].x, points[0].y);

    for (let i = 1; i < points.length - 1; i++) {
      const currentPoint = points[i];
      const nextPoint = points[i + 1];
      const controlX = (currentPoint.x + nextPoint.x) / 2;
      const controlY = (currentPoint.y + nextPoint.y) / 2;

      this.ctx.quadraticCurveTo(currentPoint.x, currentPoint.y, controlX, controlY);
    }

    if (points.length > 1) {
      const lastPoint = points[points.length - 1];
      this.ctx.lineTo(lastPoint.x, lastPoint.y);
    }
  }

  /**
   * Start the continuous render loop using requestAnimationFrame.
   * @returns {void}
   */
  startContinuousRender() {
    const render = () => {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      const currentTime = Date.now();

      // Filter out old paths and draw remaining ones. Both fade modes are
      // fully invisible at `duration`, so keeping paths longer only keeps
      // the animation loop running for nothing.
      this.highlights = this.highlights.filter(path => {
        const age = currentTime - path.timestamp;
        if (age > this.settings.duration) return false;
        return true;
      });

      // Draw all completed paths.
      this.highlights.forEach(path => {
        this.drawPath(path);
      });

      // Draw current path being drawn (freehand).
      if (this.currentPath && this.currentPath.points.length >= 2) {
        this.drawPath(this.currentPath);
      }

      // Draw current shape preview.
      if (this.previewShape) {
        this.drawPath(this.previewShape);
      }

      // Continue animation if there are highlights or if drawing is active.
      if (this.highlights.length > 0 || this.isDrawing || this.currentPath || this.previewShape) {
        this.animationFrame = requestAnimationFrame(render);
      } else {
        this.animationFrame = null;
      }
    };

    this.animationFrame = requestAnimationFrame(render);
  }

  /**
   * Clear all highlights from the canvas.
   * @returns {void}
   */
  clearHighlights() {
    this.highlights = [];
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  /**
   * Show the "Laser Pointer Active" mode indicator overlay.
   * @returns {void}
   */
  showModeIndicator() {
    let indicator = document.getElementById('laser-pointer-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.id = 'laser-pointer-indicator';
      indicator.innerHTML = '🔴 Laser Pointer Active<br><small>Press S for settings</small>';

      // Append to the slideshow modal to ensure proper theme inheritance.
      const slideshowModal = this.slideViewer.modal;
      if (slideshowModal) {
        slideshowModal.appendChild(indicator);
      } else {
        document.body.appendChild(indicator);
      }

      // Add click handler for settings.
      indicator.addEventListener('click', () => {
        this.openSettingsModal();
      });
    }
    indicator.classList.add('visible');
  }

  /**
   * Hide the laser pointer mode indicator overlay.
   * @returns {void}
   */
  hideModeIndicator() {
    const indicator = document.getElementById('laser-pointer-indicator');
    if (indicator) {
      indicator.classList.remove('visible');
    }
  }

  /**
   * Called when the slide changes to clear highlights and resize canvas.
   * @returns {void}
   */
  // Called when slide changes.
  onSlideChange() {
    this.clearHighlights();
    this.stopDrawing();
    if (this.isActive) {
      // Small delay to ensure slide content has updated.
      setTimeout(() => {
        this.resizeCanvas();
      }, 200);
    }
  }

  /**
   * Update button visual states for laser pointer toggle.
   * @param {boolean} isActive - Whether the laser pointer is currently active.
   * @returns {void}
   */
  // Update button visual states
  updateButtonStates(isActive) {
    const laserPointerBtn = this.slideViewer.laserPointerBtn;
    const laserPointerBtnMobile = this.slideViewer.laserPointerBtnMobile;

    if (laserPointerBtn) {
      if (isActive) {
        laserPointerBtn.classList.add('active');
        laserPointerBtn.setAttribute('aria-pressed', 'true');
        laserPointerBtn.title = 'Laser pointer active (L) - Click to deactivate';
      } else {
        laserPointerBtn.classList.remove('active');
        laserPointerBtn.setAttribute('aria-pressed', 'false');
        laserPointerBtn.title = 'Laser pointer (L)';
      }
    }

    if (laserPointerBtnMobile) {
      if (isActive) {
        laserPointerBtnMobile.classList.add('active');
        laserPointerBtnMobile.setAttribute('aria-pressed', 'true');
      } else {
        laserPointerBtnMobile.classList.remove('active');
        laserPointerBtnMobile.setAttribute('aria-pressed', 'false');
      }
    }
  }
}
