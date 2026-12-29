(() => {
  'use strict';

  const STORAGE_KEYS = {
    BEST_SCORE: 'cardrive_best_score',
    BANKED_COINS: 'cardrive_banked_coins',
  };

  const LANE_COUNT = 3;
  const INPUT_BUFFER_MS = 160;
  const SWIPE_THRESHOLD_PX = 24;
  const BOOST_DURATION_SEC = 4.5;

  const TRAFFIC_TYPES = [
    { name: 'Sedan', color: '#ef4444', accent: '#fecaca', wRatio: 0.56, hRatio: 1.85, speedFactor: 0.46 },
    { name: 'Taxi', color: '#facc15', accent: '#fef08a', wRatio: 0.56, hRatio: 1.85, speedFactor: 0.52 },
    { name: 'SUV', color: '#3b82f6', accent: '#bfdbfe', wRatio: 0.62, hRatio: 2.05, speedFactor: 0.40 },
    { name: 'Pickup', color: '#22c55e', accent: '#bbf7d0', wRatio: 0.60, hRatio: 2.15, speedFactor: 0.36 },
    { name: 'Sports Car', color: '#a855f7', accent: '#e9d5ff', wRatio: 0.54, hRatio: 1.80, speedFactor: 0.58 },
  ];

  // DOM elements
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const gameShell = document.getElementById('gameShell');

  const scoreValueEl = document.getElementById('scoreValue');
  const bestValueEl = document.getElementById('bestValue');
  const coinsValueEl = document.getElementById('coinsValue');
  const boostBannerEl = document.getElementById('boostBanner');
  const boostTextEl = document.getElementById('boostText');

  const startOverlayEl = document.getElementById('startOverlay');
  const startBestEl = document.getElementById('startBest');
  const startCoinsEl = document.getElementById('startCoins');
  const startBtn = document.getElementById('startBtn');

  const gameOverOverlayEl = document.getElementById('gameOverOverlay');
  const crashReasonEl = document.getElementById('crashReason');
  const newBestBadgeEl = document.getElementById('newBestBadge');
  const finalScoreEl = document.getElementById('finalScore');
  const runCoinsEl = document.getElementById('runCoins');
  const overBestEl = document.getElementById('overBest');
  const overCoinsEl = document.getElementById('overCoins');
  const restartBtn = document.getElementById('restartBtn');

  // Storage helpers
  function loadInt(key, fallback = 0) {
    try {
      const raw = window.localStorage.getItem(key);
      const parsed = raw !== null ? parseInt(raw, 10) : fallback;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function saveInt(key, value) {
    try {
      window.localStorage.setItem(key, String(Math.max(0, Math.floor(value))));
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }

  // Viewport & road geometry
  const view = {
    width: 390,
    height: 844,
    dpr: 1,
    roadWidth: 280,
    roadLeft: 55,
    roadRight: 335,
    laneWidth: 93.33,
    shoulderWidth: 14,
  };

  function resizeCanvas() {
    const rect = gameShell.getBoundingClientRect();
    const width = Math.max(280, rect.width || window.innerWidth);
    const height = Math.max(420, rect.height || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    view.width = width;
    view.height = height;
    view.dpr = dpr;

    // Responsive 3-lane highway width
    view.roadWidth = Math.min(Math.max(width * 0.82, 240), 420);
    view.roadLeft = (width - view.roadWidth) / 2;
    view.roadRight = view.roadLeft + view.roadWidth;
    view.laneWidth = view.roadWidth / LANE_COUNT;
    view.shoulderWidth = Math.max(10, view.roadWidth * 0.045);

    if (state.player) {
      state.player.y = height - Math.min(130, height * 0.18);
      if (state.phase !== 'playing') {
        state.player.x = getLaneCenterX(state.player.lane);
      }
    }
  }

  function getLaneCenterX(laneIndex) {
    return view.roadLeft + view.laneWidth * (laneIndex + 0.5);
  }

  // Game state
  const state = {
    phase: 'start', // 'start' | 'playing' | 'gameover'
    bestScore: loadInt(STORAGE_KEYS.BEST_SCORE, 0),
    bankedCoins: loadInt(STORAGE_KEYS.BANKED_COINS, 0),
    score: 0,
    runCoins: 0,
    baseSpeed: 330,
    speed: 330,
    roadOffset: 0,
    boostTimer: 0,
    spawnTimer: 0,
    pickupTimer: 0,
    shakeTimer: 0,
    lastFrameTime: 0,
    bufferedInput: null, // { dir: -1 | 1, expiresAt: number }
    player: {
      lane: 1,
      x: 0,
      y: 0,
      vx: 0,
      tilt: 0,
      width: 44,
      height: 82,
    },
    traffic: [],
    pickups: [],
    particles: [],
  };

  function syncHud() {
    scoreValueEl.textContent = Math.floor(state.score).toLocaleString();
    bestValueEl.textContent = state.bestScore.toLocaleString();
    coinsValueEl.textContent = (state.bankedCoins + state.runCoins).toLocaleString();
  }

  function syncStartOverlay() {
    startBestEl.textContent = state.bestScore.toLocaleString();
    startCoinsEl.textContent = state.bankedCoins.toLocaleString();
  }

  function resetGame() {
    state.score = 0;
    state.runCoins = 0;
    state.baseSpeed = 340;
    state.speed = 340;
    state.roadOffset = 0;
    state.boostTimer = 0;
    state.spawnTimer = 0.65;
    state.pickupTimer = 1.1;
    state.shakeTimer = 0;
    state.bufferedInput = null;

    state.player.lane = 1;
    state.player.x = getLaneCenterX(1);
    state.player.y = view.height - Math.min(130, view.height * 0.18);
    state.player.vx = 0;
    state.player.tilt = 0;

    state.traffic = [];
    state.pickups = [];
    state.particles = [];

    boostBannerEl.classList.add('hidden');
    syncHud();
  }

  function startGame() {
    resetGame();
    state.phase = 'playing';
    startOverlayEl.classList.add('hidden');
    gameOverOverlayEl.classList.add('hidden');
  }

  function triggerGameOver(reason) {
    state.phase = 'gameover';
    state.shakeTimer = 0.28;

    const finalScore = Math.floor(state.score);
    const isNewBest = finalScore > state.bestScore;
    if (isNewBest) {
      state.bestScore = finalScore;
      saveInt(STORAGE_KEYS.BEST_SCORE, state.bestScore);
    }

    if (state.runCoins > 0) {
      state.bankedCoins += state.runCoins;
      saveInt(STORAGE_KEYS.BANKED_COINS, state.bankedCoins);
    }

    crashReasonEl.textContent = reason;
    newBestBadgeEl.classList.toggle('hidden', !isNewBest);
    finalScoreEl.textContent = finalScore.toLocaleString();
    runCoinsEl.textContent = `+${state.runCoins.toLocaleString()}`;
    overBestEl.textContent = state.bestScore.toLocaleString();
    overCoinsEl.textContent = state.bankedCoins.toLocaleString();

    boostBannerEl.classList.add('hidden');
    syncHud();
    gameOverOverlayEl.classList.remove('hidden');
  }

  // Input handling with ~160ms input buffer
  function queueLaneChange(dir) {
    if (state.phase !== 'playing') return;
    state.bufferedInput = {
      dir,
      expiresAt: performance.now() + INPUT_BUFFER_MS,
    };
    tryConsumeBufferedInput();
  }

  function tryConsumeBufferedInput() {
    if (!state.bufferedInput) return;
    const now = performance.now();
    if (now > state.bufferedInput.expiresAt) {
      state.bufferedInput = null;
      return;
    }

    const targetX = getLaneCenterX(state.player.lane);
    const distToCenter = Math.abs(state.player.x - targetX);
    // Allow immediate responsiveness once the car is mostly settled in its current lane
    if (distToCenter < view.laneWidth * 0.38) {
      const nextLane = Math.max(0, Math.min(LANE_COUNT - 1, state.player.lane + state.bufferedInput.dir));
      if (nextLane !== state.player.lane) {
        state.player.lane = nextLane;
      }
      state.bufferedInput = null;
    }
  }

  // Keyboard controls
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key;

    if (state.phase === 'playing') {
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        e.preventDefault();
        queueLaneChange(-1);
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        e.preventDefault();
        queueLaneChange(1);
      }
    } else if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      startGame();
    }
  });

  // Touch swipe controls
  let touchStartX = 0;
  let touchStartY = 0;
  let touchActive = false;
  let swipeHandled = false;

  gameShell.addEventListener(
    'touchstart',
    (e) => {
      if (state.phase !== 'playing' || e.touches.length === 0) return;
      const touch = e.touches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      touchActive = true;
      swipeHandled = false;
    },
    { passive: true }
  );

  gameShell.addEventListener(
    'touchmove',
    (e) => {
      if (!touchActive || swipeHandled || state.phase !== 'playing' || e.touches.length === 0) return;
      const touch = e.touches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;

      if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy) * 0.8) {
        queueLaneChange(dx < 0 ? -1 : 1);
        swipeHandled = true;
      }
    },
    { passive: true }
  );

  gameShell.addEventListener(
    'touchend',
    () => {
      touchActive = false;
      swipeHandled = false;
    },
    { passive: true }
  );

  gameShell.addEventListener(
    'touchcancel',
    () => {
      touchActive = false;
      swipeHandled = false;
    },
    { passive: true }
  );

  startBtn.addEventListener('click', startGame);
  restartBtn.addEventListener('click', startGame);

  // Spawning logic
  function isLaneClearNearTop(lane, minGap) {
    for (let i = 0; i < state.traffic.length; i++) {
      const car = state.traffic[i];
      if (car.lane === lane && car.y < minGap) {
        return false;
      }
    }
    return true;
  }

  function spawnTrafficWave() {
    const minGap = Math.max(170, view.laneWidth * 2.1);
    const availableLanes = [];
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      if (isLaneClearNearTop(lane, minGap)) {
        availableLanes.push(lane);
      }
    }
    if (availableLanes.length === 0) return;

    // Never block all 3 lanes simultaneously
    const maxSpawn = Math.min(availableLanes.length, Math.random() < 0.34 ? 2 : 1);
    // Keep at least 1 lane open across the top band
    const blockedCount = LANE_COUNT - availableLanes.length;
    const allowedSpawn = Math.max(0, Math.min(maxSpawn, LANE_COUNT - 1 - blockedCount));
    if (allowedSpawn === 0) return;

    // Shuffle available lanes
    for (let i = availableLanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [availableLanes[i], availableLanes[j]] = [availableLanes[j], availableLanes[i]];
    }

    for (let k = 0; k < allowedSpawn; k++) {
      const lane = availableLanes[k];
      const spec = TRAFFIC_TYPES[Math.floor(Math.random() * TRAFFIC_TYPES.length)];
      const width = Math.min(54, view.laneWidth * spec.wRatio);
      const height = width * spec.hRatio;

      state.traffic.push({
        lane,
        x: getLaneCenterX(lane),
        y: -height - 20 - k * 35,
        width,
        height,
        name: spec.name,
        color: spec.color,
        accent: spec.accent,
        speedFactor: spec.speedFactor,
      });
    }
  }

  function spawnPickup() {
    const lane = Math.floor(Math.random() * LANE_COUNT);
    // Avoid spawning directly inside an oncoming traffic car at the top
    if (!isLaneClearNearTop(lane, 110)) return;

    const isBoost = Math.random() < 0.16;
    state.pickups.push({
      type: isBoost ? 'boost' : 'coin',
      lane,
      x: getLaneCenterX(lane),
      y: -36,
      radius: isBoost ? 16 : 13,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function emitParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: 2.5 + Math.random() * 3,
        color,
      });
    }
  }

  // Update loop
  function update(dt) {
    if (state.shakeTimer > 0) {
      state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    }

    // Update particles even on game over for crash feedback
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    if (state.phase !== 'playing') return;

    // Speed ramping
    state.baseSpeed = Math.min(820, state.baseSpeed + dt * 9.5);

    if (state.boostTimer > 0) {
      state.boostTimer = Math.max(0, state.boostTimer - dt);
      state.speed = state.baseSpeed * 1.45;
      boostTextEl.textContent = `TURBO BOOST ${state.boostTimer.toFixed(1)}s`;
      if (state.boostTimer === 0) {
        boostBannerEl.classList.add('hidden');
      }
    } else {
      state.speed = state.baseSpeed;
    }

    // Road scroll & score
    state.roadOffset = (state.roadOffset + state.speed * dt) % 68;
    const scoreMultiplier = state.boostTimer > 0 ? 2 : 1;
    state.score += (state.speed / 28) * scoreMultiplier * dt;

    // Player horizontal interpolation & steer tilt
    tryConsumeBufferedInput();
    const player = state.player;
    player.width = Math.min(50, view.laneWidth * 0.54);
    player.height = player.width * 1.85;
    const targetX = getLaneCenterX(player.lane);
    const prevX = player.x;
    const lerpFactor = 1 - Math.exp(-16 * dt);
    player.x += (targetX - player.x) * lerpFactor;
    player.vx = (player.x - prevX) / Math.max(dt, 0.001);
    const targetTilt = Math.max(-0.22, Math.min(0.22, player.vx / 900));
    player.tilt += (targetTilt - player.tilt) * (1 - Math.exp(-18 * dt));

    // Spawn traffic
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnTrafficWave();
      const speedRatio = (state.baseSpeed - 340) / 480;
      const minInterval = 0.52;
      const maxInterval = Math.max(0.68, 1.25 - speedRatio * 0.5);
      state.spawnTimer = minInterval + Math.random() * (maxInterval - minInterval);
    }

    // Spawn coins & boosts
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickup();
      state.pickupTimer = 0.75 + Math.random() * 0.85;
    }

    // Forgiving player hitbox (~72% width, ~76% height)
    const pHitW = player.width * 0.72;
    const pHitH = player.height * 0.76;

    // Update traffic & check collisions
    for (let i = state.traffic.length - 1; i >= 0; i--) {
      const car = state.traffic[i];
      const relativeSpeed = state.speed - state.baseSpeed * car.speedFactor;
      car.y += Math.max(120, relativeSpeed) * dt;
      car.x = getLaneCenterX(car.lane);

      const cHitW = car.width * 0.76;
      const cHitH = car.height * 0.80;

      const overlapX = Math.abs(player.x - car.x) < (pHitW + cHitW) * 0.5;
      const overlapY = Math.abs(player.y - car.y) < (pHitH + cHitH) * 0.5;

      if (overlapX && overlapY) {
        if (state.boostTimer > 0) {
          // Turbo boost smashes through traffic with bonus points
          emitParticles(car.x, car.y, '#22d3ee', 16);
          state.score += 25;
          state.traffic.splice(i, 1);
          continue;
        } else {
          emitParticles(player.x, player.y, '#f43f5e', 20);
          triggerGameOver(`Collided with a ${car.name} in lane ${car.lane + 1}.`);
          return;
        }
      }

      if (car.y - car.height / 2 > view.height + 60) {
        state.traffic.splice(i, 1);
      }
    }

    // Update pickups
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const item = state.pickups[i];
      item.y += state.speed * 0.88 * dt;
      item.x = getLaneCenterX(item.lane);
      item.phase += dt * 6;

      const hitDistX = Math.abs(player.x - item.x) < player.width * 0.55 + item.radius;
      const hitDistY = Math.abs(player.y - item.y) < player.height * 0.52 + item.radius;

      if (hitDistX && hitDistY) {
        if (item.type === 'coin') {
          state.runCoins += 1;
          state.score += 10;
          emitParticles(item.x, item.y, '#fbbf24', 10);
        } else {
          state.boostTimer = BOOST_DURATION_SEC;
          state.score += 20;
          boostBannerEl.classList.remove('hidden');
          emitParticles(item.x, item.y, '#22d3ee', 14);
        }
        state.pickups.splice(i, 1);
        continue;
      }

      if (item.y - item.radius > view.height + 40) {
        state.pickups.splice(i, 1);
      }
    }

    syncHud();
  }

  // Rendering helpers
  function drawRoundedRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawRoad() {
    const { width, height, roadLeft, roadWidth, roadRight, laneWidth, shoulderWidth } = view;

    // Roadside grass / dark terrain
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    // Subtle roadside speed markers
    ctx.fillStyle = '#1e293b';
    for (let y = state.roadOffset - 68; y < height + 68; y += 68) {
      ctx.fillRect(roadLeft - shoulderWidth - 18, y + 10, 6, 22);
      ctx.fillRect(roadRight + shoulderWidth + 12, y + 10, 6, 22);
    }

    // Shoulders
    ctx.fillStyle = '#334155';
    ctx.fillRect(roadLeft - shoulderWidth, 0, shoulderWidth, height);
    ctx.fillRect(roadRight, 0, shoulderWidth, height);

    // Rumble strip accents
    for (let y = state.roadOffset - 68; y < height + 68; y += 34) {
      const isAlt = Math.floor((y - state.roadOffset) / 34) % 2 === 0;
      ctx.fillStyle = isAlt ? '#e11d48' : '#e2e8f0';
      ctx.fillRect(roadLeft - 5, y, 5, 34);
      ctx.fillRect(roadRight, y, 5, 34);
    }

    // Asphalt surface
    ctx.fillStyle = '#1e2430';
    ctx.fillRect(roadLeft, 0, roadWidth, height);

    // Subtle asphalt lane shading
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.fillRect(roadLeft + laneWidth, 0, laneWidth, height);

    // Animated dashed lane markings
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    const dashW = 4;
    const dashH = 36;
    for (let lane = 1; lane < LANE_COUNT; lane++) {
      const x = roadLeft + lane * laneWidth - dashW / 2;
      for (let y = state.roadOffset - 68; y < height + 68; y += 68) {
        ctx.fillRect(x, y, dashW, dashH);
      }
    }
  }

  function drawCar(x, y, w, h, bodyColor, accentColor, tilt, isPlayer, isBoosting) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    drawRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, 10);
    ctx.fill();

    // Boost aura
    if (isPlayer && isBoosting) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 4;
      drawRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 13);
      ctx.stroke();
    }

    // Wheels
    ctx.fillStyle = '#090d16';
    const wheelW = 5;
    const wheelH = h * 0.2;
    ctx.fillRect(-w / 2 - 2, -h * 0.34, wheelW, wheelH);
    ctx.fillRect(w / 2 - 3, -h * 0.34, wheelW, wheelH);
    ctx.fillRect(-w / 2 - 2, h * 0.14, wheelW, wheelH);
    ctx.fillRect(w / 2 - 3, h * 0.14, wheelW, wheelH);

    // Car body
    ctx.fillStyle = bodyColor;
    drawRoundedRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();

    // Racing stripe / hood accent
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.35;
    drawRoundedRect(-w * 0.14, -h / 2 + 4, w * 0.28, h - 8, 4);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Windshield & rear glass
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(-w * 0.36, -h * 0.22, w * 0.72, h * 0.22, 4);
    ctx.fill();
    drawRoundedRect(-w * 0.34, h * 0.14, w * 0.68, h * 0.14, 3);
    ctx.fill();

    // Roof
    ctx.fillStyle = bodyColor;
    drawRoundedRect(-w * 0.32, -h * 0.02, w * 0.64, h * 0.18, 4);
    ctx.fill();

    // Headlights (front) & taillights (rear)
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-w * 0.36, -h / 2 + 1, w * 0.2, 4);
    ctx.fillRect(w * 0.16, -h / 2 + 1, w * 0.2, 4);

    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-w * 0.36, h / 2 - 5, w * 0.22, 4);
    ctx.fillRect(w * 0.14, h / 2 - 5, w * 0.22, 4);

    ctx.restore();
  }

  function drawPickups() {
    for (let i = 0; i < state.pickups.length; i++) {
      const item = state.pickups[i];
      ctx.save();
      ctx.translate(item.x, item.y);

      if (item.type === 'coin') {
        const scaleX = 0.55 + 0.45 * Math.abs(Math.cos(item.phase));
        ctx.scale(scaleX, 1);

        ctx.beginPath();
        ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();

        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 1);
      } else {
        // Turbo Boost pickup
        const pulse = 1 + Math.sin(item.phase * 1.4) * 0.1;
        ctx.scale(pulse, pulse);

        ctx.beginPath();
        ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#0891b2';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#67e8f9';
        ctx.stroke();

        // Lightning bolt icon
        ctx.fillStyle = '#ecfeff';
        ctx.beginPath();
        ctx.moveTo(2, -8);
        ctx.lineTo(-5, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 8);
        ctx.lineTo(5, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function drawParticles() {
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (state.shakeTimer > 0) {
      const mag = (state.shakeTimer / 0.28) * 7;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawRoad();
    drawPickups();

    // Traffic cars
    for (let i = 0; i < state.traffic.length; i++) {
      const car = state.traffic[i];
      drawCar(car.x, car.y, car.width, car.height, car.color, car.accent, 0, false, false);
    }

    // Player car
    drawCar(
      state.player.x,
      state.player.y,
      state.player.width,
      state.player.height,
      '#38bdf8',
      '#e0f2fe',
      state.player.tilt,
      true,
      state.boostTimer > 0
    );

    drawParticles();
    ctx.restore();
  }

  function frame(timestamp) {
    if (!state.lastFrameTime) {
      state.lastFrameTime = timestamp;
    }
    const dt = Math.min(0.05, (timestamp - state.lastFrameTime) / 1000);
    state.lastFrameTime = timestamp;

    update(dt);
    render();
    window.requestAnimationFrame(frame);
  }

  // Initialize
  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(gameShell);
  }

  resizeCanvas();
  syncStartOverlay();
  syncHud();
  window.requestAnimationFrame(frame);
})();
