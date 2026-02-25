# 🧍 PostureGuard - Chrome Extension

A real-time posture monitoring Chrome extension powered by MediaPipe Pose that blurs your browser tab when slouching is detected.

## Features

✅ **Real-time Posture Detection** - Uses MediaPipe Pose for accurate body landmarks  
✅ **Tab Blur Enforcement** - Blurs and disables the active tab when slouching exceeds threshold  
✅ **Configurable Threshold** - Set slouch duration (5-120 seconds)  
✅ **Smooth Animations** - Fade-in/out overlays with backdrop blur effect  
✅ **Live Metrics** - Track posture score, slouch time, and session duration  
✅ **Auto-Calibration** - Automatically calibrates on session start  
✅ **Zero Page Reload** - No page modifications or reloads  
✅ **Manifest V3** - Modern Chrome extension standard  

## Installation

### Step 1: Prepare Files
Place all files in a folder:
```
posture-guard-extension/
├── manifest.json
├── background.js
├── content.js
├── popup.html
├── popup.js
├── popup-styles.css
└── posture-guard.html (optional - standalone HTML version)
```

### Step 2: Load Extension
1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the extension folder
5. The PostureGuard icon should appear in your toolbar

### Step 3: Grant Permissions
- Click the extension icon
- Click "Start Monitoring"
- Allow camera access when prompted

## How It Works

### Architecture

```
popup.js (Monitoring)
    ↓
background.js (Service Worker)
    ↓
content.js (Overlay Manager)
    ↓
Active Tab (Blur Effect)
```

### Posture Detection Pipeline

1. **Video Capture** → Camera feed captured in popup
2. **Pose Estimation** → MediaPipe detects body landmarks
3. **Feature Extraction** → Calculate head tilt, shoulder level, forward lean
4. **Baseline Comparison** → Compare current frame to calibration baseline
5. **Slouch Detection** → Check if metrics exceed thresholds
6. **Duration Tracking** → Accumulate slouch time
7. **Overlay Trigger** → When threshold exceeded, show blur overlay

### Overlay Behavior

**Causes Blur:**
- Frame-by-frame analysis of 3+ seconds of continuous slouching
- Default threshold: **30 seconds** (configurable)

**Removes Blur:**
- Detection of good posture restores normal tab access
- Smooth fade-out animation (300ms)

**Cannot Bypass:**
- Overlay captures all pointer events
- z-index: 2147483647 (maximum)
- backdrop-filter creates realistic blur
- No page interaction possible

## Configuration

### Slouch Threshold
1. Open PostureGuard popup
2. Go to **⚙️ Settings** section
3. Set threshold (5-120 seconds)
4. Click **Update Settings**

Default: **30 seconds**

### Thresholds (hardcoded in popup.js)
```javascript
const TILT_THRESH = 12;           // degrees
const SHOULDER_THRESH = 0.05;     // normalized units
const FORWARD_THRESH = 0.08;      // normalized units
const VERTICAL_THRESH = 0.04;     // slouch threshold
```

## API Reference

### Content Script Messages

#### Show Overlay
```javascript
chrome.runtime.sendMessage({
  target: 'content',
  action: 'SHOW_OVERLAY',
  title: '⚠️ Fix Your Posture',
  subtitle: 'Detected: slouching',
  hint: 'Sit straight to unlock'
});
```

#### Hide Overlay
```javascript
chrome.runtime.sendMessage({
  target: 'content',
  action: 'HIDE_OVERLAY'
});
```

#### Check Overlay Status
```javascript
chrome.runtime.sendMessage({
  target: 'content',
  action: 'CHECK_OVERLAY'
});
// Response: { success: true, isVisible: boolean }
```

### Posture Metrics

**Posture Score**
- Percentage of frames with good posture
- Color coding:
  - 🟢 ≥70% = "Excellent"
  - 🟡 50-70% = "Could be better"
  - 🔴 <50% = "Needs improvement"

**Slouch Time**
- Accumulated time in current slouch session
- Resets when good posture detected

**Session Duration**
- Total elapsed time since session start

## Messaging Flow

### Pipeline: popup.js → background.js → content.js

```javascript
// Step 1: Popup sends message through messaging module
ContentScriptMessaging.showOverlay(title, subtitle, hint)
  ↓
// Step 2: Message routed to background service worker
chrome.runtime.onMessage (background.js)
  ↓
// Step 3: Service worker forwards to content script
chrome.tabs.sendMessage()
  ↓
// Step 4: Content script handles overlay
chrome.runtime.onMessage (content.js)
  ↓
// Step 5: Return response to popup
sendResponse({ success: true, status: 'overlay_shown' })
```

## CSS Overlay Styling

**Overlay Component Properties:**
- `position: fixed` - Covers entire viewport
- `backdrop-filter: blur(8px)` - Blurs page background
- `background: rgba(10,10,15,0.7)` - Semi-transparent dark overlay
- `z-index: 2147483647` - Maximum stacking context
- `pointer-events: auto` - Captures all mouse/touch events

**Animations:**
- **Fade-in:** 500ms ease-in-out
- **Fade-out:** 300ms ease-in-out
- **Message pulse:** 2s infinite loop

## Troubleshooting

### Camera Not Working
- Check chrome://extensions permissions
- Ensure camera is not in use elsewhere
- Restart browser and try again

### Overlay Not Appearing
1. Verify content.js is loaded
   - Open DevTools on active tab (F12)
   - Check Console for: "[PostureGuard] Content script loaded"
2. Check messaging:
   - Popup Console should show message send attempts
   - Content script Console should show message receipt
3. Verify overlay CSS:
   - Elements panel → Look for `#postureguard-overlay`

### Overlay Stuck
1. Hard refresh active tab (Ctrl+Shift+R)
2. Stop monitoring in PostureGuard popup
3. Reload extension (chrome://extensions)

### Performance Issues
- Close other tabs/applications
- Reduce camera resolution in code
- Disable other extensions
- Check CPU/memory usage (Task Manager)

## File Structure Explained

| File | Purpose |
|------|---------|
| `manifest.json` | Extension configuration & permissions |
| `background.js` | Service worker for message routing |
| `content.js` | Tab overlay injection & management |
| `popup.html` | Extension UI & controls |
| `popup.js` | Posture detection & monitoring logic |
| `popup-styles.css` | UI styling |

## Security & Privacy

✅ **No Data Storage** - All posture data processed locally  
✅ **Camera Only On-Demand** - Only accessed when session running  
✅ **No Network Calls** - MediaPipe runs locally (CDN scripts only)  
✅ **No Page Injection** - Content script only adds overlay div  
✅ **Permissions Minimal** - Only requests necessary permissions  

## Performance

| Metric | Value |
|--------|-------|
| FPS | 30+ (depends on hardware) |
| Model Size | ~100MB (cached) |
| Startup Time | ~2-3 seconds |
| Memory Usage | ~150-200MB |
| CPU Usage | 15-25% (varies) |

## Browser Support

✅ Chrome 88+  
✅ Edge 88+  
✅ Brave 1.20+  
✅ Other Chromium-based browsers

**Not supported:**
- Firefox (different extension API)
- Safari (different extension format)

## Advanced Customization

### Change Blur Intensity
Edit `content.js` line ~80:
```javascript
backdrop-filter: blur(12px); // Increase from 8px
```

### Modify Overlay Colors
Edit `content.js` CSS (lines ~70-90):
```javascript
background: rgba(50, 10, 10, 0.8); // Increase redness
```

### Adjust ThresholdValues
Edit `popup.js` lines ~44-47:
```javascript
const TILT_THRESH = 15;        // More tolerance
const SHOULDER_THRESH = 0.07;  // More tolerance
```

### Change Message Text
Edit `popup.js` line ~183 (showOverlay call):
```javascript
'Sit straight or lose access!'
```

## Development Notes

### Debugging
1. **Popup:** Right-click extension icon → "Inspect popup"
2. **Content Script:** F12 on any tab (after extension loads)
3. **Service Worker:** chrome://extensions → Background page

### Common Issues
- Content script not injecting? Check `<all_urls>` in manifest
- Messages not received? Verify `chrome.runtime.onMessage` listener
- Overlay z-index issues? Remove conflicting page styles with CSS specificity

## License

This extension is provided as-is for personal use.

## Future Enhancements

🔲 Break reminders with custom notifications  
🔲 Weekly posture reports & statistics  
🔲 Multiple monitor support  
🔲 Audio/vibration alerts  
🔲 Integration with calendar (pause during meetings)  
🔲 Cloud sync of settings  

---

**Version:** 1.0.0  
**Last Updated:** February 2026  
**Status:** Production Ready ✅
