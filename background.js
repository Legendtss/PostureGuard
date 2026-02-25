// ═══════════════════════════════════════════════════════════════════════════════
// POSTUREGUARD - Service Worker (Background)
// Manages communication between popup and active tabs
// ═══════════════════════════════════════════════════════════════════════════════

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // Forward messages from popup to content scripts
  if (request.target === 'content') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length > 0) {
        chrome.tabs.sendMessage(tabs[0].id, request, (response) => {
          sendResponse(response || { success: false, error: 'No response' });
        }).catch((error) => {
          console.error('[PostureGuard] Tab messaging error:', error);
          sendResponse({ success: false, error: error.message });
        });
      } else {
        sendResponse({ success: false, error: 'No active tab' });
      }
    });
    return true; // Keep listener open for async response
  }
});

console.log('[PostureGuard] Service worker initialized');
