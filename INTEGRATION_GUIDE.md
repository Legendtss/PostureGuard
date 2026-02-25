# Integration Guide - Existing Extensions

If you already have a PostureGuard extension with `popup.js`, follow this guide to add the blur overlay feature.

## Quick Integration (5 minutes)

### 1. Update manifest.json

Add/update these sections:

```json
{
  "manifest_version": 3,
  "name": "PostureGuard",
  "permissions": [
    "tabs",
    "scripting",
    "activeTab"
  ],
  "host_permissions": [
    "<all_urls>"
  ],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content.js"],
      "run_at": "document_start",
      "all_frames": false
    }
  ]
}
```

### 2. Create background.js

```javascript
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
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
    return true;
  }
});

console.log('[PostureGuard] Service worker initialized');
```

### 3. Create content.js

See `content.js` in main folder (full implementation provided).

### 4. Add Messaging Module to popup.js

Add this module BEFORE your existing posture detection code:

```javascript
// ═══════════════════════════════════════════════════════════════════════════
// Messaging Module - Add to TOP of popup.js
// ═══════════════════════════════════════════════════════════════════════════

const ContentScriptMessaging = {
  showOverlay: (title, subtitle, hint) => {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
          target: 'content',
          action: 'SHOW_OVERLAY',
          title: title || '⚠️ Fix Your Posture To Continue',
          subtitle: subtitle || 'Sit up straight to regain access',
          hint: hint || 'Good posture detected? Tab will unlock automatically'
        },
        (response) => {
          if (response?.success) {
            resolve(true);
          } else {
            console.warn('[PostureGuard] Failed to show overlay:', response?.error);
            resolve(false);
          }
        }
      );
    });
  },

  hideOverlay: () => {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
          target: 'content',
          action: 'HIDE_OVERLAY'
        },
        (response) => {
          if (response?.success) {
            resolve(true);
          } else {
            console.warn('[PostureGuard] Failed to hide overlay:', response?.error);
            resolve(false);
          }
        }
      );
    });
  }
};
```

### 5. Replace Alert Logic in triggerAlert()

**OLD CODE:**
```javascript
function triggerAlert(headOk, shoulderOk, forwardOk, verticalOk) {
  const issues = [];
  if (!headOk) issues.push('head tilt');
  if (!shoulderOk) issues.push('uneven shoulders');
  if (!forwardOk) issues.push('forward lean');
  if (!verticalOk) issues.push('hunched back');
  const msg = issues.length ? `Fix: ${issues.join(', ')}` : 'Sit up straight!';
  
  showToastMsg('🔔 ' + msg, '#ff3366');
  // ... existing notification code ...
}
```

**NEW CODE:**
```javascript
async function triggerAlert(headOk, shoulderOk, forwardOk, verticalOk) {
  const issues = [];
  if (!headOk) issues.push('head tilt');
  if (!shoulderOk) issues.push('uneven shoulders');
  if (!forwardOk) issues.push('forward lean');
  if (!verticalOk) issues.push('hunched back');

  const msg = issues.length ? `Fix: ${issues.join(', ')}` : 'Sit up straight!';

  // Show blur overlay
  await ContentScriptMessaging.showOverlay(
    '⚠️ Fix Your Posture',
    msg,
    'Sit straight to unlock'
  );

  // Optional: Keep toast notification
  showToastMsg('🔔 ' + msg, '#ff3366');

  // ... existing notification code ...
}
```

### 6. Add Overlay Removal in onPoseResults()

Find where you detect good posture:

**OLD CODE:**
```javascript
if (overallGood) {
  totalGoodFrames++;
  slouchStart = null;
  slouchDuration = 0;
  slouchBarFill.style.width = '0%';
  slouchBarFill.style.background = 'var(--accent)';
  slouchTimerLabel.textContent = '0s / 4s';
  updateBadge('good', '✓ Good Posture');
  setStatus('active', 'GOOD POSTURE');
}
```

**NEW CODE:**
```javascript
if (overallGood) {
  totalGoodFrames++;
  slouchStart = null;
  slouchDuration = 0;
  slouchBarFill.style.width = '0%';
  slouchBarFill.style.background = 'var(--accent)';
  slouchTimerLabel.textContent = '0s / 4s';
  updateBadge('good', '✓ Good Posture');
  setStatus('active', 'GOOD POSTURE');
  
  // Hide overlay when posture improves
  await ContentScriptMessaging.hideOverlay();
}
```

### 7. Update stopSession() to Hide Overlay

Add this to your `stopSession()` function:

```javascript
async function stopSession() {
  // ... existing code ...
  
  // Hide overlay if visible
  await ContentScriptMessaging.hideOverlay();
  
  // ... rest of stop logic ...
}
```

## Configuration

### Change Slouch Threshold

In `popup.js`, update:
```javascript
const SLOUCH_ALERT_THRESHOLD = 30000; // Change to desired milliseconds
```

Examples:
- 10 seconds: `10000`
- 20 seconds: `20000`
- 1 minute: `60000`

### Customize Overlay Message

In `content.js`, find `PostureOverlay.prototype.updateMessage`:

```javascript
overlayManager.updateMessage(
  title || '⚠️ Your Custom Title',
  subtitle || 'Your custom subtitle',
  hint || 'Your custom hint'
);
```

### Customize Overlay Appearance

Edit CSS in `content.js` (lines ~70-100):

```javascript
// Change blur amount
backdrop-filter: blur(12px); // Increase from 8px

// Change overlay darkness
background: rgba(10, 10, 15, 0.85); // Increase alpha from 0.7

// Change text color
color: #ff6b9d; // Change from #ff3366

// Change icon
this.textContent = '🔴'; // Change from ⚠️
```

## Testing Checklist

- [ ] Extension loads without errors
- [ ] Camera starts when "Start Monitoring" clicked
- [ ] Posture detection works (skeleton appears)
- [ ] Overlay appears after 30 seconds of slouching
- [ ] Overlay cannot be clicked through
- [ ] Good posture removes overlay
- [ ] Stopping session removes overlay
- [ ] Settings threshold works (change to 5s, test quickly)
- [ ] No page reload occurs
- [ ] Multiple tabs don't interfere

## Debugging Quick Tips

### Check if content script is loaded
Open DevTools on any tab (F12) and run:
```javascript
console.log('[PostureGuard] Content script loaded');
// If you see message, script is loaded
```

### Check messaging
In popup console:
```javascript
ContentScriptMessaging.checkOverlay().then(isVisible => {
  console.log('Overlay visible:', isVisible);
});
```

### View service worker logs
1. Go to chrome://extensions
2. Find PostureGuard
3. Click "background page" link
4. Check console for messages

## Migration from Notification to Overlay

| Feature | Before | After |
|---------|--------|-------|
| Alert Type | Browser notification | Tab blur overlay |
| User Input | Can dismiss | Cannot interact |
| Page Access | Unrestricted | Blocked |
| Visual | Notification popup | Full-screen blur |
| Smooth | No | Yes (500ms fade-in) |

## File Structure After Integration

```
your-extension-folder/
├── manifest.json (UPDATED)
├── background.js (NEW)
├── content.js (NEW)
├── popup.html
├── popup.js (UPDATED with messaging)
├── popup-styles.css
└── other-files...
```

## Common Integration Mistakes

❌ **Mistake 1:** Using `chrome.tabs.query()` in popup.js directly  
✅ **Fix:** Always use messaging module to route through service worker

❌ **Mistake 2:** Making overlay removal synchronous  
✅ **Fix:** Use `await ContentScriptMessaging.hideOverlay()`

❌ **Mistake 3:** Forgetting `return true` in service worker listener  
✅ **Fix:** Add `return true` to keep listener open for async responses

❌ **Mistake 4:** Not handling missing content script gracefully  
✅ **Fix:** Add error handlers in messaging functions

## Need More Help?

1. Check README.md for detailed documentation
2. Review content.js for overlay implementation
3. Review popup.js for messaging examples
4. Run: chrome://extensions/?errors to see extension errors

## Rollback (if needed)

If something breaks:

1. Go to chrome://extensions
2. Find PostureGuard
3. Click the toggle to disable
4. Remove the files you added
5. Reload extension
6. Test with original code

---

**Integration Version:** 1.0  
**Tested on:** Chrome 88+  
**Last Updated:** February 2026
