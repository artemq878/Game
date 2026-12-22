import * as THREE from 'three';
import { createCar } from './car.js';

const debug = document.getElementById('debug');

try {
  debug.textContent = '✅ main.js загружен';
} catch(e) {
  debug.textContent = '❌ Ошибка: ' + e.message;
}

// === РЕНДЕРЕР ===
const canvas = document.getElementById('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

// === СЦЕНА ===
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ab0c8);

// === КАМЕРА ===
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 5, 10);

// === СВЕТ ===
const ambient = new THREE.AmbientLight(0xffffff, 1.0);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(30, 50, 20);
sun.castShadow = true;
scene.add(sun);

// === ВРЕМЕННЫЙ ОБЪЕКТ (чтобы экран не был чёрным) ===
const tempBox = new THREE.Mesh(
  new THREE.BoxGeometry(2, 2, 2),
  new THREE.MeshStandardMaterial({ color: 0x00ff00 })
);
tempBox.position.set(0, 1, 0);
scene.add(tempBox);

debug.textContent += '\n✅ Сцена создана';

// === МАШИНА ===
let car;
try {
  car = createCar(scene);
  debug.textContent += '\n✅ Машина создана';
} catch(e) {
  debug.textContent += '\n❌ Ошибка машины: ' + e.message;
}

// === КНОПКА ПОЕХАЛИ ===
const startBtn = document.getElementById('startBtn');
const hint = document.getElementById('hint');

if (startBtn) {
  debug.textContent += '\n✅ Кнопка найдена';
  startBtn.addEventListener('click', () => {
    debug.textContent += '\n✅ Кнопка нажата!';
    hint.style.display = 'none';
  });
} else {
  debug.textContent += '\n❌ Кнопка не найдена!';
}

// === ГЛАВНЫЙ ЦИКЛ ===
function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
animate();

debug.textContent += '\n✅ Цикл запущен';
