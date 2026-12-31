const PAINT_OPTIONS = [
  { name: 'Cobalt', rgb: [0.22, 0.74, 0.97], css: '#38bdf8' },
  { name: 'Crimson', rgb: [0.94, 0.27, 0.27], css: '#ef4444' },
  { name: 'Emerald', rgb: [0.13, 0.77, 0.37], css: '#22c55e' },
  { name: 'Solar', rgb: [0.98, 0.45, 0.09], css: '#f97316' },
  { name: 'Pearl', rgb: [0.89, 0.91, 0.94], css: '#e2e8f0' },
];

export function formatTime(sec) {
  if (sec === null || !Number.isFinite(sec)) return '--:--.--';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${rem.toFixed(2).padStart(5, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function createHud(rootEl, callbacks) {
  rootEl.innerHTML = `
    <div id="hudActive" class="hidden">
      <div class="hud-top">
        <div class="hud-pills">
          <div class="hud-pill">
            <span class="hud-label">POS</span>
            <span class="hud-value" id="hudPos">4th / 4</span>
          </div>
          <div class="hud-pill">
            <span class="hud-label">LAP</span>
            <span class="hud-value" id="hudLap">1/3</span>
          </div>
        </div>
        <div class="hud-actions">
          <button class="icon-btn" id="btnRespawn" type="button" title="Reset Car (R)">↺</button>
          <button class="icon-btn" id="btnMute" type="button" title="Mute / Unmute">🔊</button>
          <button class="icon-btn" id="btnPause" type="button" title="Pause (Esc)">⏸</button>
        </div>
      </div>

      <div class="hud-bottom">
        <div class="telemetry-card">
          <div class="speed-box">
            <span class="speed-num" id="hudSpeed">0</span>
            <span class="speed-unit">KM/H</span>
          </div>
          <div class="boost-box">
            <div class="boost-header">
              <span>NITRO</span>
              <span id="hudBoostPct">100%</span>
            </div>
            <div class="boost-track">
              <div class="boost-fill" id="hudBoostBar"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="touch-controls" id="touchControls">
        <div class="touch-group">
          <button class="touch-btn touch-btn--steer" data-key="left" type="button">◀</button>
          <button class="touch-btn touch-btn--steer" data-key="right" type="button">▶</button>
        </div>
        <div class="touch-group">
          <button class="touch-btn touch-btn--boost" data-key="boost" type="button">NITRO</button>
          <button class="touch-btn touch-btn--brake" data-key="brake" type="button">BRAKE</button>
          <button class="touch-btn touch-btn--gas" data-key="throttle" type="button">GAS</button>
        </div>
      </div>
    </div>

    <div class="countdown-banner hidden" id="countdownBanner">
      <div class="countdown-text" id="countdownText">3</div>
    </div>

    <div class="overlay-backdrop" id="titleOverlay">
      <div class="overlay-card">
        <span class="badge">PLAYCANVAS 3D</span>
        <h1 class="title">VELOCE 3D</h1>
        <p class="subtitle">Drift corners, hit nitro on straights, and outrun 3 AI rivals.</p>
        <div class="section-label">CAR PAINT</div>
        <div class="swatch-row" id="swatchRow"></div>
        <div class="best-line" id="titleBest">Best Race Time: --:--.--</div>
        <div class="controls-hint">
          <strong>Desktop:</strong> WASD / Arrows &middot; Space Drift &middot; Shift Nitro &middot; R Reset<br />
          <strong>Mobile:</strong> On-screen Steer, Gas, Brake &amp; Nitro
        </div>
        <button class="btn-primary" id="btnPlay" type="button">PLAY</button>
      </div>
    </div>

    <div class="overlay-backdrop hidden" id="pauseOverlay">
      <div class="overlay-card">
        <span class="badge">PAUSED</span>
        <h2 class="title">RACE PAUSED</h2>
        <p class="subtitle">Resume the race or restart from the grid.</p>
        <div class="btn-row">
          <button class="btn-secondary" id="btnQuitTitle" type="button">TITLE</button>
          <button class="btn-secondary" id="btnRestartPause" type="button">RESTART</button>
          <button class="btn-primary" id="btnResume" type="button">RESUME</button>
        </div>
      </div>
    </div>

    <div class="overlay-backdrop hidden" id="finishOverlay">
      <div class="overlay-card">
        <span class="badge" id="finishBadge">RACE COMPLETE</span>
        <h2 class="title" id="finishTitle">FINISHED #1</h2>
        <div class="stats-grid">
          <div class="stat-tile">
            <span>TOTAL TIME</span>
            <strong id="finTotal">--:--.--</strong>
          </div>
          <div class="stat-tile">
            <span>BEST LAP</span>
            <strong id="finLap">--:--.--</strong>
          </div>
          <div class="stat-tile">
            <span>TRACK RECORD</span>
            <strong id="finBest">--:--.--</strong>
          </div>
          <div class="stat-tile">
            <span>POSITION</span>
            <strong id="finPos">#1 / 4</strong>
          </div>
        </div>
        <div class="btn-row">
          <button class="btn-secondary" id="btnFinishTitle" type="button">TITLE</button>
          <button class="btn-primary" id="btnPlayAgain" type="button">PLAY AGAIN</button>
        </div>
      </div>
    </div>
  `;

  const el = {
    hudActive: rootEl.querySelector('#hudActive'),
    hudPos: rootEl.querySelector('#hudPos'),
    hudLap: rootEl.querySelector('#hudLap'),
    hudSpeed: rootEl.querySelector('#hudSpeed'),
    hudBoostPct: rootEl.querySelector('#hudBoostPct'),
    hudBoostBar: rootEl.querySelector('#hudBoostBar'),
    touchControls: rootEl.querySelector('#touchControls'),
    countdownBanner: rootEl.querySelector('#countdownBanner'),
    countdownText: rootEl.querySelector('#countdownText'),
    titleOverlay: rootEl.querySelector('#titleOverlay'),
    titleBest: rootEl.querySelector('#titleBest'),
    swatchRow: rootEl.querySelector('#swatchRow'),
    pauseOverlay: rootEl.querySelector('#pauseOverlay'),
    finishOverlay: rootEl.querySelector('#finishOverlay'),
    finishBadge: rootEl.querySelector('#finishBadge'),
    finishTitle: rootEl.querySelector('#finishTitle'),
    finTotal: rootEl.querySelector('#finTotal'),
    finLap: rootEl.querySelector('#finLap'),
    finBest: rootEl.querySelector('#finBest'),
    finPos: rootEl.querySelector('#finPos'),
    btnMute: rootEl.querySelector('#btnMute'),
    btnPause: rootEl.querySelector('#btnPause'),
    btnRespawn: rootEl.querySelector('#btnRespawn'),
  };

  let selectedPaintIdx = 0;
  PAINT_OPTIONS.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch ${idx === 0 ? 'active' : ''}`;
    btn.style.backgroundColor = opt.css;
    btn.title = opt.name;
    btn.addEventListener('click', () => {
      selectedPaintIdx = idx;
      el.swatchRow.querySelectorAll('.swatch').forEach((s, i) => {
        s.classList.toggle('active', i === selectedPaintIdx);
      });
      callbacks.onPaintChange(opt.rgb);
    });
    el.swatchRow.appendChild(btn);
  });

  rootEl.querySelector('#btnPlay').addEventListener('click', callbacks.onPlay);
  rootEl.querySelector('#btnResume').addEventListener('click', callbacks.onResume);
  rootEl.querySelector('#btnRestartPause').addEventListener('click', callbacks.onPlay);
  rootEl.querySelector('#btnQuitTitle').addEventListener('click', callbacks.onTitle);
  rootEl.querySelector('#btnPlayAgain').addEventListener('click', callbacks.onPlay);
  rootEl.querySelector('#btnFinishTitle').addEventListener('click', callbacks.onTitle);
  el.btnPause.addEventListener('click', callbacks.onPause);
  el.btnMute.addEventListener('click', callbacks.onToggleMute);
  el.btnRespawn.addEventListener('click', callbacks.onRespawn);

  // Touch buttons
  el.touchControls.querySelectorAll('[data-key]').forEach((btn) => {
    const key = btn.getAttribute('data-key');
    const set = (active) => (e) => {
      e.preventDefault();
      callbacks.onTouchInput(key, active);
    };
    btn.addEventListener('pointerdown', set(true));
    btn.addEventListener('pointerup', set(false));
    btn.addEventListener('pointercancel', set(false));
    btn.addEventListener('pointerleave', set(false));
  });

  return {
    setPhase(phase) {
      el.titleOverlay.classList.toggle('hidden', phase !== 'title');
      el.pauseOverlay.classList.toggle('hidden', phase !== 'paused');
      el.finishOverlay.classList.toggle('hidden', phase !== 'finished');
      el.countdownBanner.classList.toggle('hidden', phase !== 'countdown');
      el.hudActive.classList.toggle('hidden', phase !== 'countdown' && phase !== 'racing');
      el.touchControls.classList.toggle('hidden', phase !== 'racing');
    },
    setCountdown(label) {
      el.countdownText.textContent = label;
    },
    setTitleBest(bestSec) {
      el.titleBest.textContent = `Best Race Time: ${formatTime(bestSec)}`;
    },
    setMuted(muted) {
      el.btnMute.textContent = muted ? '🔇' : '🔊';
    },
    updateTelemetry({ speedKmh, lap, totalLaps, position, totalRacers, boost }) {
      el.hudSpeed.textContent = String(Math.round(speedKmh));
      el.hudLap.textContent = `${Math.max(1, Math.min(totalLaps, lap))}/${totalLaps}`;
      el.hudPos.textContent = `${ordinal(position)} / ${totalRacers}`;
      const pct = Math.max(0, Math.min(100, Math.round(boost)));
      el.hudBoostPct.textContent = `${pct}%`;
      el.hudBoostBar.style.width = `${pct}%`;
    },
    setFinishStats({ totalTime, bestLap, bestRecord, position, isNewBest }) {
      el.finishBadge.textContent = isNewBest ? 'NEW TRACK RECORD!' : 'RACE COMPLETE';
      el.finishTitle.textContent = `FINISHED #${position}`;
      el.finTotal.textContent = formatTime(totalTime);
      el.finLap.textContent = formatTime(bestLap);
      el.finBest.textContent = formatTime(bestRecord);
      el.finPos.textContent = `#${position} / 4`;
    },
    destroy() {
      rootEl.innerHTML = '';
    },
  };
}
