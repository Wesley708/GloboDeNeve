import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createOwlFacialDiscTexture,
  createOwlWingFeatherTexture,
  createSnowOwlPlumageTexture,
  type OwlPlumagePalette,
} from './roletaTextures';

export interface SharedSceneMaterials {
  walnut: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  stumpTop: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  snow: THREE.MeshStandardMaterial;
  candyStripe: THREE.MeshStandardMaterial;
  pineGreen: THREE.MeshStandardMaterial;
  elfGreen: THREE.MeshStandardMaterial;
  festiveRed: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  darkCoal: THREE.MeshStandardMaterial;
  furWhite: THREE.MeshStandardMaterial;
  reindeerBrown: THREE.MeshStandardMaterial;
  reindeerCream: THREE.MeshStandardMaterial;
  antlerBone: THREE.MeshStandardMaterial;
  ribbonGreen: THREE.MeshStandardMaterial;
  carrotOrange: THREE.MeshStandardMaterial;
  goldStar: THREE.MeshStandardMaterial;
  ornamentGlows: THREE.MeshStandardMaterial[];
  lampGlass: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
}

export type ElfRole = 'spinner' | 'stump' | 'ground' | 'drum' | 'cabin' | 'fire';
export type ElfCheerStyle =
  | 'clap'
  | 'fistPump'
  | 'danceTwist'
  | 'nervousBounce'
  | 'spinJump'
  | 'doubleCheer';

export interface ReindeerLegRig {
  upper: THREE.Group;
  lower: THREE.Group;
}

export interface AnimatedActor {
  group: THREE.Group;
  baseY: number;
  baseRotY?: number;
  phase: number;
  kind: 'elf' | 'reindeer' | 'snowman' | 'fox' | 'bunny' | 'owl';
  elfRole?: ElfRole;
  elfSceneRole?: 'converseA' | 'converseB' | 'tendReindeer' | 'fireStory' | 'fireListen';
  scenePairSeed?: number;
  torsoGroup?: THREE.Group;
  headGroup?: THREE.Group;
  leftArm?: THREE.Group;
  leftForearm?: THREE.Group;
  leftHand?: THREE.Group;
  rightArm?: THREE.Group;
  rightForearm?: THREE.Group;
  rightHand?: THREE.Group;
  leftLeg?: THREE.Group;
  leftKnee?: THREE.Group;
  leftFoot?: THREE.Group;
  rightLeg?: THREE.Group;
  rightKnee?: THREE.Group;
  rightFoot?: THREE.Group;
  leftEyelid?: THREE.Group;
  rightEyelid?: THREE.Group;
  hatTipPivot?: THREE.Group;
  cheerWeight?: number;
  extraBounce?: number;
  elfMoveBlend?: number;
  elfInteractTimer?: number;
  elfInteractCooldown?: number;
  elfInteractPartner?: AnimatedActor | null;
  elfInteractStyle?: 'chat' | 'wave' | 'laugh' | 'highfive';
  elfCheerStyle?: ElfCheerStyle;
  elfHitTimer?: number;
  elfHitDuration?: number;
  elfHitFromYaw?: number;
  elfHitVariant?: number;
  elfHitPuffed?: boolean;
  // Articulated reindeer rig & autonomous wandering state
  bodyGroup?: THREE.Group;
  neckGroup?: THREE.Group;
  tailGroup?: THREE.Group;
  leftEar?: THREE.Group;
  rightEar?: THREE.Group;
  legs?: {
    fl: ReindeerLegRig;
    fr: ReindeerLegRig;
    bl: ReindeerLegRig;
    br: ReindeerLegRig;
  };
  wanderWaypoints?: Array<[number, number]>;
  sprintWaypoints?: Array<[number, number]>;
  wanderIndex?: number;
  wanderState?: 'idle' | 'walk';
  wanderTimer?: number;
  walkSpeed?: number;
  gaitPhase?: number;
  idleMode?: 'look' | 'graze' | 'shake';
  deerSprintTimer?: number;
  deerStartleTimer?: number;
  deerSprintBlend?: number;
  deerBankAngle?: number;
  deerJingleCooldown?: number;
  // Articulated wildlife rigs (fox, bunny, owl)
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  noseGroup?: THREE.Group;
  frontPaws?: THREE.Group;
  foxNeck?: THREE.Group;
  foxLegs?: {
    fl: ReindeerLegRig;
    fr: ReindeerLegRig;
    bl: ReindeerLegRig;
    br: ReindeerLegRig;
  };
  bunnyFrontLegs?: {
    left: THREE.Group;
    right: THREE.Group;
  };
  bunnyHindLegs?: {
    left: THREE.Group;
    right: THREE.Group;
    leftFoot: THREE.Group;
    rightFoot: THREE.Group;
  };
  owlWingOuterL?: THREE.Group;
  owlWingOuterR?: THREE.Group;
  owlLegsGroup?: THREE.Group;
  owlPerchIndex?: number;
  owlAlertTimer?: number;
  owlWingFold?: number;
  wildlifeStartleTimer?: number;
  wildlifeFleeTimer?: number;
  wildlifeFleeBlend?: number;
  owlFlight?: {
    fromX: number;
    fromY: number;
    fromZ: number;
    fromRotY: number;
    c1x: number;
    c1y: number;
    c1z: number;
    c2x: number;
    c2y: number;
    c2z: number;
    toX: number;
    toY: number;
    toZ: number;
    toRotY: number;
    t: number;
    duration: number;
    delay: number;
    bankSide: number;
    startFlap: number;
  } | null;
}

function createFacetedTreeStarGeometry(
  outerR = 0.25,
  innerR = 0.088,
  depth = 0.088
): THREE.BufferGeometry {
  // Upright 3D faceted Bethlehem-style star (point 0 straight UP at +PI/2)
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i / 10) * Math.PI * 2 + Math.PI / 2;
    pts.push([Math.cos(ang) * r, Math.sin(ang) * r]);
  }

  const pos: number[] = [];
  const uv: number[] = [];
  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number
  ) => {
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uv.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5);
  };

  for (let i = 0; i < 10; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % 10];
    // Front (+Z) diamond facets
    pushTri(0, 0, depth, x0, y0, 0, x1, y1, 0);
    // Back (-Z) diamond facets
    pushTri(0, 0, -depth, x1, y1, 0, x0, y0, 0);
  }

  const starMeshGeo = new THREE.BufferGeometry();
  starMeshGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  starMeshGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  starMeshGeo.computeVertexNormals();
  starMeshGeo.translate(0, 5.47, 0);

  // Turned brass finial collar seating the star cleanly onto the tree peak
  const finialProfile = [
    new THREE.Vector2(0.0, 5.14),
    new THREE.Vector2(0.068, 5.16),
    new THREE.Vector2(0.036, 5.23),
    new THREE.Vector2(0.056, 5.29),
    new THREE.Vector2(0.024, 5.36),
    new THREE.Vector2(0.0, 5.4),
  ];
  const finialGeo = new THREE.LatheGeometry(finialProfile, 12);

  return toMergedNonIndexed([starMeshGeo, finialGeo]);
}

function createTaperedCurveGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusFn: (t: number) => number,
  capEnds = true
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const r = Math.max(0.002, radiusFn(t));
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      const vx = p.x + r * (cos * N.x + sin * B.x);
      const vy = p.y + r * (cos * N.y + sin * B.y);
      const vz = p.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  if (capEnds) {
    const startP = curve.getPointAt(0);
    const startCenterIdx = positions.length / 3;
    positions.push(startP.x, startP.y, startP.z);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegments; j++) {
      indices.push(startCenterIdx, j, j + 1);
    }

    const endP = curve.getPointAt(1);
    const endCenterIdx = positions.length / 3;
    positions.push(endP.x, endP.y, endP.z);
    uvs.push(0.5, 1);
    const lastRing = tubularSegments * stride;
    for (let j = 0; j < radialSegments; j++) {
      indices.push(endCenterIdx, lastRing + j + 1, lastRing + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBeltBuckleGeometry(): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  const w = 0.072;
  const h = 0.056;
  const r = 0.014;
  outer.moveTo(-w + r, -h);
  outer.lineTo(w - r, -h);
  outer.quadraticCurveTo(w, -h, w, -h + r);
  outer.lineTo(w, h - r);
  outer.quadraticCurveTo(w, h, w - r, h);
  outer.lineTo(-w + r, h);
  outer.quadraticCurveTo(-w, h, -w, h - r);
  outer.lineTo(-w, -h + r);
  outer.quadraticCurveTo(-w, -h, -w + r, -h);

  const hole = new THREE.Path();
  const iw = 0.044;
  const ih = 0.032;
  hole.moveTo(-iw, -ih);
  hole.lineTo(-iw, ih);
  hole.lineTo(iw, ih);
  hole.lineTo(iw, -ih);
  hole.closePath();
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

export interface ElfBuildResult {
  group: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  leftFoot: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  rightFoot: THREE.Group;
  leftEyelid: THREE.Group;
  rightEyelid: THREE.Group;
  hatTipPivot: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

export function createElf(
  mats: SharedSceneMaterials,
  opts: {
    withBeard?: boolean;
    hatGreen?: boolean;
    wavePose?: boolean;
    hairTone?: 'ginger' | 'chestnut' | 'blonde';
    eyeTone?: 'emerald' | 'sapphire' | 'hazel';
    coatStyle?: 'classic' | 'berry';
  } = {}
): ElfBuildResult {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const hatMat = opts.hatGreen ? mats.elfGreen : mats.festiveRed;
  const tunicMat = opts.coatStyle === 'berry' ? mats.festiveRed : mats.elfGreen;
  const collarMat = opts.coatStyle === 'berry' ? mats.elfGreen : mats.festiveRed;

  // Expressive custom skin-detail & hair/iris materials (lightweight, tracked for clean disposal)
  const hairHex = opts.withBeard
    ? 0xdfe4eb
    : opts.hairTone === 'ginger'
      ? 0xb84a20
      : opts.hairTone === 'blonde'
        ? 0xd19f47
        : 0x5c341d;
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: hairHex,
      roughness: 0.78,
      metalness: 0.02,
    })
  );

  const irisHex =
    opts.eyeTone === 'sapphire' ? 0x2563eb : opts.eyeTone === 'hazel' ? 0x925e28 : 0x15803d;
  const irisMat = track(
    new THREE.MeshStandardMaterial({
      color: irisHex,
      roughness: 0.2,
      metalness: 0.05,
    })
  );

  const scleraMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfaf7f2,
      roughness: 0.25,
      metalness: 0.0,
    })
  );

  // Dedicated double-sided opaque eyelid skin material with depth write enabled
  const elfEyelidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdfa380,
      roughness: 0.62,
      metalness: 0.01,
      side: THREE.DoubleSide,
      depthWrite: true,
      depthTest: true,
    })
  );
  const lashMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f1614,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
      depthWrite: true,
      depthTest: true,
    })
  );
  const creaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc48c6e,
      roughness: 0.76,
      metalness: 0.0,
      side: THREE.DoubleSide,
      depthWrite: true,
      depthTest: true,
    })
  );

  const createSoftBlushTexture = (): THREE.CanvasTexture => {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        2,
        size / 2,
        size / 2,
        size / 2
      );
      grad.addColorStop(0, 'rgba(226, 108, 114, 0.48)');
      grad.addColorStop(0.5, 'rgba(226, 108, 114, 0.22)');
      grad.addColorStop(1, 'rgba(226, 108, 114, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const cheekBlushTex = track(createSoftBlushTexture());
  const cheekBlushMat = track(
    new THREE.MeshStandardMaterial({
      map: cheekBlushTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.9,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );

  const noseWarmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdf8272,
      roughness: 0.54,
      metalness: 0.01,
    })
  );

  const earInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc58569,
      roughness: 0.74,
      metalness: 0.0,
    })
  );

  const mouthLineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8a373a,
      roughness: 0.62,
      metalness: 0.0,
    })
  );

  const lipWarmMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd47a78,
      roughness: 0.56,
      metalness: 0.01,
    })
  );

  // 1. Articulated Hip-Pivoted Legs & Curled-Toe Elf Boots (solid 360°, grounded flush at y = 0)
  // Double-walled folded cuff profile so the inside top & back never look hollow or transparent
  const bootCuffProfile = [
    new THREE.Vector2(0.050, 0.002),
    new THREE.Vector2(0.074, 0.004),
    new THREE.Vector2(0.092, 0.026),
    new THREE.Vector2(0.084, 0.070),
    new THREE.Vector2(0.070, 0.086),
    new THREE.Vector2(0.056, 0.082),
    new THREE.Vector2(0.048, 0.058),
  ];
  const bootCuffGeo = track(new THREE.LatheGeometry(bootCuffProfile, 18));
  const hipOffsetY = 0.48;

  const buildLeg = (
    side: -1 | 1
  ): { hip: THREE.Group; knee: THREE.Group; foot: THREE.Group } => {
    const legAnchor = new THREE.Group();
    legAnchor.position.set(side * 0.132, hipOffsetY, 0);
    legAnchor.rotation.y = side * 0.15;
    group.add(legAnchor);

    // Upper thigh (hip at y=0 down to knee at y=-0.20)
    const thighCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(side * 0.004, -0.095, 0.014),
      new THREE.Vector3(0, -0.205, 0.004),
    ]);
    const thighGeo = track(
      createTaperedCurveGeometry(thighCurve, 10, 14, (t) =>
        THREE.MathUtils.lerp(0.088, 0.068, t)
      )
    );
    const thighMesh = new THREE.Mesh(thighGeo, mats.furWhite);
    thighMesh.castShadow = true;
    legAnchor.add(thighMesh);

    // Seamless knee articulation pivot (+X bends shin backward naturally)
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.20, 0.004);
    legAnchor.add(kneePivot);

    const kneeCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.067, 12, 10)),
      mats.furWhite
    );
    kneePivot.add(kneeCap);

    // Lower calf (knee at y=0 down to boot cuff ankle at y=-0.16)
    const calfCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.08, 0.006),
      new THREE.Vector3(0, -0.165, -0.004),
    ]);
    const calfGeo = track(
      createTaperedCurveGeometry(calfCurve, 10, 14, (t) =>
        THREE.MathUtils.lerp(0.068, 0.056, t)
      )
    );
    const calfMesh = new THREE.Mesh(calfGeo, mats.furWhite);
    calfMesh.castShadow = true;
    kneePivot.add(calfMesh);

    // Festive wool stocking stripe band around the calf
    const stripeGeo = track(new THREE.TorusGeometry(0.064, 0.011, 8, 16));
    const stripeRing = new THREE.Mesh(stripeGeo, mats.festiveRed);
    stripeRing.rotation.x = Math.PI / 2;
    stripeRing.position.set(0, -0.05, 0.006);
    kneePivot.add(stripeRing);

    // Ankle pivot seated cleanly inside folded boot cuff (world y = 0.12)
    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.16, -0.004);
    kneePivot.add(anklePivot);

    const ankleOffsetY = 0.12;

    // Leather boot sole pad grounded flush at world y = 0
    const soleGeo = track(new THREE.CapsuleGeometry(0.074, 0.14, 8, 16));
    const sole = new THREE.Mesh(soleGeo, mats.walnut);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.0, 1.0, 0.48);
    sole.position.set(0, 0.036 - ankleOffsetY, 0.038);
    sole.castShadow = true;
    anklePivot.add(sole);

    // Solid sculpted leather heel block grounded cleanly at world y = 0
    const heelBlock = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.066, 0.069, 0.044, 16)),
      mats.walnut
    );
    heelBlock.position.set(0, 0.022 - ankleOffsetY, -0.028);
    heelBlock.castShadow = true;
    anklePivot.add(heelBlock);

    // Solid rounded heel counter & ankle cup closing the entire back of the shoe
    const heelCounter = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.076, 16, 14)),
      mats.elfGreen
    );
    heelCounter.scale.set(0.95, 0.88, 1.14);
    heelCounter.position.set(0, 0.078 - ankleOffsetY, 0.004);
    heelCounter.castShadow = true;
    anklePivot.add(heelCounter);

    // Subtle leather heel seam accent visible when viewed from behind
    const heelTab = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.022, 0.072, 0.022)),
      mats.walnut
    );
    heelTab.position.set(0, 0.075 - ankleOffsetY, -0.074);
    anklePivot.add(heelTab);

    // Seamless sculpted moccasin boot upper + S-curved upturned curled toe
    const bootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.084 - ankleOffsetY, -0.024),
      new THREE.Vector3(0, 0.078 - ankleOffsetY, 0.045),
      new THREE.Vector3(0, 0.082 - ankleOffsetY, 0.13),
      new THREE.Vector3(0, 0.14 - ankleOffsetY, 0.225),
      new THREE.Vector3(0, 0.235 - ankleOffsetY, 0.195),
    ]);
    const bootGeo = track(
      createTaperedCurveGeometry(bootCurve, 20, 16, (t) => {
        if (t < 0.35) return THREE.MathUtils.lerp(0.074, 0.08, t / 0.35);
        return THREE.MathUtils.lerp(0.08, 0.018, (t - 0.35) / 0.65);
      })
    );
    const bootMesh = new THREE.Mesh(bootGeo, mats.elfGreen);
    bootMesh.castShadow = true;
    anklePivot.add(bootMesh);

    // Solid folded boot collar cuff
    const cuff = new THREE.Mesh(bootCuffGeo, mats.elfGreen);
    cuff.position.set(0, 0.115 - ankleOffsetY, 0);
    cuff.castShadow = true;
    anklePivot.add(cuff);

    // Gleaming brass jingle bell at toe tip
    const toeBell = new THREE.Mesh(track(new THREE.SphereGeometry(0.038, 12, 10)), mats.brass);
    toeBell.position.set(0, 0.24 - ankleOffsetY, 0.188);
    anklePivot.add(toeBell);

    return { hip: legAnchor, knee: kneePivot, foot: anklePivot };
  };

  const leftLegRig = buildLeg(-1);
  const rightLegRig = buildLeg(1);
  const leftLeg = leftLegRig.hip;
  const leftKnee = leftLegRig.knee;
  const leftFoot = leftLegRig.foot;
  const rightLeg = rightLegRig.hip;
  const rightKnee = rightLegRig.knee;
  const rightFoot = rightLegRig.foot;

  // 2. Waist-pivoted Upper Torso Group (tailored storybook coat, pleated collar & warm scarf/trim)
  const torsoOffsetY = 0.45;
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = torsoOffsetY;
  group.add(torsoGroup);

  const coatPoints = [
    new THREE.Vector2(0.0, 0.38),
    new THREE.Vector2(0.35, 0.385),
    new THREE.Vector2(0.34, 0.47),
    new THREE.Vector2(0.285, 0.58),
    new THREE.Vector2(0.242, 0.67),
    new THREE.Vector2(0.275, 0.8),
    new THREE.Vector2(0.25, 0.92),
    new THREE.Vector2(0.132, 0.99),
    new THREE.Vector2(0.0, 1.01),
  ];
  const tunic = new THREE.Mesh(track(new THREE.LatheGeometry(coatPoints, 28)), tunicMat);
  tunic.scale.set(1.04, 1.0, 0.86);
  tunic.position.y = -torsoOffsetY;
  tunic.castShadow = true;
  tunic.receiveShadow = true;
  torsoGroup.add(tunic);

  // Soft tailored coat hem fur trim
  const furHem = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.342, 0.048, 14, 28)),
    mats.furWhite
  );
  furHem.rotation.x = Math.PI / 2;
  furHem.scale.set(1.04, 0.86, 1.0);
  furHem.position.y = 0.405 - torsoOffsetY;
  torsoGroup.add(furHem);

  // Front vertical plush fur coat placket + brass toggle buttons
  const placketCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.41 - torsoOffsetY, 0.295),
    new THREE.Vector3(0, 0.67 - torsoOffsetY, 0.222),
    new THREE.Vector3(0, 0.96 - torsoOffsetY, 0.222),
  ]);
  const placket = new THREE.Mesh(
    track(createTaperedCurveGeometry(placketCurve, 12, 10, () => 0.032)),
    mats.furWhite
  );
  torsoGroup.add(placket);

  const btnGeo = track(new THREE.SphereGeometry(0.025, 12, 10));
  for (const [by, bz] of [
    [0.77, 0.252],
    [0.86, 0.252],
    [0.95, 0.236],
  ]) {
    const btn = new THREE.Mesh(btnGeo, mats.brass);
    btn.scale.set(1.0, 1.0, 0.65);
    btn.position.set(0, by - torsoOffsetY, bz);
    torsoGroup.add(btn);
  }

  // Tailored walnut leather belt + beveled gold buckle
  const belt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.258, 0.268, 0.084, 28)),
    mats.walnut
  );
  belt.scale.set(1.04, 1.0, 0.86);
  belt.position.y = 0.67 - torsoOffsetY;
  torsoGroup.add(belt);

  const buckle = new THREE.Mesh(track(createBeltBuckleGeometry()), mats.brass);
  buckle.position.set(0, 0.67 - torsoOffsetY, 0.238);
  torsoGroup.add(buckle);

  // Tailored Folded Coat Lapel Collar hugging the upper shoulders cleanly (well below chin/jaw)
  for (const side of [-1, 1] as const) {
    const lapelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.065, 0.972 - torsoOffsetY, -0.095),
      new THREE.Vector3(side * 0.165, 0.955 - torsoOffsetY, 0.015),
      new THREE.Vector3(side * 0.125, 0.918 - torsoOffsetY, 0.155),
      new THREE.Vector3(side * 0.042, 0.878 - torsoOffsetY, 0.215),
    ]);
    const lapel = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(lapelCurve, 14, 12, (t) =>
          THREE.MathUtils.lerp(0.03, 0.04, Math.sin(t * Math.PI))
        )
      ),
      collarMat
    );
    lapel.scale.set(1.0, 0.68, 1.0);
    lapel.castShadow = true;
    torsoGroup.add(lapel);

    // Neat tailored side pocket flap on the lower coat skirt
    const pocketFlap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.055, 0.024)),
      collarMat
    );
    pocketFlap.position.set(side * 0.205, 0.53 - torsoOffsetY, 0.215);
    pocketFlap.rotation.y = side * 0.68;
    pocketFlap.rotation.x = -0.18;
    torsoGroup.add(pocketFlap);
  }

  // Cozy neck fur muffler seated cleanly at shoulder base + shorter proportional skin neck bridge
  const neckFur = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.142, 0.024, 12, 24)),
    mats.furWhite
  );
  neckFur.rotation.x = Math.PI / 2;
  neckFur.scale.set(1.04, 0.86, 0.86);
  neckFur.position.y = 0.978 - torsoOffsetY;
  torsoGroup.add(neckFur);

  const neckBridge = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.072, 0.084, 0.13, 16)),
    mats.skin
  );
  neckBridge.position.y = 1.052 - torsoOffsetY;
  torsoGroup.add(neckBridge);

  // 3. Two-Segment Articulated Arms + Wrist Pivots (Shoulder -> Elbow Forearm -> Fur Cuff -> Wrist Hand)
  const buildArm = (
    side: -1 | 1
  ): { armPivot: THREE.Group; forearmPivot: THREE.Group; handPivot: THREE.Group } => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.25, 0.93 - torsoOffsetY, 0.015);

    // Seamless rounded shoulder cap
    const shoulderCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 14, 12)), tunicMat);
    armPivot.add(shoulderCap);

    // Upper sleeve tapering cleanly to elbow
    const upperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.014, -0.08, 0.01),
      new THREE.Vector3(side * 0.018, -0.155, 0.018),
    ]);
    const upperSleeve = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(upperCurve, 12, 16, (t) =>
          THREE.MathUtils.lerp(0.082, 0.066, t)
        )
      ),
      tunicMat
    );
    upperSleeve.castShadow = true;
    armPivot.add(upperSleeve);

    // Elbow articulation pivot (negative X bends elbow forward/up naturally)
    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(side * 0.018, -0.155, 0.018);
    armPivot.add(forearmPivot);

    const elbowCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.066, 12, 10)), tunicMat);
    forearmPivot.add(elbowCap);

    const forearmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.075, 0.012),
      new THREE.Vector3(0, -0.145, 0.025),
    ]);
    const forearmSleeve = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(forearmCurve, 12, 16, (t) =>
          THREE.MathUtils.lerp(0.066, 0.054, t)
        )
      ),
      tunicMat
    );
    forearmSleeve.castShadow = true;
    forearmPivot.add(forearmSleeve);

    const wristCuff = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.056, 0.017, 10, 18)),
      mats.furWhite
    );
    wristCuff.rotation.x = Math.PI / 2 - 0.16;
    wristCuff.position.set(0, -0.146, 0.025);
    forearmPivot.add(wristCuff);

    // Closed sleeve interior plug + natural wrist seated cleanly inside cuff
    const cuffSeal = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.05, 12, 8)),
      tunicMat
    );
    cuffSeal.scale.set(1.0, 0.35, 1.0);
    cuffSeal.position.set(0, -0.144, 0.025);
    cuffSeal.rotation.x = -0.16;
    forearmPivot.add(cuffSeal);

    const wrist = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.036, 0.018, 8, 12)),
      collarMat
    );
    wrist.position.set(0, -0.158, 0.028);
    wrist.rotation.x = -0.16;
    forearmPivot.add(wrist);

    // Cozy chunky two-part storybook winter mitten (main finger pouch + thumb + knit cuff)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.194, 0.035);
    handGroup.rotation.x = -0.12;
    forearmPivot.add(handGroup);

    const mittenBody = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.048, 0.05, 10, 16)),
      collarMat
    );
    mittenBody.scale.set(0.74, 1.05, 1.04);
    mittenBody.position.set(0, -0.012, 0);
    mittenBody.castShadow = true;
    handGroup.add(mittenBody);

    const mittenBand = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.041, 0.011, 8, 16)),
      mats.furWhite
    );
    mittenBand.rotation.x = Math.PI / 2;
    mittenBand.scale.set(0.84, 1.04, 1.0);
    mittenBand.position.set(0, 0.034, 0);
    handGroup.add(mittenBand);

    const mittenThumbBase = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.024, 10, 8)),
      collarMat
    );
    mittenThumbBase.scale.set(0.86, 1.0, 0.96);
    mittenThumbBase.position.set(-side * 0.01, -0.002, 0.036);
    handGroup.add(mittenThumbBase);

    const mittenThumb = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.022, 0.032, 8, 12)),
      collarMat
    );
    mittenThumb.position.set(-side * 0.014, -0.01, 0.048);
    mittenThumb.rotation.x = 0.62;
    mittenThumb.rotation.z = -side * 0.24;
    mittenThumb.castShadow = true;
    handGroup.add(mittenThumb);

    return { armPivot, forearmPivot, handPivot: handGroup };
  };

  const leftRig = buildArm(-1);
  const leftArm = leftRig.armPivot;
  const leftForearm = leftRig.forearmPivot;
  const leftHand = leftRig.handPivot;
  leftArm.rotation.set(-0.08, 0, -0.34);
  leftForearm.rotation.x = -0.58;
  torsoGroup.add(leftArm);

  const rightRig = buildArm(1);
  const rightArm = rightRig.armPivot;
  const rightForearm = rightRig.forearmPivot;
  const rightHand = rightRig.handPivot;
  if (opts.wavePose) {
    rightArm.rotation.set(-0.18, 0, 2.05);
    rightForearm.rotation.x = -0.45;
  } else {
    rightArm.rotation.set(-0.08, 0, 0.34);
    rightForearm.rotation.x = -0.58;
  }
  torsoGroup.add(rightArm);

  // 4. Sculpted Storybook Head, Layered Blinking Eyes, Warm Face, Hair Locks & Ears
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.202 - torsoOffsetY;
  torsoGroup.add(headGroup);

  // Organic egg-shaped sculpted cranium -> smooth full cheeks -> clean chin clearing collar
  const headProfile = [
    new THREE.Vector2(0.0, -0.184),
    new THREE.Vector2(0.088, -0.172),
    new THREE.Vector2(0.174, -0.128),
    new THREE.Vector2(0.232, -0.055),
    new THREE.Vector2(0.238, 0.04),
    new THREE.Vector2(0.218, 0.145),
    new THREE.Vector2(0.15, 0.22),
    new THREE.Vector2(0.0, 0.245),
  ];
  const sampleHeadRadius = (y: number): number => {
    for (let i = 0; i < headProfile.length - 1; i++) {
      const a = headProfile[i];
      const b = headProfile[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = (y - a.y) / Math.max(0.0001, b.y - a.y);
        return THREE.MathUtils.lerp(a.x, b.x, t);
      }
    }
    return 0.2;
  };

  const headMesh = new THREE.Mesh(track(new THREE.LatheGeometry(headProfile, 28)), mats.skin);
  headMesh.scale.set(0.98, 1.0, 0.94);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Delicate chin rounding seated cleanly above neck & fur muffler
  const chinRound = new THREE.Mesh(track(new THREE.SphereGeometry(0.074, 16, 12)), mats.skin);
  chinRound.scale.set(1.02, 0.62, 0.72);
  chinRound.position.set(0, -0.132, 0.106);
  headGroup.add(chinRound);

  // Subtle nasal bridge & warm upturned button nose
  const noseBridge = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.02, 0.042, 6, 10)),
    mats.skin
  );
  noseBridge.position.set(0, 0.015, 0.212);
  noseBridge.rotation.x = -0.35;
  headGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 16, 12)), noseWarmMat);
  noseTip.scale.set(1.08, 0.88, 0.92);
  noseTip.position.set(0, -0.012, 0.238);
  headGroup.add(noseTip);

  let leftEyelid!: THREE.Group;
  let rightEyelid!: THREE.Group;

  const scleraGeo = track(new THREE.SphereGeometry(0.043, 16, 12));
  const irisGeo = track(new THREE.SphereGeometry(0.028, 14, 10));
  const pupilGeo = track(new THREE.SphereGeometry(0.016, 12, 10));
  const glintBigGeo = track(new THREE.SphereGeometry(0.0052, 8, 8));
  const glintSmallGeo = track(new THREE.SphereGeometry(0.0028, 6, 6));
  const eyelidDomeGeo = track(
    new THREE.SphereGeometry(0.048, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)
  );
  const lashRimGeo = track(new THREE.TorusGeometry(0.0475, 0.0042, 6, 20, Math.PI));
  const creaseRimGeo = track(new THREE.TorusGeometry(0.048, 0.0028, 6, 18, Math.PI * 0.9));
  const lowerLidGeo = track(new THREE.TorusGeometry(0.045, 0.0035, 6, 18, Math.PI * 0.85));

  for (const side of [-1, 1] as const) {
    // Soft radial blush patch projected flush onto the cheek curvature (zero protrusion)
    const blushGeo = track(new THREE.PlaneGeometry(0.088, 0.06, 6, 4));
    const bPos = blushGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const px = bPos.getX(i);
      const py = bPos.getY(i);
      const yVal = -0.036 + py;
      const ang = side * 0.52 + px * 4.4;
      const r = sampleHeadRadius(yVal);
      const vx = Math.sin(ang) * (r * 0.98 + 0.0022);
      const vz = Math.cos(ang) * (r * 0.94 + 0.0022);
      bPos.setXYZ(i, vx, yVal, vz);
    }
    blushGeo.computeVertexNormals();
    const blush = new THREE.Mesh(blushGeo, cheekBlushMat);
    headGroup.add(blush);

    // Sculpted pointed elf ear with inner concha depth
    const earCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.208, 0.0, -0.01),
      new THREE.Vector3(side * 0.295, 0.038, -0.042),
      new THREE.Vector3(side * 0.375, 0.105, -0.082),
    ]);
    const ear = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(earCurve, 14, 14, (t) => THREE.MathUtils.lerp(0.056, 0.007, t))
      ),
      mats.skin
    );
    ear.scale.set(1.0, 1.08, 0.58);
    headGroup.add(ear);

    const innerEar = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.222, 0.004, 0.005),
            new THREE.Vector3(side * 0.295, 0.04, -0.025),
            new THREE.Vector3(side * 0.34, 0.08, -0.052),
          ]),
          10,
          10,
          (t) => THREE.MathUtils.lerp(0.032, 0.006, t)
        )
      ),
      earInnerMat
    );
    innerEar.scale.set(1.0, 0.9, 0.4);
    headGroup.add(innerEar);

    // Expressive Layered Eye Socket Group (angled slightly outward along face curve)
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.082, 0.038, 0.196);
    eyeSocket.rotation.y = side * 0.18;
    headGroup.add(eyeSocket);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.0, 1.12, 0.55);
    eyeSocket.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.scale.set(1.0, 1.08, 0.42);
    iris.position.set(-side * 0.003, 0, 0.014);
    eyeSocket.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, mats.darkCoal);
    pupil.scale.set(1.0, 1.08, 0.4);
    pupil.position.set(-side * 0.003, 0, 0.019);
    eyeSocket.add(pupil);

    const glintA = new THREE.Mesh(glintBigGeo, scleraMat);
    glintA.position.set(0.008, 0.010, 0.021);
    eyeSocket.add(glintA);

    const glintB = new THREE.Mesh(glintSmallGeo, scleraMat);
    glintB.position.set(-0.008, -0.007, 0.020);
    eyeSocket.add(glintB);

    // Subtle lower eyelid rim framing the bottom of the eye socket
    const lowerLid = new THREE.Mesh(lowerLidGeo, elfEyelidMat);
    lowerLid.position.set(0, -0.018, 0.016);
    lowerLid.rotation.set(Math.PI * 0.5 - 0.22, 0, Math.PI);
    lowerLid.scale.set(1.04, 0.65, 0.82);
    eyeSocket.add(lowerLid);

    // Articulated Upper Eyelid + Dark Lash Rim + Crease Fold (Fully Opaque, Double-Sided)
    const eyelidPivot = new THREE.Group();
    eyelidPivot.position.set(0, 0.003, -0.002);
    eyelidPivot.rotation.x = -0.62;
    eyeSocket.add(eyelidPivot);

    const eyelidMesh = new THREE.Mesh(eyelidDomeGeo, elfEyelidMat);
    eyelidMesh.scale.set(1.04, 1.14, 0.82);
    eyelidPivot.add(eyelidMesh);

    // Thick protective dark lash rim along the eyelid leading edge
    const lashRim = new THREE.Mesh(lashRimGeo, lashMat);
    lashRim.scale.set(1.04, 1.0, 0.82);
    lashRim.rotation.x = Math.PI / 2;
    eyelidPivot.add(lashRim);

    // Subtle sculpted upper eyelid crease
    const creaseRim = new THREE.Mesh(creaseRimGeo, creaseMat);
    creaseRim.scale.set(1.045, 1.0, 0.825);
    creaseRim.rotation.set(Math.PI / 2 - 0.28, 0, 0);
    eyelidPivot.add(creaseRim);

    if (side === -1) leftEyelid = eyelidPivot;
    else rightEyelid = eyelidPivot;

    // Tapered Arched Eyebrow nestled along the brow ridge
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.044, 0.095, 0.214),
      new THREE.Vector3(side * 0.084, 0.114, 0.205),
      new THREE.Vector3(side * 0.128, 0.096, 0.178),
    ]);
    const brow = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(browCurve, 10, 10, (t) =>
          Math.sin(t * Math.PI) * 0.009 + 0.007
        )
      ),
      hairMat
    );
    headGroup.add(brow);
  }

  // Gentle Warm Closed Smile hugging the facial curve (no protruding teeth bar)
  if (!opts.withBeard) {
    const facePoint = (ang: number, y: number, offset = 0.002): THREE.Vector3 => {
      const r = sampleHeadRadius(y);
      return new THREE.Vector3(
        Math.sin(ang) * (r * 0.98 + offset),
        y,
        Math.cos(ang) * (r * 0.94 + offset)
      );
    };

    const smileCurve = new THREE.CatmullRomCurve3([
      facePoint(-0.22, -0.072, 0.0022),
      facePoint(-0.11, -0.086, 0.0024),
      facePoint(0, -0.091, 0.0026),
      facePoint(0.11, -0.086, 0.0024),
      facePoint(0.22, -0.072, 0.0022),
    ]);
    const smileLine = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(smileCurve, 16, 10, (t) =>
          THREE.MathUtils.lerp(0.0018, 0.0044, Math.sin(t * Math.PI))
        )
      ),
      mouthLineMat
    );
    headGroup.add(smileLine);

    const lowerLipCurve = new THREE.CatmullRomCurve3([
      facePoint(-0.12, -0.098, 0.0016),
      facePoint(0, -0.104, 0.0028),
      facePoint(0.12, -0.098, 0.0016),
    ]);
    const lowerLip = new THREE.Mesh(
      track(
        createTaperedCurveGeometry(lowerLipCurve, 12, 10, (t) =>
          THREE.MathUtils.lerp(0.0012, 0.0048, Math.sin(t * Math.PI))
        )
      ),
      lipWarmMat
    );
    headGroup.add(lowerLip);
  }

  // Sculpted Fitted Hair Cap, Swept Bangs, Temple Locks & Feathered Nape (no protruding sphere)
  const hairShellGeo = new THREE.BufferGeometry();
  const segPhi = 26;
  const segV = 10;
  const phiStart = 0.43 * Math.PI;
  const phiEnd = 1.57 * Math.PI;
  const shellPositions: number[] = [];
  const shellIndices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let ip = 0; ip <= segPhi; ip++) {
      const u = ip / segPhi;
      const phi = THREE.MathUtils.lerp(phiStart, phiEnd, u);
      const distFromBack = Math.abs(phi - Math.PI);
      const backWeight = Math.max(0, Math.cos(distFromBack * 0.85));
      const earArch = Math.exp(-Math.pow((distFromBack - 0.48 * Math.PI) / 0.14, 2));

      const yTop = 0.175;
      const yBot = -0.025 - backWeight * 0.088 + earArch * 0.052;
      const y = THREE.MathUtils.lerp(yTop, yBot, v);

      const baseR = sampleHeadRadius(y);
      const strandRipple = Math.sin(phi * 16) * 0.0038 * Math.sin(v * Math.PI);
      const edgeTaper = Math.sin(Math.min(1, (1 - v) * 2.5) * Math.PI * 0.5);
      const hairThick = (0.015 + strandRipple) * (0.2 + 0.8 * edgeTaper);

      const rx = baseR * 0.985 + hairThick;
      const rz = baseR * 0.945 + hairThick;
      shellPositions.push(Math.sin(phi) * rx, y, Math.cos(phi) * rz);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let ip = 0; ip < segPhi; ip++) {
      const a = iv * (segPhi + 1) + ip;
      const b = a + 1;
      const c = a + (segPhi + 1);
      const d = c + 1;
      shellIndices.push(a, c, b, b, c, d);
    }
  }
  hairShellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPositions, 3));
  hairShellGeo.setIndex(shellIndices);
  hairShellGeo.computeVertexNormals();
  track(hairShellGeo);

  const hairShellMesh = new THREE.Mesh(hairShellGeo, hairMat);
  hairShellMesh.castShadow = true;
  headGroup.add(hairShellMesh);

  // Swept layered front bangs & temple framing locks hugging the brow contour
  const hairLockSpecs: Array<{ pts: THREE.Vector3[]; maxR: number; minR: number }> = [
    // Swept center-right main fringe lock
    {
      pts: [
        new THREE.Vector3(-0.075, 0.175, 0.176),
        new THREE.Vector3(-0.012, 0.145, 0.212),
        new THREE.Vector3(0.068, 0.118, 0.205),
      ],
      maxR: 0.024,
      minR: 0.005,
    },
    // Soft secondary brow lock
    {
      pts: [
        new THREE.Vector3(0.035, 0.172, 0.184),
        new THREE.Vector3(0.095, 0.138, 0.194),
        new THREE.Vector3(0.138, 0.105, 0.175),
      ],
      maxR: 0.02,
      minR: 0.005,
    },
    // Left brow parting lock
    {
      pts: [
        new THREE.Vector3(-0.105, 0.168, 0.165),
        new THREE.Vector3(-0.125, 0.132, 0.186),
        new THREE.Vector3(-0.088, 0.105, 0.202),
      ],
      maxR: 0.021,
      minR: 0.005,
    },
    // Left & right sculpted temple locks sweeping smoothly past the front of the ears
    {
      pts: [
        new THREE.Vector3(-0.185, 0.135, 0.082),
        new THREE.Vector3(-0.206, 0.078, 0.062),
        new THREE.Vector3(-0.192, 0.025, 0.038),
      ],
      maxR: 0.022,
      minR: 0.006,
    },
    {
      pts: [
        new THREE.Vector3(0.185, 0.135, 0.082),
        new THREE.Vector3(0.206, 0.078, 0.062),
        new THREE.Vector3(0.192, 0.025, 0.038),
      ],
      maxR: 0.022,
      minR: 0.006,
    },
  ];
  for (const spec of hairLockSpecs) {
    const lockGeo = track(
      createTaperedCurveGeometry(
        new THREE.CatmullRomCurve3(spec.pts),
        10,
        10,
        (t) => THREE.MathUtils.lerp(spec.maxR, spec.minR, Math.pow(t, 0.8))
      )
    );
    const lockMesh = new THREE.Mesh(lockGeo, hairMat);
    lockMesh.castShadow = true;
    headGroup.add(lockMesh);
  }

  // Subtle feathered nape tufts hugging the back hairline contour smoothly
  for (let n = -2; n <= 2; n++) {
    const ang = Math.PI + n * 0.24;
    const yStart = -0.055;
    const yMid = -0.095;
    const yTip = -0.128 + Math.abs(n) * 0.01;
    const r0 = sampleHeadRadius(yStart) + 0.008;
    const r1 = sampleHeadRadius(yMid) + 0.009;
    const r2 = sampleHeadRadius(yTip) + 0.004;
    const tuftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.sin(ang) * r0 * 0.985, yStart, Math.cos(ang) * r0 * 0.945),
      new THREE.Vector3(Math.sin(ang) * r1 * 0.985, yMid, Math.cos(ang) * r1 * 0.945),
      new THREE.Vector3(Math.sin(ang * 1.01) * r2 * 0.985, yTip, Math.cos(ang) * r2 * 0.945),
    ]);
    const tuftGeo = track(
      createTaperedCurveGeometry(tuftCurve, 8, 8, (t) =>
        THREE.MathUtils.lerp(0.018, 0.004, Math.pow(t, 0.75))
      )
    );
    const tuftMesh = new THREE.Mesh(tuftGeo, hairMat);
    headGroup.add(tuftMesh);
  }

  // Layered Curly Beard & Mustache when requested (draping cleanly in front of coat collar)
  if (opts.withBeard) {
    const beardGroup = new THREE.Group();
    beardGroup.position.set(0, -0.036, 0.032);
    headGroup.add(beardGroup);

    const beardProfile = [
      new THREE.Vector2(0.0, -0.3),
      new THREE.Vector2(0.048, -0.272),
      new THREE.Vector2(0.112, -0.195),
      new THREE.Vector2(0.165, -0.1),
      new THREE.Vector2(0.18, -0.015),
      new THREE.Vector2(0.0, 0.0),
    ];
    const mainBeard = new THREE.Mesh(track(new THREE.LatheGeometry(beardProfile, 22)), hairMat);
    mainBeard.position.set(0, -0.025, 0.112);
    mainBeard.scale.set(1.02, 1.0, 0.64);
    mainBeard.rotation.x = -0.22;
    mainBeard.castShadow = true;
    beardGroup.add(mainBeard);

    // Sculpted layered beard curls along bottom and cheeks
    const curlGeo = track(new THREE.SphereGeometry(0.065, 12, 10));
    for (const [cx, cy, cz, sx] of [
      [-0.085, -0.155, 0.162, 1.0],
      [0.085, -0.155, 0.162, 1.0],
      [0, -0.225, 0.155, 1.15],
      [-0.145, -0.055, 0.132, 0.88],
      [0.145, -0.055, 0.132, 0.88],
    ]) {
      const curl = new THREE.Mesh(curlGeo, hairMat);
      curl.scale.set(sx, 1.15, 0.78);
      curl.position.set(cx, cy, cz);
      beardGroup.add(curl);
    }

    // Playful curled-tip handlebar mustache
    for (const side of [-1, 1]) {
      const stacheCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.012, 0.224),
        new THREE.Vector3(side * 0.062, -0.025, 0.222),
        new THREE.Vector3(side * 0.115, -0.012, 0.195),
        new THREE.Vector3(side * 0.138, 0.014, 0.176),
      ]);
      beardGroup.add(
        new THREE.Mesh(
          track(
            createTaperedCurveGeometry(stacheCurve, 14, 12, (t) =>
              THREE.MathUtils.lerp(0.032, 0.01, t)
            )
          ),
          hairMat
        )
      );
    }
  }

  // 5. Single Continuous Seamless Slouchy Elf Hat + Fur Brim + Holly Accent
  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(0, 0.14, -0.015);
  hatAnchor.rotation.x = -0.14;
  headGroup.add(hatAnchor);

  const hatBrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.225, 0.058, 14, 28)),
    mats.furWhite
  );
  hatBrim.rotation.x = Math.PI / 2;
  hatAnchor.add(hatBrim);

  // Entire hat crown built as ONE continuous seamless mesh pivoted gently inside the fur brim
  const hatTipPivot = new THREE.Group();
  hatTipPivot.position.set(0, 0, 0);
  hatAnchor.add(hatTipPivot);

  const hatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.032, 0),
    new THREE.Vector3(0.014, 0.14, -0.02),
    new THREE.Vector3(0.052, 0.3, -0.068),
    new THREE.Vector3(0.11, 0.415, -0.148),
    new THREE.Vector3(0.168, 0.445, -0.255),
  ]);
  const hatMesh = new THREE.Mesh(
    track(
      createTaperedCurveGeometry(hatCurve, 32, 24, (t) =>
        THREE.MathUtils.lerp(0.222, 0.018, Math.pow(t, 0.78))
      )
    ),
    hatMat
  );
  hatMesh.castShadow = true;
  hatTipPivot.add(hatMesh);

  const pom = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 14, 12)), mats.furWhite);
  pom.position.copy(hatCurve.getPoint(1));
  hatTipPivot.add(pom);

  // Festive holly leaves + berries tucked neatly on the hat brim
  const hollyGroup = new THREE.Group();
  hollyGroup.position.set(0.2, 0.02, 0.16);
  hollyGroup.rotation.y = 0.72;
  hatAnchor.add(hollyGroup);

  const leafGeo = track(new THREE.SphereGeometry(0.036, 10, 8));
  const berryGeo = track(new THREE.SphereGeometry(0.015, 8, 8));
  for (const angle of [-0.45, 0.45]) {
    const leaf = new THREE.Mesh(leafGeo, mats.ribbonGreen);
    leaf.scale.set(0.55, 1.35, 0.22);
    leaf.rotation.z = angle;
    leaf.position.set(Math.sin(angle) * 0.024, 0.02, 0);
    hollyGroup.add(leaf);
  }
  for (const [bx, by, bz] of [
    [-0.014, 0, 0.02],
    [0.014, 0, 0.02],
    [0, 0.018, 0.023],
  ]) {
    const berry = new THREE.Mesh(berryGeo, mats.festiveRed);
    berry.position.set(bx, by, bz);
    hollyGroup.add(berry);
  }

  return {
    group,
    torsoGroup,
    headGroup,
    leftArm,
    leftForearm,
    leftHand,
    rightArm,
    rightForearm,
    rightHand,
    leftLeg,
    leftKnee,
    leftFoot,
    rightLeg,
    rightKnee,
    rightFoot,
    leftEyelid,
    rightEyelid,
    hatTipPivot,
    disposables,
  };
}

export interface ReindeerOptions {
  isRudolph?: boolean;
  antlerVariant?: 'majestic' | 'graceful' | 'spry';
  harnessColor?: 'crimson' | 'emerald' | 'gold';
  coatTone?: 'chestnut' | 'caribou' | 'tawny';
  hasSaddleBlanket?: boolean;
}

export function createReindeer(
  mats: SharedSceneMaterials,
  options: ReindeerOptions = {}
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  legs: {
    fl: ReindeerLegRig;
    fr: ReindeerLegRig;
    bl: ReindeerLegRig;
    br: ReindeerLegRig;
  };
} {
  const {
    isRudolph = false,
    antlerVariant = 'majestic',
    harnessColor = 'crimson',
    coatTone = 'chestnut',
    hasSaddleBlanket = true,
  } = options;

  const group = new THREE.Group();
  group.name = isRudolph ? 'Rena_Rodolfo' : 'Rena_Natalina';

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Distinct coat & velvet materials based on reindeer role & personality
  const coatColorHex =
    coatTone === 'caribou' ? 0x543728 : coatTone === 'tawny' ? 0x764b32 : 0x643f29;
  const coatMat = mats.reindeerBrown.clone();
  coatMat.color.setHex(coatColorHex);

  const darkMuzzleMat = mats.reindeerBrown.clone();
  darkMuzzleMat.color.setHex(0x322016);
  darkMuzzleMat.roughness = 0.58;

  const harnessMat =
    harnessColor === 'emerald'
      ? mats.elfGreen
      : harnessColor === 'gold'
        ? mats.goldStar
        : mats.festiveRed;

  const blanketColorHex =
    harnessColor === 'emerald' ? 0x145a32 : harnessColor === 'gold' ? 0x854d0e : 0x9f1239;
  const blanketMat = new THREE.MeshStandardMaterial({
    color: blanketColorHex,
    roughness: 0.38,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  // 1. Sculpted Athletic Torso (high withers, deep brisket, dorsal saddle curve & rounded haunches)
  const torsoProfile = [
    new THREE.Vector2(0.0, -0.66),
    new THREE.Vector2(0.2, -0.62),
    new THREE.Vector2(0.36, -0.48),
    new THREE.Vector2(0.42, -0.26),
    new THREE.Vector2(0.36, -0.02),
    new THREE.Vector2(0.43, 0.22),
    new THREE.Vector2(0.39, 0.44),
    new THREE.Vector2(0.25, 0.58),
    new THREE.Vector2(0.0, 0.63),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 48);
  torsoGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(torsoGeo, coatMat);
  body.scale.set(0.74, 1.05, 1.0);
  body.position.set(0, 1.08, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyGroup.add(body);

  // Soft cream underbelly blending smoothly beneath the ribcage
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.31, 32, 24), mats.reindeerCream);
  belly.scale.set(0.7, 0.68, 1.48);
  belly.position.set(0, 0.87, -0.02);
  bodyGroup.add(belly);

  // Anatomical shoulder blades (scapula) & rounded muscular haunches
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.205, 26, 20), coatMat);
    shoulder.scale.set(0.62, 1.05, 0.88);
    shoulder.position.set(side * 0.165, 1.03, 0.36);
    shoulder.castShadow = true;
    bodyGroup.add(shoulder);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.225, 28, 22), coatMat);
    haunch.scale.set(0.68, 1.1, 0.96);
    haunch.position.set(side * 0.165, 1.05, -0.38);
    haunch.castShadow = true;
    bodyGroup.add(haunch);
  }

  // Multi-lobed lush winter chest ruff / bib cascading down the brisket
  const ruffProfile = [
    new THREE.Vector2(0.0, -0.32),
    new THREE.Vector2(0.12, -0.26),
    new THREE.Vector2(0.23, -0.08),
    new THREE.Vector2(0.26, 0.12),
    new THREE.Vector2(0.19, 0.28),
    new THREE.Vector2(0.0, 0.32),
  ];
  const chestRuff = new THREE.Mesh(new THREE.LatheGeometry(ruffProfile, 36), mats.reindeerCream);
  chestRuff.scale.set(0.96, 1.04, 0.76);
  chestRuff.position.set(0, 1.06, 0.49);
  chestRuff.rotation.x = 0.24;
  chestRuff.castShadow = true;
  bodyGroup.add(chestRuff);

  // Extra soft fleece side tufts on lower chest
  for (const side of [-1, 1]) {
    const ruffFlank = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), mats.reindeerCream);
    ruffFlank.scale.set(0.55, 1.1, 0.8);
    ruffFlank.position.set(side * 0.14, 0.98, 0.44);
    bodyGroup.add(ruffFlank);
  }

  // 2. Sculpted Hoof & Leg Geometry (anatomical joints grounded at local y = 0)
  const hoofProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.064, 0.048),
    new THREE.Vector2(0.049, 0.1),
    new THREE.Vector2(0.0, 0.1),
  ];
  const hoofGeo = new THREE.LatheGeometry(hoofProfile, 24);
  const kneeCapGeo = new THREE.SphereGeometry(0.054, 16, 12);
  const hockCapGeo = new THREE.SphereGeometry(0.064, 16, 12);
  const dewclawGeo = new THREE.ConeGeometry(0.018, 0.045, 10);
  dewclawGeo.rotateX(Math.PI / 2);

  // Articulated Front Legs (shoulder pivot -> upper leg -> knee pivot -> cannon -> fetlock sock -> cleft hoof)
  const buildFrontLeg = (side: -1 | 1): ReindeerLegRig => {
    const x = side * 0.185;
    const upper = new THREE.Group();
    upper.position.set(x, 1.02, 0.39);
    bodyGroup.add(upper);

    const upperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.02),
      new THREE.Vector3(-side * 0.007, -0.3, -0.06),
      new THREE.Vector3(-side * 0.011, -0.58, 0.0),
    ]);
    const upperMesh = new THREE.Mesh(
      createTaperedCurveGeometry(upperCurve, 18, 20, (t) =>
        THREE.MathUtils.lerp(0.135, 0.052, Math.pow(t, 0.85))
      ),
      coatMat
    );
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    upper.add(upperMesh);

    const lower = new THREE.Group();
    lower.position.set(-side * 0.011, -0.58, 0.0);
    upper.add(lower);

    const kneeCap = new THREE.Mesh(kneeCapGeo, coatMat);
    lower.add(kneeCap);

    const lowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.01, 0),
      new THREE.Vector3(0, -0.29, 0.01),
      new THREE.Vector3(0, -0.36, 0.03),
    ]);
    const lowerMesh = new THREE.Mesh(
      createTaperedCurveGeometry(lowerCurve, 16, 18, (t) =>
        THREE.MathUtils.lerp(0.05, 0.045, t) + Math.sin(t * Math.PI) * 0.008
      ),
      coatMat
    );
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    lower.add(lowerMesh);

    // Soft white fur coronet sock above hoof
    const sock = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.016, 12, 20), mats.reindeerCream);
    sock.rotation.x = Math.PI / 2;
    sock.position.set(0, -0.37, 0.035);
    lower.add(sock);

    // Cleft dark caribou hoof
    const hoof = new THREE.Mesh(hoofGeo, mats.darkCoal);
    hoof.scale.set(0.94, 1.0, 1.25);
    hoof.position.set(0, -0.44, 0.045);
    hoof.castShadow = true;
    lower.add(hoof);

    // Cleft divider groove in front of hoof
    const cleftGroove = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.035), coatMat);
    cleftGroove.position.set(0, -0.41, 0.115);
    lower.add(cleftGroove);

    // Small rear dewclaw
    const dewclaw = new THREE.Mesh(dewclawGeo, mats.darkCoal);
    dewclaw.position.set(0, -0.36, -0.02);
    dewclaw.rotation.x = -0.55;
    lower.add(dewclaw);

    return { upper, lower };
  };

  // Articulated Hind Legs (hip pivot -> thigh -> hock pivot -> cannon -> fetlock sock -> cleft hoof)
  const buildHindLeg = (side: -1 | 1): ReindeerLegRig => {
    const x = side * 0.19;
    const upper = new THREE.Group();
    upper.position.set(x, 1.04, -0.38);
    bodyGroup.add(upper);

    const upperCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(-side * 0.004, -0.3, 0.08),
      new THREE.Vector3(-side * 0.01, -0.56, -0.12),
    ]);
    const upperMesh = new THREE.Mesh(
      createTaperedCurveGeometry(upperCurve, 20, 20, (t) =>
        THREE.MathUtils.lerp(0.162, 0.064, Math.pow(t, 0.85))
      ),
      coatMat
    );
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    upper.add(upperMesh);

    const lower = new THREE.Group();
    lower.position.set(-side * 0.01, -0.56, -0.12);
    upper.add(lower);

    const hockCap = new THREE.Mesh(hockCapGeo, coatMat);
    lower.add(hockCap);

    const lowerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.01, 0),
      new THREE.Vector3(0, -0.33, 0.11),
      new THREE.Vector3(0, -0.4, 0.13),
    ]);
    const lowerMesh = new THREE.Mesh(
      createTaperedCurveGeometry(lowerCurve, 16, 18, (t) =>
        THREE.MathUtils.lerp(0.062, 0.045, t) + Math.sin(t * Math.PI) * 0.008
      ),
      coatMat
    );
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    lower.add(lowerMesh);

    // Soft white fur coronet sock above hoof
    const sock = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.016, 12, 20), mats.reindeerCream);
    sock.rotation.x = Math.PI / 2;
    sock.position.set(0, -0.41, 0.135);
    lower.add(sock);

    // Cleft dark caribou hoof
    const hoof = new THREE.Mesh(hoofGeo, mats.darkCoal);
    hoof.scale.set(0.94, 1.0, 1.25);
    hoof.position.set(0, -0.48, 0.145);
    hoof.castShadow = true;
    lower.add(hoof);

    const cleftGroove = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.035), coatMat);
    cleftGroove.position.set(0, -0.45, 0.215);
    lower.add(cleftGroove);

    const dewclaw = new THREE.Mesh(dewclawGeo, mats.darkCoal);
    dewclaw.position.set(0, -0.4, 0.075);
    dewclaw.rotation.x = -0.55;
    lower.add(dewclaw);

    return { upper, lower };
  };

  const legs = {
    fl: buildFrontLeg(-1),
    fr: buildFrontLeg(1),
    bl: buildHindLeg(-1),
    br: buildHindLeg(1),
  };

  // 3. Fitted Festive Saddle Blanket (Barda) with Gold Brocade Trim, Under-Belly Cinch & Crupper
  if (hasSaddleBlanket) {
    const blanketCyl = new THREE.CylinderGeometry(
      0.42,
      0.44,
      0.64,
      28,
      1,
      true,
      -Math.PI * 0.38,
      Math.PI * 0.76
    );
    blanketCyl.rotateX(-Math.PI / 2);
    const blanketMesh = new THREE.Mesh(blanketCyl, blanketMat);
    blanketMesh.position.set(0, 1.06, -0.04);
    blanketMesh.castShadow = true;
    bodyGroup.add(blanketMesh);

    // Fine gold cord piping running around both side hems of the blanket
    for (const side of [-1, 1]) {
      const hemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.38, 1.18, 0.27),
        new THREE.Vector3(side * 0.41, 1.15, 0.0),
        new THREE.Vector3(side * 0.4, 1.17, -0.34),
      ]);
      const hemTrim = new THREE.Mesh(
        new THREE.TubeGeometry(hemCurve, 20, 0.016, 10, false),
        mats.brass
      );
      bodyGroup.add(hemTrim);

      // Gold star rivets on blanket corners
      for (const bz of [0.26, -0.33]) {
        const starRivet = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), mats.brass);
        starRivet.position.set(side * 0.39, 1.18, bz);
        bodyGroup.add(starRivet);
      }
    }

    // Front & rear blanket gold border arches
    const frontArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.38, 1.18, 0.27),
      new THREE.Vector3(0, 1.49, 0.28),
      new THREE.Vector3(0.38, 1.18, 0.27),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(frontArchCurve, 24, 0.016, 10, false), mats.brass));

    const rearArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.4, 1.17, -0.34),
      new THREE.Vector3(0, 1.48, -0.35),
      new THREE.Vector3(0.4, 1.17, -0.34),
    ]);
    bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rearArchCurve, 24, 0.016, 10, false), mats.brass));

    // Leather belly cinch strap (girth) securing the saddle blanket firmly
    const cinchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.39, 1.16, 0.0),
      new THREE.Vector3(-0.35, 0.88, 0.0),
      new THREE.Vector3(0, 0.77, 0.0),
      new THREE.Vector3(0.35, 0.88, 0.0),
      new THREE.Vector3(0.39, 1.16, 0.0),
    ]);
    const cinch = new THREE.Mesh(new THREE.TubeGeometry(cinchCurve, 24, 0.018, 10, false), harnessMat);
    bodyGroup.add(cinch);

    const cinchBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.03), mats.brass);
    cinchBuckle.position.set(-0.37, 0.98, 0.0);
    bodyGroup.add(cinchBuckle);
  }

  // 4. Snug Contoured Leather Breastcollar (Peitoral de Arreio) & Hanging Brass Sleigh Bells
  // Contoured curve passing from withers across the chest ruff
  const collarCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 1.44, 0.28),
      new THREE.Vector3(0.24, 1.22, 0.47),
      new THREE.Vector3(0.19, 0.98, 0.61),
      new THREE.Vector3(0, 0.91, 0.66),
      new THREE.Vector3(-0.19, 0.98, 0.61),
      new THREE.Vector3(-0.24, 1.22, 0.47),
    ],
    true
  );
  const collar = new THREE.Mesh(new THREE.TubeGeometry(collarCurve, 48, 0.042, 16, true), harnessMat);
  collar.castShadow = true;
  bodyGroup.add(collar);

  // Center chest ornate brass rosette & holly spray where breast straps join
  const rosetteCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.03, 24), mats.brass);
  rosetteCenter.rotation.x = Math.PI / 2;
  rosetteCenter.position.set(0, 0.91, 0.685);
  bodyGroup.add(rosetteCenter);

  const rosetteStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), mats.goldStar);
  rosetteStar.position.set(0, 0.91, 0.705);
  bodyGroup.add(rosetteStar);

  // Center festive holly leaves & red berries
  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), mats.pineGreen);
    leaf.scale.set(0.65, 1.25, 0.35);
    leaf.position.set(side * 0.045, 0.95, 0.69);
    leaf.rotation.z = side * 0.65;
    bodyGroup.add(leaf);
  }
  const berry = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), mats.festiveRed);
  berry.position.set(0, 0.945, 0.71);
  bodyGroup.add(berry);

  // Five Artisan Brass Sleigh Bells (Guizos de Trenó) suspended cleanly with eyelets & sound slits
  const bellSpecs: Array<[number, number, number, number]> = [
    [-0.18, 0.96, 0.63, -0.35],
    [-0.08, 0.88, 0.67, -0.15],
    [0.0, 0.83, 0.685, 0.0],
    [0.08, 0.88, 0.67, 0.15],
    [0.18, 0.96, 0.63, 0.35],
  ];

  const bellSphereGeo = new THREE.SphereGeometry(0.052, 20, 16);
  const bellEyeletGeo = new THREE.TorusGeometry(0.016, 0.006, 8, 16);
  const bellBandGeo = new THREE.TorusGeometry(0.052, 0.007, 8, 20);

  for (const [bx, by, bz, rotZ] of bellSpecs) {
    const bellGroup = new THREE.Group();
    bellGroup.position.set(bx, by, bz);
    bellGroup.rotation.z = rotZ;
    bodyGroup.add(bellGroup);

    // Leather mounting tab + brass rivet
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.045, 0.016), harnessMat);
    tab.position.set(0, 0.042, 0);
    bellGroup.add(tab);

    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 8), mats.brass);
    rivet.position.set(0, 0.046, 0.01);
    bellGroup.add(rivet);

    // Top suspension eyelet
    const eyelet = new THREE.Mesh(bellEyeletGeo, mats.brass);
    eyelet.position.set(0, 0.026, 0);
    bellGroup.add(eyelet);

    // Spherical brass bell body
    const bellBody = new THREE.Mesh(bellSphereGeo, mats.brass);
    bellBody.castShadow = true;
    bellGroup.add(bellBody);

    // Equatorial embossed seam ring
    const bellBand = new THREE.Mesh(bellBandGeo, mats.brass);
    bellGroup.add(bellBand);

    // Sound slit opening on lower half of bell
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.042), mats.darkCoal);
    slit.position.set(0, -0.028, 0);
    bellGroup.add(slit);
  }

  // 5. Graceful S-Curved Tapered Neck with soft ventral throat ruff
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.14, 0.42);
  bodyGroup.add(neckGroup);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.34, 0.11),
    new THREE.Vector3(0, 0.64, 0.22),
    new THREE.Vector3(0, 0.78, 0.25),
  ]);
  const neckGeo = createTaperedCurveGeometry(neckCurve, 32, 32, (t) =>
    THREE.MathUtils.lerp(0.25, 0.142, Math.pow(t, 0.85))
  );
  const neck = new THREE.Mesh(neckGeo, coatMat);
  neck.scale.set(0.86, 1.0, 1.04);
  neck.castShadow = true;
  neckGroup.add(neck);

  // Ventral throat ruff contouring the underside of the neck
  const throatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, 0.14),
    new THREE.Vector3(0, 0.34, 0.26),
    new THREE.Vector3(0, 0.62, 0.35),
  ]);
  const throatRuff = new THREE.Mesh(
    createTaperedCurveGeometry(throatCurve, 16, 16, (t) => THREE.MathUtils.lerp(0.12, 0.045, t)),
    mats.reindeerCream
  );
  throatRuff.scale.set(0.72, 1.0, 0.9);
  neckGroup.add(throatRuff);

  // Soft Perky Tail with Fluffy White Underside
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 1.25, -0.62);
  tailGroup.rotation.x = -0.88;
  bodyGroup.add(tailGroup);

  const tailProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.095, 0.08),
    new THREE.Vector2(0.078, 0.18),
    new THREE.Vector2(0.0, 0.25),
  ];
  const tailWhite = new THREE.Mesh(new THREE.LatheGeometry(tailProfile, 24), mats.reindeerCream);
  tailWhite.scale.set(0.86, 1.0, 1.1);
  tailGroup.add(tailWhite);

  const tailTop = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), coatMat);
  tailTop.scale.set(0.75, 1.1, 0.42);
  tailTop.position.set(0, 0.12, 0.04);
  tailGroup.add(tailTop);

  // 6. Expressive Sculpted Noble Head Group (pivoted at top of neck)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0.26);
  neckGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.21, 36, 28), coatMat);
  cranium.scale.set(0.88, 0.94, 1.12);
  cranium.position.set(0, 0.02, 0.03);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Forehead & nasal bridge transition
  const bridge = new THREE.Mesh(new THREE.SphereGeometry(0.145, 28, 22), coatMat);
  bridge.scale.set(0.76, 0.72, 1.35);
  bridge.position.set(0, 0.01, 0.15);
  bridge.rotation.x = 0.24;
  headGroup.add(bridge);

  // Tapered velvety muzzle (broad at cheeks, delicate at nose tip)
  const muzzleProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.135, 0.04),
    new THREE.Vector2(0.115, 0.14),
    new THREE.Vector2(0.082, 0.24),
    new THREE.Vector2(0.056, 0.3),
    new THREE.Vector2(0.0, 0.32),
  ];
  const muzzleGeo = new THREE.LatheGeometry(muzzleProfile, 36);
  muzzleGeo.rotateX(Math.PI / 2 + 0.15);
  const muzzle = new THREE.Mesh(muzzleGeo, darkMuzzleMat);
  muzzle.scale.set(0.92, 0.84, 1.0);
  muzzle.position.set(0, -0.02, 0.12);
  muzzle.castShadow = true;
  headGroup.add(muzzle);

  // Distinctive white/cream caribou muzzle halo ring
  const muzzleHalo = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.024, 14, 32), mats.reindeerCream);
  muzzleHalo.scale.set(0.88, 0.78, 1.0);
  muzzleHalo.position.set(0, -0.038, 0.34);
  muzzleHalo.rotation.x = 0.18;
  headGroup.add(muzzleHalo);

  // Soft cream chin / lower jaw
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.075, 22, 18), mats.reindeerCream);
  chin.scale.set(0.82, 0.64, 1.42);
  chin.position.set(0, -0.095, 0.28);
  headGroup.add(chin);

  // Nose: Luminous Glowing Ruby Nose (if Rudolph) or Natural Dark Velvet Nose
  if (isRudolph) {
    const rudolphMat = new THREE.MeshStandardMaterial({
      color: 0xff1e32,
      emissive: 0xff1828,
      emissiveIntensity: 2.0,
      roughness: 0.18,
      metalness: 0.06,
    });
    const redNose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), rudolphMat);
    redNose.scale.set(1.06, 0.92, 0.96);
    redNose.position.set(0, -0.055, 0.44);
    headGroup.add(redNose);

    // Forehead golden holiday star crest
    const browStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), mats.goldStar);
    browStar.position.set(0, 0.11, 0.17);
    headGroup.add(browStar);
  } else {
    // Handsome natural dark velvet nose tip with delicate nostrils
    const darkNose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 24, 18), mats.darkCoal);
    darkNose.scale.set(1.02, 0.88, 0.94);
    darkNose.position.set(0, -0.055, 0.435);
    headGroup.add(darkNose);

    for (const side of [-1, 1]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), coatMat);
      nostril.position.set(side * 0.032, -0.058, 0.462);
      headGroup.add(nostril);
    }
  }

  // 7. Fitted Artisan Leather Headstall Bridle (Browband, Noseband, Cheekstraps & Brass Bit Rings)
  const noseBand = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.015, 14, 36), harnessMat);
  noseBand.scale.set(0.92, 0.88, 1.0);
  noseBand.position.set(0, -0.042, 0.27);
  noseBand.rotation.x = 0.16;
  headGroup.add(noseBand);

  // Crown strap passing right behind the antler burrs
  const crownStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.165, 0.09, 0.02),
    new THREE.Vector3(-0.11, 0.19, -0.06),
    new THREE.Vector3(0, 0.215, -0.07),
    new THREE.Vector3(0.11, 0.19, -0.06),
    new THREE.Vector3(0.165, 0.09, 0.02),
  ]);
  headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(crownStrapCurve, 24, 0.014, 10, false), harnessMat));

  // Browband across the forehead
  const browbandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.15, 0.08, 0.08),
    new THREE.Vector3(0, 0.095, 0.165),
    new THREE.Vector3(0.15, 0.08, 0.08),
  ]);
  headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(browbandCurve, 18, 0.014, 10, false), harnessMat));

  const browbandStud = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), mats.brass);
  browbandStud.position.set(0, 0.098, 0.17);
  let leftEar!: THREE.Group;
  let rightEar!: THREE.Group;

  // Cheek straps & brass bit rings
  for (const side of [-1, 1]) {
    const cheekStrapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.095, -0.04, 0.265),
      new THREE.Vector3(side * 0.145, 0.02, 0.15),
      new THREE.Vector3(side * 0.165, 0.09, 0.02),
    ]);
    headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cheekStrapCurve, 16, 0.013, 10, false), harnessMat));

    const bitRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 10, 20), mats.brass);
    bitRing.rotation.y = Math.PI / 2;
    bitRing.position.set(side * 0.102, -0.045, 0.265);
    headGroup.add(bitRing);

    // Large, expressive dark doe-eyes with dual catchlights & soft brow crest
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 20, 16), mats.darkCoal);
    eye.position.set(side * 0.134, 0.058, 0.175);
    headGroup.add(eye);

    const catchlight1 = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), mats.furWhite);
    catchlight1.position.set(side * 0.146, 0.072, 0.203);
    headGroup.add(catchlight1);

    const catchlight2 = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), mats.furWhite);
    catchlight2.position.set(side * 0.14, 0.048, 0.205);
    headGroup.add(catchlight2);

    const browArch = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.046, 8, 12), coatMat);
    browArch.rotation.z = Math.PI / 2 - side * 0.22;
    browArch.position.set(side * 0.13, 0.102, 0.17);
    headGroup.add(browArch);

    // Sculpted cupped leaf-shaped ears with rich fur exterior & fleece interior
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.175, 0.125, -0.02);
    earGroup.rotation.z = -side * 1.02;
    earGroup.rotation.y = -side * 0.24;
    headGroup.add(earGroup);
    if (side === -1) leftEar = earGroup;
    else rightEar = earGroup;

    const earProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.07, 0.06),
      new THREE.Vector2(0.08, 0.14),
      new THREE.Vector2(0.046, 0.22),
      new THREE.Vector2(0.0, 0.27),
    ];
    const outerEar = new THREE.Mesh(new THREE.LatheGeometry(earProfile, 24), coatMat);
    outerEar.scale.set(0.95, 1.0, 0.45);
    earGroup.add(outerEar);

    const innerEar = new THREE.Mesh(new THREE.LatheGeometry(earProfile, 20), mats.reindeerCream);
    innerEar.scale.set(0.62, 0.78, 0.35);
    innerEar.position.set(0, 0.02, 0.018);
    earGroup.add(innerEar);
  }

  // Delicate festive holly sprig tucked beside the left ear
  const earHollyGroup = new THREE.Group();
  earHollyGroup.position.set(-0.16, 0.16, 0.02);
  earHollyGroup.rotation.set(-0.2, 0.3, -0.4);
  headGroup.add(earHollyGroup);

  for (let k = 0; k < 2; k++) {
    const hLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), mats.pineGreen);
    hLeaf.scale.set(0.55, 1.25, 0.25);
    hLeaf.rotation.z = k * 1.3 - 0.65;
    earHollyGroup.add(hLeaf);
  }
  const hBerry = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), mats.festiveRed);
  hBerry.position.set(0, 0, 0.02);
  earHollyGroup.add(hBerry);

  // 8. Majestic Branching Antlers with Organic Curvature & Tines
  for (const side of [-1, 1]) {
    const antlerGroup = new THREE.Group();
    antlerGroup.position.set(side * 0.085, 0.19, -0.01);
    headGroup.add(antlerGroup);

    // Anatomical antler burr ring at skull junction
    const burr = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.014, 12, 24), mats.antlerBone);
    burr.rotation.x = Math.PI / 2;
    antlerGroup.add(burr);

    if (antlerVariant === 'majestic') {
      // Grand sweeping caribou rack (signature brow shovel tine + bez + mid-fork + crown palm)
      const mainBeam = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.12, 0.22, -0.1),
        new THREE.Vector3(side * 0.24, 0.48, -0.08),
        new THREE.Vector3(side * 0.25, 0.74, 0.04),
        new THREE.Vector3(side * 0.19, 0.94, 0.18),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(mainBeam, 34, 16, (t) => THREE.MathUtils.lerp(0.038, 0.008, t)),
          mats.antlerBone
        )
      );

      // Signature forward brow tine (snow shovel tine reaching over muzzle)
      const browTine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.055, 0.1, -0.045),
        new THREE.Vector3(side * 0.08, 0.18, 0.12),
        new THREE.Vector3(side * 0.06, 0.3, 0.26),
        new THREE.Vector3(side * 0.03, 0.42, 0.31),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(browTine, 24, 14, (t) => THREE.MathUtils.lerp(0.026, 0.007, t)),
          mats.antlerBone
        )
      );

      // Bez tine (second forward-angled tine)
      const bezTine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.1, 0.24, -0.08),
        new THREE.Vector3(side * 0.16, 0.36, 0.06),
        new THREE.Vector3(side * 0.14, 0.48, 0.15),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(bezTine, 18, 12, (t) => THREE.MathUtils.lerp(0.022, 0.006, t)),
          mats.antlerBone
        )
      );

      // Mid-beam upward fork
      const midTine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.18, 0.36, -0.095),
        new THREE.Vector3(side * 0.31, 0.5, 0.04),
        new THREE.Vector3(side * 0.29, 0.68, 0.16),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(midTine, 22, 14, (t) => THREE.MathUtils.lerp(0.024, 0.007, t)),
          mats.antlerBone
        )
      );

      // Upper crown palm tine
      const crownTine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.24, 0.6, -0.02),
        new THREE.Vector3(side * 0.36, 0.74, -0.1),
        new THREE.Vector3(side * 0.38, 0.88, -0.06),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(crownTine, 18, 12, (t) => THREE.MathUtils.lerp(0.02, 0.006, t)),
          mats.antlerBone
        )
      );
    } else {
      // Graceful slender curved rack (refined arcs, lighter profile)
      const mainBeam = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.1, 0.2, -0.08),
        new THREE.Vector3(side * 0.19, 0.42, -0.05),
        new THREE.Vector3(side * 0.18, 0.64, 0.06),
        new THREE.Vector3(side * 0.12, 0.8, 0.15),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(mainBeam, 30, 14, (t) => THREE.MathUtils.lerp(0.032, 0.007, t)),
          mats.antlerBone
        )
      );

      // Delicate forward brow tine
      const browTine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.05, 0.1, -0.04),
        new THREE.Vector3(side * 0.07, 0.2, 0.12),
        new THREE.Vector3(side * 0.04, 0.32, 0.2),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(browTine, 18, 12, (t) => THREE.MathUtils.lerp(0.022, 0.006, t)),
          mats.antlerBone
        )
      );

      // Elegant upward fork
      const upTine = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.16, 0.38, -0.06),
        new THREE.Vector3(side * 0.26, 0.52, 0.02),
        new THREE.Vector3(side * 0.24, 0.66, 0.1),
      ]);
      antlerGroup.add(
        new THREE.Mesh(
          createTaperedCurveGeometry(upTine, 18, 12, (t) => THREE.MathUtils.lerp(0.02, 0.006, t)),
          mats.antlerBone
        )
      );
    }
  }

  return { group, bodyGroup, neckGroup, headGroup, tailGroup, leftEar, rightEar, legs };
}

export function createSnowman(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  // 1. Hand-packed Snow Base with cushioned ground contact (flush at y = 0)
  const baseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.58, 0.14),
    new THREE.Vector2(0.63, 0.38),
    new THREE.Vector2(0.58, 0.64),
    new THREE.Vector2(0.42, 0.86),
    new THREE.Vector2(0.22, 0.96),
    new THREE.Vector2(0.0, 0.98),
  ];
  const b1 = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 48), mats.snow);
  b1.scale.set(1.04, 1.0, 1.02);
  b1.castShadow = true;
  b1.receiveShadow = true;
  group.add(b1);

  // Middle Plump Belly Snowball
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.43, 44, 34), mats.snow);
  b2.scale.set(1.06, 0.92, 1.02);
  b2.position.y = 1.24;
  b2.castShadow = true;
  b2.receiveShadow = true;
  group.add(b2);

  // Irregular faceted coal buttons hugging the belly curve
  for (let i = 0; i < 3; i++) {
    const by = 1.1 + i * 0.14;
    const dy = (by - 1.24) / (0.43 * 0.92);
    const bz = Math.sqrt(Math.max(0.05, 1 - dy * dy)) * (0.43 * 1.02) - 0.008;
    const btn = new THREE.Mesh(new THREE.DodecahedronGeometry(0.038, 1), mats.darkCoal);
    btn.scale.set(1.0, 0.92, 0.72);
    btn.rotation.set(i * 0.9, i * 1.3, i * 0.6);
    btn.position.set(0, by, bz);
    group.add(btn);
  }

  // 2. Tapered Branching Twig Arms & Splayed Twig Fingers
  for (const side of [-1, 1]) {
    const mainTwig = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.38, 1.34, 0.02),
      new THREE.Vector3(side * 0.56, 1.41, 0.07),
      new THREE.Vector3(side * 0.74, 1.56, 0.12),
      new THREE.Vector3(side * 0.9, 1.72, 0.15),
    ]);
    const arm = new THREE.Mesh(
      createTaperedCurveGeometry(mainTwig, 26, 14, (t) => THREE.MathUtils.lerp(0.04, 0.012, t)),
      mats.bark
    );
    arm.castShadow = true;
    group.add(arm);

    const fingerSpecs: Array<[number, number, number]> = [
      [side * 0.82, 1.78, 0.1],
      [side * 0.96, 1.8, 0.18],
      [side * 0.97, 1.66, 0.21],
    ];
    for (const [fx, fy, fz] of fingerSpecs) {
      const fCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.81, 1.63, 0.13),
        new THREE.Vector3(fx, fy, fz),
      ]);
      const finger = new THREE.Mesh(
        createTaperedCurveGeometry(fCurve, 10, 10, (t) => THREE.MathUtils.lerp(0.015, 0.005, t)),
        mats.bark
      );
      finger.castShadow = true;
      group.add(finger);
    }
  }

  // 3. Cozy Double-Wrapped Scarf with Knot & Two Tapered Fringe Tails
  const scarfWrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.058, 22, 48), mats.festiveRed);
  scarfWrap1.rotation.x = Math.PI / 2 + 0.06;
  scarfWrap1.position.y = 1.6;
  scarfWrap1.castShadow = true;
  group.add(scarfWrap1);

  const scarfWrap2 = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.048, 20, 48), mats.festiveRed);
  scarfWrap2.rotation.x = Math.PI / 2 - 0.07;
  scarfWrap2.position.y = 1.54;
  group.add(scarfWrap2);

  const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 22, 18), mats.festiveRed);
  scarfKnot.scale.set(1.15, 0.95, 0.9);
  scarfKnot.position.set(0.19, 1.56, 0.27);
  group.add(scarfKnot);

  const tailLongCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, -0.2, 0.14),
    new THREE.Vector3(0.12, -0.42, 0.16),
    new THREE.Vector3(0.16, -0.6, 0.1),
  ]);
  const tailLong = new THREE.Mesh(
    createTaperedCurveGeometry(tailLongCurve, 28, 16, (t) => THREE.MathUtils.lerp(0.048, 0.068, t)),
    mats.festiveRed
  );
  tailLong.position.set(0.2, 1.54, 0.27);
  tailLong.scale.set(1.0, 1.0, 0.58);
  tailLong.castShadow = true;
  group.add(tailLong);

  const tailShortCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.03, -0.17, 0.2),
    new THREE.Vector3(0.06, -0.34, 0.24),
  ]);
  const tailShort = new THREE.Mesh(
    createTaperedCurveGeometry(tailShortCurve, 20, 16, (t) => THREE.MathUtils.lerp(0.044, 0.06, t)),
    mats.festiveRed
  );
  tailShort.position.set(0.16, 1.53, 0.28);
  tailShort.scale.set(1.0, 1.0, 0.58);
  tailShort.castShadow = true;
  group.add(tailShort);

  // Cream fringe tassels at scarf tail ends
  for (const [tx, ty, tz] of [
    [0.36, 0.92, 0.27 + 0.1 * 0.58],
    [0.22, 1.17, 0.28 + 0.24 * 0.58],
  ]) {
    for (let f = -1; f <= 1; f++) {
      const fringe = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.04, 6, 8), mats.reindeerCream);
      fringe.position.set(tx + f * 0.025, ty, tz);
      group.add(fringe);
    }
  }

  // 4. Expressive Snow Head, Ringed Carrot Nose, Sparkle Eyes & Coal Smile
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.84, 0);
  group.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.295, 44, 34), mats.snow);
  head.scale.set(1.04, 0.96, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  // Sculpted ringed organic carrot nose (perky slight upward tilt)
  const carrotProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.054, 0.03),
    new THREE.Vector2(0.046, 0.08),
    new THREE.Vector2(0.05, 0.11),
    new THREE.Vector2(0.038, 0.17),
    new THREE.Vector2(0.026, 0.23),
    new THREE.Vector2(0.014, 0.275),
    new THREE.Vector2(0.0, 0.29),
  ];
  const carrot = new THREE.Mesh(new THREE.LatheGeometry(carrotProfile, 28), mats.carrotOrange);
  carrot.rotation.x = Math.PI / 2 - 0.1;
  carrot.position.set(0, 0.01, 0.265);
  carrot.castShadow = true;
  headGroup.add(carrot);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.DodecahedronGeometry(0.034, 1), mats.darkCoal);
    eye.position.set(side * 0.098, 0.085, 0.258);
    headGroup.add(eye);

    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.01, 12, 10), mats.furWhite);
    sparkle.position.set(side * 0.106, 0.097, 0.284);
    headGroup.add(sparkle);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), mats.festiveRed);
    cheek.scale.set(1.15, 0.65, 0.35);
    cheek.position.set(side * 0.165, -0.015, 0.228);
    headGroup.add(cheek);
  }

  for (let i = -2; i <= 2; i++) {
    const ang = i * 0.22;
    const px = Math.sin(ang) * 0.145;
    const py = -0.068 - Math.cos(ang) * 0.035;
    const pz = Math.sqrt(Math.max(0.01, 0.292 * 0.292 - px * px - py * py));
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.02, 1), mats.darkCoal);
    pebble.position.set(px, py, pz);
    headGroup.add(pebble);
  }

  // 5. Jauntily Tilted Pinched Top Hat + Red Band + Brass Buckle + Holly Sprig
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.23, -0.01);
  hatGroup.rotation.z = -0.09;
  hatGroup.rotation.x = -0.06;
  headGroup.add(hatGroup);

  const hatProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.39, 0.02),
    new THREE.Vector2(0.4, 0.045),
    new THREE.Vector2(0.245, 0.055),
    new THREE.Vector2(0.225, 0.22),
    new THREE.Vector2(0.245, 0.38),
    new THREE.Vector2(0.27, 0.43),
    new THREE.Vector2(0.0, 0.43),
  ];
  const topHat = new THREE.Mesh(new THREE.LatheGeometry(hatProfile, 48), mats.darkCoal);
  topHat.castShadow = true;
  hatGroup.add(topHat);

  const hatRibbon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.248, 0.072, 48),
    mats.festiveRed
  );
  hatRibbon.position.y = 0.09;
  hatGroup.add(hatRibbon);

  const hatBuckle = new THREE.Mesh(createBeltBuckleGeometry(), mats.brass);
  hatBuckle.scale.setScalar(0.8);
  hatBuckle.position.set(0, 0.09, 0.245);
  hatGroup.add(hatBuckle);

  // Holly leaves + berries tucked on hat brim
  const hatHolly = new THREE.Group();
  hatHolly.position.set(0.23, 0.07, 0.16);
  hatHolly.rotation.y = 0.65;
  hatGroup.add(hatHolly);

  for (const ang of [-0.45, 0.45]) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), mats.ribbonGreen);
    leaf.scale.set(0.55, 1.35, 0.22);
    leaf.rotation.z = ang;
    leaf.position.set(Math.sin(ang) * 0.028, 0.024, 0);
    hatHolly.add(leaf);
  }
  for (const [hx, hy, hz] of [
    [-0.015, 0.005, 0.024],
    [0.015, 0.005, 0.024],
    [0, 0.024, 0.028],
  ]) {
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), mats.festiveRed);
    berry.position.set(hx, hy, hz);
    hatHolly.add(berry);
  }

  return group;
}

export interface PineArchetype {
  trunkGeo: THREE.BufferGeometry;
  foliageGeo: THREE.BufferGeometry;
  snowGeo: THREE.BufferGeometry;
  fairyLightGeo: THREE.BufferGeometry;
  fairyLightGeos?: THREE.BufferGeometry[];
  baubleGeos: THREE.BufferGeometry[];
  starGeo: THREE.BufferGeometry;
  dispose: () => void;
}

function toMergedNonIndexed(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(nonIndexed, false);
  parts.forEach((g) => g.dispose());
  nonIndexed.forEach((g) => g.dispose());
  if (!merged) {
    return new THREE.BufferGeometry();
  }
  return merged;
}

function buildFlutedPineTier(opts: {
  yTop: number;
  yBot: number;
  radius: number;
  lobeCount: number;
  phase: number;
  twist: number;
  radialSegs?: number;
}): {
  foliage: THREE.BufferGeometry;
  snow: THREE.BufferGeometry;
  ridgeTips: THREE.Vector3[];
  lightPts: THREE.Vector3[];
} {
  const { yTop, yBot, radius, lobeCount, phase, twist, radialSegs = 56 } = opts;
  const height = yTop - yBot;

  const evalSurface = (theta: number, v: number, extraR = 0, extraY = 0) => {
    const tAng = theta + v * twist;
    const lobe = Math.sin(tAng * lobeCount + phase);
    const subLobe = Math.cos(tAng * lobeCount * 2 + phase * 1.6);
    const flare = Math.pow(v, 0.82);
    // Deeper feathery conifer branch flutes + graceful drooping-then-upturned bough tips
    const undulate = v * (0.21 * lobe + 0.072 * subLobe);
    const r = Math.max(0.02, radius * flare * (1 + undulate) + extraR);
    const dip = v * v * (0.13 * lobe + 0.055) - Math.pow(v, 3.0) * 0.085;
    const y = yTop - v * height - dip + extraY;
    return {
      x: r * Math.sin(theta),
      y,
      z: r * Math.cos(theta),
      lobe,
      r,
    };
  };

  // 1. Closed-volume Fluted Foliage Tier (outer sculpted boughs + rounded tip + tucked underside)
  const vSteps = [0.0, 0.14, 0.28, 0.44, 0.6, 0.75, 0.88, 0.96, 1.0];
  const fPos: number[] = [];
  const fUv: number[] = [];
  const fIdx: number[] = [];
  const rows = vSteps.length + 2;

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      let pt: { x: number; y: number; z: number };
      if (i < vSteps.length) {
        pt = evalSurface(theta, vSteps[i]);
      } else if (i === vSteps.length) {
        pt = evalSurface(theta, 1.0, -radius * 0.055, -0.042);
      } else {
        const underY = yBot + 0.1;
        const innerR = 0.13;
        pt = { x: innerR * Math.sin(theta), y: underY, z: innerR * Math.cos(theta) };
      }
      fPos.push(pt.x, pt.y, pt.z);
      fUv.push(j / radialSegs, i / (rows - 1));
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      fIdx.push(a, b, d);
      fIdx.push(b, c, d);
    }
  }

  const foliage = new THREE.BufferGeometry();
  foliage.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  foliage.setAttribute('uv', new THREE.Float32BufferAttribute(fUv, 2));
  foliage.setIndex(fIdx);
  foliage.computeVertexNormals();

  // 2. Natural Broken Snow Ridges hugging only the upper bough crests (letting rich pine green show!)
  const snowVFracs = [0.0, 0.22, 0.46, 0.72, 0.9, 1.0];
  const sRows = snowVFracs.length + 1;
  const sPos: number[] = [];
  const sUv: number[] = [];
  const sIdx: number[] = [];

  for (let i = 0; i < sRows; i++) {
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const tAng = theta + 0.45 * twist;
      const lobe = Math.sin(tAng * lobeCount + phase);
      const subLobe = Math.cos(tAng * lobeCount * 2 + phase * 1.6);
      const vMax = THREE.MathUtils.clamp(0.42 + 0.22 * lobe + 0.07 * subLobe, 0.14, 0.78);

      let pt: { x: number; y: number; z: number };
      if (i < snowVFracs.length) {
        const frac = snowVFracs[i];
        const v = frac * vMax;
        const pillow = Math.sin(frac * Math.PI) * 0.025 + 0.015;
        pt = evalSurface(theta, v, pillow * 0.6, pillow);
      } else {
        pt = evalSurface(theta, vMax, -0.012, -0.012);
      }
      sPos.push(pt.x, pt.y, pt.z);
      sUv.push(j / radialSegs, i / (sRows - 1));
    }
  }

  for (let i = 0; i < sRows - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      sIdx.push(a, b, d);
      sIdx.push(b, c, d);
    }
  }

  const snow = new THREE.BufferGeometry();
  snow.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  snow.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  snow.setIndex(sIdx);
  snow.computeVertexNormals();

  // 3. Proud outer bough tips (for ornaments) + spiraled mid-outer surface points (for bright fairy lights)
  const ridgeTips: THREE.Vector3[] = [];
  const lightPts: THREE.Vector3[] = [];
  for (let k = 0; k < lobeCount; k++) {
    const theta = (Math.PI / 2 - phase + k * Math.PI * 2) / lobeCount - twist;
    const tip = evalSurface(theta, 0.94, 0.04, 0.015);
    ridgeTips.push(new THREE.Vector3(tip.x, tip.y, tip.z));

    // Stagger fairy lights along a gentle spiral band across the visible outer boughs
    const vLight = 0.54 + ((k % 3) * 0.14 + 0.08);
    const lTheta = theta + (k % 2 === 0 ? 0.11 : -0.11);
    const lPt = evalSurface(lTheta, vLight, 0.042, 0.028);
    lightPts.push(new THREE.Vector3(lPt.x, lPt.y, lPt.z));
  }

  return { foliage, snow, ridgeTips, lightPts };
}

export function createPineArchetype(seed = 0): PineArchetype {
  const rand = (n: number) => {
    const x = Math.sin((seed + 1) * 91.7 + n * 17.31) * 43758.5453;
    return x - Math.floor(x);
  };

  const trunkParts: THREE.BufferGeometry[] = [];
  const foliageParts: THREE.BufferGeometry[] = [];
  const snowParts: THREE.BufferGeometry[] = [];
  const fairyLightParts: THREE.BufferGeometry[] = [];
  // 5 Color channels for true multi-colored Christmas Pisca-Pisca!
  // Channel 0: Ruby Red, Channel 1: Emerald Green, Channel 2: Gold Amber, Channel 3: Ice Blue, Channel 4: Sparkling Magenta
  const fairyLightGroups: THREE.BufferGeometry[][] = [[], [], [], [], []];
  const baubleGroups: THREE.BufferGeometry[][] = [[], [], []];

  // 1. Sturdy tapered trunk with natural root flare grounded at y = 0
  const trunkProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.28, 0.25),
    new THREE.Vector2(0.22, 1.3),
    new THREE.Vector2(0.14, 3.3),
    new THREE.Vector2(0.05, 4.95),
    new THREE.Vector2(0.0, 5.05),
  ];
  trunkParts.push(new THREE.LatheGeometry(trunkProfile, 12));

  // 2. Six Lush Overlapping Feathered Spruce Tiers
  const widthMul = 0.94 + rand(1) * 0.14;
  const tiers = [
    { yTop: 2.18, yBot: 0.72, radius: 1.76 * widthMul, lobeCount: 12, twist: 0.11 },
    { yTop: 2.88, yBot: 1.54, radius: 1.48 * widthMul, lobeCount: 11, twist: -0.09 },
    { yTop: 3.55, yBot: 2.28, radius: 1.21 * widthMul, lobeCount: 10, twist: 0.1 },
    { yTop: 4.18, yBot: 3.0, radius: 0.94 * widthMul, lobeCount: 9, twist: -0.08 },
    { yTop: 4.74, yBot: 3.68, radius: 0.66 * widthMul, lobeCount: 8, twist: 0.07 },
    { yTop: 5.26, yBot: 4.3, radius: 0.39 * widthMul, lobeCount: 7, twist: -0.06 },
  ];

  tiers.forEach((tier, tIdx) => {
    const phase = rand(10 + tIdx) * Math.PI * 2;
    const { foliage, snow, ridgeTips, lightPts } = buildFlutedPineTier({
      ...tier,
      phase,
      radialSegs: tIdx < 3 ? 18 : 14,
    });
    foliageParts.push(foliage);
    snowParts.push(snow);

    // Warm, vivid glowing fairy-light bulbs alternating through 5 Christmas pisca-pisca colors
    for (let i = 0; i < lightPts.length; i++) {
      const lp = lightPts[i];
      const fGeo = new THREE.SphereGeometry(0.064, 6, 4);
      fGeo.translate(lp.x, lp.y, lp.z);
      const ch = (i + tIdx * 2) % 5;
      fairyLightGroups[ch].push(fGeo.clone());
      fairyLightParts.push(fGeo);
    }

    // Bright colorful Christmas ornaments hanging proud of alternating branch tips
    if (tIdx < 5) {
      for (let i = 0; i < ridgeTips.length; i++) {
        const a0 = ridgeTips[i];
        if ((i + tIdx) % 2 === 0) {
          const bGeo = new THREE.SphereGeometry(0.076, 6, 5);
          bGeo.translate(a0.x, a0.y - 0.032, a0.z);
          baubleGroups[(i + tIdx) % 3].push(bGeo);
        } else if (tIdx < 4) {
          // Extra tip fairy light on non-bauble bough crests in alternating colors
          const tipLight = new THREE.SphereGeometry(0.058, 6, 4);
          tipLight.translate(a0.x, a0.y + 0.008, a0.z);
          const ch = (i + tIdx * 3 + 1) % 5;
          fairyLightGroups[ch].push(tipLight.clone());
          fairyLightParts.push(tipLight);
        }
      }
    }
  });

  const starGeo = createFacetedTreeStarGeometry(0.25, 0.088, 0.088);

  const trunkGeo = toMergedNonIndexed(trunkParts);
  const foliageGeo = toMergedNonIndexed(foliageParts);
  const snowGeo = toMergedNonIndexed(snowParts);
  const fairyLightGeo = toMergedNonIndexed(fairyLightParts);
  const fairyLightGeos = fairyLightGroups.map((arr) => toMergedNonIndexed(arr));
  const baubleGeos = baubleGroups.map((arr) => toMergedNonIndexed(arr));

  return {
    trunkGeo,
    foliageGeo,
    snowGeo,
    fairyLightGeo,
    fairyLightGeos,
    baubleGeos,
    starGeo,
    dispose: () => {
      trunkGeo.dispose();
      foliageGeo.dispose();
      snowGeo.dispose();
      fairyLightGeo.dispose();
      fairyLightGeos.forEach((g) => g.dispose());
      baubleGeos.forEach((g) => g.dispose());
      starGeo.dispose();
    },
  };
}

export function createPineTreeFromArchetype(
  archetype: PineArchetype,
  mats: SharedSceneMaterials,
  scale = 1,
  decoration: boolean | 'full' | 'fairy' | 'none' = 'full',
  castShadow = true
): THREE.Group {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(archetype.trunkGeo, mats.bark);
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  group.add(trunk);

  const foliage = new THREE.Mesh(archetype.foliageGeo, mats.pineGreen);
  foliage.castShadow = castShadow;
  foliage.receiveShadow = true;
  group.add(foliage);

  const snow = new THREE.Mesh(archetype.snowGeo, mats.snow);
  snow.receiveShadow = true;
  group.add(snow);

  const mode = decoration === true ? 'full' : decoration === false ? 'none' : decoration;
  let fairyLightsMesh: THREE.Mesh | null = null;
  let starMesh: THREE.Mesh | null = null;
  const baubleMeshes: THREE.Mesh[] = [];

  if (mode !== 'none') {
    if (archetype.fairyLightGeos && archetype.fairyLightGeos.length > 0) {
      const piscaColors = [
        { color: 0xff2b4c, emissive: 0xff0033 }, // Red
        { color: 0x22ee77, emissive: 0x00cc44 }, // Green
        { color: 0xffc822, emissive: 0xff9900 }, // Gold
        { color: 0x30d5ff, emissive: 0x0099ff }, // Blue
        { color: 0xff38d8, emissive: 0xdd00bb }, // Magenta
      ];
      archetype.fairyLightGeos.forEach((geo, cIdx) => {
        const conf = piscaColors[cIdx % piscaColors.length];
        const fMat = new THREE.MeshStandardMaterial({
          color: conf.color,
          emissive: conf.emissive,
          emissiveIntensity: 4.8,
          roughness: 0.15,
        });
        const mesh = new THREE.Mesh(geo, fMat);
        group.add(mesh);
      });
    } else {
      const fairyMat = mats.lampGlass.clone();
      fairyLightsMesh = new THREE.Mesh(archetype.fairyLightGeo, fairyMat);
      group.add(fairyLightsMesh);
    }
  }

  if (mode === 'full') {
    archetype.baubleGeos.forEach((geo, idx) => {
      const bMat = mats.ornamentGlows[idx % mats.ornamentGlows.length].clone();
      const baubles = new THREE.Mesh(geo, bMat);
      baubleMeshes.push(baubles);
      group.add(baubles);
    });

    const starMat = mats.goldStar.clone();
    starMesh = new THREE.Mesh(archetype.starGeo, starMat);
    group.add(starMesh);
  }

  group.userData = { fairyLightsMesh, starMesh, baubleMeshes, treePhase: Math.random() * 10.0 };

  group.scale.setScalar(scale);
  return group;
}

export interface ArcticFoxOptions {
  coatTone?: 'white' | 'silver' | 'red' | 'golden';
}

export interface SnowBunnyOptions {
  coatTone?: 'white' | 'cream' | 'silver' | 'brown' | 'spotted';
}

export interface SnowOwlOptions {
  plumageTone?: 'white' | 'snowy' | 'barred' | 'tawny' | 'ash';
}

export function createArcticFox(
  mats: SharedSceneMaterials,
  options: ArcticFoxOptions = {}
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  legs: {
    fl: ReindeerLegRig;
    fr: ReindeerLegRig;
    bl: ReindeerLegRig;
    br: ReindeerLegRig;
  };
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    disposables.push(mat);
    return mat;
  };

  const tone = options.coatTone || 'white';
  let foxMat = mats.furWhite;
  let sockMat = mats.furWhite;
  let cheekMat = mats.furWhite;
  let tipMat = mats.snow;
  const bibMat = tone === 'red' || tone === 'silver' ? mats.furWhite : mats.reindeerCream;

  if (tone === 'silver') {
    foxMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7b889b, roughness: 0.82 }));
    sockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353f4d, roughness: 0.85 }));
    cheekMat = foxMat;
    tipMat = mats.furWhite;
  } else if (tone === 'red') {
    foxMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2541c, roughness: 0.78 }));
    sockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x291e18, roughness: 0.84 }));
    cheekMat = mats.furWhite;
    tipMat = mats.furWhite;
  } else if (tone === 'golden') {
    foxMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.8 }));
    sockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3d2414, roughness: 0.84 }));
    cheekMat = mats.reindeerCream;
    tipMat = mats.reindeerCream;
  }

  const group = new THREE.Group();
  group.name = 'Raposa_Artica';

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Sleek horizontal quadruped torso & shoulder/rump silhouette
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.152, 24, 18), foxMat);
  torso.scale.set(0.88, 0.90, 1.88);
  torso.position.set(0, 0.295, -0.015);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.142, 22, 16), foxMat);
  chest.scale.set(0.92, 1.02, 0.98);
  chest.position.set(0, 0.305, 0.165);
  chest.castShadow = true;
  bodyGroup.add(chest);

  // Fluffy winter chest bib in soft cream or crisp white contrast
  const bib = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 14), bibMat);
  bib.scale.set(0.88, 1.08, 0.72);
  bib.position.set(0, 0.295, 0.235);
  bodyGroup.add(bib);

  // Articulated 2-joint quadruped legs (upper + knee/hock lower) grounded cleanly at y=0
  const makeFrontLeg = (side: -1 | 1): ReindeerLegRig => {
    const upper = new THREE.Group();
    upper.position.set(side * 0.088, 0.262, 0.165);
    bodyGroup.add(upper);

    const upperMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.029, 0.145, 12),
      foxMat
    );
    upperMesh.position.set(0, -0.062, 0);
    upperMesh.castShadow = true;
    upper.add(upperMesh);

    const lower = new THREE.Group();
    lower.position.set(0, -0.125, 0);
    upper.add(lower);

    const lowerMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.021, 0.125, 12),
      sockMat
    );
    lowerMesh.position.set(0, -0.055, 0.004);
    lowerMesh.castShadow = true;
    lower.add(lowerMesh);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), sockMat);
    paw.scale.set(0.94, 0.58, 1.32);
    paw.position.set(0, -0.112, 0.024);
    paw.castShadow = true;
    lower.add(paw);

    return { upper, lower };
  };

  const makeHindLeg = (side: -1 | 1): ReindeerLegRig => {
    const upper = new THREE.Group();
    upper.position.set(side * 0.102, 0.272, -0.185);
    bodyGroup.add(upper);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.084, 18, 14), foxMat);
    haunch.scale.set(0.68, 1.15, 0.92);
    haunch.position.set(0, -0.052, 0.012);
    haunch.rotation.x = -0.18;
    haunch.castShadow = true;
    upper.add(haunch);

    const lower = new THREE.Group();
    lower.position.set(0, -0.12, -0.028);
    upper.add(lower);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.021, 0.14, 12),
      sockMat
    );
    shin.position.set(0, -0.064, 0.012);
    shin.rotation.x = -0.14;
    shin.castShadow = true;
    lower.add(shin);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), sockMat);
    paw.scale.set(0.94, 0.58, 1.36);
    paw.position.set(0, -0.132, 0.034);
    paw.castShadow = true;
    lower.add(paw);

    return { upper, lower };
  };

  const fl = makeFrontLeg(-1);
  const fr = makeFrontLeg(1);
  const bl = makeHindLeg(-1);
  const br = makeHindLeg(1);

  // Articulated bushy brush tail streaming cleanly from rear rump
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.295, -0.255);
  bodyGroup.add(tailGroup);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.025, 0.035, -0.13),
    new THREE.Vector3(0.04, 0.06, -0.27),
    new THREE.Vector3(0.015, 0.03, -0.39),
    new THREE.Vector3(0, 0.015, -0.47),
  ]);
  const tailGeo = createTaperedCurveGeometry(tailCurve, 32, 18, (t) => {
    return 0.038 + Math.sin(t * Math.PI) * 0.088;
  });
  const tailMesh = new THREE.Mesh(tailGeo, foxMat);
  tailMesh.castShadow = true;
  tailGroup.add(tailMesh);

  // Snowy/cream tip puff on tail
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), tipMat);
  tailTip.scale.set(0.92, 0.92, 1.24);
  tailTip.position.set(0, 0.015, -0.47);
  tailGroup.add(tailTip);

  // Articulated Neck + Festive Winter Scarf + Head Mount
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.34, 0.215);
  bodyGroup.add(neckGroup);

  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.095, 0.16, 16),
    foxMat
  );
  neckMesh.position.set(0, 0.075, 0.028);
  neckMesh.rotation.x = 0.26;
  neckMesh.castShadow = true;
  neckGroup.add(neckMesh);

  // Festive winter scarf wrapped around the fox's neck with fluttering tails
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 12, 28), mats.festiveRed);
  scarfRing.rotation.x = Math.PI / 2 - 0.24;
  scarfRing.position.set(0, 0.042, 0.015);
  neckGroup.add(scarfRing);

  const scarfTrim = new THREE.Mesh(new THREE.TorusGeometry(0.113, 0.007, 10, 28), mats.goldStar);
  scarfTrim.rotation.x = Math.PI / 2 - 0.24;
  scarfTrim.position.set(0, 0.042, 0.015);
  neckGroup.add(scarfTrim);

  for (const [tx, tz, rz, len] of [
    [-0.052, 0.11, -0.22, 0.135],
    [-0.015, 0.125, -0.06, 0.10],
  ]) {
    const tailStrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, len, 0.016), mats.festiveRed);
    tailStrip.position.set(tx, 0.005 - len * 0.42, tz);
    tailStrip.rotation.z = rz;
    tailStrip.rotation.x = -0.18;
    neckGroup.add(tailStrip);
  }

  // Articulated Head & Expressive Face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.155, 0.055);
  neckGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.138, 26, 20), foxMat);
  cranium.scale.set(1.06, 0.92, 1.02);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Iconic Fox Fluffy Cheek Ruffs
  for (const side of [-1, 1]) {
    const cheekFluff = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), cheekMat);
    cheekFluff.scale.set(1.32, 0.78, 0.85);
    cheekFluff.position.set(side * 0.11, -0.02, 0.028);
    cheekFluff.rotation.z = side * 0.22;
    headGroup.add(cheekFluff);
  }

  // Delicate tapered fox snout
  const snoutProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.075, 0.038),
    new THREE.Vector2(0.048, 0.105),
    new THREE.Vector2(0.021, 0.165),
    new THREE.Vector2(0.0, 0.178),
  ];
  const snoutGeo = new THREE.LatheGeometry(snoutProfile, 24);
  snoutGeo.rotateX(Math.PI / 2 + 0.08);
  const snout = new THREE.Mesh(snoutGeo, foxMat);
  snout.scale.set(0.92, 0.82, 1.0);
  snout.position.set(0, -0.02, 0.08);
  headGroup.add(snout);

  // Shiny coal nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 12), mats.darkCoal);
  nose.position.set(0, -0.035, 0.255);
  headGroup.add(nose);

  // Big expressive almond-shaped eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 12), mats.darkCoal);
    eye.scale.set(0.85, 1.15, 0.9);
    eye.position.set(side * 0.068, 0.03, 0.118);
    eye.rotation.z = -side * 0.18;
    headGroup.add(eye);

    const sparkleA = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), mats.furWhite);
    sparkleA.position.set(side * 0.074, 0.038, 0.138);
    headGroup.add(sparkleA);

    const sparkleB = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 6), mats.furWhite);
    sparkleB.position.set(side * 0.064, 0.022, 0.137);
    headGroup.add(sparkleB);
  }

  // Articulated Ears
  const leftEar = new THREE.Group();
  leftEar.position.set(-0.088, 0.105, -0.01);
  leftEar.rotation.z = 0.26;
  leftEar.rotation.x = 0.1;
  headGroup.add(leftEar);

  const rightEar = new THREE.Group();
  rightEar.position.set(0.088, 0.105, -0.01);
  rightEar.rotation.z = -0.26;
  rightEar.rotation.x = 0.1;
  headGroup.add(rightEar);

  for (const [earGroup] of [[leftEar], [rightEar]] as const) {
    const outerEar = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.145, 16),
      tone === 'red' || tone === 'golden' ? sockMat : foxMat
    );
    outerEar.scale.set(1.0, 1.0, 0.52);
    outerEar.position.y = 0.062;
    earGroup.add(outerEar);

    const darkTip = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.048, 12), mats.darkCoal);
    darkTip.scale.set(1.0, 1.0, 0.5);
    darkTip.position.y = 0.112;
    earGroup.add(darkTip);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.095, 14), mats.reindeerCream);
    innerEar.scale.set(0.9, 1.0, 0.38);
    innerEar.position.set(0, 0.05, 0.013);
    earGroup.add(innerEar);
  }

  return {
    group,
    bodyGroup,
    neckGroup,
    headGroup,
    tailGroup,
    leftEar,
    rightEar,
    legs: { fl, fr, bl, br },
    disposables,
  };
}

export function createSnowBunny(
  mats: SharedSceneMaterials,
  options: SnowBunnyOptions = {}
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  noseGroup: THREE.Group;
  frontPaws: THREE.Group;
  frontLegs: {
    left: THREE.Group;
    right: THREE.Group;
  };
  hindLegs: {
    left: THREE.Group;
    right: THREE.Group;
    leftFoot: THREE.Group;
    rightFoot: THREE.Group;
  };
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    disposables.push(mat);
    return mat;
  };

  const tone = options.coatTone || 'white';
  let bunnyMat = mats.furWhite;
  let cheekMat = mats.furWhite;
  let pawMat = mats.furWhite;
  let bellyMat = mats.reindeerCream;

  if (tone === 'cream') {
    bunnyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8c3a2, roughness: 0.84 }));
    cheekMat = bunnyMat;
    pawMat = mats.reindeerCream;
    bellyMat = mats.reindeerCream;
  } else if (tone === 'silver') {
    bunnyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa3b0, roughness: 0.85 }));
    cheekMat = bunnyMat;
    pawMat = mats.furWhite;
    bellyMat = mats.furWhite;
  } else if (tone === 'brown') {
    bunnyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x87593b, roughness: 0.82 }));
    cheekMat = bunnyMat;
    pawMat = mats.reindeerCream;
    bellyMat = mats.reindeerCream;
  } else if (tone === 'spotted') {
    bunnyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb57b4a, roughness: 0.82 }));
    cheekMat = mats.furWhite;
    pawMat = mats.furWhite;
    bellyMat = mats.furWhite;
  }

  const group = new THREE.Group();
  group.name = 'Coelho_Da_Neve';

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Plump pear-shaped body with round potbelly and sleek arched back
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 26, 20), bunnyMat);
  body.scale.set(0.92, 0.94, 1.24);
  body.position.set(0, 0.165, -0.02);
  body.castShadow = true;
  bodyGroup.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 16), bellyMat);
  belly.scale.set(0.86, 1.02, 0.52);
  belly.position.set(0, 0.162, 0.1);
  bodyGroup.add(belly);

  // Two-joint thumper hind haunches + ankle foot pivots (allows realistic kick-back & periscope flat feet)
  const leftHindLeg = new THREE.Group();
  const rightHindLeg = new THREE.Group();
  const leftHindFoot = new THREE.Group();
  const rightHindFoot = new THREE.Group();
  for (const [side, hindPivot, footPivot] of [
    [-1, leftHindLeg, leftHindFoot],
    [1, rightHindLeg, rightHindFoot],
  ] as const) {
    hindPivot.position.set(side * 0.12, 0.125, -0.06);
    bodyGroup.add(hindPivot);

    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.104, 20, 16), bunnyMat);
    haunch.scale.set(0.72, 1.05, 1.25);
    haunch.castShadow = true;
    hindPivot.add(haunch);

    footPivot.position.set(0, -0.091, 0.01);
    hindPivot.add(footPivot);

    const hindFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.11, 8, 14), pawMat);
    hindFoot.rotation.x = Math.PI / 2;
    hindFoot.position.set(0, 0, 0.08);
    hindFoot.castShadow = true;
    footPivot.add(hindFoot);

    for (let t = -1; t <= 1; t++) {
      const toePad = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), mats.reindeerCream);
      toePad.position.set(t * 0.014, -0.012, 0.145);
      footPivot.add(toePad);
    }
  }

  // Independent left/right front paws (for reaching during hops & grooming ears/face)
  const frontPaws = new THREE.Group();
  frontPaws.position.set(0, 0.14, 0.11);
  bodyGroup.add(frontPaws);

  const leftFrontPaw = new THREE.Group();
  leftFrontPaw.position.set(-0.058, 0, 0);
  frontPaws.add(leftFrontPaw);

  const rightFrontPaw = new THREE.Group();
  rightFrontPaw.position.set(0.058, 0, 0);
  frontPaws.add(rightFrontPaw);

  for (const pawPivot of [leftFrontPaw, rightFrontPaw]) {
    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.075, 8, 12), pawMat);
    paw.position.set(0, -0.045, 0.038);
    paw.rotation.x = 0.25;
    paw.castShadow = true;
    pawPivot.add(paw);
  }

  // Fluffy round pom-pom cotton tail cluster
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.16, -0.21);
  bodyGroup.add(tailGroup);

  const mainTail = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), mats.snow);
  mainTail.castShadow = true;
  tailGroup.add(mainTail);

  for (let p = 0; p < 4; p++) {
    const ang = (p / 4) * Math.PI * 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mats.snow);
    puff.position.set(Math.cos(ang) * 0.035, Math.sin(ang) * 0.035, -0.02);
    tailGroup.add(puff);
  }

  // Head & Chubby Face
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.33, 0.11);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.122, 24, 20), bunnyMat);
  head.scale.set(1.06, 0.94, 1.02);
  head.castShadow = true;
  headGroup.add(head);

  // Chubby cheek puffs
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), cheekMat);
    cheek.scale.set(1.12, 0.9, 0.85);
    cheek.position.set(side * 0.072, -0.03, 0.06);
    headGroup.add(cheek);
  }

  // Twitching nose & mouth group
  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, -0.016, 0.122);
  headGroup.add(noseGroup);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), mats.reindeerCream);
  nose.scale.set(1.1, 0.8, 0.9);
  noseGroup.add(nose);

  const philtrum = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.01), mats.darkCoal);
  philtrum.position.set(0, -0.016, 0.01);
  noseGroup.add(philtrum);

  // Big shiny rabbit eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), mats.darkCoal);
    eye.position.set(side * 0.058, 0.024, 0.096);
    headGroup.add(eye);

    const eyeGlintA = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), mats.furWhite);
    eyeGlintA.position.set(side * 0.064, 0.03, 0.114);
    headGroup.add(eyeGlintA);

    const eyeGlintB = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 6), mats.furWhite);
    eyeGlintB.position.set(side * 0.055, 0.018, 0.113);
    headGroup.add(eyeGlintB);
  }

  // Articulated Tall Spoon Ears
  const leftEar = new THREE.Group();
  leftEar.position.set(-0.048, 0.095, -0.015);
  leftEar.rotation.z = 0.18;
  leftEar.rotation.x = -0.08;
  headGroup.add(leftEar);

  const rightEar = new THREE.Group();
  rightEar.position.set(0.048, 0.095, -0.015);
  rightEar.rotation.z = -0.32;
  rightEar.rotation.x = 0.14;
  headGroup.add(rightEar);

  for (const [earGroup] of [[leftEar], [rightEar]] as const) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.16, 10, 16), bunnyMat);
    ear.scale.set(0.95, 1.0, 0.46);
    ear.position.y = 0.09;
    earGroup.add(ear);

    const innerEar = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.12, 8, 12), mats.reindeerCream);
    innerEar.scale.set(0.85, 1.0, 0.38);
    innerEar.position.set(0, 0.082, 0.012);
    earGroup.add(innerEar);
  }

  // Cute little holiday holly leaf & red berry behind one ear
  const hollyLeaf = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 8), mats.pineGreen);
  hollyLeaf.rotation.z = -0.65;
  hollyLeaf.position.set(-0.08, 0.1, -0.02);
  headGroup.add(hollyLeaf);

  const berry = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), mats.festiveRed);
  berry.position.set(-0.075, 0.09, -0.01);
  headGroup.add(berry);

  return {
    group,
    bodyGroup,
    headGroup,
    tailGroup,
    leftEar,
    rightEar,
    noseGroup,
    frontPaws,
    frontLegs: { left: leftFrontPaw, right: rightFrontPaw },
    hindLegs: {
      left: leftHindLeg,
      right: rightHindLeg,
      leftFoot: leftHindFoot,
      rightFoot: rightHindFoot,
    },
    disposables,
  };
}

export function createSnowOwl(
  mats: SharedSceneMaterials,
  options: SnowOwlOptions = {}
): {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  leftWingOuter: THREE.Group;
  rightWingOuter: THREE.Group;
  tailGroup: THREE.Group;
  legsGroup: THREE.Group;
  leftEyelid: THREE.Group;
  rightEyelid: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Helper: sculpted tapered feather blade with normalized UVs (v=1 quill base -> v=0 feather tip)
  const createFeatherGeo = (len: number, width: number, thick = 0.008) => {
    const hw = width * 0.5;
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(-hw * 0.85, -len * 0.12, -hw, -len * 0.45, -hw * 0.72, -len * 0.84);
    s.quadraticCurveTo(0, -len * 1.05, hw * 0.72, -len * 0.84);
    s.bezierCurveTo(hw, -len * 0.45, hw * 0.85, -len * 0.12, 0, 0);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: thick,
      bevelEnabled: true,
      bevelThickness: thick * 0.45,
      bevelSize: thick * 0.45,
      bevelSegments: 2,
      curveSegments: 10,
    });
    const uvAttr = geo.attributes.uv;
    if (uvAttr) {
      const invW = 1 / Math.max(width, 0.001);
      const invL = 1 / Math.max(len, 0.001);
      for (let i = 0; i < uvAttr.count; i++) {
        const u = THREE.MathUtils.clamp(uvAttr.getX(i) * invW + 0.5, 0, 1);
        const v = THREE.MathUtils.clamp(1 + uvAttr.getY(i) * invL, 0, 1);
        uvAttr.setXY(i, u, v);
      }
      uvAttr.needsUpdate = true;
    }
    return track(geo);
  };

  const tone = options.plumageTone === 'white' || !options.plumageTone ? 'snowy' : options.plumageTone;
  const group = new THREE.Group();
  group.name = 'Coruja_Da_Neve';

  let palette: OwlPlumagePalette = {
    top: '#eef4fa',
    mid: '#e2eaf3',
    bottom: '#d2dde9',
    grainLight: 'rgba(255,255,255,0.34)',
    grainDark: 'rgba(130,148,168,0.20)',
    barRgb: '56, 66, 82',
    tipRgb: '255, 255, 255',
    discCenter: '#ffffff',
    discMid: '#eef4fa',
    discRim: '#8d9cb0',
    quillRgb: '248, 250, 252',
    barDensity: 0.78,
    keepFrontClean: true,
  };
  let covertTint = 0xdbe3ee;
  let trouserHex = 0xf0f4f8;
  let eyeColor = 0xf59e0b;
  let eyeEmissive = 0xb45309;

  if (tone === 'barred') {
    palette = {
      top: '#dce3ec',
      mid: '#cdd6e3',
      bottom: '#bcc7d6',
      grainLight: 'rgba(255,255,255,0.24)',
      grainDark: 'rgba(92,106,124,0.22)',
      barRgb: '52, 60, 74',
      tipRgb: '246, 250, 255',
      discCenter: '#f4f7fb',
      discMid: '#dbe3ee',
      discRim: '#4a5568',
      quillRgb: '236, 240, 246',
      barDensity: 0.92,
      keepFrontClean: true,
    };
    covertTint = 0xbec9d8;
    trouserHex = 0xe8edf4;
  } else if (tone === 'tawny') {
    palette = {
      top: '#b4835a',
      mid: '#986a46',
      bottom: '#7d5336',
      grainLight: 'rgba(244,225,204,0.26)',
      grainDark: 'rgba(72,42,22,0.26)',
      barRgb: '58, 34, 18',
      tipRgb: '238, 214, 188',
      discCenter: '#f3e3d0',
      discMid: '#d8b490',
      discRim: '#4d2c17',
      quillRgb: '230, 206, 178',
      barDensity: 0.88,
      keepFrontClean: false,
    };
    covertTint = 0xba8d68;
    trouserHex = 0xc9a37d;
    eyeColor = 0xd97706;
    eyeEmissive = 0x78350f;
  } else if (tone === 'ash') {
    palette = {
      top: '#8e99a8',
      mid: '#768190',
      bottom: '#626d7d',
      grainLight: 'rgba(232,238,246,0.24)',
      grainDark: 'rgba(42,48,58,0.28)',
      barRgb: '38, 44, 54',
      tipRgb: '220, 228, 238',
      discCenter: '#e5ebf2',
      discMid: '#bac4d0',
      discRim: '#374151',
      quillRgb: '216, 224, 234',
      barDensity: 0.88,
      keepFrontClean: false,
    };
    covertTint = 0x9aa6b6;
    trouserHex = 0xa8b3c2;
    eyeColor = 0xfbbf24;
    eyeEmissive = 0xb45309;
  }

  const plumageTex = track(createSnowOwlPlumageTexture(4, palette));
  const facialDiscTex = track(createOwlFacialDiscTexture(4, palette));
  const wingFeatherTex = track(createOwlWingFeatherTexture(4, palette));

  const plumageMat = track(
    new THREE.MeshStandardMaterial({
      map: plumageTex,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.28,
    })
  );
  const wingFeatherMat = track(
    new THREE.MeshStandardMaterial({
      map: wingFeatherTex,
      roughness: 0.84,
      metalness: 0.0,
      envMapIntensity: 0.28,
    })
  );
  const wingCovertMat = track(
    new THREE.MeshStandardMaterial({
      map: wingFeatherTex,
      color: covertTint,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.25,
    })
  );
  const discPadMat = track(
    new THREE.MeshStandardMaterial({
      map: facialDiscTex,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.24,
    })
  );
  const trouserMat = track(
    new THREE.MeshStandardMaterial({
      map: plumageTex,
      color: trouserHex,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.22,
    })
  );
  const beakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x20242c,
      roughness: 0.34,
      metalness: 0.08,
      envMapIntensity: 0.55,
    })
  );
  const cereMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b424d,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 0.3,
    })
  );
  const amberEyeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: eyeColor,
      emissive: eyeEmissive,
      emissiveIntensity: 0.36,
      roughness: 0.1,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.85,
    })
  );

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // 1. Broad-Shouldered Raptor Torso (plump breast tapering naturally into thick feathered neck)
  const owlBodyProfile = [
    new THREE.Vector2(0.0, 0.088),
    new THREE.Vector2(0.058, 0.104),
    new THREE.Vector2(0.118, 0.148),
    new THREE.Vector2(0.166, 0.232),
    new THREE.Vector2(0.162, 0.312),
    new THREE.Vector2(0.138, 0.376),
    new THREE.Vector2(0.114, 0.422),
    new THREE.Vector2(0.098, 0.454),
    new THREE.Vector2(0.0, 0.468),
  ];
  const bodyGeo = track(new THREE.LatheGeometry(owlBodyProfile, 36));
  const body = new THREE.Mesh(bodyGeo, plumageMat);
  body.scale.set(1.02, 1.0, 0.96);
  body.castShadow = true;
  body.receiveShadow = true;
  bodyGroup.add(body);

  // Soft contoured chest plumage volume blended seamlessly into body texture
  const breastGeo = track(new THREE.SphereGeometry(0.126, 26, 20, Math.PI / 2));
  const breast = new THREE.Mesh(breastGeo, trouserMat);
  breast.scale.set(0.92, 1.12, 0.48);
  breast.position.set(0, 0.258, 0.088);
  bodyGroup.add(breast);

  // Feathered Scapular Mantle / Shoulder Cape (replaces bare neck ring with layered dorsal plumage)
  const mantleProfile = [
    new THREE.Vector2(0.142, 0.0),
    new THREE.Vector2(0.148, 0.032),
    new THREE.Vector2(0.134, 0.068),
    new THREE.Vector2(0.114, 0.098),
    new THREE.Vector2(0.092, 0.116),
  ];
  const mantleGeo = track(new THREE.LatheGeometry(mantleProfile, 32));
  const mantle = new THREE.Mesh(mantleGeo, plumageMat);
  mantle.position.set(0, 0.338, -0.008);
  mantle.scale.set(1.04, 1.0, 1.02);
  mantle.castShadow = true;
  bodyGroup.add(mantle);

  const collarPlumeGeo = createFeatherGeo(0.085, 0.044, 0.006);
  for (let i = -3; i <= 3; i++) {
    const ang = i * 0.38;
    const plume = new THREE.Mesh(collarPlumeGeo, i % 2 === 0 ? plumageMat : wingCovertMat);
    plume.position.set(Math.sin(ang) * 0.108, 0.422, Math.cos(ang) * 0.092 - 0.006);
    plume.rotation.order = 'YXZ';
    plume.rotation.set(-0.28, ang, 0);
    bodyGroup.add(plume);
  }

  // 2. Fluffy Feathered Leg Trousers & Gripping Talons grounded cleanly at y = 0
  const legsGroup = new THREE.Group();
  legsGroup.position.set(0, 0.14, 0.015);
  bodyGroup.add(legsGroup);

  const trouserProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.028, 0.012),
    new THREE.Vector2(0.046, 0.065),
    new THREE.Vector2(0.052, 0.115),
    new THREE.Vector2(0.0, 0.128),
  ];
  const trouserGeo = track(new THREE.LatheGeometry(trouserProfile, 18));
  const toeGeo = track(new THREE.CapsuleGeometry(0.011, 0.028, 6, 10));
  const clawGeo = track(new THREE.ConeGeometry(0.0072, 0.024, 10));

  for (const side of [-1, 1]) {
    const legUnit = new THREE.Group();
    legUnit.position.set(side * 0.062, 0, 0);
    legsGroup.add(legUnit);

    const trouser = new THREE.Mesh(trouserGeo, trouserMat);
    trouser.position.set(0, -0.118, 0.005);
    trouser.rotation.z = -side * 0.06;
    trouser.castShadow = true;
    legUnit.add(trouser);

    // 3 forward grasping toes + hooked dark claws resting at y = 0
    for (let t = -1; t <= 1; t++) {
      const toePivot = new THREE.Group();
      toePivot.position.set(t * 0.016, -0.126, 0.022);
      toePivot.rotation.y = t * 0.28;
      legUnit.add(toePivot);

      const toe = new THREE.Mesh(toeGeo, mats.reindeerCream);
      toe.rotation.x = Math.PI / 2 + 0.18;
      toe.position.set(0, 0.002, 0.016);
      toePivot.add(toe);

      const claw = new THREE.Mesh(clawGeo, beakMat);
      claw.rotation.x = Math.PI / 2 + 0.65;
      claw.position.set(0, -0.006, 0.036);
      toePivot.add(claw);
    }
    // Rear hallux toe & claw
    const rearToe = new THREE.Mesh(toeGeo, mats.reindeerCream);
    rearToe.rotation.x = -Math.PI / 2 - 0.15;
    rearToe.position.set(0, -0.124, -0.014);
    legUnit.add(rearToe);

    const rearClaw = new THREE.Mesh(clawGeo, beakMat);
    rearClaw.rotation.x = -Math.PI / 2 - 0.58;
    rearClaw.position.set(0, -0.13, -0.032);
    legUnit.add(rearClaw);
  }

  // 3. Layered Fan Tail (7 barred rectrices + upper tail coverts)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.135, -0.105);
  bodyGroup.add(tailGroup);

  const tailFeatherGeo = createFeatherGeo(0.22, 0.044, 0.007);
  const tailCovertGeo = createFeatherGeo(0.115, 0.048, 0.0065);
  for (let f = -3; f <= 3; f++) {
    const feather = new THREE.Mesh(
      tailFeatherGeo,
      Math.abs(f) % 2 === 1 ? wingCovertMat : wingFeatherMat
    );
    feather.position.set(f * 0.015, 0.0, -Math.abs(f) * 0.004);
    feather.rotation.set(0.3, 0, f * 0.068);
    feather.scale.set(1, 1 - Math.abs(f) * 0.055, 1);
    feather.castShadow = true;
    tailGroup.add(feather);
  }
  for (let c = -2; c <= 2; c++) {
    const cov = new THREE.Mesh(tailCovertGeo, plumageMat);
    cov.position.set(c * 0.016, 0.016, 0.008 - Math.abs(c) * 0.003);
    cov.rotation.set(0.36, 0, c * 0.08);
    tailGroup.add(cov);
  }

  // 4. Two-Segment Raptor Wings (flight frame: span along ±X, feathers along -Z)
  // Sleek folded perch pose: arm tucks downward/forward along breast, flight cloak sweeps down & inward across back
  const leftWing = new THREE.Group();
  leftWing.rotation.order = 'YXZ';
  leftWing.position.set(-0.128, 0.368, 0.008);
  leftWing.rotation.set(-0.48, -0.38, 1.32);
  bodyGroup.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.rotation.order = 'YXZ';
  rightWing.position.set(0.128, 0.368, 0.008);
  rightWing.rotation.set(-0.48, 0.38, -1.32);
  bodyGroup.add(rightWing);

  const leftWingOuter = new THREE.Group();
  leftWingOuter.rotation.order = 'YXZ';
  leftWingOuter.position.set(-0.168, 0.0, 0.014);
  leftWingOuter.rotation.set(0.05, -0.18, -0.22);
  leftWing.add(leftWingOuter);

  const rightWingOuter = new THREE.Group();
  rightWingOuter.rotation.order = 'YXZ';
  rightWingOuter.position.set(0.168, 0.0, 0.014);
  rightWingOuter.rotation.set(0.05, 0.18, 0.22);
  rightWing.add(rightWingOuter);

  const innerArmGeo = track(new THREE.CapsuleGeometry(0.028, 0.145, 8, 14));
  const outerHandGeo = track(new THREE.CapsuleGeometry(0.019, 0.095, 6, 12));
  const shoulderCapGeo = track(new THREE.SphereGeometry(0.078, 16, 12, Math.PI / 2));
  const medianCovertGeo = createFeatherGeo(0.142, 0.048, 0.007);
  const covertFeatherGeo = createFeatherGeo(0.105, 0.048, 0.007);
  const secondaryGeo = createFeatherGeo(0.195, 0.048, 0.007);
  const primaryGeo = createFeatherGeo(0.235, 0.04, 0.0065);

  for (const [wingGroup, outerGroup, side] of [
    [leftWing, leftWingOuter, -1],
    [rightWing, rightWingOuter, 1],
  ] as const) {
    // Feathered shoulder cap & leading-edge wing arm
    const shoulderCap = new THREE.Mesh(shoulderCapGeo, plumageMat);
    shoulderCap.scale.set(1.14, 0.44, 0.94);
    shoulderCap.position.set(side * 0.055, 0.01, -0.012);
    shoulderCap.castShadow = true;
    wingGroup.add(shoulderCap);

    const innerArm = new THREE.Mesh(innerArmGeo, plumageMat);
    innerArm.rotation.z = Math.PI / 2;
    innerArm.scale.set(0.76, 1.0, 1.15);
    innerArm.position.set(side * 0.088, 0.004, 0.012);
    innerArm.castShadow = true;
    wingGroup.add(innerArm);

    // 5 overlapping barred secondary flight feathers extending backward (-Z)
    for (let s = 0; s < 5; s++) {
      const frac = s / 4;
      const sec = new THREE.Mesh(
        secondaryGeo,
        s % 2 === 0 ? wingFeatherMat : wingCovertMat
      );
      sec.position.set(side * (0.025 + frac * 0.135), 0.002 - frac * 0.003, 0.014);
      sec.rotation.set(Math.PI / 2 + 0.06, -side * (0.04 + frac * 0.08), 0);
      sec.scale.set(1, 0.94 + Math.sin(frac * Math.PI) * 0.08, 1);
      sec.castShadow = true;
      wingGroup.add(sec);
    }

    // Tier 1 & Tier 2 wing covert feathers layering cleanly over the secondaries
    for (let m = 0; m < 4; m++) {
      const frac = m / 3;
      const med = new THREE.Mesh(medianCovertGeo, wingCovertMat);
      med.position.set(side * (0.028 + frac * 0.122), 0.01, 0.013);
      med.rotation.set(Math.PI / 2 + 0.07, -side * (0.04 + frac * 0.07), 0);
      wingGroup.add(med);
    }
    for (let c = 0; c < 4; c++) {
      const frac = c / 3;
      const cov = new THREE.Mesh(covertFeatherGeo, plumageMat);
      cov.position.set(side * (0.032 + frac * 0.115), 0.017, 0.012);
      cov.rotation.set(Math.PI / 2 + 0.08, -side * (0.05 + frac * 0.07), 0);
      wingGroup.add(cov);
    }

    // Outer wrist leading-edge hand + 6 fanned slotted primary flight feathers
    const outerHand = new THREE.Mesh(outerHandGeo, wingCovertMat);
    outerHand.rotation.z = Math.PI / 2;
    outerHand.scale.set(0.7, 1.0, 1.08);
    outerHand.position.set(side * 0.048, 0.0, 0.0);
    outerHand.castShadow = true;
    outerGroup.add(outerHand);

    for (let p = 0; p < 6; p++) {
      const frac = p / 5;
      const pf = new THREE.Mesh(
        primaryGeo,
        p % 2 === 1 ? wingCovertMat : wingFeatherMat
      );
      const fanAngle = 0.12 + frac * 0.72;
      pf.position.set(side * (0.012 + frac * 0.072), 0.002 + frac * 0.005, 0.004 - frac * 0.012);
      pf.rotation.order = 'YXZ';
      pf.rotation.set(
        Math.PI / 2 + 0.04 - frac * 0.06,
        -side * fanAngle,
        side * (0.03 + frac * 0.07)
      );
      const lenScale = 0.98 - Math.pow(frac, 1.35) * 0.34;
      pf.scale.set(1 - frac * 0.18, lenScale, 1);
      pf.castShadow = true;
      outerGroup.add(pf);
    }
  }

  // 5. Sculpted Owl Head, Concentric Textured Facial Discs, Feathered Brows, Glossy Eyes & Hooked Beak
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.455, 0.014);
  bodyGroup.add(headGroup);

  const craniumGeo = track(new THREE.SphereGeometry(0.126, 30, 24, Math.PI / 2));
  const cranium = new THREE.Mesh(craniumGeo, plumageMat);
  cranium.scale.set(1.12, 0.92, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Plump feathered cheek ruffs framing the lower jaw
  const cheekGeo = track(new THREE.SphereGeometry(0.062, 16, 12, Math.PI / 2));
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, plumageMat);
    cheek.scale.set(1.06, 0.84, 0.84);
    cheek.position.set(side * 0.076, -0.028, 0.046);
    headGroup.add(cheek);
  }

  // Gently dished circular facial disc pad preserving concentric planar radial UVs
  const discPadGeo = track(new THREE.CircleGeometry(0.066, 28));
  const discPos = discPadGeo.attributes.position;
  for (let i = 0; i < discPos.count; i++) {
    const px = discPos.getX(i);
    const py = discPos.getY(i);
    const rNorm = Math.min(1, Math.hypot(px, py) / 0.066);
    discPos.setZ(i, Math.sin(rNorm * Math.PI * 0.72) * 0.014 - rNorm * rNorm * 0.004);
  }
  discPadGeo.computeVertexNormals();

  const discRuffGeo = track(new THREE.TorusGeometry(0.061, 0.013, 10, 26));
  const eyeRingGeo = track(new THREE.TorusGeometry(0.0285, 0.0042, 8, 22));
  const browFeatherGeo = createFeatherGeo(0.064, 0.024, 0.005);
  const lorePlumeGeo = createFeatherGeo(0.036, 0.014, 0.004);
  const irisGeo = track(new THREE.SphereGeometry(0.0275, 18, 14));
  const pupilGeo = track(new THREE.SphereGeometry(0.0165, 14, 12));
  const glintBigGeo = track(new THREE.SphereGeometry(0.0062, 8, 8));
  const glintSmallGeo = track(new THREE.SphereGeometry(0.0032, 6, 6));
  const eyelidGeo = track(
    new THREE.SphereGeometry(0.0305, 14, 10, Math.PI / 2, Math.PI * 2, 0, Math.PI * 0.56)
  );
  const tuftGeo = createFeatherGeo(0.092, 0.03, 0.006);

  const leftEyelid = new THREE.Group();
  const rightEyelid = new THREE.Group();
  const leftEar = new THREE.Group();
  const rightEar = new THREE.Group();

  for (const [side, eyelidPivot, earPivot] of [
    [-1, leftEyelid, leftEar],
    [1, rightEyelid, rightEar],
  ] as const) {
    // Textured radial facial disc feather dish
    const discPad = new THREE.Mesh(discPadGeo, discPadMat);
    discPad.scale.set(0.95, 1.05, 1.0);
    discPad.position.set(side * 0.047, 0.009, 0.106);
    discPad.rotation.y = side * 0.18;
    headGroup.add(discPad);

    // 3D feathered ruff rim framing the outer disc edge
    const discRuff = new THREE.Mesh(discRuffGeo, wingCovertMat);
    discRuff.scale.set(0.95, 1.05, 0.72);
    discRuff.position.set(side * 0.048, 0.009, 0.099);
    discRuff.rotation.y = side * 0.18;
    headGroup.add(discRuff);

    // Sculpted 2-feather expressive V-brow ridge & nasal lore bristles
    for (let b = 0; b < 2; b++) {
      const brow = new THREE.Mesh(
        browFeatherGeo,
        b === 0 ? wingFeatherMat : wingCovertMat
      );
      brow.position.set(side * (0.016 + b * 0.02), 0.033 + b * 0.009, 0.12 - b * 0.004);
      brow.rotation.order = 'YXZ';
      brow.rotation.set(0.14, side * (0.22 + b * 0.12), side * (Math.PI * 0.5 + 0.36 - b * 0.06));
      brow.scale.set(1, 0.94 - b * 0.14, 1);
      headGroup.add(brow);
    }

    const lore = new THREE.Mesh(lorePlumeGeo, trouserMat);
    lore.position.set(side * 0.013, 0.005, 0.118);
    lore.rotation.order = 'YXZ';
    lore.rotation.set(0.2, side * 0.22, side * (Math.PI * 0.5 - 0.72));
    headGroup.add(lore);

    // Dark orbital eyeliner rim + glossy amber-gold owl eye
    const eyeRing = new THREE.Mesh(eyeRingGeo, beakMat);
    eyeRing.position.set(side * 0.047, 0.014, 0.114);
    eyeRing.rotation.y = side * 0.14;
    headGroup.add(eyeRing);

    const iris = new THREE.Mesh(irisGeo, amberEyeMat);
    iris.scale.set(1, 1, 0.76);
    iris.position.set(side * 0.047, 0.014, 0.107);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, beakMat);
    pupil.scale.set(1, 1, 0.72);
    pupil.position.set(side * 0.047, 0.014, 0.118);
    headGroup.add(pupil);

    const glintA = new THREE.Mesh(glintBigGeo, mats.furWhite);
    glintA.position.set(side * 0.053, 0.021, 0.13);
    headGroup.add(glintA);

    const glintB = new THREE.Mesh(glintSmallGeo, mats.furWhite);
    glintB.position.set(side * 0.042, 0.008, 0.129);
    headGroup.add(glintB);

    // Upper eyelid pivoted around eye center for natural blinking
    eyelidPivot.position.set(side * 0.047, 0.014, 0.107);
    eyelidPivot.rotation.x = -1.04;
    const lidMesh = new THREE.Mesh(eyelidGeo, plumageMat);
    lidMesh.scale.set(1, 1, 0.8);
    eyelidPivot.add(lidMesh);
    headGroup.add(eyelidPivot);

    // Layered 3-blade feathered ear-horn tuft (sweeping cleanly along crown)
    earPivot.position.set(side * 0.068, 0.09, 0.012);
    earPivot.rotation.set(-0.24, 0, -side * 0.44);
    headGroup.add(earPivot);

    const tuftMain = new THREE.Mesh(tuftGeo, wingFeatherMat);
    tuftMain.rotation.x = Math.PI;
    earPivot.add(tuftMain);

    const tuftMid = new THREE.Mesh(tuftGeo, wingCovertMat);
    tuftMid.scale.set(0.84, 0.84, 0.9);
    tuftMid.position.set(-side * 0.006, 0.007, 0.005);
    tuftMid.rotation.set(Math.PI + 0.06, 0, -side * 0.12);
    earPivot.add(tuftMid);

    const tuftInner = new THREE.Mesh(tuftGeo, plumageMat);
    tuftInner.scale.set(0.68, 0.66, 0.85);
    tuftInner.position.set(-side * 0.011, 0.012, 0.009);
    tuftInner.rotation.set(Math.PI + 0.1, 0, -side * 0.22);
    earPivot.add(tuftInner);
  }

  // Two-Part Cere Bridge + Curved Hooked Raptor Beak
  const cereGeo = track(new THREE.SphereGeometry(0.019, 12, 10));
  const cere = new THREE.Mesh(cereGeo, cereMat);
  cere.scale.set(1.06, 0.76, 0.86);
  cere.position.set(0, 0.004, 0.114);
  headGroup.add(cere);

  const beakCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, -0.006, 0.024),
    new THREE.Vector3(0, -0.023, 0.041),
    new THREE.Vector3(0, -0.042, 0.044),
  ]);
  const beakGeo = track(
    createTaperedCurveGeometry(beakCurve, 12, 12, (t) => 0.0185 * Math.pow(1 - t * 0.92, 1.15))
  );
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.position.set(0, -0.002, 0.112);
  headGroup.add(beak);

  return {
    group,
    bodyGroup,
    headGroup,
    leftWing,
    rightWing,
    leftWingOuter,
    rightWingOuter,
    tailGroup,
    legsGroup,
    leftEyelid,
    rightEyelid,
    leftEar,
    rightEar,
    disposables,
  };
}

export function createCandyCane(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  // 1. Sculpted J-Hook Candy Cane (buried shaft from y = -0.22 up into a true semicircular hook)
  const hookRadius = 0.225;
  const hookCenterX = hookRadius;
  const hookBaseY = 1.08;
  const curvePts: THREE.Vector3[] = [
    new THREE.Vector3(0, -0.22, 0),
    new THREE.Vector3(0, 0.25, 0),
    new THREE.Vector3(0, 0.72, 0),
    new THREE.Vector3(0, hookBaseY, 0),
  ];
  for (let i = 1; i <= 12; i++) {
    const ang = Math.PI - (i / 12) * Math.PI;
    curvePts.push(
      new THREE.Vector3(
        hookCenterX + Math.cos(ang) * hookRadius,
        hookBaseY + Math.sin(ang) * hookRadius,
        0
      )
    );
  }
  curvePts.push(new THREE.Vector3(hookRadius * 2, hookBaseY - 0.14, 0));

  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.5);
  const caneRadius = 0.088;
  const caneGeo = createTaperedCurveGeometry(
    curve,
    96,
    28,
    (t) => {
      // Smooth rounded peppermint tip dome at the hook end
      if (t > 0.962) {
        const u = (t - 0.962) / 0.038;
        return caneRadius * Math.cos(Math.min(1, u) * Math.PI * 0.48);
      }
      return caneRadius;
    },
    true
  );
  const cane = new THREE.Mesh(caneGeo, mats.candyStripe);
  cane.castShadow = true;
  cane.receiveShadow = true;
  group.add(cane);

  // 2. Compacted snowbank collar hugging the cane entry point so it looks firmly jammed in snow
  const snowCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.055, 12, 22),
    mats.snow
  );
  snowCollar.rotation.x = Math.PI / 2;
  snowCollar.scale.set(1.1, 1.0, 0.65);
  snowCollar.position.y = 0.035;
  snowCollar.receiveShadow = true;
  group.add(snowCollar);

  for (let m = 0; m < 5; m++) {
    const ang = (m / 5) * Math.PI * 2 + 0.35;
    const dist = 0.12 + (m % 2) * 0.04;
    const clump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 1), mats.snow);
    clump.scale.set(1.35, 0.52, 1.15);
    clump.position.set(Math.cos(ang) * dist, 0.028, Math.sin(ang) * dist);
    clump.rotation.y = ang;
    clump.receiveShadow = true;
    group.add(clump);
  }

  // 3. Sculpted Satin Ribbon Bow + Tails + Holly Sprig wrapped snugly at y = 0.88
  const ribbonCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.093, 0.093, 0.068, 22),
    mats.ribbonGreen
  );
  ribbonCollar.position.y = 0.88;
  group.add(ribbonCollar);

  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.88, 0.09);
  group.add(bowGroup);

  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.024, 12, 24), mats.ribbonGreen);
    loop.scale.set(1.28, 0.82, 0.65);
    loop.position.set(side * 0.095, 0.025, 0);
    loop.rotation.z = side * 0.28;
    loop.rotation.y = -side * 0.25;
    bowGroup.add(loop);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.014), mats.ribbonGreen);
    tail.position.set(side * 0.062, -0.11, 0.01);
    tail.rotation.z = side * 0.32;
    tail.rotation.x = -0.14;
    bowGroup.add(tail);
  }

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), mats.ribbonGreen);
  knot.scale.set(1.0, 0.9, 0.85);
  bowGroup.add(knot);

  // Tiny festive red holly berries nestled in the ribbon knot
  for (const [bx, by, bz] of [
    [-0.018, 0.018, 0.036],
    [0.018, 0.015, 0.036],
    [0.0, -0.012, 0.038],
  ]) {
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), mats.festiveRed);
    berry.position.set(bx, by, bz);
    bowGroup.add(berry);
  }

  return group;
}

export function createGiftBox(
  mats: SharedSceneMaterials,
  boxColor: number,
  ribbonColor: number,
  size = 0.48
): THREE.Group {
  const group = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.42,
    metalness: 0.06,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.24,
    metalness: 0.72,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.88, size), boxMat);
  body.position.y = (size * 0.88) / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(size * 1.07, size * 0.18, size * 1.07), boxMat);
  lid.position.y = size * 0.88;
  lid.castShadow = true;
  group.add(lid);

  const rib1 = new THREE.Mesh(
    new THREE.BoxGeometry(size * 1.09, size * 0.99, size * 0.17),
    ribMat
  );
  rib1.position.y = (size * 0.96) / 2;
  group.add(rib1);

  const rib2 = new THREE.Mesh(
    new THREE.BoxGeometry(size * 0.17, size * 0.99, size * 1.09),
    ribMat
  );
  rib2.position.y = (size * 0.96) / 2;
  group.add(rib2);

  const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(size * 0.14, size * 0.032, 64, 16), ribMat);
  bow.position.y = size * 1.02;
  bow.rotation.x = Math.PI / 2;
  group.add(bow);

  void mats;
  return group;
}

export function createStump(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  const stumpPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.02, 0.0),
    new THREE.Vector2(0.84, 0.22),
    new THREE.Vector2(0.75, 0.48),
    new THREE.Vector2(0.78, 0.68),
    new THREE.Vector2(0.0, 0.68),
  ];
  const stumpBody = new THREE.Mesh(new THREE.LatheGeometry(stumpPoints, 48), mats.bark);
  stumpBody.castShadow = true;
  stumpBody.receiveShadow = true;
  group.add(stumpBody);

  const topDisc = new THREE.Mesh(new THREE.CircleGeometry(0.77, 48), mats.stumpTop);
  topDisc.rotation.x = -Math.PI / 2;
  topDisc.position.y = 0.682;
  topDisc.receiveShadow = true;
  group.add(topDisc);

  const snowPatch = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 18), mats.snow);
  snowPatch.scale.set(1.4, 0.42, 1.1);
  snowPatch.position.set(-0.44, 0.64, 0.34);
  group.add(snowPatch);
  return group;
}

export function createDrum(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.62, 48), mats.walnut);
  shell.position.y = 0.31;
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  for (const ry of [0.06, 0.59]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.04, 20, 56), mats.brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = ry;
    group.add(rim);
  }

  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.54, 14), mats.brass);
    rod.position.set(Math.cos(ang) * 0.7, 0.32, Math.sin(ang) * 0.7);
    group.add(rod);
  }

  return group;
}

export function createLadder(mats: SharedSceneMaterials): THREE.Group {
  const group = new THREE.Group();
  const railGeo = new THREE.CylinderGeometry(0.055, 0.06, 4.1, 20);

  for (const side of [-0.36, 0.36]) {
    const rail = new THREE.Mesh(railGeo, mats.walnut);
    rail.position.set(side, 2.05, 0);
    rail.castShadow = true;
    group.add(rail);
  }

  const rungGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.74, 20);
  for (let i = 0; i < 7; i++) {
    const rung = new THREE.Mesh(rungGeo, mats.walnut);
    rung.rotation.z = Math.PI / 2;
    rung.position.y = 0.45 + i * 0.54;
    rung.castShadow = true;
    group.add(rung);
  }

  return group;
}
