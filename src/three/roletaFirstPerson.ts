import * as THREE from 'three';
import { roletaAudio } from './roletaAudio';
import {
  createSnowflakeSpriteTexture,
  createSnowGlowSpriteTexture,
  createSnowballTrailPuffTexture,
  createStarSparkleTexture,
} from './roletaTextures';
import type { AnimatedActor } from './roletaCharacters';
import {
  WHEEL_CENTER_Y,
  WHEEL_FRONT_Z,
  WHEEL_HUB_RADIUS,
  WHEEL_RIM_RADIUS,
  WHEEL_SCALE,
} from './roletaWheel';

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface FirstPersonOptions {
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  groundHeightAt: (x: number, z: number) => number;
  dioramaGroup?: THREE.Group;
  actors?: AnimatedActor[];
  treeColliders?: CircleCollider[];
  extraObstacles?: CircleCollider[];
  cabinCollider?: CircleCollider;
  cabinColliders?: CircleCollider[];
  brazierCollider?: CircleCollider;
  getGiftCollider?: () => CircleCollider | null;
  testGiftSnowballHit?: (
    prevWorld: THREE.Vector3,
    currWorld: THREE.Vector3,
    radius?: number
  ) => { target: 'box' | 'coupon'; hitPoint: THREE.Vector3 } | null;
  onHitWheelCenter: () => void;
  onHitGiftReveal?: () => void;
  onHitActor?: (actor: AnimatedActor) => void;
  onHitSceneObject?: (obj: THREE.Object3D) => void;
}

export interface FirstPersonController {
  setActive: (active: boolean) => void;
  isActive: () => boolean;
  isMoving: () => boolean;
  resetPose: () => void;
  getSpawnPose: () => { pos: THREE.Vector3; yaw: number; pitch: number };
  setKey: (code: string, down: boolean) => void;
  setMoveStick: (x: number, y: number) => void;
  triggerJump: () => void;
  clearKeys: () => void;
  applyLookDelta: (dx: number, dy: number) => void;
  triggerThrow: (aimNdcX?: number, aimNdcY?: number) => void;
  update: (dt: number, elapsed: number, allowInput: boolean) => void;
  dispose: () => void;
}

interface TrailHistoryPoint {
  pos: THREE.Vector3;
  time: number;
}

interface SnowballProjectile {
  mesh: THREE.Mesh;
  glowSprite: THREE.Sprite;
  ribbonMesh: THREE.Mesh;
  ribbonGeo: THREE.BufferGeometry;
  ribbonPosAttr: THREE.BufferAttribute;
  ribbonUvAttr: THREE.BufferAttribute;
  trailHistory: TrailHistoryPoint[];
  active: boolean;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

const MAX_PROJECTILES = 8;
const TRAIL_MAX_POINTS = 15;
const TRAIL_LIFETIME = 0.18;
const TRAIL_PUFF_COUNT = 280;
const SPARKLE_COUNT = 110;
const SPLASH_COUNT = 128;
const WHEEL_OUTER_RADIUS = WHEEL_RIM_RADIUS + 0.19 * WHEEL_SCALE;

const _aimRaycaster = new THREE.Raycaster();
const _aimNdc = new THREE.Vector2();
const _spawnPos = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _vTemp = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _side = new THREE.Vector3();

export function createFirstPersonController(
  options: FirstPersonOptions
): FirstPersonController {
  const {
    camera,
    scene,
    groundHeightAt,
    actors = [],
    treeColliders = [],
    extraObstacles = [],
    cabinCollider = { x: -3.4, z: 21.2, r: 3.3 },
    cabinColliders,
    brazierCollider = { x: 13.2, z: -6.4, r: 1.35 },
    getGiftCollider,
    testGiftSnowballHit,
    onHitWheelCenter,
    onHitGiftReveal,
    onHitActor,
    onHitSceneObject,
  } = options;
  const houseColliders = cabinColliders && cabinColliders.length > 0 ? cabinColliders : [cabinCollider];

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // --- 1. First-Person Hand, Winter Sleeve, Red Mitten & Held Snowball (attached to camera) ---
  const handPivot = new THREE.Group();
  handPivot.name = 'Mao_Primeira_Pessoa';
  camera.add(handPivot);

  const handGroup = new THREE.Group();
  const restPos = new THREE.Vector3(0.38, -0.34, -0.66);
  handGroup.position.copy(restPos);
  handPivot.add(handGroup);

  const sleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x116332,
      emissive: 0x062412,
      emissiveIntensity: 0.28,
      roughness: 0.65,
      metalness: 0.03,
      fog: false,
    })
  );
  const furCuffMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x334155,
      emissiveIntensity: 0.2,
      roughness: 0.9,
      fog: false,
    })
  );
  const mittenMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0x3b070a,
      emissiveIntensity: 0.3,
      roughness: 0.42,
      metalness: 0.04,
      fog: false,
    })
  );
  const snowballMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xcbd5e1,
      emissiveIntensity: 0.32,
      roughness: 0.88,
      metalness: 0.01,
      fog: false,
    })
  );

  // Forearm sleeve reaching off-screen to lower-right
  const sleeveGeo = track(new THREE.CylinderGeometry(0.072, 0.095, 0.42, 16));
  const sleeveMesh = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeveMesh.position.set(0.06, -0.14, 0.22);
  sleeveMesh.rotation.set(0.95, 0, -0.28);
  handGroup.add(sleeveMesh);

  // Cozy white fur wrist cuff
  const cuffGeo = track(new THREE.TorusGeometry(0.078, 0.028, 10, 18));
  const cuffMesh = new THREE.Mesh(cuffGeo, furCuffMat);
  cuffMesh.position.set(0.01, -0.025, 0.055);
  cuffMesh.rotation.set(0.38, -0.22, 0);
  handGroup.add(cuffMesh);

  // Sculpted winter mitten palm & thumb cupping the snowball
  const mittenGroup = new THREE.Group();
  mittenGroup.position.set(-0.015, 0.03, -0.025);
  mittenGroup.rotation.set(-0.22, 0.28, 0.14);
  handGroup.add(mittenGroup);

  const palmGeo = track(new THREE.SphereGeometry(0.082, 16, 12));
  const palmMesh = new THREE.Mesh(palmGeo, mittenMat);
  palmMesh.scale.set(0.9, 1.18, 0.68);
  mittenGroup.add(palmMesh);

  const thumbGeo = track(new THREE.CapsuleGeometry(0.028, 0.052, 6, 10));
  const thumbMesh = new THREE.Mesh(thumbGeo, mittenMat);
  thumbMesh.position.set(-0.065, 0.022, -0.02);
  thumbMesh.rotation.set(-0.35, 0, 0.72);
  mittenGroup.add(thumbMesh);

  // Snowball cradled in the mitten ready to throw
  const heldBallGeo = track(new THREE.IcosahedronGeometry(0.086, 1));
  const heldSnowball = new THREE.Mesh(heldBallGeo, snowballMat);
  heldSnowball.position.set(-0.015, 0.045, -0.075);
  mittenGroup.add(heldSnowball);

  // --- 2. Projectile Snowball Pool with Glowing Halo & 3D Ribbon Trail ---
  const projGroup = new THREE.Group();
  projGroup.name = 'Bolas_De_Neve';
  scene.add(projGroup);

  const projGeo = track(new THREE.IcosahedronGeometry(0.115, 1));
  const glowTex = track(createSnowGlowSpriteTexture());
  const glowMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  // Shared luminous ribbon trail shader material (pure white core to frosted ice-cyan fringes)
  const ribbonMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          // vUv.x: 0..1 across width, vUv.y: 0..1 along length (0=head, 1=tail)
          float centerDist = abs(vUv.x - 0.5) * 2.0;
          float widthFeather = clamp(1.0 - centerDist * centerDist, 0.0, 1.0);
          float lengthFade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.25);
          
          // Crystalline shimmer wave traveling along wake
          float shimmer = 0.90 + 0.10 * sin(vUv.y * 28.0 - uTime * 15.0);
          
          vec3 coreColor = vec3(1.0, 1.0, 1.0);
          vec3 edgeColor = vec3(0.92, 0.97, 1.0);
          vec3 col = mix(edgeColor, coreColor, pow(widthFeather, 1.5)) * shimmer;
          
          float alpha = widthFeather * lengthFade * 0.69;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );

  // Pre-generate shared index pattern for quad strips
  const ribbonIndices: number[] = [];
  for (let j = 0; j < TRAIL_MAX_POINTS - 1; j++) {
    const i0 = j * 2;
    const i1 = j * 2 + 1;
    const i2 = (j + 1) * 2;
    const i3 = (j + 1) * 2 + 1;
    ribbonIndices.push(i0, i1, i2);
    ribbonIndices.push(i1, i3, i2);
  }

  const projectiles: SnowballProjectile[] = [];
  for (let i = 0; i < MAX_PROJECTILES; i++) {
    const mesh = new THREE.Mesh(projGeo, snowballMat);
    mesh.visible = false;
    mesh.castShadow = true;
    projGroup.add(mesh);

    // Glowing frosty halo sprite centered on snowball
    const glowSprite = new THREE.Sprite(glowMat);
    glowSprite.scale.set(0.44, 0.44, 0.44);
    mesh.add(glowSprite);

    // Dynamic ribbon mesh for smooth luminous vapor streamer
    const ribbonGeo = track(new THREE.BufferGeometry());
    const ribbonPositions = new Float32Array(TRAIL_MAX_POINTS * 2 * 3);
    const ribbonUvs = new Float32Array(TRAIL_MAX_POINTS * 2 * 2);
    const ribbonPosAttr = new THREE.BufferAttribute(ribbonPositions, 3);
    const ribbonUvAttr = new THREE.BufferAttribute(ribbonUvs, 2);
    ribbonGeo.setAttribute('position', ribbonPosAttr);
    ribbonGeo.setAttribute('uv', ribbonUvAttr);
    ribbonGeo.setIndex(ribbonIndices);
    ribbonGeo.setDrawRange(0, 0);

    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.frustumCulled = false;
    ribbonMesh.visible = false;
    scene.add(ribbonMesh);

    projectiles.push({
      mesh,
      glowSprite,
      ribbonMesh,
      ribbonGeo,
      ribbonPosAttr,
      ribbonUvAttr,
      trailHistory: [],
      active: false,
      pos: new THREE.Vector3(),
      prevPos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
    });
  }

  // --- 3. High-Density Powder Snow Mist Puffs (Wake Volumetrics) ---
  const puffPositions = new Float32Array(TRAIL_PUFF_COUNT * 3);
  const puffVelocities = new Float32Array(TRAIL_PUFF_COUNT * 3);
  const puffColors = new Float32Array(TRAIL_PUFF_COUNT * 3);
  const puffSizes = new Float32Array(TRAIL_PUFF_COUNT);
  const puffAlphas = new Float32Array(TRAIL_PUFF_COUNT);
  const puffLives = new Float32Array(TRAIL_PUFF_COUNT);
  const puffMaxLives = new Float32Array(TRAIL_PUFF_COUNT);
  const puffInitialSizes = new Float32Array(TRAIL_PUFF_COUNT);
  const puffTargetSizes = new Float32Array(TRAIL_PUFF_COUNT);

  for (let i = 0; i < TRAIL_PUFF_COUNT; i++) {
    puffPositions[i * 3 + 1] = -999;
    puffLives[i] = 0;
    puffAlphas[i] = 0;
    puffSizes[i] = 0.2;
    puffColors[i * 3] = 1.0;
    puffColors[i * 3 + 1] = 1.0;
    puffColors[i * 3 + 2] = 1.0;
  }

  const puffGeo = track(new THREE.BufferGeometry());
  const puffPosAttr = new THREE.BufferAttribute(puffPositions, 3);
  const puffColAttr = new THREE.BufferAttribute(puffColors, 3);
  const puffSizeAttr = new THREE.BufferAttribute(puffSizes, 1);
  const puffAlphaAttr = new THREE.BufferAttribute(puffAlphas, 1);
  puffGeo.setAttribute('position', puffPosAttr);
  puffGeo.setAttribute('aColor', puffColAttr);
  puffGeo.setAttribute('aSize', puffSizeAttr);
  puffGeo.setAttribute('aAlpha', puffAlphaAttr);

  const puffTex = track(createSnowballTrailPuffTexture());
  const puffMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: puffTex },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vAlpha = aAlpha;
          vColor = aColor;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (350.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a < 0.005) discard;
          vec3 baseCol = (length(vColor) > 0.1) ? vColor : vec3(1.0, 1.0, 1.0);
          vec3 snowWhite = mix(baseCol, vec3(1.0, 1.0, 1.0), 0.72);
          gl_FragColor = vec4(snowWhite, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
  );
  const puffPoints = new THREE.Points(puffGeo, puffMat);
  puffPoints.frustumCulled = false;
  scene.add(puffPoints);

  let puffCursor = 0;
  const spawnPuffParticle = (point: THREE.Vector3) => {
    const idx = puffCursor;
    puffCursor = (puffCursor + 1) % TRAIL_PUFF_COUNT;

    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 0.045;
    puffPositions[idx * 3] = point.x + Math.cos(angle) * radius;
    puffPositions[idx * 3 + 1] = point.y + (Math.random() - 0.5) * 0.05;
    puffPositions[idx * 3 + 2] = point.z + Math.sin(angle) * radius;

    const driftSpeed = 0.12 + Math.random() * 0.22;
    puffVelocities[idx * 3] = Math.cos(angle) * driftSpeed;
    puffVelocities[idx * 3 + 1] = 0.08 + Math.random() * 0.14;
    puffVelocities[idx * 3 + 2] = Math.sin(angle) * driftSpeed;

    puffColors[idx * 3] = 0.94 + Math.random() * 0.06;
    puffColors[idx * 3 + 1] = 0.97 + Math.random() * 0.03;
    puffColors[idx * 3 + 2] = 1.0;

    const life = 0.45 + Math.random() * 0.18;
    puffLives[idx] = life;
    puffMaxLives[idx] = life;
    puffInitialSizes[idx] = 0.13 + Math.random() * 0.04;
    puffTargetSizes[idx] = 0.38 + Math.random() * 0.12;
    puffSizes[idx] = puffInitialSizes[idx];
    puffAlphas[idx] = 0.68;
  };

  // --- 4. Diamond Star Sparkles (Twinkling Ice Crystals) ---
  const sparklePositions = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleVelocities = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleColors = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleSizes = new Float32Array(SPARKLE_COUNT);
  const sparkleAlphas = new Float32Array(SPARKLE_COUNT);
  const sparkleLives = new Float32Array(SPARKLE_COUNT);
  const sparkleMaxLives = new Float32Array(SPARKLE_COUNT);
  const sparkleInitialSizes = new Float32Array(SPARKLE_COUNT);
  const sparkleTargetSizes = new Float32Array(SPARKLE_COUNT);

  for (let i = 0; i < SPARKLE_COUNT; i++) {
    sparklePositions[i * 3 + 1] = -999;
    sparkleLives[i] = 0;
    sparkleAlphas[i] = 0;
    sparkleSizes[i] = 0.22;
    sparkleColors[i * 3] = 1.0;
    sparkleColors[i * 3 + 1] = 1.0;
    sparkleColors[i * 3 + 2] = 1.0;
  }

  const sparkleGeo = track(new THREE.BufferGeometry());
  const sparklePosAttr = new THREE.BufferAttribute(sparklePositions, 3);
  const sparkleColAttr = new THREE.BufferAttribute(sparkleColors, 3);
  const sparkleSizeAttr = new THREE.BufferAttribute(sparkleSizes, 1);
  const sparkleAlphaAttr = new THREE.BufferAttribute(sparkleAlphas, 1);
  sparkleGeo.setAttribute('position', sparklePosAttr);
  sparkleGeo.setAttribute('aColor', sparkleColAttr);
  sparkleGeo.setAttribute('aSize', sparkleSizeAttr);
  sparkleGeo.setAttribute('aAlpha', sparkleAlphaAttr);

  const sparkleTex = track(createStarSparkleTexture());
  const sparkleMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: sparkleTex },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vAlpha = aAlpha;
          vColor = aColor;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (360.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying float vAlpha;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a < 0.005) discard;
          vec3 sparkCol = (length(vColor) > 0.1) ? vColor : vec3(1.0, 1.0, 1.0);
          gl_FragColor = vec4(sparkCol * tex.rgb, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.frustumCulled = false;
  scene.add(sparklePoints);

  let sparkleCursor = 0;
  const spawnSparkleParticle = (point: THREE.Vector3) => {
    const idx = sparkleCursor;
    sparkleCursor = (sparkleCursor + 1) % SPARKLE_COUNT;

    sparklePositions[idx * 3] = point.x + (Math.random() - 0.5) * 0.09;
    sparklePositions[idx * 3 + 1] = point.y + (Math.random() - 0.5) * 0.09;
    sparklePositions[idx * 3 + 2] = point.z + (Math.random() - 0.5) * 0.09;

    sparkleVelocities[idx * 3] = (Math.random() - 0.5) * 0.16;
    sparkleVelocities[idx * 3 + 1] = (Math.random() - 0.5) * 0.16;
    sparkleVelocities[idx * 3 + 2] = (Math.random() - 0.5) * 0.16;

    if (Math.random() < 0.3) {
      sparkleColors[idx * 3] = 1.0;
      sparkleColors[idx * 3 + 1] = 0.92;
      sparkleColors[idx * 3 + 2] = 0.62;
    } else {
      sparkleColors[idx * 3] = 0.88;
      sparkleColors[idx * 3 + 1] = 0.96;
      sparkleColors[idx * 3 + 2] = 1.0;
    }

    const life = 0.34 + Math.random() * 0.16;
    sparkleLives[idx] = life;
    sparkleMaxLives[idx] = life;
    sparkleInitialSizes[idx] = 0.18 + Math.random() * 0.08;
    sparkleTargetSizes[idx] = 0.28 + Math.random() * 0.10;
    sparkleSizes[idx] = sparkleInitialSizes[idx];
    sparkleAlphas[idx] = 0.9;
  };

  const spawnTrailAlongSegment = (p0: THREE.Vector3, p1: THREE.Vector3) => {
    const dist = p0.distanceTo(p1);
    const steps = Math.max(3, Math.min(10, Math.ceil(dist / 0.065)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      _vTemp.copy(p0).lerp(p1, t);
      spawnPuffParticle(_vTemp);
      if (s % 2 === 0 || Math.random() < 0.35) {
        spawnSparkleParticle(_vTemp);
      }
    }
  };

  // --- 5. Snow Impact Splash Burst Particle Pool ---
  const splashPositions = new Float32Array(SPLASH_COUNT * 3);
  const splashVelocities = new Float32Array(SPLASH_COUNT * 3);
  const splashColors = new Float32Array(SPLASH_COUNT * 3);
  const splashLives = new Float32Array(SPLASH_COUNT);
  const splashMaxLives = new Float32Array(SPLASH_COUNT);

  for (let i = 0; i < SPLASH_COUNT; i++) {
    splashPositions[i * 3 + 1] = -999;
    splashLives[i] = 0;
    splashMaxLives[i] = 0.5;
  }

  const splashTex = track(createSnowflakeSpriteTexture());
  const splashGeo = track(new THREE.BufferGeometry());
  splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPositions, 3));
  splashGeo.setAttribute('color', new THREE.BufferAttribute(splashColors, 3));
  const splashMat = track(
    new THREE.PointsMaterial({
      map: splashTex,
      size: 0.36,
      transparent: true,
      opacity: 0.94,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const splashPoints = new THREE.Points(splashGeo, splashMat);
  splashPoints.frustumCulled = false;
  scene.add(splashPoints);

  let splashCursor = 0;
  const spawnImpactSplash = (point: THREE.Vector3, isGoldHubHit: boolean) => {
    const count = isGoldHubHit ? 36 : 22;
    for (let k = 0; k < count; k++) {
      const idx = splashCursor;
      splashCursor = (splashCursor + 1) % SPLASH_COUNT;

      splashPositions[idx * 3] = point.x;
      splashPositions[idx * 3 + 1] = point.y;
      splashPositions[idx * 3 + 2] = point.z;

      const theta = Math.random() * Math.PI * 2;
      const upSpeed = 1.6 + Math.random() * 4.2;
      const radialSpeed = (isGoldHubHit ? 2.8 : 1.8) + Math.random() * 3.4;
      splashVelocities[idx * 3] = Math.cos(theta) * radialSpeed;
      splashVelocities[idx * 3 + 1] = upSpeed;
      splashVelocities[idx * 3 + 2] = Math.sin(theta) * radialSpeed + (isGoldHubHit ? 1.6 : 0);

      if (isGoldHubHit && k % 2 === 0) {
        // Festive gold energy sparks mixed with snow burst
        splashColors[idx * 3] = 1.0;
        splashColors[idx * 3 + 1] = 0.88;
        splashColors[idx * 3 + 2] = 0.28;
      } else {
        splashColors[idx * 3] = 0.94;
        splashColors[idx * 3 + 1] = 0.98;
        splashColors[idx * 3 + 2] = 1.0;
      }

      const maxLife = isGoldHubHit ? 0.7 : 0.48;
      splashLives[idx] = maxLife;
      splashMaxLives[idx] = maxLife;
    }
    (splashGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (splashGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    // Billow dense powder snow cloud on impact
    const puffCount = isGoldHubHit ? 10 : 6;
    for (let p = 0; p < puffCount; p++) {
      spawnPuffParticle(point);
    }
    // Radiant crystalline sparkle flash
    const sparkleBurst = isGoldHubHit ? 14 : 7;
    for (let s = 0; s < sparkleBurst; s++) {
      spawnSparkleParticle(point);
    }
  };

  const updateProjectileRibbon = (
    sb: SnowballProjectile,
    elapsed: number,
    camPos: THREE.Vector3
  ) => {
    if (sb.active) {
      if (sb.trailHistory.length === 0) {
        sb.trailHistory.push({ pos: sb.pos.clone(), time: elapsed });
      } else {
        const lastPt = sb.trailHistory[0];
        if (lastPt.pos.distanceTo(sb.pos) >= 0.038) {
          sb.trailHistory.unshift({ pos: sb.pos.clone(), time: elapsed });
        } else {
          lastPt.pos.copy(sb.pos);
          lastPt.time = elapsed;
        }
      }
    }

    // Prune points older than TRAIL_LIFETIME
    while (
      sb.trailHistory.length > 0 &&
      elapsed - sb.trailHistory[sb.trailHistory.length - 1].time > TRAIL_LIFETIME
    ) {
      sb.trailHistory.pop();
    }
    if (sb.trailHistory.length > TRAIL_MAX_POINTS) {
      sb.trailHistory.length = TRAIL_MAX_POINTS;
    }

    const count = sb.trailHistory.length;
    if (count < 2) {
      sb.ribbonMesh.visible = false;
      sb.ribbonGeo.setDrawRange(0, 0);
      return;
    }

    sb.ribbonMesh.visible = true;

    for (let j = 0; j < count; j++) {
      const cur = sb.trailHistory[j];
      const age = elapsed - cur.time;
      const uAge = THREE.MathUtils.clamp(age / TRAIL_LIFETIME, 0, 1);

      // Tangent vector
      if (j === 0) {
        _dir.subVectors(sb.trailHistory[0].pos, sb.trailHistory[1].pos);
      } else if (j === count - 1) {
        _dir.subVectors(sb.trailHistory[count - 2].pos, sb.trailHistory[count - 1].pos);
      } else {
        _dir.subVectors(sb.trailHistory[j - 1].pos, sb.trailHistory[j + 1].pos);
      }
      if (_dir.lengthSq() < 0.0001) _dir.set(0, 0, 1);
      else _dir.normalize();

      // Side vector orthogonal to camera ray
      _toCam.subVectors(camPos, cur.pos);
      _side.crossVectors(_dir, _toCam);
      if (_side.lengthSq() < 0.0001) _side.copy(_camUp);
      else _side.normalize();

      // Width profile: ~0.15m at head, expands slightly, then smooth taper to 0
      const profile = (1.0 - uAge) * (0.84 + 0.36 * Math.sin(uAge * Math.PI));
      const halfW = 0.088 * Math.max(0, profile);

      sb.ribbonPosAttr.setXYZ(
        j * 2,
        cur.pos.x + _side.x * halfW,
        cur.pos.y + _side.y * halfW,
        cur.pos.z + _side.z * halfW
      );
      sb.ribbonPosAttr.setXYZ(
        j * 2 + 1,
        cur.pos.x - _side.x * halfW,
        cur.pos.y - _side.y * halfW,
        cur.pos.z - _side.z * halfW
      );

      sb.ribbonUvAttr.setXY(j * 2, 0.0, uAge);
      sb.ribbonUvAttr.setXY(j * 2 + 1, 1.0, uAge);
    }

    sb.ribbonGeo.setDrawRange(0, (count - 1) * 6);
    sb.ribbonPosAttr.needsUpdate = true;
    sb.ribbonUvAttr.needsUpdate = true;
  };

  // --- 4. Player Movement, Aim & Throw State ---
  let active = true;
  let yaw = 0;
  let pitch = 0.165;
  const playerPos = new THREE.Vector3(0, groundHeightAt(0, 11.4) + 1.64, 11.4);
  let velX = 0;
  let velY = 0;
  let velZ = 0;
  let isGrounded = true;
  let jumpQueued = false;
  let stickX = 0;
  let stickY = 0;
  let walkPhase = 0;
  let walkIntensity = 0;

  let throwState: 'ready' | 'animating' = 'ready';
  let throwTimer = 0;
  let snowballReleased = false;
  let pendingAimX = 0;
  let pendingAimY = 0;
  let handEnterProgress = 1;

  const keysDown = new Set<string>();

  const resetPose = () => {
    yaw = 0;
    pitch = 0.165;
    playerPos.set(0, groundHeightAt(0, 11.4) + 1.64, 11.4);
    velX = 0;
    velY = 0;
    velZ = 0;
    isGrounded = true;
    jumpQueued = false;
    camera.rotation.order = 'YXZ';
    camera.position.copy(playerPos);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  };
  resetPose();

  const launchSnowball = (aimNdcX: number, aimNdcY: number) => {
    const slot = projectiles.find((p) => !p.active) ?? projectiles[0];
    slot.active = true;
    slot.life = 2.6;
    slot.trailHistory.length = 0;

    // Compute exact world aim target along camera ray
    _aimNdc.set(aimNdcX, aimNdcY);
    _aimRaycaster.setFromCamera(_aimNdc, camera);
    _targetPos.copy(_aimRaycaster.ray.origin).addScaledVector(_aimRaycaster.ray.direction, 24);

    // Spawn tightly aligned near the crosshair aim ray (subtle offset so it doesn't obscure the center dot)
    camera.getWorldDirection(_camForward);
    _camRight.crossVectors(_camForward, _worldUp).normalize();
    _camUp.crossVectors(_camRight, _camForward).normalize();

    _spawnPos
      .copy(_aimRaycaster.ray.origin)
      .addScaledVector(_aimRaycaster.ray.direction, 0.72)
      .addScaledVector(_camRight, 0.045)
      .addScaledVector(_camUp, -0.045);

    slot.pos.copy(_spawnPos);
    slot.prevPos.copy(_spawnPos);
    slot.trailHistory.push({ pos: _spawnPos.clone(), time: 0 });

    // Ballistic launch velocity with subtle gravity-lead upward compensation (+30% speed)
    slot.vel.subVectors(_targetPos, _spawnPos).normalize().multiplyScalar(33.0);
    slot.vel.y += 1.15;

    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;
    slot.glowSprite.visible = true;
    roletaAudio.playSnowballThrow();
  };

  const resolveGroundAndObstacles = () => {
    // 1. Keep player within the circular Snow Globe village perimeter
    const maxWalkRadius = 35.4;
    const r = Math.hypot(playerPos.x, playerPos.z);
    if (r > maxWalkRadius) {
      const s = maxWalkRadius / r;
      playerPos.x *= s;
      playerPos.z *= s;
    }

    // 2. Keep out of the Roleta wooden stage, rear A-frame & front gifts
    const bx = 2.96 * WHEEL_SCALE;
    const bzMin = -1.06 * WHEEL_SCALE;
    const bzMax = 1.02 * WHEEL_SCALE;
    if (Math.abs(playerPos.x) < bx && playerPos.z > bzMin && playerPos.z < bzMax) {
      const dxLeft = playerPos.x + bx;
      const dxRight = bx - playerPos.x;
      const dzBack = playerPos.z - bzMin;
      const dzFront = bzMax - playerPos.z;
      const minPen = Math.min(dxLeft, dxRight, dzBack, dzFront);
      if (minPen === dzFront) playerPos.z = bzMax;
      else if (minPen === dzBack) playerPos.z = bzMin;
      else if (minPen === dxLeft) playerPos.x = -bx;
      else playerPos.x = bx;
    }

    // 3. Keep out of Workshop Cabin, Campfire Brazier, props, and tree trunks
    const pushCircle = (cx: number, cz: number, minRad: number) => {
      const dx = playerPos.x - cx;
      const dz = playerPos.z - cz;
      const dist = Math.hypot(dx, dz);
      if (dist < minRad && dist > 0.0001) {
        const push = minRad / dist;
        playerPos.x = cx + dx * push;
        playerPos.z = cz + dz * push;
      }
    };
    for (let i = 0; i < houseColliders.length; i++) {
      const hc = houseColliders[i];
      pushCircle(hc.x, hc.z, hc.r + 0.15);
    }
    // Keep out of expanded Roleta foot gift clusters (preserving center front approach)
    pushCircle(-1.72 * WHEEL_SCALE, 1.24 * WHEEL_SCALE, 0.85 * WHEEL_SCALE);
    pushCircle(-2.54 * WHEEL_SCALE, 1.08 * WHEEL_SCALE, 0.56 * WHEEL_SCALE);
    pushCircle(1.72 * WHEEL_SCALE, 1.24 * WHEEL_SCALE, 0.85 * WHEEL_SCALE);
    pushCircle(2.54 * WHEEL_SCALE, 1.06 * WHEEL_SCALE, 0.56 * WHEEL_SCALE);
    pushCircle(-3.22 * WHEEL_SCALE, 0.22 * WHEEL_SCALE, 0.48 * WHEEL_SCALE);
    pushCircle(3.22 * WHEEL_SCALE, 0.18 * WHEEL_SCALE, 0.48 * WHEEL_SCALE);
    pushCircle(-1.95 * WHEEL_SCALE, -1.52 * WHEEL_SCALE, 0.52 * WHEEL_SCALE);
    pushCircle(1.56 * WHEEL_SCALE, -1.52 * WHEEL_SCALE, 0.72 * WHEEL_SCALE);
    pushCircle(brazierCollider.x, brazierCollider.z, brazierCollider.r);
    for (let i = 0; i < extraObstacles.length; i++) {
      const ob = extraObstacles[i];
      pushCircle(ob.x, ob.z, ob.r + 0.35);
    }
    for (let i = 0; i < treeColliders.length; i++) {
      const tr = treeColliders[i];
      pushCircle(tr.x, tr.z, tr.r + 0.36);
    }
    const giftCol = getGiftCollider?.();
    if (giftCol) {
      pushCircle(giftCol.x, giftCol.z, giftCol.r + 0.35);
    }
  };

  const RELEASE_TIME = 0.06;
  const THROW_DURATION = 0.24;

  return {
    setActive: (next: boolean) => {
      if (active === next) return;
      active = next;
      handPivot.visible = next;
      if (next) {
        camera.rotation.order = 'YXZ';
        // Adopt current camera look yaw/pitch smoothly or reset to grounded eye height
        const fwd = _camForward;
        camera.getWorldDirection(fwd);
        yaw = Math.atan2(-fwd.x, -fwd.z);
        pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(fwd.y, -0.95, 0.95)), -1.2, 1.2);
        playerPos.set(
          THREE.MathUtils.clamp(camera.position.x, -35, 35),
          groundHeightAt(camera.position.x, camera.position.z) + 1.64,
          THREE.MathUtils.clamp(camera.position.z, -35, 35)
        );
        resolveGroundAndObstacles();
        velX = 0;
        velY = 0;
        velZ = 0;
        isGrounded = true;
        jumpQueued = false;
        handEnterProgress = 0;
      } else {
        keysDown.clear();
        stickX = 0;
        stickY = 0;
        jumpQueued = false;
        handEnterProgress = 0;
      }
    },
    isActive: () => active,
    isMoving: () =>
      Math.hypot(stickX, stickY) > 0.08 ||
      keysDown.has('KeyW') ||
      keysDown.has('ArrowUp') ||
      keysDown.has('KeyS') ||
      keysDown.has('ArrowDown') ||
      keysDown.has('KeyA') ||
      keysDown.has('ArrowLeft') ||
      keysDown.has('KeyD') ||
      keysDown.has('ArrowRight'),
    resetPose,
    getSpawnPose: () => ({
      pos: new THREE.Vector3(0, groundHeightAt(0, 11.4) + 1.64, 11.4),
      yaw: 0,
      pitch: 0.165,
    }),
    setKey: (code: string, down: boolean) => {
      if (down) keysDown.add(code);
      else keysDown.delete(code);
    },
    setMoveStick: (x: number, y: number) => {
      stickX = THREE.MathUtils.clamp(x, -1, 1);
      stickY = THREE.MathUtils.clamp(y, -1, 1);
    },
    triggerJump: () => {
      if (!active) return;
      jumpQueued = true;
    },
    clearKeys: () => {
      keysDown.clear();
      stickX = 0;
      stickY = 0;
      jumpQueued = false;
    },
    applyLookDelta: (dx: number, dy: number) => {
      if (!active) return;
      yaw -= dx * 0.0023;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.0021, -1.22, 1.22);
    },
    triggerThrow: (aimNdcX = 0, aimNdcY = 0) => {
      if (!active || throwState === 'animating') return;
      throwState = 'animating';
      throwTimer = 0;
      snowballReleased = false;
      pendingAimX = aimNdcX;
      pendingAimY = aimNdcY;
    },
    update: (dt: number, elapsed: number, allowInput: boolean) => {
      // --- A. First-Person WASD Locomotion & Camera Orientation ---
      if (active) {
        let inputFwd = 0;
        let inputRight = 0;
        if (allowInput) {
          if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) inputFwd += 1;
          if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) inputFwd -= 1;
          if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) inputRight += 1;
          if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) inputRight -= 1;
          inputFwd += stickY;
          inputRight += stickX;
        }

        const len = Math.hypot(inputFwd, inputRight);
        const stickMag = Math.hypot(stickX, stickY);
        const sprinting =
          keysDown.has('ShiftLeft') ||
          keysDown.has('ShiftRight') ||
          (stickMag >= 0.82 && stickY > 0.35);
        const analogScale =
          len > 0 && stickMag > 0.05 && keysDown.size === 0 ? Math.min(1, stickMag) : 1;
        const maxSpeed = (sprinting ? 6.4 : 4.25) * analogScale;

        let targetVx = 0;
        let targetVz = 0;
        if (len > 0.001) {
          const nf = inputFwd / len;
          const nr = inputRight / len;
          const fwdX = -Math.sin(yaw);
          const fwdZ = -Math.cos(yaw);
          const rightX = Math.cos(yaw);
          const rightZ = -Math.sin(yaw);
          targetVx = (fwdX * nf + rightX * nr) * maxSpeed;
          targetVz = (fwdZ * nf + rightZ * nr) * maxSpeed;
        }

        velX = THREE.MathUtils.damp(velX, targetVx, 11, dt);
        velZ = THREE.MathUtils.damp(velZ, targetVz, 11, dt);

        playerPos.x += velX * dt;
        playerPos.z += velZ * dt;
        resolveGroundAndObstacles();

        if (allowInput && isGrounded && (keysDown.has('Space') || jumpQueued)) {
          velY = 5.55;
          isGrounded = false;
        }
        jumpQueued = false;

        const targetEyeY = groundHeightAt(playerPos.x, playerPos.z) + 1.64;
        if (!isGrounded) {
          velY -= 16.0 * dt;
          playerPos.y += velY * dt;
          if (playerPos.y <= targetEyeY) {
            playerPos.y = targetEyeY;
            velY = 0;
            isGrounded = true;
          }
        } else {
          playerPos.y = THREE.MathUtils.damp(playerPos.y, targetEyeY, 14, dt);
        }

        const speed = Math.hypot(velX, velZ);
        const groundedBobFactor = isGrounded ? 1 : 0.15;
        walkIntensity = THREE.MathUtils.damp(
          walkIntensity,
          Math.min(1, speed / 4.2) * groundedBobFactor,
          10,
          dt
        );
        if (isGrounded) {
          walkPhase += speed * 2.15 * dt;
        }

        const headBobY = Math.sin(walkPhase * 2) * 0.038 * walkIntensity;
        const headBobX = Math.cos(walkPhase) * 0.02 * walkIntensity;

        camera.position.set(
          playerPos.x + Math.cos(yaw) * headBobX,
          playerPos.y + headBobY,
          playerPos.z - Math.sin(yaw) * headBobX
        );
        camera.rotation.set(pitch, yaw, 0, 'YXZ');

        // --- B. First-Person Hand & Snowball Throw Animation ---
        handPivot.visible = allowInput;
        const idleSwayX = Math.sin(elapsed * 1.9) * 0.008;
        const idleSwayY = Math.cos(elapsed * 2.4) * 0.008;
        const walkSwingX = Math.cos(walkPhase) * 0.028 * walkIntensity;
        const walkSwingY = Math.abs(Math.sin(walkPhase)) * -0.026 * walkIntensity;

        let animPosX = 0;
        let animPosY = 0;
        let animPosZ = 0;
        let animRotX = 0;
        let animRotY = 0;
        let animRotZ = 0;
        let heldScale = 1;

        if (throwState === 'animating') {
          throwTimer += dt;
          if (!snowballReleased && throwTimer >= RELEASE_TIME) {
            snowballReleased = true;
            launchSnowball(pendingAimX, pendingAimY);
          }

          if (throwTimer < RELEASE_TIME) {
            // Wind-up: pull arm back and cock wrist
            const p = throwTimer / RELEASE_TIME;
            const e = 1 - Math.pow(1 - p, 2);
            animPosX = 0.09 * e;
            animPosY = 0.08 * e;
            animPosZ = 0.15 * e;
            animRotX = 0.56 * e;
            animRotZ = -0.25 * e;
          } else if (throwTimer < 0.15) {
            // Snap throw forward toward crosshair
            const p = (throwTimer - RELEASE_TIME) / (0.15 - RELEASE_TIME);
            const s = Math.sin(p * Math.PI * 0.5);
            animPosX = THREE.MathUtils.lerp(0.09, -0.14, s);
            animPosY = THREE.MathUtils.lerp(0.08, -0.06, s);
            animPosZ = THREE.MathUtils.lerp(0.15, -0.24, s);
            animRotX = THREE.MathUtils.lerp(0.56, -0.82, s);
            animRotY = 0.28 * s;
            animRotZ = THREE.MathUtils.lerp(-0.25, 0.22, s);
            heldScale = 0.001;
          } else if (throwTimer < THROW_DURATION) {
            // Follow-through & reload fresh snowball in mitten
            const p = (throwTimer - 0.15) / (THROW_DURATION - 0.15);
            const r = 1 - Math.pow(1 - p, 3);
            animPosX = THREE.MathUtils.lerp(-0.14, 0, r);
            animPosY = THREE.MathUtils.lerp(-0.06, 0, r) - Math.sin(p * Math.PI) * 0.09;
            animPosZ = THREE.MathUtils.lerp(-0.24, 0, r);
            animRotX = THREE.MathUtils.lerp(-0.82, 0, r);
            animRotY = THREE.MathUtils.lerp(0.28, 0, r);
            animRotZ = THREE.MathUtils.lerp(0.22, 0, r);
            heldScale = p < 0.35 ? 0.001 : Math.min(1, (p - 0.35) / 0.45);
          } else {
            throwState = 'ready';
            throwTimer = 0;
          }
        }

        if (handEnterProgress < 1) {
          handEnterProgress = Math.min(1, handEnterProgress + dt / 0.34);
        }
        const enterEase = 1 - Math.pow(1 - handEnterProgress, 3);
        const raiseOffsetY = (1 - enterEase) * -0.32;
        const raiseOffsetZ = (1 - enterEase) * 0.16;

        handGroup.position.set(
          restPos.x + idleSwayX + walkSwingX + animPosX,
          restPos.y + idleSwayY + walkSwingY + animPosY + raiseOffsetY,
          restPos.z + animPosZ + raiseOffsetZ
        );
        handGroup.rotation.set(animRotX + (1 - enterEase) * 0.35, animRotY, animRotZ);
        heldSnowball.visible = heldScale > 0.02;
        heldSnowball.scale.setScalar(heldScale);
      } else {
        handPivot.visible = false;
      }

      // Update uniform time on ribbon material
      ribbonMat.uniforms.uTime.value = elapsed;

      // --- C. Step Snowball Projectiles & Wheel-Center Hit Detection ---
      for (let i = 0; i < projectiles.length; i++) {
        const sb = projectiles[i];
        if (!sb.active) continue;

        sb.life -= dt;
        if (sb.life <= 0) {
          sb.active = false;
          sb.mesh.visible = false;
          continue;
        }

        sb.prevPos.copy(sb.pos);
        sb.vel.y -= 11.2 * dt;
        sb.pos.addScaledVector(sb.vel, dt);
        sb.mesh.position.copy(sb.pos);
        sb.mesh.rotation.x += 10.5 * dt;
        sb.mesh.rotation.z += 7.2 * dt;

        // Continuous billowy powder snow mist and diamond star sparkles along the swept flight segment
        spawnTrailAlongSegment(sb.prevPos, sb.pos);

        // 0. Check Gift Box & Golden Ticket 3D hitboxes -> Dismiss/close reveal!
        const giftHit = testGiftSnowballHit?.(sb.prevPos, sb.pos, 0.11);
        if (giftHit) {
          spawnImpactSplash(giftHit.hitPoint, true);
          roletaAudio.playSnowballImpact(true);
          sb.active = false;
          sb.mesh.visible = false;
          onHitGiftReveal?.();
          continue;
        }

        // 1. Check swept segment crossing the Wheel front plane
        const crossesFrontWheel =
          (sb.prevPos.z >= WHEEL_FRONT_Z && sb.pos.z <= WHEEL_FRONT_Z) ||
          (sb.prevPos.z <= WHEEL_FRONT_Z && sb.pos.z >= WHEEL_FRONT_Z);

        if (crossesFrontWheel && Math.abs(sb.pos.z - sb.prevPos.z) > 0.0001) {
          const tPlane = THREE.MathUtils.clamp(
            (WHEEL_FRONT_Z - sb.prevPos.z) / (sb.pos.z - sb.prevPos.z),
            0,
            1
          );
          const hx = THREE.MathUtils.lerp(sb.prevPos.x, sb.pos.x, tPlane);
          const hy = THREE.MathUtils.lerp(sb.prevPos.y, sb.pos.y, tPlane);
          const radFromCenter = Math.hypot(hx, hy - WHEEL_CENTER_Y);

          if (radFromCenter <= WHEEL_HUB_RADIUS) {
            // Direct hit on the center "GIRAR" medallion -> Spin the wheel!
            _targetPos.set(hx, hy, WHEEL_FRONT_Z + 0.14);
            spawnImpactSplash(_targetPos, true);
            roletaAudio.playSnowballImpact(true);
            sb.active = false;
            sb.mesh.visible = false;
            onHitWheelCenter();
            continue;
          }

          if (radFromCenter <= WHEEL_OUTER_RADIUS) {
            _targetPos.set(hx, hy, WHEEL_FRONT_Z + 0.04);
            spawnImpactSplash(_targetPos, false);
            roletaAudio.playSnowballImpact(false);
            sb.active = false;
            sb.mesh.visible = false;
            continue;
          }
        }

        // 2. High-speed O(1) character actor collision check (Elves, Reindeer, Wildlife)
        let hitCharacter = false;
        for (let a = 0; a < actors.length; a++) {
          const actor = actors[a];
          const ax = actor.group.position.x;
          const az = actor.group.position.z;
          const ay = actor.group.position.y;
          const isDeer = actor.kind === 'reindeer';
          const isOwl = actor.kind === 'owl';
          const isSmallWoodland = actor.kind === 'fox' || actor.kind === 'bunny';
          const hitR = isDeer ? 1.15 : isSmallWoodland ? 0.72 : isOwl ? 0.68 : 0.62;
          const hitH = isDeer ? 1.65 : isSmallWoodland ? 0.96 : isOwl ? 0.92 : 1.15;
          const hitMinY = isOwl ? ay - 0.2 : ay - 0.18;
          const dist = Math.hypot(sb.pos.x - ax, sb.pos.z - az);
          if (dist < hitR && sb.pos.y >= hitMinY && sb.pos.y <= ay + hitH) {
            spawnImpactSplash(sb.pos, false);
            roletaAudio.playSnowballImpact(false);
            if (onHitActor) onHitActor(actor);
            else onHitSceneObject?.(actor.group);
            sb.active = false;
            sb.mesh.visible = false;
            hitCharacter = true;
            break;
          }
        }
        if (hitCharacter) continue;

        // 3. High-speed O(1) village prop & tree trunk obstacle checks
        let hitHouse = false;
        for (let i = 0; i < houseColliders.length; i++) {
          const hc = houseColliders[i];
          const cabinGy = groundHeightAt(hc.x, hc.z);
          if (
            Math.hypot(sb.pos.x - hc.x, sb.pos.z - hc.z) < hc.r &&
            sb.pos.y < cabinGy + 4.4
          ) {
            spawnImpactSplash(sb.pos, false);
            roletaAudio.playSnowballImpact(false);
            sb.active = false;
            sb.mesh.visible = false;
            hitHouse = true;
            break;
          }
        }
        if (hitHouse) continue;
        const brazierGy = groundHeightAt(brazierCollider.x, brazierCollider.z);
        if (
          Math.hypot(sb.pos.x - brazierCollider.x, sb.pos.z - brazierCollider.z) <
            Math.max(0.8, brazierCollider.r - 0.2) &&
          sb.pos.y < brazierGy + 1.35
        ) {
          spawnImpactSplash(sb.pos, false);
          roletaAudio.playSnowballImpact(false);
          sb.active = false;
          sb.mesh.visible = false;
          continue;
        }

        const gy = groundHeightAt(sb.pos.x, sb.pos.z);

        let hitTree = false;
        for (let t = 0; t < treeColliders.length; t++) {
          const tr = treeColliders[t];
          if (
            Math.hypot(sb.pos.x - tr.x, sb.pos.z - tr.z) < tr.r + 0.16 &&
            sb.pos.y < gy + 4.2
          ) {
            spawnImpactSplash(sb.pos, false);
            roletaAudio.playSnowballImpact(false);
            sb.active = false;
            sb.mesh.visible = false;
            hitTree = true;
            break;
          }
        }
        if (hitTree) continue;

        // 4. Glass snow-globe dome boundary collision
        if (Math.hypot(sb.pos.x, sb.pos.y - 6.2, sb.pos.z) >= 37.65) {
          spawnImpactSplash(sb.pos, false);
          roletaAudio.playSnowballImpact(false);
          sb.active = false;
          sb.mesh.visible = false;
          continue;
        }

        // 5. Ground snow terrain collision
        if (sb.pos.y <= gy + 0.1) {
          sb.pos.y = gy + 0.08;
          spawnImpactSplash(sb.pos, false);
          roletaAudio.playSnowballImpact(false);
          sb.active = false;
          sb.mesh.visible = false;
          continue;
        }
      }

      // Update 3D camera-facing ribbon streamers (fades out active and post-hit trailing tails)
      for (let i = 0; i < projectiles.length; i++) {
        updateProjectileRibbon(projectiles[i], elapsed, camera.position);
      }

      // --- D. Step Powder Snow Mist Puffs ---
      let anyPuffActive = false;
      for (let i = 0; i < TRAIL_PUFF_COUNT; i++) {
        if (puffLives[i] <= 0) continue;
        anyPuffActive = true;
        puffLives[i] = Math.max(0, puffLives[i] - dt);
        if (puffLives[i] <= 0) {
          puffPositions[i * 3 + 1] = -999;
          puffAlphas[i] = 0;
        } else {
          puffVelocities[i * 3] *= Math.pow(0.2, dt);
          puffVelocities[i * 3 + 1] = THREE.MathUtils.damp(puffVelocities[i * 3 + 1], 0.05, 3.5, dt);
          puffVelocities[i * 3 + 2] *= Math.pow(0.2, dt);

          puffPositions[i * 3] += puffVelocities[i * 3] * dt;
          puffPositions[i * 3 + 1] += puffVelocities[i * 3 + 1] * dt;
          puffPositions[i * 3 + 2] += puffVelocities[i * 3 + 2] * dt;

          const prog = 1.0 - puffLives[i] / puffMaxLives[i];
          puffSizes[i] = THREE.MathUtils.lerp(
            puffInitialSizes[i],
            puffTargetSizes[i],
            Math.pow(prog, 0.65)
          );
          puffAlphas[i] = Math.sin(prog * Math.PI) * 0.72;
        }
      }
      if (anyPuffActive) {
        puffPosAttr.needsUpdate = true;
        puffSizeAttr.needsUpdate = true;
        puffAlphaAttr.needsUpdate = true;
        puffColAttr.needsUpdate = true;
      }

      // --- E. Step Diamond Star Sparkles ---
      let anySparkleActive = false;
      for (let i = 0; i < SPARKLE_COUNT; i++) {
        if (sparkleLives[i] <= 0) continue;
        anySparkleActive = true;
        sparkleLives[i] = Math.max(0, sparkleLives[i] - dt);
        if (sparkleLives[i] <= 0) {
          sparklePositions[i * 3 + 1] = -999;
          sparkleAlphas[i] = 0;
        } else {
          sparklePositions[i * 3] += sparkleVelocities[i * 3] * dt;
          sparklePositions[i * 3 + 1] += sparkleVelocities[i * 3 + 1] * dt;
          sparklePositions[i * 3 + 2] += sparkleVelocities[i * 3 + 2] * dt;

          const prog = 1.0 - sparkleLives[i] / sparkleMaxLives[i];
          const twinkle = 0.45 + 0.55 * Math.sin(prog * 26.0);
          sparkleAlphas[i] = Math.sin(prog * Math.PI) * twinkle * 0.92;
          sparkleSizes[i] = THREE.MathUtils.lerp(
            sparkleInitialSizes[i],
            sparkleTargetSizes[i],
            prog
          );
        }
      }
      if (anySparkleActive) {
        sparklePosAttr.needsUpdate = true;
        sparkleSizeAttr.needsUpdate = true;
        sparkleAlphaAttr.needsUpdate = true;
        sparkleColAttr.needsUpdate = true;
      }

      // --- F. Step Snow Impact Splash Particles ---
      let anySplashMoved = false;
      for (let i = 0; i < SPLASH_COUNT; i++) {
        if (splashLives[i] <= 0) continue;
        anySplashMoved = true;
        splashLives[i] = Math.max(0, splashLives[i] - dt);

        if (splashLives[i] <= 0) {
          splashPositions[i * 3 + 1] = -999;
        } else {
          splashVelocities[i * 3 + 1] -= 9.8 * dt;
          splashPositions[i * 3] += splashVelocities[i * 3] * dt;
          splashPositions[i * 3 + 1] += splashVelocities[i * 3 + 1] * dt;
          splashPositions[i * 3 + 2] += splashVelocities[i * 3 + 2] * dt;
        }
      }
      if (anySplashMoved) {
        (splashGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
    },
    dispose: () => {
      camera.remove(handPivot);
      scene.remove(projGroup);
      scene.remove(splashPoints);
      scene.remove(puffPoints);
      scene.remove(sparklePoints);
      for (let i = 0; i < projectiles.length; i++) {
        scene.remove(projectiles[i].ribbonMesh);
      }
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}
