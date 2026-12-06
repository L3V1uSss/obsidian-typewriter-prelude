/* tn-patch:hermes-full-ribbon-and-bar-gate-v1 */
/* tn-patch:typing-feel-and-smooth-ime-v1 */
/* tn-patch:hermes-full-wings-v6 */
/* tn-patch:hermes-swap-levers-v1 */
// 1960s Hermes 3000 v6 — Existing Central Model 100% Preserved + Full Symmetrical Outer Sides
// - Zero alteration to central chassis, shoulders, mirrored levers, Prelude emblem, V-anvil & ribbon
// - Additive left/right curved seafoam flanks, outer carriage caps, platen shafts & mint knurled knobs
// - Fast camera-only viewport update during sidebar collapse (zero WebGL scene rebuild)

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function makeEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(
    new THREE.BoxGeometry(30, 20, 30),
    new THREE.MeshBasicMaterial({ color: 0x26211c, side: THREE.BackSide })
  ));
  const addPanel = (w, h, color, power, pos) => {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    m.color = new THREE.Color(color).multiplyScalar(power);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(pos[0], pos[1], pos[2]);
    p.lookAt(0, 0, 0);
    envScene.add(p);
  };
  addPanel(16, 8, 0xfff8ee, 2.8, [0, 9.5, 4]);
  addPanel(10, 8, 0xfff1dc, 2.0, [-12, 4, 8]);
  addPanel(8, 8, 0xe0ebf8, 1.55, [12, 5, 5]);
  addPanel(14, 5, 0xffffff, 1.3, [0, 3, 13]);
  const target = pmrem.fromScene(envScene, 0.035);
  envScene.traverse((o) => {
    if (o.geometry) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  pmrem.dispose();
  return target;
}

function makeEnamelRoughnessTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 90 + Math.floor(Math.random() * 28);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function makeWovenRibbonTextures(baseHex) {
  const w = 256;
  const h = 64;
  const diffCanvas = document.createElement("canvas");
  diffCanvas.width = w;
  diffCanvas.height = h;
  const dctx = diffCanvas.getContext("2d");
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext("2d");

  const base = new THREE.Color(baseHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);

  const dImg = dctx.createImageData(w, h);
  const bImg = bctx.createImageData(w, h);
  const hash2 = (x, y) => {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };

  for (let y = 0; y < h; y++) {
    const selvedge = y < 4 || y >= h - 4;
    const weftPhase = Math.sin((y / 3.0) * Math.PI * 2);
    for (let x = 0; x < w; x++) {
      const warpPhase = Math.sin((x / 3.0) * Math.PI * 2);
      const cell = ((Math.floor(x / 2) + Math.floor(y / 2)) & 1) === 0 ? 1 : -1;
      const threadRidge = 0.52 * warpPhase + 0.48 * weftPhase;
      const weave = cell * 0.11 + threadRidge * 0.08;
      const fiberNoise = (hash2(x, y) - 0.5) * 0.075;
      const edgeDark = selvedge ? -0.14 + (x % 3 === 0 ? 0.06 : 0) : 0;
      const shade = clamp(1.0 + weave + fiberNoise + edgeDark, 0.62, 1.24);

      const idx = (y * w + x) * 4;
      dImg.data[idx] = clamp(Math.round(br * shade), 0, 255);
      dImg.data[idx + 1] = clamp(Math.round(bg * shade), 0, 255);
      dImg.data[idx + 2] = clamp(Math.round(bb * shade), 0, 255);
      dImg.data[idx + 3] = 255;

      const bv = clamp(Math.round(128 + cell * 48 + threadRidge * 38 + (hash2(x + 17, y) - 0.5) * 20), 0, 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  dctx.putImageData(dImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

function makePreludeBadgeTex() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 112);
  const grad = ctx.createLinearGradient(0, 22, 0, 88);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
  grad.addColorStop(0.48, "rgba(232, 238, 234, 0.96)");
  grad.addColorStop(1, "rgba(182, 194, 186, 0.92)");
  ctx.fillStyle = grad;
  ctx.font = "600 54px Georgia, \"Times New Roman\", serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(18, 28, 21, 0.52)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 2.5;
  const letters = Array.from("Prelude");
  const spacing = 11;
  const widths = letters.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + spacing * (letters.length - 1);
  let x = (512 - total) * 0.5;
  for (let i = 0; i < letters.length; i++) {
    ctx.fillText(letters[i], x + widths[i] * 0.5, 56);
    x += widths[i] + spacing;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeBailRulerTex() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#c8cec9";
  ctx.fillRect(0, 0, 1024, 64);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, "rgba(255,255,255,0.45)");
  g.addColorStop(0.5, "rgba(255,255,255,0.05)");
  g.addColorStop(1, "rgba(0,0,0,0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 64);
  ctx.fillStyle = "#1b1f1c";
  ctx.font = "600 18px \"Helvetica Neue\", Arial, sans-serif";
  ctx.textAlign = "center";
  const cols = 60;
  const pad = 42;
  const span = 1024 - pad * 2;
  for (let i = 0; i <= cols; i++) {
    const x = pad + (i / cols) * span;
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    const h = major ? 24 : mid ? 17 : 10;
    ctx.fillRect(x - 1, 64 - h, 2, h);
    if (major && i > 0 && i < cols) ctx.fillText(String(i), x, 26);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeKeycapTex(mainLabel, subLabel = "") {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#bfe0b5";
  ctx.fillRect(0, 0, 128, 128);
  const rad = ctx.createRadialGradient(64, 58, 10, 64, 64, 66);
  rad.addColorStop(0, "rgba(255,255,255,0.24)");
  rad.addColorStop(0.75, "rgba(0,0,0,0)");
  rad.addColorStop(1, "rgba(30,55,32,0.18)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#1c241d";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (subLabel) {
    ctx.font = "600 34px \"Helvetica Neue\", Arial, sans-serif";
    ctx.fillText(subLabel, 64, 40);
    ctx.font = "700 42px \"Helvetica Neue\", Arial, sans-serif";
    ctx.fillText(mainLabel, 64, 86);
  } else {
    const fs = mainLabel.length > 2 ? 28 : 48;
    ctx.font = "700 " + fs + "px \"Helvetica Neue\", Arial, sans-serif";
    ctx.fillText(mainLabel, 64, 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeUpwardHaloTex() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const cx = size / 2;
  const cy = size * 0.56;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  grad.addColorStop(0, "rgba(255,255,255,0.92)");
  grad.addColorStop(0.24, "rgba(255,255,255,0.4)");
  grad.addColorStop(0.62, "rgba(255,255,255,0.08)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createLinearGradient(0, cy - 10, 0, cy + 4);
  mask.addColorStop(0, "rgba(255,255,255,1)");
  mask.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeVAnvilWingGeo(side) {
  const shape = new THREE.Shape();
  shape.moveTo(side * 0.055, -0.17);
  shape.lineTo(side * 0.165, 0.15);
  shape.quadraticCurveTo(side * 0.21, 0.185, side * 0.31, 0.145);
  shape.quadraticCurveTo(side * 0.35, 0.03, side * 0.28, -0.11);
  shape.quadraticCurveTo(side * 0.19, -0.19, side * 0.055, -0.17);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 3
  });
  geo.translate(0, 0, -0.024);
  return geo;
}

function makeCardHolderGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.78, -0.14);
  shape.lineTo(-0.72, 0.06);
  shape.quadraticCurveTo(-0.46, 0.11, -0.24, 0.04);
  shape.lineTo(-0.14, -0.04);
  shape.lineTo(0.14, -0.04);
  shape.lineTo(0.24, 0.04);
  shape.quadraticCurveTo(0.46, 0.11, 0.72, 0.06);
  shape.lineTo(0.78, -0.14);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  geo.translate(0, 0, -0.012);
  return geo;
}

function makeBraunRibbonBand(curve, yOff, width, segments = 128, uRepeat = 14) {
  const pos = [];
  const norm = [];
  const uvs = [];
  const idx = [];
  const worldUp = new THREE.Vector3(0, 1, 0);
  const front = new THREE.Vector3(0, 0.24, 0.97).normalize();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const point = curve.getPoint(u);
    const tangent = curve.getTangent(u);
    const side = worldUp.clone().addScaledVector(tangent, -worldUp.dot(tangent)).normalize();
    const centre = point.clone().addScaledVector(side, yOff);
    const a = centre.clone().addScaledVector(side, width * 0.5);
    const b = centre.clone().addScaledVector(side, -width * 0.5);
    const na = front.clone().addScaledVector(side, 0.34).normalize();
    const nb = front.clone().addScaledVector(side, -0.34).normalize();
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    norm.push(na.x, na.y, na.z, nb.x, nb.y, nb.z);
    uvs.push(u * uRepeat, 1, u * uRepeat, 0);
  }
  for (let i = 0; i < segments; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

export function createHermesMachine(canvas, onReady) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (error) {
    console.warn("Hermes 3000 typewriter model disabled: WebGL is not available.", error);
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = false;

  const envTarget = makeEnvMap(renderer);
  const blackCloth = makeWovenRibbonTextures(0x1b1d20);
  const redCloth = makeWovenRibbonTextures(0xb82424);
  const shared = {
    enamelRough: makeEnamelRoughnessTex(),
    badgeTex: makePreludeBadgeTex(),
    bailTex: makeBailRulerTex(),
    haloTex: makeUpwardHaloTex(),
    ribbonBlackMap: blackCloth.map,
    ribbonBlackBump: blackCloth.bumpMap,
    ribbonRedMap: redCloth.map,
    ribbonRedBump: redCloth.bumpMap,
  };
  const raycaster = new THREE.Raycaster();

  let scene = null;
  let camera = null;
  let parts = {};
  let ownedTextures = [];
  let lastSpec = null;
  let lastBuildSig = null;
  let cachedStrikeAnchor = null;
  let lost = false;
  let ready = false;
  let generation = 0;
  let prevStrike = 0;
  let strikePeak = 0;
  let activeBarIndex = -1;
  let activeKeyIndex = -1;
  let lastRibbonKey = "";

  const ownTex = (t) => {
    ownedTextures.push(t);
    return t;
  };

  function makeMesh(geo, mat) {
    return new THREE.Mesh(geo, mat);
  }

  function createMaterials(spec) {
    return {
      sageBody: new THREE.MeshPhysicalMaterial({
        color: 0x9ab09e,
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.54,
        clearcoatRoughness: 0.24,
        roughnessMap: shared.enamelRough,
        envMapIntensity: 0.9
      }),
      sageDark: new THREE.MeshPhysicalMaterial({
        color: 0x768b7b,
        roughness: 0.42,
        metalness: 0.1,
        clearcoat: 0.34,
        clearcoatRoughness: 0.3,
        envMapIntensity: 0.75
      }),
      mintPlastic: new THREE.MeshPhysicalMaterial({
        color: 0xbde0b4,
        roughness: 0.28,
        metalness: 0.02,
        clearcoat: 0.45,
        clearcoatRoughness: 0.22,
        envMapIntensity: 0.7
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xeef3f0,
        metalness: 0.96,
        roughness: 0.11,
        envMapIntensity: 1.6
      }),
      steelBar: new THREE.MeshStandardMaterial({
        color: 0xc8d0cc,
        metalness: 0.88,
        roughness: 0.25,
        envMapIntensity: 1.18
      }),
      brushedSlot: new THREE.MeshStandardMaterial({
        color: 0x8a938e,
        metalness: 0.82,
        roughness: 0.34,
        envMapIntensity: 1.0
      }),
      darkMetal: new THREE.MeshStandardMaterial({
        color: 0x1e2220,
        metalness: 0.56,
        roughness: 0.48,
        envMapIntensity: 0.6
      }),
      wellBlack: new THREE.MeshStandardMaterial({
        color: 0x101211,
        metalness: 0.14,
        roughness: 0.9
      }),
      rubber: new THREE.MeshStandardMaterial({
        color: 0x202224,
        roughness: 0.84,
        metalness: 0.04
      }),
      feltPad: new THREE.MeshStandardMaterial({
        color: 0x29302b,
        roughness: 0.96,
        metalness: 0.0
      }),
      ribbonBlack: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: shared.ribbonBlackMap,
        bumpMap: shared.ribbonBlackBump,
        bumpScale: 0.036,
        roughness: 0.93,
        metalness: 0.0,
        envMapIntensity: 0.32,
        side: THREE.DoubleSide
      }),
      ribbonRed: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: shared.ribbonRedMap,
        bumpMap: shared.ribbonRedBump,
        bumpScale: 0.036,
        roughness: 0.9,
        metalness: 0.0,
        envMapIntensity: 0.34,
        side: THREE.DoubleSide
      }),
      bulbMat: new THREE.MeshStandardMaterial({
        color: 0xfffaf0,
        emissive: new THREE.Color(spec.theme.light || "#ffd29a"),
        emissiveIntensity: 2.2,
        roughness: 0.25
      }),
      hitInvisible: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    };
  }

  function buildShoulderSelector({ side, centerX, y, z, scale, dots, controlId, mat }) {
    const group = new THREE.Group();
    group.position.set(centerX, y, z);
    group.rotation.x = -Math.PI * 0.46;
    group.scale.setScalar(scale);

    const selBezel = makeMesh(new RoundedBoxGeometry(1.12, 1.82, 0.12, 2, 0.08), mat.sageDark);
    const slotX = side * 0.16;
    const dotX = -side * 0.24;
    const selSlot = makeMesh(new THREE.BoxGeometry(0.24, 1.42, 0.16), mat.wellBlack);
    selSlot.position.set(slotX, 0, 0.04);
    group.add(selBezel, selSlot);

    dots.forEach((d) => {
      const dot = makeMesh(
        new THREE.CylinderGeometry(0.115, 0.115, 0.08, 16).rotateX(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.32, metalness: 0.05 })
      );
      dot.position.set(dotX, d.y, 0.07);
      group.add(dot);
    });

    const lever = makeMesh(new RoundedBoxGeometry(0.4, 0.26, 0.5, 2, 0.08), mat.chrome);
    lever.position.set(slotX, 0.0, 0.22);
    group.add(lever);

    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.35, 1.4), mat.hitInvisible);
    hitBox.position.set(0, 0, 0.32);
    hitBox.userData.controlId = controlId;
    group.add(hitBox);

    return { group, lever, hitBox };
  }

  function buildModel(spec, mat, metrics) {
    const machine = new THREE.Group();
    scene.add(machine);

    const {
      STRIKE_Y,
      STRIKE_Z,
      PLATEN_R,
      PLATEN_Y,
      PLATEN_Z,
      sheetCx,
      shoulderOuterHalfW,
      cheekInnerHalfW,
      cheekWidth,
      cellWorldW
    } = metrics;

    const bodyCx = sheetCx;
    const bodyHalfW = shoulderOuterHalfW;
    const bodyW = bodyHalfW * 2;
    const shoulderW = clamp(bodyHalfW * 0.24, 1.5, 2.15);
    const wellHalfW = Math.max(2.8, bodyHalfW - shoulderW);
    const wellLeft = bodyCx - wellHalfW;
    const wellRight = bodyCx + wellHalfW;
    const wellSpan = wellRight - wellLeft;
    const platenLen = cheekInnerHalfW * 2;

    // 1. Existing symmetric lower chassis & flush side cowlings (100% preserved)
    const lowerBase = makeMesh(new RoundedBoxGeometry(bodyW, 2.32, 15.4, 5, 0.78), mat.sageBody);
    lowerBase.position.set(bodyCx, 1.38, 0.35);
    machine.add(lowerBase);

    const keyWellW = Math.max(7.2, bodyW - 1.3);
    const keyWell = makeMesh(new RoundedBoxGeometry(keyWellW, 1.0, 7.2, 3, 0.3), mat.wellBlack);
    keyWell.position.set(bodyCx, 1.62, 4.1);
    machine.add(keyWell);

    const sideProfile = new THREE.Shape();
    sideProfile.moveTo(-6.9, 0);
    sideProfile.lineTo(6.9, 0);
    sideProfile.quadraticCurveTo(7.4, 0.2, 7.3, 1.25);
    sideProfile.quadraticCurveTo(6.5, 2.25, 3.8, 2.88);
    sideProfile.quadraticCurveTo(0.5, 4.22, -2.9, 4.46);
    sideProfile.quadraticCurveTo(-5.9, 4.42, -6.9, 2.95);
    sideProfile.closePath();
    const sideExtrude = new THREE.ExtrudeGeometry(sideProfile, {
      depth: 0.76,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.18,
      bevelSegments: 4
    });
    sideExtrude.rotateY(Math.PI / 2);
    sideExtrude.translate(-0.38, 0, 0);
    for (const side of [-1, 1]) {
      const cowl = makeMesh(sideExtrude, mat.sageBody);
      cowl.position.set(bodyCx + side * (bodyHalfW - 0.18), 1.15, 0.22);
      machine.add(cowl);
    }

    // 1B. Additive Outer Side Flanks & Rubber Feet (revealed seamlessly when sidebars collapse)
    const outerFlankGeo = new RoundedBoxGeometry(0.96, 2.65, 13.8, 5, 0.44);
    const outerShoulderFlareGeo = new RoundedBoxGeometry(0.76, 1.54, 4.5, 4, 0.34);
    const outerFootRailGeo = new RoundedBoxGeometry(0.92, 0.36, 13.0, 3, 0.14);
    for (const side of [-1, 1]) {
      const flank = makeMesh(outerFlankGeo, mat.sageBody);
      flank.position.set(bodyCx + side * (bodyHalfW + 0.38), 1.62, 0.18);
      const shoulderFlare = makeMesh(outerShoulderFlareGeo, mat.sageBody);
      shoulderFlare.position.set(bodyCx + side * (bodyHalfW + 0.22), 4.28, -1.12);
      const footRail = makeMesh(outerFootRailGeo, mat.rubber);
      footRail.position.set(bodyCx + side * (bodyHalfW + 0.32), 0.26, 0.18);
      machine.add(flank, shoulderFlare, footRail);
    }

    // 2. Sculpted Seafoam Hood with Tight Mechanical Bay & Centered "Prelude" Front Deck (100% preserved)
    const hoodGroup = new THREE.Group();
    machine.add(hoodGroup);

    const frontLipZ = 0.14;
    const noseH = 1.48;
    const noseD = 1.48;
    const noseY = 3.58;
    const noseZ = frontLipZ + 0.74;
    const noseRotX = 0.2;
    const frontNose = makeMesh(new RoundedBoxGeometry(bodyW - 0.16, noseH, noseD, 5, 0.34), mat.sageBody);
    frontNose.position.set(bodyCx, noseY, noseZ);
    frontNose.rotation.x = noseRotX;
    hoodGroup.add(frontNose);

    const frontLip = makeMesh(new RoundedBoxGeometry(wellSpan + 0.2, 0.22, 0.24, 2, 0.06), mat.brushedSlot);
    frontLip.position.set(bodyCx, 4.24, frontLipZ);
    hoodGroup.add(frontLip);

    const deckOffset = noseH * 0.5 + 0.024;
    const badgeY = noseY + deckOffset * Math.cos(noseRotX);
    const badgeZ = noseZ + deckOffset * Math.sin(noseRotX);
    const badgeW = clamp(wellSpan * 0.34, 2.8, 4.0);
    const badgeH = badgeW * (112 / 512);
    const badgePlate = makeMesh(
      new THREE.PlaneGeometry(badgeW, badgeH),
      new THREE.MeshStandardMaterial({
        map: shared.badgeTex,
        transparent: true,
        roughness: 0.22,
        metalness: 0.65,
        depthWrite: false
      })
    );
    badgePlate.position.set(bodyCx, badgeY, badgeZ);
    badgePlate.rotation.x = -Math.PI * 0.5 + noseRotX;
    hoodGroup.add(badgePlate);

    const shoulderZFront = frontLipZ + 0.44;
    const shoulderZBack = -2.62;
    const shoulderDepth = shoulderZFront - shoulderZBack;
    const shoulderCz = (shoulderZFront + shoulderZBack) * 0.5;

    for (const side of [-1, 1]) {
      const shCx = side < 0 ? wellLeft - shoulderW * 0.5 : wellRight + shoulderW * 0.5;
      const shoulder = makeMesh(
        new RoundedBoxGeometry(shoulderW, 1.56, shoulderDepth, 5, 0.38),
        mat.sageBody
      );
      shoulder.position.set(shCx, 4.58, shoulderCz);
      hoodGroup.add(shoulder);

      const innerWall = makeMesh(new THREE.BoxGeometry(0.11, 1.46, shoulderDepth - 0.38), mat.sageDark);
      innerWall.position.set(side < 0 ? wellLeft + 0.04 : wellRight - 0.04, 4.3, shoulderCz);
      hoodGroup.add(innerWall);
    }

    const wellFloor = makeMesh(new THREE.BoxGeometry(wellSpan + 0.24, 0.42, 3.35), mat.wellBlack);
    wellFloor.position.set(bodyCx, 2.9, -1.52);
    machine.add(wellFloor);

    const wellBackWall = makeMesh(new THREE.BoxGeometry(wellSpan + 0.24, 1.88, 0.22), mat.wellBlack);
    wellBackWall.position.set(bodyCx, 3.56, -3.06);
    machine.add(wellBackWall);

    // 3. 100% Mirrored Shoulder Control Switches (100% preserved)
    const hitTargets = [];
    const selScale = clamp(shoulderW / 2.05, 0.74, 0.96);
    const switchOffsetX = wellHalfW + shoulderW * 0.5;
    const switchY = 5.36;
    const switchZ = -0.68;

    const rightSwitch = buildShoulderSelector({
      side: 1,
      centerX: bodyCx + switchOffsetX,
      y: switchY,
      z: switchZ,
      scale: selScale,
      dots: [
        { y: 0.46, color: 0x22201e },
        { y: 0.0, color: 0x8e1f26 },
        { y: -0.46, color: 0x002fa7 }
      ],
      controlId: "hermes-ink-knob",
      mat
    });
    machine.add(rightSwitch.group);
    parts.inkLever = rightSwitch.lever;
    hitTargets.push(rightSwitch.hitBox);

    const leftSwitch = buildShoulderSelector({
      side: -1,
      centerX: bodyCx - switchOffsetX,
      y: switchY,
      z: switchZ,
      scale: selScale,
      dots: [
        { y: 0.46, color: 0xf4f6f4 },
        { y: 0.0, color: 0x2663b8 },
        { y: -0.46, color: 0xd92e24 }
      ],
      controlId: "classic-light-lever",
      mat
    });
    machine.add(leftSwitch.group);
    parts.colorLever = leftSwitch.lever;
    hitTargets.push(leftSwitch.hitBox);
    parts.hitTargets = hitTargets;

    // 4. Straight Precision Linear Hammer Bank (100% preserved)
    const bankGroup = new THREE.Group();
    machine.add(bankGroup);

    const PIVOT_DIST = 1.44;
    const PIVOT_DROP = 1.28;
    const BAR_LEN = Math.hypot(PIVOT_DIST, PIVOT_DROP);
    const REST_ANGLE = 0.36;
    const STRIKE_ANGLE = Math.PI - Math.atan2(PIVOT_DROP, PIVOT_DIST);
    const pivotY = STRIKE_Y - PIVOT_DROP;
    const pivotZ = STRIKE_Z + PIVOT_DIST;

    const fulcrumBeam = makeMesh(new RoundedBoxGeometry(wellSpan - 0.14, 0.42, 0.52, 2, 0.06), mat.brushedSlot);
    fulcrumBeam.position.set(bodyCx, pivotY - 0.16, pivotZ - 0.06);
    bankGroup.add(fulcrumBeam);

    const pivotAxle = makeMesh(
      new THREE.CylinderGeometry(0.08, 0.08, wellSpan - 0.08, 16).rotateZ(Math.PI / 2),
      mat.chrome
    );
    pivotAxle.position.set(bodyCx, pivotY, pivotZ);
    bankGroup.add(pivotAxle);

    const restZ = pivotZ + BAR_LEN * Math.cos(REST_ANGLE) * 0.72;
    const restY = pivotY + BAR_LEN * Math.sin(REST_ANGLE) * 0.72 - 0.16;
    const restRail = makeMesh(new RoundedBoxGeometry(wellSpan - 0.16, 0.22, 0.44, 2, 0.06), mat.darkMetal);
    restRail.position.set(bodyCx, restY - 0.12, restZ);
    const feltStrip = makeMesh(new RoundedBoxGeometry(wellSpan - 0.22, 0.16, 0.34, 2, 0.07), mat.feltPad);
    feltStrip.position.set(bodyCx, restY + 0.04, restZ);
    bankGroup.add(restRail, feltStrip);

    const bankSpan = Math.max(4.4, wellSpan - 0.44);
    const targetPitch = clamp(cellWorldW, 0.21, 0.32);
    const barCount = clamp(Math.round(bankSpan / targetPitch), 20, 96);
    const actualPitch = bankSpan / barCount;
    const barStartX = bodyCx - bankSpan * 0.5 + actualPitch * 0.5;
    const barSpanX = Math.max(0.001, (barCount - 1) * actualPitch);

    const armW = clamp(actualPitch * 0.34, 0.055, 0.095);
    const slugW = clamp(actualPitch * 0.7, 0.13, 0.21);
    const barArmGeo = new THREE.BoxGeometry(armW, 0.15, BAR_LEN - 0.22);
    barArmGeo.translate(0, 0, (BAR_LEN - 0.22) * 0.5);
    const slugGeo = new THREE.BoxGeometry(slugW, 0.32, 0.22);
    slugGeo.translate(0, 0.05, BAR_LEN - 0.08);
    const knuckleGeo = new THREE.CylinderGeometry(0.11, 0.11, armW * 1.45, 10).rotateZ(Math.PI / 2);

    parts.typebars = [];
    parts.restAngle = REST_ANGLE;
    parts.strikeAngle = STRIKE_ANGLE;
    parts.barStartX = barStartX;
    parts.barSpanX = barSpanX;
    parts.barCount = barCount;
    parts.barMinX = barStartX - actualPitch * 0.5;
    parts.barMaxX = barStartX + barSpanX + actualPitch * 0.5;

    for (let i = 0; i < barCount; i++) {
      const x = barStartX + i * actualPitch;
      const pivot = new THREE.Group();
      pivot.position.set(x, pivotY, pivotZ);
      pivot.rotation.x = -REST_ANGLE;
      pivot.add(
        makeMesh(knuckleGeo, mat.steelBar),
        makeMesh(barArmGeo, mat.steelBar),
        makeMesh(slugGeo, mat.chrome)
      );
      bankGroup.add(pivot);
      parts.typebars.push(pivot);
    }

    // 5. Classic 3-Layer Precision Print-Point Assembly (100% preserved)
    const trackingHead = new THREE.Group();
    machine.add(trackingHead);
    parts.trackingHead = trackingHead;

    const vGuideGroup = new THREE.Group();
    vGuideGroup.position.set(0, STRIKE_Y - 0.18, STRIKE_Z + 0.24);
    const cardApron = makeMesh(makeCardHolderGeo(), mat.steelBar);
    cardApron.position.set(0, -0.18, -0.07);
    vGuideGroup.add(cardApron);

    for (const s of [-1, 1]) {
      const wing = makeMesh(makeVAnvilWingGeo(s), mat.chrome);
      wing.position.set(0, 0.02, 0.02);
      vGuideGroup.add(wing);
    }
    const vNotchBridge = makeMesh(
      new THREE.TorusGeometry(0.068, 0.015, 10, 18, Math.PI),
      mat.chrome
    );
    vNotchBridge.rotation.z = Math.PI;
    vNotchBridge.position.set(0, -0.15, 0.02);
    vGuideGroup.add(vNotchBridge);
    trackingHead.add(vGuideGroup);
    parts.vGuideGroup = vGuideGroup;

    const vibratorGroup = new THREE.Group();
    const VIBRATOR_BASE_Y = STRIKE_Y - 0.44;
    vibratorGroup.position.set(0, VIBRATOR_BASE_Y, STRIKE_Z + 0.21);

    const lowerBar = makeMesh(new RoundedBoxGeometry(1.42, 0.06, 0.04, 2, 0.015), mat.steelBar);
    lowerBar.position.set(0, -0.2, -0.04);
    vibratorGroup.add(lowerBar);

    const backStemGeo = new THREE.BoxGeometry(0.052, 0.56, 0.022);
    const frontTineGeo = new THREE.BoxGeometry(0.044, 0.48, 0.02);
    const topClipGeo = new RoundedBoxGeometry(0.054, 0.03, 0.095, 2, 0.008);
    const outerArmGeo = new THREE.BoxGeometry(0.038, 0.42, 0.022);
    for (const s of [-1, 1]) {
      const forkX = s * 0.42;
      const backStem = makeMesh(backStemGeo, mat.steelBar);
      backStem.position.set(forkX, 0.08, -0.045);
      const frontTine = makeMesh(frontTineGeo, mat.chrome);
      frontTine.position.set(forkX, 0.11, 0.042);
      const topClip = makeMesh(topClipGeo, mat.chrome);
      topClip.position.set(forkX, 0.355, -0.002);
      vibratorGroup.add(backStem, frontTine, topClip);

      const outerArm = makeMesh(outerArmGeo, mat.chrome);
      outerArm.position.set(s * 0.72, 0.05, 0.038);
      outerArm.rotation.z = -s * 0.06;
      vibratorGroup.add(outerArm);
    }
    trackingHead.add(vibratorGroup);
    parts.vibratorGroup = vibratorGroup;
    parts.vibratorBaseY = VIBRATOR_BASE_Y;

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat.bulbMat);
    bulb.position.set(0, STRIKE_Y - 0.1, STRIKE_Z + 0.34);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: shared.haloTex,
      color: new THREE.Color(spec.theme.light || "#ffd29a"),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false
    }));
    halo.scale.set(2.3, 2.3, 1);
    halo.position.set(0, STRIKE_Y + 0.45, STRIKE_Z + 0.36);
    halo.renderOrder = 5;
    trackingHead.add(bulb, halo);
    parts.bulb = bulb;
    parts.halo = halo;

    const ribbonBlackMesh = makeMesh(new THREE.BufferGeometry(), mat.ribbonBlack);
    const ribbonRedMesh = makeMesh(new THREE.BufferGeometry(), mat.ribbonRed);
    machine.add(ribbonBlackMesh, ribbonRedMesh);
    parts.ribbonBlackMesh = ribbonBlackMesh;
    parts.ribbonRedMesh = ribbonRedMesh;
    const ribbonHalfW = Math.max(wellHalfW + 0.08, cheekInnerHalfW - 0.04);
    parts.ribbonLeftX = bodyCx - ribbonHalfW;
    parts.ribbonRightX = bodyCx + ribbonHalfW;
    parts.trackMinX = parts.ribbonLeftX + 0.78;
    parts.trackMaxX = parts.ribbonRightX - 0.78;
    parts.strikeZ = STRIKE_Z;

    for (const s of [-1, 1]) {
      const guideSlit = makeMesh(new THREE.BoxGeometry(0.12, 0.78, 0.26), mat.darkMetal);
      guideSlit.position.set(s < 0 ? parts.ribbonLeftX : parts.ribbonRightX, 5.08, STRIKE_Z + 0.24);
      machine.add(guideSlit);
    }

    // 6. Existing Carriage Shell + Additive Outer End-Caps, Platen Shafts & Mirrored Knurled Platen Knobs
    const carriageGroup = new THREE.Group();
    machine.add(carriageGroup);

    const carriageTray = makeMesh(new RoundedBoxGeometry(platenLen + cheekWidth * 2, 1.24, 3.6, 3, 0.24), mat.sageDark);
    carriageTray.position.set(bodyCx, PLATEN_Y - 1.24, PLATEN_Z - 0.2);
    carriageGroup.add(carriageTray);

    const platenGroup = new THREE.Group();
    platenGroup.position.set(bodyCx, PLATEN_Y, PLATEN_Z);
    carriageGroup.add(platenGroup);
    parts.platenGroup = platenGroup;

    platenGroup.add(makeMesh(new THREE.CylinderGeometry(PLATEN_R, PLATEN_R, platenLen, 48).rotateZ(Math.PI / 2), mat.rubber));

    const cheekOuterEdge = cheekInnerHalfW + cheekWidth;
    const endShroudGeo = new RoundedBoxGeometry(0.56, 2.36, 2.64, 4, 0.24);
    const bushingGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.16, 20).rotateZ(Math.PI / 2);
    const knobCenterOffset = Math.max(cheekOuterEdge + 1.22, bodyHalfW + 1.12);
    const shaftLen = Math.max(0.4, knobCenterOffset - cheekInnerHalfW);
    const shaftGeo = new THREE.CylinderGeometry(0.21, 0.21, shaftLen, 20).rotateZ(Math.PI / 2);
    const ferruleGeo = new THREE.CylinderGeometry(0.36, 0.44, 0.28, 24).rotateZ(Math.PI / 2);
    const knobDrumGeo = new THREE.CylinderGeometry(0.74, 0.68, 0.88, 28).rotateZ(Math.PI / 2);
    const knobRidgeGeo = new RoundedBoxGeometry(0.78, 0.11, 0.11, 2, 0.03);
    const knobCapGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.12, 24).rotateZ(Math.PI / 2);

    for (const s of [-1, 1]) {
      // Existing mirrored carriage cheeks (100% preserved)
      const endCheek = makeMesh(new RoundedBoxGeometry(cheekWidth, 2.5, 2.75, 3, 0.14), mat.sageDark);
      endCheek.position.set(bodyCx + s * (cheekInnerHalfW + cheekWidth * 0.5), PLATEN_Y + 0.02, PLATEN_Z + 0.65);
      carriageGroup.add(endCheek);

      const cheekCap = makeMesh(new RoundedBoxGeometry(cheekWidth * 0.82, 0.14, 2.1, 2, 0.04), mat.chrome);
      cheekCap.position.set(bodyCx + s * (cheekInnerHalfW + cheekWidth * 0.5), PLATEN_Y + 1.28, PLATEN_Z + 0.65);
      carriageGroup.add(cheekCap);

      // Additive outer carriage end-shroud & chrome shaft bushing
      const endShroud = makeMesh(endShroudGeo, mat.sageDark);
      endShroud.position.set(bodyCx + s * (cheekOuterEdge + 0.24), PLATEN_Y - 0.04, PLATEN_Z + 0.54);
      const bushing = makeMesh(bushingGeo, mat.chrome);
      bushing.position.set(bodyCx + s * (cheekOuterEdge + 0.52), PLATEN_Y, PLATEN_Z);
      carriageGroup.add(endShroud, bushing);

      // Additive rotating platen shaft & symmetrical mint-green knurled platen knob
      const shaft = makeMesh(shaftGeo, mat.chrome);
      shaft.position.set(s * (cheekInnerHalfW + shaftLen * 0.5), 0, 0);
      platenGroup.add(shaft);

      const knobGroup = new THREE.Group();
      knobGroup.position.set(s * knobCenterOffset, 0, 0);
      const ferrule = makeMesh(ferruleGeo, mat.chrome);
      ferrule.position.set(-s * 0.44, 0, 0);
      const drum = makeMesh(knobDrumGeo, mat.mintPlastic);
      const cap = makeMesh(knobCapGeo, mat.chrome);
      cap.position.set(s * 0.45, 0, 0);
      knobGroup.add(ferrule, drum, cap);

      const flutes = 14;
      for (let f = 0; f < flutes; f++) {
        const a = (f / flutes) * Math.PI * 2;
        const ridge = makeMesh(knobRidgeGeo, mat.mintPlastic);
        ridge.position.set(0, Math.cos(a) * 0.71, Math.sin(a) * 0.71);
        ridge.rotation.x = a;
        knobGroup.add(ridge);
      }
      platenGroup.add(knobGroup);
    }

    const bailY = PLATEN_Y + 1.2;
    const bailZ = PLATEN_Z + 1.22;
    const bailBar = makeMesh(
      new THREE.BoxGeometry(Math.max(4, platenLen - 0.4), 0.38, 0.14),
      new THREE.MeshStandardMaterial({ map: shared.bailTex, metalness: 0.72, roughness: 0.28 })
    );
    bailBar.position.set(bodyCx, bailY, bailZ);
    carriageGroup.add(bailBar);

    for (const s of [-1, 1]) {
      const roller = makeMesh(new THREE.CylinderGeometry(0.32, 0.32, 1.0, 24).rotateZ(Math.PI / 2), mat.rubber);
      roller.position.set(bodyCx + s * (platenLen * 0.36), bailY, bailZ - 0.08);
      carriageGroup.add(roller);
    }

    // 7. Sculpted Mint-Green Keyboard Rows (100% preserved)
    const keyboardGroup = new THREE.Group();
    keyboardGroup.position.x = bodyCx;
    machine.add(keyboardGroup);
    const KEY_ROWS = [
      ["1","2","3","4","5","6","7","8","9","0","-","="],
      ["Q","W","E","R","T","Y","U","I","O","P","[","]"],
      ["A","S","D","F","G","H","J","K","L",";","\x27"],
      ["Z","X","C","V","B","N","M",",",".","/"]
    ];
    const SHIFT_MAP = {
      "1":"!","2":"@","3":"#","4":"$","5":"%","6":"^","7":"&","8":"*","9":"(","0":")",
      "-":"_","=":"+","[":"{","]":"}",";":":","\x27":"\x22",",":"<",".":">","/":"?"
    };
    const keyPitch = clamp((bodyW - 1.6) / 12.2, 0.74, 1.12);
    const keySize = keyPitch * 0.84;
    const keyGeo = new RoundedBoxGeometry(keySize, 0.48, keySize, 3, 0.14);
    const stemGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.72, 10);
    parts.keys = [];
    KEY_ROWS.forEach((row, rIdx) => {
      const z = frontLipZ + 1.98 + rIdx * (keyPitch * 1.04);
      const y = 3.24 - rIdx * 0.22;
      const startX = -((row.length - 1) * keyPitch) / 2 + (rIdx * 0.12 - 0.12);
      row.forEach((ch, cIdx) => {
        const x = startX + cIdx * keyPitch;
        const topTex = ownTex(makeKeycapTex(ch, SHIFT_MAP[ch] || ""));
        const capMats = [
          mat.mintPlastic, mat.mintPlastic,
          new THREE.MeshPhysicalMaterial({ map: topTex, roughness: 0.26, clearcoat: 0.45 }),
          mat.mintPlastic, mat.mintPlastic, mat.mintPlastic
        ];
        const kg = new THREE.Group();
        kg.position.set(x, y, z);
        const cap = makeMesh(keyGeo, capMats);
        cap.rotation.x = 0.12;
        const stem = makeMesh(stemGeo, mat.darkMetal);
        stem.position.y = -0.42;
        kg.add(cap, stem);
        keyboardGroup.add(kg);
        parts.keys.push({ group: kg, baseY: y });
      });
    });

    // Lights
    const hemi = new THREE.HemisphereLight(0xfff7eb, 0x3b281c, 0.88);
    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.9);
    keyLight.position.set(-14, 24, 18);
    const fillLight = new THREE.DirectionalLight(0xe4eeff, 0.65);
    fillLight.position.set(18, 14, 12);
    const rimLight = new THREE.DirectionalLight(0xffe9cc, 0.82);
    rimLight.position.set(4, 15, -20);
    scene.add(hemi, keyLight, fillLight, rimLight);
    parts.hemi = hemi;
    parts.keyLight = keyLight;
  }

  function updateRibbonGeometry(trackX) {
    if (!parts.ribbonBlackMesh || !parts.ribbonRedMesh || !parts.vibratorGroup) return;
    const vy = parts.vibratorGroup.position.y;
    const ribbonKey = Math.round(trackX * 200) + "|" + Math.round(vy * 200);
    if (ribbonKey === lastRibbonKey) return;
    lastRibbonKey = ribbonKey;
    const sz = parts.strikeZ;
    const liftDelta = vy - parts.vibratorBaseY;
    const leftX = parts.ribbonLeftX;
    const rightX = parts.ribbonRightX;
    const tx = clamp(trackX, leftX + 0.78, rightX - 0.78);
    const enterX = tx - 0.44;
    const leaveX = tx + 0.44;
    const midLeftX = (leftX + enterX) * 0.5;
    const midRightX = (rightX + leaveX) * 0.5;
    const endY = 5.08;
    const midY = 5.10 + liftDelta * 0.32;
    const pts = [
      new THREE.Vector3(leftX, endY, sz + 0.24),
      new THREE.Vector3(midLeftX, midY, sz + 0.22),
      new THREE.Vector3(enterX, vy + 0.14, sz + 0.205),
      new THREE.Vector3(leaveX, vy + 0.14, sz + 0.205),
      new THREE.Vector3(midRightX, midY, sz + 0.22),
      new THREE.Vector3(rightX, endY, sz + 0.24)
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const uRepeat = Math.max(10, Math.round((rightX - leftX) * 1.35));
    parts.ribbonBlackMesh.geometry.dispose();
    parts.ribbonRedMesh.geometry.dispose();
    parts.ribbonBlackMesh.geometry = makeBraunRibbonBand(curve, 0.175, 0.35, 144, uRepeat);
    parts.ribbonRedMesh.geometry = makeBraunRibbonBand(curve, -0.175, 0.35, 144, uRepeat);
  }

  function disposeScene() {
    if (!scene) return;
    const geos = new Set();
    const mats = new Set();
    scene.traverse((obj) => {
      if (obj.geometry) geos.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m && mats.add(m));
        else mats.add(obj.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    ownedTextures.forEach((t) => t.dispose());
    ownedTextures = [];
    parts = {};
    scene = null;
    lastBuildSig = null;
    lastRibbonKey = "";
  }

  function build(spec) {
    lastSpec = spec;
    if (lost) return;
    const { layout, grid } = spec;
    const W = Math.max(1, layout.width);
    const H = Math.max(1, layout.height);
    const stageW = layout.stageWidth && layout.stageWidth > 0 ? layout.stageWidth : W;
    const sheetW = (layout.sheet && layout.sheet.width) || stageW * 0.72;
    const sheetX = (layout.sheet && Number.isFinite(layout.sheet.x)) ? layout.sheet.x : (W - sheetW) * 0.5;
    const platenCx = layout.platen ? (layout.platen.left + layout.platen.right) * 0.5 : W * 0.5;
    const targetY = layout.text ? layout.text.height + 3 : H - layout.machineHeight;

    // Fast-path: when only sidebar collapse changes total viewport width/offset (central stageWidth unchanged),
    // update renderer viewport & camera offset in place with ZERO 3D geometry rebuild!
    const buildSig = [
      Math.round(stageW),
      Math.round(H),
      Math.round(sheetW),
      Math.round(targetY),
      spec.quality,
      spec.pixelRatio,
      spec.theme && spec.theme.source,
      spec.theme && spec.theme.light,
      Math.round(((grid && grid.cellWidth) || 9) * 10)
    ].join("|");

    if (scene && camera && ready && lastBuildSig === buildSig && cachedStrikeAnchor) {
      renderer.setPixelRatio(spec.quality === "low" ? 1 : spec.pixelRatio);
      renderer.setSize(W, H, false);
      renderer.toneMappingExposure = (spec.theme.exposure || 1) * 0.98;
      camera.aspect = W / H;
      camera.setViewOffset(W, H, W * 0.5 - platenCx, H * 0.5 - targetY, W, H);
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();
      const p0 = cachedStrikeAnchor.clone().project(camera);
      const p1 = cachedStrikeAnchor.clone().add(new THREE.Vector3(1, 0, 0)).project(camera);
      parts.strikeCenterPx = (p0.x * 0.5 + 0.5) * W;
      parts.pxPerUnit = Math.max(1, (p1.x - p0.x) * 0.5 * W);
      parts.source = spec.theme.source;
      onReady();
      return;
    }

    disposeScene();
    renderer.setPixelRatio(spec.quality === "low" ? 1 : spec.pixelRatio);
    renderer.setSize(W, H, false);
    renderer.toneMappingExposure = (spec.theme.exposure || 1) * 0.98;

    scene = new THREE.Scene();
    scene.environment = envTarget.texture;

    const STRIKE_Y = 5.45;
    const STRIKE_Z = -3.35;
    const PLATEN_R = 1.55;
    const PLATEN_Y = STRIKE_Y - 0.15;
    const PLATEN_Z = STRIKE_Z - PLATEN_R - 0.08;

    const fov = 35;
    const aspect = W / H;
    camera = new THREE.PerspectiveCamera(fov, aspect, 0.2, 240);

    const bottomSpanPx = Math.max(150, H - targetY);
    const pxPerUnitDesired = Math.min(bottomSpanPx / 4.85, sheetW / 14.0);
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
    const dist = H / (2 * tanHalfFov * Math.max(8, pxPerUnitDesired));

    const viewDir = new THREE.Vector3(0, 9.2, 11.8).normalize();
    const strikeAnchor = new THREE.Vector3(0, STRIKE_Y + 0.26, STRIKE_Z + 0.16);
    cachedStrikeAnchor = strikeAnchor.clone();
    camera.position.copy(strikeAnchor).addScaledVector(viewDir, dist);
    camera.lookAt(strikeAnchor);

    const viewOffsetX = W * 0.5 - platenCx;
    const viewOffsetY = H * 0.5 - targetY;
    camera.setViewOffset(W, H, viewOffsetX, viewOffsetY, W, H);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();

    const p0 = strikeAnchor.clone().project(camera);
    const p1 = strikeAnchor.clone().add(new THREE.Vector3(1, 0, 0)).project(camera);
    const strikeCenterPx = (p0.x * 0.5 + 0.5) * W;
    const pxPerUnit = Math.max(1, (p1.x - p0.x) * 0.5 * W);
    parts.strikeCenterPx = strikeCenterPx;
    parts.pxPerUnit = pxPerUnit;

    const sheetLeftWorld = (sheetX - strikeCenterPx) / pxPerUnit;
    const sheetRightWorld = (sheetX + sheetW - strikeCenterPx) / pxPerUnit;
    const sheetCx = (sheetLeftWorld + sheetRightWorld) * 0.5;

    // Lock central chassis dimensions strictly to baseline stageW so unfolding never alters central proportions
    const pSh0 = new THREE.Vector3(sheetCx, 4.58, -1.0).project(camera);
    const pSh1 = new THREE.Vector3(sheetCx + 1, 4.58, -1.0).project(camera);
    const pxPerUnitShoulder = Math.max(1, (pSh1.x - pSh0.x) * 0.5 * W);
    const sideMarginPx = Math.max(0, (stageW - sheetW) * 0.5);
    const shoulderTargetPx = Math.min(sheetW * 0.5 + Math.max(6, sideMarginPx * 0.85), stageW * 0.5 - 2);
    const shoulderOuterHalfW = clamp(shoulderTargetPx / pxPerUnitShoulder, 4.8, 12.6);

    const pCh0 = new THREE.Vector3(sheetCx, PLATEN_Y + 0.02, PLATEN_Z + 0.65).project(camera);
    const pCh1 = new THREE.Vector3(sheetCx + 1, PLATEN_Y + 0.02, PLATEN_Z + 0.65).project(camera);
    const pxPerUnitCheek = Math.max(1, (pCh1.x - pCh0.x) * 0.5 * W);
    const cheekInnerHalfW = Math.max(4.2, (sheetW * 0.5) / pxPerUnitCheek);
    const cheekWidth = clamp((Math.max(10, sideMarginPx * 0.9)) / pxPerUnitCheek, 0.26, 0.46);

    const cellWorldW = ((grid && grid.cellWidth) || 9) / pxPerUnit;

    const mat = createMaterials(spec);
    buildModel(spec, mat, {
      STRIKE_Y,
      STRIKE_Z,
      PLATEN_R,
      PLATEN_Y,
      PLATEN_Z,
      sheetCx,
      shoulderOuterHalfW,
      cheekInnerHalfW,
      cheekWidth,
      cellWorldW
    });

    const paperWorldW = Math.max(6.0, sheetRightWorld - sheetLeftWorld);
    const paperOccluder = new THREE.Mesh(
      new THREE.PlaneGeometry(paperWorldW, 24),
      new THREE.MeshBasicMaterial({ colorWrite: false })
    );
    paperOccluder.position.set(sheetCx, STRIKE_Y + 10.6, STRIKE_Z - 0.04);
    paperOccluder.renderOrder = -1;
    scene.add(paperOccluder);

    prevStrike = 0;
    strikePeak = 0;
    activeBarIndex = -1;
    activeKeyIndex = -1;

    updateRibbonGeometry(sheetCx);
    parts.source = spec.theme.source;
    lastBuildSig = buildSig;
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
        if (gl && typeof gl.isProgram === "function" && !gl.isProgram(program.program)) return false;
        return typeof program.isReady === "function" && !program.isReady();
      });
      if (compiling) {
        requestAnimationFrame(poll);
        return;
      }
      ready = true;
      onReady();
    };
    poll();
  }

  function render(state) {
    if (!scene || lost || !ready) return false;

    const rawWorldX = (state.headX - (parts.strikeCenterPx || 0)) / (parts.pxPerUnit || 40);
    const trackX = clamp(rawWorldX, parts.trackMinX ?? -5.2, parts.trackMaxX ?? 5.2);
    if (parts.trackingHead) {
      parts.trackingHead.position.x = trackX;
    }

    const strike = clamp(state.strike || 0, 0, 1.2);
    const vib = clamp(state.vibrator || 0, 0, 1.2);

    if (strike > prevStrike + 0.004 && parts.typebars && parts.typebars.length) {
      strikePeak = Math.max(strike, 0.04);
      const inBarRange =
        trackX >= (parts.barMinX ?? -Infinity) &&
        trackX <= (parts.barMaxX ?? Infinity);
      if (inBarRange) {
        const u = clamp((trackX - (parts.barStartX || 0)) / Math.max(0.001, parts.barSpanX || 1), 0, 1);
        activeBarIndex = clamp(Math.round(u * (parts.typebars.length - 1)), 0, parts.typebars.length - 1);
      } else {
        activeBarIndex = -1;
      }
      if (parts.keys && parts.keys.length) {
        const topCount = Math.min(24, parts.keys.length);
        const tMin = parts.trackMinX ?? -5.2;
        const tSpan = Math.max(0.001, (parts.trackMaxX ?? 5.2) - tMin);
        const keyU = clamp((trackX - tMin) / tSpan, 0, 1);
        activeKeyIndex = clamp(Math.round(keyU * (topCount - 1)), 0, topCount - 1);
      }
    } else if (strike > strikePeak) {
      strikePeak = strike;
    } else if (strike <= 0.001) {
      strikePeak = 0;
      activeBarIndex = -1;
      activeKeyIndex = -1;
    }
    prevStrike = strike;

    const normStrike = strikePeak > 0 ? clamp(strike / strikePeak, 0, 1) : 0;
    const normVib = strikePeak > 0 ? clamp(vib / strikePeak, 0, 1) : clamp(vib, 0, 1);

    if (parts.vibratorGroup) {
      parts.vibratorGroup.position.y = parts.vibratorBaseY + normVib * 0.5;
    }
    if (parts.vGuideGroup) {
      parts.vGuideGroup.position.z = parts.strikeZ + 0.24 - strike * 0.06;
    }

    if (parts.platenGroup) {
      parts.platenGroup.rotation.x = (state.platenTurn || 0) * Math.PI * 2;
    }

    if (parts.typebars) {
      const restA = parts.restAngle;
      const strikeA = parts.strikeAngle;
      for (let i = 0; i < parts.typebars.length; i++) {
        const pivot = parts.typebars[i];
        if (i === activeBarIndex && normStrike > 0.01) {
          pivot.rotation.x = -(restA + (strikeA - restA) * normStrike);
        } else {
          pivot.rotation.x = -restA;
        }
      }
    }

    if (parts.keys) {
      for (let i = 0; i < parts.keys.length; i++) {
        const k = parts.keys[i];
        k.group.position.y = i === activeKeyIndex ? k.baseY - normStrike * 0.34 : k.baseY;
      }
    }

    if (parts.colorLever) {
      const step = Number.isFinite(state.leverStep) ? state.leverStep : 0;
      const ySteps = [0.46, 0.0, -0.46, 0.52];
      parts.colorLever.position.y = (ySteps[clamp(step, 0, 3)] || 0) + (state.leverKick || 0) * 0.14;
    }

    if (parts.inkLever) {
      const inkMode = state.inkColor || "default";
      const inkYMap = { default: 0.46, "victorian-red": 0.0, "klein-blue": -0.46 };
      const baseY = inkYMap[inkMode] !== undefined ? inkYMap[inkMode] : 0.46;
      parts.inkLever.position.y = baseY + (state.inkKnobKick || 0) * 0.14;
    }

    const activeSource = state.lightSource || parts.source || "carriage";
    parts.source = activeSource;
    const lampHex = state.lightColor || "#ffd29a";
    const roomHex = state.roomColor || "#241a14";
    if (parts.hemi) {
      parts.hemi.color.setHex(0xfff7eb).lerp(new THREE.Color(roomHex), 0.18);
      parts.hemi.intensity = activeSource === "carriage" ? 0.92 : 0.74;
    }
    if (parts.keyLight) {
      if (activeSource === "desk-lamp") {
        parts.keyLight.position.set(16, 22, 16);
        parts.keyLight.color.set(lampHex).lerp(new THREE.Color(0xffffff), 0.58);
      } else if (activeSource === "moonlight") {
        parts.keyLight.position.set(-18, 20, 14);
        parts.keyLight.color.set(lampHex).lerp(new THREE.Color(0xffffff), 0.35);
      } else {
        parts.keyLight.position.set(-14, 24, 18);
        parts.keyLight.color.setHex(0xfff5e6);
      }
      parts.keyLight.intensity = (activeSource === "carriage" ? 1.95 : 1.65) * (state.lamp ? 1 : 0.75);
    }

    const lampOn = !!(state.lamp && activeSource === "carriage");
    if (parts.bulb) {
      parts.bulb.visible = lampOn;
      parts.bulb.material.emissive.set(lampHex);
      parts.bulb.material.emissiveIntensity = lampOn ? 2.4 + Math.min(1.4, state.intensity || 0) : 0;
    }
    if (parts.halo) {
      parts.halo.visible = lampOn;
      parts.halo.material.color.set(lampHex);
      parts.halo.material.opacity = lampOn ? 0.45 * Math.min(1.5, state.intensity || 0) : 0;
    }

    updateRibbonGeometry(trackX);
    renderer.render(scene, camera);
    return true;
  }

  function hitTest(x, y) {
    if (!scene || !camera || lost || !ready || !parts.hitTargets || !parts.hitTargets.length || !lastSpec) return null;
    const { width, height } = lastSpec.layout;
    const ndc = new THREE.Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(parts.hitTargets, false);
    return hits.length ? hits[0].object.userData.controlId || null : null;
  }

  const onLost = (e) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    lastBuildSig = null;
    if (lastSpec) build(lastSpec);
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  function dispose() {
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    disposeScene();
    Object.values(shared).forEach((t) => t.dispose());
    envTarget.dispose();
    renderer.dispose();
  }

  return { build, render, hitTest, dispose };
}
