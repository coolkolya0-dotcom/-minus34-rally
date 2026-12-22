// =========================================================
// -34° RALLY | REALISTIC COCKPIT, MIRRORS, DAY/NIGHT & AUDIO
// =========================================================

const cfg = {
  timeOfDay: 'night',
  renderScale: 0.90,
  fov: 72,
  mirrorMode: 2, // 0 = выкл, 2 = 30 FPS (раз в 2 кадра), 1 = 60 FPS
  mirrorRes: 256,
  shadowRes: 1024,
  drawDist: 250,
  treeDensity: 1.0,
  snowCount: 1800,
  fpsLimit: 60,
  wipersOn: true,
  soundVol: 0.80
};

const state = {
  playing: false,
  paused: false,
  mode: 'endless',
  finished: false,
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
  if (!audioCtx || cfg.soundVol <= 0.01) return;
  const now = audioCtx.currentTime;
  const bufSize = Math.floor(audioCtx.sampleRate * 0.14);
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
  popGain.gain.setValueAtTime(0.32 * cfg.soundVol, now);
  popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

  noise.connect(popFilter);
  popFilter.connect(popGain);
  popGain.connect(audioCtx.destination);
  noise.start(now);
}

function updateAudio() {
  if (!audioCtx || !engineGain) return;
  if (cfg.soundVol <= 0.01 || !state.playing || state.paused) {
    engineGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.06);
    turboGain.gain.setTargetAtTime(0.0, audioCtx.currentTime, 0.06);
    return;
  }
  const now = audioCtx.currentTime;
  const baseFreq = 32 + (state.rpm / 7500) * 145;
  engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
  engineOsc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.04);

  const load = (input.gas ? 0.16 : 0.075) * cfg.soundVol;
  engineGain.gain.setTargetAtTime(load, now, 0.05);

  const turboLevel = input.gas && state.rpm > 3400 ? ((state.rpm - 3400) / 4100) * 0.035 * cfg.soundVol : 0.0;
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

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// === ПРОЦЕДУРНЫЕ PBR-ТЕКСТУРЫ ===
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

// === ОСВЕЩЕНИЕ И НЕБО ===
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.2);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 0.0);
sunLight.position.set(45, 70, 35);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = cfg.shadowRes;
sunLight.shadow.mapSize.height = cfg.shadowRes;
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 180;
const shadowBound = 55;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
scene.add(sunLight);
scene.add(sunLight.target);

const carGroup = new THREE.Group();
scene.add(carGroup);
carGroup.add(camera);
camera.position.set(-0.34, 1.15, 0.14);

const headLightL = new THREE.SpotLight(0xeef6ff, 4.2, 145, Math.PI * 0.25, 0.55, 1.1);
headLightL.position.set(-0.66, 0.72, -1.85);
headLightL.target.position.set(-1.6, 0.1, -38);
carGroup.add(headLightL, headLightL.target);

const headLightR = new THREE.SpotLight(0xeef6ff, 4.2, 145, Math.PI * 0.25, 0.55, 1.1);
headLightR.position.set(0.66, 0.72, -1.85);
headLightR.target.position.set(1.6, 0.1, -38);
carGroup.add(headLightR, headLightR.target);

const cabinLight = new THREE.PointLight(0x00a8ff, 0.45, 1.8);
cabinLight.position.set(-0.1, 1.05, -0.25);
carGroup.add(cabinLight);

// === РЕАЛИСТИЧНЫЙ КОКПИТ BMW M-СЕРИИ ===
const cockpit = new THREE.Group();
carGroup.add(cockpit);

const matLeather = new THREE.MeshStandardMaterial({
  map: leatherTex, bumpMap: leatherTex, bumpScale: 0.004, roughness: 0.68, metalness: 0.08
});
const matCarbon = new THREE.MeshStandardMaterial({
  map: carbonTex, roughness: 0.28, metalness: 0.65
});
const matChrome = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.85 });
const matAmbient = new THREE.MeshBasicMaterial({ color: 0x00a8ff });

const dashMain = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.32, 0.62), matLeather);
dashMain.position.set(0, 0.74, -0.58);
cockpit.add(dashMain);

const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 1.15), matLeather);
doorPanel.position.set(-0.79, 0.76, -0.25);
cockpit.add(doorPanel);

const doorAmbient = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.012, 0.95), matAmbient);
doorAmbient.position.set(-0.72, 0.86, -0.22);
cockpit.add(doorAmbient);

const carbonBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 0.04), matCarbon);
carbonBar.position.set(0, 0.83, -0.28);
cockpit.add(carbonBar);

const dashAmbient = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.01, 0.045), matAmbient);
dashAmbient.position.set(0, 0.80, -0.275);
cockpit.add(dashAmbient);

const dashCanvas = document.createElement('canvas');
dashCanvas.width = 640;
dashCanvas.height = 192;
const dCtx = dashCanvas.getContext('2d');
const dashTex = new THREE.CanvasTexture(dashCanvas);

const curvedDisplay = new THREE.Mesh(
  new THREE.BoxGeometry(0.76, 0.165, 0.02),
  new THREE.MeshBasicMaterial({ map: dashTex })
);
curvedDisplay.position.set(-0.16, 0.96, -0.45);
curvedDisplay.rotation.x = -0.12;
curvedDisplay.rotation.y = 0.09;
cockpit.add(curvedDisplay);

const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.08), matLeather);
pillarL.position.set(-0.75, 1.18, -0.35);
pillarL.rotation.set(0.48, 0, -0.11);
cockpit.add(pillarL);

const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.08), matLeather);
pillarR.position.set(0.75, 1.18, -0.35);
pillarR.rotation.set(0.48, 0, 0.11);
cockpit.add(pillarR);

const roofHeader = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 0.26), matLeather);
roofHeader.position.set(0, 1.45, -0.14);
cockpit.add(roofHeader);

// === ЖИВЫЕ ЗЕРКАЛА ЗАДНЕГО ВИДА ===
const mirrorTargetRear = new THREE.WebGLRenderTarget(cfg.mirrorRes, cfg.mirrorRes);
const mirrorTargetSide = new THREE.WebGLRenderTarget(cfg.mirrorRes, cfg.mirrorRes);

const mirrorCamRear = new THREE.PerspectiveCamera(52, 2.6, 0.2, 130);
mirrorCamRear.position.set(0, 1.25, 0.4);
mirrorCamRear.rotation.y = Math.PI;
carGroup.add(mirrorCamRear);

const mirrorCamSide = new THREE.PerspectiveCamera(48, 1.5, 0.2, 130);
mirrorCamSide.position.set(-0.88, 0.98, -0.25);
mirrorCamSide.rotation.y = Math.PI - 0.14;
carGroup.add(mirrorCamSide);

const rearMirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.028), matCarbon);
rearMirrorFrame.position.set(0.02, 1.34, -0.24);
rearMirrorFrame.rotation.y = -0.16;
cockpit.add(rearMirrorFrame);

const rearMirrorGlass = new THREE.Mesh(
  new THREE.PlaneGeometry(0.22, 0.056),
  new THREE.MeshBasicMaterial({ map: mirrorTargetRear.texture })
);
rearMirrorGlass.position.set(0.02, 1.34, -0.224);
rearMirrorGlass.rotation.y = -0.16;
rearMirrorGlass.scale.x = -1;
cockpit.add(rearMirrorGlass);

const sideMirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.105, 0.09), matCarbon);
sideMirrorHousing.position.set(-0.85, 0.96, -0.42);
sideMirrorHousing.rotation.y = 0.28;
cockpit.add(sideMirrorHousing);

const sideMirrorGlass = new THREE.Mesh(
  new THREE.PlaneGeometry(0.155, 0.085),
  new THREE.MeshBasicMaterial({ map: mirrorTargetSide.texture })
);
sideMirrorGlass.position.set(-0.845, 0.96, -0.372);
sideMirrorGlass.rotation.y = 0.28;
sideMirrorGlass.scale.x = -1;
cockpit.add(sideMirrorGlass);

// === ЛОБОВОЕ СТЕКЛО СО СНЕГОМ И ДВОРНИКАМИ ===
const glassCanvas = document.createElement('canvas');
glassCanvas.width = 512;
glassCanvas.height = 256;
const gCtx = glassCanvas.getContext('2d');
const glassTex = new THREE.CanvasTexture(glassCanvas);

function paintWindshieldSnow() {
  gCtx.clearRect(0, 0, 512, 256);
  const grad = gCtx.createRadialGradient(256, 155, 90, 256, 130, 270);
  grad.addColorStop(0, 'rgba(220, 235, 255, 0.0)');
  grad.addColorStop(0.75, 'rgba(220, 235, 255, 0.16)');
  grad.addColorStop(1, 'rgba(235, 245, 255, 0.48)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    const inWiperZone = y > 65 && y < 235 && x > 65 && x < 445;
    if (!inWiperZone || Math.random() > 0.85) {
      gCtx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      gCtx.beginPath();
      gCtx.arc(x, y, 1 + Math.random() * 1.8, 0, Math.PI * 2);
      gCtx.fill();
    }
  }
  glassTex.needsUpdate = true;
}
paintWindshieldSnow();

const windshield = new THREE.Mesh(
  new THREE.PlaneGeometry(1.44, 0.62),
  new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, depthWrite: false, opacity: 0.72 })
);
windshield.position.set(0, 1.15, -0.52);
windshield.rotation.x = -0.48;
cockpit.add(windshield);

const wiperPivotL = new THREE.Group();
wiperPivotL.position.set(-0.42, 0.90, -0.64);
cockpit.add(wiperPivotL);
const wiperBladeL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.012), matLeather);
wiperBladeL.position.set(0.22, 0.02, 0);
wiperPivotL.add(wiperBladeL);

const wiperPivotR = new THREE.Group();
wiperPivotR.position.set(0.06, 0.90, -0.64);
cockpit.add(wiperPivotR);
const wiperBladeR = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.012), matLeather);
wiperBladeR.position.set(0.21, 0.02, 0);
wiperPivotR.add(wiperBladeR);

// === СПОРТИВНЫЙ РУЛЬ BMW M ===
const wheelGroup = new THREE.Group();
wheelGroup.position.set(-0.34, 0.86, -0.25);
wheelGroup.rotation.x = -0.34;
cockpit.add(wheelGroup);

const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.019, 14, 36), matLeather);
wheelGroup.add(wheelRim);

const zeroMark = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0xff2a55 }));
zeroMark.position.set(0, 0.155, 0);
wheelGroup.add(zeroMark);

const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.036, 22), matCarbon);
wheelHub.rotation.x = Math.PI / 2;
wheelGroup.add(wheelHub);

const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.018), matCarbon);
spokeL.position.set(-0.075, -0.008, 0);
wheelGroup.add(spokeL);

const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.018), matCarbon);
spokeR.position.set(0.075, -0.008, 0);
wheelGroup.add(spokeR);

const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, 0.018), matCarbon);
spokeB.position.set(0, -0.085, 0);
wheelGroup.add(spokeB);

const paddleL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.085, 0.01), matChrome);
paddleL.position.set(-0.105, 0.03, -0.025);
wheelGroup.add(paddleL);

const paddleR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.085, 0.01), matChrome);
paddleR.position.set(0.105, 0.03, -0.025);
wheelGroup.add(paddleR);

const hood = new THREE.Mesh(
  new THREE.BoxGeometry(1.48, 0.07, 1.38),
  new THREE.MeshStandardMaterial({ color: 0x161e2b, roughness: 0.22, metalness: 0.78 })
);
hood.position.set(0, 0.75, -1.35);
hood.rotation.x = 0.055;
cockpit.add(hood);

// === ПРОЦЕДУРНАЯ ЗИМНЯЯ ТРАССА И ХВОЙНЫЙ ЛЕС ===
function roadCenterX(z) {
  return Math.sin(z * 0.0062) * 40 + Math.sin(z * 0.0165) * 14 + Math.cos(z * 0.0028) * 26;
}

function roadSlope(z) {
  const dz = 1.0;
  return (roadCenterX(z - dz) - roadCenterX(z + dz)) / (2 * dz);
}

const SEG_COUNT = 135;
const SEG_LEN = 4.0;
const ROAD_WIDTH = 9.4;
const segments = [];
const allTrees = [];

const matRoad = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.62, metalness: 0.12 });
const matBank = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.94 });
const matTrunk = new THREE.MeshStandardMaterial({ color: 0x261812, roughness: 0.95 });
const matFoliage = new THREE.MeshStandardMaterial({ map: pineTex, roughness: 0.88 });
const matPost = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
const matReflector = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

for (let i = 0; i < SEG_COUNT; i++) {
  const g = new THREE.Group();

  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, SEG_LEN + 0.15), matRoad);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.receiveShadow = true;
  g.add(roadMesh);

  const bankL = new THREE.Mesh(new THREE.BoxGeometry(34, 0.65, SEG_LEN + 0.15), matBank);
  bankL.position.set(-ROAD_WIDTH / 2 - 17, 0.24, 0);
  bankL.receiveShadow = true;
  g.add(bankL);

  const bankR = new THREE.Mesh(new THREE.BoxGeometry(34, 0.65, SEG_LEN + 0.15), matBank);
  bankR.position.set(ROAD_WIDTH / 2 + 17, 0.24, 0);
  bankR.receiveShadow = true;
  g.add(bankR);

  if (i % 5 === 0) {
    for (let s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.95, 0.06), matPost);
      post.position.set(s * (ROAD_WIDTH / 2 + 0.35), 0.45, 0);
      const ref = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.07), matReflector);
      ref.position.set(s * (ROAD_WIDTH / 2 + 0.35), 0.78, 0);
      g.add(post, ref);
    }
  }

  for (let t = 0; t < 6; t++) {
    const side = t % 2 === 0 ? -1 : 1;
    const distFromRoad = ROAD_WIDTH / 2 + 2.2 + Math.random() * 22;
    const tree = new THREE.Group();

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 2.4, 6), matTrunk);
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let tier = 0; tier < 4; tier++) {
      const r = 1.85 - tier * 0.36;
      const h = 2.6 - tier * 0.25;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), matFoliage);
      cone.position.y = 2.4 + tier * 1.35;
      cone.rotation.y = tier * 0.7;
      cone.castShadow = true;
      tree.add(cone);
    }

    const scale = 0.8 + Math.random() * 0.85;
    tree.scale.set(scale, scale, scale);
    tree.position.set(side * distFromRoad, 0, (Math.random() - 0.5) * SEG_LEN);
    tree.userData.rand = Math.random();
    g.add(tree);
    allTrees.push(tree);
  }

  scene.add(g);
  segments.push(g);
}

// === СНЕГОПАД ===
const MAX_SNOW = 2400;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(MAX_SNOW * 3);
for (let i = 0; i < MAX_SNOW; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 42;
  snowPos[i * 3 + 1] = Math.random() * 14;
  snowPos[i * 3 + 2] = -Math.random() * 50;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
snowGeo.setDrawRange(0, cfg.snowCount);
const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.88 });
const snowPoints = new THREE.Points(snowGeo, snowMat);
scene.add(snowPoints);

// === ДЕНЬ И НОЧЬ ===
function setTimeOfDay(mode) {
  cfg.timeOfDay = mode;
  const isDay = mode === 'day';

  if (isDay) {
    scene.background = new THREE.Color(0xcbd5e1);
    scene.fog = new THREE.FogExp2(0xcbd5e1, 1.75 / cfg.drawDist);
    hemiLight.color.setHex(0xf8fafc);
    hemiLight.groundColor.setHex(0x94a3b8);
    hemiLight.intensity = 1.1;
    sunLight.intensity = 1.5;
    headLightL.intensity = 0.0;
    headLightR.intensity = 0.0;
    cabinLight.intensity = 0.05;
    renderer.toneMappingExposure = 1.0;
  } else {
    scene.background = new THREE.Color(0x030509);
    scene.fog = new THREE.FogExp2(0x030509, 2.2 / cfg.drawDist);
    hemiLight.color.setHex(0x1e293b);
    hemiLight.groundColor.setHex(0x060911);
    hemiLight.intensity = 0.18;
    sunLight.intensity = 0.0;
    headLightL.intensity = 4.2;
    headLightR.intensity = 4.2;
    cabinLight.intensity = 0.45;
    renderer.toneMappingExposure = 1.25;
  }

  const valTod = document.getElementById('valTod');
  if (valTod) valTod.textContent = isDay ? 'День' : 'Ночь';

  const hudTodBtn = document.getElementById('hudTodBtn');
  if (hudTodBtn) hudTodBtn.textContent = isDay ? '🌙' : '☀️';

  const optDay = document.getElementById('optDay');
  const optNight = document.getElementById('optNight');
  const menuDayBtn = document.getElementById('menuDayBtn');
  const menuNightBtn = document.getElementById('menuNightBtn');
  if (optDay) optDay.classList.toggle('active', isDay);
  if (optNight) optNight.classList.toggle('active', !isDay);
  if (menuDayBtn) menuDayBtn.classList.toggle('active', isDay);
  if (menuNightBtn) menuNightBtn.classList.toggle('active', !isDay);
}

function toggleTimeOfDay() {
  setTimeOfDay(cfg.timeOfDay === 'day' ? 'night' : 'day');
}

function toggleWipers() {
  cfg.wipersOn = !cfg.wipersOn;
  const btn = document.getElementById('hudWiperBtn');
  if (btn) btn.style.opacity = cfg.wipersOn ? '1' : '0.45';
}

// === НАСТРОЙКИ ГРАФИКИ И КАМЕРЫ ===
function setActiveSeg(cardIdx, btnIdx) {
  const cards = document.querySelectorAll('#settingsOverlay .card');
  if (!cards[cardIdx]) return;
  const btns = cards[cardIdx].querySelectorAll('.seg');
  btns.forEach((b, i) => b.classList.toggle('active', i === btnIdx));
}

function applyPreset(level) {
  const map = { low: ['Низко', 0], med: ['Средне', 1], high: ['Высоко', 2], ultra: ['Ультра', 3] };
  document.getElementById('valPreset').textContent = map[level][0];
  setActiveSeg(1, map[level][1]);

  if (level === 'low') {
    document.getElementById('rngScale').value = 70;
    document.getElementById('rngDraw').value = 150;
    document.getElementById('rngTrees').value = 50;
    setMirrorMode(0); setShadows(0);
    cfg.snowCount = 300;
  } else if (level === 'med') {
    document.getElementById('rngScale').value = 85;
    document.getElementById('rngDraw').value = 210;
    document.getElementById('rngTrees').value = 80;
    setMirrorMode(2); setShadows(512);
    cfg.snowCount = 900;
  } else if (level === 'high') {
    document.getElementById('rngScale').value = 90;
    document.getElementById('rngDraw').value = 250;
    document.getElementById('rngTrees').value = 100;
    setMirrorMode(2); setShadows(1024);
    cfg.snowCount = 1800;
  } else if (level === 'ultra') {
    document.getElementById('rngScale').value = 110;
    document.getElementById('rngDraw').value = 390;
    document.getElementById('rngTrees').value = 140;
    setMirrorMode(1); setShadows(2048);
    cfg.snowCount = 2400;
  }
  snowGeo.setDrawRange(0, cfg.snowCount);
  syncSettings();
}

function setFpsLimit(fps) {
  cfg.fpsLimit = fps;
  document.getElementById('valFps').textContent = fps === 0 ? 'Без лимита' : String(fps);
  const idx = fps === 30 ? 0 : fps === 60 ? 1 : 2;
  setActiveSeg(3, idx);
}

function setMirrorMode(mode) {
  cfg.mirrorMode = mode;
  const labels = { 0: 'Выкл', 2: '30 FPS', 1: '60 FPS' };
  document.getElementById('valMirrors').textContent = labels[mode];
  const idx = mode === 0 ? 0 : mode === 2 ? 1 : 2;
  setActiveSeg(4, idx);
  rearMirrorGlass.visible = mode > 0;
  sideMirrorGlass.visible = mode > 0;
}

function setShadows(res) {
  cfg.shadowRes = res;
  const labels = { 0: 'Выкл', 512: 'Низкие', 1024: 'Средние', 2048: 'Высокие' };
  document.getElementById('valShadows').textContent = labels[res];
  const idx = res === 0 ? 0 : res === 512 ? 1 : res === 1024 ? 2 : 3;
  setActiveSeg(5, idx);

  renderer.shadowMap.enabled = res > 0;
  sunLight.castShadow = res > 0;
  if (res > 0) {
    sunLight.shadow.mapSize.set(res, res);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
}

function syncSettings() {
  const sc = parseInt(document.getElementById('rngScale').value, 10);
  const lensMm = parseInt(document.getElementById('rngFov').value, 10);
  const dist = parseInt(document.getElementById('rngDraw').value, 10);
  const treesPct = parseInt(document.getElementById('rngTrees').value, 10);
  const soundPct = parseInt(document.getElementById('rngSound').value, 10);

  cfg.renderScale = sc / 100;
  cfg.fov = Math.round(1300 / lensMm);
  cfg.drawDist = dist;
  cfg.treeDensity = treesPct / 150;
  cfg.soundVol = soundPct / 100;

  document.getElementById('valScale').textContent = sc + '%';
  document.getElementById('valFov').textContent = lensMm + ' мм';
  document.getElementById('valDraw').textContent = dist + ' м';
  document.getElementById('valTrees').textContent = treesPct + '%';
  document.getElementById('valSound').textContent = soundPct === 0 ? 'Выкл' : `Вкл (${soundPct}%)`;

  for (let i = 0; i < allTrees.length; i++) {
    allTrees[i].visible = allTrees[i].userData.rand <= cfg.treeDensity;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * cfg.renderScale);
  camera.fov = cfg.fov;
  camera.far = cfg.drawDist;
  camera.updateProjectionMatrix();
  setTimeOfDay(cfg.timeOfDay);
}

// === УПРАВЛЕНИЕ И ИНТЕРФЕЙС ===
function bindPad(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  const down = (e) => { e.preventDefault(); initAudio(); input[key] = true; el.classList.add('pressed'); };
  const up = (e) => { e.preventDefault(); input[key] = false; el.classList.remove('pressed'); };
  el.addEventListener('touchstart', down, { passive: false });
  el.addEventListener('touchend', up, { passive: false });
  el.addEventListener('touchcancel', up, { passive: false });
  el.addEventListener('mousedown', down);
  el.addEventListener('mouseup', up);
  el.addEventListener('mouseleave', up);
}

bindPad('btnLeft', 'left');
bindPad('btnRight', 'right');
bindPad('btnGas', 'gas');
bindPad('btnBrake', 'brake');
bindPad('btnHandbrake', 'handbrake');

function startRally(mode) {
  initAudio();
  state.mode = mode;
  state.playing = true;
  state.paused = false;
  state.finished = false;
  document.getElementById('mainMenu').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  restartRun();
}

function restartRun() {
  state.dist = 0;
  state.time = 0;
  state.speed = 0;
  state.finished = false;
  state.z = 0;
  state.x = roadCenterX(0);
  state.heading = Math.atan(roadSlope(0));
  state.velAngle = state.heading;
  state.slipAng = 0;
  state.driftDeg = 0;
  state.driftDist = 0;
  input.left = input.right = input.gas = input.brake = input.handbrake = false;
  closeMenu();
}

function openMenu(fromPause) {
  state.paused = true;
  document.getElementById('modalTitle').textContent = fromPause ? 'Пауза' : 'Графика, оптика и звук';
  document.getElementById('pauseFooter').style.display = fromPause ? 'flex' : 'none';
  document.getElementById('settingsOverlay').style.display = 'block';
}

function closeMenu() {
  state.paused = false;
  document.getElementById('settingsOverlay').style.display = 'none';
}

function backToMainMenu() {
  state.playing = false;
  state.paused = false;
  document.getElementById('settingsOverlay').style.display = 'none';
  document.getElementById('hud').style.display = 'none';
  document.getElementById('mainMenu').style.display = 'flex';
}

// === ЦИФРОВАЯ ПРИБОРНАЯ ПАНЕЛЬ ===
function updateDashboard() {
  const kmh = Math.round(Math.abs(state.speed) * 3.6);
  dCtx.fillStyle = '#060911';
  dCtx.fillRect(0, 0, 640, 192);

  const rpmPct = Math.min(1, Math.max(0, (state.rpm - 850) / 6650));
  const grad = dCtx.createLinearGradient(28, 0, 612, 0);
  grad.addColorStop(0, '#00a8ff');
  grad.addColorStop(0.65, '#38bdf8');
  grad.addColorStop(0.85, '#f59e0b');
  grad.addColorStop(1, '#ff2a55');

  dCtx.fillStyle = 'rgba(255,255,255,0.08)';
  dCtx.fillRect(28, 24, 584, 14);
  dCtx.fillStyle = grad;
  dCtx.fillRect(28, 24, 584 * rpmPct, 14);

  dCtx.fillStyle = '#ffffff';
  dCtx.font = '300 66px -apple-system, sans-serif';
  dCtx.textAlign = 'center';
  dCtx.fillText(kmh, 165, 134);

  dCtx.fillStyle = '#94a3b8';
  dCtx.font = '600 16px -apple-system, sans-serif';
  dCtx.fillText('КМ/Ч', 165, 162);

  dCtx.strokeStyle = '#ff2a55';
  dCtx.lineWidth = 3;
  dCtx.strokeRect(295, 76, 62, 72);
  dCtx.fillStyle = '#ffffff';
  dCtx.font = 'bold 42px -apple-system, sans-serif';
  dCtx.fillText(state.gear, 326, 128);

  dCtx.fillStyle = '#00a8ff'; dCtx.fillRect(405, 84, 8, 56);
  dCtx.fillStyle = '#1d4ed8'; dCtx.fillRect(416, 84, 8, 56);
  dCtx.fillStyle = '#ff2a55'; dCtx.fillRect(427, 84, 8, 56);

  dCtx.fillStyle = '#e2e8f0';
  dCtx.font = '500 28px -apple-system, sans-serif';
  dCtx.fillText('−34°C', 525, 122);

  dashTex.needsUpdate = true;
}

// === ФИЗИКА ДРИФТА И ОБНОВЛЕНИЕ МИРА ===
let lastFrame = performance.now();
let frameCounter = 0;
let fpsTimer = 0;
let fpsFrames = 0;
let currentFps = 60;

function stepPhysics(dt) {
  if (state.lastGas && !input.gas && state.rpm > 4500) {
    triggerExhaustPop();
  }
  state.lastGas = input.gas;

  const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  state.steer += (targetSteer - state.steer) * Math.min(1, dt * 9.5);
  wheelGroup.rotation.z = state.steer * 1.45;

    // === НЕДРИФТОВАЯ ФИЗИКА: машина едет туда, куда смотрят колёса ===
  const maxSpd = 46;
  const WHEELBASE = 2.7;
  const MU_ROAD = 0.62;
  const MU_BRAKE = 0.50;

  if (state.finished) {
    state.speed -= dt * 25;
    if (state.speed < 0) state.speed = 0;
  } else if (input.brake) {
    if (state.speed > 0.2) state.speed -= MU_BRAKE * 9.81 * dt * 1.1;
    else state.speed -= dt * 4.0;
  } else if (input.gas) {
    const accel = 9.0 * Math.max(0, 1 - state.speed / maxSpd);
    state.speed += accel * dt * (state.speed < 0 ? 2.5 : 1.0);
  } else {
    const drag = 0.9 + state.speed * 0.045;
    state.speed -= Math.sign(state.speed) * Math.min(Math.abs(state.speed), drag * dt);
  }
  if (input.handbrake && state.speed > 0) {
    state.speed -= 6.0 * dt;
  }
  state.speed = Math.max(-8, Math.min(maxSpd, state.speed));

  const v = state.speed;
  const av = Math.abs(v);
  const maxWheelAngle = 0.46 / (1 + Math.pow(av / 21, 2)) + 0.035;
  const wheelAngle = state.steer * maxWheelAngle;

  let yawRate = (v * Math.tan(wheelAngle)) / WHEELBASE;

  const aLatMax = MU_ROAD * 9.81 * (input.handbrake ? 0.75 : 1.0) *
                  (input.gas && av > 20 ? 0.94 : 1.0);
  const aLatWant = Math.abs(v * yawRate);
  let overLimit = 0;
  if (aLatWant > aLatMax && av > 0.5) {
    yawRate = Math.sign(yawRate) * aLatMax / av;
    overLimit = Math.min(1, (aLatWant - aLatMax) / aLatMax);
  }
  state.heading += yawRate * dt;

  const slipTarget = -Math.sign(yawRate || 1) * overLimit * 0.22 *
                     (input.handbrake ? 1.8 : 1.0);
  state.slipAng = (state.slipAng || 0) + (slipTarget - (state.slipAng || 0)) * Math.min(1, dt * 6);
  state.velAngle = state.heading + state.slipAng;

  state.x -= Math.sin(state.velAngle) * state.speed * dt;
  state.z -= Math.cos(state.velAngle) * state.speed * dt;
  state.dist = Math.max(0, -state.z);
  if (!state.finished) state.time += dt;

  if (state.mode === 'sprint' && state.dist >= 2500 && !state.finished) {
    state.finished = true;
  }

  const slip = state.heading - state.velAngle;
  const deg = Math.round(Math.abs(slip) * (180 / Math.PI));
  const driftPanel = document.getElementById('driftPanel');
  if (deg >= 10 && state.speed > 6.5) {
    state.driftDeg = deg;
    state.driftDist += state.speed * dt;
    driftPanel.classList.add('active');
    document.getElementById('driftVal').textContent = `${state.driftDeg}° · ${state.driftDist.toFixed(1)} м`;
  } else {
    state.driftDist = 0;
    driftPanel.classList.remove('active');
  }

  const kmh = Math.round(Math.abs(state.speed) * 3.6);
  state.gear = kmh < 34 ? 1 : kmh < 66 ? 2 : kmh < 102 ? 3 : kmh < 138 ? 4 : 5;
  const gMin = [0, 0, 30, 62, 98, 134][state.gear];
  const gMax = [0, 36, 70, 108, 144, 180][state.gear];
  state.rpm = 1050 + ((kmh - gMin) / (gMax - gMin)) * 5850 + (input.gas ? 550 : 0);

  carGroup.position.set(state.x, 0, state.z);
  carGroup.rotation.y = state.heading;
  camera.rotation.z = -state.steer * 0.022 + slip * 0.16;

  sunLight.position.set(state.x + 45, 70, state.z + 35);
  sunLight.target.position.set(state.x, 0, state.z - 20);

  const baseIdx = Math.floor(-state.z / SEG_LEN) - 12;
  for (let i = 0; i < SEG_COUNT; i++) {
    const idx = baseIdx + i;
    const z = -idx * SEG_LEN;
    segments[i].position.set(roadCenterX(z), 0, z);
    segments[i].rotation.y = Math.atan(roadSlope(z));
  }

  const posArr = snowGeo.attributes.position.array;
  for (let i = 0; i < cfg.snowCount; i++) {
    posArr[i * 3 + 1] -= dt * 4.2;
    if (posArr[i * 3 + 1] < 0) {
      posArr[i * 3] = state.x + (Math.random() - 0.5) * 42;
      posArr[i * 3 + 1] = 12 + Math.random() * 4;
      posArr[i * 3 + 2] = state.z - Math.random() * 50;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;

  if (cfg.wipersOn) {
    state.wiperPhase += dt * 4.2;
    const ang = Math.max(0, Math.sin(state.wiperPhase)) * 1.15;
    wiperPivotL.rotation.z = -ang;
    wiperPivotR.rotation.z = -ang;
  }

  const futureSlope = roadSlope(state.z - 46) - roadSlope(state.z);
  const pnDir = document.getElementById('pnDir');
  const pnSpd = document.getElementById('pnSpd');
  if (state.finished) {
    pnDir.textContent = 'Финиш 2,5 км!';
    pnSpd.textContent = 'Нажмите ⏸️ для рестарта';
  } else if (futureSlope > 0.16) {
    pnDir.textContent = 'Влево';
    pnSpd.textContent = futureSlope > 0.34 ? '~ 55 км/ч' : '~ 80 км/ч';
  } else if (futureSlope < -0.16) {
    pnDir.textContent = 'Вправо';
    pnSpd.textContent = futureSlope < -0.34 ? '~ 55 км/ч' : '~ 80 км/ч';
  } else {
    pnDir.textContent = 'Прямо';
    pnSpd.textContent = '~ 110 км/ч';
  }

  document.getElementById('hudSpeed').textContent = kmh;
  document.getElementById('hudGear').textContent = state.gear;
  document.getElementById('hudDist').textContent = Math.round(state.dist) + ' м';

  const mins = Math.floor(state.time / 60);
  const secs = (state.time % 60).toFixed(2).padStart(5, '0');
  document.getElementById('hudTime').textContent = `${mins}:${secs}`;

  const todText = cfg.timeOfDay === 'day' ? 'ДЕНЬ' : 'НОЧЬ';
  document.getElementById('hudSub').innerHTML = `${todText} · −34° · <span id="hudFps">${currentFps}</span> FPS`;
}

function renderMirrors() {
  if (cfg.mirrorMode === 0) return;
  if (cfg.mirrorMode === 2 && frameCounter % 2 !== 0) return;

  cockpit.visible = false;
  renderer.setRenderTarget(mirrorTargetRear);
  renderer.render(scene, mirrorCamRear);
  renderer.setRenderTarget(mirrorTargetSide);
  renderer.render(scene, mirrorCamSide);
  renderer.setRenderTarget(null);
  cockpit.visible = true;
}

function animate(now) {
  requestAnimationFrame(animate);

  const rawDt = (now - lastFrame) / 1000;
  if (cfg.fpsLimit > 0 && rawDt < (1 / cfg.fpsLimit) * 0.92) return;
  lastFrame = now;

  fpsTimer += rawDt;
  fpsFrames++;
  if (fpsTimer >= 0.5) {
    currentFps = Math.round(fpsFrames / fpsTimer);
    fpsTimer = 0;
    fpsFrames = 0;
  }

  const dt = Math.min(0.05, rawDt);
  frameCounter++;

  if (state.playing && !state.paused) {
    stepPhysics(dt);
    updateDashboard();
    renderMirrors();
  } else if (!state.playing) {
    // Живой фоновый пролёт камеры в главном меню
    state.z -= dt * 8;
    const cx = roadCenterX(state.z);
    carGroup.position.set(cx, 0, state.z);
    carGroup.rotation.y = Math.atan(roadSlope(state.z));
    const baseIdx = Math.floor(-state.z / SEG_LEN) - 12;
    for (let i = 0; i < SEG_COUNT; i++) {
      const idx = baseIdx + i;
      const z = -idx * SEG_LEN;
      segments[i].position.set(roadCenterX(z), 0, z);
      segments[i].rotation.y = Math.atan(roadSlope(z));
    }
    updateDashboard();
  }

  updateAudio();
  renderer.render(scene, camera);
}

// Первичная инициализация сцены и настроек
syncSettings();
restartRun();
state.playing = false;
requestAnimationFrame(animate);
