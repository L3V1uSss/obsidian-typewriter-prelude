/* tn-patch:anim-perf-and-leak-fixes-v1 */
/* tn-patch:typing-feel-and-smooth-ime-v1 */
// Independent 3D Braun-inspired industrial minimalist typewriter model (V7 Refined).
// Spaced tactile keys (cobalt blue, mercury grey, Braun signal orange)
// with crisp physical depression travel, lamp toggle + color selection, and dual light-set support.

import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import {grainTexture, knurlTexture, paperTexture} from './textures';
import {buildPrintheadAssembly, normalizePrintheadId} from './printheads';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const cylX = (radius, length, segments = 64) => {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, segments, 1);
  return geometry.rotateZ(Math.PI / 2);
};

function studioEnvironment(pmrem) {
  const room = new THREE.Scene();
  const wallMaterial = new THREE.MeshBasicMaterial({color: 0x1a1c20, side: THREE.BackSide});
  room.add(new THREE.Mesh(new THREE.BoxGeometry(22, 14, 22), wallMaterial));
  const panel = (w, h, color, strength, position) => {
    const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
    material.color = new THREE.Color(color).multiplyScalar(strength);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    plane.position.set(position[0], position[1], position[2]);
    plane.lookAt(0, position[1] < 0 ? 10 : 0, 0);
    room.add(plane);
  };
  panel(14, 4.5, 0xfbfaf7, 3.0, [0, 6.6, 2]);
  panel(5, 8, 0xeef3fa, 1.8, [-10.5, 1.5, 2]);
  panel(5, 8, 0xf7f4ee, 1.6, [10.5, 1.5, 2]);
  panel(14, 4, 0xffffff, 1.25, [0, 2, 10.5]);
  panel(12, 6, 0x2c2f34, 0.75, [0, -6.6, 0]);
  const target = pmrem.fromScene(room, 0.03);
  room.traverse((object) => {
    if (object.geometry) {
      object.geometry.dispose();
      object.material.dispose();
    }
  });
  return target;
}

function upwardHaloTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size * 0.56;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createLinearGradient(0, cy - 10, 0, cy + 4);
  mask.addColorStop(0, 'rgba(255, 255, 255, 1)');
  mask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function ledGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 230, 190, 1)');
  grad.addColorStop(0.22, 'rgba(255, 115, 36, 0.78)');
  grad.addColorStop(0.55, 'rgba(235, 78, 22, 0.22)');
  grad.addColorStop(1, 'rgba(235, 78, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function tunerDialTexture({width, height, cols, cell, offset, maxAniso}) {
  const k = Math.min(8, Math.floor(4096 / Math.max(width, height, 1)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  const ctx = canvas.getContext('2d');
  ctx.scale(k, k);

  ctx.fillStyle = '#15171b';
  ctx.fillRect(0, 0, width, height);

  const topShadow = ctx.createLinearGradient(0, 0, 0, height * 0.32);
  topShadow.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  topShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, width, height * 0.32);

  const botShadow = ctx.createLinearGradient(0, height, 0, height * 0.75);
  botShadow.addColorStop(0, 'rgba(0, 0, 0, 0.54)');
  botShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(0, height * 0.75, width, height * 0.25);

  const leftShadow = ctx.createLinearGradient(0, 0, 12, 0);
  leftShadow.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
  leftShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = leftShadow;
  ctx.fillRect(0, 0, 12, height);

  const rightShadow = ctx.createLinearGradient(width, 0, width - 12, 0);
  rightShadow.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
  rightShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rightShadow;
  ctx.fillRect(width - 12, 0, 12, height);

  const white = 'rgba(238, 240, 243, 0.94)';
  const muted = 'rgba(232, 235, 238, 0.34)';
  const orange = 'rgba(238, 96, 38, 0.96)';
  const mid = height * 0.54;
  const sans = '"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif';

  ctx.fillStyle = muted;
  ctx.fillRect(offset - 1, mid - 0.3, cols * cell + 2, 0.6);

  for (let col = 0; col <= cols; col++) {
    const x = offset + col * cell;
    const major = col % 10 === 0;
    const half = col % 5 === 0;
    const len = major ? height * 0.22 : half ? height * 0.15 : height * 0.08;
    ctx.fillStyle = major ? white : half ? orange : muted;
    ctx.fillRect(x - 0.32, mid - len, 0.64, len);
    if (half) {
      ctx.fillStyle = major ? muted : orange;
      ctx.fillRect(x - 0.3, mid + 0.6, 0.6, height * 0.09);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 ${(height * 0.27).toFixed(2)}px ${sans}`;
  ctx.fillStyle = white;
  for (let col = 10; col <= cols; col += 10) {
    ctx.fillText(String(col), offset + col * cell, mid - height * 0.26);
  }
  ctx.font = `600 ${(height * 0.21).toFixed(2)}px ${sans}`;
  ctx.fillStyle = orange;
  for (let col = 5; col <= cols; col += 10) {
    ctx.fillText(String(col), offset + col * cell, height * 0.91);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso || 16;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function tunerDialEmissiveTexture({width, height, cols, cell, offset, maxAniso}) {
  const k = Math.min(8, Math.floor(4096 / Math.max(width, height, 1)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  const ctx = canvas.getContext('2d');
  ctx.scale(k, k);

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  const centerWash = ctx.createLinearGradient(0, 0, 0, height);
  centerWash.addColorStop(0, 'rgba(255, 255, 255, 0)');
  centerWash.addColorStop(0.28, 'rgba(255, 255, 255, 0.025)');
  centerWash.addColorStop(0.54, 'rgba(255, 255, 255, 0.065)');
  centerWash.addColorStop(0.8, 'rgba(255, 255, 255, 0.02)');
  centerWash.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = centerWash;
  ctx.fillRect(10, 0, Math.max(1, width - 20), height);

  const mid = height * 0.54;
  const sans = '"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif';

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(offset - 1, mid - 0.3, cols * cell + 2, 0.6);

  for (let col = 0; col <= cols; col++) {
    const x = offset + col * cell;
    const major = col % 10 === 0;
    const half = col % 5 === 0;
    const len = major ? height * 0.22 : half ? height * 0.15 : height * 0.08;
    ctx.fillStyle = major ? 'rgba(255,255,255,0.96)' : half ? 'rgba(255,255,255,0.74)' : 'rgba(255,255,255,0.34)';
    ctx.fillRect(x - 0.32, mid - len, 0.64, len);
    if (half) {
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.fillRect(x - 0.3, mid + 0.6, 0.6, height * 0.09);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 ${(height * 0.27).toFixed(2)}px ${sans}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  for (let col = 10; col <= cols; col += 10) {
    ctx.fillText(String(col), offset + col * cell, mid - height * 0.26);
  }
  ctx.font = `600 ${(height * 0.21).toFixed(2)}px ${sans}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  for (let col = 5; col <= cols; col += 10) {
    ctx.fillText(String(col), offset + col * cell, height * 0.91);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso || 16;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function acrylicRulerTexture({width, height, cols, cell, offset}) {
  const k = 4;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  const ctx = canvas.getContext('2d');
  ctx.scale(k, k);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(0, 0, width, 0.8);
  ctx.fillStyle = 'rgba(30, 34, 40, 0.22)';
  ctx.fillRect(0, height - 0.8, width, 0.8);

  for (let col = 0; col <= cols; col++) {
    const x = offset + col * cell;
    const major = col % 10 === 0;
    const half = col % 5 === 0;
    const len = major ? height * 0.45 : half ? height * 0.3 : height * 0.18;
    ctx.fillStyle = half && !major ? 'rgba(224, 83, 31, 0.72)' : 'rgba(28, 32, 38, 0.48)';
    ctx.fillRect(x - 0.28, height - len - 0.8, 0.56, len);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function braunBrandTexture({width, height}) {
  const k = 8;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * k));
  canvas.height = Math.max(1, Math.round(height * k));
  const ctx = canvas.getContext('2d');
  ctx.scale(k, k);

  const sans = '"Helvetica Neue", "Inter", "Segoe UI", Arial, sans-serif';
  const cy = height * 0.54;
  const mainSize = height * 0.52;
  const subSize = height * 0.36;
  const title = 'PRELUDE';
  const model = 'T1';
  const spacing = mainSize * 0.18;

  ctx.font = `600 ${mainSize}px ${sans}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#25282d';

  let x = 2;
  for (const ch of title) {
    ctx.fillText(ch, x, cy);
    x += ctx.measureText(ch).width + spacing;
  }

  x += mainSize * 0.42;
  ctx.font = `500 ${subSize}px ${sans}`;
  ctx.fillStyle = '#6c717a';
  ctx.fillText(model, x, cy + mainSize * 0.04);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

function ribbonBand(curve, offset, width, segments) {
  const positions = [];
  const normals = [];
  const index = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const point = curve.getPoint(u);
    const tangent = curve.getTangent(u);
    const side = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    const centre = point.clone().addScaledVector(side, offset);
    const a = centre.clone().addScaledVector(side, width / 2);
    const b = centre.clone().addScaledVector(side, -width / 2);
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    normals.push(side.x * 0.3, side.y * 0.3, 0.95, -side.x * 0.3, -side.y * 0.3, 0.95);
  }
  for (let i = 0; i < segments; i++) {
    const k = i * 2;
    index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

export function createBraunMachine(canvas, onReady) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  } catch (error) {
    console.warn('Braun typewriter model disabled: WebGL is not available.', error);
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 16;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = studioEnvironment(pmrem);
  const shared = {
    knurl: knurlTexture(76),
    grain: grainTexture(8, 20),
    upwardHalo: upwardHaloTexture(),
    ledGlow: ledGlowTexture()
  };
  const raycaster = new THREE.Raycaster();

  let scene = null;
  let camera = null;
  let parts = {};
  let owned = [];
  let lastSpec = null;
  let lost = false;
  let ready = false;
  let generation = 0;
  let breathSpeed = 30;
  let breathRaf = 0;
  let lastBreathRender = 0;
  let paused = false;
  let lastRibbonKey = '';
  let lastShadowKey = '';

  const own = (texture) => {
    owned.push(texture);
    return texture;
  };

  function part(geometry, material, {cast = true, receive = true} = {}) {
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = cast;
    object.receiveShadow = receive;
    return object;
  }

  function applyBreathingLed(nowMs) {
    if (!parts.pilotLed || !parts.ledGlow) return;
    let pulse = 1;
    if (breathSpeed > 0) {
      const freq = 0.22 + (breathSpeed / 100) * 1.38;
      const wave = 0.5 - 0.5 * Math.cos((nowMs * 0.001) * freq * Math.PI * 2);
      pulse = 0.18 + 0.82 * wave;
    }
    parts.pilotLed.material.emissiveIntensity = 0.55 + 2.65 * pulse;
    parts.ledGlow.material.opacity = 0.18 + 0.72 * pulse;
    const s = 10 + 7.5 * pulse;
    parts.ledGlow.scale.set(s, s, 1);
  }

  function stopBreathLoop() {
    if (breathRaf) {
      cancelAnimationFrame(breathRaf);
      breathRaf = 0;
    }
  }

  function setPaused(nextPaused) {
    const val = !!nextPaused;
    if (paused === val) return;
    paused = val;
    if (paused) {
      stopBreathLoop();
    } else {
      ensureBreathLoop();
    }
  }

  function ensureBreathLoop() {
    if (paused || document.hidden || breathSpeed <= 0 || lost || !ready || !scene) {
      stopBreathLoop();
      return;
    }
    if (breathRaf) return;
    const tick = (nowMs) => {
      breathRaf = 0;
      if (paused || document.hidden || breathSpeed <= 0 || lost || !ready || !scene) return;
      if (nowMs - lastBreathRender >= 32) {
        lastBreathRender = nowMs;
        applyBreathingLed(nowMs);
        renderer.render(scene, camera);
      }
      breathRaf = requestAnimationFrame(tick);
    };
    breathRaf = requestAnimationFrame(tick);
  }

  function materials(spec) {
    const env = spec.theme.environment;
    const {knurl, grain} = shared;
    return {
      chassis: new THREE.MeshPhysicalMaterial({
        color: 0xe8e6e0,
        roughness: 0.64,
        metalness: 0.03,
        clearcoat: 0.06,
        clearcoatRoughness: 0.5,
        envMapIntensity: 0.5,
        roughnessMap: grain
      }),
      chassisDeck: new THREE.MeshStandardMaterial({
        color: 0xdcdad3,
        roughness: 0.62,
        metalness: 0.04,
        envMapIntensity: 0.52,
        roughnessMap: grain
      }),
      platenWhite: new THREE.MeshStandardMaterial({
        color: 0xe4e2dc,
        roughness: 0.78,
        metalness: 0.02,
        envMapIntensity: 0.45,
        bumpMap: grain,
        bumpScale: 0.22
      }),
      recess: new THREE.MeshStandardMaterial({
        color: 0x1a1c20,
        roughness: 0.88,
        metalness: 0.05,
        envMapIntensity: env * 0.25
      }),
      deepWell: new THREE.MeshStandardMaterial({
        color: 0x0c0d10,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.1
      }),
      seam: new THREE.MeshStandardMaterial({
        color: 0x9c9d9a,
        roughness: 0.8,
        metalness: 0.1
      }),
      aluminum: new THREE.MeshStandardMaterial({
        color: 0xd5d9de,
        metalness: 0.82,
        roughness: 0.34,
        envMapIntensity: 1.0
      }),
      brushedSteel: new THREE.MeshStandardMaterial({
        color: 0xc4c9d0,
        metalness: 0.88,
        roughness: 0.28,
        envMapIntensity: 1.08
      }),
      darkAnodized: new THREE.MeshStandardMaterial({
        color: 0x2f3339,
        metalness: 0.68,
        roughness: 0.42,
        envMapIntensity: 0.75
      }),
      keyLightGrey: new THREE.MeshStandardMaterial({
        color: 0xb9bcb8,
        roughness: 0.52,
        metalness: 0.05,
        envMapIntensity: 0.55
      }),
      keyCobaltBlue: new THREE.MeshStandardMaterial({
        color: 0x2b73e0,
        roughness: 0.42,
        metalness: 0.06,
        envMapIntensity: 0.62
      }),
      rubber: new THREE.MeshStandardMaterial({
        color: 0x222428,
        roughness: 0.84,
        envMapIntensity: env * 0.38,
        bumpMap: grain,
        bumpScale: 0.28
      }),
      knurledGraphite: new THREE.MeshStandardMaterial({
        color: 0x2c2f34,
        roughness: 0.62,
        metalness: 0.14,
        envMapIntensity: 0.55,
        normalMap: knurl
      }),
      orange: new THREE.MeshStandardMaterial({
        color: 0xe0531f,
        roughness: 0.36,
        metalness: 0.04,
        envMapIntensity: 0.65
      }),
      pilotLed: new THREE.MeshStandardMaterial({
        color: 0xffa652,
        emissive: new THREE.Color(0xff6b1a),
        emissiveIntensity: 2.6,
        roughness: 0.2
      }),
      clearAcrylic: new THREE.MeshPhysicalMaterial({
        color: 0xf4f7fb,
        roughness: 0.08,
        metalness: 0,
        transparent: true,
        opacity: 0.28,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.4,
        depthWrite: false
      }),
      dialGlass: new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.08,
        metalness: 0,
        transparent: true,
        opacity: 0.04,
        clearcoat: 0.6,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.7,
        depthWrite: false
      }),
      ribbonBlack: new THREE.MeshStandardMaterial({color: 0x181a1d, roughness: 0.9, side: THREE.DoubleSide}),
      ribbonOrange: new THREE.MeshStandardMaterial({color: 0xd94e1f, roughness: 0.82, side: THREE.DoubleSide}),
      paper: new THREE.MeshStandardMaterial({
        map: own(paperTexture(spec.paper.color)),
        roughness: 0.92,
        envMapIntensity: env * 0.35
      }),
      lightBar: new THREE.MeshStandardMaterial({
        color: 0xfffaf0,
        emissive: new THREE.Color(spec.theme.light),
        emissiveIntensity: 2.4,
        roughness: 0.3
      }),
      hitInvisible: new THREE.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false})
    };
  }

  function measures(spec) {
    const {layout, grid} = spec;
    const sheet = layout.sheet;
    const gridLeft = grid.left;
    const gridRight = Number.isFinite(grid.right) ? grid.right : grid.left + grid.cols * grid.cellWidth;
    const margin = layout.margin;
    const platenLeft = layout.platen.left;
    const platenRight = layout.platen.right;
    return {
      W: layout.width,
      H: layout.height,
      sheet,
      margin,
      platenY: layout.platenY,
      platenR: layout.platenRadius,
      bailY: layout.bailY,
      machineH: layout.machineHeight,
      gridLeft,
      gridRight,
      cols: grid.cols,
      cellW: grid.cellWidth,
      platenLeft,
      platenRight,
      platenLen: platenRight - platenLeft,
      platenCx: (platenLeft + platenRight) / 2,
      earW: clamp(margin * 0.16, 14, 24),
      knobW: clamp(margin * 0.22, 18, 34)
    };
  }

  function buildPaperPlane(m, mat, spec) {
    const {sheet} = m;
    const centre = [sheet.x + sheet.width / 2, -(sheet.y + sheet.height / 2)];
    const occluder = new THREE.Mesh(
      new THREE.PlaneGeometry(sheet.width, sheet.height),
      new THREE.MeshBasicMaterial({colorWrite: false})
    );
    occluder.position.set(centre[0], centre[1], 0);
    occluder.renderOrder = -1;

    const catchTop = Math.max(sheet.y, m.bailY - 160);
    const catchHeight = sheet.y + sheet.height - catchTop;
    const shadow = new THREE.ShadowMaterial({
      opacity: spec.paper.appearance === 'light' ? 0.24 : 0.44,
      color: 0x16181c
    });
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(sheet.width, catchHeight), shadow);
    catcher.position.set(centre[0], -(catchTop + catchHeight / 2), 0.2);
    catcher.receiveShadow = true;
    scene.add(occluder, catcher);

    const curlGeometry = new THREE.CylinderGeometry(
      m.platenR + 1.2,
      m.platenR + 1.2,
      sheet.width,
      64,
      1,
      true,
      -Math.PI * 0.02,
      Math.PI * 0.62
    );
    const curl = part(curlGeometry.rotateZ(Math.PI / 2), mat.paper, {cast: false});
    curl.position.set(sheet.x + sheet.width / 2, -m.platenY, -m.platenR);
    curl.rotation.x = Math.PI;
    scene.add(curl);
  }

  function buildPlaten(m, mat) {
    const {platenR, platenY, earW, knobW} = m;
    const platen = part(cylX(platenR, m.platenLen, 96), mat.platenWhite);
    platen.position.set(m.platenCx, -platenY, -platenR);
    const shaft = part(cylX(4.2, m.platenLen + 124, 24), mat.aluminum);
    shaft.position.copy(platen.position);
    scene.add(platen, shaft);
    parts.platen = platen;

    for (const side of [-1, 1]) {
      const endX = side < 0 ? m.platenLeft : m.platenRight;
      const collar = part(cylX(platenR * 0.88, 3.5, 48), mat.aluminum);
      collar.position.set(endX + side * 1.8, -platenY, -platenR);

      const ear = part(new RoundedBoxGeometry(earW, platenR * 2.9, platenR * 2.35, 2, 1.8), mat.chassis);
      ear.position.set(endX + side * (earW / 2 + 3.5), -(platenY + platenR * 0.1), -platenR * 0.88);

      const knobX = endX + side * (earW + 7 + knobW / 2);
      const knob = part(cylX(platenR * 0.94, knobW, 72), mat.knurledGraphite);
      knob.position.set(knobX, -platenY, -platenR);

      const endCap = part(cylX(platenR * 0.78, 2.0, 48), mat.aluminum);
      endCap.position.set(knobX + side * (knobW / 2 + 1), -platenY, -platenR);

      scene.add(collar, ear, knob, endCap);
    }

    const leverReach = clamp(m.margin * 0.42, 20, 62);
    const baseX = m.platenLeft - earW * 0.55;
    const baseY = -(platenY - platenR * 0.45);
    const topY = -(platenY - platenR * 2.15);
    const riserH = Math.abs(topY - baseY);

    const bladeGroup = new THREE.Group();
    const riser = part(new RoundedBoxGeometry(5.2, riserH, 2.6, 2, 0.6), mat.brushedSteel);
    riser.position.set(baseX - 3, (baseY + topY) / 2, 14);
    riser.rotation.z = 0.24;
    riser.rotation.x = -0.35;

    const arm = part(new RoundedBoxGeometry(leverReach * 0.88, 5.2, 2.6, 2, 0.6), mat.brushedSteel);
    arm.position.set(baseX - leverReach * 0.46, topY, 21);

    const grip = part(new RoundedBoxGeometry(22, 8.2, 6.2, 2, 1.4), mat.orange);
    grip.position.set(baseX - leverReach * 0.92 - 9, topY, 21);

    bladeGroup.add(riser, arm, grip);
    scene.add(bladeGroup);
  }

  function buildBail(m, mat) {
    const {sheet, bailY, platenY, platenR} = m;
    const bailLeft = m.platenLeft - 4;
    const bailRight = m.platenRight + 4;
    const rulerW = bailRight - bailLeft;
    const rulerH = 11.5;

    const ruler = part(new RoundedBoxGeometry(rulerW, rulerH, 2.2, 2, 0.6), mat.clearAcrylic, {cast: false, receive: false});
    ruler.position.set(m.platenCx, -bailY, 9.6);
    ruler.renderOrder = 2;
    scene.add(ruler);

    const rulerCols = Math.max(10, Math.floor((rulerW - 24) / m.cellW));
    const rulerOffset = (rulerW - rulerCols * m.cellW) / 2;
    const tickTex = own(acrylicRulerTexture({
      width: rulerW,
      height: rulerH,
      cols: rulerCols,
      cell: m.cellW,
      offset: rulerOffset
    }));
    const tickPlate = part(
      new THREE.PlaneGeometry(rulerW, rulerH),
      new THREE.MeshBasicMaterial({map: tickTex, transparent: true, depthWrite: false}),
      {cast: false, receive: false}
    );
    tickPlate.position.set(m.platenCx, -bailY, 10.85);
    tickPlate.renderOrder = 3;
    scene.add(tickPlate);

    const bailChromeMat = new THREE.MeshStandardMaterial({
      color: 0xe8edf2,
      metalness: 0.96,
      roughness: 0.14,
      envMapIntensity: 1.5
    });
    const stiffener = part(cylX(1.35, rulerW, 24), bailChromeMat);
    stiffener.position.set(m.platenCx, -(bailY - rulerH / 2 + 0.8), 10.2);
    scene.add(stiffener);

    for (const x of [bailLeft, bailRight]) {
      const out = x < m.platenCx ? -1 : 1;
      const clampBlock = part(new RoundedBoxGeometry(5.5, rulerH + 1.5, 4.2, 2, 0.6), mat.aluminum);
      clampBlock.position.set(x + out * 1.5, -bailY, 9.6);
      const strutLen = Math.hypot(platenY - bailY, platenR * 0.4 + 9.6);
      const strut = part(new THREE.BoxGeometry(2.6, strutLen * 0.68, 3.0), mat.aluminum);
      strut.position.set(x + out * 3.5, -(bailY + platenY) / 2, 2);
      strut.rotation.x = 0.45;
      scene.add(clampBlock, strut);
    }

    const wheelW = 8;
    const wheelR = clamp(m.machineH * 0.036, 7, 10.5);
    for (const f of [0.16, 0.84]) {
      const x = sheet.x + sheet.width * f;
      const wheel = part(cylX(wheelR, wheelW, 36), mat.rubber);
      wheel.position.set(x, -bailY, 6.2);
      scene.add(wheel);
    }
  }

  function buildBody(m, mat) {
    const {H, platenY, platenR, machineH} = m;
    const tilt = 0.34;
    const deckVisible = machineH * 0.16;
    const deckDepth = deckVisible / Math.sin(tilt);
    const frontScreen = H - (platenY + platenR * 1.05 + deckVisible);
    const bodyHeight = (frontScreen + 44) / Math.cos(tilt);
    const bodyW = m.platenLen + 2 * (m.earW + m.knobW * 0.52);

    const body = new THREE.Group();
    body.position.set(m.platenCx, -(platenY + platenR * 1.05 + deckVisible), 30);
    body.rotation.x = tilt;
    scene.add(body);

    const chamfer = Math.min(7, deckDepth * 0.12);
    const profile = new THREE.Shape();
    profile.moveTo(deckDepth, 0);
    profile.lineTo(chamfer, 0);
    profile.lineTo(0, -chamfer);
    profile.lineTo(0, -bodyHeight);
    profile.lineTo(deckDepth, -bodyHeight);
    profile.closePath();

    const shellGeometry = new THREE.ExtrudeGeometry(profile, {
      depth: bodyW,
      bevelEnabled: true,
      bevelThickness: 1.8,
      bevelSize: 1.8,
      bevelSegments: 2,
      curveSegments: 6
    });
    shellGeometry.rotateY(Math.PI / 2);
    shellGeometry.translate(-bodyW / 2, -1.8, -1.8);
    body.add(part(shellGeometry, mat.chassis));

    const trimBack = part(new THREE.BoxGeometry(bodyW - 12, 2.0, 2.8), mat.aluminum);
    trimBack.position.set(0, 0.8, -deckDepth + 4.5);
    body.add(trimBack);

    parts.body = body;
    const innerSpan = buildSeamlessShoulders(m, mat, body, deckDepth, bodyW, chamfer);

    const channelW = Math.max(120, innerSpan + 6);
    const channel = part(new RoundedBoxGeometry(channelW, 7.5, deckDepth * 0.68, 2, 1.0), mat.recess, {cast: false});
    channel.position.set(0, -2.8, -deckDepth * 0.5);
    body.add(channel);

    buildFrontPanel(m, mat, body, {tilt, chamfer, frontScreen, bodyW});
    return {innerSpan, bodyW};
  }

  function buildSeamlessShoulders(m, mat, body, deckDepth, bodyW, chamfer) {
    const hoodH = 10.5;
    const hoodDepth = Math.max(18, deckDepth - chamfer * 0.65);
    const slopeW = clamp(bodyW * 0.056, 26, 48);
    const halfBody = bodyW / 2;
    const baseInnerAbs = Math.max(80, halfBody - slopeW);

    parts.spools = [];
    parts.ribbonExits = [];

    for (const side of [-1, 1]) {
      const outerX = side * halfBody;
      const baseInnerX = side * baseInnerAbs;

      const shape = new THREE.Shape();
      if (side < 0) {
        shape.moveTo(outerX, -4);
        shape.lineTo(baseInnerX, -4);
        shape.lineTo(baseInnerX, 0);
        shape.lineTo(outerX, hoodH);
      } else {
        shape.moveTo(baseInnerX, -4);
        shape.lineTo(outerX, -4);
        shape.lineTo(outerX, hoodH);
        shape.lineTo(baseInnerX, 0);
      }
      shape.closePath();

      const shoulderGeo = new THREE.ExtrudeGeometry(shape, {
        depth: hoodDepth,
        bevelEnabled: true,
        bevelThickness: 0.5,
        bevelSize: 0.4,
        bevelSegments: 2
      });
      const shoulder = part(shoulderGeo, mat.chassis);
      shoulder.position.set(0, 0, -deckDepth + 1.2);
      body.add(shoulder);

      const exitX = (outerX + baseInnerX) * 0.5;
      const exitY = hoodH * 0.46;
      const exitZ = -deckDepth * 0.38;
      const slit = part(new THREE.BoxGeometry(2.0, 4.0, 6.0), mat.darkAnodized, {cast: false});
      slit.position.set(exitX, exitY, exitZ);
      slit.rotation.z = side * Math.atan2(hoodH, slopeW);
      body.add(slit);

      parts.ribbonExits.push(new THREE.Vector3(exitX - side * 1.4, exitY, exitZ));
    }

    return baseInnerAbs * 2;
  }

  function buildFrontPanel(m, mat, body, {tilt, chamfer, frontScreen, bodyW}) {
    const cosT = Math.cos(tilt);
    const toLocal = (below) => -below / cosT;

    const barTop = chamfer * cosT + clamp(frontScreen * 0.08, 6, 12);
    const barH = clamp(frontScreen * 0.25, 21, 30);
    const scaleW = clamp(bodyW * 0.74, 180, m.platenLen * 0.8);
    const scaleY = toLocal(barTop + barH / 2);

    const dialGroup = new THREE.Group();
    dialGroup.position.set(0, scaleY, 0.2);
    body.add(dialGroup);

    const bezelFrame = part(new RoundedBoxGeometry(scaleW + 4, barH + 3.6, 1.1, 2, 0.7), mat.darkAnodized, {cast: false});
    bezelFrame.position.z = 0.05;
    dialGroup.add(bezelFrame);

    const dialCols = Math.max(20, Math.min(80, Math.round(m.cols / 5) * 5));
    const innerSpan = Math.max(80, scaleW - 28);
    const dialCell = innerSpan / dialCols;
    const dialOffset = (scaleW - innerSpan) / 2;

    const dialTex = own(tunerDialTexture({
      width: scaleW,
      height: barH,
      cols: dialCols,
      cell: dialCell,
      offset: dialOffset,
      maxAniso
    }));
    const dialEmissive = own(tunerDialEmissiveTexture({
      width: scaleW,
      height: barH,
      cols: dialCols,
      cell: dialCell,
      offset: dialOffset,
      maxAniso
    }));
    const dialMat = new THREE.MeshStandardMaterial({
      map: dialTex,
      emissive: new THREE.Color(0xff9a38),
      emissiveMap: dialEmissive,
      emissiveIntensity: 1.25,
      roughness: 0.5,
      metalness: 0.04
    });
    const dialFace = part(new THREE.PlaneGeometry(scaleW, barH), dialMat, {cast: false});
    dialFace.position.z = 0.65;
    dialGroup.add(dialFace);
    parts.dialMat = dialMat;
    parts.dialInnerSpan = innerSpan;

    const needleH = barH * 0.9;
    const needleGroup = new THREE.Group();
    const needleStem = part(new THREE.BoxGeometry(1.6, needleH, 0.8), mat.orange, {cast: false});
    const needleCap = part(new THREE.BoxGeometry(4.6, 2.4, 1.2), mat.orange, {cast: false});
    needleCap.position.y = needleH / 2 + 0.9;
    needleGroup.add(needleStem, needleCap);
    needleGroup.position.set(0, scaleY, 1.15);
    body.add(needleGroup);
    parts.pointer = needleGroup;

    const glassPane = part(new THREE.PlaneGeometry(scaleW + 0.5, barH + 0.5), mat.dialGlass, {cast: false, receive: false});
    glassPane.position.z = 1.38;
    glassPane.renderOrder = 3;
    dialGroup.add(glassPane);

    const seamY = toLocal(barTop + barH + clamp(frontScreen * 0.08, 6, 11));
    const seam = part(new THREE.BoxGeometry(bodyW - 12, 0.9, 0.4), mat.seam, {cast: false});
    seam.position.set(0, seamY, 0.15);
    body.add(seam);

    const lowerTop = barTop + barH + clamp(frontScreen * 0.1, 8, 13);
    const lowerSpace = Math.max(20, frontScreen - lowerTop);
    const rowY = toLocal(lowerTop + lowerSpace * 0.48);
    const leftEdge = -scaleW / 2;
    const rightEdge = scaleW / 2;

    const cols = 10;
    const rows = 3;
    const pitch = clamp(lowerSpace * 0.17, 3.8, 5.4);
    const dotR = pitch * 0.27;
    const dotGeo = new THREE.CylinderGeometry(dotR, dotR, 0.6, 12).rotateX(Math.PI / 2);
    const dots = new THREE.InstancedMesh(dotGeo, mat.recess, cols * rows);
    const mtx = new THREE.Matrix4();
    const gridW = (cols - 1) * pitch;
    const gridH = (rows - 1) * pitch;
    const gridStartX = leftEdge + 2;
    let dIdx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        mtx.makeTranslation(gridStartX + c * pitch, rowY + gridH / 2 - r * pitch, 0.12);
        dots.setMatrixAt(dIdx++, mtx);
      }
    }
    body.add(dots);

    const brandH = clamp(lowerSpace * 0.36, 13, 21);
    const brandW = brandH * 6.8;
    const brandX = gridStartX + gridW + 18;
    const brandTex = own(braunBrandTexture({width: brandW, height: brandH}));
    const brandMesh = part(
      new THREE.PlaneGeometry(brandW, brandH),
      new THREE.MeshStandardMaterial({map: brandTex, transparent: true, roughness: 0.72, metalness: 0.02}),
      {cast: false}
    );
    brandMesh.position.set(brandX + brandW / 2, rowY, 0.25);
    body.add(brandMesh);

    const ledX = brandX - 8;
    const ledBezel = part(new THREE.CylinderGeometry(2.7, 2.7, 0.8, 16).rotateX(Math.PI / 2), mat.darkAnodized, {cast: false});
    ledBezel.position.set(ledX, rowY, 0.25);
    const ledCore = part(new THREE.CylinderGeometry(1.85, 1.85, 1.2, 16).rotateX(Math.PI / 2), mat.pilotLed, {cast: false});
    ledCore.position.set(ledX, rowY, 0.5);
    const ledGlowMat = new THREE.SpriteMaterial({
      map: shared.ledGlow,
      color: 0xff7b29,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const ledGlow = new THREE.Sprite(ledGlowMat);
    ledGlow.scale.set(16, 16, 1);
    ledGlow.position.set(ledX, rowY, 1.4);
    ledGlow.renderOrder = 4;
    body.add(ledBezel, ledCore, ledGlow);
    parts.pilotLed = ledCore;
    parts.ledGlow = ledGlow;

    // Lower-right controls with generous spacing between keys & rotary dial
    parts.hitTargets = [];
    parts.roomKeys = {};

    const keySize = clamp(lowerSpace * 0.31, 10.5, 15.5);
    const keyGap = keySize + 9.0;
    const dialR = clamp(lowerSpace * 0.22, 7.5, 11.5);
    const dialOuterR = dialR + 1.8;
    const dialX = rightEdge - dialOuterR;

    const dialBase = part(new THREE.CylinderGeometry(dialR + 1.8, dialR + 1.8, 1.0, 32).rotateX(Math.PI / 2), mat.recess, {cast: false});
    dialBase.position.set(dialX, rowY, 0.2);
    body.add(dialBase);

    const dialKnob = new THREE.Group();
    dialKnob.position.set(dialX, rowY, 2.2);
    const dialBody = part(new THREE.CylinderGeometry(dialR, dialR, 4.4, 36).rotateX(Math.PI / 2), mat.chassis, {cast: false});
    const dialIndex = part(new THREE.BoxGeometry(1.6, dialR * 0.58, 0.9), mat.orange, {cast: false});
    dialIndex.position.set(0, dialR * 0.28, 2.3);
    dialKnob.add(dialBody, dialIndex);
    body.add(dialKnob);
    parts.dialKnob = dialKnob;

    const dialHit = new THREE.Mesh(new THREE.BoxGeometry(dialR * 2.8, dialR * 2.8, 8), mat.hitInvisible);
    dialHit.position.set(dialX, rowY, 3.0);
    dialHit.userData.controlId = 'braun-ink-dial';
    body.add(dialHit);
    parts.hitTargets.push(dialHit);

    const keyConfigs = [
      {slot: 0, material: mat.keyCobaltBlue},
      {slot: 1, material: mat.keyLightGrey},
      {slot: 2, material: mat.orange}
    ];
    const keysStartX = dialX - dialR - 25 - keyGap * 2;
    keyConfigs.forEach(({slot, material}) => {
      const kx = keysStartX + slot * keyGap;
      // Deep recessed well so depressed travel is unmistakably clear
      const well = part(new RoundedBoxGeometry(keySize + 3.4, keySize + 3.4, 1.4, 2, 1.6), mat.deepWell, {cast: false});
      well.position.set(kx, rowY, 0.15);
      const cap = part(new RoundedBoxGeometry(keySize, keySize, 4.2, 2, 1.6), material, {cast: false});
      cap.position.set(kx, rowY, 2.3);
      body.add(well, cap);
      parts.roomKeys[slot] = cap;

      const keyHit = new THREE.Mesh(new THREE.BoxGeometry(keySize + 5, keySize + 7, 9), mat.hitInvisible);
      keyHit.position.set(kx, rowY, 3.2);
      keyHit.userData.controlId = 'braun-key:' + slot;
      body.add(keyHit);
      parts.hitTargets.push(keyHit);
    });
  }

  function disposePrintheadMount() {
    if (!parts.printheadGroup) return;
    if (parts.carrier) parts.carrier.remove(parts.printheadGroup);
    parts.printheadGroup.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
    });
    if (Array.isArray(parts.printheadOwnedMaterials)) {
      parts.printheadOwnedMaterials.forEach((m) => m && m.dispose && m.dispose());
    }
    parts.printheadGroup = null;
    parts.printheadOwnedMaterials = null;
  }

  function mountPrinthead(styleId) {
    if (!parts.headCtx || !parts.carrier) return;
    disposePrintheadMount();
    const built = buildPrintheadAssembly(styleId, {
      m: parts.headCtx.m,
      mat: parts.headCtx.mat,
      spec: parts.headCtx.spec,
      shared,
      part
    });
    parts.carrier.add(built.root);
    parts.printheadStyle = built.id;
    parts.printheadGroup = built.root;
    parts.printheadOwnedMaterials = built.ownedMaterials;
    parts.strikeGroup = built.strikeGroup;
    parts.vibrator = built.vibrator;
    parts.vibratorY = built.vibratorY;
    parts.bulb = built.bulb;
    parts.lamp = built.lamp;
    parts.halo = built.halo;
    parts.needlePin = built.needlePin;
    parts.needlePinBaseY = built.needlePinBaseY;
  }

  function buildHead(m, mat, spec, innerSpan) {
    const {platenY, platenR} = m;
    const head = new THREE.Group();
    scene.add(head);
    parts.head = head;

    // 永久导轨与齿条底座（所有针头共享同一机械接口）
    const railY = platenY + platenR * 1.35;
    const railZ = 22;
    const rackW = Math.max(100, innerSpan - 4);
    const trackBase = part(new RoundedBoxGeometry(rackW, 4.0, 3.2, 2, 0.6), mat.darkAnodized, {cast: false});
    trackBase.position.set(m.platenCx, -(railY + 7.2), railZ - 4);

    const toothStep = clamp(m.cellW, 6, 12);
    const toothCount = Math.max(2, Math.floor((rackW - 10) / toothStep));
    const teethStart = m.platenCx - ((toothCount - 1) * toothStep) / 2;
    const toothGeo = new THREE.BoxGeometry(Math.max(0.8, toothStep * 0.32), 1.8, 2.2);
    const teeth = new THREE.InstancedMesh(toothGeo, mat.aluminum, toothCount);
    const matrix = new THREE.Matrix4();
    for (let c = 0; c < toothCount; c++) {
      matrix.makeTranslation(teethStart + c * toothStep, -(railY + 4.4), railZ - 4);
      teeth.setMatrixAt(c, matrix);
    }
    scene.add(trackBase, teeth);

    const swing = new THREE.Group();
    swing.position.set(0, -railY, railZ);
    const carrier = new THREE.Group();
    carrier.position.set(0, railY, -railZ);
    swing.add(carrier);
    head.add(swing);

    parts.swing = swing;
    parts.carrier = carrier;
    parts.headCtx = {m, mat, spec};

    mountPrinthead(spec.printheadStyle || 'precision-needle');
  }

  function buildLights(m, spec) {
    const {W, H} = m;
    const hemi = new THREE.HemisphereLight(0xf6f7f9, 0x26282c, 0.9);
    scene.add(hemi);
    parts.hemi = hemi;

    const key = new THREE.DirectionalLight(0xfffcf6, 1.8);
    key.position.set(W / 2 - 0.32 * 1500, -H * 0.7 + 0.82 * 1500, 0.78 * 1500);
    key.target.position.set(W / 2, -H * 0.75, 0);
    key.castShadow = true;
    const size = spec.quality === 'high' ? 2048 : 1024;
    key.shadow.mapSize.set(size, size);
    const box = key.shadow.camera;
    box.left = -W * 0.75;
    box.right = W * 0.75;
    box.top = H * 0.7;
    box.bottom = -H * 0.7;
    box.near = 100;
    box.far = 4000;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.35;
    key.shadow.radius = 6;
    key.shadow.blurSamples = 18;
    scene.add(key, key.target);
    parts.key = key;
    parts.stageW = W;
    parts.stageH = H;

    const rim = new THREE.DirectionalLight(0xffffff, 0.75);
    rim.position.set(W / 2, 420, -900);
    const fill = new THREE.DirectionalLight(0xeef2f8, 0.58);
    fill.position.set(W * 1.35, -H * 0.35, 750);
    scene.add(rim, fill);
  }

  function disposeScene() {
    stopBreathLoop();
    if (!scene) return;
    scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) object.material.dispose();
    });
    owned.forEach((texture) => texture.dispose());
    owned = [];
    parts = {};
    scene = null;
    lastRibbonKey = '';
    lastShadowKey = '';
  }

  function build(spec) {
    lastSpec = spec;
    if (lost) return;
    disposeScene();
    const {layout} = spec;
    renderer.setPixelRatio(spec.quality === 'low' ? 1 : spec.pixelRatio);
    renderer.setSize(layout.width, layout.height, false);
    renderer.toneMappingExposure = spec.theme.exposure * 0.96;
    renderer.shadowMap.type = spec.quality === 'high' ? THREE.VSMShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.needsUpdate = true;

    scene = new THREE.Scene();
    scene.environment = environment.texture;
    camera = new THREE.OrthographicCamera(0, layout.width, 0, -layout.height, -4000, 4000);
    camera.position.set(0, 0, 1000);

    const m = {...measures(spec), serif: spec.serif};
    const mat = materials(spec);
    buildPaperPlane(m, mat, spec);
    buildPlaten(m, mat);
    buildBail(m, mat);
    const {innerSpan} = buildBody(m, mat);
    buildHead(m, mat, spec, innerSpan);
    buildLights(m, spec);

    parts.platenCx = m.platenCx;
    parts.gridLeft = m.gridLeft;
    parts.gridRight = m.gridRight;
    const band = (material) => part(new THREE.BufferGeometry(), material);
    parts.ribbon = [band(mat.ribbonBlack), band(mat.ribbonOrange)];
    scene.add(parts.ribbon[0], parts.ribbon[1]);
    parts.source = spec.theme.source;
    generation += 1;
    whenCompiled(generation);
  }

  function whenCompiled(current) {
    ready = false;
    const compiled = Array.from(renderer.compile(scene, camera));
    const poll = () => {
      if (current !== generation || !scene) return;
      const gl = renderer.getContext();
      const compiling = compiled.some((material) => {
        const program = renderer.properties.get(material).currentProgram;
        if (!program || !program.program) return false;
        if (gl && typeof gl.isProgram === 'function' && !gl.isProgram(program.program)) return false;
        return typeof program.isReady === 'function' && !program.isReady();
      });
      if (compiling) {
        setTimeout(poll, 32);
        return;
      }
      ready = true;
      onReady();
      ensureBreathLoop();
    };
    poll();
  }

  function ribbonPoints() {
    const [leftExit, rightExit] = parts.ribbonExits;
    const a = parts.body.localToWorld(leftExit.clone());
    const b = parts.body.localToWorld(rightExit.clone());
    a.z += 5.5;
    b.z += 5.5;
    const enter = parts.vibrator.localToWorld(new THREE.Vector3(-14, 0, 2.5));
    const leave = parts.vibrator.localToWorld(new THREE.Vector3(14, 0, 2.5));
    const mid = (p, q) => {
      const m = p.clone().lerp(q, 0.5);
      m.y += 2.2;
      m.z = Math.max(m.z, Math.max(p.z, q.z)) + 5.5;
      return m;
    };
    return [a, mid(a, enter), enter, leave, mid(b, leave), b];
  }

  function render(state) {
    if (!scene || lost || !ready) return false;
    const desiredHead = normalizePrintheadId(state.printheadStyle || parts.printheadStyle);
    if (desiredHead !== parts.printheadStyle && parts.headCtx) {
      mountPrinthead(desiredHead);
    }
    parts.head.position.x = state.headX;

    const gLeft = Number.isFinite(state.textLeft) ? state.textLeft : (parts.gridLeft || 0);
    const gRight = Number.isFinite(state.textRight) ? state.textRight : (parts.gridRight || 1);
    const ratio = clamp((state.headX - gLeft) / Math.max(1, gRight - gLeft), 0, 1);
    const dialSpan = parts.dialInnerSpan || 160;
    parts.pointer.position.x = (ratio - 0.5) * dialSpan;

    parts.platen.rotation.x = state.platenTurn * Math.PI * 2;
    parts.vibrator.position.y = parts.vibratorY + state.vibrator * 6;
    parts.swing.rotation.z = state.sway;
    parts.strikeGroup.position.z = -3.2 * clamp(state.strike, 0, 1.2);

    const activeSource = state.lightSource || parts.source || 'carriage';
    parts.source = activeSource;
    const lampHex = state.lightColor || '#ffd29a';
    const roomHex = state.roomColor || '#241a14';

    if (parts.hemi) {
      parts.hemi.color.setHex(0xf6f7f9).lerp(new THREE.Color(roomHex), 0.16);
      parts.hemi.intensity = activeSource === 'carriage' ? 0.92 : 0.74;
    }
    if (parts.key) {
      const W = parts.stageW || 800;
      const H = parts.stageH || 600;
      let dir = [-0.32, 0.82, 0.78];
      if (activeSource === 'desk-lamp') {
        dir = [0.5, 0.78, 0.65];
        parts.key.color.set(lampHex).lerp(new THREE.Color(0xffffff), 0.6);
      } else if (activeSource === 'moonlight') {
        dir = [-0.55, 0.74, 0.6];
        parts.key.color.set(lampHex).lerp(new THREE.Color(0xffffff), 0.35);
      } else {
        parts.key.color.setHex(0xfffcf6);
      }
      parts.key.position.set(W / 2 + dir[0] * 1500, -H * 0.7 + dir[1] * 1500, dir[2] * 1500);
      parts.key.intensity = (activeSource === 'carriage' ? 2.05 : 1.7) * (state.lamp ? 1 : 0.74);
    }

    if (parts.lamp) parts.lamp.color.set(lampHex);
    if (parts.bulb && parts.bulb.material) parts.bulb.material.emissive.set(lampHex);
    if (parts.halo && parts.halo.material) parts.halo.material.color.set(lampHex);

    // 刻度屏背光跟随当前灯效组的灯光颜色（不再单独控制）
    if (parts.dialMat) {
      parts.dialMat.emissive.set(lampHex);
      parts.dialMat.emissiveIntensity = state.lighting ? 1.1 : 0.14;
    }
    if (parts.dialKnob) {
      // 旋钮指针指示当前墨水颜色：经典碳墨居中、红左、蓝右
      const ink = state.inkColor || 'default';
      const target = ink === 'victorian-red' ? -0.55 : ink === 'klein-blue' ? 0.55 : 0;
      parts.dialKnob.rotation.z = target + (state.inkKnobKick || 0) * 0.22;
    }

    // Distinct physical depression travel (1.65px travel: 2.35 raised vs 0.70 pressed)
    if (parts.roomKeys) {
      const activeSlot = state.lamp ? state.activeKeySlot : -1;
      for (let i = 0; i < 3; i++) {
        const cap = parts.roomKeys[i];
        if (cap) cap.position.z = i === activeSlot ? 0.7 : 2.35;
      }
    }

    scene.updateMatrixWorld(true);

    const ribbonKey =
      Math.round(state.headX * 4) +
      '|' +
      Math.round((state.vibrator || 0) * 200) +
      '|' +
      Math.round((state.sway || 0) * 500) +
      '|' +
      Math.round((state.strike || 0) * 200);
    if (ribbonKey !== lastRibbonKey) {
      lastRibbonKey = ribbonKey;
      const curve = new THREE.CatmullRomCurve3(ribbonPoints(), false, 'centripetal');
      parts.ribbon.forEach((band, i) => {
        band.geometry.dispose();
        band.geometry = ribbonBand(curve, i === 0 ? 1.7 : -1.7, 3.4, 140);
      });
    }

    const lampOn = state.lamp && activeSource === 'carriage';
    parts.lamp.intensity = lampOn ? 24000 * state.intensity : 0;
    parts.bulb.visible = lampOn;
    if (parts.bulb && parts.bulb.material) {
      parts.bulb.material.emissiveIntensity = lampOn ? (2.6 + 1.2 * Math.min(1.5, state.intensity)) : 0;
    }
    parts.halo.visible = lampOn;
    parts.halo.material.opacity = lampOn ? (0.52 * Math.min(1.5, state.intensity)) : 0;

    if (parts.pilotLed) {
      const ledCol = new THREE.Color(lampHex);
      const coreCol = ledCol.clone().lerp(new THREE.Color(0xffffff), 0.38);
      parts.pilotLed.material.color.copy(coreCol);
      parts.pilotLed.material.emissive.copy(ledCol);
    }
    if (parts.ledGlow) {
      parts.ledGlow.material.color.set(lampHex);
    }
    breathSpeed = clamp(Number(state.ledBreathSpeed ?? 30), 0, 100);
    const nowMs = performance.now();
    lastBreathRender = nowMs;
    applyBreathingLed(nowMs);
    ensureBreathLoop();

    const shadowKey =
      ribbonKey +
      '|' +
      Math.round((state.platenTurn || 0) * 1000) +
      '|' +
      activeSource +
      '|' +
      parts.printheadStyle;
    if (shadowKey !== lastShadowKey) {
      lastShadowKey = shadowKey;
      renderer.shadowMap.needsUpdate = true;
    }

    renderer.render(scene, camera);
    return true;
  }

  function hitTest(x, y) {
    if (!scene || !camera || lost || !ready || !parts.hitTargets || !parts.hitTargets.length || !lastSpec) return null;
    const {width, height} = lastSpec.layout;
    const ndc = new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(parts.hitTargets, false);
    return hits.length ? hits[0].object.userData.controlId || null : null;
  }

  const onLost = (event) => {
    event.preventDefault();
    lost = true;
    stopBreathLoop();
  };
  const onRestored = () => {
    lost = false;
    if (lastSpec) build(lastSpec);
  };
  const onVisibilityChange = () => {
    if (document.hidden) {
      stopBreathLoop();
    } else {
      ensureBreathLoop();
    }
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  document.addEventListener('visibilitychange', onVisibilityChange);

  function dispose() {
    stopBreathLoop();
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    disposeScene();
    Object.values(shared).forEach((texture) => texture.dispose());
    environment.dispose();
    pmrem.dispose();
    renderer.dispose();
  }

  return {build, render, hitTest, setPaused, dispose};
}
