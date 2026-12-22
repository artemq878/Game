import * as THREE from 'three';
import { createCar } from './car.js';

const debug = document.getElementById('debug');
debug.textContent = '✅ main.js стартовал';

// === РЕНДЕРЕР ===
const canvas = document.getElementById('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

// === СЦЕНА ===
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ab0c8);
scene.fog = new THREE.FogExp2(0xb8c8d8, 0.012);

// === КАМЕРА ===
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);

// === СВЕТ ===
scene.add(new THREE.AmbientLight(0xb0c4de, 1.0));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.5);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -50; sun.shadow.camera.right = 50;
sun.shadow.camera.top = 50; sun.shadow.camera.bottom = -50;
sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 150;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x87ceeb, 0xf0f8ff, 0.8));

// === ЗЕМЛЯ ===
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(600, 600),
  new THREE.MeshStandardMaterial({ color: 0xf5f8fc, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// === ДОРОГА ===
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 600),
  new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.75 })
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.02;
road.receiveShadow = true;
scene.add(road);

// === РАЗМЕТКА ===
const dashGeo = new THREE.PlaneGeometry(0.3, 3);
const dashMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
for (let z = -300; z < 300; z += 8) {
  const d = new THREE.Mesh(dashGeo, dashMat);
  d.rotation.x = -Math.PI / 2;
  d.position.set(0, 0.03, z);
  scene.add(d);
}

debug.textContent += '\n✅ Сцена готова';

// === МАШИНА ===
const car = createCar(scene);
debug.textContent += '\n✅ Машина создана';

// === ВИДЫ КАМЕРЫ ===
const cameraModes = ['third', 'first', 'side'];
let currentCameraMode = 0;
let camYaw = 0, camPitch = 0.2, targetYaw = 0, targetPitch = 0.2;

function switchCamera() {
  currentCameraMode = (currentCameraMode + 1) % cameraModes.length;
  targetYaw = 0; targetPitch = 0.2; camYaw = 0; camPitch = 0.2;
}

// === СВАЙПЫ ===
let isDragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', (e) => { isDragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener('pointerup', () => isDragging = false);
window.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  targetYaw -= (e.clientX - lastX) * 0.008;
  targetPitch = Math.max(-0.3, Math.min(1.2, targetPitch + (e.clientY - lastY) * 0.008));
  lastX = e.clientX; lastY = e.clientY;
});

// === КНОПКИ HUD ===
document.getElementById('lightsBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  const isOn = car.toggleLights();
  e.currentTarget.classList.toggle('on', isOn);
});

document.getElementById('cameraBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  switchCamera();
});

// === ПАУЗА ===
let isPaused = false;
document.getElementById('pauseBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  isPaused = true;
  document.getElementById('pauseMenu').style.display = 'flex';
});

document.getElementById('resumeBtn').addEventListener('click', () => {
  isPaused = false;
  document.getElementById('pauseMenu').style.display = 'none';
});

document.getElementById('respawnBtn').addEventListener('click', () => {
  car.getState().carPos.set(0, 0, 0);
  car.getState().speed = 0;
  car.getState().carYaw = 0;
  isPaused = false;
  document.getElementById('pauseMenu').style.display = 'none';
});

document.getElementById('settingsBtn').addEventListener('click', () => {
  document.getElementById('settingsMenu').style.display = 'flex';
});

document.getElementById('backBtn').addEventListener('click', () => {
  document.getElementById('settingsMenu').style.display = 'none';
});

// === FPS ===
const showFpsCheckbox = document.getElementById('showFps');
const fpsCounter = document.getElementById('fpsCounter');
const fpsEl = document.getElementById('fpsVal');
showFpsCheckbox.addEventListener('change', (e) => {
  fpsCounter.style.display = e.target.checked ? 'block' : 'none';
});

let frameCount = 0;
let lastFpsTime = performance.now();
function updateFps() {
  frameCount++;
  const now = performance.now();
  if (now - lastFpsTime >= 1000) {
    fpsEl.textContent = frameCount;
    frameCount = 0;
    lastFpsTime = now;
  }
}

// === СТАРТ ===
document.getElementById('startBtn').addEventListener('click', () => {
  document.getElementById('hint').style.display = 'none';
  debug.style.display = 'none';
});

// === ЦИКЛ ===
const clock = new THREE.Clock();
const speedEl = document.getElementById('speedVal');

function animate() {
  requestAnimationFrame(animate);
  updateFps();

  if (isPaused) {
    renderer.render(scene, camera);
    return;
  }

  const dt = Math.min(clock.getDelta(), 0.05);
  car.update(dt);

  const pos = car.getPos();
  const yaw = car.getYaw();
  camYaw += (targetYaw - camYaw) * 0.15;
  camPitch += (targetPitch - camPitch) * 0.15;
  const mode = cameraModes[currentCameraMode];

  if (mode === 'third') {
    camera.position.set(
      pos.x + Math.sin(yaw + camYaw) * 8 * Math.cos(camPitch),
      pos.y + 3 + Math.sin(camPitch) * 8,
      pos.z + Math.cos(yaw + camYaw) * 8 * Math.cos(camPitch)
    );
    camera.lookAt(pos.x, pos.y + 1.2, pos.z);
  } else if (mode === 'first') {
    const off = new THREE.Vector3(0, 1.1, -0.3).applyAxisAngle(new THREE.Vector3(0,1,0), yaw);
    camera.position.copy(pos).add(off);
    const look = new THREE.Vector3(0, 1.0, -10).applyAxisAngle(new THREE.Vector3(0,1,0), yaw);
    camera.lookAt(pos.clone().add(look));
  } else {
    const off = new THREE.Vector3(6, 2, 0).applyAxisAngle(new THREE.Vector3(0,1,0), yaw);
    camera.position.copy(pos).add(off);
    camera.lookAt(pos.x, pos.y + 1, pos.z);
  }

  speedEl.textContent = Math.round(Math.abs(car.getState().speed) * 3.6);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
