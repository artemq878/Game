import * as THREE from 'three';
import { createCar } from './car.js';

// ============================================================
// TODO: В будущем подключить модули карты и графики:
// import { createMap } from './map.js';
// import { setupGraphics } from './graphics.js';
// ============================================================

// === РЕНДЕРЕР ===
const canvas = document.getElementById('canvas');
const renderer = new THREE.WebGLRenderer({ 
  canvas, 
  antialias: true,
  powerPreference: "high-performance"
});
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

// === БАЗОВЫЙ СВЕТ ===
const ambient = new THREE.AmbientLight(0xb0c4de, 1.0);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff4e0, 2.5);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -50;
sun.shadow.camera.right = 50;
sun.shadow.camera.top = 50;
sun.shadow.camera.bottom = -50;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 150;
sun.shadow.bias = -0.0005;
scene.add(sun);

const hemi = new THREE.HemisphereLight(0x87ceeb, 0xf0f8ff, 0.8);
scene.add(hemi);

// ============================================================
// TODO: Здесь будет инициализация карты
// const map = createMap(scene);
// ============================================================

// ============================================================
// TODO: Здесь будет настройка графики (bloom, шейдеры и т.д.)
// setupGraphics(renderer, scene, camera);
// ============================================================

// === МАШИНА ===
const car = createCar(scene);

// === КАМЕРА: управление пальцем ===
let camYaw = 0, camPitch = 0.2, targetYaw = 0, targetPitch = 0.2;
let isDragging = false, lastX = 0, lastY = 0;

canvas.addEventListener('pointerdown', (e) => { 
  isDragging = true; 
  lastX = e.clientX; 
  lastY = e.clientY; 
});
window.addEventListener('pointerup', () => isDragging = false);
window.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  targetYaw -= (e.clientX - lastX) * 0.005;
  // Инвертировано: палец вверх = камера вверх
  targetPitch = Math.max(-0.3, Math.min(1.2, targetPitch + (e.clientY - lastY) * 0.005));
  lastX = e.clientX; 
  lastY = e.clientY;
});

// === КНОПКА ФАР ===
const lightsBtn = document.getElementById('lightsBtn');
lightsBtn.addEventListener('click', () => {
  const isOn = car.toggleLights();
  lightsBtn.classList.toggle('on', isOn);
});

// === СКРЫТИЕ ПОДСКАЗКИ ===
document.getElementById('startBtn').addEventListener('click', () => {
  document.getElementById('hint').style.display = 'none';
});

// === СПИДОМЕТР ===
const speedEl = document.getElementById('speedVal');

// === ГЛАВНЫЙ ЦИКЛ ===
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Обновляем машину (физика, колёса, движение)
  car.update(dt);

  // Камера следует за машиной
  const pos = car.getPos();
  const yaw = car.getYaw();
  
  camYaw += (targetYaw - camYaw) * 0.1;
  camPitch += (targetPitch - camPitch) * 0.1;
  
  const camDist = 8, camHeight = 3;
  camera.position.set(
    pos.x + Math.sin(yaw + camYaw) * camDist * Math.cos(camPitch),
    pos.y + camHeight + Math.sin(camPitch) * camDist,
    pos.z + Math.cos(yaw + camYaw) * camDist * Math.cos(camPitch)
  );
  camera.lookAt(pos.x, pos.y + 1.2, pos.z);

  // Спидометр
  speedEl.textContent = Math.round(Math.abs(car.getState().speed) * 3.6);

  renderer.render(scene, camera);
}
animate();

// === РЕСАЙЗ ===
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
