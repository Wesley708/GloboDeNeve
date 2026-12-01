import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WheelSlice } from '../types/roleta';
import {
  createCarvedWheelBackTexture,
  createHubButtonTexture,
  createPlazaFloorTexture,
  createWheelFaceTexture,
  createWoodTexture,
} from './roletaTextures';
import { createGiftBox, SharedSceneMaterials } from './roletaCharacters';

export interface MarqueeBulb {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  index: number;
}

export const WHEEL_SCALE = 1.0;
export const WHEEL_PLAZA_RADIUS = 4.75;
export const WHEEL_CENTER_Y = 3.52;
export const WHEEL_DISC_RADIUS = 2.65;
export const WHEEL_RIM_RADIUS = 2.76;
export const WHEEL_HUB_RADIUS = 0.72;
export const WHEEL_FRONT_Z = 0.24;
export const WHEEL_HUB_FACE_Z = 0.282;

export interface WheelRig {
  root: THREE.Group;
  wheelAssembly: THREE.Group;
  wheelDiscGroup: THREE.Group;
  clapperPivot: THREE.Group;
  hubMesh: THREE.Mesh;
  marqueeBulbs: MarqueeBulb[];
  setScale: (s: number) => void;
  getScale: () => number;
  updateSlices: (slices: WheelSlice[], maxAnisotropy: number) => void;
  updateMarquee: (elapsed: number, spinning: boolean) => void;
  dispose: () => void;
}

const MARQUEE_COLORS = [0xffdf6b, 0xff4b5c, 0x38d399, 0x60a5fa, 0xfbbf24, 0xf472b6];

export function buildWheelRig(
  slices: WheelSlice[],
  mats: SharedSceneMaterials,
  maxAnisotropy: number
): WheelRig {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };

  const root = new THREE.Group();
  root.name = 'Roleta_Natalina_Principal';

  const wheelAssembly = new THREE.Group();
  wheelAssembly.name = 'Conjunto_Roleta_Principal';
  wheelAssembly.scale.setScalar(1.0);
  wheelAssembly.position.y = 0;
  root.add(wheelAssembly);

  const wheelCenterY = 3.52;
  const wheelRadius = 2.65;
  const rimRadius = 2.76;

  // 1. Circular Paved Stone Plaza Floor + Stepped Walnut Stage + Rear A-Frame Axle Tower & Rim Cradles
  // Ground-level circular paved courtyard beneath the Roleta (r = 7.60m, meeting the r = 7.58m brick collar)
  const plazaFloorTex = createPlazaFloorTexture(maxAnisotropy);
  const plazaFloorMat = new THREE.MeshStandardMaterial({
    map: plazaFloorTex,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.35,
  });
  disposableMats.push(plazaFloorMat);

  const plazaStoneMat = new THREE.MeshStandardMaterial({
    color: 0x8c7b6b,
    roughness: 0.86,
    metalness: 0.03,
    envMapIntensity: 0.3,
  });
  disposableMats.push(plazaStoneMat);

  const plazaBaseGeo = trackGeo(
    new THREE.CylinderGeometry(WHEEL_PLAZA_RADIUS, WHEEL_PLAZA_RADIUS + 0.12, 0.14, 72)
  );
  const plazaBase = new THREE.Mesh(plazaBaseGeo, plazaStoneMat);
  plazaBase.name = 'Piso_Circular_Praca_Roleta';
  plazaBase.position.set(0, 0.0, 0);
  plazaBase.receiveShadow = true;
  root.add(plazaBase);

  const plazaSurfaceGeo = trackGeo(new THREE.CircleGeometry(WHEEL_PLAZA_RADIUS - 0.04, 72));
  const plazaSurface = new THREE.Mesh(plazaSurfaceGeo, plazaFloorMat);
  plazaSurface.rotation.x = -Math.PI / 2;
  plazaSurface.position.set(0, 0.072, 0);
  plazaSurface.receiveShadow = true;
  root.add(plazaSurface);

  const plazaCurbGeo = trackGeo(new THREE.TorusGeometry(WHEEL_PLAZA_RADIUS - 0.01, 0.055, 12, 72));
  const plazaCurb = new THREE.Mesh(plazaCurbGeo, plazaStoneMat);
  plazaCurb.rotation.x = Math.PI / 2;
  plazaCurb.position.set(0, 0.055, 0);
  plazaCurb.receiveShadow = true;
  root.add(plazaCurb);

  // Two-tier stepped walnut & brass stage pedestal seated cleanly on the paved floor (y = 0.072)
  const lowerStepGeo = trackGeo(new RoundedBoxGeometry(5.76, 0.11, 1.88, 4, 0.035));
  const lowerStep = new THREE.Mesh(lowerStepGeo, mats.walnut);
  lowerStep.position.set(0, 0.125, -0.18);
  lowerStep.castShadow = true;
  lowerStep.receiveShadow = true;
  wheelAssembly.add(lowerStep);

  const lowerBrassTrimGeo = trackGeo(new RoundedBoxGeometry(5.82, 0.028, 1.94, 2, 0.012));
  const lowerBrassTrim = new THREE.Mesh(lowerBrassTrimGeo, mats.brass);
  lowerBrassTrim.position.set(0, 0.085, -0.18);
  wheelAssembly.add(lowerBrassTrim);

  const upperDeckGeo = trackGeo(new RoundedBoxGeometry(5.44, 0.1, 1.54, 4, 0.03));
  const upperDeck = new THREE.Mesh(upperDeckGeo, mats.walnut);
  upperDeck.position.set(0, 0.22, -0.18);
  upperDeck.castShadow = true;
  upperDeck.receiveShadow = true;
  wheelAssembly.add(upperDeck);

  // Side plinth pads on the upper deck for the twin outer stanchions
  const stanchionPlinthGeo = trackGeo(new RoundedBoxGeometry(0.64, 0.09, 0.86, 3, 0.025));
  const stanchionTrimGeo = trackGeo(new RoundedBoxGeometry(0.68, 0.022, 0.9, 2, 0.01));
  for (const sx of [-2.38, 2.38]) {
    const stPlinth = new THREE.Mesh(stanchionPlinthGeo, mats.walnut);
    stPlinth.position.set(sx, 0.31, -0.14);
    stPlinth.castShadow = true;
    stPlinth.receiveShadow = true;
    wheelAssembly.add(stPlinth);

    const stTrim = new THREE.Mesh(stanchionTrimGeo, mats.brass);
    stTrim.position.set(sx, 0.365, -0.14);
    wheelAssembly.add(stTrim);
  }

  // Front centered ornate brass plaque cleanly mounted on lower stage front face
  const plaqueGeo = trackGeo(new RoundedBoxGeometry(1.38, 0.19, 0.05, 3, 0.02));
  const plaque = new THREE.Mesh(plaqueGeo, mats.brass);
  plaque.position.set(0, 0.14, 0.765);
  wheelAssembly.add(plaque);

  const plaqueInnerGeo = trackGeo(new RoundedBoxGeometry(1.24, 0.13, 0.055, 2, 0.01));
  const plaqueInner = new THREE.Mesh(plaqueInnerGeo, mats.festiveRed);
  plaqueInner.position.set(0, 0.14, 0.77);
  wheelAssembly.add(plaqueInner);

  const plaqueGem = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 18, 14)), mats.brass);
  plaqueGem.scale.set(1.1, 1.1, 0.45);
  plaqueGem.position.set(0, 0.14, 0.798);
  wheelAssembly.add(plaqueGem);

  for (const bx of [-0.56, -0.28, 0.28, 0.56]) {
    const rivet = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 12, 10)), mats.brass);
    rivet.position.set(bx, 0.14, 0.796);
    wheelAssembly.add(rivet);
  }

  // Small turned brass corner bollards framing the 4 upper stage corners
  const bollardBaseGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.18, 20));
  const bollardCapGeo = trackGeo(new THREE.SphereGeometry(0.062, 16, 12));
  for (const bx of [-2.56, 2.56]) {
    for (const bz of [-0.84, 0.48]) {
      const bollard = new THREE.Mesh(bollardBaseGeo, mats.walnut);
      bollard.position.set(bx, 0.36, bz);
      bollard.castShadow = true;
      wheelAssembly.add(bollard);

      const bollardCap = new THREE.Mesh(bollardCapGeo, mats.brass);
      bollardCap.position.set(bx, 0.47, bz);
      wheelAssembly.add(bollardCap);
    }
  }

  // Rear A-Frame Axle Support Tower (real structural hub mount leaving carved backplate unobstructed)
  const axleShaftGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.41, 24));
  const axleShaft = new THREE.Mesh(axleShaftGeo, mats.walnut);
  axleShaft.rotation.x = Math.PI / 2;
  axleShaft.position.set(0, wheelCenterY, -0.575);
  axleShaft.castShadow = true;
  wheelAssembly.add(axleShaft);

  const bearingHousingGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 28));
  const bearingHousing = new THREE.Mesh(bearingHousingGeo, mats.brass);
  bearingHousing.rotation.x = Math.PI / 2;
  bearingHousing.position.set(0, wheelCenterY, -0.68);
  bearingHousing.castShadow = true;
  wheelAssembly.add(bearingHousing);

  const rearAxleCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 20, 14)), mats.walnut);
  rearAxleCap.scale.set(1, 1, 0.6);
  rearAxleCap.position.set(0, wheelCenterY, -0.77);
  wheelAssembly.add(rearAxleCap);

  const yokeCrossheadGeo = trackGeo(new RoundedBoxGeometry(0.68, 0.28, 0.26, 3, 0.04));
  const yokeCrosshead = new THREE.Mesh(yokeCrossheadGeo, mats.walnut);
  yokeCrosshead.position.set(0, 3.48, -0.68);
  yokeCrosshead.castShadow = true;
  yokeCrosshead.receiveShadow = true;
  wheelAssembly.add(yokeCrosshead);

  const upAxis = new THREE.Vector3(0, 1, 0);
  const aFrameCrossBeamGeo = trackGeo(new RoundedBoxGeometry(1.94, 0.14, 0.16, 2, 0.025));
  const aFrameCrossBeam = new THREE.Mesh(aFrameCrossBeamGeo, mats.walnut);
  aFrameCrossBeam.position.set(0, 1.65, -0.72);
  aFrameCrossBeam.castShadow = true;
  aFrameCrossBeam.receiveShadow = true;
  wheelAssembly.add(aFrameCrossBeam);

  for (const sign of [-1, 1]) {
    const legStart = new THREE.Vector3(sign * 1.48, 0.26, -0.76);
    const legEnd = new THREE.Vector3(sign * 0.22, 3.46, -0.68);
    const legVec = new THREE.Vector3().subVectors(legEnd, legStart);
    const legLen = legVec.length();
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.145, legLen, 24));
    const leg = new THREE.Mesh(legGeo, mats.walnut);
    leg.position.copy(legStart).addScaledVector(legVec, 0.5);
    leg.quaternion.setFromUnitVectors(upAxis, legVec.clone().normalize());
    leg.castShadow = true;
    leg.receiveShadow = true;
    wheelAssembly.add(leg);

    // Brass footing collar on upper deck
    const footCollar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.165, 0.185, 0.09, 20)),
      mats.brass
    );
    footCollar.position.set(sign * 1.48, 0.305, -0.76);
    wheelAssembly.add(footCollar);

    // Brass gusset collar at cross-beam junction (y = 1.65)
    const gusset = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.18, 18)),
      mats.brass
    );
    gusset.position.set(sign * 0.93, 1.65, -0.72);
    gusset.quaternion.copy(leg.quaternion);
    wheelAssembly.add(gusset);
  }

  // Twin Outer Turned Walnut Stanchions + Rim-Cradle Arms routed cleanly outside the wheel circumference
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.16, 1.12, 32));
  const pillarCapitalGeo = trackGeo(new THREE.CylinderGeometry(0.185, 0.125, 0.12, 32));
  const saddleGeo = trackGeo(new RoundedBoxGeometry(0.1, 0.36, 0.22, 3, 0.025));

  for (const sx of [-2.44, 2.44]) {
    const sign = sx > 0 ? 1 : -1;

    const pillar = new THREE.Mesh(pillarGeo, mats.walnut);
    pillar.position.set(sx, 0.92, 0.02);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    wheelAssembly.add(pillar);

    const baseCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.165, 0.03, 14, 32)), mats.brass);
    baseCollar.rotation.x = Math.PI / 2;
    baseCollar.position.set(sx, 0.39, 0.02);
    wheelAssembly.add(baseCollar);

    const capital = new THREE.Mesh(pillarCapitalGeo, mats.brass);
    capital.position.set(sx, 1.5, 0.02);
    capital.castShadow = true;
    wheelAssembly.add(capital);

    // Diagonal walnut buttress brace from inboard rear deck to outer stanchion shaft
    const braceStart = new THREE.Vector3(sign * 2.02, 0.31, -0.34);
    const braceEnd = new THREE.Vector3(sx, 1.24, 0.02);
    const braceVec = new THREE.Vector3().subVectors(braceEnd, braceStart);
    const braceGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.105, braceVec.length(), 20));
    const brace = new THREE.Mesh(braceGeo, mats.walnut);
    brace.position.copy(braceStart).addScaledVector(braceVec, 0.5);
    brace.quaternion.setFromUnitVectors(upAxis, braceVec.clone().normalize());
    brace.castShadow = true;
    wheelAssembly.add(brace);

    // Curved forged brass cradle arm sweeping outside r = 2.90m up to kiss the outer walnut rim
    const cradleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 1.5, 0.02),
      new THREE.Vector3(sign * 2.96, 2.06, 0.02),
      new THREE.Vector3(sign * 2.97, 2.68, 0.02),
      new THREE.Vector3(sign * 2.83, 2.81, 0.02),
    ]);
    const cradleGeo = trackGeo(new THREE.TubeGeometry(cradleCurve, 28, 0.05, 14, false));
    const cradleArm = new THREE.Mesh(cradleGeo, mats.brass);
    cradleArm.castShadow = true;
    wheelAssembly.add(cradleArm);

    const saddle = new THREE.Mesh(saddleGeo, mats.brass);
    saddle.position.set(sign * 2.85, 2.8, 0.0);
    saddle.rotation.z = -sign * 0.248;
    saddle.castShadow = true;
    wheelAssembly.add(saddle);
  }

  // Festive Wrapped Gift Boxes nestled under the wheel arch & generously framing the foot of the stage
  const stageGifts: Array<{
    pos: [number, number, number];
    ry: number;
    boxColor: number;
    ribbonColor: number;
    size: number;
  }> = [
    // Under center of wheel arch on the upper walnut deck (y = 0.27, cleanly below 0.64m lowest rim)
    { pos: [-0.54, 0.27, 0.14], ry: 0.32, boxColor: 0xc82333, ribbonColor: 0xf6c445, size: 0.33 },
    { pos: [0.52, 0.27, 0.16], ry: -0.45, boxColor: 0x1e6b43, ribbonColor: 0xf6c445, size: 0.33 },
    { pos: [0.02, 0.27, -0.28], ry: 0.18, boxColor: 0x1d4ed8, ribbonColor: 0xf6c445, size: 0.31 },
    // Larger gifts filling the rising left & right curves under the wheel arch
    { pos: [-1.12, 0.27, 0.18], ry: -0.24, boxColor: 0x1e6b43, ribbonColor: 0xc82333, size: 0.44 },
    { pos: [1.12, 0.27, 0.18], ry: 0.38, boxColor: 0xc82333, ribbonColor: 0xf6c445, size: 0.46 },
    { pos: [-1.78, 0.27, 0.08], ry: 0.14, boxColor: 0x1d4ed8, ribbonColor: 0xf6c445, size: 0.56 },
    { pos: [-1.78, 0.27 + 0.56 * 0.92, 0.08], ry: -0.35, boxColor: 0xc82333, ribbonColor: 0xf6c445, size: 0.34 },
    { pos: [1.78, 0.27, 0.06], ry: -0.22, boxColor: 0xd99b26, ribbonColor: 0xb91c1c, size: 0.54 },
    { pos: [-1.12, 0.27, -0.34], ry: 0.52, boxColor: 0xd99b26, ribbonColor: 0x1e6b43, size: 0.38 },
    // Generous front-left gift pile on the paved plaza floor (y = 0.072, well clear of plaque & wheel face)
    { pos: [-1.34, 0.072, 1.15], ry: 0.36, boxColor: 0x1e6b43, ribbonColor: 0xf6c445, size: 0.62 },
    { pos: [-1.34, 0.072 + 0.62 * 0.92, 1.15], ry: -0.28, boxColor: 0xc82333, ribbonColor: 0xf6c445, size: 0.36 },
    { pos: [-2.04, 0.072, 1.12], ry: -0.18, boxColor: 0xc82333, ribbonColor: 0x1e6b43, size: 0.54 },
    { pos: [-2.68, 0.072, 1.06], ry: 0.44, boxColor: 0x1d4ed8, ribbonColor: 0xf6c445, size: 0.44 },
    { pos: [-1.78, 0.072, 1.62], ry: 0.62, boxColor: 0xd99b26, ribbonColor: 0xc82333, size: 0.36 },
    // Generous front-right gift pile on the paved plaza floor (y = 0.072)
    { pos: [1.34, 0.072, 1.14], ry: -0.32, boxColor: 0xc82333, ribbonColor: 0xf6c445, size: 0.6 },
    { pos: [2.04, 0.072, 1.1], ry: 0.24, boxColor: 0x1d4ed8, ribbonColor: 0xf6c445, size: 0.58 },
    { pos: [2.04, 0.072 + 0.58 * 0.92, 1.1], ry: -0.42, boxColor: 0x1e6b43, ribbonColor: 0xf6c445, size: 0.35 },
    { pos: [2.68, 0.072, 1.02], ry: -0.5, boxColor: 0x1e6b43, ribbonColor: 0xc82333, size: 0.46 },
    { pos: [1.74, 0.072, 1.62], ry: 0.48, boxColor: 0xd99b26, ribbonColor: 0x1d4ed8, size: 0.38 },
    // Side & rear stage flank gifts on the paved plaza floor
    { pos: [-3.22, 0.072, 0.22], ry: 0.28, boxColor: 0xc82333, ribbonColor: 0xf6c445, size: 0.48 },
    { pos: [3.22, 0.072, 0.18], ry: -0.36, boxColor: 0x1e6b43, ribbonColor: 0xf6c445, size: 0.5 },
    { pos: [-1.95, 0.072, -1.52], ry: 0.4, boxColor: 0x1e6b43, ribbonColor: 0xf6c445, size: 0.54 },
    { pos: [1.88, 0.072, -1.5], ry: -0.25, boxColor: 0xc82333, ribbonColor: 0xf6c445, size: 0.56 },
    { pos: [1.16, 0.072, -1.56], ry: 0.55, boxColor: 0x1d4ed8, ribbonColor: 0xf6c445, size: 0.4 },
  ];

  const trackedGiftMats = new Set<THREE.Material>();
  for (const cfg of stageGifts) {
    const gift = createGiftBox(mats, cfg.boxColor, cfg.ribbonColor, cfg.size);
    gift.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    gift.rotation.y = cfg.ry;
    gift.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        trackGeo(obj.geometry);
        const m = obj.material;
        if (Array.isArray(m)) {
          m.forEach((item) => {
            if (!trackedGiftMats.has(item)) {
              trackedGiftMats.add(item);
              disposableMats.push(item);
            }
          });
        } else if (m && !trackedGiftMats.has(m)) {
          trackedGiftMats.add(m);
          disposableMats.push(m);
        }
      }
    });
    wheelAssembly.add(gift);
  }

  // 2. Slender Carved Walnut Frame + Multi-Tiered Brass Inlay Rings & Star Studs
  // Main sleek walnut torus (reduced from thick 0.25 tube to sleek 0.11 tube!)
  const outerTorusGeo = trackGeo(new THREE.TorusGeometry(rimRadius, 0.115, 22, 72));
  const outerTorus = new THREE.Mesh(outerTorusGeo, mats.walnut);
  outerTorus.position.set(0, wheelCenterY, 0.02);
  outerTorus.castShadow = true;
  outerTorus.receiveShadow = true;
  wheelAssembly.add(outerTorus);

  // Fine inner brass inlay ring right at the edge of the spinning face
  const innerBrassRingGeo = trackGeo(new THREE.TorusGeometry(wheelRadius + 0.018, 0.024, 14, 72));
  const innerBrassRing = new THREE.Mesh(innerBrassRingGeo, mats.brass);
  innerBrassRing.position.set(0, wheelCenterY, 0.135);
  wheelAssembly.add(innerBrassRing);

  // Outer decorative beaded brass boundary trim
  const outerBrassTrimGeo = trackGeo(new THREE.TorusGeometry(rimRadius + 0.095, 0.028, 14, 72));
  const outerBrassTrim = new THREE.Mesh(outerBrassTrimGeo, mats.brass);
  outerBrassTrim.position.set(0, wheelCenterY, 0.065);
  wheelAssembly.add(outerBrassTrim);

  // Middle brass filigree inlay cord
  const midFiligreeRingGeo = trackGeo(new THREE.TorusGeometry(wheelRadius + 0.048, 0.014, 10, 72));
  const midFiligreeRing = new THREE.Mesh(midFiligreeRingGeo, mats.brass);
  midFiligreeRing.position.set(0, wheelCenterY, 0.155);
  wheelAssembly.add(midFiligreeRing);

  // Rear solid walnut housing drum (slenderized to match refined diameter)
  const rearDrumGeo = trackGeo(new THREE.CylinderGeometry(rimRadius + 0.06, rimRadius + 0.06, 0.2, 64));
  const rearDrum = new THREE.Mesh(rearDrumGeo, mats.walnut);
  rearDrum.rotation.x = Math.PI / 2;
  rearDrum.position.set(0, wheelCenterY, -0.12);
  rearDrum.castShadow = true;
  rearDrum.receiveShadow = true;
  wheelAssembly.add(rearDrum);

  // Handcrafted carved wood backplate, radial timber ribs, mouldings & turned wood rosette hub
  const carvedBackTex = createCarvedWheelBackTexture(maxAnisotropy);
  const carvedBackMat = new THREE.MeshStandardMaterial({
    map: carvedBackTex,
    roughness: 0.64,
    metalness: 0.03,
    envMapIntensity: 0.35,
  });
  disposableMats.push(carvedBackMat);

  const carvedCedarTex = createWoodTexture('#6b3b1f', '#3d1e0d', maxAnisotropy);
  const carvedCedarMat = new THREE.MeshStandardMaterial({
    map: carvedCedarTex,
    roughness: 0.6,
    metalness: 0.03,
    envMapIntensity: 0.36,
  });
  disposableMats.push(carvedCedarMat);

  const rearCarvingGroup = new THREE.Group();
  rearCarvingGroup.name = 'Traseira_Madeira_Entalhada';
  rearCarvingGroup.position.set(0, wheelCenterY, 0);
  wheelAssembly.add(rearCarvingGroup);

  const rearBackplateGeo = trackGeo(new THREE.CircleGeometry(rimRadius - 0.02, 72));
  const rearBackplate = new THREE.Mesh(rearBackplateGeo, carvedBackMat);
  rearBackplate.rotation.y = Math.PI;
  rearBackplate.position.z = -0.223;
  rearBackplate.receiveShadow = true;
  rearCarvingGroup.add(rearBackplate);

  // Concentric stepped wood mouldings
  const rearOuterMoulding = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(rimRadius - 0.03, 0.062, 16, 72)),
    mats.walnut
  );
  rearOuterMoulding.position.z = -0.228;
  rearOuterMoulding.castShadow = true;
  rearOuterMoulding.receiveShadow = true;
  rearCarvingGroup.add(rearOuterMoulding);

  const rearMidMoulding = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.72, 0.044, 14, 64)),
    carvedCedarMat
  );
  rearMidMoulding.position.z = -0.228;
  rearMidMoulding.castShadow = true;
  rearMidMoulding.receiveShadow = true;
  rearCarvingGroup.add(rearMidMoulding);

  const rearInnerCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.72, 0.048, 14, 48)),
    mats.walnut
  );
  rearInnerCollar.position.z = -0.232;
  rearInnerCollar.castShadow = true;
  rearInnerCollar.receiveShadow = true;
  rearCarvingGroup.add(rearInnerCollar);

  // 12 radial carved timber braces with walnut dowel pegs and diamond bosses
  const rearRibGeo = trackGeo(new RoundedBoxGeometry(0.12, 1.98, 0.056, 2, 0.016));
  const rearDowelGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.038, 0.05, 14));
  const rearDiamondGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);

    const rib = new THREE.Mesh(rearRibGeo, carvedCedarMat);
    rib.position.set(cos * 1.71, sin * 1.71, -0.236);
    rib.rotation.z = ang - Math.PI / 2;
    rib.castShadow = true;
    rib.receiveShadow = true;
    rearCarvingGroup.add(rib);

    const dowel = new THREE.Mesh(rearDowelGeo, mats.walnut);
    dowel.rotation.x = Math.PI / 2;
    dowel.position.set(cos * 2.66, sin * 2.66, -0.258);
    dowel.castShadow = true;
    rearCarvingGroup.add(dowel);

    const diamond = new THREE.Mesh(rearDiamondGeo, mats.walnut);
    diamond.scale.set(0.85, 1.35, 0.42);
    diamond.rotation.z = ang - Math.PI / 2;
    diamond.position.set(cos * 1.72, sin * 1.72, -0.258);
    diamond.castShadow = true;
    rearCarvingGroup.add(diamond);
  }

  // Multi-tiered lathe-turned hardwood axle hub (walnut + carved cedar, zero metal)
  const rearHubBaseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.66, 0.028),
    new THREE.Vector2(0.55, 0.038),
    new THREE.Vector2(0.52, 0.068),
    new THREE.Vector2(0.0, 0.072),
  ];
  const rearHubBaseGeo = trackGeo(new THREE.LatheGeometry(rearHubBaseProfile, 48));
  const rearHubBase = new THREE.Mesh(rearHubBaseGeo, mats.walnut);
  rearHubBase.rotation.x = -Math.PI / 2;
  rearHubBase.position.z = -0.22;
  rearHubBase.castShadow = true;
  rearHubBase.receiveShadow = true;
  rearCarvingGroup.add(rearHubBase);

  const rearHubCedarProfile = [
    new THREE.Vector2(0.0, 0.062),
    new THREE.Vector2(0.44, 0.062),
    new THREE.Vector2(0.42, 0.088),
    new THREE.Vector2(0.32, 0.098),
    new THREE.Vector2(0.28, 0.122),
    new THREE.Vector2(0.0, 0.125),
  ];
  const rearHubCedarGeo = trackGeo(new THREE.LatheGeometry(rearHubCedarProfile, 44));
  const rearHubCedar = new THREE.Mesh(rearHubCedarGeo, carvedCedarMat);
  rearHubCedar.rotation.x = -Math.PI / 2;
  rearHubCedar.position.z = -0.22;
  rearHubCedar.castShadow = true;
  rearHubCedar.receiveShadow = true;
  rearCarvingGroup.add(rearHubCedar);

  // 8-petal carved wooden rosette medallion at the rear axle center
  const rosetteShape = new THREE.Shape();
  const petalCount = 8;
  const petalSteps = 64;
  for (let i = 0; i <= petalSteps; i++) {
    const t = (i / petalSteps) * Math.PI * 2;
    const r = 0.21 + 0.075 * Math.abs(Math.cos((t * petalCount) / 2));
    const x = Math.cos(t) * r;
    const y = Math.sin(t) * r;
    if (i === 0) rosetteShape.moveTo(x, y);
    else rosetteShape.lineTo(x, y);
  }
  rosetteShape.closePath();

  const rosetteGeo = trackGeo(
    new THREE.ExtrudeGeometry(rosetteShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    })
  );
  rosetteGeo.center();
  const rearRosette = new THREE.Mesh(rosetteGeo, mats.walnut);
  rearRosette.position.z = -0.342;
  rearRosette.castShadow = true;
  rearRosette.receiveShadow = true;
  rearCarvingGroup.add(rearRosette);

  const rearCenterKnob = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.105, 22, 14)),
    carvedCedarMat
  );
  rearCenterKnob.scale.set(1, 1, 0.52);
  rearCenterKnob.position.z = -0.365;
  rearCenterKnob.castShadow = true;
  rearCarvingGroup.add(rearCenterKnob);

  const rearCenterPin = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.042, 16, 12)),
    mats.walnut
  );
  rearCenterPin.scale.set(1, 1, 0.65);
  rearCenterPin.position.z = -0.405;
  rearCarvingGroup.add(rearCenterPin);

  // 3. 32 Glowing Carnival Marquee Bulbs + 32 Alternating Embossed Brass Star Studs
  const marqueeBulbs: MarqueeBulb[] = [];
  const bulbCount = 32;
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.076, 12, 10));
  const socketGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.084, 0.075, 12));
  const reflectorDishGeo = trackGeo(new THREE.TorusGeometry(0.08, 0.014, 8, 14));

  // Faceted 8-point brass star stud geometry for alternating decorative rivets
  const starStudGeo = trackGeo(new THREE.OctahedronGeometry(0.038, 0));

  for (let i = 0; i < bulbCount; i++) {
    const ang = (i / bulbCount) * Math.PI * 2;
    const bx = Math.cos(ang) * rimRadius;
    const by = wheelCenterY + Math.sin(ang) * rimRadius;

    // Fluted brass socket
    const socket = new THREE.Mesh(socketGeo, mats.brass);
    socket.rotation.x = Math.PI / 2;
    socket.position.set(bx, by, 0.165);
    wheelAssembly.add(socket);

    // Reflective dish washer behind bulb
    const dish = new THREE.Mesh(reflectorDishGeo, mats.brass);
    dish.position.set(bx, by, 0.185);
    wheelAssembly.add(dish);

    const baseColor = new THREE.Color(MARQUEE_COLORS[i % MARQUEE_COLORS.length]);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: 1.25,
      roughness: 0.18,
      metalness: 0.06,
    });
    disposableMats.push(bulbMat);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(bx, by, 0.235);
    wheelAssembly.add(bulb);

    marqueeBulbs.push({ mesh: bulb, material: bulbMat, baseColor, index: i });

    // Alternating embossed brass star stud situated exactly halfway between bulbs
    const midAng = ((i + 0.5) / bulbCount) * Math.PI * 2;
    const sx = Math.cos(midAng) * (rimRadius + 0.005);
    const sy = wheelCenterY + Math.sin(midAng) * (rimRadius + 0.005);

    const starStud = new THREE.Mesh(starStudGeo, mats.brass);
    starStud.scale.set(1.15, 1.15, 0.65);
    starStud.position.set(sx, sy, 0.155);
    starStud.rotation.z = midAng + Math.PI / 4;
    wheelAssembly.add(starStud);
  }

  // Four Victorian ornate quadrant brass brackets (at 45°, 135°, 225°, 315°) clamping the rim
  const bracketPlateGeo = trackGeo(new RoundedBoxGeometry(0.18, 0.18, 0.06, 2, 0.02));
  const bracketGemGeo = trackGeo(new THREE.SphereGeometry(0.042, 14, 12));
  for (let q = 0; q < 4; q++) {
    const qAng = (q * Math.PI) / 2 + Math.PI / 4;
    const qx = Math.cos(qAng) * (rimRadius + 0.06);
    const qy = wheelCenterY + Math.sin(qAng) * (rimRadius + 0.06);

    const bracket = new THREE.Mesh(bracketPlateGeo, mats.brass);
    bracket.position.set(qx, qy, 0.11);
    bracket.rotation.z = qAng;
    bracket.castShadow = true;
    wheelAssembly.add(bracket);

    const gem = new THREE.Mesh(bracketGemGeo, q % 2 === 0 ? mats.festiveRed : mats.brass);
    gem.scale.set(1, 1, 0.5);
    gem.position.set(qx, qy, 0.145);
    wheelAssembly.add(gem);
  }

  // Festive 12 O'Clock Carved Brass Crown Crest & Evergreen Garland behind Clapper
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, wheelCenterY + rimRadius, 0.04);
  wheelAssembly.add(crownGroup);

  const crownArchGeo = trackGeo(new THREE.TorusGeometry(0.5, 0.05, 18, 48, Math.PI));
  const crownArch = new THREE.Mesh(crownArchGeo, mats.brass);
  crownArch.position.set(0, 0.06, -0.02);
  crownGroup.add(crownArch);

  const crownBackingGeo = trackGeo(new THREE.CylinderGeometry(0.4, 0.46, 0.12, 32));
  const crownBacking = new THREE.Mesh(crownBackingGeo, mats.walnut);
  crownBacking.rotation.x = Math.PI / 2;
  crownBacking.position.set(0, 0.12, -0.04);
  crownGroup.add(crownBacking);

  const crownFinial = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.12, 0)), mats.brass);
  crownFinial.scale.set(0.95, 1.25, 0.55);
  crownFinial.position.set(0, 0.62, -0.01);
  crownGroup.add(crownFinial);

  // Flank evergreen pine boughs & holly berries crowning the top arch
  const foliageGeo = trackGeo(new THREE.SphereGeometry(0.12, 14, 12));
  const berryGeo = trackGeo(new THREE.SphereGeometry(0.05, 12, 10));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 2 - side * (0.13 + k * 0.08);
      const gx = Math.cos(a) * (rimRadius + 0.12);
      const gy = wheelCenterY + Math.sin(a) * (rimRadius + 0.12);
      const puff = new THREE.Mesh(foliageGeo, mats.pineGreen);
      puff.scale.set(1.2, 0.85, 0.8);
      puff.position.set(gx, gy, 0.06);
      puff.rotation.z = a - Math.PI / 2;
      wheelAssembly.add(puff);

      if (k === 1 || k === 3) {
        const berry = new THREE.Mesh(berryGeo, mats.festiveRed);
        berry.position.set(gx + side * 0.03, gy + 0.035, 0.13);
        wheelAssembly.add(berry);
      }
    }
  }

  // 4. Rotating Wheel Disc + Face Texture + Turned Brass Acorn Pins
  const wheelDiscGroup = new THREE.Group();
  wheelDiscGroup.name = 'Disco_Giratorio';
  wheelDiscGroup.position.set(0, wheelCenterY, 0);
  wheelAssembly.add(wheelDiscGroup);

  const discBackGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.16, 72));
  const discBack = new THREE.Mesh(discBackGeo, mats.walnut);
  discBack.rotation.x = Math.PI / 2;
  discBack.castShadow = true;
  discBack.receiveShadow = true;
  wheelDiscGroup.add(discBack);

  let wheelFaceTex = createWheelFaceTexture(slices, maxAnisotropy);
  const faceMat = new THREE.MeshStandardMaterial({
    map: wheelFaceTex,
    roughness: 0.48,
    metalness: 0.04,
    envMapIntensity: 0.42,
  });
  disposableMats.push(faceMat);

  const faceGeo = trackGeo(new THREE.CircleGeometry(wheelRadius - 0.02, 72));
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.z = 0.088;
  faceMesh.receiveShadow = true;
  wheelDiscGroup.add(faceMesh);

  // Inner brass spoke collar ring on disc
  const spokeCollarGeo = trackGeo(new THREE.TorusGeometry(0.67, 0.022, 12, 48));
  const spokeCollar = new THREE.Mesh(spokeCollarGeo, mats.brass);
  spokeCollar.position.z = 0.1;
  wheelDiscGroup.add(spokeCollar);

  // Container for dynamic slice divider pins (rebuilt when slice count changes)
  const pinsGroup = new THREE.Group();
  wheelDiscGroup.add(pinsGroup);

  const acornProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.056, 0.0),
    new THREE.Vector2(0.058, 0.024),
    new THREE.Vector2(0.042, 0.036),
    new THREE.Vector2(0.05, 0.072),
    new THREE.Vector2(0.032, 0.104),
    new THREE.Vector2(0.0, 0.118),
  ];
  const pinGeo = trackGeo(new THREE.LatheGeometry(acornProfile, 16));
  const spokeGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, wheelRadius - 0.68, 8));

  const rebuildPins = (count: number) => {
    while (pinsGroup.children.length > 0) {
      pinsGroup.remove(pinsGroup.children[0]);
    }
    const n = Math.max(1, count);
    for (let i = 0; i < n; i++) {
      // Slice 0 starts at 12 o'clock (+Y = PI/2 in wheelDiscGroup XY coordinates)
      const ang = Math.PI / 2 - (i / n) * Math.PI * 2;
      const px = Math.cos(ang) * (wheelRadius - 0.14);
      const py = Math.sin(ang) * (wheelRadius - 0.14);

      const pin = new THREE.Mesh(pinGeo, mats.brass);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(px, py, 0.092);
      pin.castShadow = true;
      pinsGroup.add(pin);

      const spoke = new THREE.Mesh(spokeGeo, mats.brass);
      spoke.position.set(
        Math.cos(ang) * ((wheelRadius + 0.54) * 0.5),
        Math.sin(ang) * ((wheelRadius + 0.54) * 0.5),
        0.098
      );
      spoke.rotation.z = ang - Math.PI / 2;
      pinsGroup.add(spoke);
    }
  };
  rebuildPins(slices.length);

  // 5. Perfectly Straight, Upright Center Medallion Hub ("GIRAR")
  // Heavy turned brass outer bezel collar
  const hubOuterBezelGeo = trackGeo(new THREE.CylinderGeometry(0.64, 0.72, 0.14, 64));
  const hubOuterBezel = new THREE.Mesh(hubOuterBezelGeo, mats.brass);
  hubOuterBezel.rotation.x = Math.PI / 2;
  hubOuterBezel.position.set(0, wheelCenterY, 0.18);
  hubOuterBezel.castShadow = true;
  wheelAssembly.add(hubOuterBezel);

  // Turned brass inner bezel step
  const hubInnerStepGeo = trackGeo(new THREE.CylinderGeometry(0.57, 0.62, 0.1, 64));
  const hubInnerStep = new THREE.Mesh(hubInnerStepGeo, mats.brass);
  hubInnerStep.rotation.x = Math.PI / 2;
  hubInnerStep.position.set(0, wheelCenterY, 0.24);
  wheelAssembly.add(hubInnerStep);

  // Ring of 24 polished brass micro-beads framing the center medallion
  const hubBeadGeo = trackGeo(new THREE.SphereGeometry(0.024, 12, 10));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const bead = new THREE.Mesh(hubBeadGeo, mats.brass);
    bead.position.set(Math.cos(a) * 0.59, wheelCenterY + Math.sin(a) * 0.59, 0.278);
    wheelAssembly.add(bead);
  }

  // Polished brass retaining bezel rim
  const hubRetainingBezelGeo = trackGeo(new THREE.TorusGeometry(0.552, 0.022, 16, 64));
  const hubRetainingBezel = new THREE.Mesh(hubRetainingBezelGeo, mats.brass);
  hubRetainingBezel.position.set(0, wheelCenterY, 0.284);
  wheelAssembly.add(hubRetainingBezel);

  const hubTex = createHubButtonTexture(maxAnisotropy);
  const hubFaceMat = new THREE.MeshPhysicalMaterial({
    map: hubTex,
    roughness: 0.2,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
  });
  disposableMats.push(hubFaceMat);

  // Using CircleGeometry in XY plane facing +Z directly ensures zero tilt or rotation:
  // "GIRAR" and the gift motif are strictly upright and level!
  const hubFaceGeo = trackGeo(new THREE.CircleGeometry(0.545, 64));
  const hubMesh = new THREE.Mesh(hubFaceGeo, hubFaceMat);
  hubMesh.name = 'Botao_Girar_Centro';
  hubMesh.position.set(0, wheelCenterY, 0.282);
  hubMesh.castShadow = true;
  wheelAssembly.add(hubMesh);

  // 6. Spring-Loaded Top Clapper Pointer (12 o'clock crown)
  const clapperPivot = new THREE.Group();
  clapperPivot.position.set(0, wheelCenterY + rimRadius + 0.03, 0.25);
  wheelAssembly.add(clapperPivot);

  const clapperShape = new THREE.Shape();
  clapperShape.moveTo(0, 0.18);
  clapperShape.bezierCurveTo(0.18, 0.18, 0.14, -0.08, 0, -0.58);
  clapperShape.bezierCurveTo(-0.14, -0.08, -0.18, 0.18, 0, 0.18);

  const clapperGeo = trackGeo(
    new THREE.ExtrudeGeometry(clapperShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    })
  );
  clapperGeo.center();
  const clapperBody = new THREE.Mesh(clapperGeo, mats.brass);
  clapperBody.position.set(0, -0.19, 0);
  clapperBody.castShadow = true;
  clapperPivot.add(clapperBody);

  const clapperJewel = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 16, 14)), mats.festiveRed);
  clapperJewel.scale.set(1, 1.38, 0.5);
  clapperJewel.position.set(0, -0.21, 0.045);
  clapperPivot.add(clapperJewel);

  const pivotCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.13, 24)), mats.brass);
  pivotCap.rotation.x = Math.PI / 2;
  pivotCap.position.set(0, 0, 0.02);
  clapperPivot.add(pivotCap);

  const pivotTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.105, 0.016, 12, 24)), mats.brass);
  pivotTrim.position.set(0, 0, 0.065);
  clapperPivot.add(pivotTrim);

  const updateSlices = (nextSlices: WheelSlice[], maxAniso: number) => {
    const oldTex = wheelFaceTex;
    wheelFaceTex = createWheelFaceTexture(nextSlices, maxAniso);
    faceMat.map = wheelFaceTex;
    faceMat.needsUpdate = true;
    oldTex.dispose();
    rebuildPins(nextSlices.length);
  };

  const updateMarquee = (elapsed: number, spinning: boolean) => {
    const speed = spinning ? 18.5 : 4.2;
    const wave = elapsed * speed;
    for (let i = 0; i < marqueeBulbs.length; i++) {
      const b = marqueeBulbs[i];
      const phase = Math.sin(wave - i * 0.45);
      const shimmer = 0.35 * Math.sin(elapsed * 8.0 + i * 1.2);
      const active = spinning ? phase > -0.28 : phase > -0.1;
      b.material.emissiveIntensity = (active ? 5.2 : 1.25) + (active ? shimmer * 1.8 : 0);
    }
  };

  const setScale = (s: number) => {
    wheelAssembly.scale.setScalar(s);
    wheelAssembly.position.y = 0.072 * (1 - s);
  };

  return {
    root,
    wheelAssembly,
    wheelDiscGroup,
    clapperPivot,
    hubMesh,
    marqueeBulbs,
    setScale,
    getScale: () => wheelAssembly.scale.x,
    updateSlices,
    updateMarquee,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      wheelFaceTex.dispose();
      hubTex.dispose();
      carvedBackTex.dispose();
      carvedCedarTex.dispose();
      plazaFloorTex.dispose();
    },
  };
}
