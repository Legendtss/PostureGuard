# QuickStart Guide - PostureGuard Chrome Extension

## 📦 Files Created

```
posture-guard-extension/
├── 📋 manifest.json           ← Extension configuration (Manifest V3)
├── 🔧 background.js           ← Service worker (message routing)
├── 🎯 content.js              ← Content script (overlay manager)
├── 🎨 popup.html              ← Extension UI
├── 📜 popup.js                ← Monitoring logic + messaging
├── 🎭 popup-styles.css        ← UI styling
├── 📄 posture-guard.html      ← Standalone HTML version (optional)
├── 📖 README.md               ← Full documentation
├── 🔗 INTEGRATION_GUIDE.md    ← For existing extensions
└── ⚡ QUICKSTART.md           ← This file
```

## 🚀 5-Minute Setup

### 1️⃣ Load Extension
```
1. Open Chrome → chrome://extensions/
2. Enable "Developer mode" (top right)
3. Click "Load unpacked"
4. Select the folder with all files above
5. See PostureGuard icon in toolbar ✅
```

### 2️⃣ Start Monitoring
```
1. Click PostureGuard icon
2. Allow camera access when prompted
3. Click "▶ Start Monitoring"
4. Sit up straight for calibration (2 seconds)
5. Watch skeleton appear in video feed ✅
```

### 3️⃣ Test Slouch Detection
```
1. Slouch for 30 seconds
2. Screen will blur with warning message
3. Sit up straight
4. Blur disappears automatically ✅
```

## ⚙️ Configuration (Optional)

### Change Slouch Time Threshold

In popup, go to **⚙️ Settings**:
- Default: 30 seconds
- Min: 5 seconds
- Max: 120 seconds

Or edit `popup.js` line 44:
```javascript
SLOUCH_THRESHOLD: 30000, // Change this (in milliseconds)
```

### Change Blur Intensity

Edit `content.js` line 82:
```javascript
backdrop-filter: blur(8px); // Increase for more blur (12px, 16px, etc)
```

### Change Overlay Message

Edit `content.js` line 195:
```javascript
'Your custom message here'
```

## 🎯 Key Features

| Feature | How It Works |
|---------|-------------|
| **Posture Detection** | Real-time pose estimation via MediaPipe |
| **Tab Blur** | Full-screen overlay with backdrop blur effect |
| **Cannot Bypass** | `pointer-events: auto` blocks all clicks |
| **Auto-Unlock** | Disappears when good posture detected |
| **Zero Reload** | No page modification or refresh |
| **Live Score** | Shows posture percentage in real-time |

## 📊 Understanding the UI

### Popup Window

```
┌─────────────────────────────────────┐
│ 🧍 PostureGuard        ● INACTIVE  │  ← Status
├─────────────────────────────────────┤
│  ▌ VIDEO FEED (with skeleton)     │  ← Camera + skeleton overlay
│                                     │
├─────────────────────────────────────┤
│ ⚡ SESSION STATUS                   │
│    00:23 (elapsed)                  │
│  Posture: 87%  |  Slouch: 0s      │  ← Metrics
├─────────────────────────────────────┤
│ [▶ Start] [■ Stop]                 │  ← Controls
├─────────────────────────────────────┤
│ ⚙️ SETTINGS                         │
│  Threshold: 30 ↑ [Update]         │  ← Configuration
├─────────────────────────────────────┤
│ v1.0.0 • MediaPipe Pose           │  ← Footer
└─────────────────────────────────────┘
```

### Overlay on Slouch

```
┌─────────────────────────────────────┐
│  [Blurred page content]             │
│                                     │
│    ⚠️                               │
│  ⚠️ FIX YOUR POSTURE               │
│  Detected: slouching                │
│  Sit straight to unlock             │
│                                     │
│  [Cannot click on page]             │
└─────────────────────────────────────┘
```

## 🔍 How Messaging Works

```
popup.js                              active tab
    │                                    │
    │─── Message ──→ background.js      │
    │                    │               │
    │                    └──→ content.js │
    │                           │        │
    │                           └──→ Overlay injects
    │                                    │
    │←─── Response ────────────────────  │
```

**Message Flow:**
1. Popup detects slouching
2. Calls `ContentScriptMessaging.showOverlay()`
3. Message sent to service worker
4. Service worker routes to content script
5. Content script injects blur overlay
6. Response confirms injection ✅

## 📛 Permissions Explained

| Permission | Why | Used For |
|-----------|-----|----------|
| `tabs` | Get active tab | Tab messaging |
| `scripting` | Run scripts | Content injection |
| `activeTab` | Access current tab | Overlay targeting |
| `<all_urls>` | Run on all sites | Universal monitoring |

## 🐛 Troubleshooting

### Problem: Camera won't start
```
✅ Solution:
- Check chrome://extensions → PostureGuard → Permissions
- Ensure camera not used by other app
- Try different camera if available
- Restart Chrome
```

### Problem: Overlay doesn't appear
```
✅ Solution:
- Check DevTools (F12) → Console
- Look for "[PostureGuard] Content script loaded"
- If missing, reload extension
- Try a different tab
```

### Problem: Overlay stuck/won't close
```
✅ Solution:
- Refresh page (Ctrl+R or Cmd+R)
- Click "Stop" in popup
- Close and reopen tab
- Reload extension
```

### Problem: Overlay goes away when moving mouse
```
✅ Solution:
This is CORRECT behavior!
Overlay should never disappear before good posture.
Check posture detection is working in popup.
```

## 📈 Metrics Explained

**Posture Score**
- % of frames with good posture
- Updates in real-time
- 🟢 70%+ = Excellent
- 🟡 50-70% = Could be better
- 🔴 <50% = Needs improvement

**Slouch Time**
- How long you've been slouching (current session)
- Resets when you sit up
- Triggers overlay at threshold

**Session Duration**
- Total time monitoring
- Continues until you click Stop

## 🔧 Developer Info

### Customize Detection Thresholds

Edit `popup.js` lines 405-412:
```javascript
const TILT_THRESH = 12;        // Head tilt degrees
const SHOULDER_THRESH = 0.05;  // Shoulder level difference
const FORWARD_THRESH = 0.08;   // Forward lean amount
const VERTICAL_THRESH = 0.04;  // Slouch/hunch amount
```

Lower values = stricter detection  
Higher values = more lenient

### Access Console Logs

**Popup:** Right-click icon → "Inspect popup"  
**Content:** F12 on any tab  
**Service Worker:** chrome://extensions → Background page  

Search logs for `[PostureGuard]` prefix.

## 📱 Browser Support

| Browser | Status | Notes |
|---------|--------|-------|
| Chrome | ✅ Fully | Tested 88+ |
| Edge | ✅ Fully | Chromium-based |
| Brave | ✅ Fully | Chromium-based |
| Opera | ✅ Works | Should work fine |
| Firefox | ❌ No | Different API |
| Safari | ❌ No | Different format |

## ⚡ Performance Tips

To improve performance:

1. **Reduce detection sensitivity**
   - Increase thresholds values
   - Fewer false positives

2. **Close other apps**
   - Free up CPU/GPU resources
   - Better pose detection

3. **Good lighting**
   - Improves skeleton accuracy
   - Reduces detection errors

4. **Optimal distance**
   - Sit 50-100cm from webcam
   - Keep upper body visible

## 🎓 Learning Resources

- [MediaPipe Pose Docs](https://google.github.io/mediapipe/solutions/pose.html)
- [Chrome Extension Docs](https://developer.chrome.com/docs/extensions/)
- [Manifest V3 Guide](https://developer.chrome.com/docs/extensions/mv3/)

## 📞 Support

**If something doesn't work:**

1. Check console logs (F12)
2. Look for error messages with `[PostureGuard]`
3. Check README.md troubleshooting section
4. Verify all 7 files are in extension folder
5. Try reloading extension (chrome://extensions)

## 🎉 Next Steps

```
✅ Files are ready to load
  → Go to chrome://extensions/
  
✅ Extension is installed
  → Click icon and start monitoring
  
✅ Testing slouch detection
  → Wait 30 seconds while slouching
  → See blur overlay appear
  
✅ Good posture removes overlay
  → Sit up straight
  → Watch overlay fade away
  
✅ Done! You're monitoring posture 🧍
```

---

**Quick Start Version:** 1.0  
**Setup Time:** ~5 minutes  
**Status:** Ready to Use ✅  
**Last Updated:** February 2026

**Questions?** See README.md for detailed documentation
**Integrating to existing extension?** See INTEGRATION_GUIDE.md
