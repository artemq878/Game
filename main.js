import * as THREE from 'three';

const debug = document.getElementById('debug');
debug.textContent = '✅ main.js стартовал';

// === РЕНДЕРЕР ===
const canvas = document.getElementById('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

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

// === МАШИНА (встроена сюда, без car.js) ===
const carGroup = new THREE.Group();
scene.add(carGroup);

const carBody = new THREE.Mesh(
  new THREE.BoxGeometry(1.8, 0.8, 4),
  new THREE.MeshStandardMaterial({ color: 0xcc0000, metalness: 0.7, roughness: 0.3 })
);
carBody.position.y = 0.6;
carBody.castShadow = true;
carGroup.add(carBody);

const state = {
  speed: 0, carYaw: 0, steeringAngle: 0,
  carPos: new THREE.Vector3(0, 0, 0),
  input: { gas: false, brake: false, left: false, right: false },
  lightsOn: false, headlights: [], bulbs: []
};

// Загрузка реальной модели (если car.glb есть)
import('three/addons/loaders/GLTFLoader.js').then(mod => {
  const loader = new mod.GLTFLoader();
  loader.load('car.glb', (gltf) => {
    carGroup.remove(carBody);
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 4.5 / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    model.position.x = -center.x * scale;
    model.position.z = -center.z * scale;
    model.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    carGroup.add(model);
    debug.textContent += '\n✅ Модель BMW загружена';
  }, undefined, (err) => {
    debug.textContent += '\n⚠️ car.glb не найден, играю с кубом';
  });
});

// === КНОПКИ УПРАВЛЕНИЯ ===
function bindBtn(id, key) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('pointerdown', () => state.input[key] = true);
  btn.addEventListener('pointerup', () => state.input[key] = false);
  btn.addEventListener('pointerleave', () => state.input[key] = false);
  btn.addEventListener('pointercancel', () => state.input[key] = false);
}
bindBtn('btnGas', 'gas');
bindBtn('btnBrake', 'brake');
bindBtn('btnLeft', 'left');
bindBtn('btnRight', 'right');

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w') state.input.gas = true;
  if (e.key === 'ArrowDown' || e.key === 's') state.input.brake = true;
  if (e.key === 'ArrowLeft' || e.key === 'a') state.input.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd') state.input.right = true;
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w') state.input.gas = false;
  if (e.key === 'ArrowDown' || e.key === 's') state.input.brake = false;
  if (e.key === 'ArrowLeft' || e.key === 'a') state.input.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd') state.input.right = false;
});

// === КАМЕРА ===
const cameraModes = ['third', 'first', 'side'];
let currentCameraMode = 0;
let camYaw = 0, camPitch = 0.2, targetYaw = 0, targetPitch = 0.2;
let isDragging = false, lastX = 0, lastY = 0;

canvas.addEventListener('pointerdown', (e) => { isDragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener('pointerup', () => isDragging = false);
window.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  targetYaw -= (e.clientX - lastX) * 0.008;
  targetPitch = Math.max(-0.3, Math.min(1.2, targetPitch + (e.clientY - lastY) * 0.008));
  lastX = e.clientX; lastY = e.clientY;
});

function switchCamera() {
  currentCameraMode = (currentCameraMode + 1) % cameraModes.length;
  targetYaw = 0; targetPitch = 0.2; camYaw = 0; camPitch = 0.2;
}

// === КНОПКИ HUD ===
document.getElementById('lightsBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  state.lightsOn = !state.lightsOn;
  e.currentTarget.classList.toggle('on', state.lightsOn);
  state.headlights.forEach(h => h.intensity = state.lightsOn ? 600 : 0);
});

document.getElementById('cameraBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  switchCamera();
});

document.getElementById('pauseBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  debug.textContent = '⏸ Пауза (меню пока заглушка)';
});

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
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state.input.gas) state.speed += 10 * dt;
  else if (state.input.brake) state.speed -= 18 * dt;
  else state.speed -= Math.sign(state.speed) * 4 * dt;
  state.speed = Math.max(-12, Math.min(30, state.speed));
  if (Math.abs(state.speed) < 0.1 && !state.input.gas && !state.input.brake) state.speed = 0;

  const maxSteer = 0.5;
  if (state.input.left) state.steeringAngle = Math.min(maxSteer, state.steeringAngle + 3 * dt);
  else if (state.input.right) state.steeringAngle = Math.max(-maxSteer, state.steeringAngle - 3 * dt);
  else if (Math.abs(state.steeringAngle) > 0.01) state.steeringAngle -= Math.sign(state.steeringAngle) * 1.5 * dt;
  else state.steeringAngle = 0;

  if (Math.abs(state.speed) > 0.5) {
    const dir = state.speed > 0 ? 1 : -1;
    if (state.input.left) state.carYaw += 1.8 * dt * dir;
    if (state.input.right) state.carYaw -= 1.8 * dt * dir;
  }

  state.carPos.x += Math.sin(state.carYaw) * state.speed * dt;
  state.carPos.z += Math.cos(state.carYaw) * state.speed * dt;
  carGroup.position.copy(state.carPos);
  carGroup.rotation.y = state.carYaw;

  const pos = state.carPos, yaw = state.carYaw;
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

  speedEl.textContent = Math.round(Math.abs(state.speed) * 3.6);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
