import * as THREE from 'three';
import { createCar } from './car.js';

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

// === МАШИНА ===
const car = createCar(scene);

// === ВИДЫ КАМЕРЫ ===
const cameraModes = ['third', 'first', 'side'];
let currentCameraMode = 0;

function switchCamera() {
  currentCameraMode = (currentCameraMode + 1) % cameraModes.length;
  const mode = cameraModes[currentCameraMode];
  
  // Сброс углов камеры
  targetYaw = 0;
  targetPitch = 0.2;
  camYaw = 0;
  camPitch = 0.2;
  
  console.log('Камера:', mode);
}

// === КАМЕРА: управление пальцем (более отзывчивое) ===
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
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  // Увеличенная чувствительность
  targetYaw -= dx * 0.008;
  targetPitch = Math.max(-0.3, Math.min(1.2, targetPitch + dy * 0.008));
  lastX = e.clientX; 
  lastY = e.clientY;
});

// === КНОПКА ФАР ===
const lightsBtn = document.getElementById('lightsBtn');
lightsBtn.addEventListener('click', () => {
  const isOn = car.toggleLights();
  lightsBtn.classList.toggle('on', isOn);
});

// === КНОПКА СМЕНЫ КАМЕРЫ ===
const cameraBtn = document.getElementById('cameraBtn');
cameraBtn.addEventListener('click', switchCamera);

// === ПАУЗА ===
let isPaused = false;
const pauseBtn = document.getElementById('pauseBtn');
const pauseMenu = document.getElementById('pauseMenu');
const resumeBtn = document.getElementById('resumeBtn');
const respawnBtn = document.getElementById('respawnBtn');
const settingsBtn = document.getElementById('settingsBtn');
const settingsMenu = document.getElementById('settingsMenu');
const backBtn = document.getElementById('backBtn');

pauseBtn.addEventListener('click', () => {
  isPaused = true;
  pauseMenu.style.display = 'flex';
});

resumeBtn.addEventListener('click', () => {
  isPaused = false;
  pauseMenu.style.display = 'none';
});

respawnBtn.addEventListener('click', () => {
  // Респавн машины в начало
  car.getState().carPos.set(0, 0, 0);
  car.getState().speed = 0;
  car.getState().carYaw = 0;
  isPaused = false;
  pauseMenu.style.display = 'none';
});

settingsBtn.addEventListener('click', () => {
  settingsMenu.style.display = 'flex';
});

backBtn.addEventListener('click', () => {
  settingsMenu.style.display = 'none';
});

// === НАСТРОЙКИ ===
const showFpsCheckbox = document.getElementById('showFps');
const fpsCounter = document.getElementById('fpsCounter');
let showFps = false;

showFpsCheckbox.addEventListener('change', (e) => {
  showFps = e.target.checked;
  fpsCounter.style.display = showFps ? 'block' : 'none';
});

// === FPS СЧЁТЧИК ===
let frameCount = 0;
let lastFpsTime = performance.now();
const fpsEl = document.getElementById('fpsVal');

function updateFps() {
  frameCount++;
  const now = performance.now();
  if (now - lastFpsTime >= 1000) {
    fpsEl.textContent = frameCount;
    frameCount = 0;
    lastFpsTime = now;
  }
}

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
  
  updateFps();
  
  if (isPaused) {
    renderer.render(scene, camera);
    return;
  }
  
  const dt = Math.min(clock.getDelta(), 0.05);

  // Обновляем машину
  car.update(dt);

  // Камера в зависимости от режима
  const pos = car.getPos();
  const yaw = car.getYaw();
  const state = car.getState();
  
  camYaw += (targetYaw - camYaw) * 0.15; // Быстрее следование
  camPitch += (targetPitch - camPitch) * 0.15;
  
  const mode = cameraModes[currentCameraMode];
  
  if (mode === 'third') {
    // Вид сзади
    const camDist = 8, camHeight = 3;
    camera.position.set(
      pos.x + Math.sin(yaw + camYaw) * camDist * Math.cos(camPitch),
      pos.y + camHeight + Math.sin(camPitch) * camDist,
      pos.z + Math.cos(yaw + camYaw) * camDist * Math.cos(camPitch)
    );
    camera.lookAt(pos.x, pos.y + 1.2, pos.z);
  } else if (mode === 'first') {
    // Вид от первого лица (из кабины)
    const firstPersonOffset = new THREE.Vector3(0, 1.1, -0.3);
    firstPersonOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    camera.position.copy(pos).add(firstPersonOffset);
    
    const lookAtOffset = new THREE.Vector3(0, 1.0, -10);
    lookAtOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    camera.lookAt(pos.clone().add(lookAtOffset));
  } else if (mode === 'side') {
    // Вид сбоку
    const sideOffset = new THREE.Vector3(6, 2, 0);
    sideOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    camera.position.copy(pos).add(sideOffset);
    camera.lookAt(pos.x, pos.y + 1, pos.z);
  }

  // Спидометр
  speedEl.textContent = Math.round(Math.abs(state.speed) * 3.6);

  renderer.render(scene, camera);
}
animate();

// === РЕСАЙЗ ===
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
