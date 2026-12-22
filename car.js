import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createCar(scene) {
  const carGroup = new THREE.Group();
  scene.add(carGroup);

  // Заглушка до загрузки модели
  const placeholder = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.8, 4),
    new THREE.MeshStandardMaterial({ color: 0xcc0000, metalness: 0.7, roughness: 0.3 })
  );
  placeholder.position.y = 0.6;
  placeholder.castShadow = true;
  carGroup.add(placeholder);

  // Состояние машины
  const state = {
    wheels: { rear: [], front: [] },
    headlights: [],
    bulbs: [],
    lightsOn: false,
    speed: 0,
    carYaw: 0,
    steeringAngle: 0,
    carPos: new THREE.Vector3(0, 0, 0),
    input: { gas: false, brake: false, left: false, right: false },
    modelLoaded: false
  };

  // Статус загрузки
  const statusEl = document.getElementById('modelStatus');
  if (statusEl) statusEl.style.display = 'block';

  const loadTimeout = setTimeout(() => {
    if (!state.modelLoaded) {
      if (statusEl) {
        statusEl.textContent = '⚠️ Модель не загрузилась. Игра идёт с заглушкой.';
        statusEl.style.color = '#ff6666';
        setTimeout(() => { statusEl.style.display = 'none'; }, 5000);
      }
    }
  }, 20000);

  // Загрузка модели
  const loader = new GLTFLoader();
  loader.load('car.glb', (gltf) => {
    clearTimeout(loadTimeout);
    carGroup.remove(placeholder);
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 4.5 / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    model.position.x = -center.x * scale;
    model.position.z = -center.z * scale;

    // Поиск колёс
    const wheelNodes = [];
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
      const name = (child.name || '').toLowerCase();
      if (name.includes('rim') || name.includes('tire') ||
          name.includes('brake_disc') || name.includes('brembo') ||
          name.includes('logo_plane')) {
        wheelNodes.push(child);
      }
    });

    // Кластеризация
    const clusters = [];
    const used = new Set();
    wheelNodes.forEach((node, i) => {
      if (used.has(i)) return;
      const cluster = [node];
      used.add(i);
      const p1 = new THREE.Vector3(); node.getWorldPosition(p1);
      wheelNodes.forEach((other, j) => {
        if (used.has(j)) return;
        const p2 = new THREE.Vector3(); other.getWorldPosition(p2);
        if (p1.distanceTo(p2) < 0.6) { cluster.push(other); used.add(j); }
      });
      clusters.push(cluster);
    });

    const rearPivots = [];
    const frontPositions = [];

    clusters.forEach(cluster => {
      const worldCenter = new THREE.Vector3();
      cluster.forEach(n => { const w = new THREE.Vector3(); n.getWorldPosition(w); worldCenter.add(w); });
      worldCenter.divideScalar(cluster.length);
      const localCenter = model.worldToLocal(worldCenter.clone());

      if (localCenter.z > 0) {
        frontPositions.push(localCenter.clone());
        cluster.forEach(n => { if (n.parent) n.parent.remove(n); });
      } else {
        const pivot = new THREE.Group();
        pivot.position.copy(localCenter);
        pivot.quaternion.copy(model.quaternion);
        pivot.rotation.order = 'YXZ';
        model.add(pivot);

        cluster.forEach(n => {
          const wPos = new THREE.Vector3(); n.getWorldPosition(wPos);
          const wQuat = new THREE.Quaternion(); n.getWorldQuaternion(wQuat);
          const wScale = new THREE.Vector3(); n.getWorldScale(wScale);
          n.parent.remove(n);
          pivot.add(n);
          n.position.copy(wPos).sub(worldCenter);
          n.quaternion.copy(wQuat);
          n.scale.copy(wScale);
        });
        rearPivots.push(pivot);
      }
    });

    // Копирование задних колёс на передние позиции
    rearPivots.forEach((rearPivot, idx) => {
      if (idx < frontPositions.length) {
        const frontPivot = rearPivot.clone();
        frontPivot.position.copy(frontPositions[idx]);
        frontPivot.rotation.order = 'YXZ';
        frontPivot.rotation.x = 0;
        frontPivot.rotation.y = 0;
        frontPivot.rotation.z = 0;
        model.add(frontPivot);
        state.wheels.front.push(frontPivot);
      }
    });
    state.wheels.rear = rearPivots;

    // Фары
    function createHeadlight(xPos) {
      const light = new THREE.SpotLight(0xfff0dd, 0, 120, Math.PI / 4.5, 0.5, 1.5);
      light.position.set(xPos, 0.6, 2.1);
      light.target.position.set(xPos, 0, 40);
      model.add(light);
      model.add(light.target);
      state.headlights.push(light);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x333333 })
      );
      bulb.position.copy(light.position);
      model.add(bulb);
      state.bulbs.push(bulb);
    }
    createHeadlight(-0.7);
    createHeadlight(0.7);

    carGroup.add(model);
    state.modelLoaded = true;
    if (statusEl) {
      statusEl.textContent = '✅ Модель загружена!';
      statusEl.style.color = '#88ff88';
      setTimeout(() => { statusEl.style.display = 'none'; }, 2000);
    }
  }, (progress) => {
    if (progress.total && statusEl) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      statusEl.textContent = `⏳ Загрузка модели: ${pct}%`;
    }
  }, (error) => {
    clearTimeout(loadTimeout);
    console.error('Ошибка загрузки:', error);
    if (statusEl) {
      statusEl.textContent = '⚠️ car.glb не найден. Игра идёт с заглушкой.';
      statusEl.style.color = '#ff6666';
      setTimeout(() => { statusEl.style.display = 'none'; }, 5000);
    }
  });

  // === УПРАВЛЕНИЕ ===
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

  // === ОБНОВЛЕНИЕ КАЖДЫЙ КАДР ===
  function update(dt) {
    // Физика
    if (state.input.gas) state.speed += 10 * dt;
    else if (state.input.brake) state.speed -= 18 * dt;
    else state.speed -= Math.sign(state.speed) * 4 * dt;

    state.speed = Math.max(-12, Math.min(30, state.speed));
    if (Math.abs(state.speed) < 0.1 && !state.input.gas && !state.input.brake) state.speed = 0;

    // Руль
    const maxSteer = 0.5;
    if (state.input.left) state.steeringAngle = Math.min(maxSteer, state.steeringAngle + 3 * dt);
    else if (state.input.right) state.steeringAngle = Math.max(-maxSteer, state.steeringAngle - 3 * dt);
    else if (Math.abs(state.steeringAngle) > 0.01) state.steeringAngle -= Math.sign(state.steeringAngle) * 1.5 * dt;
    else state.steeringAngle = 0;

    // Поворот машины
    if (Math.abs(state.speed) > 0.5) {
      const dir = state.speed > 0 ? 1 : -1;
      if (state.input.left) state.carYaw += 1.8 * dt * dir;
      if (state.input.right) state.carYaw -= 1.8 * dt * dir;
    }

    // Движение
    state.carPos.x += Math.sin(state.carYaw) * state.speed * dt;
    state.carPos.z += Math.cos(state.carYaw) * state.speed * dt;

    carGroup.position.copy(state.carPos);
    carGroup.rotation.y = state.carYaw;

    // Вращение колёс
    const spin = state.speed * dt * 1.8;
    state.wheels.rear.forEach(p => { p.rotation.x += spin; });
    state.wheels.front.forEach(p => {
      p.rotation.x += spin;
      p.rotation.y = state.steeringAngle;
    });
  }

  // === ПЕРЕКЛЮЧЕНИЕ ФАР ===
  function toggleLights() {
    state.lightsOn = !state.lightsOn;
    state.headlights.forEach(h => h.intensity = state.lightsOn ? 600 : 0);
    state.bulbs.forEach(b => b.material.color.setHex(state.lightsOn ? 0xffffee : 0x333333));
    return state.lightsOn;
  }

  // === ПУБЛИЧНЫЙ ИНТЕРФЕЙС ===
  return {
    group: carGroup,
    update,
    toggleLights,
    getPos: () => state.carPos,
    getYaw: () => state.carYaw,
    getState: () => state
  };
}
