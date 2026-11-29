// Modular, hot-swappable 3D printhead assemblies for Braun Typewriter (PRELUDE T1).
// Add new printhead modules into PRINTHEAD_BUILDERS without modifying the main renderer.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const PRINTHEAD_OPTIONS = [
  { id: "precision-needle", label: "精密撞针 (Precision Needle)" },
  { id: "standard-block", label: "标准仪器 (Standard Block))" },
];

export function normalizePrintheadId(id) {
  return id === "standard-block" ? "standard-block" : "precision-needle";
}

function buildVibrator(cw, yPos, mat, part) {
  const vibrator = new THREE.Group();
  vibrator.position.set(0, yPos, 11.8);
  const ribbonTop = part(
    new THREE.BoxGeometry(cw * 0.72, 3.4, 1.0),
    mat.ribbonBlack,
  );
  ribbonTop.position.set(0, 1.8, 0);
  const ribbonBottom = part(
    new THREE.BoxGeometry(cw * 0.72, 3.2, 1.0),
    mat.ribbonOrange,
  );
  ribbonBottom.position.set(0, -1.7, 0);
  vibrator.add(ribbonTop, ribbonBottom);
  return vibrator;
}

function buildLightUnit({
  cw,
  lightBarY,
  lightBarZ,
  headTop,
  spec,
  mat,
  shared,
  part,
  barWidthRatio = 0.52,
  barHeight = 2.4,
}) {
  const light = new THREE.Color(spec.theme.light);
  const lightBar = part(
    new RoundedBoxGeometry(cw * barWidthRatio, barHeight, 2.2, 2, 0.75),
    mat.lightBar,
    { cast: false, receive: false },
  );
  lightBar.position.set(0, lightBarY, lightBarZ);

  const lamp = new THREE.PointLight(light, 0, 0, 2);
  lamp.position.set(0, -(headTop - 1.5), 18.5);

  const haloMaterial = new THREE.SpriteMaterial({
    map: shared.upwardHalo,
    color: light,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMaterial);
  halo.scale.set(96, 62, 1);
  halo.position.set(0, -(headTop - 1.5), 22.5);
  halo.renderOrder = 4;

  return { lightBar, lamp, halo, ownedMaterials: [haloMaterial] };
}

// ============================================================================
// 零件 A：standard-block（标准仪器建模，原样保留）
// ============================================================================
function buildClassicBlock({ m, mat, spec, shared, part }) {
  const { bailY, platenY, platenR } = m;
  const root = new THREE.Group();
  const strikeGroup = new THREE.Group();
  root.add(strikeGroup);

  const cw = clamp(m.machineH * 0.22, 48, 66);
  const headTop = bailY + 12;
  const holderBottom = platenY + platenR;
  const holderH = holderBottom - headTop;
  const railY = platenY + platenR * 1.35;
  const railZ = 22;

  const moduleH = holderH * 0.62;
  const moduleCenterY = -(holderBottom - moduleH / 2);
  const baseBlock = part(
    new RoundedBoxGeometry(cw, moduleH, 6.5, 2, 1.2),
    mat.chassis,
  );
  baseBlock.position.set(0, moduleCenterY, 14.5);
  strikeGroup.add(baseBlock);

  const capPlate = part(
    new RoundedBoxGeometry(cw + 2, 3.2, 7.6, 2, 0.8),
    mat.aluminum,
  );
  capPlate.position.set(0, -(holderBottom - moduleH) + 1.4, 14.8);
  strikeGroup.add(capPlate);

  const lightBaffle = part(
    new THREE.BoxGeometry(cw * 0.56, 1.2, 3.2),
    mat.darkAnodized,
    { cast: false },
  );
  lightBaffle.position.set(0, -(holderBottom - moduleH) + 2.8, 17.5);
  strikeGroup.add(lightBaffle);

  const sightW = cw * 0.44;
  const sightH = holderH * 0.46;
  const sightY = -(headTop + sightH / 2 - 2);
  const sightGlass = part(
    new RoundedBoxGeometry(sightW, sightH, 1.6, 2, 0.5),
    mat.clearAcrylic,
    { cast: false, receive: false },
  );
  sightGlass.position.set(0, sightY, 15.8);
  sightGlass.renderOrder = 3;
  strikeGroup.add(sightGlass);

  for (const side of [-1, 1]) {
    const cheek = part(
      new THREE.BoxGeometry(2.6, sightH + 1, 2.8),
      mat.aluminum,
    );
    cheek.position.set(side * (sightW / 2 + 1.3), sightY, 15.8);
    strikeGroup.add(cheek);
  }

  const crosshair = part(
    new THREE.BoxGeometry(1.1, sightH * 0.88, 1.0),
    mat.orange,
    { cast: false },
  );
  crosshair.position.set(0, sightY, 16.5);
  strikeGroup.add(crosshair);

  const vibrator = buildVibrator(
    cw,
    -(holderBottom - moduleH * 0.55),
    mat,
    part,
  );
  strikeGroup.add(vibrator);

  const { lightBar, lamp, halo, ownedMaterials } = buildLightUnit({
    cw,
    lightBarY: -(holderBottom - moduleH) + 3.8,
    lightBarZ: 17.6,
    headTop,
    spec,
    mat,
    shared,
    part,
  });
  strikeGroup.add(lightBar, lamp, halo);

  const blockTop = holderBottom - 4;
  const blockBottom = railY + 7.5;
  const blockY = -(blockTop + blockBottom) / 2;
  const block = part(
    new RoundedBoxGeometry(cw * 1.08, blockBottom - blockTop, 13.5, 2, 1.4),
    mat.chassis,
  );
  block.position.set(0, blockY, railZ - 4.5);
  const baseSkirt = part(
    new RoundedBoxGeometry(cw * 1.02, 2.6, 12.5, 2, 0.8),
    mat.darkAnodized,
    { cast: false },
  );
  baseSkirt.position.set(0, -(blockBottom + 0.5), railZ - 4.5);
  root.add(block, baseSkirt);

  return {
    root,
    strikeGroup,
    vibrator,
    vibratorY: vibrator.position.y,
    bulb: lightBar,
    lamp,
    halo,
    needlePin: null,
    needlePinBaseY: 0,
    ownedMaterials,
  };
}

// ============================================================================
// 零件 B：precision-needle（精密撞针：梯形倒角滑座 + 双叉导板 + 外露弹簧撞针 + V口准星片）
// ============================================================================
function buildPrecisionNeedle({ m, mat, spec, shared, part }) {
  const { bailY, platenY, platenR } = m;
  const root = new THREE.Group();
  const strikeGroup = new THREE.Group();
  root.add(strikeGroup);

  const cw = clamp(m.machineH * 0.22, 48, 66);
  const headTop = bailY + 12;
  const holderBottom = platenY + platenR;
  const holderH = Math.max(24, holderBottom - headTop);
  const railY = platenY + platenR * 1.35;
  const railZ = 22;

  // 1. 低重心梯形倒角滑座
  const sledBottom = railY + 7.4;
  const sledTop = holderBottom + 1.5;
  const sledH = Math.max(11, sledBottom - sledTop);
  const sledBotW = cw * 1.12;
  const sledTopW = cw * 0.82;
  const sledDepth = 11.6;

  const sledShape = new THREE.Shape();
  sledShape.moveTo(-sledBotW / 2, 0);
  sledShape.lineTo(sledBotW / 2, 0);
  sledShape.lineTo(sledTopW / 2, sledH);
  sledShape.lineTo(-sledTopW / 2, sledH);
  sledShape.closePath();

  const sledGeo = new THREE.ExtrudeGeometry(sledShape, {
    depth: sledDepth,
    bevelEnabled: true,
    bevelThickness: 0.9,
    bevelSize: 0.85,
    bevelSegments: 2,
  });
  sledGeo.translate(0, 0, -sledDepth / 2);
  const sled = part(sledGeo, mat.chassis);
  sled.position.set(0, -sledBottom, railZ - 4.6);
  root.add(sled);

  const baseSkirt = part(
    new RoundedBoxGeometry(sledBotW * 0.96, 2.5, 12.2, 2, 0.7),
    mat.darkAnodized,
    { cast: false },
  );
  baseSkirt.position.set(0, -(sledBottom + 0.4), railZ - 4.6);
  const topBridge = part(
    new RoundedBoxGeometry(sledTopW * 0.94, 2.0, 8.8, 2, 0.5),
    mat.aluminum,
  );
  topBridge.position.set(0, -sledTop + 0.8, railZ - 4.8);
  const slotBed = part(
    new RoundedBoxGeometry(cw * 0.34, 2.2, 6.2, 2, 0.4),
    mat.darkAnodized,
    { cast: false },
  );
  slotBed.position.set(0, -sledTop + 1.6, 16.0);
  root.add(baseSkirt, topBridge, slotBed);

  for (const side of [-1, 1]) {
    const groove = part(
      new THREE.BoxGeometry(cw * 0.16, 1.1, 0.9),
      mat.darkAnodized,
      { cast: false },
    );
    groove.position.set(
      side * cw * 0.28,
      -(sledTop + sledH * 0.48),
      railZ + 1.8,
    );
    root.add(groove);
  }

  // 2. 双叉色带导板（中央镂空）
  const forkSpanX = cw * 0.29;
  const forkBottomY = -sledTop + 1.2;
  const forkTopY = -(headTop + holderH * 0.14);
  const forkH = Math.max(16, forkTopY - forkBottomY);
  const forkMidY = (forkBottomY + forkTopY) / 2;

  for (const side of [-1, 1]) {
    const fx = side * forkSpanX;
    const blade = part(
      new RoundedBoxGeometry(3.0, forkH, 3.8, 2, 0.65),
      mat.brushedSteel,
    );
    blade.position.set(fx, forkMidY, 15.6);
    const innerLip = part(
      new THREE.BoxGeometry(1.3, forkH * 0.72, 2.6),
      mat.darkAnodized,
      { cast: false },
    );
    innerLip.position.set(fx - side * 1.4, forkMidY - forkH * 0.06, 14.4);
    const bolt = part(
      new THREE.CylinderGeometry(1.45, 1.45, 1.2, 12).rotateX(Math.PI / 2),
      mat.darkAnodized,
      { cast: false },
    );
    bolt.position.set(fx + side * 0.4, forkBottomY + 2.4, 17.6);
    const ear = part(
      new RoundedBoxGeometry(4.2, 2.2, 2.6, 2, 0.4),
      mat.aluminum,
    );
    ear.position.set(fx + side * 0.9, forkTopY - 0.8, 16.0);
    ear.rotation.z = -side * 0.22;

    strikeGroup.add(blade, innerLip, bolt, ear);
  }

  // 3. 微型套筒 + 5 圈回弹弹簧 + 外露精钢撞针
  const collarBaseY = forkBottomY + 1.2;
  const collarBase = part(
    new THREE.CylinderGeometry(4.6, 5.2, 3.0, 24),
    mat.darkAnodized,
  );
  collarBase.position.set(0, collarBaseY + 1.5, 16.1);
  const collarNeck = part(
    new THREE.CylinderGeometry(3.2, 3.8, 3.6, 24),
    mat.brushedSteel,
  );
  collarNeck.position.set(0, collarBaseY + 4.4, 16.1);
  strikeGroup.add(collarBase, collarNeck);

  const springStartY = collarBaseY + 6.6;
  const coilCount = 5;
  const coilStep = 1.55;
  for (let i = 0; i < coilCount; i++) {
    const coil = part(
      new THREE.TorusGeometry(2.35, 0.38, 8, 20),
      mat.brushedSteel,
      { cast: false },
    );
    coil.rotation.x = Math.PI / 2;
    coil.rotation.y = 0.08;
    coil.position.set(0, springStartY + i * coilStep, 16.1);
    strikeGroup.add(coil);
  }

  const needlePin = new THREE.Group();
  const needleBottomY = collarBaseY + 3.0;
  const needleTipY = -(headTop + 1.2);
  const tipConeH = 7.4;
  const shaftTopY = needleTipY - tipConeH;
  const shaftH = Math.max(10, shaftTopY - needleBottomY);

  const shaft = part(
    new THREE.CylinderGeometry(1.1, 1.32, shaftH, 18),
    mat.brushedSteel,
  );
  shaft.position.set(0, needleBottomY + shaftH / 2, 16.1);

  const tipCone = part(
    new THREE.ConeGeometry(1.12, tipConeH, 18),
    mat.aluminum,
  );
  tipCone.position.set(0, shaftTopY + tipConeH / 2, 16.1);

  const guideRing = part(
    new THREE.CylinderGeometry(2.0, 2.0, 1.6, 16),
    mat.darkAnodized,
    { cast: false },
  );
  guideRing.position.set(0, springStartY + coilCount * coilStep + 0.6, 16.1);

  needlePin.add(shaft, tipCone, guideRing);
  strikeGroup.add(needlePin);

  // 4. V口极薄亚克力准星片 + 博朗信号橙准星线
  const visorW = forkSpanX * 1.92;
  const visorBotW = forkSpanX * 1.56;
  const visorH = Math.max(9.5, holderH * 0.28);
  const visorTopY = -(headTop - 1.5);
  const visorBotY = visorTopY - visorH;

  const visorShape = new THREE.Shape();
  visorShape.moveTo(-visorBotW / 2, 0);
  visorShape.lineTo(visorBotW / 2, 0);
  visorShape.lineTo(visorW / 2, visorH);
  visorShape.lineTo(3.6, visorH);
  visorShape.lineTo(0, visorH - 3.6);
  visorShape.lineTo(-3.6, visorH);
  visorShape.lineTo(-visorW / 2, visorH);
  visorShape.closePath();

  const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 1.2,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.2,
    bevelSegments: 1,
  });
  visorGeo.translate(0, 0, -0.6);
  const visor = part(visorGeo, mat.clearAcrylic, {
    cast: false,
    receive: false,
  });
  visor.position.set(0, visorBotY, 16.8);
  visor.renderOrder = 3;
  strikeGroup.add(visor);

  const visorTrim = part(
    new THREE.BoxGeometry(visorBotW * 0.96, 1.0, 1.8),
    mat.aluminum,
    { cast: false },
  );
  visorTrim.position.set(0, visorBotY, 16.8);
  strikeGroup.add(visorTrim);

  const hairline = part(
    new THREE.BoxGeometry(0.95, visorH * 0.64, 0.9),
    mat.orange,
    { cast: false },
  );
  hairline.position.set(0, visorBotY + visorH * 0.36, 17.55);
  strikeGroup.add(hairline);

  // 5. 色带拨叉
  const vibrator = buildVibrator(cw, forkBottomY + forkH * 0.42, mat, part);
  strikeGroup.add(vibrator);

  // 6. 滑座前缘灯条与字车光源
  const lightBaffle = part(
    new THREE.BoxGeometry(cw * 0.48, 1.0, 2.4),
    mat.darkAnodized,
    { cast: false },
  );
  lightBaffle.position.set(0, -sledTop + 2.2, 18.0);
  strikeGroup.add(lightBaffle);

  const { lightBar, lamp, halo, ownedMaterials } = buildLightUnit({
    cw,
    lightBarY: -sledTop + 3.1,
    lightBarZ: 18.1,
    headTop,
    spec,
    mat,
    shared,
    part,
    barWidthRatio: 0.44,
    barHeight: 1.8,
  });
  strikeGroup.add(lightBar, lamp, halo);

  return {
    root,
    strikeGroup,
    vibrator,
    vibratorY: vibrator.position.y,
    bulb: lightBar,
    lamp,
    halo,
    needlePin,
    needlePinBaseY: needlePin.position.y,
    ownedMaterials,
  };
}

const PRINTHEAD_BUILDERS = {
  "standard-block": buildClassicBlock,
  "precision-needle": buildPrecisionNeedle,
};

export function buildPrintheadAssembly(styleId, ctx) {
  const id = normalizePrintheadId(styleId);
  const builder = PRINTHEAD_BUILDERS[id] || buildPrecisionNeedle;
  const built = builder(ctx);
  built.id = id;
  return built;
}
