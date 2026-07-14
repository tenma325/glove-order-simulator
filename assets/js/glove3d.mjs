import * as THREE from '../vendor/three/three.module.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';

const qs = (selector, scope = document) => scope.querySelector(selector);
const qsa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const catalog = window.GLOVE_CATALOG;

const stage = qs('#threeStage');
const previewCard = qs('.preview-card');
const loading = qs('#threeLoading');
if (previewCard) previewCard.dataset.mode = 'three';

if (stage && catalog) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0.25, 2.15, 7.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 4.8;
  controls.maxDistance = 10.5;
  controls.target.set(0, 0.05, 0);

  scene.add(new THREE.HemisphereLight(0xfff2dc, 0x4f2c19, 2.2));
  const key = new THREE.DirectionalLight(0xffefd4, 3.4);
  key.position.set(-4.5, 7, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffb66b, 1.5);
  fill.position.set(4, 2.8, -3.4);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 96),
    new THREE.ShadowMaterial({ opacity: 0.18 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.68;
  floor.receiveShadow = true;
  scene.add(floor);

  const gloveRoot = new THREE.Group();
  gloveRoot.name = 'blenderGloveRoot';
  gloveRoot.rotation.set(-0.25, 0.1, 0.03);
  scene.add(gloveRoot);

  const partMaterials = new Map();
  let embroiderySprite = null;

  const loader = new GLTFLoader();
  loader.load('assets/models/baseball_glove.glb', (gltf) => {
    const model = gltf.scene;
    model.name = 'BlenderGeneratedBaseballGlove';
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          obj.material = obj.material.clone();
          obj.material.roughness = Math.max(obj.material.roughness ?? 0.7, 0.62);
          obj.material.metalness = 0.02;
          const part = inferPart(obj.name, obj.material.name);
          if (part) {
            if (!partMaterials.has(part)) partMaterials.set(part, []);
            partMaterials.get(part).push(obj.material);
          }
        }
      }
    });

    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    model.position.sub(center);
    const scale = 3.95 / Math.max(size.x, size.y, size.z);
    model.scale.setScalar(scale);
    model.rotation.set(Math.PI / 2, 0, 0);
    gloveRoot.add(model);

    refreshModel();
    loading?.remove();
  }, undefined, (error) => {
    console.error('GLB load failed', error);
    if (loading) loading.textContent = '3Dモデルの読み込みに失敗しました';
  });

  function inferPart(objectName = '', materialName = '') {
    const value = `${objectName} ${materialName}`.toLowerCase();
    for (const key of ['palm', 'back', 'thumb', 'fingers', 'web', 'laces', 'binding', 'stitch']) {
      if (value.includes(`part_${key}`) || value.includes(`_${key}`) || value.includes(key)) return key;
    }
    return null;
  }

  function getCurrentColors() {
    const result = { ...catalog.defaults.colors };
    qsa('.swatch[aria-pressed="true"]').forEach((swatch) => {
      result[swatch.dataset.part] = swatch.dataset.color;
    });
    return Object.fromEntries(Object.entries(result).map(([part, colorId]) => {
      const type = part === 'stitch' ? 'stitch' : 'leather';
      return [part, colorById(colorId, type).hex];
    }));
  }

  function colorById(id, type = 'leather') {
    const list = type === 'stitch' ? catalog.stitchColors : catalog.colors;
    return list.find((item) => item.id === id) || list[0];
  }

  function currentEmbroideryText() {
    const enabled = qs('#embroideryEnabled')?.checked;
    const text = qs('#embroideryText')?.value?.trim();
    return enabled && text ? text.toUpperCase() : '';
  }

  function refreshModel() {
    const colors = getCurrentColors();
    for (const [part, mats] of partMaterials.entries()) {
      const hex = colors[part] || colors.binding || '#A05200';
      mats.forEach((mat) => {
        mat.color.set(hex);
        mat.needsUpdate = true;
      });
    }
    if (embroiderySprite) {
      gloveRoot.remove(embroiderySprite);
      embroiderySprite.material.map?.dispose?.();
      embroiderySprite.material.dispose?.();
      embroiderySprite = null;
    }
    const text = currentEmbroideryText();
    if (text) {
      embroiderySprite = makeLabelSprite(text, colors.stitch || '#D9A441');
      embroiderySprite.name = 'liveEmbroiderySprite';
      embroiderySprite.position.set(0, -0.22, 1.08);
      embroiderySprite.scale.set(1.15, 0.32, 1);
      gloveRoot.add(embroiderySprite);
    }
  }

  function makeLabelSprite(text, color = '#D9A441') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '900 56px Inter Tight, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(42,20,8,.55)';
    ctx.lineWidth = 5;
    ctx.strokeText(text, 256, 64);
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true });
    return new THREE.Sprite(material);
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
  }

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    gloveRoot.rotation.z = Math.sin(performance.now() / 2400) * 0.025;
    renderer.render(scene, camera);
  }

  qsa('.view-mode-tab').forEach((button) => {
    button.addEventListener('click', () => {
      const mode = button.dataset.viewMode;
      previewCard.dataset.mode = mode;
      qsa('.view-mode-tab').forEach((tab) => tab.setAttribute('aria-pressed', String(tab === button)));
      resize();
      // Redraw the 2D order-image canvas after it becomes visible (width was 0 while hidden).
      if (mode === 'canvas') { window.dispatchEvent(new Event('resize')); }
    });
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('.swatch') || event.target.closest('.choice-card')) setTimeout(refreshModel, 0);
  });
  ['input', 'change'].forEach((type) => document.addEventListener(type, (event) => {
    if (event.target.matches('#embroideryText, #embroideryEnabled, #embroideryColor, #webSelect, #viewSelect')) setTimeout(refreshModel, 0);
  }));
  window.addEventListener('resize', resize);
  resize();
  animate();
  window.glove3dRefresh = refreshModel;
}

