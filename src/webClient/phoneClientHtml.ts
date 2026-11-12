/**
 * Single-file self-contained Mobile Web Client served by the iPad's embedded HTTP server.
 * Includes:
 * - Automatic & manual Fullscreen API management + 100dvh viewport lock
 * - Front-camera Selfie capture over plain local HTTP (`capture="user"`)
 * - Client-side Canvas Avatar Simplification (center crop + cartoon posterization + circular badge)
 * - Real-time WebSocket client with auto-reconnect and 60fps live drawing canvas mirror
 */

export const PHONE_CLIENT_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="theme-color" content="#0F172A" />
  <title>Pictionary Party — Player Controller</title>
  <style>
    :root {
      --bg: #0F172A;
      --card: #1E293B;
      --card-border: #334155;
      --accent: #6366F1;
      --accent-bright: #818CF8;
      --success: #10B981;
      --warning: #F59E0B;
      --danger: #EF4444;
      --text: #F8FAFC;
      --muted: #94A3B8;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      -webkit-user-select: none;
    }
    html, body {
      width: 100%;
      height: 100%;
      height: var(--vh, 100dvh);
      overflow: hidden;
      overscroll-behavior: none;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    input {
      user-select: text;
      -webkit-user-select: text;
    }
    #app {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: var(--vh, 100dvh);
      max-width: 600px;
      margin: 0 auto;
      position: relative;
    }
    @media (orientation: landscape) {
      #app {
        max-width: 780px;
      }
    }
    /* Gameplay Landscape Mode (Native Landscape Viewport) */
    body.landscape-mode:not(.css-rotated-landscape) #app {
      width: var(--vw, 100dvw);
      height: var(--vh, 100dvh);
      max-width: none;
      margin: 0;
      padding-top: env(safe-area-inset-top, 0px);
      padding-right: env(safe-area-inset-right, 0px);
      padding-bottom: env(safe-area-inset-bottom, 0px);
      padding-left: env(safe-area-inset-left, 0px);
    }
    /* Gameplay Landscape Mode Fallback when OS Viewport Remains Portrait (iOS Safari / Portrait Lock) */
    body.landscape-mode.css-rotated-landscape #app {
      position: fixed;
      top: 50%;
      left: 50%;
      width: var(--vh, 100dvh);
      height: var(--vw, 100dvw);
      max-width: none;
      margin: 0;
      transform: translate(-50%, -50%) rotate(90deg);
      transform-origin: center center;
      padding-top: env(safe-area-inset-right, 0px);
      padding-right: env(safe-area-inset-bottom, 0px);
      padding-bottom: env(safe-area-inset-left, 0px);
      padding-left: env(safe-area-inset-top, 0px);
    }
    body.landscape-mode.css-rotated-landscape.landscape-flipped #app {
      transform: translate(-50%, -50%) rotate(-90deg);
      padding-top: env(safe-area-inset-left, 0px);
      padding-right: env(safe-area-inset-top, 0px);
      padding-bottom: env(safe-area-inset-right, 0px);
      padding-left: env(safe-area-inset-bottom, 0px);
    }
    /* Top Header */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      background: rgba(30, 41, 59, 0.95);
      border-bottom: 1px solid var(--card-border);
      flex-shrink: 0;
      z-index: 10;
    }
    body.landscape-mode .topbar {
      padding: 4px 12px;
    }
    body.landscape-mode .brand {
      font-size: 13px;
    }
    body.landscape-mode .fs-btn {
      padding: 4px 8px;
      font-size: 11px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 800;
      font-size: 15px;
      letter-spacing: -0.3px;
    }
    .status-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--warning);
      box-shadow: 0 0 8px var(--warning);
    }
    .status-dot.connected {
      background: var(--success);
      box-shadow: 0 0 8px var(--success);
    }
    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .fs-btn {
      background: #334155;
      color: var(--text);
      border: 1px solid #475569;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .fs-btn:active {
      transform: scale(0.96);
    }
    /* Screens */
    .screen {
      display: none;
      flex: 1;
      flex-direction: column;
      overflow-y: auto;
      padding: 14px;
      gap: 12px;
    }
    .screen.active {
      display: flex;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--card-border);
      border-radius: 16px;
      padding: 16px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.25);
    }
    .title {
      font-size: 20px;
      font-weight: 800;
      text-align: center;
      margin-bottom: 4px;
    }
    .subtitle {
      font-size: 13px;
      color: var(--muted);
      text-align: center;
      margin-bottom: 12px;
    }
    /* Avatar Join Builder */
    .avatar-preview-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      margin: 6px 0 12px;
    }
    .avatar-circle {
      width: 112px;
      height: 112px;
      border-radius: 50%;
      border: 4px solid var(--accent-bright);
      background: #0F172A;
      object-fit: cover;
      box-shadow: 0 6px 20px rgba(99, 102, 241, 0.35);
    }
    .btn-row {
      display: flex;
      gap: 8px;
      width: 100%;
      justify-content: center;
      flex-wrap: wrap;
    }
    .btn {
      background: var(--accent);
      color: white;
      border: none;
      border-radius: 12px;
      padding: 12px 16px;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: transform 0.1s, opacity 0.15s;
    }
    .btn:active {
      transform: scale(0.97);
    }
    .btn.secondary {
      background: #334155;
      border: 1px solid #475569;
      font-size: 13px;
      padding: 9px 13px;
    }
    .btn.success {
      background: var(--success);
      width: 100%;
      padding: 14px;
      font-size: 17px;
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
    }
    .preset-row {
      display: flex;
      gap: 6px;
      justify-content: center;
      flex-wrap: wrap;
      margin-top: 4px;
    }
    .preset-chip {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 2px solid #475569;
      background: #0F172A;
      font-size: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .field-label {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: var(--muted);
      margin-bottom: 6px;
      display: block;
    }
    .text-input {
      width: 100%;
      background: #0F172A;
      border: 2px solid #475569;
      border-radius: 12px;
      padding: 12px 14px;
      color: white;
      font-size: 17px;
      font-weight: 700;
      outline: none;
      margin-bottom: 12px;
    }
    .text-input:focus {
      border-color: var(--accent-bright);
    }
    /* Player Grid in Lobby / Scoreboard */
    .player-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
      gap: 8px;
    }
    .player-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #0F172A;
      border: 1px solid #334155;
      padding: 8px 10px;
      border-radius: 12px;
    }
    .player-pill img {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid var(--accent);
      flex-shrink: 0;
    }
    .player-pill-info {
      overflow: hidden;
    }
    .player-pill-name {
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .player-pill-score {
      font-size: 11px;
      color: var(--warning);
      font-weight: 700;
    }
    /* Active Drawing Screen (Horizontal Landscape Split) */
    #screen-drawing {
      flex-direction: row;
      align-items: stretch;
      padding: 8px 12px;
      gap: 10px;
      overflow: hidden;
    }
    .drawing-sidebar {
      width: clamp(185px, 28%, 245px);
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 8px;
      min-height: 0;
    }
    .drawing-hud {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      background: var(--card);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      padding: 7px 10px;
      flex-shrink: 0;
    }
    .drawer-badge {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      flex: 1;
    }
    .drawer-badge img {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 2px solid var(--warning);
      flex-shrink: 0;
      object-fit: cover;
    }
    .drawer-meta {
      min-width: 0;
      overflow: hidden;
    }
    .drawer-label {
      font-size: 9px;
      color: var(--muted);
      font-weight: 800;
      letter-spacing: 0.4px;
    }
    .drawer-name {
      font-size: 13px;
      font-weight: 800;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .timer-pill {
      background: #0F172A;
      border: 2px solid var(--accent-bright);
      border-radius: 999px;
      padding: 3px 9px;
      font-size: 15px;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }
    .timer-pill.urgent {
      border-color: var(--danger);
      color: var(--danger);
      animation: pulse 0.8s infinite;
    }
    .hint-bar {
      flex: 1;
      min-height: 0;
      background: #0F172A;
      border: 1px solid #334155;
      border-radius: 12px;
      padding: 8px 10px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      overflow: hidden;
    }
    .hint-category {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--accent-bright);
      letter-spacing: 0.5px;
    }
    .hint-blanks {
      font-size: 16px;
      font-weight: 900;
      letter-spacing: 1.2px;
      line-height: 1.35;
      font-family: monospace;
      color: #FDE047;
      word-break: break-word;
    }
    .canvas-stage {
      flex: 1;
      min-width: 0;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .canvas-container {
      background: #FFFFFF;
      border-radius: 14px;
      border: 3px solid #334155;
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 24px rgba(0,0,0,0.3), inset 0 2px 8px rgba(0,0,0,0.08);
    }
    #live-canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
    .shout-banner {
      background: linear-gradient(135deg, #4F46E5, #7C3AED);
      border-radius: 11px;
      padding: 8px 10px;
      text-align: center;
      font-weight: 800;
      font-size: 12px;
      line-height: 1.25;
      flex-shrink: 0;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.35);
    }
    .shout-banner.is-drawer {
      background: linear-gradient(135deg, #D97706, #EA580C);
    }
    /* Intermission & Game Over in Landscape Mode */
    body.landscape-mode #screen-intermission {
      flex-direction: row;
      align-items: stretch;
      padding: 10px 12px;
      gap: 12px;
      overflow: hidden;
    }
    body.landscape-mode #screen-intermission .intermission-box {
      flex: 1.1;
      padding: 12px 16px;
      gap: 6px;
    }
    body.landscape-mode #screen-intermission #intermission-drawer-avatar {
      width: 68px !important;
      height: 68px !important;
    }
    body.landscape-mode #screen-intermission #intermission-headline {
      font-size: 20px !important;
      margin-bottom: 0;
    }
    body.landscape-mode #screen-intermission #intermission-subtext {
      margin-bottom: 2px;
      font-size: 13px !important;
    }
    body.landscape-mode #screen-intermission .countdown-giant {
      font-size: 42px;
    }
    body.landscape-mode #screen-intermission .intermission-standings-card {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      padding: 12px;
    }
    body.landscape-mode #screen-gameover {
      padding: 10px 12px;
      overflow-y: auto;
    }
    body.landscape-mode #screen-gameover .card {
      padding: 12px 16px;
    }
    body.landscape-mode #celebration-overlay {
      padding: 12px 20px;
    }
    body.landscape-mode #celebration-overlay #celeb-avatar {
      width: 68px !important;
      height: 68px !important;
      margin-bottom: 6px !important;
    }
    /* Intermission Alert */
    .intermission-box {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 14px;
      padding: 20px;
      border-radius: 18px;
      background: var(--card);
      border: 2px solid var(--card-border);
    }
    .intermission-box.you-are-up {
      background: linear-gradient(160deg, #065F46, #047857);
      border-color: #34D399;
    }
    .countdown-giant {
      font-size: 56px;
      font-weight: 900;
      color: #FDE047;
      line-height: 1;
    }
    /* Celebration Toast Overlay */
    #celebration-overlay {
      position: absolute;
      inset: 0;
      background: rgba(15, 23, 42, 0.88);
      backdrop-filter: blur(4px);
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 24px;
      text-align: center;
    }
    #celebration-overlay.show {
      display: flex;
      animation: popIn 0.25s ease-out;
    }
    @keyframes popIn {
      from { transform: scale(0.85); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    @keyframes pulse {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.06); }
    }
  </style>
</head>
<body>
  <div id="app">
    <!-- Top Header -->
    <div class="topbar">
      <div class="brand">
        <div id="conn-dot" class="status-dot"></div>
        <span>🎨 Pictionary Party</span>
      </div>
      <div class="topbar-actions">
        <span id="my-score-badge" style="font-size:13px;font-weight:800;color:#FDE047;display:none;">0 pts</span>
        <button id="flip-rot-btn" class="fs-btn" type="button" style="display:none;" title="Flip landscape direction">🔄 Flip</button>
        <button id="fs-toggle-btn" class="fs-btn" type="button">⛶ Fullscreen</button>
      </div>
    </div>

    <!-- SCREEN 1: JOIN / PROFILE SETUP -->
    <div id="screen-join" class="screen active">
      <div class="card">
        <div class="title">Join the Party!</div>
        <div class="subtitle">Take a quick selfie for your simplified game avatar & enter your name</div>

        <div class="avatar-preview-wrap">
          <img id="avatar-preview" class="avatar-circle" alt="Your Avatar" />
          <input id="selfie-input" type="file" accept="image/*" capture="user" style="display:none;" />
          <div class="btn-row">
            <button id="take-selfie-btn" class="btn" type="button">📸 Take Selfie</button>
            <button id="toggle-style-btn" class="btn secondary" type="button">✨ Cartoon Filter: ON</button>
          </div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">Or pick a quick doodle avatar:</div>
          <div class="preset-row" id="preset-avatars"></div>
        </div>

        <label class="field-label" for="player-name-input">Your Player Name</label>
        <input id="player-name-input" class="text-input" type="text" maxlength="18" placeholder="Enter your name..." autocomplete="nickname" />

        <button id="join-game-btn" class="btn success" type="button">🚀 Join Game & Go Fullscreen</button>
        <button id="watch-shared-btn" class="btn secondary" type="button" style="width:100%;margin-top:8px;">🛋️ Watch as Shared Guesser Screen (No Sign-Up)</button>
      </div>
    </div>

    <!-- SCREEN 2: LOBBY WAITING ROOM -->
    <div id="screen-lobby" class="screen">
      <div class="card" style="text-align:center;">
        <div id="lobby-shared-icon" style="font-size:42px;margin-bottom:6px;display:none;">🛋️</div>
        <img id="lobby-my-avatar" class="avatar-circle" style="width:84px;height:84px;margin-bottom:8px;" alt="Me" />
        <div id="lobby-my-name" class="title">Player</div>
        <div id="lobby-my-subtitle" class="subtitle" style="margin-bottom:8px;">You're connected! Waiting for the host on the iPad to start...</div>
        <button id="edit-profile-btn" class="btn secondary" type="button">✏️ Edit Name / Retake Selfie</button>
      </div>

      <div class="card" style="flex:1;">
        <div class="field-label">Players in Lobby (<span id="lobby-count">0</span>)</div>
        <div id="lobby-player-list" class="player-list"></div>
      </div>
    </div>

    <!-- SCREEN 3: 10-SECOND INTERMISSION -->
    <div id="screen-intermission" class="screen">
      <div id="intermission-card" class="intermission-box">
        <div id="intermission-round-badge" style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#CBD5E1;">Round 1</div>
        <img id="intermission-drawer-avatar" class="avatar-circle" style="width:96px;height:96px;" alt="Next Drawer" />
        <div id="intermission-headline" class="title" style="font-size:24px;">Get Ready!</div>
        <div id="intermission-subtext" class="subtitle" style="color:#E2E8F0;font-size:14px;">Next turn starts in...</div>
        <div id="intermission-timer" class="countdown-giant">10</div>
      </div>

      <div class="card intermission-standings-card">
        <div class="field-label">Current Standings</div>
        <div id="intermission-scoreboard" class="player-list"></div>
      </div>
    </div>

    <!-- SCREEN 4: ACTIVE DRAWING TURN (LIVE MIRROR) -->
    <div id="screen-drawing" class="screen">
      <div class="drawing-sidebar">
        <div class="drawing-hud">
          <div class="drawer-badge">
            <img id="drawing-drawer-avatar" src="" alt="Drawer" />
            <div class="drawer-meta">
              <div class="drawer-label">DRAWING NOW</div>
              <div id="drawing-drawer-name" class="drawer-name">Player</div>
            </div>
          </div>
          <div id="drawing-timer" class="timer-pill">60s</div>
        </div>

        <div class="hint-bar">
          <div id="drawing-category" class="hint-category">CATEGORY</div>
          <div id="drawing-hint" class="hint-blanks">_ _ _ _ _</div>
        </div>

        <div id="drawing-bottom-banner" class="shout-banner">
          🗣️ SHOUT OUT YOUR GUESS TO THE DRAWER!
        </div>
      </div>

      <div class="canvas-stage" id="canvas-stage">
        <div class="canvas-container" id="canvas-wrap">
          <canvas id="live-canvas"></canvas>
        </div>
      </div>
    </div>

    <!-- SCREEN 5: GAME OVER PODIUM -->
    <div id="screen-gameover" class="screen">
      <div class="card" style="text-align:center;">
        <div style="font-size:36px;">🏆</div>
        <div class="title" style="font-size:24px;">Game Over!</div>
        <div id="gameover-winner-text" class="subtitle" style="font-size:15px;color:#FDE047;font-weight:700;">Winner!</div>
        <div id="gameover-scoreboard" class="player-list" style="margin-top:12px;"></div>
      </div>
    </div>

    <!-- CELEBRATION OVERLAY -->
    <div id="celebration-overlay">
      <div style="font-size:44px;margin-bottom:8px;">🎉</div>
      <img id="celeb-avatar" class="avatar-circle" style="width:88px;height:88px;border-color:#10B981;margin-bottom:10px;" alt="Winner" />
      <div id="celeb-title" style="font-size:22px;font-weight:900;color:#34D399;">Player Got It!</div>
      <div id="celeb-word" style="font-size:26px;font-weight:900;color:#FDE047;margin:8px 0;">WORD</div>
      <div style="font-size:14px;color:#CBD5E1;font-weight:700;">+100 pts Guesser • +50 pts Drawer</div>
      <div style="font-size:12px;color:#94A3B8;margin-top:12px;">Next word incoming on the iPad...</div>
    </div>
  </div>

  <script>
    (function() {
      // ======================================================================
      // 1. FULLSCREEN & LANDSCAPE ORIENTATION CONTROLLER
      // ======================================================================
      var fsBtn = document.getElementById('fs-toggle-btn');
      var flipBtn = document.getElementById('flip-rot-btn');
      var currentScreenId = 'screen-join';
      var landscapeFlipped = localStorage.getItem('pictionary_landscape_flipped') === '1';

      function isLandscapeScreen(screenId) {
        return (
          screenId === 'screen-intermission' ||
          screenId === 'screen-drawing' ||
          screenId === 'screen-gameover'
        );
      }

      function tryLockLandscapeOrientation() {
        try {
          if (screen.orientation && typeof screen.orientation.lock === 'function') {
            var lockPromise = screen.orientation.lock('landscape');
            if (lockPromise && typeof lockPromise.catch === 'function') {
              lockPromise.catch(function(){});
            }
          }
        } catch (e) {}
      }

      function tryUnlockOrientation() {
        try {
          if (screen.orientation && typeof screen.orientation.unlock === 'function') {
            screen.orientation.unlock();
          }
        } catch (e) {}
      }

      function syncOrientationLock() {
        if (isLandscapeScreen(currentScreenId)) {
          tryLockLandscapeOrientation();
        } else {
          tryUnlockOrientation();
        }
      }

      function updateViewportMetrics() {
        var vw = window.innerWidth || document.documentElement.clientWidth || 360;
        var vh = window.innerHeight || document.documentElement.clientHeight || 640;
        document.documentElement.style.setProperty('--vw', vw + 'px');
        document.documentElement.style.setProperty('--vh', vh + 'px');

        var wantLandscape = isLandscapeScreen(currentScreenId);
        var isPortraitViewport = vh > vw;
        var useCssRotate = wantLandscape && isPortraitViewport;

        document.body.classList.toggle('landscape-mode', wantLandscape);
        document.body.classList.toggle('css-rotated-landscape', useCssRotate);
        document.body.classList.toggle('landscape-flipped', useCssRotate && landscapeFlipped);

        if (flipBtn) {
          flipBtn.style.display = useCssRotate ? 'inline-flex' : 'none';
        }

        if (currentScreenId === 'screen-drawing') {
          resizeCanvas();
        }
      }

      if (flipBtn) {
        flipBtn.addEventListener('click', function() {
          landscapeFlipped = !landscapeFlipped;
          localStorage.setItem('pictionary_landscape_flipped', landscapeFlipped ? '1' : '0');
          updateViewportMetrics();
        });
      }

      function isFullscreenActive() {
        return !!(
          document.fullscreenElement ||
          document.webkitFullscreenElement ||
          document.msFullscreenElement
        );
      }

      function requestAppFullscreen() {
        var el = document.documentElement;
        try {
          if (el.requestFullscreen) {
            el.requestFullscreen().then(function() {
              syncOrientationLock();
              updateViewportMetrics();
            }).catch(function(){});
          } else if (el.webkitRequestFullscreen) {
            el.webkitRequestFullscreen();
            syncOrientationLock();
          }
          window.scrollTo(0, 1);
        } catch (e) {}
      }

      function toggleFullscreen() {
        if (isFullscreenActive()) {
          if (document.exitFullscreen) document.exitFullscreen().catch(function(){});
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
          requestAppFullscreen();
        }
      }

      fsBtn.addEventListener('click', function() {
        toggleFullscreen();
      });

      function handleFullscreenChange() {
        fsBtn.textContent = isFullscreenActive() ? '⛶ Exit Full' : '⛶ Fullscreen';
        if (isFullscreenActive()) {
          syncOrientationLock();
        }
        updateViewportMetrics();
        setTimeout(updateViewportMetrics, 120);
      }

      document.addEventListener('fullscreenchange', handleFullscreenChange);
      document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

      // Automatically request fullscreen (and lock landscape if in active game) on user interaction
      var hasAutoRequestedFs = false;
      document.addEventListener('click', function() {
        if (!hasAutoRequestedFs && !isFullscreenActive()) {
          hasAutoRequestedFs = true;
          requestAppFullscreen();
        } else if (isLandscapeScreen(currentScreenId)) {
          tryLockLandscapeOrientation();
        }
      }, { passive: true });

      // ======================================================================
      // 2. AVATAR SIMPLIFICATION & PRESET GENERATOR
      // ======================================================================
      var currentAvatarDataUrl = '';
      var rawSelfieImage = null;
      var cartoonFilterEnabled = true;

      var PRESET_EMOJIS = [
        { emoji: '🦊', bg: '#EA580C' },
        { emoji: '🐼', bg: '#2563EB' },
        { emoji: '🐸', bg: '#16A34A' },
        { emoji: '🦄', bg: '#9333EA' },
        { emoji: '🐙', bg: '#E11D48' },
        { emoji: '🦁', bg: '#D97706' },
        { emoji: '🤖', bg: '#0891B2' },
        { emoji: '👽', bg: '#4F46E5' }
      ];

      function generateEmojiAvatar(emoji, bgColor) {
        var c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        var ctx = c.getContext('2d');

        ctx.fillStyle = bgColor;
        ctx.beginPath();
        ctx.arc(64, 64, 62, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        ctx.font = '64px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emoji, 64, 68);

        return c.toDataURL('image/jpeg', 0.82);
      }

      var avatarCache = {};
      function resolveAvatarSrc(avatarUri, fallbackName) {
        if (avatarUri && avatarUri.indexOf('data:image/') === 0) {
          return avatarUri;
        }
        var cacheKey = (avatarUri || '') + '|' + (fallbackName || '');
        if (avatarCache[cacheKey]) {
          return avatarCache[cacheKey];
        }
        if (avatarUri && avatarUri.indexOf('emoji:') === 0) {
          var parts = avatarUri.split(':');
          var emoji = parts[1] || '🎨';
          var bg = parts.slice(2).join(':') || '#4F46E5';
          var generated = generateEmojiAvatar(emoji, bg);
          avatarCache[cacheKey] = generated;
          return generated;
        }
        var initials = String(fallbackName || 'P')
          .trim()
          .split(/\s+/)
          .map(function(s) { return s[0] || ''; })
          .join('')
          .toUpperCase()
          .slice(0, 2) || 'P';
        var fallbackUrl = generateEmojiAvatar(initials, '#312E81');
        avatarCache[cacheKey] = fallbackUrl;
        return fallbackUrl;
      }

      /**
       * Simplifies a camera selfie into a stylized 128x128 circular game avatar:
       * - Center-crops square around the face
       * - Applies vibrant contrast + optional cartoon color posterization
       * - Clips into a clean badge with a bright ring
       */
      function simplifySelfieToAvatar(imgElement, applyCartoon) {
        var size = 128;
        var c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        var ctx = c.getContext('2d');

        var sw = imgElement.naturalWidth || imgElement.width;
        var sh = imgElement.naturalHeight || imgElement.height;
        var minDim = Math.min(sw, sh);
        var sx = (sw - minDim) / 2;
        var sy = (sh - minDim) / 2;

        // Draw circular clip
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        ctx.drawImage(imgElement, sx, sy, minDim, minDim, 0, 0, size, size);

        if (applyCartoon) {
          try {
            var imgData = ctx.getImageData(0, 0, size, size);
            var d = imgData.data;
            // Posterize color levels & slightly boost saturation for an illustrated avatar look
            var levels = 6;
            var step = 255 / (levels - 1);
            for (var i = 0; i < d.length; i += 4) {
              var r = d[i];
              var g = d[i + 1];
              var b = d[i + 2];

              // Subtle contrast & warmth boost
              r = Math.min(255, Math.max(0, (r - 128) * 1.18 + 132));
              g = Math.min(255, Math.max(0, (g - 128) * 1.15 + 128));
              b = Math.min(255, Math.max(0, (b - 128) * 1.15 + 128));

              d[i] = Math.round(Math.round(r / step) * step);
              d[i + 1] = Math.round(Math.round(g / step) * step);
              d[i + 2] = Math.round(Math.round(b / step) * step);
            }
            ctx.putImageData(imgData, 0, 0);
          } catch (err) {}
        }
        ctx.restore();

        // Draw crisp outer avatar ring
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#818CF8';
        ctx.stroke();

        return c.toDataURL('image/jpeg', 0.78);
      }

      var avatarPreview = document.getElementById('avatar-preview');
      var selfieInput = document.getElementById('selfie-input');
      var takeSelfieBtn = document.getElementById('take-selfie-btn');
      var toggleStyleBtn = document.getElementById('toggle-style-btn');
      var presetContainer = document.getElementById('preset-avatars');

      // Render preset emoji buttons
      PRESET_EMOJIS.forEach(function(item) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'preset-chip';
        chip.textContent = item.emoji;
        chip.addEventListener('click', function() {
          rawSelfieImage = null;
          currentAvatarDataUrl = generateEmojiAvatar(item.emoji, item.bg);
          avatarPreview.src = currentAvatarDataUrl;
        });
        presetContainer.appendChild(chip);
      });

      // Load saved profile or initialize default avatar
      var savedPlayerId = localStorage.getItem('pictionary_player_id') || '';
      var savedName = localStorage.getItem('pictionary_player_name') || '';
      var savedAvatar = localStorage.getItem('pictionary_player_avatar') || '';

      if (savedAvatar) {
        currentAvatarDataUrl = savedAvatar;
      } else {
        var randomPreset = PRESET_EMOJIS[Math.floor(Math.random() * PRESET_EMOJIS.length)];
        currentAvatarDataUrl = generateEmojiAvatar(randomPreset.emoji, randomPreset.bg);
      }
      avatarPreview.src = currentAvatarDataUrl;

      var nameInput = document.getElementById('player-name-input');
      if (savedName) {
        nameInput.value = savedName;
      }

      takeSelfieBtn.addEventListener('click', function() {
        selfieInput.click();
      });

      selfieInput.addEventListener('change', function(e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(ev) {
          var img = new Image();
          img.onload = function() {
            rawSelfieImage = img;
            currentAvatarDataUrl = simplifySelfieToAvatar(img, cartoonFilterEnabled);
            avatarPreview.src = currentAvatarDataUrl;
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });

      toggleStyleBtn.addEventListener('click', function() {
        cartoonFilterEnabled = !cartoonFilterEnabled;
        toggleStyleBtn.textContent = cartoonFilterEnabled
          ? '✨ Cartoon Filter: ON'
          : '📷 Cartoon Filter: OFF';
        if (rawSelfieImage) {
          currentAvatarDataUrl = simplifySelfieToAvatar(rawSelfieImage, cartoonFilterEnabled);
          avatarPreview.src = currentAvatarDataUrl;
        }
      });

      // ======================================================================
      // 3. LIVE CANVAS RENDERER (NORMALIZED 0..1 COORDINATES)
      // ======================================================================
      var liveCanvas = document.getElementById('live-canvas');
      var liveCtx = liveCanvas.getContext('2d');
      var activeStrokes = [];

      function getTargetCanvasAspect() {
        if (
          latestGameState &&
          typeof latestGameState.canvasAspectRatio === 'number' &&
          latestGameState.canvasAspectRatio > 0.5 &&
          latestGameState.canvasAspectRatio < 4
        ) {
          return latestGameState.canvasAspectRatio;
        }
        return 4 / 3;
      }

      function resizeCanvas() {
        var stage = document.getElementById('canvas-stage');
        var wrap = document.getElementById('canvas-wrap');
        if (!stage || !wrap) return;

        // Use clientWidth/clientHeight so CSS rotate(90deg) never swaps bounding-box axes
        var availW = stage.clientWidth;
        var availH = stage.clientHeight;
        if (availW <= 0 || availH <= 0) return;

        var aspect = getTargetCanvasAspect();
        var boardW = availW;
        var boardH = Math.round(boardW / aspect);

        if (boardH > availH) {
          boardH = availH;
          boardW = Math.round(boardH * aspect);
        }

        boardW = Math.max(1, boardW);
        boardH = Math.max(1, boardH);

        wrap.style.width = boardW + 'px';
        wrap.style.height = boardH + 'px';

        var innerW = wrap.clientWidth || boardW;
        var innerH = wrap.clientHeight || boardH;
        var dpr = window.devicePixelRatio || 1;
        var targetPxW = Math.max(1, Math.round(innerW * dpr));
        var targetPxH = Math.max(1, Math.round(innerH * dpr));

        if (liveCanvas.width !== targetPxW || liveCanvas.height !== targetPxH) {
          liveCanvas.width = targetPxW;
          liveCanvas.height = targetPxH;
        }
        redrawAllStrokes();
      }

      function handleViewportResize() {
        updateViewportMetrics();
        setTimeout(updateViewportMetrics, 120);
        setTimeout(updateViewportMetrics, 320);
      }

      window.addEventListener('resize', handleViewportResize);
      window.addEventListener('orientationchange', handleViewportResize);
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', handleViewportResize);
      }
      if (typeof ResizeObserver !== 'undefined') {
        var stageEl = document.getElementById('canvas-stage');
        if (stageEl) {
          var ro = new ResizeObserver(function() {
            if (currentScreenId === 'screen-drawing') {
              resizeCanvas();
            }
          });
          ro.observe(stageEl);
        }
      }
      updateViewportMetrics();

      function redrawAllStrokes() {
        var w = liveCanvas.width;
        var h = liveCanvas.height;
        liveCtx.clearRect(0, 0, w, h);
        liveCtx.fillStyle = '#FFFFFF';
        liveCtx.fillRect(0, 0, w, h);

        for (var i = 0; i < activeStrokes.length; i++) {
          drawSingleStroke(activeStrokes[i], w, h);
        }
      }

      function drawSingleStroke(stroke, w, h) {
        if (stroke.isFill && stroke.fillRects && stroke.fillRects.length > 0) {
          liveCtx.save();
          liveCtx.fillStyle = stroke.color || '#111827';
          for (var rIdx = 0; rIdx < stroke.fillRects.length; rIdx++) {
            var r = stroke.fillRects[rIdx];
            var rx = Math.max(0, r.x * w - 0.35);
            var ry = Math.max(0, r.y * h - 0.35);
            var rw = Math.min(w - rx, r.w * w + 0.7);
            var rh = Math.min(h - ry, r.h * h + 0.7);
            liveCtx.fillRect(rx, ry, rw, rh);
          }
          liveCtx.restore();
          return;
        }

        var pts = stroke.points;
        if (!pts || pts.length === 0) return;

        liveCtx.save();
        liveCtx.lineCap = 'round';
        liveCtx.lineJoin = 'round';
        liveCtx.strokeStyle = stroke.isEraser ? '#FFFFFF' : stroke.color;
        liveCtx.lineWidth = Math.max(2, (stroke.width || 0.008) * w);

        liveCtx.beginPath();
        if (pts.length === 1) {
          var x0 = pts[0].x * w;
          var y0 = pts[0].y * h;
          liveCtx.arc(x0, y0, liveCtx.lineWidth / 2, 0, Math.PI * 2);
          liveCtx.fillStyle = stroke.isEraser ? '#FFFFFF' : stroke.color;
          liveCtx.fill();
        } else {
          liveCtx.moveTo(pts[0].x * w, pts[0].y * h);
          for (var i = 1; i < pts.length - 1; i++) {
            var midX = ((pts[i].x + pts[i + 1].x) / 2) * w;
            var midY = ((pts[i].y + pts[i + 1].y) / 2) * h;
            liveCtx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, midX, midY);
          }
          var last = pts[pts.length - 1];
          liveCtx.lineTo(last.x * w, last.y * h);
          liveCtx.stroke();
        }
        liveCtx.restore();
      }

      // ======================================================================
      // 4. WEBSOCKET CONNECTION & STATE SYNC
      // ======================================================================
      var ws = null;
      var hasJoinedLobby = false;
      var isSharedViewer = false;
      var wantsIndividualJoin = false;
      var latestGameState = null;
      var celebTimeout = null;

      function connectWebSocket() {
        var proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        var wsUrl = proto + '//' + window.location.host + '/ws';
        ws = new WebSocket(wsUrl);

        ws.onopen = function() {
          document.getElementById('conn-dot').classList.add('connected');
          ws.send(JSON.stringify({ type: 'WATCH_GAME' }));
          if (hasJoinedLobby && !isSharedViewer) {
            sendJoinMessage();
          }
        };

        ws.onclose = function() {
          document.getElementById('conn-dot').classList.remove('connected');
          setTimeout(connectWebSocket, 1500);
        };

        ws.onmessage = function(ev) {
          try {
            var msg = JSON.parse(ev.data);
            handleServerMessage(msg);
          } catch (e) {}
        };
      }

      function sendJoinMessage() {
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        var playerName = (nameInput.value || 'Player').trim() || 'Player';
        localStorage.setItem('pictionary_player_name', playerName);
        localStorage.setItem('pictionary_player_avatar', currentAvatarDataUrl);

        ws.send(JSON.stringify({
          type: 'JOIN_PLAYER',
          playerId: savedPlayerId || undefined,
          name: playerName,
          avatarDataUrl: currentAvatarDataUrl
        }));
      }

      function handleServerMessage(msg) {
        if (msg.type === 'WELCOME') {
          savedPlayerId = msg.assignedPlayerId;
          localStorage.setItem('pictionary_player_id', savedPlayerId);
          applyGameState(msg.state);
        } else if (msg.type === 'STATE_SYNC') {
          applyGameState(msg.state);
        } else if (msg.type === 'TIMER_TICK') {
          if (latestGameState) {
            latestGameState.turnTimeRemaining = msg.turnTimeRemaining;
            latestGameState.intermissionTimeRemaining = msg.intermissionTimeRemaining;
            updateTimerDisplays(msg.phase, msg.turnTimeRemaining, msg.intermissionTimeRemaining);
          }
        } else if (msg.type === 'STROKE_START') {
          activeStrokes.push(msg.stroke);
          redrawAllStrokes();
        } else if (msg.type === 'STROKE_MOVE') {
          for (var i = activeStrokes.length - 1; i >= 0; i--) {
            if (activeStrokes[i].id === msg.strokeId) {
              activeStrokes[i].points.push.apply(activeStrokes[i].points, msg.points);
              break;
            }
          }
          redrawAllStrokes();
        } else if (msg.type === 'STROKE_UNDO') {
          activeStrokes = msg.strokes || [];
          redrawAllStrokes();
        } else if (msg.type === 'CANVAS_CLEAR') {
          activeStrokes = [];
          redrawAllStrokes();
        } else if (msg.type === 'WORD_GUESSED') {
          showCelebration(msg.event);
          applyGameState(msg.state);
        }
      }

      function showCelebration(event) {
        if (!event) return;
        var overlay = document.getElementById('celebration-overlay');
        document.getElementById('celeb-avatar').src = resolveAvatarSrc(
          event.guesserAvatar,
          event.guesserName
        );
        document.getElementById('celeb-title').textContent = event.guesserName + ' got it right!';
        document.getElementById('celeb-word').textContent = '"' + event.word + '"';
        overlay.classList.add('show');

        if (celebTimeout) clearTimeout(celebTimeout);
        celebTimeout = setTimeout(function() {
          overlay.classList.remove('show');
        }, 2400);
      }

      function showScreen(screenId) {
        currentScreenId = screenId;
        var screens = document.querySelectorAll('.screen');
        for (var i = 0; i < screens.length; i++) {
          screens[i].classList.remove('active');
        }
        var target = document.getElementById(screenId);
        if (target) target.classList.add('active');

        syncOrientationLock();
        updateViewportMetrics();

        if (screenId === 'screen-drawing') {
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(resizeCanvas);
          }
          setTimeout(resizeCanvas, 60);
          setTimeout(resizeCanvas, 240);
        }
      }

      function renderPlayerGrid(containerId, players) {
        var container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = '';
        var sorted = players.slice().sort(function(a, b) { return b.score - a.score; });
        sorted.forEach(function(p) {
          var div = document.createElement('div');
          div.className = 'player-pill';
          var img = document.createElement('img');
          img.src = resolveAvatarSrc(p.avatarDataUrl, p.name);
          var info = document.createElement('div');
          info.className = 'player-pill-info';
          var nm = document.createElement('div');
          nm.className = 'player-pill-name';
          nm.textContent = p.name + (!isSharedViewer && p.id === savedPlayerId ? ' (You)' : '');
          var sc = document.createElement('div');
          sc.className = 'player-pill-score';
          sc.textContent = p.score + ' pts';
          info.appendChild(nm);
          info.appendChild(sc);
          div.appendChild(img);
          div.appendChild(info);
          container.appendChild(div);
        });
      }

      function updateTimerDisplays(phase, turnSec, intermissionSec) {
        if (phase === 'INTERMISSION') {
          document.getElementById('intermission-timer').textContent = intermissionSec + 's';
        } else if (phase === 'DRAWING') {
          var tEl = document.getElementById('drawing-timer');
          tEl.textContent = turnSec + 's';
          if (turnSec <= 10) tEl.classList.add('urgent');
          else tEl.classList.remove('urgent');
        }
      }

      function applyGameState(state) {
        latestGameState = state;
        activeStrokes = state.strokes || [];

        // Auto-enable shared viewer mode when host is in Local Party Mode
        if (
          state.settings &&
          state.settings.localPartyMode !== false &&
          !hasJoinedLobby &&
          !wantsIndividualJoin
        ) {
          isSharedViewer = true;
        }

        // Update personal score badge or shared screen badge
        var me = null;
        if (!isSharedViewer) {
          for (var i = 0; i < state.players.length; i++) {
            if (state.players[i].id === savedPlayerId) {
              me = state.players[i];
              break;
            }
          }
        }
        var scoreBadge = document.getElementById('my-score-badge');
        if (isSharedViewer) {
          scoreBadge.style.display = 'inline';
          scoreBadge.textContent = '🛋️ Shared Screen';
        } else if (me) {
          scoreBadge.style.display = 'inline';
          scoreBadge.textContent = me.score + ' pts';
        } else {
          scoreBadge.style.display = 'none';
        }

        if (!hasJoinedLobby && !isSharedViewer) {
          showScreen('screen-join');
          return;
        }

        if (state.phase === 'LOBBY') {
          showScreen('screen-lobby');
          var sharedIcon = document.getElementById('lobby-shared-icon');
          var myAvatarEl = document.getElementById('lobby-my-avatar');
          var myNameEl = document.getElementById('lobby-my-name');
          var mySubEl = document.getElementById('lobby-my-subtitle');
          var editBtnEl = document.getElementById('edit-profile-btn');

          if (isSharedViewer) {
            if (sharedIcon) sharedIcon.style.display = 'block';
            myAvatarEl.style.display = 'none';
            myNameEl.textContent = 'Shared Guesser Screen';
            mySubEl.textContent =
              'Enter player names on the iPad! Keep this device visible so guessers can watch the live drawing.';
            editBtnEl.textContent = '🙋 Join as Individual Player Instead';
          } else {
            if (sharedIcon) sharedIcon.style.display = 'none';
            myAvatarEl.style.display = 'inline-block';
            myAvatarEl.src = currentAvatarDataUrl;
            myNameEl.textContent = me ? me.name : nameInput.value;
            mySubEl.textContent =
              "You're connected! Waiting for the host on the iPad to start...";
            editBtnEl.textContent = '✏️ Edit Name / Retake Selfie';
          }
          document.getElementById('lobby-count').textContent = state.players.length;
          renderPlayerGrid('lobby-player-list', state.players);
        } else if (state.phase === 'INTERMISSION') {
          showScreen('screen-intermission');
          var drawer = state.players[state.currentDrawerIndex] || state.players[0];
          var isMeUpNext = !isSharedViewer && drawer && drawer.id === savedPlayerId;
          var card = document.getElementById('intermission-card');

          document.getElementById('intermission-round-badge').textContent =
            'Round ' + state.currentRound + ' of ' + state.settings.totalRounds;
          if (drawer) {
            document.getElementById('intermission-drawer-avatar').src = resolveAvatarSrc(
              drawer.avatarDataUrl,
              drawer.name
            );
          }

          if (isMeUpNext) {
            card.classList.add('you-are-up');
            document.getElementById('intermission-headline').textContent = '🎨 YOU ARE UP NEXT!';
            document.getElementById('intermission-subtext').textContent = 'Grab the iPad and get ready to draw!';
          } else {
            card.classList.remove('you-are-up');
            document.getElementById('intermission-headline').textContent =
              (drawer ? drawer.name : 'Next Player') + ' is up next!';
            document.getElementById('intermission-subtext').textContent =
              'Pass the iPad! Get ready to shout your guesses...';
          }
          document.getElementById('intermission-timer').textContent =
            state.intermissionTimeRemaining + 's';
          renderPlayerGrid('intermission-scoreboard', state.players);
        } else if (state.phase === 'DRAWING') {
          showScreen('screen-drawing');
          var currentDrawer = state.players[state.currentDrawerIndex] || state.players[0];
          var amIDrawing = !isSharedViewer && currentDrawer && currentDrawer.id === savedPlayerId;

          if (currentDrawer) {
            document.getElementById('drawing-drawer-avatar').src = resolveAvatarSrc(
              currentDrawer.avatarDataUrl,
              currentDrawer.name
            );
            document.getElementById('drawing-drawer-name').textContent = currentDrawer.name;
          }
          document.getElementById('drawing-category').textContent =
            (state.currentWordCategory || 'All') + ' • ' + (state.currentWordDifficulty || '');
          document.getElementById('drawing-hint').textContent = state.maskedWordHint || '';
          updateTimerDisplays('DRAWING', state.turnTimeRemaining, state.intermissionTimeRemaining);

          var banner = document.getElementById('drawing-bottom-banner');
          if (amIDrawing) {
            banner.className = 'shout-banner is-drawer';
            banner.textContent = '🎨 YOU ARE DRAWING ON THE IPAD RIGHT NOW!';
          } else {
            banner.className = 'shout-banner';
            banner.textContent = '🗣️ SHOUT OUT YOUR GUESS TO THE DRAWER!';
          }

          resizeCanvas();
        } else if (state.phase === 'GAME_OVER') {
          showScreen('screen-gameover');
          var ranked = state.players.slice().sort(function(a, b) { return b.score - a.score; });
          var top = ranked[0];
          document.getElementById('gameover-winner-text').textContent = top
            ? '👑 ' + top.name + ' wins with ' + top.score + ' points!'
            : 'Thanks for playing!';
          renderPlayerGrid('gameover-scoreboard', state.players);
        }
      }

      // Join button handler
      document.getElementById('join-game-btn').addEventListener('click', function() {
        var val = (nameInput.value || '').trim();
        if (!val) {
          nameInput.focus();
          nameInput.style.borderColor = '#EF4444';
          return;
        }
        nameInput.style.borderColor = '#475569';
        requestAppFullscreen();
        isSharedViewer = false;
        wantsIndividualJoin = false;
        hasJoinedLobby = true;
        sendJoinMessage();
        if (latestGameState) {
          applyGameState(latestGameState);
        } else {
          showScreen('screen-lobby');
        }
      });

      // Watch as Shared Guesser Screen button handler
      document.getElementById('watch-shared-btn').addEventListener('click', function() {
        requestAppFullscreen();
        isSharedViewer = true;
        wantsIndividualJoin = false;
        hasJoinedLobby = false;
        if (latestGameState) {
          applyGameState(latestGameState);
        } else {
          showScreen('screen-lobby');
        }
      });

      // Edit profile / switch to individual join from lobby
      document.getElementById('edit-profile-btn').addEventListener('click', function() {
        hasJoinedLobby = false;
        isSharedViewer = false;
        wantsIndividualJoin = true;
        showScreen('screen-join');
      });

      connectWebSocket();
    })();
  </script>
</body>
</html>`;
