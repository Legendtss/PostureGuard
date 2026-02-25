// ═══════════════════════════════════════════════════════════════════════════════
// POSTUREGUARD - Content Script (Overlay Manager)
// Injects and controls a full-screen blur overlay that blocks user interaction
// ═══════════════════════════════════════════════════════════════════════════════

class PostureOverlay {
  constructor() {
    this.overlay = null;
    this.isActive = false;
    this.fadeInDuration = 500; // ms
    this.fadeOutDuration = 300; // ms
  }

  /**
   * Inject the overlay into the page
   */
  inject() {
    if (this.isActive || this.overlay) return;

    // Create overlay container
    this.overlay = document.createElement('div');
    this.overlay.id = 'postureguard-overlay';
    this.overlay.setAttribute('role', 'alertdialog');
    this.overlay.setAttribute('aria-live', 'polite');

    // Inject CSS
    this.injectStyles();

    // Set initial state (invisible)
    this.overlay.style.opacity = '0';
    this.overlay.style.pointerEvents = 'none';

    // Add to document
    document.documentElement.appendChild(this.overlay);

    // Trigger reflow to ensure animation works
    void this.overlay.offsetHeight;

    // Fade in
    this.fade('in');
    this.isActive = true;
  }

  /**
   * Remove the overlay from the page
   */
  remove() {
    if (!this.isActive || !this.overlay) return;

    this.fade('out').then(() => {
      if (this.overlay && this.overlay.parentElement) {
        this.overlay.parentElement.removeChild(this.overlay);
      }
      this.overlay = null;
      this.isActive = false;
    });
  }

  /**
   * Fade animation controller
   */
  fade(direction) {
    return new Promise((resolve) => {
      if (!this.overlay) {
        resolve();
        return;
      }

      const duration = direction === 'in' ? this.fadeInDuration : this.fadeOutDuration;
      const targetOpacity = direction === 'in' ? '1' : '0';
      const targetPointerEvents = direction === 'in' ? 'auto' : 'none';

      this.overlay.style.transition = `opacity ${duration}ms ease-in-out`;
      this.overlay.style.opacity = targetOpacity;
      this.overlay.style.pointerEvents = targetPointerEvents;

      setTimeout(resolve, duration);
    });
  }

  /**
   * Inject CSS styles into the page
   */
  injectStyles() {
    if (document.getElementById('postureguard-styles')) return;

    const style = document.createElement('style');
    style.id = 'postureguard-styles';
    style.textContent = `
      #postureguard-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 2147483647;
        backdrop-filter: blur(8px);
        background: rgba(10, 10, 15, 0.7);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        opacity: 0;
        transition: opacity 500ms ease-in-out;
      }

      #postureguard-overlay.active {
        opacity: 1;
        pointer-events: auto;
      }

      .postureguard-message {
        text-align: center;
        color: #ff3366;
        font-size: 28px;
        font-weight: 700;
        letter-spacing: -0.5px;
        line-height: 1.4;
        max-width: 420px;
        animation: slideDown 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
      }

      .postureguard-submessage {
        font-size: 14px;
        color: #999ba8;
        margin-top: 16px;
        animation: fadeInDelayed 0.8s ease-in-out 0.2s both;
      }

      .postureguard-hint {
        font-size: 12px;
        color: #666680;
        margin-top: 28px;
        font-family: 'Space Mono', monospace;
        animation: fadeInDelayed 1s ease-in-out 0.4s both;
      }

      @keyframes slideDown {
        from {
          opacity: 0;
          transform: translateY(-20px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @keyframes fadeInDelayed {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }

      @keyframes pulse {
        0%, 100% {
          opacity: 1;
        }
        50% {
          opacity: 0.6;
        }
      }

      .postureguard-icon {
        font-size: 64px;
        margin-bottom: 12px;
        animation: pulse 2s ease-in-out infinite;
      }
    `;

    document.head.appendChild(style);
  }

  /**
   * Update overlay message dynamically
   */
  updateMessage(title, subtitle = '', hint = '') {
    if (!this.overlay) return;

    // Clear existing content
    this.overlay.innerHTML = '';

    // Create icon
    const icon = document.createElement('div');
    icon.className = 'postureguard-icon';
    icon.textContent = '⚠️';
    this.overlay.appendChild(icon);

    // Create main message
    const message = document.createElement('div');
    message.className = 'postureguard-message';
    message.innerHTML = title;
    this.overlay.appendChild(message);

    // Create subtitle if provided
    if (subtitle) {
      const submessage = document.createElement('div');
      submessage.className = 'postureguard-submessage';
      submessage.textContent = subtitle;
      this.overlay.appendChild(submessage);
    }

    // Create hint if provided
    if (hint) {
      const hintEl = document.createElement('div');
      hintEl.className = 'postureguard-hint';
      hintEl.textContent = hint;
      this.overlay.appendChild(hintEl);
    }
  }

  /**
   * Check if overlay is currently visible
   */
  isVisible() {
    return this.isActive && this.overlay !== null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Global Overlay Instance
// ═══════════════════════════════════════════════════════════════════════════════

const overlayManager = new PostureOverlay();

// ═══════════════════════════════════════════════════════════════════════════════
// Chrome Runtime Message Listener
// ═══════════════════════════════════════════════════════════════════════════════

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  try {
    if (request.action === 'SHOW_OVERLAY') {
      const { title, subtitle, hint } = request;

      overlayManager.updateMessage(
        title || '⚠️ Fix Your Posture To Continue',
        subtitle || 'Sit up straight to regain access',
        hint || 'Good posture detected? Tab will unlock automatically'
      );

      overlayManager.inject();
      sendResponse({ success: true, status: 'overlay_shown' });
    }
    else if (request.action === 'HIDE_OVERLAY') {
      overlayManager.remove();
      sendResponse({ success: true, status: 'overlay_hidden' });
    }
    else if (request.action === 'CHECK_OVERLAY') {
      sendResponse({ 
        success: true, 
        isVisible: overlayManager.isVisible() 
      });
    }
    else {
      sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('[PostureGuard Content Script Error]', error);
    sendResponse({ success: false, error: error.message });
  }
});

console.log('[PostureGuard] Content script loaded and ready');
