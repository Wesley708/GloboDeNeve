import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SharedSceneMaterials } from './roletaCharacters';
import {
  createAlpineStoneTexture,
  createCobblePathTexture,
  createRoofShingleTexture,
  createSignpostTexture,
  createWoodTexture,
} from './roletaTextures';

export function createStreetLamp(
  mats: SharedSceneMaterials,
  withPointLight = false
): THREE.Group {
  const group = new THREE.Group();

  // Heavy fluted cast-iron pedestal base & stepped plinth
  const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.18, 32), mats.castIron);
  basePlinth.position.y = 0.09;
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  group.add(basePlinth);

  // High-poly fluted cast-iron lamp post shaft ending in a flared lantern pedestal capital
  const postProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.21, 0.18),
    new THREE.Vector2(0.14, 0.42),
    new THREE.Vector2(0.095, 2.66),
    new THREE.Vector2(0.15, 2.76),
    new THREE.Vector2(0.18, 2.86),
    new THREE.Vector2(0.14, 2.92),
    new THREE.Vector2(0.0, 2.92),
  ];
  const post = new THREE.Mesh(new THREE.LatheGeometry(postProfile, 36), mats.castIron);
  post.position.y = 0.18;
  post.castShadow = true;
  post.receiveShadow = true;
  group.add(post);

  // Ornate brass collar ring midway up the post
  const midCollar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 14, 28), mats.brass);
  midCollar.rotation.x = Math.PI / 2;
  midCollar.position.y = 1.45;
  group.add(midCollar);

  // Brass post-top mounting collar & flared cast-iron lantern cradle directly atop the post
  const topCollar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 14, 28), mats.brass);
  topCollar.rotation.x = Math.PI / 2;
  topCollar.position.y = 3.09;
  group.add(topCollar);

  const lanternPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.13, 0.08, 8),
    mats.castIron
  );
  lanternPedestal.position.y = 3.13;
  lanternPedestal.castShadow = true;
  group.add(lanternPedestal);

  // Upright octagonal Victorian lantern head mounted squarely ON TOP of the post
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0, 3.16, 0);
  group.add(lanternGroup);

  // Lantern glass chamber
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.18, 0.48, 8), mats.lampGlass);
  glass.position.y = 0.24;
  lanternGroup.add(glass);

  // Brass base & top bezel frames + 8 corner ribs on glass chamber
  const bottomFrame = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.015, 10, 8), mats.brass);
  bottomFrame.rotation.x = Math.PI / 2;
  bottomFrame.position.y = 0.01;
  lanternGroup.add(bottomFrame);

  const topFrame = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.016, 10, 8), mats.brass);
  topFrame.rotation.x = Math.PI / 2;
  topFrame.position.y = 0.47;
  lanternGroup.add(topFrame);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 8), mats.brass);
    rib.position.set(Math.cos(ang) * 0.215, 0.24, Math.sin(ang) * 0.215);
    lanternGroup.add(rib);
  }

  // Roof cap & crown finial
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.25, 8), mats.castIron);
  cap.position.y = 0.6;
  cap.castShadow = true;
  lanternGroup.add(cap);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 18, 14), mats.brass);
  finial.position.y = 0.77;
  lanternGroup.add(finial);

  // Natural snow pile accumulated smoothly on top of lantern cap
  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.14, 16), mats.snow);
  snowCap.position.y = 0.67;
  lanternGroup.add(snowCap);

  // Small festive pine sprig tucked under the snow cap
  const lampSprig = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mats.pineGreen);
  lampSprig.scale.set(1.3, 0.5, 0.8);
  lampSprig.position.set(0.18, 0.56, 0);
  lampSprig.rotation.z = 0.35;
  lanternGroup.add(lampSprig);

  // Glowing warm bulb inside glass chamber
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
  );
  bulb.position.y = 0.24;
  lanternGroup.add(bulb);

  if (withPointLight) {
    const warmLight = new THREE.PointLight(0xffb454, 4.5, 10.5, 2);
    warmLight.position.set(0, 3.4, 0);
    group.add(warmLight);
  }

  return group;
}

export function createSantaSleigh(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  for (const side of [-0.62, 0.62]) {
    const runnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side, 0.12, -1.05),
      new THREE.Vector3(side, 0.08, -0.3),
      new THREE.Vector3(side, 0.08, 0.55),
      new THREE.Vector3(side, 0.28, 1.05),
      new THREE.Vector3(side, 0.52, 1.12),
    ]);
    const runner = new THREE.Mesh(
      new THREE.TubeGeometry(runnerCurve, 48, 0.042, 16, false),
      mats.brass
    );
    runner.castShadow = true;
    group.add(runner);

    for (const sz of [-0.65, 0.4]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 16), mats.brass);
      strut.position.set(side, 0.24, sz);
      group.add(strut);
    }
  }

  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.95, 0);
  hullShape.lineTo(0.85, 0);
  hullShape.quadraticCurveTo(1.02, 0.35, 0.72, 0.58);
  hullShape.quadraticCurveTo(0.25, 0.42, -0.15, 0.44);
  hullShape.quadraticCurveTo(-0.68, 0.52, -0.95, 0.88);
  hullShape.quadraticCurveTo(-1.08, 0.45, -0.95, 0);

  const sideGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.08,
    curveSegments: 24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 4,
  });
  sideGeo.rotateY(Math.PI / 2);

  for (const side of [-0.56, 0.48]) {
    const hull = new THREE.Mesh(sideGeo, mats.festiveRed);
    hull.position.set(side, 0.36, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);
  }

  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.75), mats.walnut);
  floor.position.set(0, 0.39, -0.05);
  floor.castShadow = true;
  group.add(floor);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.48), mats.walnut);
  seat.position.set(0, 0.52, 0.25);
  group.add(seat);

  return group;
}

export function createNorthPoleSignpost(
  mats: SharedSceneMaterials,
  maxAnisotropy: number
): { group: THREE.Group; textures: THREE.CanvasTexture[] } {
  const group = new THREE.Group();
  const textures: THREE.CanvasTexture[] = [];

  // Heavy stepped rustic wooden base embedded in snow mound
  const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.22, 24), mats.walnut);
  basePlinth.position.y = 0.11;
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  group.add(basePlinth);

  const baseSnowMound = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 16), mats.snow);
  baseSnowMound.scale.set(1.15, 0.42, 1.15);
  baseSnowMound.position.set(0, 0.1, 0);
  group.add(baseSnowMound);

  // Main rugged cedar post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 2.75, 24), mats.walnut);
  post.position.y = 1.375;
  post.castShadow = true;
  group.add(post);

  // Ornate forged iron collar bracket below the bottom sign
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.022, 12, 24), mats.castIron);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.16;
  group.add(collar);

  // Multiple directional arrow signage planks nailed cleanly onto the FRONT of the post
  const signs: Array<{ text: string; y: number; rotY: number; arrow: 'left' | 'right' | 'none' }> = [
    { text: 'Polo Norte', y: 2.32, rotY: 0.38, arrow: 'right' },
    { text: 'Oficina do Papai Noel', y: 1.88, rotY: -0.52, arrow: 'left' },
    { text: 'Fábrica de Brinquedos', y: 1.44, rotY: 0.22, arrow: 'right' },
  ];

  const signPivots: THREE.Group[] = [];
  for (const s of signs) {
    const signPivot = new THREE.Group();
    signPivot.position.y = s.y;
    signPivot.rotation.y = s.rotY;
    group.add(signPivot);
    signPivots.push(signPivot);

    // Forged iron strap band & wooden mounting cleat connecting the plank flush to the post
    const mountBand = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.015, 10, 24), mats.castIron);
    mountBand.rotation.x = Math.PI / 2;
    signPivot.add(mountBand);

    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.06), mats.walnut);
    cleat.position.set(0, 0, 0.095);
    signPivot.add(cleat);

    const tex = createSignpostTexture(s.text, maxAnisotropy, s.arrow);
    textures.push(tex);
    const frontMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.36, 0.06), [
      mats.walnut,
      mats.walnut,
      mats.walnut,
      mats.walnut,
      frontMat,
      frontMat,
    ]);
    // Offset forward (+Z) past the post radius (~0.105m) so the post never pokes through the plank
    plank.position.set(0, 0, 0.145);
    plank.castShadow = true;
    signPivot.add(plank);

    // Two small cast-iron nail heads on the top & bottom borders of the plank
    for (const ny of [-0.14, 0.14]) {
      const nail = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), mats.castIron);
      nail.scale.set(1, 1, 0.5);
      nail.position.set(0, ny, 0.176);
      signPivot.add(nail);
    }
  }

  // Snowy pine bough resting on top of the top sign & brass bell hanging under its outer edge
  const topPivot = signPivots[0];
  const branchGroup = new THREE.Group();
  branchGroup.position.set(0.32, 0.19, 0.145);
  branchGroup.rotation.set(0, 0, -0.08);
  topPivot.add(branchGroup);

  for (let k = 0; k < 3; k++) {
    const pNeedle = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), mats.pineGreen);
    pNeedle.scale.set(1.4, 0.6, 0.8);
    pNeedle.position.set(k * 0.11, -k * 0.02, 0);
    branchGroup.add(pNeedle);
  }
  const pSnow = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), mats.snow);
  pSnow.scale.set(1.3, 0.55, 0.8);
  pSnow.position.set(0.11, 0.03, 0);
  branchGroup.add(pSnow);

  const signBell = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 14), mats.brass);
  signBell.position.set(0.42, -0.21, 0.145);
  topPivot.add(signBell);

  // Snowy cap finial on top of post
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), mats.snow);
  finial.position.y = 2.82;
  group.add(finial);

  return { group, textures };
}

export function createSnowFence(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  for (const px of [-1.1, 0, 1.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.92, 20), mats.walnut);
    post.position.set(px, 0.46, 0);
    post.castShadow = true;
    group.add(post);

    const snowTop = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), mats.snow);
    snowTop.scale.set(1.1, 0.6, 1.1);
    snowTop.position.set(px, 0.94, 0);
    group.add(snowTop);
  }

  for (const ry of [0.34, 0.68]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.09, 0.05), mats.walnut);
    rail.position.y = ry;
    rail.castShadow = true;
    group.add(rail);
  }

  return group;
}

export function createSnowBoulder(mats: SharedSceneMaterials, radius = 0.7): THREE.Group {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 2), mats.castIron);
  rock.scale.set(1.25, 0.68, 1.05);
  rock.position.y = radius * 0.36;
  rock.castShadow = true;
  rock.receiveShadow = true;
  group.add(rock);

  const snow = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.92, 2), mats.snow);
  snow.scale.set(1.22, 0.42, 1.02);
  snow.position.y = radius * 0.56;
  snow.receiveShadow = true;
  group.add(snow);
  return group;
}

export type VillageHouseVariant =
  | 'workshop'
  | 'bakery'
  | 'chalet'
  | 'postoffice'
  | 'sweetshop'
  | 'inn'
  | 'woodhouse';

export function createWorkshopCabin(
  mats: SharedSceneMaterials,
  withPointLight = false,
  smokeTex?: THREE.Texture,
  variant: VillageHouseVariant = 'workshop',
  options?: {
    puffCount?: number;
    isLow?: boolean;
    sharedStoneTex?: THREE.Texture;
  }
): {
  group: THREE.Group;
  ridgeY: number;
  updateSmoke: (elapsedSeconds: number) => void;
  dispose: () => void;
} {
  const isLow = options?.isLow ?? false;
  const group = new THREE.Group();
  const roofSlopes: THREE.Mesh[] = [];

  const variantCfg = {
    workshop: {
      woodBase: '#7f4622',
      woodGrain: '#4c250e',
      shinglePalette: undefined,
      shutterColor: null as number | null,
      wingSide: -1 as -1 | 1,
      dormerSide: 1 as -1 | 0 | 1,
      chimSide: 1 as -1 | 1,
      gablePeakH: 1.82,
      hasBalcony: false,
      hasCupola: false,
      hasMailbox: false,
      candyPorchCols: false,
      smokePhaseOffset: 0,
    },
    bakery: {
      woodBase: '#9c5a2b',
      woodGrain: '#5f3110',
      shinglePalette: {
        bg: '#163c2a',
        shingles: ['#1d4f36', '#15402b', '#235c40', '#133524'],
        stroke: 'rgba(6, 20, 12, 0.45)',
      },
      shutterColor: 0x166534,
      wingSide: 1 as -1 | 1,
      dormerSide: -1 as -1 | 0 | 1,
      chimSide: -1 as -1 | 1,
      gablePeakH: 1.76,
      hasBalcony: false,
      hasCupola: false,
      hasMailbox: false,
      candyPorchCols: true,
      smokePhaseOffset: 0.28,
    },
    chalet: {
      woodBase: '#5d3b24',
      woodGrain: '#331c0d',
      shinglePalette: {
        bg: '#223042',
        shingles: ['#2a3b52', '#233246', '#324661', '#1d293a'],
        stroke: 'rgba(8, 12, 20, 0.48)',
      },
      shutterColor: 0xd99b26,
      wingSide: 1 as -1 | 1,
      dormerSide: 0 as -1 | 0 | 1,
      chimSide: -1 as -1 | 1,
      gablePeakH: 2.16,
      hasBalcony: true,
      hasCupola: false,
      hasMailbox: false,
      candyPorchCols: false,
      smokePhaseOffset: 0.56,
    },
    postoffice: {
      woodBase: '#8f2924',
      woodGrain: '#541411',
      shinglePalette: {
        bg: '#472c18',
        shingles: ['#573720', '#4a2e1a', '#633f25', '#3d2514'],
        stroke: 'rgba(20, 10, 4, 0.45)',
      },
      shutterColor: 0x166534,
      wingSide: 1 as -1 | 1,
      dormerSide: -1 as -1 | 0 | 1,
      chimSide: 1 as -1 | 1,
      gablePeakH: 1.82,
      hasBalcony: false,
      hasCupola: true,
      hasMailbox: true,
      candyPorchCols: false,
      smokePhaseOffset: 0.79,
    },
    sweetshop: {
      woodBase: '#b8824d',
      woodGrain: '#784e26',
      shinglePalette: {
        bg: '#4a1b2d',
        shingles: ['#5e2339', '#49192a', '#6d2a43', '#3b1322'],
        stroke: 'rgba(18, 5, 10, 0.45)',
      },
      shutterColor: 0xd99b26,
      wingSide: -1 as -1 | 1,
      dormerSide: 1 as -1 | 0 | 1,
      chimSide: -1 as -1 | 1,
      gablePeakH: 1.78,
      hasBalcony: false,
      hasCupola: false,
      hasMailbox: true,
      candyPorchCols: true,
      smokePhaseOffset: 0.14,
    },
    inn: {
      woodBase: '#6b4226',
      woodGrain: '#3c210e',
      shinglePalette: {
        bg: '#1c3838',
        shingles: ['#244747', '#1a3535', '#2c5454', '#142929'],
        stroke: 'rgba(6, 16, 16, 0.46)',
      },
      shutterColor: null as number | null,
      wingSide: 1 as -1 | 1,
      dormerSide: 0 as -1 | 0 | 1,
      chimSide: -1 as -1 | 1,
      gablePeakH: 2.12,
      hasBalcony: true,
      hasCupola: true,
      hasMailbox: false,
      candyPorchCols: false,
      smokePhaseOffset: 0.43,
    },
    woodhouse: {
      woodBase: '#996433',
      woodGrain: '#593414',
      shinglePalette: {
        bg: '#2b2d36',
        shingles: ['#363945', '#2c2f3a', '#404452', '#23252e'],
        stroke: 'rgba(10, 12, 16, 0.46)',
      },
      shutterColor: 0x166534,
      wingSide: -1 as -1 | 1,
      dormerSide: -1 as -1 | 0 | 1,
      chimSide: 1 as -1 | 1,
      gablePeakH: 1.88,
      hasBalcony: false,
      hasCupola: false,
      hasMailbox: true,
      candyPorchCols: false,
      smokePhaseOffset: 0.67,
    },
  }[variant];

  // Bespoke warm cottage materials (disposed cleanly with the cabin)
  const ownsStoneTex = !options?.sharedStoneTex;
  const stoneTex = options?.sharedStoneTex ?? createAlpineStoneTexture(isLow ? 2 : 4);
  const cedarTex = createWoodTexture(variantCfg.woodBase, variantCfg.woodGrain, isLow ? 2 : 4);
  const shingleTex = createRoofShingleTexture(isLow ? 2 : 4, variantCfg.shinglePalette);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    map: cedarTex,
    roughness: 0.68,
    metalness: 0.04,
  });
  const shingleMat = new THREE.MeshStandardMaterial({
    map: shingleTex,
    roughness: 0.56,
    metalness: 0.04,
  });
  const customShutterMat =
    variantCfg.shutterColor !== null
      ? new THREE.MeshStandardMaterial({
          color: variantCfg.shutterColor,
          roughness: 0.42,
          metalness: 0.05,
        })
      : null;
  const shutterMat = customShutterMat ?? mats.festiveRed;

  // 1. Warm Alpine Cobblestone Foundation Plinth (extends deep below y=0 so sloped snow never gaps)
  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(5.06, 0.96, 4.06, 3, 0.06),
    stoneMat
  );
  plinth.position.y = -0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Staggered corner & perimeter hearth stones hugging the snow base
  const stonePositions: Array<[number, number, number, number]> = [
    [-2.5, 0.2, 1.98, 0.24],
    [-2.12, 0.18, 2.04, 0.2],
    [2.5, 0.2, 1.98, 0.24],
    [2.12, 0.18, 2.04, 0.2],
    [-2.5, 0.2, -1.98, 0.24],
    [2.5, 0.2, -1.98, 0.24],
    [-2.54, 0.18, 0.65, 0.22],
    [-2.54, 0.18, -0.75, 0.22],
    [2.54, 0.18, 0.55, 0.22],
    [2.54, 0.18, -0.85, 0.22],
  ];
  for (const [sx, sy, sz, sr] of stonePositions) {
    const cobble = new THREE.Mesh(new THREE.DodecahedronGeometry(sr, 1), stoneMat);
    cobble.scale.set(1.15, 0.82, 1.05);
    cobble.position.set(sx, sy, sz);
    cobble.rotation.set(sx * 0.4, sz * 0.6, 0.2);
    cobble.castShadow = true;
    group.add(cobble);
  }

  // 2. Warm Timber Cabin Core + Interlocking Notched Logs + Corner Trim
  const wallH = 2.55;
  const wallBaseY = 0.42;
  const wallCenterY = wallBaseY + wallH * 0.5;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.64, wallH, 3.64), cedarMat);
  walls.position.y = wallCenterY;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Interlocking horizontal logs protruding slightly at the corners
  const logCount = 10;
  for (let i = 0; i < logCount; i++) {
    const ly = wallBaseY + 0.14 + (i / (logCount - 1)) * (wallH - 0.28);
    const fbLen = i % 2 === 0 ? 5.04 : 4.9;
    for (const fz of [-1.83, 1.83]) {
      const logFB = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, fbLen, 12), cedarMat);
      logFB.rotation.z = Math.PI / 2;
      logFB.position.set(0, ly, fz);
      logFB.castShadow = true;
      logFB.receiveShadow = true;
      group.add(logFB);
    }
    const lrLen = i % 2 === 1 ? 4.04 : 3.9;
    for (const lx of [-2.33, 2.33]) {
      const logLR = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, lrLen, 12), cedarMat);
      logLR.rotation.x = Math.PI / 2;
      logLR.position.set(lx, ly, 0);
      logLR.castShadow = true;
      logLR.receiveShadow = true;
      group.add(logLR);
    }
  }

  // Dark walnut vertical corner framing & snow-capped top posts
  for (const cx of [-2.34, 2.34]) {
    for (const cz of [-1.84, 1.84]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.15, wallH + 0.08, 14), mats.bark);
      post.position.set(cx, wallCenterY, cz);
      post.castShadow = true;
      group.add(post);
    }
  }

  // 2B. Asymmetric Side Annex Wing (left or right side depending on variant)
  const wSide = variantCfg.wingSide;
  const wingPlinth = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.88, 2.18, 2, 0.05), stoneMat);
  wingPlinth.position.set(wSide * 2.82, -0.06, 0.05);
  wingPlinth.castShadow = true;
  wingPlinth.receiveShadow = true;
  group.add(wingPlinth);

  const wingWall = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.56, 1.98), cedarMat);
  wingWall.position.set(wSide * 2.82, 1.16, 0.05);
  wingWall.castShadow = true;
  wingWall.receiveShadow = true;
  group.add(wingWall);

  const wingRoof = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.12, 2.34, 2, 0.03), shingleMat);
  wingRoof.position.set(wSide * 2.86, 2.14, 0.05);
  wingRoof.rotation.z = -wSide * 0.42;
  wingRoof.castShadow = true;
  group.add(wingRoof);

  const wingSnow = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.14, 2.4, 3, 0.05), mats.snow);
  wingSnow.position.set(wSide * 2.88, 2.24, 0.05);
  wingSnow.rotation.z = -wSide * 0.42;
  wingSnow.receiveShadow = true;
  group.add(wingSnow);

  // 3. Tall Cream Gable Loft + Exposed Tudor Timber Trusses
  const gableBaseY = wallBaseY + wallH; // 2.97
  const gablePeakH = variantCfg.gablePeakH;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.38, 0);
  gableShape.lineTo(2.38, 0);
  gableShape.lineTo(0, gablePeakH);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 3.66,
    bevelEnabled: false,
  });
  gableGeo.translate(0, gableBaseY, -1.83);
  const gable = new THREE.Mesh(gableGeo, mats.reindeerCream);
  gable.castShadow = true;
  gable.receiveShadow = true;
  group.add(gable);

  const upperTieRelY = gablePeakH * 0.51;
  const upperTieSpan = 2.34;
  const kingPostH = gablePeakH * 0.49;
  const braceAngle = Math.atan2(gablePeakH, 2.38);

  for (const gz of [1.85, -1.85]) {
    const collarBeam = new THREE.Mesh(new THREE.BoxGeometry(4.82, 0.14, 0.11), mats.bark);
    collarBeam.position.set(0, gableBaseY + 0.04, gz);
    group.add(collarBeam);

    const upperTie = new THREE.Mesh(new THREE.BoxGeometry(upperTieSpan, 0.11, 0.09), mats.bark);
    upperTie.position.set(0, gableBaseY + upperTieRelY, gz);
    group.add(upperTie);

    const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, kingPostH, 0.09), mats.bark);
    kingPost.position.set(0, gableBaseY + upperTieRelY + kingPostH * 0.5, gz);
    group.add(kingPost);

    for (const side of [-1, 1]) {
      const braceLen = Math.hypot(1.16, upperTieRelY);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(braceLen * 0.88, 0.095, 0.08), mats.bark);
      brace.position.set(side * 1.16, gableBaseY + upperTieRelY * 0.5, gz);
      brace.rotation.z = side * (braceAngle * 0.94);
      group.add(brace);
    }
  }

  // 4. Steep Overhanging Scalloped Shingle Roof + Thick Snow + Rafter Tails + Finials
  const roofAngle = Math.atan2(gablePeakH, 2.38);
  const eaveDrop = 0.18 * (gablePeakH / 2.38);
  const roofHalfSpan = Math.hypot(2.56, gablePeakH + eaveDrop) + 0.06;
  const roofCenterY = gableBaseY + (gablePeakH - eaveDrop) * 0.5 + 0.06;
  const roofDepth = 4.64;

  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(
      new RoundedBoxGeometry(roofHalfSpan, 0.16, roofDepth, 2, 0.03),
      shingleMat
    );
    slope.position.set(side * 1.28, roofCenterY, 0);
    slope.rotation.z = -side * roofAngle;
    slope.castShadow = true;
    slope.receiveShadow = true;
    roofSlopes.push(slope);
    group.add(slope);

    const snowRoof = new THREE.Mesh(
      new RoundedBoxGeometry(roofHalfSpan + 0.08, 0.2, roofDepth + 0.1, 3, 0.06),
      mats.snow
    );
    snowRoof.position.set(side * 1.32, roofCenterY + 0.15, 0);
    snowRoof.rotation.z = -side * roofAngle;
    snowRoof.castShadow = true;
    snowRoof.receiveShadow = true;
    group.add(snowRoof);

    // Front & back carved dark timber bargeboard fascia
    for (const fz of [2.3, -2.3]) {
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(roofHalfSpan, 0.17, 0.09), mats.walnut);
      fascia.position.set(side * 1.28, roofCenterY - 0.08, fz);
      fascia.rotation.z = -side * roofAngle;
      group.add(fascia);
    }

    // Exposed alpine rafter tails peeking under side eaves
    for (let r = -3; r <= 3; r++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), mats.bark);
      rafter.position.set(side * 2.48, gableBaseY - 0.06, r * 0.65);
      rafter.rotation.z = -side * roofAngle;
      group.add(rafter);
    }
  }

  // Snow ridge beam & carved front/back gable finial spires
  const ridgeSnow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, roofDepth + 0.14, 18),
    mats.snow
  );
  ridgeSnow.rotation.x = Math.PI / 2;
  ridgeSnow.position.set(0, gableBaseY + gablePeakH + 0.09, 0);
  ridgeSnow.castShadow = true;
  group.add(ridgeSnow);

  for (const fz of [2.32, -2.32]) {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 12), mats.brass);
    finial.position.set(0, gableBaseY + gablePeakH + 0.24, fz);
    group.add(finial);
  }

  // Optional Cozy Attic Dormer Window jutting cleanly above the left or right roof slope
  if (variantCfg.dormerSide !== 0) {
    const dSide = variantCfg.dormerSide;
    const dormerY = gableBaseY + gablePeakH * (1 - 1.38 / 2.38);
    const dormer = new THREE.Group();
    dormer.position.set(dSide * 1.38, dormerY, 0.74);
    dormer.rotation.y = (dSide * Math.PI) / 2;
    group.add(dormer);

    const dormerBox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.68, 1.02), mats.reindeerCream);
    dormerBox.castShadow = true;
    dormer.add(dormerBox);

    for (const side of [-1, 1]) {
      const dSlope = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.08, 1.2, 2, 0.02), shingleMat);
      dSlope.position.set(side * 0.26, 0.48, 0.05);
      dSlope.rotation.z = -side * 0.56;
      dormer.add(dSlope);

      const dSnow = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.1, 1.24, 2, 0.03), mats.snow);
      dSnow.position.set(side * 0.27, 0.56, 0.05);
      dSnow.rotation.z = -side * 0.56;
      dormer.add(dSnow);
    }
    const dFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.12), mats.walnut);
    dFrame.position.set(0, 0.0, 0.5);
    dormer.add(dFrame);
    const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.4), mats.lampGlass);
    dGlass.position.set(0, 0.0, 0.566);
    dormer.add(dGlass);
    const dMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.03), mats.walnut);
    dMullionV.position.set(0, 0.0, 0.576);
    dormer.add(dMullionV);
    const dMullionH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.03), mats.walnut);
    dMullionH.position.set(0, 0.0, 0.576);
    dormer.add(dMullionH);
  }

  // Optional Bell Cupola Turret on Roof Ridge (for 'postoffice' variant)
  if (variantCfg.hasCupola) {
    const cupola = new THREE.Group();
    cupola.position.set(0, gableBaseY + gablePeakH - 0.05, 1.05);
    group.add(cupola);

    const cBase = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.34, 0.92, 2, 0.03), mats.reindeerCream);
    cBase.position.y = 0.12;
    cBase.castShadow = true;
    cupola.add(cBase);

    for (const cx of [-0.34, 0.34]) {
      for (const cz of [-0.34, 0.34]) {
        const cPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.56, 8), mats.walnut);
        cPost.position.set(cx, 0.54, cz);
        cupola.add(cPost);
      }
    }

    const cRoof = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.62, 4), shingleMat);
    cRoof.rotation.y = Math.PI / 4;
    cRoof.position.y = 1.12;
    cRoof.castShadow = true;
    cupola.add(cRoof);

    const cSnow = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.58, 4), mats.snow);
    cSnow.rotation.y = Math.PI / 4;
    cSnow.position.y = 1.19;
    cupola.add(cSnow);

    const cSpire = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 10), mats.brass);
    cSpire.position.y = 1.56;
    cupola.add(cSpire);

    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 14), mats.brass);
    bell.position.y = 0.56;
    cupola.add(bell);
    const bellClapper = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mats.brass);
    bellClapper.position.y = 0.44;
    cupola.add(bellClapper);
  }

  // Optional Upper Loft Balcony on Front Gable (for 'chalet' variant)
  if (variantCfg.hasBalcony) {
    const balc = new THREE.Group();
    balc.position.set(0, gableBaseY + 0.06, 2.18);
    group.add(balc);

    const balcDeck = new THREE.Mesh(new RoundedBoxGeometry(1.86, 0.12, 0.68, 2, 0.025), cedarMat);
    balcDeck.castShadow = true;
    balc.add(balcDeck);

    for (const bx of [-0.68, 0.68]) {
      const bCorbel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.12), mats.bark);
      bCorbel.position.set(bx, -0.14, -0.16);
      bCorbel.rotation.x = 0.65;
      balc.add(bCorbel);
    }

    const railFront = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.075, 0.075), mats.walnut);
    railFront.position.set(0, 0.38, 0.3);
    balc.add(railFront);
    const railSnow = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.05, 0.09), mats.snow);
    railSnow.position.set(0, 0.43, 0.3);
    balc.add(railSnow);

    for (const sx of [-0.88, 0.88]) {
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.075, 0.64), mats.walnut);
      sideR.position.set(sx, 0.38, 0);
      balc.add(sideR);
    }
    for (let i = -3; i <= 3; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.34, 8), cedarMat);
      post.position.set(i * 0.27, 0.21, 0.3);
      balc.add(post);
    }

    const balcGarland = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 1.76, 10),
      mats.pineGreen
    );
    balcGarland.rotation.z = Math.PI / 2;
    balcGarland.position.set(0, 0.3, 0.34);
    balc.add(balcGarland);
    for (let gb = -3; gb <= 3; gb++) {
      const gBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 8, 6),
        mats.ornamentGlows[(gb + 3) % mats.ornamentGlows.length]
      );
      gBulb.position.set(gb * 0.25, 0.26, 0.38);
      balc.add(gBulb);
    }
  }

  // Delicate snow icicles hanging along left & right side eaves
  for (const side of [-1, 1]) {
    for (let k = -4; k <= 4; k++) {
      const iz = k * 0.48;
      const icicleLen = 0.2 + ((Math.abs(k) * 3) % 3) * 0.08;
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.038, icicleLen, 8), mats.snow);
      icicle.rotation.x = Math.PI;
      icicle.position.set(side * 2.58, gableBaseY - 0.16 - icicleLen * 0.4, iz);
      group.add(icicle);
    }
  }

  // 5. Tall Alpine Fieldstone Chimney with Masonry Relief, Brass Pot & Billowing Animated Smoke
  const chimX = variantCfg.chimSide * 1.48;
  const chimZ = -0.84;
  const chimExtraH = variantCfg.gablePeakH > 1.9 ? 0.32 : 0;
  const chimneyBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.74, 2.05 + chimExtraH, 0.74, 2, 0.04),
    stoneMat
  );
  chimneyBase.position.set(chimX, 4.42 + chimExtraH * 0.5, chimZ);
  chimneyBase.castShadow = true;
  group.add(chimneyBase);

  for (let s = 0; s < 4; s++) {
    const cStone = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.22, 0.26, 2, 0.04), stoneMat);
    const sx = s % 2 === 0 ? -0.3 : 0.3;
    const sz = s < 2 ? 0.3 : -0.3;
    cStone.position.set(chimX + sx, 4.2 + chimExtraH * 0.5 + s * 0.28, chimZ + sz);
    group.add(cStone);
  }

  const chimneyCrown = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.16, 0.88, 2, 0.03), stoneMat);
  chimneyCrown.position.set(chimX, 5.45 + chimExtraH, chimZ);
  group.add(chimneyCrown);

  const chimneySnow = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.14, 0.9, 2, 0.05), mats.snow);
  chimneySnow.position.set(chimX, 5.56 + chimExtraH, chimZ);
  group.add(chimneySnow);

  const chimneyPot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.3, 14), mats.brass);
  chimneyPot.position.set(chimX, 5.7 + chimExtraH, chimZ);
  group.add(chimneyPot);

  interface SmokePuff {
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    phase: number;
    speed: number;
    seed: number;
    spreadX: number;
    spreadZ: number;
  }
  const smokePuffs: SmokePuff[] = [];
  const puffCount = options?.puffCount ?? (isLow ? 4 : 18);
  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex ?? null,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      color: 0xd4e4f0,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(chimX, 5.84 + chimExtraH, chimZ);
    group.add(sprite);

    const angle = i * 2.39996;
    const radialMag = 0.45 + ((i * 7) % 5) * 0.18;
    smokePuffs.push({
      sprite,
      mat,
      phase: (i / puffCount + variantCfg.smokePhaseOffset) % 1,
      speed: 0.17 + (i % 4) * 0.022,
      seed: i * 1.73 + variantCfg.smokePhaseOffset * 5.0,
      spreadX: Math.cos(angle) * radialMag,
      spreadZ: Math.sin(angle) * radialMag,
    });
  }

  // 6. Grand Covered Front Timber Porch
  const porchDeck = new THREE.Mesh(
    new RoundedBoxGeometry(2.34, 0.22, 1.26, 3, 0.04),
    cedarMat
  );
  porchDeck.position.set(0, 0.34, 2.43);
  porchDeck.castShadow = true;
  porchDeck.receiveShadow = true;
  group.add(porchDeck);

  // Stone piers under porch corners (deep skirt so hillside never shows gaps)
  for (const px of [-1.02, 1.02]) {
    const pier = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.78, 0.34, 2, 0.04), stoneMat);
    pier.position.set(px, -0.07, 2.86);
    group.add(pier);
  }

  // Two wide snow-dusted wooden porch steps
  for (let s = 0; s < 2; s++) {
    const stepW = 1.38 + s * 0.16;
    const stepZ = 3.18 + s * 0.28;
    const stepY = 0.2 - s * 0.11;
    const step = new THREE.Mesh(new RoundedBoxGeometry(stepW, 0.12, 0.32, 2, 0.025), cedarMat);
    step.position.set(0, stepY, stepZ);
    step.castShadow = true;
    step.receiveShadow = true;
    group.add(step);

    const stepSnow = new THREE.Mesh(new THREE.BoxGeometry(stepW - 0.1, 0.045, 0.12), mats.snow);
    stepSnow.position.set(0, stepY + 0.075, stepZ + 0.07);
    group.add(stepSnow);
  }

  // Turned wooden porch columns (or peppermint candy-cane columns for Bakery!)
  const colProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.115, 0.0),
    new THREE.Vector2(0.115, 0.18),
    new THREE.Vector2(0.072, 0.28),
    new THREE.Vector2(0.086, 0.85),
    new THREE.Vector2(0.068, 1.54),
    new THREE.Vector2(0.105, 1.68),
    new THREE.Vector2(0.105, 1.8),
    new THREE.Vector2(0.0, 1.8),
  ];
  const porchColGeo = new THREE.LatheGeometry(colProfile, 16);
  const porchColMat = variantCfg.candyPorchCols ? mats.candyStripe : mats.bark;

  for (const px of [-1.02, 1.02]) {
    const col = new THREE.Mesh(porchColGeo, porchColMat);
    col.position.set(px, 0.44, 2.86);
    col.castShadow = true;
    group.add(col);

    // Side & front porch railings with snow caps
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 1.05), mats.walnut);
    sideRail.position.set(px, 1.12, 2.34);
    group.add(sideRail);

    const sideRailSnow = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.045, 1.02), mats.snow);
    sideRailSnow.position.set(px, 1.18, 2.34);
    group.add(sideRailSnow);

    for (const bz of [2.15, 2.48]) {
      const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.66, 8), cedarMat);
      baluster.position.set(px, 0.78, bz);
      group.add(baluster);
    }

    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.075), mats.walnut);
    frontRail.position.set(px * 0.82, 1.12, 2.86);
    group.add(frontRail);

    // Angled knee brace near column top
    const kBrace = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.06), mats.bark);
    kBrace.position.set(px * 0.82, 2.08, 2.86);
    kBrace.rotation.z = px > 0 ? 0.65 : -0.65;
    group.add(kBrace);

    // Warm hanging porch lantern on wrought-iron bracket
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.24), mats.castIron);
    bracket.position.set(px * 0.86, 1.98, 2.94);
    group.add(bracket);

    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.19, 8), mats.lampGlass);
    lanternGlass.position.set(px * 0.86, 1.84, 3.02);
    group.add(lanternGlass);

    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.09, 8), mats.castIron);
    lanternCap.position.set(px * 0.86, 1.96, 3.02);
    group.add(lanternCap);
  }

  // Pitched Porch Gable Canopy peaking cleanly at y = 2.88 (< gableBaseY 2.97!)
  const porchGableShape = new THREE.Shape();
  porchGableShape.moveTo(-1.18, 0);
  porchGableShape.lineTo(1.18, 0);
  porchGableShape.lineTo(0, 0.66);
  porchGableShape.closePath();
  const porchGableGeo = new THREE.ExtrudeGeometry(porchGableShape, {
    depth: 1.24,
    bevelEnabled: false,
  });
  porchGableGeo.translate(0, 2.22, 1.82);
  const porchGable = new THREE.Mesh(porchGableGeo, mats.reindeerCream);
  porchGable.castShadow = true;
  group.add(porchGable);

  const porchBeam = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.11, 0.1), mats.bark);
  porchBeam.position.set(0, 2.23, 3.04);
  group.add(porchBeam);

  for (const side of [-1, 1]) {
    const pSlope = new THREE.Mesh(new RoundedBoxGeometry(1.48, 0.1, 1.46, 2, 0.02), shingleMat);
    pSlope.position.set(side * 0.62, 2.55, 2.46);
    pSlope.rotation.z = -side * 0.5;
    pSlope.castShadow = true;
    group.add(pSlope);

    const pSnow = new THREE.Mesh(new RoundedBoxGeometry(1.54, 0.12, 1.52, 2, 0.04), mats.snow);
    pSnow.position.set(side * 0.64, 2.64, 2.46);
    pSnow.rotation.z = -side * 0.5;
    group.add(pSnow);
  }

  const porchStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mats.goldStar);
  porchStar.scale.set(1, 1.15, 0.38);
  porchStar.position.set(0, 2.5, 3.08);
  group.add(porchStar);

  // Evergreen pine garland with glowing fairy bulbs along BOTH the porch beam AND main front gable eaves!
  const porchGarlandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.1, 2.2, 3.09),
    new THREE.Vector3(-0.54, 2.06, 3.11),
    new THREE.Vector3(0, 2.16, 3.12),
    new THREE.Vector3(0.54, 2.06, 3.11),
    new THREE.Vector3(1.1, 2.2, 3.09),
  ]);
  group.add(
    new THREE.Mesh(new THREE.TubeGeometry(porchGarlandCurve, 28, 0.065, 10, false), mats.pineGreen)
  );
  for (let b = 0; b < 9; b++) {
    const pt = porchGarlandCurve.getPoint(b / 8);
    const bulbMat = mats.ornamentGlows[b % mats.ornamentGlows.length];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), bulbMat);
    bulb.position.set(pt.x, pt.y - 0.04, pt.z + 0.05);
    group.add(bulb);
  }

  // Warm fairy lights lining the upper front gable eaves
  for (let g = 0; g <= 10; g++) {
    const u = g / 10;
    const gx = (u - 0.5) * 4.9;
    const gy = gableBaseY + 0.06 + (1 - Math.abs(u - 0.5) * 2) * (gablePeakH - 0.14);
    const eaveBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 10, 8),
      g % 2 === 0 ? mats.lampGlass : mats.ornamentGlows[g % mats.ornamentGlows.length]
    );
    eaveBulb.position.set(gx, gy - 0.06, 2.28);
    group.add(eaveBulb);
  }

  // Optional Festive North Pole Mailbox right beside the front porch steps (for 'postoffice')
  if (variantCfg.hasMailbox) {
    const mbGroup = new THREE.Group();
    mbGroup.position.set(1.42, 0, 3.15);
    group.add(mbGroup);

    const mbPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.05, 10), mats.walnut);
    mbPost.position.y = 0.52;
    mbPost.castShadow = true;
    mbGroup.add(mbPost);

    const mbBox = new THREE.Mesh(
      new RoundedBoxGeometry(0.28, 0.26, 0.44, 2, 0.06),
      mats.festiveRed
    );
    mbBox.position.set(0, 1.08, 0.04);
    mbBox.castShadow = true;
    mbGroup.add(mbBox);

    const mbSnow = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.08, 0.45, 2, 0.03), mats.snow);
    mbSnow.position.set(0, 1.22, 0.04);
    mbGroup.add(mbSnow);

    const mbFlag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.06), mats.goldStar);
    mbFlag.position.set(0.15, 1.15, 0.12);
    mbGroup.add(mbFlag);
  }

  // 7. Arched Storybook Front Door + Thick Exterior Frame + Glowing Window + Brass Hinges + Wreath
  const doorFrameShape = new THREE.Shape();
  doorFrameShape.moveTo(-0.54, 0);
  doorFrameShape.lineTo(0.54, 0);
  doorFrameShape.lineTo(0.54, 1.24);
  doorFrameShape.absarc(0, 1.24, 0.54, 0, Math.PI, false);
  doorFrameShape.closePath();

  const doorFrameGeo = new THREE.ExtrudeGeometry(doorFrameShape, {
    depth: 0.17,
    curveSegments: 20,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  doorFrameGeo.translate(0, 0.44, 1.81);
  const doorFrame = new THREE.Mesh(doorFrameGeo, mats.walnut);
  doorFrame.castShadow = true;
  group.add(doorFrame);

  const doorShape = new THREE.Shape();
  doorShape.moveTo(-0.44, 0);
  doorShape.lineTo(0.44, 0);
  doorShape.lineTo(0.44, 1.24);
  doorShape.absarc(0, 1.24, 0.44, 0, Math.PI, false);
  doorShape.closePath();

  const doorGeo = new THREE.ExtrudeGeometry(doorShape, {
    depth: 0.16,
    curveSegments: 20,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  doorGeo.translate(0, 0.45, 1.86);
  const door = new THREE.Mesh(doorGeo, cedarMat);
  door.castShadow = true;
  group.add(door);

  // Cozy arched door window peek in upper panel
  const doorGlass = new THREE.Mesh(new THREE.CircleGeometry(0.18, 20), mats.lampGlass);
  doorGlass.position.set(0, 1.54, 2.04);
  group.add(doorGlass);
  const doorGlassRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 10, 22), mats.walnut);
  doorGlassRing.position.set(0, 1.54, 2.045);
  group.add(doorGlassRing);

  for (const hy of [0.76, 1.32]) {
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.03), mats.brass);
    hinge.position.set(-0.28, hy, 2.04);
    group.add(hinge);
  }
  const doorknob = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 10, 18), mats.brass);
  doorknob.position.set(0.28, 1.06, 2.055);
  group.add(doorknob);

  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 12, 26), mats.pineGreen);
  wreath.position.set(0, 1.54, 2.075);
  group.add(wreath);

  for (let w = 0; w < 6; w++) {
    const ang = (w / 6) * Math.PI * 2 + 0.3;
    const berry = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 10, 8),
      mats.ornamentGlows[w % mats.ornamentGlows.length]
    );
    berry.position.set(Math.cos(ang) * 0.2, 1.54 + Math.sin(ang) * 0.2, 2.12);
    group.add(berry);
  }
  const wreathBow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mats.festiveRed);
  wreathBow.position.set(0, 1.33, 2.11);
  group.add(wreathBow);

  // 8. Deeply Framed Shuttered Multi-Pane Glowing Windows + Alpine Flowerboxes (proud of logs!)
  const addShutteredWindow = (
    wx: number,
    wy: number,
    wz: number,
    rotY: number,
    withShutters = true,
    frameWidth = 0.72,
    frameHeight = 0.84
  ) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = rotY;
    group.add(winGroup);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(frameWidth, frameHeight, 0.24), mats.walnut);
    frame.castShadow = true;
    winGroup.add(frame);

    const paneW = frameWidth - 0.14;
    const paneH = frameHeight - 0.14;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(paneW, paneH), mats.lampGlass);
    pane.position.z = 0.124;
    winGroup.add(pane);

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, paneH + 0.04, 0.036), mats.walnut);
    crossV.position.z = 0.132;
    winGroup.add(crossV);

    const crossH = new THREE.Mesh(new THREE.BoxGeometry(paneW + 0.04, 0.05, 0.036), mats.walnut);
    crossH.position.z = 0.132;
    winGroup.add(crossH);

    if (withShutters) {
      const shutterW = 0.16;
      const shutterOffset = frameWidth * 0.5 + shutterW * 0.5 + 0.025;
      for (const side of [-1, 1]) {
        const shutter = new THREE.Mesh(
          new RoundedBoxGeometry(shutterW, frameHeight - 0.04, 0.055, 2, 0.015),
          shutterMat
        );
        shutter.position.set(side * shutterOffset, 0, 0.112);
        shutter.rotation.y = -side * 0.14;
        winGroup.add(shutter);
      }
    }

    const boxW = frameWidth + 0.1;
    const flowerbox = new THREE.Mesh(new RoundedBoxGeometry(boxW, 0.16, 0.24, 2, 0.02), mats.bark);
    flowerbox.position.set(0, -frameHeight * 0.5 - 0.07, 0.18);
    winGroup.add(flowerbox);

    const greenery = new THREE.Mesh(new RoundedBoxGeometry(boxW - 0.08, 0.12, 0.18, 2, 0.04), mats.pineGreen);
    greenery.position.set(0, -frameHeight * 0.5 + 0.03, 0.18);
    winGroup.add(greenery);

    const sillSnow = new THREE.Mesh(new RoundedBoxGeometry(boxW - 0.1, 0.07, 0.16, 2, 0.03), mats.snow);
    sillSnow.position.set(0, -frameHeight * 0.5 + 0.08, 0.19);
    winGroup.add(sillSnow);
  };

  // Front windows centered cleanly in the gaps between porch and corner posts
  addShutteredWindow(-1.72, 1.56, 1.9, 0, true, 0.68, 0.84);
  addShutteredWindow(1.72, 1.56, 1.9, 0, true, 0.68, 0.84);
  // Wing outer window
  addShutteredWindow(wSide * 3.3, 1.25, 0.05, (wSide * Math.PI) / 2, false, 0.72, 0.78);
  // Opposite side wall windows
  const oppSide = -wSide;
  addShutteredWindow(oppSide * 2.39, 1.56, -0.78, (oppSide * Math.PI) / 2, true, 0.76, 0.84);
  addShutteredWindow(oppSide * 2.39, 1.56, 0.78, (oppSide * Math.PI) / 2, true, 0.76, 0.84);
  // Back wall window
  addShutteredWindow(0, 1.56, -1.9, Math.PI, true, 0.82, 0.86);

  // Upper Loft Glowing Round Gable Window (elevated cleanly above balcony when hasBalcony is true)
  const loftWinOffsetY = variantCfg.hasBalcony ? 0.68 : 0.52;
  for (const [gz, rotY] of [
    [1.89, 0],
    [-1.89, Math.PI],
  ]) {
    const loftWin = new THREE.Group();
    loftWin.position.set(0, gableBaseY + loftWinOffsetY, gz);
    loftWin.rotation.y = rotY;
    group.add(loftWin);

    const roundRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 12, 24), mats.walnut);
    loftWin.add(roundRing);

    const roundGlass = new THREE.Mesh(new THREE.CircleGeometry(0.25, 24), mats.lampGlass);
    roundGlass.position.z = 0.024;
    loftWin.add(roundGlass);

    const mV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.035), mats.walnut);
    mV.position.z = 0.036;
    loftWin.add(mV);

    const mH = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.035), mats.walnut);
    mH.position.z = 0.036;
    loftWin.add(mH);
  }

  // 9. Side Firewood Rack (on opposite side from annex wing)
  const logRack = new THREE.Group();
  logRack.position.set(oppSide * 2.58, 0.14, 0.0);
  group.add(logRack);
  for (let row = 0; row < 3; row++) {
    const count = 4 - row;
    for (let c = 0; c < count; c++) {
      const fLog = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.85, 10), mats.bark);
      fLog.rotation.x = Math.PI / 2;
      fLog.position.set(row * oppSide * 0.02, 0.08 + row * 0.12, (c - (count - 1) * 0.5) * 0.15);
      fLog.castShadow = true;
      logRack.add(fLog);
    }
  }
  const woodSnow = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.07, 0.86, 2, 0.03), mats.snow);
  woodSnow.position.set(oppSide * 0.04, 0.44, 0);
  logRack.add(woodSnow);

  if (withPointLight) {
    const porchLight = new THREE.PointLight(0xffb454, 4.2, 11.0, 2);
    porchLight.position.set(0, 2.05, 3.25);
    group.add(porchLight);
  }

  const updateSmoke = (elapsedSeconds: number) => {
    for (let i = 0; i < smokePuffs.length; i++) {
      const p = smokePuffs[i];
      const t = (elapsedSeconds * p.speed + p.phase) % 1;
      const fadeIn = THREE.MathUtils.smoothstep(t, 0, 0.1);
      const fadeOut = Math.pow(1 - t, 1.45);
      p.mat.opacity = 0.46 * fadeIn * fadeOut;

      const riseY = 5.82 + chimExtraH + t * 5.2;
      const driftX = -t * 1.85 - t * t * 1.45;
      const driftZ = -t * 0.95 - t * t * 0.75;
      const curlAmp = 0.12 + Math.pow(t, 0.82) * 1.35;
      const swirlX = Math.sin(t * 4.5 + p.seed) * curlAmp + p.spreadX * t * 1.9;
      const swirlZ = Math.cos(t * 4.1 + p.seed * 1.3) * curlAmp + p.spreadZ * t * 1.9;

      p.sprite.position.set(chimX + driftX + swirlX, riseY, chimZ + driftZ + swirlZ);
      const scale = 0.36 + Math.pow(t, 0.7) * 2.35;
      p.sprite.scale.set(scale * 1.15, scale, 1);
    }
  };
  updateSmoke(0);

  if (isLow) {
    const heroShadowMeshes = new Set<THREE.Object3D>([
      plinth,
      walls,
      wingPlinth,
      wingWall,
      gable,
      chimneyBase,
      porchGable,
      ...roofSlopes,
    ]);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !heroShadowMeshes.has(obj)) {
        obj.castShadow = false;
      }
    });
  }

  return {
    group,
    ridgeY: gableBaseY + gablePeakH + 0.28,
    updateSmoke,
    dispose: () => {
      smokePuffs.forEach((p) => p.mat.dispose());
      if (ownsStoneTex) {
        stoneTex.dispose();
      }
      cedarTex.dispose();
      shingleTex.dispose();
      stoneMat.dispose();
      cedarMat.dispose();
      shingleMat.dispose();
      customShutterMat?.dispose();
    },
  };
}

export function createCampfireBrazier(
  mats: SharedSceneMaterials,
  withPointLight = false
): THREE.Group {
  const group = new THREE.Group();

  // Ring of 8 hearth stones grounded at y = 0
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), mats.castIron);
    stone.scale.set(1.15, 0.72, 0.95);
    stone.position.set(Math.cos(ang) * 0.62, 0.11, Math.sin(ang) * 0.62);
    stone.rotation.y = ang;
    stone.castShadow = true;
    group.add(stone);

    if (i % 2 === 0) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), mats.snow);
      cap.scale.set(1.2, 0.4, 1.0);
      cap.position.set(Math.cos(ang) * 0.62, 0.23, Math.sin(ang) * 0.62);
      group.add(cap);
    }
  }

  // Glowing ember bed + stacked logs + warm stylized flames
  const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.1, 20), mats.lampGlass);
  embers.position.y = 0.06;
  group.add(embers);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI + 0.3;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.78, 14), mats.bark);
    log.position.set(Math.cos(ang) * 0.08, 0.16, Math.sin(ang) * 0.08);
    log.rotation.z = Math.PI / 2 - 0.32;
    log.rotation.y = ang;
    group.add(log);
  }

  const flameMat = mats.goldStar;
  for (const [fx, fy, fz, fh, fr] of [
    [0, 0.38, 0, 0.52, 0.16],
    [-0.1, 0.3, 0.08, 0.36, 0.1],
    [0.11, 0.31, -0.06, 0.34, 0.095],
  ]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(fr, fh, 14), flameMat);
    flame.position.set(fx, fy, fz);
    group.add(flame);
  }

  // 3 Log Stools arranged around the fire
  for (let s = 0; s < 3; s++) {
    const ang = s * 2.1 + 0.4;
    const dist = 1.48;
    const stool = new THREE.Group();
    stool.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
    group.add(stool);

    const logBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.42, 18), mats.bark);
    logBody.position.y = 0.21;
    logBody.castShadow = true;
    stool.add(logBody);

    const top = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), mats.stumpTop);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.422;
    stool.add(top);
  }

  if (withPointLight) {
    const fireLight = new THREE.PointLight(0xff9b42, 4.4, 8.8, 2);
    fireLight.position.set(0, 0.85, 0);
    group.add(fireLight);
  }

  return group;
}

export function createGiftWagon(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  // 4 Spoked Wheels grounded at y = 0 (radius = 0.26)
  for (const wx of [-0.52, 0.52]) {
    for (const wz of [-0.46, 0.46]) {
      const wheel = new THREE.Group();
      wheel.position.set(wx, 0.26, wz);
      wheel.rotation.y = Math.PI / 2;
      group.add(wheel);

      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.032, 12, 24), mats.brass);
      tire.castShadow = true;
      wheel.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), mats.walnut);
      hub.rotation.x = Math.PI / 2;
      wheel.add(hub);

      for (let sp = 0; sp < 4; sp++) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8), mats.walnut);
        spoke.rotation.z = (sp / 4) * Math.PI;
        wheel.add(spoke);
      }
    }
  }

  // Wooden slatted cart bed
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 1.38), mats.walnut);
  bed.position.y = 0.34;
  bed.castShadow = true;
  group.add(bed);

  for (const sx of [-0.43, 0.43]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 1.38), mats.festiveRed);
    sideWall.position.set(sx, 0.52, 0);
    sideWall.castShadow = true;
    group.add(sideWall);
  }
  for (const sz of [-0.66, 0.66]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.06), mats.festiveRed);
    endWall.position.set(0, 0.52, sz);
    endWall.castShadow = true;
    group.add(endWall);
  }

  // Curved iron pull handle extending forward
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.34, 0.68),
    new THREE.Vector3(0, 0.52, 1.05),
    new THREE.Vector3(0, 0.68, 1.24),
  ]);
  group.add(
    new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 18, 0.024, 10, false), mats.castIron)
  );
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 12), mats.walnut);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0, 0.68, 1.24);
  group.add(grip);

  return group;
}

export function createFestiveBench(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  // Cast iron side frames (grounded at y = 0)
  for (const sx of [-0.72, 0.72]) {
    const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.48, 12), mats.castIron);
    legF.position.set(sx, 0.24, 0.22);
    group.add(legF);

    const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.92, 12), mats.castIron);
    legB.position.set(sx, 0.46, -0.22);
    legB.rotation.x = -0.14;
    group.add(legB);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.52), mats.castIron);
    arm.position.set(sx, 0.64, 0);
    group.add(arm);
  }

  // Slatted wooden seat & backrest
  for (const sz of [-0.14, 0.02, 0.18]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.12), mats.walnut);
    slat.position.set(0, 0.46, sz);
    slat.castShadow = true;
    group.add(slat);
  }
  for (const [sy, sz] of [
    [0.68, -0.24],
    [0.84, -0.27],
  ]) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 0.05), mats.walnut);
    back.position.set(0, sy, sz);
    back.rotation.x = -0.14;
    back.castShadow = true;
    group.add(back);
  }

  // Fresh snow resting along backrest top & seat edge
  const snowTop = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.07, 0.12), mats.snow);
  snowTop.position.set(0, 0.92, -0.28);
  group.add(snowTop);

  return group;
}

export function createReindeerHitchStation(mats: SharedSceneMaterials): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const hayMat = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Two rugged cedar hitching posts with snow caps & brass tethering rings
  for (const px of [-1.08, 1.08]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.02, 16), mats.walnut);
    post.position.set(px, 0.51, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);

    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), mats.snow);
    snowCap.scale.set(1.1, 0.55, 1.1);
    snowCap.position.set(px, 1.04, 0);
    group.add(snowCap);

    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 10, 18), mats.brass);
    brassRing.position.set(px, 0.72, -0.08);
    group.add(brassRing);
  }

  // Horizontal hitching rail + draped festive crimson harness rope
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.34, 14), mats.walnut);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 0.86, 0);
  rail.castShadow = true;
  group.add(rail);

  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.05, 0.72, -0.07),
    new THREE.Vector3(-0.55, 0.58, -0.14),
    new THREE.Vector3(0.0, 0.65, -0.08),
    new THREE.Vector3(0.55, 0.58, -0.14),
    new THREE.Vector3(1.05, 0.72, -0.07),
  ]);
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(ropeCurve, 28, 0.018, 8, false),
    mats.festiveRed
  );
  group.add(rope);

  // Wooden feeding trough nestled between the posts with hay & carrots
  const troughBox = new THREE.Mesh(
    new RoundedBoxGeometry(1.72, 0.28, 0.52, 2, 0.03),
    mats.bark
  );
  troughBox.position.set(0, 0.26, 0.04);
  troughBox.castShadow = true;
  troughBox.receiveShadow = true;
  group.add(troughBox);

  for (const sx of [-0.72, 0.72]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.44), mats.walnut);
    leg.position.set(sx, 0.11, 0.04);
    leg.castShadow = true;
    group.add(leg);
  }

  const hayBed = new THREE.Mesh(
    new RoundedBoxGeometry(1.56, 0.14, 0.38, 2, 0.05),
    hayMat
  );
  hayBed.position.set(0, 0.39, 0.04);
  group.add(hayBed);

  for (const [cx, cz, ry] of [
    [-0.48, 0.02, 0.4],
    [-0.18, 0.08, -0.5],
    [0.24, -0.02, 0.8],
    [0.52, 0.06, -0.35],
  ]) {
    const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 10), mats.carrotOrange);
    carrot.rotation.z = Math.PI / 2 - 0.18;
    carrot.rotation.y = ry;
    carrot.position.set(cx, 0.46, cz);
    group.add(carrot);
  }

  return {
    group,
    dispose: () => {
      hayMat.dispose();
    },
  };
}

export function createVillagePathway(
  groundHeightAt: (x: number, z: number) => number,
  maxAnisotropy = 4,
  extraAvoidCircles: Array<[number, number, number]> = []
): {
  group: THREE.Group;
  pathClearSpots: Array<{ x: number; z: number; r: number }>;
  dispose: () => void;
} {
  void extraAvoidCircles;
  const group = new THREE.Group();
  const disposableGeos: THREE.BufferGeometry[] = [];
  const pathClearSpots: Array<{ x: number; z: number; r: number }> = [];

  const cobbleTex = createCobblePathTexture(maxAnisotropy);
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: cobbleTex,
    bumpMap: cobbleTex,
    bumpScale: 0.018,
    roughness: 0.8,
    metalness: 0.04,
    envMapIntensity: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const curbStoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b727c,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.3,
  });

  const mortarSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x32373e,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.2,
  });

  const uvScale = 1.45;

  // Helper: test whether a point falls inside one of the 4 widened cardinal plaza collar entrances
  const inPlazaEntrance = (wx: number, wz: number) => {
    if (Math.abs(wx) < 1.68 && wz > 4.6) return true;
    if (Math.abs(wx) < 1.5 && wz < -4.6) return true;
    if (Math.hypot(wx + 5.15, wz - 0.95) < 1.45) return true;
    if (Math.hypot(wx - 5.15, wz + 0.3) < 1.45) return true;
    return false;
  };

  // 1. Outer Stone Courtyard Apron Collar (r = 4.75m .. 5.45m) extending the Roleta circular floor
  {
    const segs = 96;
    const rIn = 4.75;
    const rOut = 5.45;
    const surfY = 0.056;
    const skirtY = -0.05;

    const ringPositions: number[] = [];
    const ringUvs: number[] = [];
    const ringIndices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);

      const x0 = cos * rIn;
      const z0 = sin * rIn;
      const x1 = cos * rOut;
      const z1 = sin * rOut;
      const x2 = cos * (rOut + 0.03);
      const z2 = sin * (rOut + 0.03);

      ringPositions.push(x0, surfY, z0);
      ringUvs.push(x0 / uvScale, z0 / uvScale);

      ringPositions.push(x1, surfY, z1);
      ringUvs.push(x1 / uvScale, z1 / uvScale);

      ringPositions.push(x2, skirtY, z2);
      ringUvs.push(x2 / uvScale, z2 / uvScale);
    }

    for (let i = 0; i < segs; i++) {
      const a0 = i * 3;
      const b0 = (i + 1) * 3;
      ringIndices.push(a0, b0, a0 + 1);
      ringIndices.push(a0 + 1, b0, b0 + 1);
      ringIndices.push(a0 + 1, b0 + 1, a0 + 2);
      ringIndices.push(a0 + 2, b0 + 1, b0 + 2);
    }

    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPositions, 3));
    ringGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ringUvs, 2));
    ringGeo.setIndex(ringIndices);
    ringGeo.computeVertexNormals();
    disposableGeos.push(ringGeo);

    const ringMesh = new THREE.Mesh(ringGeo, cobbleMat);
    ringMesh.receiveShadow = true;
    group.add(ringMesh);

    const curbPos: number[] = [];
    const curbIdx: number[] = [];
    const crIn = 5.42;
    const crTopIn = 5.44;
    const crTopOut = 5.52;
    const crOutBot = 5.56;
    const cyBot = 0.045;
    const cyTop = 0.076;
    const cySkirt = -0.05;

    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      curbPos.push(
        cos * crIn, cyBot, sin * crIn,
        cos * crTopIn, cyTop, sin * crTopIn,
        cos * crTopOut, cyTop, sin * crTopOut,
        cos * crOutBot, cySkirt, sin * crOutBot
      );
    }

    for (let i = 0; i < segs; i++) {
      const midAng = ((i + 0.5) / segs) * Math.PI * 2;
      const mx = Math.cos(midAng) * 5.48;
      const mz = Math.sin(midAng) * 5.48;
      if (inPlazaEntrance(mx, mz)) continue;

      const a = i * 4;
      const b = (i + 1) * 4;
      for (let k = 0; k < 3; k++) {
        curbIdx.push(a + k, b + k, a + k + 1);
        curbIdx.push(a + k + 1, b + k, b + k + 1);
      }
    }

    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setIndex(curbIdx);
    curbGeo.computeVertexNormals();
    disposableGeos.push(curbGeo);

    const curbMesh = new THREE.Mesh(curbGeo, curbStoneMat);
    curbMesh.receiveShadow = true;
    group.add(curbMesh);
  }

  // 2. Define the Wide Interconnected Village Road Network
  interface RoadSpec {
    pts: Array<[number, number]>;
    halfW: number;
    skipCurbInsidePlaza?: boolean;
  }

  const roadSpecs: RoadSpec[] = [
    // 1. Main South Boulevard: South Workshop Cabin <-> Roleta Plaza (2.96m wide)
    {
      pts: [
        [-1.01, 20.95],
        [-0.65, 16.2],
        [-0.25, 11.4],
        [0.0, 7.8],
        [0.0, 4.95],
      ],
      halfW: 1.48,
      skipCurbInsidePlaza: true,
    },
    // 2. South-East Bakery Boulevard: Main Boulevard <-> SE Glade <-> Bakery Porch (2.52m wide)
    {
      pts: [
        [-0.15, 10.85],
        [4.8, 10.6],
        [9.4, 10.5],
        [13.2, 11.1],
        [16.1, 12.4],
        [18.85, 14.05],
      ],
      halfW: 1.26,
    },
    // 3. South-West Woodhouse Boulevard: Main Boulevard <-> SW Glade <-> Woodhouse Porch (2.48m wide)
    {
      pts: [
        [-0.15, 11.4],
        [-4.6, 11.7],
        [-8.8, 12.1],
        [-12.4, 12.7],
        [-15.1, 13.9],
        [-17.35, 15.15],
      ],
      halfW: 1.24,
    },
    // 4. West Sleigh -> North-West Post Office Avenue: Roleta Plaza <-> Sleigh Yard <-> Post Office Porch (2.48m wide)
    {
      pts: [
        [-4.9, 0.95],
        [-6.4, 0.2],
        [-8.6, -0.8],
        [-9.3, -4.6],
        [-11.8, -9.4],
        [-15.2, -13.4],
        [-19.25, -16.88],
      ],
      halfW: 1.24,
      skipCurbInsidePlaza: true,
    },
    // 5. East Hearth -> North-East Chalet Avenue: Roleta Plaza <-> Campfire Hearth <-> Chalet Porch (2.48m wide)
    {
      pts: [
        [4.9, -0.3],
        [6.8, -1.2],
        [9.6, -3.9],
        [10.4, -7.2],
        [11.8, -11.4],
        [14.2, -14.8],
        [17.1, -17.7],
      ],
      halfW: 1.24,
      skipCurbInsidePlaza: true,
    },
    // 6. Northern Village Boulevard: NW Post Office <-> North Clearing <-> NE Chalet (2.36m wide)
    {
      pts: [
        [-17.1, -15.05],
        [-12.2, -13.3],
        [-5.5, -12.6],
        [0.0, -12.5],
        [5.5, -12.7],
        [11.0, -14.0],
        [15.5, -16.3],
      ],
      halfW: 1.18,
    },
    // 7. East Outer Promenade Connector: SE Bakery <-> East Woodland <-> East Hearth Avenue (2.30m wide)
    {
      pts: [
        [13.2, 11.1],
        [13.2, 6.8],
        [12.9, 2.3],
        [11.9, -1.2],
        [9.6, -3.9],
      ],
      halfW: 1.15,
    },
    // 8. North Roleta-to-Inn Avenue: Roleta Plaza <-> North Gate <-> North Star Inn Porch (2.60m wide)
    {
      pts: [
        [0.0, -4.95],
        [0.0, -8.2],
        [0.0, -12.5],
        [-0.6, -16.8],
        [-1.15, -21.2],
      ],
      halfW: 1.3,
      skipCurbInsidePlaza: true,
    },
    // 9. East Sweetshop Approach: East Outer Connector <-> East Sweetshop Porch (2.36m wide)
    {
      pts: [
        [12.9, 2.3],
        [16.8, 1.75],
        [20.75, 1.3],
      ],
      halfW: 1.18,
    },
    // 10. West Outer Promenade Connector: SW Woodhouse <-> West Clearing <-> West Plaza Avenue (2.30m wide)
    {
      pts: [
        [-12.4, 12.7],
        [-13.0, 8.4],
        [-11.4, 3.8],
        [-8.6, -0.8],
      ],
      halfW: 1.15,
    },
  ];

  // Pass 1: Build curves & dense centerline samples for intersection curb-trimming and tree clearance
  const builtCurves = roadSpecs.map((spec) => {
    const curve = new THREE.CatmullRomCurve3(
      spec.pts.map(([x, z]) => new THREE.Vector3(x, 0, z))
    );
    const totalLen = curve.getLength();
    const centerSamples: Array<[number, number]> = [];
    const sampleCount = Math.max(36, Math.ceil(totalLen * 4.5));
    for (let i = 0; i <= sampleCount; i++) {
      const p = curve.getPointAt(i / sampleCount);
      centerSamples.push([p.x, p.z]);
    }
    const clearCount = Math.max(6, Math.ceil(totalLen / 1.55));
    for (let i = 0; i <= clearCount; i++) {
      const p = curve.getPointAt(i / clearCount);
      pathClearSpots.push({ x: p.x, z: p.z, r: spec.halfW + 1.15 });
    }
    return { spec, curve, totalLen, centerSamples };
  });

  const isInsideOtherRoad = (roadIndex: number, wx: number, wz: number, margin = 0.14): boolean => {
    for (let j = 0; j < builtCurves.length; j++) {
      if (j === roadIndex) continue;
      const other = builtCurves[j];
      const thresholdSq = (other.spec.halfW + margin) * (other.spec.halfW + margin);
      const samples = other.centerSamples;
      for (let k = 0; k < samples.length; k++) {
        const dx = wx - samples[k][0];
        const dz = wz - samples[k][1];
        if (dx * dx + dz * dz < thresholdSq) {
          return true;
        }
      }
    }
    return false;
  };

  // Pass 2: Generate smooth contoured bloquete strips with world-space UVs, flush junctions & cleanly capped curbs
  builtCurves.forEach(({ spec, curve, totalLen }, roadIndex) => {
    const { halfW } = spec;
    const yBaseOffset = 0.0568 + roadIndex * 0.0006;
    const segs = Math.max(28, Math.ceil(totalLen * 4.0));

    const surfPositions: number[] = [];
    const surfUvs: number[] = [];
    const surfIndices: number[] = [];

    const skirtPositions: number[] = [];
    const skirtIndices: number[] = [];

    const curbPositions: number[] = [];
    const curbIndices: number[] = [];

    const sampleRows: Array<{
      lx: number;
      lz: number;
      rx: number;
      rz: number;
      clx: number;
      clz: number;
      crx: number;
      crz: number;
    }> = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const perpX = tan.z;
      const perpZ = -tan.x;

      const lx = p.x - perpX * halfW;
      const lz = p.z - perpZ * halfW;
      const rx = p.x + perpX * halfW;
      const rz = p.z + perpZ * halfW;

      const clx = p.x - perpX * (halfW + 0.07);
      const clz = p.z - perpZ * (halfW + 0.07);
      const crx = p.x + perpX * (halfW + 0.07);
      const crz = p.z + perpZ * (halfW + 0.07);

      const endFade = Math.min(1, (totalLen * Math.min(t, 1 - t)) / 1.8);
      const inJunction =
        (spec.skipCurbInsidePlaza && Math.hypot(p.x, p.z) < 5.62) ||
        isInsideOtherRoad(roadIndex, p.x, p.z, 0.25);
      const crown = inJunction ? 0 : 0.003 * endFade;

      const yL = groundHeightAt(lx, lz) + yBaseOffset;
      const yC = groundHeightAt(p.x, p.z) + yBaseOffset + crown;
      const yR = groundHeightAt(rx, rz) + yBaseOffset;

      sampleRows.push({ lx, lz, rx, rz, clx, clz, crx, crz });

      surfPositions.push(lx, yL, lz, p.x, yC, p.z, rx, yR, rz);
      surfUvs.push(
        lx / uvScale, lz / uvScale,
        p.x / uvScale, p.z / uvScale,
        rx / uvScale, rz / uvScale
      );

      skirtPositions.push(
        lx, yL, lz,
        lx - perpX * 0.05, yL - 0.1, lz - perpZ * 0.05,
        rx, yR, rz,
        rx + perpX * 0.05, yR - 0.1, rz + perpZ * 0.05
      );

      const cInner = halfW - 0.02;
      const cTopIn = halfW + 0.01;
      const cTopOut = halfW + 0.12;
      const cOuter = halfW + 0.16;
      const curbLift = 0.022;
      const curbDrop = -0.09;

      curbPositions.push(
        p.x - perpX * cInner, yL - 0.004, p.z - perpZ * cInner,
        p.x - perpX * cTopIn, yL + curbLift, p.z - perpZ * cTopIn,
        p.x - perpX * cTopOut, yL + curbLift, p.z - perpZ * cTopOut,
        p.x - perpX * cOuter, yL + curbDrop, p.z - perpZ * cOuter,
        p.x + perpX * cInner, yR - 0.004, p.z + perpZ * cInner,
        p.x + perpX * cTopIn, yR + curbLift, p.z + perpZ * cTopIn,
        p.x + perpX * cTopOut, yR + curbLift, p.z + perpZ * cTopOut,
        p.x + perpX * cOuter, yR + curbDrop, p.z + perpZ * cOuter
      );
    }

    const leftActive: boolean[] = [];
    const rightActive: boolean[] = [];

    for (let i = 0; i < segs; i++) {
      const a = i * 3;
      const b = (i + 1) * 3;
      surfIndices.push(a, b, a + 1, a + 1, b, b + 1);
      surfIndices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);

      const r0 = sampleRows[i];
      const r1 = sampleRows[i + 1];
      const midLx = (r0.lx + r1.lx) * 0.5;
      const midLz = (r0.lz + r1.lz) * 0.5;
      const midRx = (r0.rx + r1.rx) * 0.5;
      const midRz = (r0.rz + r1.rz) * 0.5;
      const midClx = (r0.clx + r1.clx) * 0.5;
      const midClz = (r0.clz + r1.clz) * 0.5;
      const midCrx = (r0.crx + r1.crx) * 0.5;
      const midCrz = (r0.crz + r1.crz) * 0.5;

      const skipLeft =
        (spec.skipCurbInsidePlaza && (Math.hypot(midLx, midLz) < 8.4 || inPlazaEntrance(midLx, midLz))) ||
        isInsideOtherRoad(roadIndex, midLx, midLz, 0.14) ||
        isInsideOtherRoad(roadIndex, midClx, midClz, 0.14);

      const skipRight =
        (spec.skipCurbInsidePlaza && (Math.hypot(midRx, midRz) < 8.4 || inPlazaEntrance(midRx, midRz))) ||
        isInsideOtherRoad(roadIndex, midRx, midRz, 0.14) ||
        isInsideOtherRoad(roadIndex, midCrx, midCrz, 0.14);

      leftActive.push(!skipLeft);
      rightActive.push(!skipRight);

      const sa = i * 4;
      const sb = (i + 1) * 4;
      if (!skipLeft) {
        skirtIndices.push(sa, sa + 1, sb, sb, sa + 1, sb + 1);
      }
      if (!skipRight) {
        skirtIndices.push(sa + 2, sb + 2, sa + 3, sa + 3, sb + 2, sb + 3);
      }

      const ca = i * 8;
      const cb = (i + 1) * 8;

      if (!skipLeft) {
        for (let k = 0; k < 3; k++) {
          curbIndices.push(ca + k, ca + k + 1, cb + k);
          curbIndices.push(ca + k + 1, cb + k + 1, cb + k);
        }
      }
      if (!skipRight) {
        for (let k = 0; k < 3; k++) {
          const rk = 4 + k;
          curbIndices.push(ca + rk, cb + rk, ca + rk + 1);
          curbIndices.push(ca + rk + 1, cb + rk, cb + rk + 1);
        }
      }
    }

    // Add solid stone end-caps wherever a curb segment starts or ends
    for (let i = 0; i < segs; i++) {
      const ca = i * 8;
      const cb = (i + 1) * 8;

      if (leftActive[i] && (i === 0 || !leftActive[i - 1])) {
        curbIndices.push(ca, ca + 3, ca + 1, ca + 1, ca + 3, ca + 2);
      }
      if (leftActive[i] && (i === segs - 1 || !leftActive[i + 1])) {
        curbIndices.push(cb, cb + 1, cb + 3, cb + 1, cb + 2, cb + 3);
      }

      if (rightActive[i] && (i === 0 || !rightActive[i - 1])) {
        curbIndices.push(ca + 4, ca + 5, ca + 7, ca + 5, ca + 6, ca + 7);
      }
      if (rightActive[i] && (i === segs - 1 || !rightActive[i + 1])) {
        curbIndices.push(cb + 4, cb + 7, cb + 5, cb + 5, cb + 7, cb + 6);
      }
    }

    const surfGeo = new THREE.BufferGeometry();
    surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(surfPositions, 3));
    surfGeo.setAttribute('uv', new THREE.Float32BufferAttribute(surfUvs, 2));
    surfGeo.setIndex(surfIndices);
    surfGeo.computeVertexNormals();
    disposableGeos.push(surfGeo);

    const surfMesh = new THREE.Mesh(surfGeo, cobbleMat);
    surfMesh.receiveShadow = true;
    group.add(surfMesh);

    if (skirtIndices.length > 0) {
      const skirtGeo = new THREE.BufferGeometry();
      skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
      skirtGeo.setIndex(skirtIndices);
      skirtGeo.computeVertexNormals();
      disposableGeos.push(skirtGeo);

      const skirtMesh = new THREE.Mesh(skirtGeo, mortarSkirtMat);
      skirtMesh.receiveShadow = true;
      group.add(skirtMesh);
    }

    if (curbIndices.length > 0) {
      const curbGeo = new THREE.BufferGeometry();
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
      curbGeo.setIndex(curbIndices);
      curbGeo.computeVertexNormals();
      disposableGeos.push(curbGeo);

      const curbMesh = new THREE.Mesh(curbGeo, curbStoneMat);
      curbMesh.receiveShadow = true;
      group.add(curbMesh);
    }
  });

  return {
    group,
    pathClearSpots,
    dispose: () => {
      cobbleTex.dispose();
      cobbleMat.dispose();
      curbStoneMat.dispose();
      mortarSkirtMat.dispose();
      disposableGeos.forEach((g) => g.dispose());
    },
  };
}

