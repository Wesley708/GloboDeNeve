import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WheelSlice } from '../types/roleta';
import {
  createEnergyGlowTexture,
  createGiftWrapTexture,
  createGoldenCouponTexture,
} from './roletaTextures';

export interface GiftRevealHitResult {
  target: 'box' | 'coupon';
  hitPoint: THREE.Vector3;
}

export interface GiftRevealController {
  group: THREE.Group;
  open: (slice: WheelSlice, wheelOrigin?: THREE.Vector3, worldSpace?: boolean) => void;
  close: () => void;
  isActive: () => boolean;
  isOpen: () => boolean;
  isWorldSpace: () => boolean;
  getOpenElapsed: () => number;
  getWorldCollider: () => { x: number; z: number; r: number } | null;
  testSegmentHit: (
    prevWorld: THREE.Vector3,
    currWorld: THREE.Vector3,
    radius?: number
  ) => GiftRevealHitResult | null;
  update: (
    dt: number,
    elapsed: number,
    aspect: number,
    pointerX: number,
    pointerY: number,
    viewerLocalPos?: THREE.Vector3
  ) => void;
  dispose: () => void;
}

interface GiftRevealOptions {
  maxAnisotropy: number;
  onLidBurst?: () => void;
}

const SPARK_COUNT = 48;

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t)) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

const _hitInvMat = new THREE.Matrix4();
const _hitP0 = new THREE.Vector3();
const _hitP1 = new THREE.Vector3();
const _hitLocal = new THREE.Vector3();
const _bestHitWorld = new THREE.Vector3();

function intersectSegmentAABB(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  outLocal: THREE.Vector3
): number {
  let tMin = 0;
  let tMax = 1;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (p0.x < minX || p0.x > maxX) return -1;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - p0.x) * inv;
    let t2 = (maxX - p0.x) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return -1;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (p0.y < minY || p0.y > maxY) return -1;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - p0.y) * inv;
    let t2 = (maxY - p0.y) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return -1;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (p0.z < minZ || p0.z > maxZ) return -1;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - p0.z) * inv;
    let t2 = (maxZ - p0.z) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return -1;
  }

  outLocal.set(p0.x + dx * tMin, p0.y + dy * tMin, p0.z + dz * tMin);
  return tMin;
}

function createNotchedCouponShape(w: number, h: number, notchR: number): THREE.Shape {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const s = new THREE.Shape();

  s.moveTo(-hw + notchR, -hh);
  s.lineTo(hw - notchR, -hh);
  s.absarc(hw, -hh, notchR, Math.PI, Math.PI * 0.5, true);
  s.lineTo(hw, hh - notchR);
  s.absarc(hw, hh, notchR, -Math.PI * 0.5, Math.PI, true);
  s.lineTo(-hw + notchR, hh);
  s.absarc(-hw, hh, notchR, 0, -Math.PI * 0.5, true);
  s.lineTo(-hw, -hh + notchR);
  s.absarc(-hw, -hh, notchR, Math.PI * 0.5, 0, true);
  return s;
}

export function createGiftRevealRig(options: GiftRevealOptions): GiftRevealController {
  const { maxAnisotropy, onLidBurst } = options;

  const root = new THREE.Group();
  root.name = 'Presente_Cupom_3D';
  root.position.set(0, -0.05, -4.45);
  root.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Responsive stage container scaled smoothly to viewport aspect ratio
  const stageGroup = new THREE.Group();
  root.add(stageGroup);

  // --- Shared Luxury Velvet, Brushed Gold & Holiday Foil Materials (fog: false) ---
  const wrapTex = track(createGiftWrapTexture(maxAnisotropy));
  const redWrapMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: wrapTex,
      emissive: 0x3f050b,
      emissiveIntensity: 0.44,
      roughness: 0.38,
      metalness: 0.08,
      sheen: 0.92,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xffd0d0),
      clearcoat: 0.24,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.5,
      fog: false,
    })
  );
  const innerVelvetMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x260508,
      roughness: 0.92,
      metalness: 0.02,
      fog: false,
    })
  );
  const cushionGoldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfde68a,
      emissive: 0x78350f,
      emissiveIntensity: 0.35,
      roughness: 0.55,
      metalness: 0.15,
      sheen: 0.85,
      sheenColor: new THREE.Color(0xfffbeb),
      fog: false,
    })
  );
  const goldRibbonMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8ce52,
      emissive: 0x7c4a03,
      emissiveIntensity: 0.38,
      roughness: 0.18,
      metalness: 0.9,
      clearcoat: 0.38,
      envMapIntensity: 1.85,
      fog: false,
    })
  );
  const goldBullionMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf9d15b,
      emissive: 0x6b4102,
      emissiveIntensity: 0.32,
      roughness: 0.16,
      metalness: 0.94,
      anisotropy: 0.78,
      clearcoat: 0.42,
      envMapIntensity: 1.95,
      fog: false,
    })
  );
  const waxSealMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xc81e1e,
      emissive: 0x45060a,
      emissiveIntensity: 0.36,
      roughness: 0.24,
      metalness: 0.14,
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
      fog: false,
    })
  );
  const hollyLeafMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x15803d,
      emissive: 0x052e16,
      emissiveIntensity: 0.34,
      roughness: 0.36,
      metalness: 0.05,
      clearcoat: 0.35,
      fog: false,
    })
  );

  // Subtle dedicated warm rim highlight moving with the reveal (zero scene occlusion)
  const revealKeyLight = new THREE.PointLight(0xffe4a0, 1.5, 8.0, 1.5);
  revealKeyLight.position.set(0.95, 1.45, 1.75);
  stageGroup.add(revealKeyLight);

  // --- 1. Luxury Deep-Cavity Velvet & Gold-Trimmed Christmas Gift Chest ---
  const boxAssembly = new THREE.Group();
  stageGroup.add(boxAssembly);

  const boxW = 1.06;
  const boxH = 0.76;
  const boxD = 1.06;
  const wallT = 0.09;
  const innerW = boxW - wallT * 2;
  const innerD = boxD - wallT * 2;
  const wallH = boxH - 0.08;

  // Solid bottom floor slab of the chest
  const boxFloorGeo = track(new RoundedBoxGeometry(boxW, 0.14, boxD, 3, 0.045));
  const boxFloor = new THREE.Mesh(boxFloorGeo, redWrapMat);
  boxFloor.position.y = -boxH * 0.5 + 0.07;
  boxAssembly.add(boxFloor);

  // 4 Thick Outer Walls framing a real hollow interior cavity
  const fbWallGeo = track(new RoundedBoxGeometry(boxW, wallH, wallT, 3, 0.032));
  const lrWallGeo = track(new RoundedBoxGeometry(wallT, wallH, boxD - wallT * 0.35, 3, 0.032));
  const wallCenterY = -boxH * 0.5 + 0.08 + wallH * 0.5;
  for (const sz of [-1, 1]) {
    const wall = new THREE.Mesh(fbWallGeo, redWrapMat);
    wall.position.set(0, wallCenterY, sz * (boxD * 0.5 - wallT * 0.5));
    boxAssembly.add(wall);
  }
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(lrWallGeo, redWrapMat);
    wall.position.set(sx * (boxW * 0.5 - wallT * 0.5), wallCenterY, 0);
    boxAssembly.add(wall);
  }

  // Stepped brushed-gold base molding plinth & 4 sculpted bun feet
  const baseTrimGeo = track(new RoundedBoxGeometry(boxW + 0.068, 0.09, boxD + 0.068, 3, 0.026));
  const baseTrim = new THREE.Mesh(baseTrimGeo, goldRibbonMat);
  baseTrim.position.y = -boxH * 0.5 + 0.042;
  boxAssembly.add(baseTrim);

  const footGeo = track(new THREE.SphereGeometry(0.068, 14, 12));
  const cornerColGeo = track(new THREE.CylinderGeometry(0.036, 0.042, boxH - 0.09, 12));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, goldBullionMat);
      foot.scale.set(1.1, 0.68, 1.1);
      foot.position.set(sx * (boxW * 0.46), -boxH * 0.5 - 0.015, sz * (boxD * 0.46));
      boxAssembly.add(foot);

      const col = new THREE.Mesh(cornerColGeo, goldBullionMat);
      col.position.set(sx * (boxW * 0.488), 0, sz * (boxD * 0.488));
      boxAssembly.add(col);
    }
  }

  // Hollow Stepped Golden Shoulder Collar below the rim (the lid's gold lip seats squarely onto this ledge)
  const rimBarFBGeo = track(new RoundedBoxGeometry(boxW + 0.06, 0.056, wallT + 0.04, 2, 0.016));
  const rimBarLRGeo = track(new RoundedBoxGeometry(wallT + 0.04, 0.056, boxD + 0.06, 2, 0.016));
  const rimY = boxH * 0.5 - 0.072;
  for (const sz of [-1, 1]) {
    const bar = new THREE.Mesh(rimBarFBGeo, goldRibbonMat);
    bar.position.set(0, rimY, sz * (boxD * 0.5 - wallT * 0.5 + 0.012));
    boxAssembly.add(bar);
  }
  for (const sx of [-1, 1]) {
    const bar = new THREE.Mesh(rimBarLRGeo, goldRibbonMat);
    bar.position.set(sx * (boxW * 0.5 - wallT * 0.5 + 0.012), rimY, 0);
    boxAssembly.add(bar);
  }

  // Thin Golden Top Rim Bevel around the chest opening
  const topLipFBGeo = track(new THREE.BoxGeometry(boxW + 0.004, 0.022, wallT + 0.006));
  const topLipLRGeo = track(new THREE.BoxGeometry(wallT + 0.006, 0.022, boxD + 0.004));
  for (const sz of [-1, 1]) {
    const lip = new THREE.Mesh(topLipFBGeo, goldBullionMat);
    lip.position.set(0, boxH * 0.5 - 0.006, sz * (boxD * 0.5 - wallT * 0.5));
    boxAssembly.add(lip);
  }
  for (const sx of [-1, 1]) {
    const lip = new THREE.Mesh(topLipLRGeo, goldBullionMat);
    lip.position.set(sx * (boxW * 0.5 - wallT * 0.5), boxH * 0.5 - 0.006, 0);
    boxAssembly.add(lip);
  }

  // Deep Recessed Velvet Interior Lining (floor + 4 full-depth inner walls)
  const innerFloorY = -0.14;
  const innerWallH = boxH * 0.5 - innerFloorY - 0.015;
  const cavityFloorGeo = track(new THREE.BoxGeometry(innerW, 0.04, innerD));
  const cavityFloor = new THREE.Mesh(cavityFloorGeo, innerVelvetMat);
  cavityFloor.position.y = innerFloorY;
  boxAssembly.add(cavityFloor);

  const innerWallFBGeo = track(new THREE.BoxGeometry(innerW, innerWallH, 0.02));
  const innerWallLRGeo = track(new THREE.BoxGeometry(0.02, innerWallH, innerD));
  const innerWallCenterY = innerFloorY + innerWallH * 0.5;
  for (const sz of [-1, 1]) {
    const iw = new THREE.Mesh(innerWallFBGeo, innerVelvetMat);
    iw.position.set(0, innerWallCenterY, sz * (innerD * 0.5 - 0.008));
    boxAssembly.add(iw);
  }
  for (const sx of [-1, 1]) {
    const iw = new THREE.Mesh(innerWallLRGeo, innerVelvetMat);
    iw.position.set(sx * (innerW * 0.5 - 0.008), innerWallCenterY, 0);
    boxAssembly.add(iw);
  }

  // Plush golden satin pillow seated deeply inside the velvet cavity
  const cushionGeo = track(new RoundedBoxGeometry(innerW * 0.84, 0.11, innerD * 0.84, 3, 0.048));
  const cushionMesh = new THREE.Mesh(cushionGeo, cushionGoldMat);
  cushionMesh.position.y = innerFloorY + 0.065;
  boxAssembly.add(cushionMesh);

  // Exterior Satin Gold Ribbons hugging only the outer walls (keeping cavity completely open)
  const extRibFBGeo = track(new RoundedBoxGeometry(0.17, boxH - 0.02, 0.024, 2, 0.01));
  const extRibLRGeo = track(new RoundedBoxGeometry(0.024, boxH - 0.02, 0.17, 2, 0.01));
  for (const sz of [-1, 1]) {
    const rib = new THREE.Mesh(extRibFBGeo, goldRibbonMat);
    rib.position.set(0, 0, sz * (boxD * 0.5 + 0.006));
    boxAssembly.add(rib);
  }
  for (const sx of [-1, 1]) {
    const rib = new THREE.Mesh(extRibLRGeo, goldRibbonMat);
    rib.position.set(sx * (boxW * 0.5 + 0.006), 0, 0);
    boxAssembly.add(rib);
  }

  // Twin Rear Sculpted Brass Hinges aligned directly on the lid pivot axis
  const hingePivotY = boxH * 0.5 - 0.044;
  const hingePivotZ = -boxD * 0.5 - 0.036;
  const hingeBarrelGeo = track(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 12));
  for (const hx of [-0.28, 0.28]) {
    const hinge = new THREE.Mesh(hingeBarrelGeo, goldBullionMat);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(hx, hingePivotY, hingePivotZ);
    boxAssembly.add(hinge);
  }

  // Front Scalloped Golden Clasp Medallion & Ruby Cabochon Gem
  const claspGeo = track(new THREE.CylinderGeometry(0.096, 0.104, 0.034, 24));
  const clasp = new THREE.Mesh(claspGeo, goldBullionMat);
  clasp.rotation.x = Math.PI / 2;
  clasp.position.set(0, boxH * 0.18, boxD * 0.5 + 0.02);
  boxAssembly.add(clasp);

  const claspBeadGeo = track(new THREE.SphereGeometry(0.015, 8, 8));
  for (let b = 0; b < 10; b++) {
    const ba = (b / 10) * Math.PI * 2;
    const bead = new THREE.Mesh(claspBeadGeo, goldBullionMat);
    bead.position.set(
      Math.cos(ba) * 0.082,
      boxH * 0.18 + Math.sin(ba) * 0.082,
      boxD * 0.5 + 0.035
    );
    boxAssembly.add(bead);
  }

  const claspGemGeo = track(new THREE.OctahedronGeometry(0.052, 1));
  const claspGem = new THREE.Mesh(claspGemGeo, waxSealMat);
  claspGem.scale.set(1, 1, 0.52);
  claspGem.position.set(0, boxH * 0.18, boxD * 0.5 + 0.04);
  boxAssembly.add(claspGem);

  // Luminous golden energy flare rising from deep inside the opened box
  const glowTex = track(createEnergyGlowTexture());
  const boxCoreGlowMat = track(
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
  );
  const boxCoreGlowGeo = track(new THREE.PlaneGeometry(1.5, 1.5));
  const boxCoreGlow = new THREE.Mesh(boxCoreGlowGeo, boxCoreGlowMat);
  boxCoreGlow.position.set(0, boxH * 0.5 - 0.02, 0.08);
  boxAssembly.add(boxCoreGlow);

  // Hinged Deep Hollow Velvet Lid (telescopes cleanly over box collar with inner velvet lining)
  const lidW = 1.18;
  const lidH = 0.24;
  const lidD = 1.18;
  const lidWallT = 0.044;
  const lidInnerW = lidW - lidWallT * 2;
  const lidInnerD = lidD - lidWallT * 2;

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, hingePivotY, hingePivotZ);
  boxAssembly.add(lidPivot);

  const lidOffsetGroup = new THREE.Group();
  // Bottom-back edge sits at lidPivot (0,0,0) so swinging open never clips into the chest walls
  lidOffsetGroup.position.set(0, lidH * 0.5, lidD * 0.5 - 0.022);
  lidPivot.add(lidOffsetGroup);

  // Lid Top Crown Plate
  const lidTopGeo = track(new RoundedBoxGeometry(lidW, 0.09, lidD, 4, 0.04));
  const lidTop = new THREE.Mesh(lidTopGeo, redWrapMat);
  lidTop.position.y = lidH * 0.5 - 0.045;
  lidOffsetGroup.add(lidTop);

  // 4 Outer Lid Skirt Walls forming a real hollow cap
  const lidSkirtH = lidH - 0.05;
  const lidSkirtCenterY = -lidH * 0.5 + lidSkirtH * 0.5;
  const lidSkirtFBGeo = track(new RoundedBoxGeometry(lidW, lidSkirtH, lidWallT, 3, 0.024));
  const lidSkirtLRGeo = track(new RoundedBoxGeometry(lidWallT, lidSkirtH, lidD - lidWallT * 0.35, 3, 0.024));
  for (const sz of [-1, 1]) {
    const skirt = new THREE.Mesh(lidSkirtFBGeo, redWrapMat);
    skirt.position.set(0, lidSkirtCenterY, sz * (lidD * 0.5 - lidWallT * 0.5));
    lidOffsetGroup.add(skirt);
  }
  for (const sx of [-1, 1]) {
    const skirt = new THREE.Mesh(lidSkirtLRGeo, redWrapMat);
    skirt.position.set(sx * (lidW * 0.5 - lidWallT * 0.5), lidSkirtCenterY, 0);
    lidOffsetGroup.add(skirt);
  }

  // Hollow Gold Rim Framing the Lower Lip of the Lid Skirt
  const lidRimFBGeo = track(new RoundedBoxGeometry(lidW + 0.028, 0.044, lidWallT + 0.022, 2, 0.014));
  const lidRimLRGeo = track(new RoundedBoxGeometry(lidWallT + 0.022, 0.044, lidD + 0.028, 2, 0.014));
  const lidRimY = -lidH * 0.5 + 0.02;
  for (const sz of [-1, 1]) {
    const rim = new THREE.Mesh(lidRimFBGeo, goldRibbonMat);
    rim.position.set(0, lidRimY, sz * (lidD * 0.5 - lidWallT * 0.5));
    lidOffsetGroup.add(rim);
  }
  for (const sx of [-1, 1]) {
    const rim = new THREE.Mesh(lidRimLRGeo, goldRibbonMat);
    rim.position.set(sx * (lidW * 0.5 - lidWallT * 0.5), lidRimY, 0);
    lidOffsetGroup.add(rim);
  }

  // Interior Velvet Ceiling & Inner Skirt Liners + Stamped Gold Foil Medallion inside Lid
  const lidInnerCeilGeo = track(new THREE.BoxGeometry(lidInnerW, 0.02, lidInnerD));
  const lidInnerCeil = new THREE.Mesh(lidInnerCeilGeo, innerVelvetMat);
  lidInnerCeil.position.y = lidH * 0.5 - 0.09;
  lidOffsetGroup.add(lidInnerCeil);

  const lidInnerWallH = lidH - 0.1;
  const lidInnerWallY = -lidH * 0.5 + 0.02 + lidInnerWallH * 0.5;
  const lidInnerFBGeo = track(new THREE.BoxGeometry(lidInnerW, lidInnerWallH, 0.016));
  const lidInnerLRGeo = track(new THREE.BoxGeometry(0.016, lidInnerWallH, lidInnerD));
  for (const sz of [-1, 1]) {
    const liw = new THREE.Mesh(lidInnerFBGeo, innerVelvetMat);
    liw.position.set(0, lidInnerWallY, sz * (lidInnerD * 0.5 - 0.008));
    lidOffsetGroup.add(liw);
  }
  for (const sx of [-1, 1]) {
    const liw = new THREE.Mesh(lidInnerLRGeo, innerVelvetMat);
    liw.position.set(sx * (lidInnerW * 0.5 - 0.008), lidInnerWallY, 0);
    lidOffsetGroup.add(liw);
  }

  // Subtle gold embossed emblem tucked inside the lid's velvet ceiling
  const lidInnerCrestGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 24));
  const lidInnerCrest = new THREE.Mesh(lidInnerCrestGeo, goldBullionMat);
  lidInnerCrest.position.y = lidH * 0.5 - 0.098;
  lidOffsetGroup.add(lidInnerCrest);

  // Exterior Lid Ribbons wrapping only the outer top cap and outer skirt walls
  const lidTopRib1Geo = track(new RoundedBoxGeometry(0.18, 0.1, lidD + 0.026, 2, 0.014));
  const lidTopRib1 = new THREE.Mesh(lidTopRib1Geo, goldRibbonMat);
  lidTopRib1.position.y = lidH * 0.5 - 0.042;
  lidOffsetGroup.add(lidTopRib1);

  const lidTopRib2Geo = track(new RoundedBoxGeometry(lidW + 0.026, 0.1, 0.18, 2, 0.014));
  const lidTopRib2 = new THREE.Mesh(lidTopRib2Geo, goldRibbonMat);
  lidTopRib2.position.y = lidH * 0.5 - 0.042;
  lidOffsetGroup.add(lidTopRib2);

  const lidSideRibFBGeo = track(new RoundedBoxGeometry(0.18, lidH - 0.01, 0.022, 2, 0.01));
  const lidSideRibLRGeo = track(new RoundedBoxGeometry(0.022, lidH - 0.01, 0.18, 2, 0.01));
  for (const sz of [-1, 1]) {
    const sRib = new THREE.Mesh(lidSideRibFBGeo, goldRibbonMat);
    sRib.position.set(0, 0, sz * (lidD * 0.5 + 0.005));
    lidOffsetGroup.add(sRib);
  }
  for (const sx of [-1, 1]) {
    const sRib = new THREE.Mesh(lidSideRibLRGeo, goldRibbonMat);
    sRib.position.set(sx * (lidW * 0.5 + 0.005), 0, 0);
    lidOffsetGroup.add(sRib);
  }

  // Multi-Tiered Sculpted Gold Satin Bow + Flowing Ribbon Streamers + Pointed Holly Sprig
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, lidH * 0.5 + 0.026, 0);
  lidOffsetGroup.add(bowGroup);

  const knotGeo = track(new THREE.SphereGeometry(0.084, 16, 12));
  const knotMesh = new THREE.Mesh(knotGeo, goldBullionMat);
  knotMesh.scale.set(1.15, 0.85, 1.15);
  bowGroup.add(knotMesh);

  const outerLoopGeo = track(new THREE.TorusGeometry(0.172, 0.043, 14, 26));
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(outerLoopGeo, goldRibbonMat);
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    loop.position.set(Math.cos(ang) * 0.16, 0.055, Math.sin(ang) * 0.16);
    loop.rotation.y = -ang;
    loop.rotation.x = 0.36;
    loop.scale.set(1.14, 0.72, 0.78);
    bowGroup.add(loop);
  }

  const innerLoopGeo = track(new THREE.TorusGeometry(0.11, 0.033, 12, 22));
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(innerLoopGeo, goldBullionMat);
    const ang = (i / 4) * Math.PI * 2;
    loop.position.set(Math.cos(ang) * 0.098, 0.092, Math.sin(ang) * 0.098);
    loop.rotation.y = -ang;
    loop.rotation.x = 0.58;
    loop.scale.set(1.06, 0.76, 0.8);
    bowGroup.add(loop);
  }

  // Flowing sculpted ribbon tails draping over front edge of lid
  const streamerShape = new THREE.Shape();
  streamerShape.moveTo(0, 0);
  streamerShape.quadraticCurveTo(0.064, -0.15, 0.048, -0.34);
  streamerShape.lineTo(0.0, -0.27);
  streamerShape.lineTo(-0.048, -0.34);
  streamerShape.quadraticCurveTo(-0.054, -0.15, 0, 0);
  const streamerGeo = track(
    new THREE.ExtrudeGeometry(streamerShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(streamerGeo, goldRibbonMat);
    tail.position.set(side * 0.068, 0.026, 0.085);
    tail.rotation.set(-0.78, side * 0.24, side * 0.36);
    bowGroup.add(tail);
  }

  // Sculpted pointed holly leaves & glossy ruby berries tucked beside the bow
  const hollyLeafShape = new THREE.Shape();
  hollyLeafShape.moveTo(0, 0);
  hollyLeafShape.quadraticCurveTo(0.05, 0.024, 0.075, 0.01);
  hollyLeafShape.quadraticCurveTo(0.095, 0.025, 0.13, 0);
  hollyLeafShape.quadraticCurveTo(0.095, -0.025, 0.075, -0.01);
  hollyLeafShape.quadraticCurveTo(0.05, -0.024, 0, 0);
  const leafGeo = track(
    new THREE.ExtrudeGeometry(hollyLeafShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    })
  );
  for (const [lx, lz, ry] of [
    [-0.08, 0.09, 2.35],
    [-0.1, 0.04, 2.85],
    [0.09, -0.08, -0.65],
  ]) {
    const leaf = new THREE.Mesh(leafGeo, hollyLeafMat);
    leaf.rotation.order = 'YXZ';
    leaf.position.set(lx, 0.026, lz);
    leaf.rotation.set(Math.PI / 2 - 0.14, ry, 0);
    bowGroup.add(leaf);
  }
  const berryGeo = track(new THREE.SphereGeometry(0.024, 10, 10));
  for (const [bx, bz] of [
    [-0.11, 0.11],
    [-0.14, 0.09],
    [-0.12, 0.072],
  ]) {
    const berry = new THREE.Mesh(berryGeo, waxSealMat);
    berry.position.set(bx, 0.04, bz);
    bowGroup.add(berry);
  }

  // --- 2. Heirloom 3D Notched Golden Coupon + Beaded Wax Seal Crest ---
  const couponGroup = new THREE.Group();
  couponGroup.rotation.order = 'YXZ';
  couponGroup.visible = false;
  stageGroup.add(couponGroup);

  const couponW = 2.22;
  const couponH = 1.11;
  const couponShape = createNotchedCouponShape(couponW, couponH, 0.11);
  const couponBodyGeo = track(
    new THREE.ExtrudeGeometry(couponShape, {
      depth: 0.054,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 4,
      curveSegments: 16,
    })
  );
  couponBodyGeo.center();
  const couponBodyMesh = new THREE.Mesh(couponBodyGeo, goldBullionMat);
  couponGroup.add(couponBodyMesh);

  // Crisp 1:1 UV-mapped notched front & back printed ticket faces matching the notched silhouette
  const faceW = couponW - 0.09;
  const faceH = couponH - 0.09;
  const faceShape = createNotchedCouponShape(faceW, faceH, 0.085);
  const faceGeo = track(new THREE.ShapeGeometry(faceShape, 16));
  const facePos = faceGeo.attributes.position;
  const faceUv = faceGeo.attributes.uv;
  for (let i = 0; i < facePos.count; i++) {
    const vx = facePos.getX(i);
    const vy = facePos.getY(i);
    faceUv.setXY(i, (vx + faceW * 0.5) / faceW, (vy + faceH * 0.5) / faceH);
  }
  faceUv.needsUpdate = true;

  const couponFaceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.3,
      emissive: 0xfff3c4,
      emissiveIntensity: 0.45,
      envMapIntensity: 1.35,
      fog: false,
    })
  );
  const frontFace = new THREE.Mesh(faceGeo, couponFaceMat);
  frontFace.position.z = 0.05;
  couponGroup.add(frontFace);

  const backFace = new THREE.Mesh(faceGeo, couponFaceMat);
  backFace.position.z = -0.05;
  backFace.rotation.y = Math.PI;
  couponGroup.add(backFace);

  // Four sculpted gold rosette studs framing the notched corners on both faces
  const cornerStudGeo = track(new THREE.OctahedronGeometry(0.032, 1));
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stud = new THREE.Mesh(cornerStudGeo, goldBullionMat);
        stud.scale.set(1, 1, 0.48);
        stud.position.set(sx * (couponW * 0.5 - 0.135), sy * (couponH * 0.5 - 0.135), sz * 0.052);
        couponGroup.add(stud);
      }
    }
  }

  // Sculpted 3D North Pole Beaded Wax Seal Crest crowning the top center of the golden ticket
  const sealGroup = new THREE.Group();
  sealGroup.position.set(0, couponH * 0.5 + 0.016, 0);
  couponGroup.add(sealGroup);

  const sealRimGeo = track(new THREE.CylinderGeometry(0.12, 0.124, 0.072, 24));
  const sealRim = new THREE.Mesh(sealRimGeo, goldBullionMat);
  sealRim.rotation.x = Math.PI / 2;
  sealGroup.add(sealRim);

  const sealCoreGeo = track(new THREE.CylinderGeometry(0.09, 0.094, 0.08, 22));
  const sealCore = new THREE.Mesh(sealCoreGeo, waxSealMat);
  sealCore.rotation.x = Math.PI / 2;
  sealGroup.add(sealCore);

  const sealBeadGeo = track(new THREE.SphereGeometry(0.015, 8, 8));
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const bead = new THREE.Mesh(sealBeadGeo, goldBullionMat);
      bead.position.set(Math.cos(ang) * 0.104, Math.sin(ang) * 0.104, sz * 0.036);
      sealGroup.add(bead);
    }
  }

  // 8-point sculpted North Star emblem stamped on both front & back of the wax seal
  const sealStarGeo = track(new THREE.OctahedronGeometry(0.052, 0));
  for (const sz of [-1, 1]) {
    const starA = new THREE.Mesh(sealStarGeo, goldBullionMat);
    starA.scale.set(1, 1, 0.36);
    starA.position.z = sz * 0.042;
    sealGroup.add(starA);

    const starB = new THREE.Mesh(sealStarGeo, goldBullionMat);
    starB.scale.set(0.75, 0.75, 0.38);
    starB.rotation.z = Math.PI / 4;
    starB.position.z = sz * 0.043;
    sealGroup.add(starB);
  }

  // --- 3. Clean Warm Starlight Aura & Rising Festive Sparks (No dark veil, no neon rings) ---
  const energyGroup = new THREE.Group();
  stageGroup.add(energyGroup);

  const couponHaloMat = track(
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const couponHaloGeo = track(new THREE.PlaneGeometry(3.5, 2.35));
  const couponHalo = new THREE.Mesh(couponHaloGeo, couponHaloMat);
  couponHalo.position.set(0, 0.28, -0.22);
  energyGroup.add(couponHalo);

  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkColors = new Float32Array(SPARK_COUNT * 3);
  const sparkPhases = new Float32Array(SPARK_COUNT);
  const sparkRadii = new Float32Array(SPARK_COUNT);
  const sparkSpeeds = new Float32Array(SPARK_COUNT);

  const palette = [
    new THREE.Color(0xfde047), // Warm Gold
    new THREE.Color(0xfffbeb), // Starlight Ivory
    new THREE.Color(0xfbbf24), // Amber Gold
    new THREE.Color(0x4ade80), // Festive Pine Emerald
  ];

  for (let i = 0; i < SPARK_COUNT; i++) {
    const col = palette[i % palette.length];
    sparkColors[i * 3] = col.r;
    sparkColors[i * 3 + 1] = col.g;
    sparkColors[i * 3 + 2] = col.b;
    sparkPhases[i] = (i / SPARK_COUNT) * Math.PI * 2 + (i % 5) * 0.37;
    sparkRadii[i] = 0.82 + (i % 7) * 0.14;
    sparkSpeeds[i] = 0.85 + (i % 4) * 0.32;
  }

  const sparkGeo = track(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  const sparkMat = track(
    new THREE.PointsMaterial({
      map: glowTex,
      size: 0.22,
      transparent: true,
      opacity: 0,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  energyGroup.add(sparkPoints);

  // --- Animation State Machine ---
  let state: 'hidden' | 'opening' | 'closing' = 'hidden';
  let stateTime = 0;
  let burstTriggered = false;
  let worldSpaceMode = false;
  let followYaw = 0;
  let followPitch = 0;
  let currentCouponTex: THREE.CanvasTexture | null = null;
  let currentFitScale = 1.0;

  // Launch trajectory start offset in stage space (derived from Roleta wheel hub)
  const launchOrigin = new THREE.Vector3(0, 0.35, -3.5);

  const APPEAR_END = 0.56;
  const SHAKE_END = 0.94;
  const RISE_END = 1.72;

  return {
    group: root,
    isActive: () => state !== 'hidden',
    isOpen: () => state === 'opening',
    isWorldSpace: () => worldSpaceMode,
    getOpenElapsed: () => (state === 'opening' ? stateTime : 0),
    getWorldCollider: () => {
      if (state !== 'opening' || !worldSpaceMode || stateTime < APPEAR_END) return null;
      return {
        x: root.position.x + boxAssembly.position.x * currentFitScale,
        z: root.position.z + boxAssembly.position.z * currentFitScale,
        r: 0.96,
      };
    },
    testSegmentHit: (prevWorld, currWorld, radius = 0.1) => {
      if (state !== 'opening' || !worldSpaceMode) return null;
      root.updateMatrixWorld(true);

      let bestT = Infinity;
      let bestTarget: 'box' | 'coupon' | null = null;

      // 1. Golden Ticket (couponGroup) local AABB including wax seal crest
      if (couponGroup.visible && couponGroup.scale.x > 0.05) {
        const cScale = Math.max(0.15, currentFitScale * couponGroup.scale.x);
        const pad = radius / cScale;
        _hitInvMat.copy(couponGroup.matrixWorld).invert();
        _hitP0.copy(prevWorld).applyMatrix4(_hitInvMat);
        _hitP1.copy(currWorld).applyMatrix4(_hitInvMat);
        const t = intersectSegmentAABB(
          _hitP0,
          _hitP1,
          -couponW * 0.5 - pad,
          -couponH * 0.5 - pad,
          -0.1 - pad,
          couponW * 0.5 + pad,
          couponH * 0.5 + 0.14 + pad,
          0.1 + pad,
          _hitLocal
        );
        if (t >= 0 && t < bestT) {
          bestT = t;
          bestTarget = 'coupon';
          _bestHitWorld.copy(_hitLocal).applyMatrix4(couponGroup.matrixWorld);
        }
      }

      // 2. Gift Chest Body (boxAssembly) local AABB
      const bScale = Math.max(0.15, currentFitScale * boxAssembly.scale.x);
      const bPad = radius / bScale;
      _hitInvMat.copy(boxAssembly.matrixWorld).invert();
      _hitP0.copy(prevWorld).applyMatrix4(_hitInvMat);
      _hitP1.copy(currWorld).applyMatrix4(_hitInvMat);
      const tBox = intersectSegmentAABB(
        _hitP0,
        _hitP1,
        -boxW * 0.5 - 0.04 - bPad,
        -boxH * 0.5 - bPad,
        -boxD * 0.5 - 0.04 - bPad,
        boxW * 0.5 + 0.04 + bPad,
        boxH * 0.5 + 0.04 + bPad,
        boxD * 0.5 + 0.04 + bPad,
        _hitLocal
      );
      if (tBox >= 0 && tBox < bestT) {
        bestT = tBox;
        bestTarget = 'box';
        _bestHitWorld.copy(_hitLocal).applyMatrix4(boxAssembly.matrixWorld);
      }

      // 3. Gift Chest Lid + Bow (lidOffsetGroup) local AABB
      _hitInvMat.copy(lidOffsetGroup.matrixWorld).invert();
      _hitP0.copy(prevWorld).applyMatrix4(_hitInvMat);
      _hitP1.copy(currWorld).applyMatrix4(_hitInvMat);
      const tLid = intersectSegmentAABB(
        _hitP0,
        _hitP1,
        -lidW * 0.5 - bPad,
        -lidH * 0.5 - bPad,
        -lidD * 0.5 - bPad,
        lidW * 0.5 + bPad,
        lidH * 0.5 + 0.24 + bPad,
        lidD * 0.5 + bPad,
        _hitLocal
      );
      if (tLid >= 0 && tLid < bestT) {
        bestT = tLid;
        bestTarget = 'box';
        _bestHitWorld.copy(_hitLocal).applyMatrix4(lidOffsetGroup.matrixWorld);
      }

      if (!bestTarget) return null;
      return {
        target: bestTarget,
        hitPoint: _bestHitWorld.clone(),
      };
    },
    open: (slice: WheelSlice, wheelOrigin?: THREE.Vector3, worldSpace = false) => {
      if (currentCouponTex) {
        currentCouponTex.dispose();
        currentCouponTex = null;
      }
      currentCouponTex = createGoldenCouponTexture(slice, maxAnisotropy);
      couponFaceMat.map = currentCouponTex;
      couponFaceMat.emissiveMap = currentCouponTex;
      couponFaceMat.needsUpdate = true;

      worldSpaceMode = worldSpace;
      followYaw = 0;
      followPitch = 0;
      if (worldSpace) {
        // Seated in world space in front of the Roleta, raised near wheel-center height
        root.position.set(0, 2.72, 3.85);
        root.rotation.set(0, 0, 0);
        if (wheelOrigin) {
          launchOrigin.set(
            wheelOrigin.x - root.position.x,
            wheelOrigin.y - root.position.y,
            wheelOrigin.z - root.position.z
          );
        } else {
          launchOrigin.set(0, 0.8, -3.32);
        }
      } else {
        // Centered in camera space for outside-dome presentation
        root.position.set(0, -0.05, -4.45);
        root.rotation.set(0, 0, 0);
        if (wheelOrigin) {
          const relZ = THREE.MathUtils.clamp(wheelOrigin.z - root.position.z, -7.5, -1.6);
          const relX = THREE.MathUtils.clamp(wheelOrigin.x - root.position.x, -3.4, 3.4);
          const relY = THREE.MathUtils.clamp(wheelOrigin.y - root.position.y, -1.8, 2.2);
          launchOrigin.set(relX, relY, relZ);
        } else {
          launchOrigin.set(0, 0.3, -3.5);
        }
      }

      state = 'opening';
      stateTime = 0;
      burstTriggered = false;
      root.visible = true;
      couponGroup.visible = false;

      boxAssembly.position.copy(launchOrigin);
      boxAssembly.scale.setScalar(0.14);
      boxAssembly.rotation.set(0.28, -Math.PI * 1.5, 0.22);
      lidPivot.rotation.set(0, 0, 0);
      lidPivot.position.set(0, hingePivotY, hingePivotZ);
      boxCoreGlow.scale.setScalar(0.75);
      revealKeyLight.intensity = 1.4;
    },
    close: () => {
      if (state === 'hidden' || state === 'closing') return;
      state = 'closing';
      stateTime = 0;
    },
    update: (
      dt: number,
      elapsed: number,
      aspect: number,
      pointerX: number,
      pointerY: number,
      viewerLocalPos?: THREE.Vector3
    ) => {
      if (state === 'hidden') return;

      stateTime += dt;
      currentFitScale = worldSpaceMode
        ? 1.56
        : Math.min(1.04, Math.max(0.58, aspect * 1.18));
      stageGroup.scale.setScalar(currentFitScale);

      if (worldSpaceMode && viewerLocalPos) {
        const couponWorldX = root.position.x + couponGroup.position.x * currentFitScale;
        const couponWorldY = root.position.y + couponGroup.position.y * currentFitScale;
        const couponWorldZ = root.position.z + couponGroup.position.z * currentFitScale;
        const dx = viewerLocalPos.x - couponWorldX;
        const dy = viewerLocalPos.y - couponWorldY;
        const dz = viewerLocalPos.z - couponWorldZ;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist > 0.05) {
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - followYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const trackBlend = 1 - Math.exp(-8.5 * Math.min(dt, 0.1));
          followYaw += diff * trackBlend;

          const targetPitch = THREE.MathUtils.clamp(
            -Math.atan2(dy, Math.max(0.6, horizDist)) * 0.55,
            -0.32,
            0.22
          );
          followPitch = THREE.MathUtils.damp(followPitch, targetPitch, 8.5, dt);
        }
      }

      if (state === 'closing') {
        const p = Math.min(1, stateTime / 0.24);
        const fade = 1 - easeOutCubic(p);
        stageGroup.scale.setScalar(currentFitScale * Math.max(0.01, fade));
        sparkMat.opacity = fade;
        couponHaloMat.opacity = 0.45 * fade;
        revealKeyLight.intensity = 1.4 * fade;

        if (p >= 1) {
          state = 'hidden';
          root.visible = false;
          couponGroup.visible = false;
        }
        return;
      }

      if (stateTime < APPEAR_END) {
        // Stage 1: Gift box launches from the Roleta hub on a sweeping spiral arc + cushioned stretch
        const p = stateTime / APPEAR_END;
        const flyEase = easeOutCubic(p);
        const popScale = easeOutBack(Math.min(1, p * 1.12));
        const invFit = 1 / Math.max(0.55, currentFitScale);

        const startX = launchOrigin.x * invFit;
        const startY = launchOrigin.y * invFit;
        const startZ = launchOrigin.z * invFit;
        const arcLift = Math.sin(p * Math.PI) * 0.74;
        const spiralSide = Math.sin(p * Math.PI) * 0.22;

        // Subtle mid-flight stretch transitioning into a soft cushioned landing squish
        const flightStretch = Math.sin(p * Math.PI * 0.85) * 0.08;
        const landSquish = p > 0.8 ? Math.sin(((p - 0.8) / 0.2) * Math.PI) * 0.11 : 0;
        const baseS = THREE.MathUtils.lerp(0.14, 0.96, popScale);
        const sxz = baseS * (1 - flightStretch * 0.45 + landSquish);
        const sy = baseS * (1 + flightStretch - landSquish * 1.15);

        boxAssembly.position.set(
          THREE.MathUtils.lerp(startX, 0, flyEase) + spiralSide,
          THREE.MathUtils.lerp(startY, -0.22, flyEase) + arcLift - landSquish * 0.18,
          THREE.MathUtils.lerp(startZ, 0, flyEase)
        );
        boxAssembly.scale.set(sxz, sy, sxz);
        boxAssembly.rotation.set(
          THREE.MathUtils.lerp(0.36, 0.18, flyEase) - Math.sin(p * Math.PI) * 0.14,
          THREE.MathUtils.lerp(-Math.PI * 2.1, 0.16, flyEase),
          THREE.MathUtils.lerp(0.26, 0, flyEase) - Math.sin(p * Math.PI) * 0.18
        );
        lidPivot.rotation.x = 0;

        boxCoreGlowMat.opacity = 0;
        couponHaloMat.opacity = 0;
        sparkMat.opacity = 0.55 * p;
      } else if (stateTime < SHAKE_END) {
        // Stage 2: Building golden pressure, two eager lid peek-hops, and anticipatory squash
        const p = (stateTime - APPEAR_END) / (SHAKE_END - APPEAR_END);
        const rattle = Math.sin(p * Math.PI * 8) * (0.04 + p * 0.055);
        const peekHops = Math.abs(Math.sin(p * Math.PI * 2.15));
        const anticipate = p > 0.72 ? THREE.MathUtils.smoothstep(p, 0.72, 1.0) : 0;
        const squish = Math.sin(p * Math.PI * 4.3) * 0.036 + anticipate * 0.095;

        boxAssembly.scale.set(
          0.96 + squish,
          0.96 - squish * 1.1,
          0.96 + squish
        );
        boxAssembly.position.set(
          Math.sin(p * Math.PI * 4) * 0.018,
          -0.22 + peekHops * 0.075 * (1 - anticipate * 0.85) - anticipate * 0.05,
          0
        );
        boxAssembly.rotation.set(
          0.18 + anticipate * 0.08,
          0.16 + rattle * 0.85,
          rattle
        );

        // Lid hops slightly twice as golden light peeks out from inside
        lidPivot.rotation.x = -peekHops * (0.14 + p * 0.16) - anticipate * 0.08;
        boxCoreGlowMat.opacity = (0.28 + 0.58 * p) * (0.55 + peekHops * 0.45);
        boxCoreGlow.scale.setScalar(0.85 + p * 0.35);
        sparkMat.opacity = 0.6 + 0.35 * p;
        revealKeyLight.intensity = 1.45 + p * 0.55;
      } else {
        // Stage 3: Grand lid burst, spiral golden coupon ascent, and buoyant floating levitation
        if (!burstTriggered) {
          burstTriggered = true;
          onLidBurst?.();
        }

        const openElapsed = stateTime - SHAKE_END;
        const riseDur = RISE_END - SHAKE_END;
        const riseP = Math.min(1, openElapsed / riseDur);
        const settleP = easeOutCubic(riseP);
        const floatBlend = easeOutCubic(Math.min(1, openElapsed / 0.92));

        // Crisp initial burst recoil + elastic lid spring bounce
        const burstRecoil =
          openElapsed < 0.32 ? Math.sin((openElapsed / 0.32) * Math.PI) * 0.09 : 0;
        const lidOpenP = Math.min(1, openElapsed / 0.44);
        const lidSpring = easeOutBack(lidOpenP);
        const lidSettleOsc =
          Math.exp(-openElapsed * 4.5) * Math.sin(openElapsed * 15) * 0.12;

        // Multi-harmonic levitation for the gift chest
        const boxFloatY =
          (Math.sin(elapsed * 1.45) * 0.082 + Math.sin(elapsed * 0.72) * 0.03) * floatBlend;
        const boxFloatX = Math.sin(elapsed * 0.85) * 0.042 * floatBlend;
        const boxFloatZ = Math.cos(elapsed * 0.65) * 0.028 * floatBlend;
        const boxRoll = Math.sin(elapsed * 1.15) * 0.052 * floatBlend;
        const boxPitch = Math.cos(elapsed * 1.45 - 0.5) * 0.052 * floatBlend;
        const boxYawSway = Math.sin(elapsed * 0.78) * 0.095 * floatBlend;

        const boxScale = THREE.MathUtils.lerp(0.96, 0.68, settleP);
        boxAssembly.scale.set(
          boxScale * (1 + burstRecoil * 0.85),
          boxScale * (1 - burstRecoil),
          boxScale * (1 + burstRecoil * 0.85)
        );
        boxAssembly.position.set(
          boxFloatX,
          THREE.MathUtils.lerp(-0.22, -0.78, settleP) + boxFloatY - burstRecoil * 0.25,
          THREE.MathUtils.lerp(0, -0.32, settleP) + boxFloatZ
        );
        boxAssembly.rotation.set(
          THREE.MathUtils.lerp(0.26, 0.3, settleP) + boxPitch,
          0.16 + boxYawSway,
          boxRoll
        );

        // Lid opens cleanly around fixed rear brass hinges & gently flutters with chest buoyancy
        const lidFloatFlutter = Math.sin(elapsed * 1.45 - 0.85) * 0.065 * floatBlend;
        lidPivot.rotation.x =
          THREE.MathUtils.lerp(-0.18, -1.76, lidSpring) + lidSettleOsc + lidFloatFlutter;
        lidPivot.position.set(0, hingePivotY, hingePivotZ);

        const burstFlash =
          openElapsed < 0.48 ? Math.sin((openElapsed / 0.48) * Math.PI) * 0.55 : 0;
        boxCoreGlowMat.opacity = Math.min(
          1,
          0.7 + Math.sin(elapsed * 4.4) * 0.14 + burstFlash * 0.35
        );
        boxCoreGlow.scale.setScalar(1.0 + burstFlash * 0.65 + Math.sin(elapsed * 2.6) * 0.06);
        boxCoreGlow.rotation.z = elapsed * 0.55;

        // Golden ticket rises on an ascending spiral arc with elastic unfurl & counter-phase float
        couponGroup.visible = true;
        const couponMaxScale = worldSpaceMode ? 0.8 : 1.0;
        const cUnfurl = easeOutBack(Math.min(1, openElapsed / 0.58));
        const cScale = Math.max(0.06, cUnfurl * couponMaxScale);
        couponGroup.scale.setScalar(cScale);

        const targetRiseY = worldSpaceMode ? 0.44 : 0.32;
        const targetRiseZ = worldSpaceMode ? 0.36 : 0.44;
        const spiralEnv = Math.sin(riseP * Math.PI);
        const riseSpiralX = Math.sin(riseP * Math.PI * 2.2) * 0.18 * spiralEnv;
        const riseSpiralZ = Math.cos(riseP * Math.PI * 2.2) * 0.1 * spiralEnv;
        const riseY = THREE.MathUtils.lerp(-0.56, targetRiseY, easeOutBack(riseP));
        const riseZ = THREE.MathUtils.lerp(-0.22, targetRiseZ, settleP) + riseSpiralZ;

        // Distinct buoyant floating motion (counter-phase to the chest for weightless separation)
        const couponFloatY =
          (Math.sin(elapsed * 1.85 + 0.9) * 0.105 + Math.cos(elapsed * 0.95) * 0.03) *
          floatBlend;
        const couponFloatX = Math.sin(elapsed * 1.05 + 0.4) * 0.058 * floatBlend;
        const couponFloatZ = Math.cos(elapsed * 1.25) * 0.034 * floatBlend;

        couponGroup.position.set(
          riseSpiralX + couponFloatX,
          riseY + couponFloatY,
          riseZ + couponFloatZ
        );

        const spinTurn = Math.pow(1 - settleP, 1.35) * Math.PI * 2;
        const aimTiltY = worldSpaceMode
          ? followYaw
          : THREE.MathUtils.clamp(pointerX * 0.14, -0.16, 0.16);
        const aimTiltX = worldSpaceMode
          ? followPitch
          : THREE.MathUtils.clamp(-pointerY * 0.1, -0.12, 0.12);
        const floatTiltY = Math.sin(elapsed * 0.95) * 0.062 * floatBlend;
        const floatTiltX = Math.cos(elapsed * 1.55) * 0.038 * floatBlend;
        const floatRollZ = Math.sin(elapsed * 1.35) * 0.048 * floatBlend;
        const emergePitch = (1 - settleP) * -0.28;

        couponGroup.rotation.set(
          aimTiltX + floatTiltX + emergePitch,
          spinTurn + aimTiltY + floatTiltY,
          floatRollZ
        );

        const energyFade = easeOutCubic(Math.min(1, openElapsed / 0.42));
        if (worldSpaceMode) {
          couponHalo.position.set(
            couponGroup.position.x - Math.sin(followYaw) * 0.22,
            couponGroup.position.y,
            couponGroup.position.z - Math.cos(followYaw) * 0.22
          );
          couponHalo.rotation.set(0, followYaw, 0);
        } else {
          couponHalo.position.set(
            couponGroup.position.x,
            couponGroup.position.y,
            couponGroup.position.z - 0.62
          );
          couponHalo.rotation.set(0, 0, 0);
        }
        couponHalo.scale.setScalar((0.95 + Math.sin(elapsed * 3.0) * 0.07) * couponMaxScale);
        couponHaloMat.opacity = (0.44 + burstFlash * 0.18) * energyFade;

        sparkMat.opacity = 0.92 * energyFade;
        revealKeyLight.intensity = 1.4 + 0.6 * energyFade + burstFlash * 0.65;
      }

      // Swirling warm festive sparks rising from inside the floating gift chest
      const sparkAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const openTime = Math.max(0, stateTime - SHAKE_END);
      const burstExpand = easeOutCubic(Math.min(1, openTime / 0.6));
      for (let i = 0; i < SPARK_COUNT; i++) {
        if (stateTime < SHAKE_END) {
          const p = stateTime / SHAKE_END;
          const ang = sparkPhases[i] + elapsed * 3.8;
          const r = 0.24 + (1 - p) * 0.28;
          sparkAttr.setXYZ(
            i,
            boxAssembly.position.x + Math.cos(ang) * r,
            boxAssembly.position.y + Math.sin(ang * 1.3) * 0.26,
            boxAssembly.position.z + Math.sin(ang) * r
          );
        } else {
          const ph = sparkPhases[i] + elapsed * sparkSpeeds[i];
          const rad = sparkRadii[i] * (0.35 + 0.72 * burstExpand);
          const yCycle = (openTime * 0.55 * sparkSpeeds[i] + i / SPARK_COUNT) % 1.0;
          const sy = boxAssembly.position.y + 0.14 + yCycle * 1.88;
          const sx = boxAssembly.position.x + Math.cos(ph) * rad * (0.62 + yCycle * 0.45);
          const sz = boxAssembly.position.z + Math.sin(ph) * 0.42 + 0.36;
          sparkAttr.setXYZ(i, sx, sy, sz);
        }
      }
      sparkAttr.needsUpdate = true;
    },
    dispose: () => {
      if (currentCouponTex) {
        currentCouponTex.dispose();
        currentCouponTex = null;
      }
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}
