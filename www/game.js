// ==========================================
// -34° RALLY | DAY & NIGHT + BMW M COCKPIT
// ==========================================

const gfx = {
  timeOfDay: 'night', // 'day' | 'night'
  renderScale: 1.0,
  drawDistance: 260,
  shadowMapSize: 1024,
  treeDensity: 1.0,
  snowCount: 1600,
  ambientHex: 0x00a8ff,
  wipersOn: true
};

const state = {
  playing: false,
  paused: false,
  mode: 'endless', // 'endless' | 'sprint'
  dist: 0,
  time: 0,
  speed: 0,        // м/с
  heading: 0,      // угол корпуса
  velAngle: 0,     // угол вектора скорости
  steer: 0,
  rpm: 900,
  gear: 1,
  driftAngle: 0,
  driftDist: 0,
  carX: 0,
  carZ: 0,
  wiperAngle: 0
};

const input = { left: false, right: false, gas: false, brake: false, handbrake: false };

// Инициализация рендерера
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * gfx.renderScale);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.08, gfx.drawDistance);

// Освещение (День и Ночь)
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 0.25);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff7ed, 0.0);
sunLight.position.set(45, 75, 30);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = gfx.shadowMapSize;
sunLight.shadow.mapSize.height = gfx.shadowMapSize;
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 180;
const d = 55;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);
scene.add(sunLight.target);

// Группа автомобиля и кокпита
const carGroup = new THREE.Group();
scene.add(carGroup);
carGroup.add(camera);
camera.position.set(-0.34, 1.12, 0.15); // Посадка водителя слева

// Фары автомобиля
const headLightL = new THREE.SpotLight(0xe0f2fe, 3.2, 130, Math.PI * 0.24, 0.45, 1.2);
headLightL.position.set(-0.65, 0.72, -1.9);
headLightL.target.position.set(-1.5, 0.2, -35);
carGroup.add(headLightL);
carGroup.add(headLightL.target);

const headLightR = new THREE.SpotLight(0xe0f2fe, 3.2, 130, Math.PI * 0.24, 0.45, 1.2);
headLightR.position.set(0.65, 0.72, -1.9);
headLightR.target.position.set(1.5, 0.2, -35);
carGroup.add(headLightR);
carGroup.add(headLightR.target);

// ==========================================
// СОВРЕМЕННЫЙ КОКПИТ BMW M-СЕРИИ
// ==========================================
const cockpitGroup = new THREE.Group();
carGroup.add(cockpitGroup);

const matDarkLeather = new THREE.MeshStandardMaterial({ color: 0x11141a, roughness: 0.75, metalness: 0.1 });
const matCarbon = new THREE.MeshStandardMaterial({ color: 0x1a1f29, roughness: 0.32, metalness: 0.55 });
const matAmbient = new THREE.MeshBasicMaterial({ color: gfx.ambientHex });

// Торпедо
const dash = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.34, 0.58), matDarkLeather);
dash.position.set(0, 0.78, -0.58);
cockpitGroup.add(dash);

// Карбоновая вставка на панели
const carbonTrim = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 0.04), matCarbon);
carbonTrim.position.set(0, 0.87, -0.29);
cockpitGroup.add(carbonTrim);

// Амбиентная подсветка M-серии
const ambientStrip = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.012, 0.045), matAmbient);
ambientStrip.position.set(0, 0.84, -0.285);
cockpitGroup.add(ambientStrip);

// Изогнутый цифровой дисплей BMW Curved Display
const dashCanvas = document.createElement('canvas');
dashCanvas.width = 512;
dashCanvas.height = 192;
const dashCtx = dashCanvas.getContext('2d');
const dashTex = new THREE.CanvasTexture(dashCanvas);

const curvedScreen = new THREE.Mesh(
  new THREE.BoxGeometry(0.68, 0.18, 0.02),
  new THREE.MeshBasicMaterial({ map: dashTex })
);
curvedScreen.position.set(-0.22, 0.99, -0.44);
curvedScreen.rotation.x = -0.14;
curvedScreen.rotation.y = 0.08;
cockpitGroup.add(curvedScreen);

// Стойки лобового стекла и крыша
const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.65, 0.08), matDarkLeather);
pillarL.position.set(-0.73, 1.18, -0.35);
pillarL.rotation.set(0.48, 0, -0.12);
cockpitGroup.add(pillarL);

const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.65, 0.08), matDarkLeather);
pillarR.position.set(0.73, 1.18, -0.35);
pillarR.rotation.set(0.48, 0, 0.12);
cockpitGroup.add(pillarR);

const roofHeader = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.25), matDarkLeather);
roofHeader.position.set(0, 1.44, -0.15);
cockpitGroup.add(roofHeader);

// Салонное зеркало заднего вида
const mirrorBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.03), matCarbon);
mirrorBox.position.set(0, 1.33, -0.24);
cockpitGroup.add(mirrorBox);

// Спортивный руль BMW M (со скошенным низом и нулевой меткой)
const wheelGroup = new THREE.Group();
wheelGroup.position.set(-0.34, 0.93, -0.25);
wheelGroup.rotation.x = -0.32;
cockpitGroup.add(wheelGroup);

const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.021, 14, 32), matDarkLeather);
wheelGroup.add(wheelRim);

// Красная нулевая метка сверху руля
const topMarker = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.045, 0.045), new THREE.MeshBasicMaterial({ color: 0xff2a55 }));
topMarker.position.set(0, 0.165, 0);
wheelGroup.add(topMarker);

// Ступица руля и спицы
const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.04, 20), matCarbon);
wheelHub.rotation.x = Math.PI / 2;
wheelGroup.add(wheelHub);

const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.02), matCarbon);
spokeL.position.set(-0.08, -0.01, 0);
wheelGroup.add(spokeL);

const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.028, 0.02), matCarbon);
spokeR.position.set(0.08, -0.01, 0);
wheelGroup.add(spokeR);

const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.02), matCarbon);
spokeB.position.set(0, -0.09, 0);
wheelGroup.add(spokeB);

// Эмблема в центре руля
const logoRing = new THREE.Mesh(
  new THREE.CylinderGeometry(0.024, 0.024, 0.044, 18),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
);
logoRing.rotation.x = Math.PI / 2;
wheelGroup.add(logoRing);

// Дворники на лобовом стекле
const wiperL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.012), matDarkLeather);
wiperL.position.set(-0.25, 0.96, -0.62);
cockpitGroup.add(wiperL);

const wiperR = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.012), matDarkLeather);
wiperR.position.set(0.25, 0.96, -0.62);
cockpitGroup.add(wiperR);

// Капот автомобиля (виден через лобовое стекло)
const hoodMesh = new THREE.Mesh(
  new THREE.BoxGeometry(1.48, 0.08, 1.35),
  new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.7 })
);
hoodMesh.position.set(0, 0.76, -1.35);
hoodMesh.rotation.x = 0.06;
cockpitGroup.add(hoodMesh);

// ==========================================
// ПРОЦЕДУРНАЯ ЗИМНЯЯ ТРАССА И ЛЕС
// ==========================================
function roadCenterX(z) {
  // Плавная синусоидальная трасса с комбинацией быстрых и затяжных поворотов
  return Math.sin(z * 0.0065) * 38 + Math.sin(z * 0.017) * 14 + Math.cos(z * 0.003) * 25;
}

function roadSlope(z) {
  const dz = 1.0;
  return (roadCenterX(z - dz) - roadCenterX(z + dz)) / (2 * dz);
}

// Текстура заснеженной колеи
const roadCanvas = document.createElement('canvas');
roadCanvas.width = 256;
roadCanvas.height = 256;
const rCtx = roadCanvas.getContext('2d');
rCtx.fillStyle = '#cbd5e1';
rCtx.fillRect(0, 0, 256, 256);
// Следы шин (колея)
rCtx.fillStyle = '#94a3b8';
rCtx.fillRect(46, 0, 38, 256);
rCtx.fillRect(172, 0, 38, 256);
// Снежный шум
for (let i = 0; i < 2400; i++) {
  rCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(100,116,139,0.25)';
  rCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
}
const roadTex = new THREE.CanvasTexture(roadCanvas);
roadTex.wrapS = THREE.RepeatWrapping;
roadTex.wrapT = THREE.RepeatWrapping;

// Сегменты дороги и сугробов
const SEG_COUNT = 130;
const SEG_LEN = 4.0;
const ROAD_WIDTH = 9.5;
const segments = [];

const matRoad = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85, metalness: 0.05 });
const matSnowBank = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.92 });
const matTrunk = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9 });
const matPine = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.85 });
const matPineSnow = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.9 });
const matPost = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

for (let i = 0; i < SEG_COUNT; i++) {
  const g = new THREE.Group();

  // Полотно дороги
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, SEG_LEN + 0.15), matRoad);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.receiveShadow = true;
  g.add(roadMesh);

  // Сугробы по бокам (обочины)
  const bankL = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, SEG_LEN + 0.15), matSnowBank);
  bankL.position.set(-ROAD_WIDTH / 2 - 14, 0.22, 0);
  bankL.receiveShadow = true;
  g.add(bankL);

  const bankR = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, SEG_LEN + 0.15), matSnowBank);
  bankR.position.set(ROAD_WIDTH / 2 + 14, 0.22, 0);
  bankR.receiveShadow = true;
  g.add(bankR);

  // Сигнальные столбики со светоотражателями каждые 4 сегмента
  if (i % 4 === 0) {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), matPost);
    postL.position.set(-ROAD_WIDTH / 2 - 0.3, 0.45, 0);
    g.add(postL);

    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), matPost);
    postR.position.set(ROAD_WIDTH / 2 + 0.3, 0.45, 0);
    g.add(postR);
  }

  // Процедурные ёлки вдоль трассы
  const trees = [];
  for (let t = 0; t < 3; t++) {
    const side = t % 2 === 0 ? -1 : 1;
    const offset = side * (ROAD_WIDTH / 2 + 2.5 + Math.random() * 16);
    const tree = new THREE.Group();

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 6), matTrunk);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    tree.add(trunk);

    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.8, 7), matPine);
    cone1.position.y = 3.2;
    cone1.castShadow = true;
    tree.add(cone1);

    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.2, 7), matPineSnow);
    cone2.position.y = 4.9;
    cone2.castShadow = true;
    tree.add(cone2);

    const s = 0.8 + Math.random() * 0.75;
    tree.scale.set(s, s, s);
    tree.position.set(offset, 0, (Math.random() - 0.5) * SEG_LEN);
    g.add(tree);
    trees.push(tree);
  }

  scene.add(g);
  segments.push({ group: g, trees, index: i });
}

// ==========================================
// ЧАСТИЦЫ СНЕГА
// ==========================================
const MAX_SNOW = 3500;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(MAX_SNOW * 3);
for (let i = 0; i < MAX_SNOW; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 45;
  snowPos[i * 3 + 1] = Math.random() * 16;
  snowPos[i * 3 + 2] = -Math.random() * 55;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
snowGeo.setDrawRange(0, gfx.snowCount);
const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.85 });
const snowPoints = new THREE.Points(snowGeo, snowMat);
scene.add(snowPoints);

// ==========================================
// УПРАВЛЕНИЕ ВРЕМЕНЕМ СУТОК (ДЕНЬ / НОЧЬ)
// ==========================================
function setTimeOfDay(mode) {
  gfx.timeOfDay = mode;
  const isDay = mode === 'day';

  if (isDay) {
    scene.background = new THREE.Color(0xcbd5e1);
    scene.fog = new THREE.FogExp2(0xcbd5e1, 1.8 / gfx.drawDistance);
    hemiLight.color.setHex(0xf0f9ff);
    hemiLight.groundColor.setHex(0x94a3b8);
    hemiLight.intensity = 1.05;
    sunLight.intensity = 1.45;
    headLightL.intensity = 0.0;
    headLightR.intensity = 0.0;
    renderer.toneMappingExposure = 1.0;
  } else {
    scene.background = new THREE.Color(0x04070d);
    scene.fog = new THREE.FogExp2(0x04070d, 2.3 / gfx.drawDistance);
    hemiLight.color.setHex(0x1e293b);
    hemiLight.groundColor.setHex(0x090d16);
    hemiLight.intensity = 0.22;
    sunLight.intensity = 0.0;
    headLightL.intensity = 3.4;
    headLightR.intensity = 3.4;
    renderer.toneMappingExposure = 1.25;
  }

  // Обновление кнопок UI
  document.getElementById('lblTime').textContent = isDay ? 'День' : 'Ночь';
  document.getElementById('btnDayNightHud').textContent = isDay ? '☀️' : '🌙';
  document.getElementById('optDay').classList.toggle('active', isDay);
  document.getElementById('optNight').classList.toggle('active', !isDay);
  document.getElementById('quickDayBtn').classList.toggle('active', isDay);
  document.getElementById('quickNightBtn').classList.toggle('active', !isDay);
}

function toggleTimeOfDay() {
  setTimeOfDay(gfx.timeOfDay === 'day' ? 'night' : 'day');
}

function toggleWipers() {
  gfx.wipersOn = !gfx.wipersOn;
}

// ==========================================
// РАСШИРЕННЫЕ НАСТРОЙКИ ГРАФИКИ
// ==========================================
function applyPreset(level) {
  const names = { low: 'Низкое', med: 'Среднее', high: 'Высокое', ultra: 'Ультра' };
  document.getElementById('lblPreset').textContent = names[level];

  if (level === 'low') {
    document.getElementById('rngScale').value = 70;
    document.getElementById('rngDrawDist').value = 150;
    document.getElementById('rngTrees').value = 40;
    setShadows(0);
    setSnowCount(0);
  } else if (level === 'med') {
    document.getElementById('rngScale').value = 85;
    document.getElementById('rngDrawDist').value = 210;
    document.getElementById('rngTrees').value = 70;
    setShadows(512);
    setSnowCount(600);
  } else if (level === 'high') {
    document.getElementById('rngScale').value = 100;
    document.getElementById('rngDrawDist').value = 280;
    document.getElementById('rngTrees').value = 100;
    setShadows(1024);
    setSnowCount(1600);
  } else if (level === 'ultra') {
    document.getElementById('rngScale').value = 115;
    document.getElementById('rngDrawDist').value = 380;
    document.getElementById('rngTrees').value = 140;
    setShadows(2048);
    setSnowCount(3200);
  }
  updateGraphicsFromUI();
}

function updateGraphicsFromUI() {
  const scale = parseInt(document.getElementById('rngScale').value, 10);
  const drawDist = parseInt(document.getElementById('rngDrawDist').value, 10);
  const treesPct = parseInt(document.getElementById('rngTrees').value, 10);

  gfx.renderScale = scale / 100;
  gfx.drawDistance = drawDist;
  gfx.treeDensity = treesPct / 100;

  document.getElementById('lblScale').textContent = scale + '%';
  document.getElementById('lblDrawDist').textContent = drawDist + ' м';
  document.getElementById('lblTrees').textContent = treesPct + '%';

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * gfx.renderScale);
  camera.far = gfx.drawDistance;
  camera.updateProjectionMatrix();
  setTimeOfDay(gfx.timeOfDay);

  // Видимость ёлок по плотности
  segments.forEach((seg, idx) => {
    seg.trees.forEach((t, ti) => {
      const threshold = ((idx * 3 + ti) % 10) / 10;
      t.visible = threshold < gfx.treeDensity;
    });
  });
}

function setShadows(size) {
  gfx.shadowMapSize = size;
  const labels = { 0: 'Выкл', 512: 'Низкие', 1024: 'Средние', 2048: 'Высокие' };
  document.getElementById('lblShadows').textContent = labels[size];
  if (size === 0) {
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
  } else {
    renderer.shadowMap.enabled = true;
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = size;
    sunLight.shadow.mapSize.height = size;
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
}

function setSnowCount(count) {
  gfx.snowCount = count;
  const labels = { 0: 'Выкл', 600: 'Лёгкий', 1600: 'Средний', 3200: 'Метель' };
  document.getElementById('lblSnow').textContent = labels[count];
  snowGeo.setDrawRange(0, count);
}

function setAmbientColor(hex, label) {
  gfx.ambientHex = hex;
  matAmbient.color.setHex(hex);
  document.getElementById('lblAmbient').textContent = label;
}

// ==========================================
// ИНТЕРФЕЙС И СЕНСОРНОЕ УПРАВЛЕНИЕ
// ==========================================
function bindTouchButton(id, key) {
  const el = document.getElementById(id);
  const setDown = (e) => { e.preventDefault(); input[key] = true; el.classList.add('pressed'); };
  const setUp = (e) => { e.preventDefault(); input[key] = false; el.classList.remove('pressed'); };
  el.addEventListener('touchstart', setDown, { passive: false });
  el.addEventListener('touchend', setUp, { passive: false });
  el.addEventListener('touchcancel', setUp, { passive: false });
  el.addEventListener('mousedown', setDown);
  el.addEventListener('mouseup', setUp);
  el.addEventListener('mouseleave', setUp);
}

bindTouchButton('btnLeft', 'left');
bindTouchButton('btnRight', 'right');
bindTouchButton('btnGas', 'gas');
bindTouchButton('btnBrake', 'brake');
bindTouchButton('btnHandbrake', 'handbrake');

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = true;
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.gas = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') input.brake = true;
  if (e.code === 'Space') input.handbrake = true;
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') input.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') input.right = false;
  if (e.code === 'KeyW' || e.code === 'ArrowUp') input.gas = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') input.brake = false;
  if (e.code === 'Space') input.handbrake = false;
});

function startGame(mode) {
  state.mode = mode;
  state.playing = true;
  state.paused = false;
  document.getElementById('mainMenu').style.display = 'none';
  document.getElementById('hud').style.display = 'block';
  document.getElementById('hudModeLbl').textContent = mode === 'sprint' ? 'Спринт 2.5 км' : 'Ралли';
  resetCar();
}

function resetCar() {
  state.dist = 0;
  state.time = 0;
  state.speed = 0;
  state.carZ = 0;
  state.carX = roadCenterX(0);
  state.heading = Math.atan(roadSlope(0));
  state.velAngle = state.heading;
  state.driftAngle = 0;
  state.driftDist = 0;
  closeSettings();
}

function openSettings(fromPause) {
  state.paused = true;
  document.getElementById('modalHeaderTitle').textContent = fromPause ? 'Пауза · Настройки' : 'Настройки графики';
  document.getElementById('pauseActions').style.display = fromPause ? 'flex' : 'none';
  document.getElementById('settingsModal').style.display = 'block';
}

function closeSettings() {
  state.paused = false;
  document.getElementById('settingsModal').style.display = 'none';
}

function exitToMenu() {
  state.playing = false;
  state.paused = false;
  document.getElementById('settingsModal').style.display = 'none';
  document.getElementById('hud').style.display = 'none';
  document.getElementById('mainMenu').style.display = 'flex';
}

// ==========================================
// ОТРИСОВКА ЦИФРОВОЙ ПРИБОРКИ BMW M
// ==========================================
function drawDigitalCluster() {
  const kmh = Math.round(Math.abs(state.speed) * 3.6);
  dashCtx.fillStyle = '#070b14';
  dashCtx.fillRect(0, 0, 512, 192);

  // Полоса тахометра (M-градиент)
  const rpmRatio = Math.min(1, Math.max(0, (state.rpm - 800) / 6700));
  const grad = dashCtx.createLinearGradient(30, 0, 482, 0);
  grad.addColorStop(0, '#00a8ff');
  grad.addColorStop(0.65, '#38bdf8');
  grad.addColorStop(0.85, '#f59e0b');
  grad.addColorStop(1, '#ff2a55');

  dashCtx.fillStyle = 'rgba(255,255,255,0.1)';
  dashCtx.fillRect(30, 26, 452, 16);
  dashCtx.fillStyle = grad;
  dashCtx.fillRect(30, 26, 452 * rpmRatio, 16);

  // Скорость крупно
  dashCtx.fillStyle = '#ffffff';
  dashCtx.font = 'bold 68px -apple-system, sans-serif';
  dashCtx.textAlign = 'center';
  dashCtx.fillText(kmh, 175, 132);

  dashCtx.fillStyle = '#94a3b8';
  dashCtx.font = '600 18px -apple-system, sans-serif';
  dashCtx.fillText('КМ/Ч', 175, 162);

  // Передача в рамке M
  dashCtx.strokeStyle = '#ff2a55';
  dashCtx.lineWidth = 3;
  dashCtx.strokeRect(310, 74, 68, 76);
  dashCtx.fillStyle = '#ffffff';
  dashCtx.font = 'bold 46px -apple-system, sans-serif';
  dashCtx.fillText(state.gear, 344, 128);

  // M-полоски
  dashCtx.fillStyle = '#00a8ff'; dashCtx.fillRect(410, 82, 10, 60);
  dashCtx.fillStyle = '#1d4ed8'; dashCtx.fillRect(423, 82, 10, 60);
  dashCtx.fillStyle = '#ff2a55'; dashCtx.fillRect(436, 82, 10, 60);

  dashTex.needsUpdate = true;
}

// ==========================================
// ФИЗИКА ЗАНОСА И ГЛАВНЫЙ ЦИКЛ
// ==========================================
let lastTime = performance.now();
let fpsFrames = 0, fpsTimer = 0;

function updatePhysics(dt) {
  // Руление
  const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  state.steer += (targetSteer - state.steer) * Math.min(1, dt * 10);
  wheelGroup.rotation.z = state.steer * 1.45;

  // Разгон и торможение
  const maxSpeed = 48; // ~172 км/ч
  if (input.gas) {
    state.speed += (maxSpeed - state.speed) * dt * 0.72;
  } else if (input.brake) {
    state.speed -= dt * 26;
  } else {
    state.speed *= Math.pow(0.55, dt);
  }
  if (input.handbrake) {
    state.speed *= Math.pow(0.35, dt);
  }
  state.speed = Math.max(-8, Math.min(maxSpeed, state.speed));

  // Поворот корпуса и физика заноса на снегу
  const speedFactor = Math.min(1, Math.abs(state.speed) / 8);
  const turnRate = state.steer * 1.85 * speedFactor * (input.handbrake ? 1.45 : 1.0);
  state.heading += turnRate * dt;

  // Вектор движения догоняет направление носа (чем сильнее газ/ручник, тем глубже занос)
  const grip = input.handbrake ? 1.3 : (input.gas ? 2.6 : 4.2);
  state.velAngle += (state.heading - state.velAngle) * Math.min(1, dt * grip);

  state.carX -= Math.sin(state.velAngle) * state.speed * dt;
  state.carZ -= Math.cos(state.velAngle) * state.speed * dt;
  state.dist = Math.max(0, -state.carZ);
  state.time += dt;

  // Проверка вылета в сугроб (мягкое замедление)
  const center = roadCenterX(state.carZ);
  const offset = state.carX - center;
  if (Math.abs(offset) > ROAD_WIDTH / 2 + 0.6) {
    state.speed *= Math.pow(0.18, dt);
    state.carX = center + Math.sign(offset) * (ROAD_WIDTH / 2 + 0.6);
  }

  // Расчёт угла и длины заноса
  const slipRad = state.heading - state.velAngle;
  const slipDeg = Math.round(Math.abs(slipRad) * (180 / Math.PI));
  const driftBox = document.getElementById('driftBox');
  if (slipDeg > 11 && state.speed > 7) {
    state.driftAngle = slipDeg;
    state.driftDist += state.speed * dt;
    driftBox.classList.add('active');
    document.getElementById('driftVal').textContent = `${state.driftAngle}° · ${state.driftDist.toFixed(1)} м`;
  } else {
    state.driftDist = 0;
    driftBox.classList.remove('active');
  }

  // Передачи и обороты
  const kmh = Math.abs(state.speed) * 3.6;
  state.gear = kmh < 35 ? 1 : kmh < 68 ? 2 : kmh < 105 ? 3 : kmh < 142 ? 4 : 5;
  const gearMin = [0, 0, 32, 65, 100, 138][state.gear];
  const gearMax = [0, 38, 72, 110, 148, 185][state.gear];
  state.rpm = 1100 + ((kmh - gearMin) / (gearMax - gearMin)) * 5800 + (input.gas ? 500 : 0);

  // Позиция авто и наклон камеры в повороте
  carGroup.position.set(state.carX, 0, state.carZ);
  carGroup.rotation.y = state.heading;
  camera.rotation.z = -state.steer * 0.025 + slipRad * 0.18;

  // Солнце следует за машиной (чтобы тени работали бесконечно)
  sunLight.position.set(state.carX + 45, 75, state.carZ + 30);
  sunLight.target.position.set(state.carX, 0, state.carZ - 20);

  // Обновление сегментов трассы вокруг машины
  const baseIdx = Math.floor(-state.carZ / SEG_LEN) - 10;
  for (let i = 0; i < SEG_COUNT; i++) {
    const segIdx = baseIdx + i;
    const z = -segIdx * SEG_LEN;
    const x = roadCenterX(z);
    const slope = roadSlope(z);
    const seg = segments[i];
    seg.group.position.set(x, 0, z);
    seg.group.rotation.y = Math.atan(slope);
  }

  // Анимация снега вокруг авто
  const posArr = snowGeo.attributes.position.array;
  for (let i = 0; i < gfx.snowCount; i++) {
    posArr[i * 3 + 1] -= dt * 4.5;
    if (posArr[i * 3 + 1] < 0) {
      posArr[i * 3] = state.carX + (Math.random() - 0.5) * 45;
      posArr[i * 3 + 1] = 14 + Math.random() * 4;
      posArr[i * 3 + 2] = state.carZ - Math.random() * 55;
    }
  }
  snowGeo.attributes.position.needsUpdate = true;

  // Дворники
  if (gfx.wipersOn) {
    state.wiperAngle += dt * 4.5;
    const swing = Math.sin(state.wiperAngle) * 0.65;
    wiperL.rotation.z = swing;
    wiperR.rotation.z = swing;
  }

  // Подсказки штурмана на 45 м вперёд
  const lookAheadZ = state.carZ - 48;
  const futureSlope = roadSlope(lookAheadZ) - roadSlope(state.carZ);
  const pnDir = document.getElementById('pnDir');
  const pnSpd = document.getElementById('pnSpd');
  if (futureSlope > 0.16) {
    pnDir.textContent = '↰ Влево';
    pnSpd.textContent = futureSlope > 0.35 ? '~ 55 км/ч' : '~ 85 км/ч';
  } else if (futureSlope < -0.16) {
    pnDir.textContent = '↱ Вправо';
    pnSpd.textContent = futureSlope < -0.35 ? '~ 55 км/ч' : '~ 85 км/ч';
  } else {
    pnDir.textContent = '⬆️ Прямо';
    pnSpd.textContent = 'Полный газ';
  }

  // HUD
  document.getElementById('hudDist').textContent = Math.round(state.dist) + ' м';
  const mins = Math.floor(state.time / 60);
  const secs = (state.time % 60).toFixed(1).padStart(4, '0');
  document.getElementById('hudTime').textContent = `${mins}:${secs}`;

  // Проверка финиша в режиме Спринт 2,5 км
  if (state.mode === 'sprint' && state.dist >= 2500) {
    alert(`Финиш! Время спринта 2,5 км: ${mins}:${secs}`);
    exitToMenu();
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    document.getElementById('hudFps').textContent = Math.round(fpsFrames / fpsTimer);
    fpsFrames = 0;
    fpsTimer = 0;
  }

  if (state.playing && !state.paused) {
    updatePhysics(dt);
    drawDigitalCluster();
  } else if (!state.playing) {
    // Фоновая камера в главном меню
    carGroup.position.set(roadCenterX(0), 0, 0);
    carGroup.rotation.y = Math.atan(roadSlope(0));
    drawDigitalCluster();
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Запуск в ночном режиме по умолчанию
setTimeOfDay('night');
animate(performance.now());
