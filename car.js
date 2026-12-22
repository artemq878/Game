import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createCar(scene) {
  const carGroup = new THREE.Group();
  scene.add(carGroup);

  // Заглушка
  const placeholder = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.8, 4),
    new THREE.MeshStandardMaterial({ color: 0xcc0000, metalness: 0.7, roughness: 0.3 })
  );
  placeholder.position.y = 0.6;
  placeholder.castShadow = true;
  carGroup.add(placeholder);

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
    modelLoaded: false,
    steeringWheel: null
  };

  const debug = document.getElementById('debug');

  const loadTimeout = setTimeout(() => {
    if (!state.modelLoaded && debug) {
      debug.textContent += '\n⚠️ Модель не загрузилась за 20 сек';
    }
  }, 20000);

  const loader = new GLTFLoader();
  loader.load('car.glb', (gltf) => {
    clearTimeout(loadTimeout);
    carGroup.remove(placeholder);
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const boxCenter = box.getCenter(new THREE.Vector3()); // ← переименовано
    const scale = 4.5 / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    model.position.x = -boxCenter.x * scale;
    model.position.z = -boxCenter.z * scale;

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
      const localCenter = model.worldToLocal(worldCenter.clone()); // ← переименовано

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

    // Руль
    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(0, 0.9, -0.5);
    const rimGeo = new THREE.TorusGeometry(0.25, 0.03, 8, 24);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    steeringWheelGroup.add(rim);
    const spokeGeo = new THREE.BoxGeometry(0.04, 0.04, 0.2);
    const spokeMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a });
    const spoke1 = new THREE.Mesh(spokeGeo, spokeMat);
    spoke1.position.set(0, 0, -0.1);
    steeringWheelGroup.add(spoke1);
    const spoke2 = new THREE.Mesh(spokeGeo, spokeMat);
    spoke2.position.set(0, 0, 0.1);
    spoke2.rotation.y = Math.PI / 2;
    steeringWheelGroup.add(spoke2);
    const centerGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16);
    const centerMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const centerMesh = new THREE.Mesh(centerGeo, centerMat);
    centerMesh.rotation.x = Math.PI / 2;
    steeringWheelGroup.add(centerMesh);
    model.add(steeringWheelGroup);
    state.steeringWheel = steeringWheelGroup;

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
    if (debug) debug.textContent += '\n✅ Модель BMW загружена';
  }, (progress) => {
    if (progress.total && debug) {
      const pct = Math.round((progress.loaded / progress.total) * 100);
      debug.textContent = `⏳ Загрузка: ${pct}%`;
    }
  }, (error) => {
    clearTimeout(loadTimeout);
    console.error('Ошибка загрузки:', error);
    if (debug) debug.textContent += '\n⚠️ car.glb не найден, играю с кубом';
  });

  // Управление
  function bindBtn(id, key) {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); state.input[key] = true; });
    btn.addEventListener('pointerup', (e) => { e.stopPropagation(); state.input[key] = false; });
    btn.addEventListener('pointerleave', (e) => { e.stopPropagation(); state.input[key] = false; });
    btn.addEventListener('pointercancel', (e) => { e.stopPropagation(); state.input[key] = false; });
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

  function update(dt) {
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

    const spin = state.speed * dt * 1.8;
    state.wheels.rear.forEach(p => { p.rotation.x += spin; });
    state.wheels.front.forEach(p => {
      p.rotation.x += spin;
      p.rotation.y = state.steeringAngle;
    });

    if (state.steeringWheel) {
      state.steeringWheel.rotation.y = state.steeringAngle * 2;
    }
  }

  function toggleLights() {
    state.lightsOn = !state.lightsOn;
    state.headlights.forEach(h => h.intensity = state.lightsOn ? 600 : 0);
    state.bulbs.forEach(b => b.material.color.setHex(state.lightsOn ? 0xffffee : 0x333333));
    return state.lightsOn;
  }

  return {
    group: carGroup,
    update,
    toggleLights,
    getPos: () => state.carPos,
    getYaw: () => state.carYaw,
    getState: () => state
  };
}
