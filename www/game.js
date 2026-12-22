<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>−34°</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #030508; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", sans-serif; color: #fff; }
    canvas#gameCanvas { display: block; width: 100%; height: 100%; }

    /* Главное меню в стиле оригинала */
    #mainMenu {
      position: fixed; inset: 0; z-index: 30;
      display: flex; flex-direction: column; justify-content: space-between;
      padding: max(18px, env(safe-area-inset-top)) max(26px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(26px, env(safe-area-inset-left));
      background: radial-gradient(circle at 50% 40%, rgba(10, 15, 24, 0.35), rgba(3, 5, 9, 0.86));
    }
    .menu-top { display: flex; justify-content: space-between; align-items: center; }
    .pill {
      background: rgba(16, 20, 28, 0.68); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 12px; padding: 7px 13px; font-size: 13px; font-weight: 600;
    }
    .menu-center { text-align: center; margin: auto; }
    .game-logo { font-size: 64px; font-weight: 300; letter-spacing: -2px; line-height: 1; text-shadow: 0 4px 24px rgba(0,0,0,0.8); }
    .game-sub { font-size: 12px; letter-spacing: 3px; color: rgba(255,255,255,0.6); text-transform: uppercase; margin-top: 8px; }

    .mode-row { display: flex; gap: 14px; justify-content: center; margin-top: 28px; }
    .mode-btn {
      padding: 13px 26px; border-radius: 14px; font-size: 15px; font-weight: 600; cursor: pointer;
      border: 1px solid rgba(255,255,255,0.22); background: rgba(20, 25, 34, 0.72); color: #fff;
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    }
    .mode-btn.primary { background: rgba(255, 255, 255, 0.92); color: #080b10; border-color: #fff; }
    .mode-btn:active { transform: scale(0.96); }

    .tod-row { display: flex; gap: 8px; justify-content: center; margin-top: 14px; }
    .tod-chip {
      padding: 7px 16px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer;
      background: rgba(16, 20, 28, 0.65); border: 1px solid rgba(255,255,255,0.14); color: rgba(255,255,255,0.75);
    }
    .tod-chip.active { background: rgba(255,255,255,0.2); border-color: #fff; color: #fff; }

    /* HUD */
    #hud { position: fixed; inset: 0; z-index: 10; pointer-events: none; display: none; }
    .hud-top {
      position: absolute; top: max(12px, env(safe-area-inset-top));
      left: max(16px, env(safe-area-inset-left)); right: max(16px, env(safe-area-inset-right));
      display: flex; justify-content: space-between; align-items: flex-start;
    }
    .hud-stats { display: flex; gap: 14px; align-items: baseline; text-shadow: 0 2px 6px rgba(0,0,0,0.85); }
    .hud-dist { font-size: 19px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .hud-time { font-size: 16px; font-weight: 500; color: rgba(255,255,255,0.85); font-variant-numeric: tabular-nums; }
    .hud-sub { font-size: 11px; letter-spacing: 1px; color: rgba(255,255,255,0.55); text-transform: uppercase; margin-top: 2px; }

    .pacenote {
      background: rgba(12, 16, 22, 0.52); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255,255,255,0.12); border-radius: 14px; padding: 7px 18px; text-align: center;
    }
    .pn-dir { font-size: 16px; font-weight: 600; color: #fff; }
    .pn-spd { font-size: 12px; color: rgba(255,255,255,0.68); margin-top: 1px; }

    .hud-btns { display: flex; gap: 10px; pointer-events: auto; }
    .circle-btn {
      width: 42px; height: 42px; border-radius: 50%;
      background: rgba(14, 18, 25, 0.58); border: 1px solid rgba(255,255,255,0.18);
      backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
      color: #fff; font-size: 17px; display: flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .circle-btn:active { transform: scale(0.93); background: rgba(255,255,255,0.22); }

    /* Спидометр и передача слева над кнопками как на скриншоте */
    .speed-cluster {
      position: absolute; left: max(18px, env(safe-area-inset-left)); bottom: calc(max(16px, env(safe-area-inset-bottom)) + 82px);
      display: flex; align-items: center; gap: 10px; text-shadow: 0 2px 10px rgba(0,0,0,0.9);
    }
    .gear-ring {
      width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,0.55);
      display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 600;
      background: rgba(0,0,0,0.35);
    }
    .speed-num { font-size: 40px; font-weight: 300; font-variant-numeric: tabular-nums; line-height: 1; }
    .speed-unit { font-size: 13px; color: rgba(255,255,255,0.75); margin-left: 2px; }

    /* Счётчик заноса справа над педалями как на скриншоте */
    #driftBox {
      position: absolute; right: max(18px, env(safe-area-inset-right)); bottom: calc(max(16px, env(safe-area-inset-bottom)) + 84px);
      text-align: right; opacity: 0; transition: opacity 0.15s; text-shadow: 0 2px 8px rgba(0,0,0,0.9);
    }
    #driftBox.active { opacity: 1; }
    .drift-lbl { font-size: 11px; letter-spacing: 1.5px; color: #f59e0b; font-weight: 700; }
    .drift-val { font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; margin-top: 2px; }

    /* Сенсорные кнопки */
    .controls-left, .controls-right {
      position: absolute; bottom: max(14px, env(safe-area-inset-bottom)); display: flex; gap: 10px; pointer-events: auto;
    }
    .controls-left { left: max(16px, env(safe-area-inset-left)); }
    .controls-right { right: max(16px, env(safe-area-inset-right)); }

    .touch-pad {
      height: 68px; border-radius: 14px;
      background: rgba(18, 22, 30, 0.48); border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center;
      font-size: 18px; font-weight: 500;
    }
    .pad-steer { width: 78px; font-size: 24px; }
    .pad-pedal { width: 76px; }
    .touch-pad span { font-size: 11px; opacity: 0.85; margin-top: 2px; }
    .touch-pad.pressed { background: rgba(255, 255, 255, 0.25); border-color: rgba(255,255,255,0.65); }

    /* Меню паузы и настроек */
    #settingsModal {
      position: fixed; inset: 0; z-index: 40; display: none;
      background: rgba(6, 9, 14, 0.78); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
      padding: max(14px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(22px, env(safe-area-inset-left));
      overflow-y: auto;
    }
    .modal-inner { max-width: 780px; margin: 0 auto; }
    .modal-top { display: flex; justify-content: space-between; align-items: center; padding-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.12); margin-bottom: 14px; }
    .modal-title { font-size: 26px; font-weight: 400; }

    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 12px; }
    .card {
      background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 14px; padding: 12px 14px;
    }
    .card-head { display: flex; justify-content: space-between; font-size: 13px; color: rgba(255,255,255,0.8); margin-bottom: 8px; }
    .card-val { color: #fff; font-weight: 600; }
    .seg { display: flex; gap: 6px; }
    .seg button {
      flex: 1; padding: 7px 6px; border-radius: 9px; border: 1px solid rgba(255,255,255,0.14);
      background: rgba(0,0,0,0.3); color: rgba(255,255,255,0.75); font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .seg button.active { background: #fff; color: #090d14; border-color: #fff; }
    input[type=range] { width: 100%; accent-color: #fff; }

    .modal-bottom { display: flex; gap: 10px; justify-content: flex-end; margin-top: 16px; }
  </style>
</head>
<body>

  <canvas id="gameCanvas"></canvas>

  <div id="mainMenu">
    <div class="menu-top">
      <div class="pill">BMW M-Cockpit · −34°</div>
      <button class="pill" style="cursor:pointer; color:#fff;" onclick="openSettings(false)">⚙️ Графика и камера</button>
    </div>

    <div class="menu-center">
      <div class="game-logo">−34°</div>
      <div class="game-sub">Зимний ралли-симулятор</div>
      <div class="mode-row">
        <button class="mode-btn primary" onclick="startGame('endless')">Бесконечное ралли</button>
        <button class="mode-btn" onclick="startGame('sprint')">Спринт · 2,5 км</button>
      </div>
      <div class="tod-row">
        <button id="menuDayBtn" class="tod-chip" onclick="setTimeOfDay('day')">☀️ День</button>
        <button id="menuNightBtn" class="tod-chip active" onclick="setTimeOfDay('night')">🌙 Ночь</button>
      </div>
    </div>

    <div style="text-align:center; font-size:11px; color:rgba(255,255,255,0.4);">
      Синтезатор звука мотора · Живые зеркала · День и Ночь
    </div>
  </div>

  <div id="hud">
    <div class="hud-top">
      <div>
        <div class="hud-stats">
          <span class="hud-dist" id="hudDist">0 м</span>
          <span class="hud-time" id="hudTime">0:00.00</span>
        </div>
        <div class="hud-sub" id="hudSub">БЕСКОНЕЧНОЕ РАЛЛИ</div>
      </div>

      <div class="pacenote">
        <div class="pn-dir" id="pnDir">Прямо</div>
        <div class="pn-spd" id="pnSpd">~ 110 км/ч</div>
      </div>

      <div class="hud-btns">
        <button class="circle-btn" id="hudTodBtn" onclick="toggleTimeOfDay()" title="День / Ночь">🌙</button>
        <button class="circle-btn" id="hudWiperBtn" onclick="toggleWipers()" title="Дворники">🌧️</button>
        <button class="circle-btn" onclick="openSettings(true)" title="Пауза">⏸️</button>
      </div>
    </div>

    <div class="speed-cluster">
      <div class="gear-ring" id="hudGear">1</div>
      <div>
        <span class="speed-num" id="hudSpeed">0</span>
        <span class="speed-unit">км/ч</span>
      </div>
    </div>

    <div id="driftBox">
      <div class="drift-lbl">ЗАНОС</div>
      <div class="drift-val" id="driftVal">0° · 0.0 м</div>
    </div>

    <div class="controls-left">
      <div class="touch-pad pad-steer" id="btnLeft">‹</div>
      <div class="touch-pad pad-steer" id="btnRight">›</div>
    </div>

    <div class="controls-right">
      <div class="touch-pad pad-pedal" id="btnHandbrake"><span>(P)</span><span>Ручник</span></div>
      <div class="touch-pad pad-pedal" id="btnBrake"><span>⌄</span><span>Тормоз</span></div>
      <div class="touch-pad pad-pedal" id="btnGas"><span>^</span><span>Газ</span></div>
    </div>
  </div>

  <div id="settingsModal">
    <div class="modal-inner">
      <div class="modal-top">
        <div class="modal-title" id="modalTitle">Настройки</div>
        <button class="circle-btn" onclick="closeSettings()">✕</button>
      </div>

      <div class="grid">
        <div class="card">
          <div class="card-head"><span>Время суток</span><span class="card-val" id="lblTod">Ночь</span></div>
          <div class="seg">
            <button id="setDayBtn" onclick="setTimeOfDay('day')">☀️ День</button>
            <button id="setNightBtn" class="active" onclick="setTimeOfDay('night')">🌙 Ночь</button>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><span>Пресет графики</span><span class="card-val" id="lblPreset">Высокое</span></div>
          <div class="seg">
            <button onclick="applyPreset('low')">Низко</button>
            <button onclick="applyPreset('med')">Средне</button>
            <button class="active" onclick="applyPreset('high')">Высоко</button>
            <button onclick="applyPreset('ultra')">Ультра</button>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><span>Масштаб рендера</span><span class="card-val" id="lblScale">90%</span></div>
          <input type="range" id="rngScale" min="55" max="115" step="5" value="90" oninput="syncUI()" />
        </div>

        <div class="card">
          <div class="card-head"><span>Объектив камеры (FOV)</span><span class="card-val" id="lblFov">17 мм (72°)</span></div>
          <input type="range" id="rngFov" min="58" max="86" step="2" value="72" oninput="syncUI()" />
        </div>

        <div class="card">
          <div class="card-head"><span>Отражения в зеркалах</span><span class="card-val" id="lblMirrors">Вкл (Средн.)</span></div>
          <div class="seg">
            <button onclick="setMirrors(0)">Выкл</button>
            <button onclick="setMirrors(128)">Низк.</button>
            <button class="active" onclick="setMirrors(256)">Средн.</button>
            <button onclick="setMirrors(512)">Высок.</button>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><span>Качество теней (День)</span><span class="card-val" id="lblShadows">Средние</span></div>
          <div class="seg">
            <button onclick="setShadows(0)">Выкл</button>
            <button onclick="setShadows(512)">Низк.</button>
            <button class="active" onclick="setShadows(1024)">Средн.</button>
            <button onclick="setShadows(2048)">Высок.</button>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><span>Дальность прорисовки</span><span class="card-val" id="lblDist">260 м</span></div>
          <input type="range" id="rngDist" min="140" max="420" step="20" value="260" oninput="syncUI()" />
        </div>

        <div class="card">
          <div class="card-head"><span>Снегопад и звук</span><span class="card-val" id="lblSound">Звук Вкл</span></div>
          <div class="seg">
            <button onclick="setSnow(0)">Без снега</button>
            <button class="active" onclick="setSnow(1800)">Метель</button>
            <button id="btnSoundToggle" class="active" onclick="toggleSound()">🔊 Звук</button>
          </div>
        </div>
      </div>

      <div class="modal-bottom" id="pauseFooter">
        <button class="mode-btn" onclick="resetCar()">На старт</button>
        <button class="mode-btn" onclick="exitMenu()">В меню</button>
        <button class="mode-btn primary" onclick="closeSettings()">Продолжить</button>
      </div>
    </div>
  </div>

  <script src="three.min.js"></script>
  <script src="game.js"></script>
</body>
</html>
// =========================================================
// -34° RALLY | REALISTIC COCKPIT, MIRRORS, DAY/NIGHT & AUDIO
// =========================================================

const cfg = {
  timeOfDay: 'night',
  renderScale: 0.90,
  fov: 72,
  mirrorRes: 256,
  shadowRes: 1024,
  drawDist: 260,
  snowCount: 1800,
  wipersOn: true,
  soundOn: true
};

const state = {
  playing: false,
  paused: false,
  mode: 'endless',
  dist: 0,
  time: 0,
  speed: 0,
  heading: 0,
  velAngle: 0,
  steer: 0,
  rpm: 950,
  gear: 1,
  driftDeg: 0,
  driftDist: 0,
  x: 0,
  z: 0,
  wiperPhase: 0,
  lastGas: false
};

const input = { left: false, right: false, gas: false, brake: false, handbrake: false };

// === СИНТЕЗАТОР ЗВУКА МОТОРА, ТУРБИНЫ И ВЫХЛОПА (WEB AUDIO) ===
let audioCtx = null;
let engineOsc1 = null, engineOsc2 = null, engineGain = null, turboOsc = null, turboGain = null;

function initAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audioCtx = new AC();

  engineGain = audioCtx.createGain();
  engineGain.gain.value = 0.0;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 340;

  engineOsc1 = audioCtx.createOscillator();
  engineOsc1.type = 'sawtooth';
  engineOsc1.frequency.value = 55;

  engineOsc2 = audioCtx.createOscillator();
  engineOsc2.type = 'triangle';
  engineOsc2.frequency.value = 110;

  engineOsc1.connect(filter);
  engineOsc2.connect(filter);
  filter.connect(engineGain);
  engineGain.connect(audioCtx.destination);

  engineOsc1.start();
  engineOsc2.start();

  // Свист турбины
  turboGain = audioCtx.createGain();
  turboGain.gain.value = 0.0;
  turboOsc = audioCtx.createOscillator();
  turboOsc.type = 'sine';
  turboOsc.frequency.value = 1800;
  turboOsc.connect(turboGain);
  turboGain.connect(audioCtx.destination);
  turboOsc.start();
}

function triggerExhaustPop() {
  if (!audioCtx || !cfg.soundOn) return;
  const now = audioCtx.currentTime;
  const bufSize = audioCtx.sampleRate * 0.14;
  const buffer = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.035));
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;

  const popFilter = audioCtx.createBiquadFilter();
  popFilter.type = 'bandpass';
  popFilter.frequency.value = 260;

  const popGain = audioCtx.createGain();
  popGain.gain.setValueAtTime(0.32, now);
  popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

  noise.connect(popFilter);
  popFilter.connect(popGain);
  popGain.connect(audioCtx.destination);
  noise.start(now);
}

function updateAudio() {
  if (!audioCtx || !engineGain) return;
  if (!cfg.soundOn || !state.playing || state.paused) {
    engineGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.06);
    turboGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.06);
    return;
  }
  const now = audioCtx.currentTime;
  const baseFreq = 32 + (state.rpm / 7500) * 145;
  engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
  engineOsc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.04);

  const load = input.gas ? 0.16 : 0.075;
  engineGain.gain.setTargetAtTime(load, now, 0.05);

  const turboLevel = input.gas && state.rpm > 3400 ? ((state.rpm - 3400) / 4100) * 0.035 : 0.0;
  turboOsc.frequency.setTargetAtTime(1600 + (state.rpm / 7500) * 2600, now, 0.06);
  turboGain.gain.setTargetAtTime(turboLevel, now, 0.06);
}

// === РЕНДЕРЕР И СЦЕНА ===
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * cfg.renderScale);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(cfg.fov, window.innerWidth / window.innerHeight, 0.06, cfg.drawDist);

// === ПРОЦЕДУРНЫЕ PBR-ТЕКСТУРЫ (КОЖА, КАРБОН, ХВОЯ, СНЕЖНАЯ КОЛЕЯ) ===
function makeLeatherTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = 14 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function makeCarbonTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#242933';
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      if ((x + y) % 16 === 0) ctx.fillRect(x, y, 6, 4);
      else ctx.fillRect(x + 2, y + 4, 6, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  return tex;
}

function makeSnowRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfd8e3';
  ctx.fillRect(0, 0, 512, 512);

  // Укатанная ледяная колея
  const gradL = ctx.createLinearGradient(75, 0, 175, 0);
  gradL.addColorStop(0, 'rgba(130, 145, 165, 0)');
  gradL.addColorStop(0.5, 'rgba(110, 128, 150, 0.55)');
  gradL.addColorStop(1, 'rgba(130, 145, 165, 0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(75, 0, 100, 512);

  const gradR = ctx.createLinearGradient(337, 0, 437, 0);
  gradR.addColorStop(0, 'rgba(130, 145, 165, 0)');
  gradR.addColorStop(0.5, 'rgba(110, 128, 150, 0.55)');
  gradR.addColorStop(1, 'rgba(130, 145, 165, 0)');
  ctx.fillStyle = gradR;
  ctx.fillRect(337, 0, 100, 512);

  // Зернистость снега и кристаллики
  for (let i = 0; i < 14000; i++) {
    const bright = Math.random() > 0.45;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.45)' : 'rgba(85,100,120,0.22)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makePineTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d1f16';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const isSnow = y < 95 && Math.random() > 0.38;
    ctx.fillStyle = isSnow ? '#dbeafe' : (Math.random() > 0.5 ? '#163324' : '#09160f');
    ctx.fillRect(x, y, 3, 7);
  }
  return new THREE.CanvasTexture(c);
}

const leatherTex = makeLeatherTexture();
const carbonTex = makeCarbonTexture();
const roadTex = makeSnowRoadTexture();
const pineTex = makePineTexture();
