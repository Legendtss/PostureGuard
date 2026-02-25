// ═══════════════════════════════════════════════════════════════════════════════
// POSTUREGUARD - Popup Script
// Main monitoring logic with content script messaging
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Configuration ───────────────────────────────────────────────────────────
const CONFIG = {
  SLOUCH_THRESHOLD: 30000, // 30 seconds in ms
  ALERT_COOLDOWN: 8000, // ms
  MODEL_URL: 'https://cdn.jsdelivr.net/npm/@mediapipe/pose/',
};

// ─── State ──────────────────────────────────────────────────────────────────
let pose = null;
let camera = null;
let isRunning = false;
let isCalibrated = false;
let baseline = null;
let slouchStart = null;
let lastAlertTime = 0;
let sessionStart = null;
let sessionInterval = null;
let frameCount = 0;
let lastFpsTime = Date.now();
let totalGoodFrames = 0;
let totalFrames = 0;
let overlayActive = false;

// ─── DOM References ─────────────────────────────────────────────────────────
const videoEl = document.getElementById('videoElement');
const canvasEl = document.getElementById('canvasElement');
const ctx = canvasEl.getContext('2d');
const cameraPlaceholder = document.getElementById('cameraPlaceholder');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const sessionTimeEl = document.getElementById('sessionTime');
const postureScoreEl = document.getElementById('postureScore');
const slouchTimeEl = document.getElementById('slouchTime');
const statusIndicator = document.getElementById('statusIndicator');
const statusLabel = document.getElementById('statusLabel');
const slouchThresholdInput = document.getElementById('slouchThreshold');
const updateSettingsBtn = document.getElementById('updateSettingsBtn');

// ═══════════════════════════════════════════════════════════════════════════════
// Content Script Messaging Module
// ═══════════════════════════════════════════════════════════════════════════════

const ContentScriptMessaging = {
  /**
   * Show blur overlay on the active tab
   */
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
            overlayActive = true;
            resolve(true);
          } else {
            console.warn('[PostureGuard] Failed to show overlay:', response?.error);
            resolve(false);
          }
        }
      );
    });
  },

  /**
   * Hide blur overlay from the active tab
   */
  hideOverlay: () => {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
          target: 'content',
          action: 'HIDE_OVERLAY'
        },
        (response) => {
          if (response?.success) {
            overlayActive = false;
            resolve(true);
          } else {
            console.warn('[PostureGuard] Failed to hide overlay:', response?.error);
            resolve(false);
          }
        }
      );
    });
  },

  /**
   * Check if overlay is currently visible
   */
  checkOverlay: () => {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
          target: 'content',
          action: 'CHECK_OVERLAY'
        },
        (response) => {
          resolve(response?.isVisible || false);
        }
      );
    });
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// Posture Monitoring Functions
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Initialize MediaPipe Pose
 */
function initPose() {
  if (pose) return;

  pose = new Pose({
    locateFile: (file) => CONFIG.MODEL_URL + file
  });

  pose.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    enableSegmentation: false,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
  });

  pose.onResults(onPoseResults);
}

/**
 * Extract posture features from landmarks
 */
function extractFeatures(landmarks) {
  const nose = landmarks[0];
  const leftEar = landmarks[7];
  const rightEar = landmarks[8];
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];

  const earMidX = (leftEar.x + rightEar.x) / 2;
  const earMidY = (leftEar.y + rightEar.y) / 2;
  const shoulderMidX = (leftShoulder.x + rightShoulder.x) / 2;
  const shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;

  // Head tilt angle
  const earDx = leftEar.x - rightEar.x;
  const earDy = leftEar.y - rightEar.y;
  const headTiltAngle = Math.atan2(earDy, earDx) * 180 / Math.PI;

  // Shoulder level diff
  const shoulderDiff = Math.abs(leftShoulder.y - rightShoulder.y);

  // Forward lean
  const forwardLean = nose.x - shoulderMidX;

  // Head-to-shoulder vertical ratio (slouch drops this)
  const headShoulderVertical = shoulderMidY - earMidY;

  return { headTiltAngle, shoulderDiff, forwardLean, headShoulderVertical };
}

/**
 * Handle pose detection results
 */
async function onPoseResults(results) {
  ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

  if (!results.poseLandmarks) return;

  // Draw skeleton and landmarks
  drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, {
    color: 'rgba(0,255,136,0.3)',
    lineWidth: 2
  });

  drawLandmarks(ctx, results.poseLandmarks, {
    color: '#00ff88',
    fillColor: 'rgba(0,255,136,0.2)',
    radius: 4
  });

  if (!isCalibrated) {
    // Auto-calibrate after first detection
    baseline = extractFeatures(results.poseLandmarks);
    isCalibrated = true;
    return;
  }

  totalFrames++;

  // Compare to baseline
  const feat = extractFeatures(results.poseLandmarks);
  const headTiltDelta = Math.abs(feat.headTiltAngle - baseline.headTiltAngle);
  const shoulderDelta = Math.abs(feat.shoulderDiff - baseline.shoulderDiff);
  const forwardDelta = Math.abs(feat.forwardLean - baseline.forwardLean);
  const verticalDelta = baseline.headShoulderVertical - feat.headShoulderVertical;

  const TILT_THRESH = 12;
  const SHOULDER_THRESH = 0.05;
  const FORWARD_THRESH = 0.08;
  const VERTICAL_THRESH = 0.04;

  const headOk = headTiltDelta < TILT_THRESH;
  const shoulderOk = shoulderDelta < SHOULDER_THRESH;
  const forwardOk = forwardDelta < FORWARD_THRESH;
  const verticalOk = verticalDelta < VERTICAL_THRESH;

  const overallGood = headOk && shoulderOk && forwardOk && verticalOk;

  if (overallGood) {
    totalGoodFrames++;
    slouchStart = null;

    // Hide overlay if active
    if (overlayActive) {
      await ContentScriptMessaging.hideOverlay();
    }
  } else {
    setStatus('warning', 'SLOUCHING');

    // Track slouch duration
    if (!slouchStart) {
      slouchStart = Date.now();
    }

    const slouchDuration = Date.now() - slouchStart;
    slouchTimeEl.textContent = Math.ceil(slouchDuration / 1000) + 's';

    // Show overlay after threshold
    if (
      slouchDuration >= CONFIG.SLOUCH_THRESHOLD &&
      Date.now() - lastAlertTime > CONFIG.ALERT_COOLDOWN
    ) {
      lastAlertTime = Date.now();

      const issues = [];
      if (!headOk) issues.push('head tilt');
      if (!shoulderOk) issues.push('uneven shoulders');
      if (!forwardOk) issues.push('forward lean');
      if (!verticalOk) issues.push('hunched back');

      const issueList = issues.length ? issues.join(', ') : 'slouching';

      await ContentScriptMessaging.showOverlay(
        '⚠️ Fix Your Posture',
        `Detected: ${issueList}`,
        'Sit straight to unlock'
      );
    }
  }

  // Update score
  const score = totalFrames > 0 ? Math.round((totalGoodFrames / totalFrames) * 100) : 0;
  postureScoreEl.textContent = score + '%';
  postureScoreEl.className = 'metric-value ' + (score >= 70 ? 'good' : score >= 50 ? 'warn' : 'bad');

  // Update status
  if (overallGood) {
    setStatus('active', 'GOOD POSTURE');
    slouchTimeEl.textContent = '0s';
  }
}

/**
 * Start monitoring session
 */
async function startSession() {
  try {
    startBtn.disabled = true;

    if (!pose) initPose();

    // Load MediaPipe scripts if needed
    if (typeof Pose === 'undefined') {
      await loadMediaPipeScripts();
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false
    });

    videoEl.srcObject = stream;
    videoEl.style.display = 'block';
    canvasEl.style.display = 'block';
    cameraPlaceholder.style.display = 'none';

    videoEl.onloadedmetadata = () => {
      canvasEl.width = videoEl.videoWidth;
      canvasEl.height = videoEl.videoHeight;
    };

    await videoEl.play();

    camera = new Camera(videoEl, {
      onFrame: async () => {
        if (isRunning && pose) {
          await pose.send({ image: videoEl });
        }
      },
      width: 640,
      height: 480
    });

    await camera.start();

    isRunning = true;
    setStatus('active', 'LIVE');

    stopBtn.disabled = false;

    // Session timer
    sessionStart = Date.now();
    sessionInterval = setInterval(updateSessionTime, 1000);

    // Initial calibration
    setTimeout(() => {
      isCalibrated = true;
    }, 2000);

  } catch (err) {
    console.error('[PostureGuard] Start error:', err);
    alert('Camera access denied: ' + err.message);
    startBtn.disabled = false;
  }
}

/**
 * Stop monitoring session
 */
async function stopSession() {
  isRunning = false;
  isCalibrated = false;
  baseline = null;

  if (camera) {
    camera.stop();
    camera = null;
  }

  if (videoEl.srcObject) {
    videoEl.srcObject.getTracks().forEach(t => t.stop());
    videoEl.srcObject = null;
  }

  videoEl.style.display = 'none';
  canvasEl.style.display = 'none';
  cameraPlaceholder.style.display = 'flex';
  ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

  clearInterval(sessionInterval);
  setStatus('', 'OFFLINE');

  startBtn.disabled = false;
  stopBtn.disabled = true;

  // Hide overlay if visible
  await ContentScriptMessaging.hideOverlay();

  // Reset metrics
  sessionTimeEl.textContent = '00:00';
  postureScoreEl.textContent = '--';
  slouchTimeEl.textContent = '0s';
}

/**
 * Update session time display
 */
function updateSessionTime() {
  if (!sessionStart) return;
  const elapsed = Math.floor((Date.now() - sessionStart) / 1000);
  const m = Math.floor(elapsed / 60)
    .toString()
    .padStart(2, '0');
  const s = (elapsed % 60).toString().padStart(2, '0');
  sessionTimeEl.textContent = `${m}:${s}`;
}

/**
 * Update status indicator
 */
function setStatus(type, label) {
  statusIndicator.className = `status-indicator ${type}`;
  statusLabel.textContent = label;
}

/**
 * Load MediaPipe scripts
 */
async function loadMediaPipeScripts() {
  const scripts = [
    'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js',
    'https://cdn.jsdelivr.net/npm/@mediapipe/control_utils/control_utils.js',
    'https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils/drawing_utils.js',
    'https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js'
  ];

  return Promise.all(
    scripts.map(
      src =>
        new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = src;
          script.crossOrigin = 'anonymous';
          script.onload = resolve;
          script.onerror = reject;
          document.head.appendChild(script);
        })
    )
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// Event Listeners
// ═══════════════════════════════════════════════════════════════════════════════

startBtn.addEventListener('click', startSession);
stopBtn.addEventListener('click', stopSession);

updateSettingsBtn.addEventListener('click', () => {
  const threshold = parseInt(slouchThresholdInput.value, 10);
  if (threshold >= 5 && threshold <= 120) {
    CONFIG.SLOUCH_THRESHOLD = threshold * 1000;
    alert(`✅ Slouch threshold set to ${threshold} seconds`);
  } else {
    alert('⚠️ Please enter a value between 5 and 120 seconds');
  }
});

slouchThresholdInput.addEventListener('change', () => {
  const value = parseInt(slouchThresholdInput.value, 10);
  if (value < 5) slouchThresholdInput.value = 5;
  if (value > 120) slouchThresholdInput.value = 120;
});

// ═══════════════════════════════════════════════════════════════════════════════
// Initialize on Load
// ═══════════════════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', async () => {
  console.log('[PostureGuard Popup] Initialized');
  await loadMediaPipeScripts();
});

console.log('[PostureGuard Popup] Script loaded');
