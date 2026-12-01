import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { WheelSlice } from '../types/roleta';
import { roletaAudio } from './roletaAudio';
import {
  createAlpineStoneTexture,
  createCandyStripeTexture,
  createMistSpriteTexture,
  createSnowflakeSpriteTexture,
  createStumpTopTexture,
  createWoodTexture,
} from './roletaTextures';
import {
  AnimatedActor,
  createArcticFox,
  createCandyCane,
  createDrum,
  createElf,
  createGiftBox,
  createPineArchetype,
  createReindeer,
  createSnowBunny,
  createSnowman,
  createSnowOwl,
  createStump,
  ElfCheerStyle,
  SharedSceneMaterials,
} from './roletaCharacters';
import {
  createCampfireBrazier,
  createFestiveBench,
  createGiftWagon,
  createNorthPoleSignpost,
  createReindeerHitchStation,
  createSantaSleigh,
  createSnowFence,
  createStreetLamp,
  createVillagePathway,
  createWorkshopCabin,
  VillageHouseVariant,
} from './roletaProps360';
import {
  buildWheelRig,
  WHEEL_PLAZA_RADIUS,
} from './roletaWheel';
import { createAuroraSky } from './roletaAurora';
import { createGiftRevealRig } from './roletaGiftReveal';
import { CircleCollider, createFirstPersonController } from './roletaFirstPerson';
import {
  createSnowGlobeEnclosure,
  SNOW_GLOBE_CENTER_Y,
  SNOW_GLOBE_RADIUS,
  SNOW_GLOBE_SPHERE_R,
} from './roletaSnowGlobe';

export type RoletaCameraMode = 'firstPerson' | 'outside';
export type RoletaQualityMode = 'medium' | 'high';

export interface HardwareCapabilities {
  isSoftwareGl: boolean;
  isLowEnd: boolean;
  isMobileHardware: boolean;
  recommendedPixelRatio: number;
  recommendedQuality: RoletaQualityMode;
}

let cachedHardwareCapabilities: HardwareCapabilities | null = null;

export function detectHardwareCapabilities(): HardwareCapabilities {
  if (cachedHardwareCapabilities) return cachedHardwareCapabilities;
  if (typeof window === 'undefined') {
    return {
      isSoftwareGl: false,
      isLowEnd: false,
      isMobileHardware: false,
      recommendedPixelRatio: 1,
      recommendedQuality: 'medium',
    };
  }

  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isTouchOnly =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    !window.matchMedia('(pointer: fine)').matches;
  const isMobileHardware = isMobileUa || (isTouchOnly && window.innerWidth < 1100);

  let gpu = '';
  let maxTexSize = 4096;
  let hasGl = false;
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const gl =
      probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      probe.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    if (gl) {
      hasGl = true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpu = String(gl.getParameter(param) || '');
      maxTexSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
    }
    probe.width = 0;
    probe.height = 0;
  } catch {
    hasGl = false;
  }

  if (!hasGl) {
    cachedHardwareCapabilities = {
      isSoftwareGl: true,
      isLowEnd: true,
      isMobileHardware,
      recommendedPixelRatio: 1.0,
      recommendedQuality: 'medium',
    };
    return cachedHardwareCapabilities;
  }

  const cores = navigator.hardwareConcurrency || 4;
  const rawMemory = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const memoryGB = typeof rawMemory === 'number' ? rawMemory : null;

  const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic/i.test(
    gpu
  );

  const midDesktopGpu =
    /Iris|UHD|HD\s*\d|GeForce\s*(GT|MX)\s*\d|Radeon\s*(R[2-7]|HD|Vega\s*[368])|GTX\s*(10[56]0|9[56]0|7\d\d)|RX\s*(4\d\d|5[567]0)/i.test(
      gpu
    );
  const strongDesktopGpu =
    /RTX|GTX\s*(10[78]0|16[56]\d|9[78]0)|Radeon\s*RX\s*[56789]\d\d\d?|Radeon\s*Pro|Apple M\d|Arc\s*A\d|Quadro\s*RTX/i.test(
      gpu
    );

  let recommendedQuality: RoletaQualityMode = 'medium';

  if (!isSoftwareGl && maxTexSize >= 4096) {
    if (strongDesktopGpu && cores >= 6 && (memoryGB === null || memoryGB >= 8)) {
      recommendedQuality = 'high';
    } else if (
      !midDesktopGpu &&
      !/Intel/i.test(gpu) &&
      cores >= 8 &&
      memoryGB !== null &&
      memoryGB >= 8 &&
      maxTexSize >= 16384
    ) {
      recommendedQuality = 'high';
    }
  }

  const isLowEnd = recommendedQuality === 'medium';
  const dpr = window.devicePixelRatio || 1;
  const recommendedPixelRatio =
    recommendedQuality === 'medium' ? Math.min(dpr, 1.0) : Math.min(dpr, 1.5);

  cachedHardwareCapabilities = {
    isSoftwareGl,
    isLowEnd,
    isMobileHardware,
    recommendedPixelRatio,
    recommendedQuality,
  };
  return cachedHardwareCapabilities;
}

export interface RoletaViewportHandle {
  spin: () => void;
  setFirstPersonKey: (code: string, down: boolean) => void;
  setFirstPersonMoveStick: (x: number, y: number) => void;
  triggerFirstPersonJump: () => void;
  triggerFirstPersonThrow: () => void;
  shakeGlobe: (impulse?: number) => void;
  enterFirstPerson: (capturePointer?: boolean) => void;
  setUiBlocked: (blocked: boolean) => void;
  requestPointerLock: () => void;
  exportGlb: () => Promise<void>;
  exportPng: () => void;
}

interface RoletaViewportProps {
  slices: WheelSlice[];
  winner?: WheelSlice | null;
  cameraMode?: RoletaCameraMode;
  qualityMode?: RoletaQualityMode;
  lookSensitivity?: number;
  uiBlocked?: boolean;
  onSpinStart: () => void;
  onSpinComplete: (winner: WheelSlice) => void;
  onHubClick?: () => void;
  onDismissReveal?: () => void;
  onPointerLockChange?: (locked: boolean) => void;
  onTransitionChange?: (transitioning: boolean) => void;
}

const OUTSIDE_CAMERA_VIEW: {
  pos: [number, number, number];
  target: [number, number, number];
} = {
  pos: [0, 18.0, 104.0],
  target: [0, 14.5, 0],
};

const _transPos = new THREE.Vector3();
const _transLookPos = new THREE.Vector3();
const _transTanBehind = new THREE.Vector3();
const _transTanAhead = new THREE.Vector3();
const _transTurnDelta = new THREE.Vector3();
const _transRight = new THREE.Vector3();
const _transForwardZ = new THREE.Vector3(0, 0, 1);
const _transForwardFallback = new THREE.Vector3(0, 0, -1);
const _transStartQuat = new THREE.Quaternion();
const _transMidQuat = new THREE.Quaternion();
const _transEndQuat = new THREE.Quaternion();
const _transCurQuat = new THREE.Quaternion();
const _transRollQuat = new THREE.Quaternion();
const _transLookMat = new THREE.Matrix4();
const _transUp = new THREE.Vector3(0, 1, 0);
const _globeWorldCenter = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

/** Smooth continuous snow ground height function with natural winter micro-contours */
function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  // Circular paved plaza floor & pedestal footprint stays completely planar and grounded
  if (dist <= WHEEL_PLAZA_RADIUS) {
    return 0;
  }
  if (dist <= WHEEL_PLAZA_RADIUS + 0.9) {
    const microDrift =
      (Math.sin(x * 0.72) * Math.cos(z * 0.68) * 0.024 +
        Math.cos((x - z) * 0.85) * 0.016) *
      Math.min(1, Math.max(0, (dist - WHEEL_PLAZA_RADIUS) / 0.9));
    return Math.max(0, microDrift);
  }
  const t = Math.min(1, (dist - (WHEEL_PLAZA_RADIUS + 0.9)) / 9.5);
  const hill =
    (Math.sin(x * 0.24) * Math.cos(z * 0.22) * 0.55 +
      Math.sin((x + z) * 0.14) * 0.35) *
    t;
  const rawHill = Math.max(-0.02, hill);
  if (dist > 34.5) {
    const edgeT = Math.min(1, Math.max(0, (dist - 34.5) / (SNOW_GLOBE_RADIUS - 34.5)));
    const smoothEdge = edgeT * edgeT * (3 - 2 * edgeT);
    return rawHill * (1 - smoothEdge) + 0.08 * smoothEdge;
  }
  return rawHill;
}

export const RoletaViewport = forwardRef<RoletaViewportHandle, RoletaViewportProps>(
  function RoletaViewport(
    {
      slices,
      winner = null,
      cameraMode = 'outside',
      qualityMode = 'medium',
      lookSensitivity = 1.0,
      uiBlocked = false,
      onSpinStart,
      onSpinComplete,
      onHubClick,
      onDismissReveal,
      onPointerLockChange,
      onTransitionChange,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglError, setWebglError] = useState<string | null>(null);

    const slicesRef = useRef<WheelSlice[]>(slices);
    const winnerRef = useRef<WheelSlice | null>(winner);
    const cameraModeRef = useRef<RoletaCameraMode>(cameraMode);
    const qualityModeRef = useRef<RoletaQualityMode>(qualityMode);
    const lookSensitivityRef = useRef<number>(lookSensitivity);
    const uiBlockedRef = useRef<boolean>(uiBlocked);
    const onSpinStartRef = useRef(onSpinStart);
    const onSpinCompleteRef = useRef(onSpinComplete);
    const onHubClickRef = useRef(onHubClick);
    const onDismissRevealRef = useRef(onDismissReveal);
    const onPointerLockChangeRef = useRef(onPointerLockChange);
    const onTransitionChangeRef = useRef(onTransitionChange);

    slicesRef.current = slices;
    winnerRef.current = winner;
    cameraModeRef.current = cameraMode;
    qualityModeRef.current = qualityMode;
    lookSensitivityRef.current = lookSensitivity;
    uiBlockedRef.current = uiBlocked;
    onSpinStartRef.current = onSpinStart;
    onSpinCompleteRef.current = onSpinComplete;
    onHubClickRef.current = onHubClick;
    onDismissRevealRef.current = onDismissReveal;
    onPointerLockChangeRef.current = onPointerLockChange;
    onTransitionChangeRef.current = onTransitionChange;

    const actionsRef = useRef<{
      spin: () => void;
      setCameraMode: (mode: RoletaCameraMode) => void;
      setQualityMode: (mode: RoletaQualityMode) => void;
      setLookSensitivity: (sens: number) => void;
      setUiBlocked: (blocked: boolean) => void;
      setFirstPersonKey: (code: string, down: boolean) => void;
      setFirstPersonMoveStick: (x: number, y: number) => void;
      triggerFirstPersonJump: () => void;
      triggerFirstPersonThrow: () => void;
      shakeGlobe: (impulse?: number) => void;
      enterFirstPerson: (capturePointer?: boolean) => void;
      requestPointerLock: () => void;
      exportGlb: () => Promise<void>;
      exportPng: () => void;
      syncSlices: (next: WheelSlice[]) => void;
      setRevealWinner: (next: WheelSlice | null) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      spin: () => actionsRef.current?.spin(),
      setFirstPersonKey: (code, down) => actionsRef.current?.setFirstPersonKey(code, down),
      setFirstPersonMoveStick: (x, y) => actionsRef.current?.setFirstPersonMoveStick(x, y),
      triggerFirstPersonJump: () => actionsRef.current?.triggerFirstPersonJump(),
      triggerFirstPersonThrow: () => actionsRef.current?.triggerFirstPersonThrow(),
      shakeGlobe: (impulse) => actionsRef.current?.shakeGlobe(impulse),
      enterFirstPerson: (capturePointer) => actionsRef.current?.enterFirstPerson(capturePointer),
      setUiBlocked: (blocked) => actionsRef.current?.setUiBlocked(blocked),
      requestPointerLock: () => actionsRef.current?.requestPointerLock(),
      exportGlb: async () => {
        if (actionsRef.current) await actionsRef.current.exportGlb();
      },
      exportPng: () => actionsRef.current?.exportPng(),
    }));

    useEffect(() => {
      actionsRef.current?.syncSlices(slices);
    }, [slices]);

    useEffect(() => {
      actionsRef.current?.setRevealWinner(winner ?? null);
    }, [winner]);

    useEffect(() => {
      actionsRef.current?.setCameraMode(cameraMode);
    }, [cameraMode]);

    useEffect(() => {
      actionsRef.current?.setQualityMode(qualityMode);
    }, [qualityMode]);

    useEffect(() => {
      actionsRef.current?.setLookSensitivity(lookSensitivity);
    }, [lookSensitivity]);

    useEffect(() => {
      actionsRef.current?.setUiBlocked(uiBlocked);
    }, [uiBlocked]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectHardwareCapabilities().isSoftwareGl;
      const effectiveTier: RoletaQualityMode = isSoftwareGl ? 'medium' : qualityMode;
      const isLow = effectiveTier !== 'high';
      const highPixelRatio =
        typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1;
      const targetPixelRatio = isLow ? 1.0 : highPixelRatio;

      let maybeRenderer: THREE.WebGLRenderer | null = null;
      try {
        maybeRenderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl && !isLow,
          powerPreference: 'high-performance',
        });
      } catch {
        try {
          maybeRenderer = new THREE.WebGLRenderer({
            antialias: false,
            powerPreference: 'default',
            failIfMajorPerformanceCaveat: false,
          });
        } catch {
          maybeRenderer = null;
        }
      }

      if (!maybeRenderer) {
        setWebglError('Não foi possível inicializar o contexto WebGL neste navegador.');
        return;
      }
      const renderer: THREE.WebGLRenderer = maybeRenderer;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      renderer.setSize(width, height);
      renderer.setPixelRatio(targetPixelRatio);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.78;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = isLow ? THREE.BasicShadowMap : THREE.PCFShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.tabIndex = 0;
      renderer.domElement.style.outline = 'none';
      container.appendChild(renderer.domElement);

      let contextLost = false;
      const onContextLost = (e: Event) => {
        e.preventDefault();
        contextLost = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        setWebglError('Contexto WebGL perdido. Recarregue a página para restaurar a cena 3D.');
      };
      const onContextRestored = () => {
        contextLost = false;
        setWebglError(null);
        lastTime = performance.now();
        if (!disposed) {
          if (isSoftwareGl) afterDraw(tick);
          else frameId = requestAnimationFrame(tick);
        }
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // Deep midnight aurora sky & subtle distant horizon haze keeping the entire snow globe crystal clear
      const scene = new THREE.Scene();
      const skyColor = new THREE.Color(0x071923);
      scene.background = skyColor;
      scene.fog = new THREE.Fog(0x071923, 135.0, 270.0);

      const computeResponsiveFov = (w: number, h: number) =>
        w < h ? Math.min(62, 42 * Math.pow(h / Math.max(1, w), 0.32)) : 42;
      let baseCameraFov = computeResponsiveFov(width, height);
      const camera = new THREE.PerspectiveCamera(
        baseCameraFov,
        width / height,
        0.1,
        400
      );
      camera.position.set(0, 3.65, 10.45);
      scene.add(camera);

      const auroraSky = createAuroraSky(0x071923, {
        isLow,
        qualityTier: effectiveTier,
        pixelRatio: targetPixelRatio,
      });
      scene.add(auroraSky.group);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 3.4, 0);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.rotateSpeed = lookSensitivityRef.current;
      controls.enablePan = false;
      controls.minDistance = 5.2;
      controls.maxDistance = 126.0;
      controls.minPolarAngle = 0.15;
      controls.maxPolarAngle = Math.PI * 0.482;
      // Unlocked 360-degree horizontal look so user can inspect all sides & rear village!
      controls.update();

      // Calibrated Studio Environment Reflection
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envTarget: THREE.WebGLRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = 0.42;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Cozy Moonlight + Warm Key + Cool Rim Lighting Rig
      const hemi = new THREE.HemisphereLight(0x4f7fa6, 0x0b1118, 0.42);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xffdcb0, 1.38);
      keyLight.position.set(11.5, 18.5, 13.5);
      keyLight.castShadow = !isSoftwareGl;
      const shadowRes = isLow ? 512 : 1024;
      keyLight.shadow.mapSize.width = shadowRes;
      keyLight.shadow.mapSize.height = shadowRes;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -18.0;
      keyLight.shadow.camera.right = 18.0;
      keyLight.shadow.camera.top = 20.0;
      keyLight.shadow.camera.bottom = -14.0;
      keyLight.shadow.bias = isLow ? -0.0008 : -0.0005;
      keyLight.shadow.normalBias = isLow ? 0.025 : 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.62);
      rimLight.position.set(-8, 6.5, -9);
      scene.add(rimLight);

      // Procedural Textures & Saturated PBR Materials (anisotropy capped for low-end GPU fill rate)
      const rawAniso = renderer.capabilities.getMaxAnisotropy();
      const maxAniso = isLow ? Math.min(rawAniso, 4) : Math.min(rawAniso, 8);
      const walnutTex = createWoodTexture('#24120a', '#120703', maxAniso);
      const barkTex = createWoodTexture('#2e1c12', '#170d07', maxAniso);
      const stumpTopTex = createStumpTopTexture(maxAniso);
      const candyTex = createCandyStripeTexture(maxAniso);
      const sharedCabinStoneTex = createAlpineStoneTexture(isLow ? 2 : 4);
      const snowFlakeTex = createSnowflakeSpriteTexture();
      const mistTex = createMistSpriteTexture();

      const disableShadows = (obj: THREE.Object3D) => {
        obj.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = false;
          }
        });
      };

      const sharedMats: SharedSceneMaterials = {
        walnut: new THREE.MeshStandardMaterial({
          map: walnutTex,
          roughness: 0.54,
          metalness: 0.06,
        }),
        bark: new THREE.MeshStandardMaterial({
          map: barkTex,
          roughness: 0.88,
          metalness: 0.02,
        }),
        stumpTop: new THREE.MeshStandardMaterial({
          map: stumpTopTex,
          roughness: 0.78,
          metalness: 0.02,
        }),
        brass: new THREE.MeshStandardMaterial({
          color: 0xc9962e,
          roughness: 0.22,
          metalness: 0.94,
          envMapIntensity: 1.35,
        }),
        snow: new THREE.MeshStandardMaterial({
          color: 0xc4d4e3,
          roughness: 0.92,
          metalness: 0.01,
          envMapIntensity: 0.25,
        }),
        candyStripe: new THREE.MeshStandardMaterial({
          map: candyTex,
          roughness: 0.24,
          metalness: 0.04,
        }),
        pineGreen: new THREE.MeshStandardMaterial({
          color: 0x1a422b,
          roughness: 0.84,
          metalness: 0.02,
        }),
        elfGreen: new THREE.MeshStandardMaterial({
          color: 0x116332,
          roughness: 0.68,
          metalness: 0.03,
        }),
        festiveRed: new THREE.MeshStandardMaterial({
          color: 0xa8161e,
          roughness: 0.38,
          metalness: 0.04,
        }),
        skin: new THREE.MeshStandardMaterial({
          color: 0xe3af8d,
          roughness: 0.64,
          metalness: 0.01,
        }),
        darkCoal: new THREE.MeshStandardMaterial({
          color: 0x14161b,
          roughness: 0.52,
          metalness: 0.1,
        }),
        furWhite: new THREE.MeshStandardMaterial({
          color: 0xd8dee6,
          roughness: 0.94,
          metalness: 0.0,
          envMapIntensity: 0.22,
        }),
        reindeerBrown: new THREE.MeshStandardMaterial({
          color: 0x6b3a1d,
          roughness: 0.72,
          metalness: 0.03,
        }),
        reindeerCream: new THREE.MeshStandardMaterial({
          color: 0xd9c4a6,
          roughness: 0.86,
          metalness: 0.0,
          envMapIntensity: 0.25,
        }),
        antlerBone: new THREE.MeshStandardMaterial({
          color: 0xe3d6c1,
          roughness: 0.48,
          metalness: 0.04,
        }),
        ribbonGreen: new THREE.MeshStandardMaterial({
          color: 0x14823d,
          roughness: 0.46,
          metalness: 0.12,
        }),
        carrotOrange: new THREE.MeshStandardMaterial({
          color: 0xd95d16,
          roughness: 0.58,
          metalness: 0.02,
        }),
        goldStar: new THREE.MeshStandardMaterial({
          color: 0xf5be28,
          emissive: 0xd97706,
          emissiveIntensity: 0.75,
          roughness: 0.2,
          metalness: 0.92,
        }),
        ornamentGlows: [
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xdc2626,
            emissiveIntensity: 1.95,
            roughness: 0.22,
          }),
          new THREE.MeshStandardMaterial({
            color: 0xfbbf24,
            emissive: 0xf59e0b,
            emissiveIntensity: 2.05,
            roughness: 0.22,
          }),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 1.9,
            roughness: 0.22,
          }),
        ],
        lampGlass: new THREE.MeshStandardMaterial({
          color: 0xffe4a0,
          emissive: 0xffad3b,
          emissiveIntensity: 2.25,
          roughness: 0.2,
        }),
        castIron: new THREE.MeshStandardMaterial({
          color: 0x1e242c,
          roughness: 0.56,
          metalness: 0.72,
        }),
      };

      // Circular 360-degree Snow Clearing & Woodland Terrain Disc terminating cleanly at the Snow Globe rim
      const radialRings = isLow ? 30 : 44;
      const angularSegs = isLow ? 64 : 96;
      const groundPos: number[] = [];
      const groundIdx: number[] = [];
      for (let rIdx = 0; rIdx <= radialRings; rIdx++) {
        const rad = (rIdx / radialRings) * SNOW_GLOBE_RADIUS;
        for (let aIdx = 0; aIdx <= angularSegs; aIdx++) {
          const ang = (aIdx / angularSegs) * Math.PI * 2;
          const vx = Math.cos(ang) * rad;
          const vz = Math.sin(ang) * rad;
          groundPos.push(vx, groundHeightAt(vx, vz), vz);
        }
      }
      const ringStride = angularSegs + 1;
      for (let rIdx = 0; rIdx < radialRings; rIdx++) {
        for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
          const a = rIdx * ringStride + aIdx;
          const b = a + 1;
          const c = (rIdx + 1) * ringStride + aIdx;
          const d = c + 1;
          groundIdx.push(a, b, c, b, d, c);
        }
      }
      const groundGeo = new THREE.BufferGeometry();
      groundGeo.setAttribute('position', new THREE.Float32BufferAttribute(groundPos, 3));
      groundGeo.setIndex(groundIdx);
      groundGeo.computeVertexNormals();
      // Pivot rig so the entire Snow Globe (base, bow, dome, ground, village, snow) can rock & shake together
      const GLOBE_PIVOT_Y = -4.0;
      const globePivot = new THREE.Group();
      globePivot.name = 'Globo_Pivo_Balanço';
      globePivot.position.set(0, GLOBE_PIVOT_Y, 0);
      scene.add(globePivot);

      const globeInner = new THREE.Group();
      globeInner.position.set(0, -GLOBE_PIVOT_Y, 0);
      globePivot.add(globeInner);

      const groundMesh = new THREE.Mesh(groundGeo, sharedMats.snow);
      groundMesh.receiveShadow = true;
      globeInner.add(groundMesh);

      const snowGlobe = createSnowGlobeEnclosure({
        groundHeightAt,
        walnutMat: sharedMats.walnut,
        brassMat: sharedMats.brass,
        maxAnisotropy: maxAniso,
        isLow,
        qualityTier: effectiveTier,
      });
      snowGlobe.setInsideView(cameraModeRef.current === 'firstPerson');
      globeInner.add(snowGlobe.group);

      const dioramaGroup = new THREE.Group();
      dioramaGroup.name = 'Cena_Roleta_Natalina';
      globeInner.add(dioramaGroup);

      // Hero Wheel Rig
      const wheelRig = buildWheelRig(slicesRef.current, sharedMats, maxAniso);
      dioramaGroup.add(wheelRig.root);

      const INSIDE_WHEEL_SCALE = 1.0;
      const OUTSIDE_WHEEL_SCALE = 5.85;
      let currentWheelScale =
        cameraModeRef.current === 'outside' ? OUTSIDE_WHEEL_SCALE : INSIDE_WHEEL_SCALE;
      wheelRig.setScale(currentWheelScale);

      // Foreground 3D Gift Box + Golden Coupon Reveal Rig (attached to camera so it stays centered)
      const giftRevealRig = createGiftRevealRig({
        maxAnisotropy: maxAniso,
        onLidBurst: () => {
          roletaAudio.playGiftPopAndReveal();
        },
      });
      camera.add(giftRevealRig.group);
      const isScreenRevealOpen = () => giftRevealRig.isOpen() && !giftRevealRig.isWorldSpace();

      const animatedActors: AnimatedActor[] = [];
      const elfSpinTargets: THREE.Object3D[] = [];
      const elfActors: AnimatedActor[] = [];
      const elfGroupToActor = new Map<THREE.Object3D, AnimatedActor>();
      const reindeerActors: AnimatedActor[] = [];
      const reindeerGroupToActor = new Map<THREE.Object3D, AnimatedActor>();
      const extraTextures: THREE.CanvasTexture[] = [];
      const elfDisposables: Array<{ dispose: () => void }> = [];

      const ELF_CHEER_STYLES: readonly ElfCheerStyle[] = [
        'clap',
        'fistPump',
        'danceTwist',
        'nervousBounce',
        'spinJump',
        'doubleCheer',
      ];
      let elfCheerSpinSeq = 0;

      const registerElf = (
        elf: ReturnType<typeof createElf>,
        baseY: number,
        baseRotY: number,
        phase: number,
        elfRole: AnimatedActor['elfRole'],
        elfSceneRole?: AnimatedActor['elfSceneRole'],
        scenePairSeed = 0,
        waypoints?: Array<[number, number]>,
        startWalk = false
      ) => {
        elfDisposables.push(...elf.disposables);
        if (waypoints && waypoints.length > 1) {
          for (const [wx, wz] of waypoints) {
            markSpot(wx, wz, 1.9);
          }
        }
        const initialCheerStyle = ELF_CHEER_STYLES[elfActors.length % ELF_CHEER_STYLES.length];
        const actor: AnimatedActor = {
          group: elf.group,
          torsoGroup: elf.torsoGroup,
          headGroup: elf.headGroup,
          leftArm: elf.leftArm,
          leftForearm: elf.leftForearm,
          leftHand: elf.leftHand,
          rightArm: elf.rightArm,
          rightForearm: elf.rightForearm,
          rightHand: elf.rightHand,
          leftLeg: elf.leftLeg,
          leftKnee: elf.leftKnee,
          leftFoot: elf.leftFoot,
          rightLeg: elf.rightLeg,
          rightKnee: elf.rightKnee,
          rightFoot: elf.rightFoot,
          leftEyelid: elf.leftEyelid,
          rightEyelid: elf.rightEyelid,
          hatTipPivot: elf.hatTipPivot,
          baseY,
          baseRotY,
          phase,
          kind: 'elf',
          elfRole,
          elfSceneRole,
          scenePairSeed,
          cheerWeight: 0,
          extraBounce: 0,
          wanderWaypoints: waypoints,
          wanderIndex: startWalk && waypoints && waypoints.length > 1 ? 1 : 0,
          wanderState: startWalk && waypoints && waypoints.length > 1 ? 'walk' : 'idle',
          wanderTimer: startWalk ? 4.5 + (phase % 3.2) : 2.2 + (phase % 3.4),
          walkSpeed: 0,
          gaitPhase: phase * 1.9,
          elfMoveBlend: 0,
          elfInteractTimer: 0,
          elfInteractCooldown: 3.5 + ((phase * 1.7) % 4.5),
          elfInteractPartner: null,
          elfInteractStyle: 'chat',
          elfCheerStyle: initialCheerStyle,
        };
        animatedActors.push(actor);
        elfActors.push(actor);
        elfSpinTargets.push(elf.group);
        elfGroupToActor.set(elf.group, actor);
        return actor;
      };

      // Track occupied spots & solid props so spaced-out trees create natural forest glades around vignettes
      const occupiedSpots: Array<{ x: number; z: number; r: number }> = [
        { x: 0, z: 0, r: 6.8 },     // Keep Roleta plaza & gifts open
        { x: 0, z: 8.4, r: 4.8 },   // Keep player approach sightline spacious and uncluttered
        { x: 0, z: 11.4, r: 3.8 },  // Keep player spawn point open and uncluttered
        { x: -0.5, z: 16.5, r: 3.8 },
        { x: -1.3, z: 19.6, r: 3.8 },
        // Keep woodland brick spur paths clear of pine trunks
        { x: -8.6, z: 0.3, r: 2.2 },
        { x: 9.4, z: -3.5, r: 2.2 },
        { x: -5.0, z: 11.7, r: 2.2 },
        { x: -8.2, z: 12.1, r: 2.2 },
        { x: 5.0, z: 10.6, r: 2.2 },
        { x: 8.2, z: 10.3, r: 2.2 },
      ];
      const extraObstacles: CircleCollider[] = [];
      const markSpot = (x: number, z: number, clearR = 2.6, obstacleR = 0) => {
        occupiedSpots.push({ x, z, r: clearR });
        if (obstacleR > 0) extraObstacles.push({ x, z, r: obstacleR });
      };

      // === COHESIVE BRICK & SANDSTONE VILLAGE PATHWAY NETWORK ===
      const villagePathway = createVillagePathway(groundHeightAt, maxAniso, [
        [-11.8, 15.05, 0.72],
        [-10.5, 14.65, 0.6],
        [-8.5, 10.1, 0.85],
        [11.2, 9.75, 0.6],
        [15.4, 14.8, 0.72],
        [13.6, 13.35, 0.85],
      ]);
      dioramaGroup.add(villagePathway.group);
      for (const sp of villagePathway.pathClearSpots) {
        markSpot(sp.x, sp.z, sp.r, 0);
      }

      // --- Spread-out North Pole Village & Woodland Glades ---

      // === ZONE 1: SOUTH-WEST & SOUTH-EAST PINE GLADES (AWAY FROM SPAWN) ===
      // 1. South-West Pine Glade: Gift-Chat Elf Duo + Bench beside the Woodhouse road
      const stumpPlayerX = -11.8;
      const stumpPlayerZ = 15.05;
      const stumpPlayerY = groundHeightAt(stumpPlayerX, stumpPlayerZ);
      const stumpPlayer = createStump(sharedMats);
      stumpPlayer.position.set(stumpPlayerX, stumpPlayerY, stumpPlayerZ);
      stumpPlayer.rotation.y = 0.55;
      dioramaGroup.add(stumpPlayer);
      markSpot(stumpPlayerX, stumpPlayerZ, 2.8, 0.52);

      const elfWelcomerLeft = createElf(sharedMats, {
        withBeard: false,
        hatGreen: true,
        hairTone: 'ginger',
        eyeTone: 'sapphire',
        coatStyle: 'classic',
      });
      const arrivalFriendX = -10.5;
      const arrivalFriendZ = 14.65;
      const arrivalLeftYaw = Math.atan2(arrivalFriendX - stumpPlayerX, arrivalFriendZ - stumpPlayerZ);
      const arrivalRightYaw = Math.atan2(stumpPlayerX - arrivalFriendX, stumpPlayerZ - arrivalFriendZ);
      elfWelcomerLeft.group.position.set(stumpPlayerX, stumpPlayerY + 0.68, stumpPlayerZ);
      elfWelcomerLeft.group.rotation.y = arrivalLeftYaw;
      dioramaGroup.add(elfWelcomerLeft.group);
      registerElf(elfWelcomerLeft, stumpPlayerY + 0.68, arrivalLeftYaw, 0.2, 'stump', 'converseA', 0.4);

      const arrivalFriendY = groundHeightAt(arrivalFriendX, arrivalFriendZ);
      const elfArrivalFriend = createElf(sharedMats, {
        withBeard: false,
        hatGreen: false,
        hairTone: 'chestnut',
        eyeTone: 'emerald',
        coatStyle: 'berry',
      });
      elfArrivalFriend.group.position.set(arrivalFriendX, arrivalFriendY, arrivalFriendZ);
      elfArrivalFriend.group.rotation.y = arrivalRightYaw;
      dioramaGroup.add(elfArrivalFriend.group);
      registerElf(
        elfArrivalFriend,
        arrivalFriendY,
        arrivalRightYaw,
        1.3,
        'ground',
        'converseB',
        0.4,
        [
          [arrivalFriendX, arrivalFriendZ],
          [-7.6, 11.4],
          [-5.2, 8.6],
          [-8.6, 9.2],
          [-10.9, 9.3],
        ],
        true
      );
      markSpot(arrivalFriendX, arrivalFriendZ, 2.6);

      const giftP1 = createGiftBox(sharedMats, 0xb91c1c, 0xd4af37, 0.44);
      giftP1.position.set(-11.15, groundHeightAt(-11.15, 15.3), 15.3);
      giftP1.rotation.y = 0.38;
      dioramaGroup.add(giftP1);

      const giftP2 = createGiftBox(sharedMats, 0x0e6b35, 0xd9262e, 0.34);
      giftP2.position.set(-10.75, groundHeightAt(-10.75, 15.65), 15.65);
      giftP2.rotation.y = -0.32;
      dioramaGroup.add(giftP2);

      const benchWestX = -8.5;
      const benchWestZ = 10.1;
      const benchWestRot = Math.atan2(-8.5 - benchWestX, 12.1 - benchWestZ);
      const benchWest = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchWest);
      const benchWestY = groundHeightAt(benchWestX, benchWestZ) - 0.02;
      benchWest.position.set(benchWestX, benchWestY, benchWestZ);
      benchWest.rotation.y = benchWestRot;
      dioramaGroup.add(benchWest);
      markSpot(benchWestX, benchWestZ, 2.5, 0.72);

      const benchGift = createGiftBox(sharedMats, 0x1d4ed8, 0xd4af37, 0.3);
      benchGift.position.set(benchWestX, benchWestY + 0.4, benchWestZ);
      benchGift.rotation.y = benchWestRot - 0.35;
      dioramaGroup.add(benchGift);

      // 2. South-East Bakery Glade: Snowman + Waving Guide Elf + Viewing Bench along the SE Road
      const snowmanSE_X = 15.4;
      const snowmanSE_Z = 14.8;
      const snowmanPlayer = createSnowman(sharedMats);
      snowmanPlayer.position.set(snowmanSE_X, groundHeightAt(snowmanSE_X, snowmanSE_Z), snowmanSE_Z);
      snowmanPlayer.rotation.y = -2.42;
      dioramaGroup.add(snowmanPlayer);
      animatedActors.push({
        group: snowmanPlayer,
        baseY: groundHeightAt(snowmanSE_X, snowmanSE_Z),
        phase: 0.8,
        kind: 'snowman',
      });
      markSpot(snowmanSE_X, snowmanSE_Z, 2.7, 0.52);

      const giftP3 = createGiftBox(sharedMats, 0x1d4ed8, 0xd4af37, 0.44);
      giftP3.position.set(16.05, groundHeightAt(16.05, 14.5), 14.5);
      giftP3.rotation.y = -0.42;
      dioramaGroup.add(giftP3);

      const elfEastGuideX = 11.2;
      const elfEastGuideZ = 9.75;
      const elfEastGuideY = groundHeightAt(elfEastGuideX, elfEastGuideZ);
      const elfEastGuide = createElf(sharedMats, {
        withBeard: false,
        hatGreen: true,
        hairTone: 'blonde',
        eyeTone: 'hazel',
        coatStyle: 'classic',
        wavePose: true,
      });
      elfEastGuide.group.position.set(elfEastGuideX, elfEastGuideY, elfEastGuideZ);
      elfEastGuide.group.rotation.y = -0.78;
      dioramaGroup.add(elfEastGuide.group);
      registerElf(
        elfEastGuide,
        elfEastGuideY,
        -0.78,
        1.9,
        'ground',
        undefined,
        1.1,
        [
          [elfEastGuideX, elfEastGuideZ],
          [8.1, 9.4],
          [5.6, 7.2],
          [7.4, 4.9],
          [10.2, 6.2],
        ],
        false
      );
      markSpot(elfEastGuideX, elfEastGuideZ, 2.6);

      const benchEastX = 13.6;
      const benchEastZ = 13.35;
      const benchEast = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchEast);
      benchEast.position.set(benchEastX, groundHeightAt(benchEastX, benchEastZ) - 0.02, benchEastZ);
      benchEast.rotation.y = Math.atan2(12.8 - benchEastX, 11.1 - benchEastZ);
      dioramaGroup.add(benchEast);
      markSpot(benchEastX, benchEastZ, 2.5, 0.72);

      // 3. North Pole Carved Wooden Signpost placed comfortably aside along the West clearing edge
      const signX = -4.65;
      const signZ = 4.8;
      const sign = createNorthPoleSignpost(sharedMats, maxAniso);
      sign.group.position.set(signX, groundHeightAt(signX, signZ), signZ);
      sign.group.rotation.y = 0.62;
      dioramaGroup.add(sign.group);
      extraTextures.push(...sign.textures);
      markSpot(signX, signZ, 2.4, 0.32);

      // === ZONE 2: HERO ROLETA PLAZA (BREATHABLE FRAMING) ===
      // 4. Right Wheel Flank: Ceremonial Brass Drum + Rhythm Elf
      const drumX = 4.7;
      const drumZ = 2.7;
      const drumY = groundHeightAt(drumX, drumZ);
      const drum = createDrum(sharedMats);
      drum.position.set(drumX, drumY, drumZ);
      dioramaGroup.add(drum);
      markSpot(drumX, drumZ, 2.4, 0.48);

      const elfDrum = createElf(sharedMats, {
        withBeard: false,
        hatGreen: true,
        hairTone: 'blonde',
        eyeTone: 'sapphire',
        coatStyle: 'classic',
      });
      elfDrum.group.position.set(drumX, drumY + 0.62, drumZ);
      elfDrum.group.rotation.y = -0.34;
      dioramaGroup.add(elfDrum.group);
      registerElf(elfDrum, drumY + 0.62, -0.34, 2.5, 'drum');

      const giftD1 = createGiftBox(sharedMats, 0x1d4ed8, 0xd4af37, 0.44);
      giftD1.position.set(5.15, groundHeightAt(5.15, 3.1), 3.1);
      giftD1.rotation.y = -0.45;
      dioramaGroup.add(giftD1);

      const giftD2 = createGiftBox(sharedMats, 0xb91c1c, 0x16a34a, 0.34);
      giftD2.position.set(-4.55, groundHeightAt(-4.55, 2.9), 2.9);
      giftD2.rotation.y = 0.35;
      dioramaGroup.add(giftD2);

      // 5. Wheel-Operator Elf peeking cleanly behind the left flank of the wheel
      const behindWheelX = -4.9;
      const behindWheelZ = -1.6;
      const behindWheelY = groundHeightAt(behindWheelX, behindWheelZ);
      const elfBehindWheel = createElf(sharedMats, {
        withBeard: false,
        hatGreen: false,
        hairTone: 'chestnut',
        eyeTone: 'hazel',
        coatStyle: 'classic',
      });
      elfBehindWheel.group.position.set(behindWheelX, behindWheelY, behindWheelZ);
      elfBehindWheel.group.rotation.y = 0.44;
      dioramaGroup.add(elfBehindWheel.group);
      registerElf(
        elfBehindWheel,
        behindWheelY,
        0.44,
        3.3,
        'spinner',
        undefined,
        0.7,
        [
          [behindWheelX, behindWheelZ],
          [-5.6, -2.1],
          [-4.4, -2.4],
        ],
        false
      );

      // === ZONE 3: WORKSHOP CABIN & CHRISTMAS VILLAGE HOUSES ===
      const cabinX = -1.2;
      const cabinZ = 24.8;
      const cabinY = groundHeightAt(cabinX, cabinZ);
      const cabin = createWorkshopCabin(sharedMats, !isSoftwareGl, mistTex, 'workshop', {
        isLow,
        puffCount: isLow ? 5 : 18,
        sharedStoneTex: sharedCabinStoneTex,
      });
      cabin.group.position.set(cabinX, cabinY - 0.04, cabinZ);
      cabin.group.rotation.y = Math.PI - 0.05;
      dioramaGroup.add(cabin.group);
      markSpot(cabinX, cabinZ, 5.8, 0);

      const cabinRot = cabin.group.rotation.y;
      const cosC = Math.cos(cabinRot);
      const sinC = Math.sin(cabinRot);
      const cabinToWorld = (lx: number, lz: number): [number, number] => [
        cabinX + lx * cosC + lz * sinC,
        cabinZ - lx * sinC + lz * cosC,
      ];

      interface VillageHouseRecord {
        x: number;
        z: number;
        y: number;
        rotY: number;
        cos: number;
        sin: number;
        ridgeY: number;
        variant: VillageHouseVariant;
        updateSmoke: (elapsed: number) => void;
        dispose: () => void;
      }

      const villageHouses: VillageHouseRecord[] = [
        {
          x: cabinX,
          z: cabinZ,
          y: cabinY - 0.04,
          rotY: cabinRot,
          cos: cosC,
          sin: sinC,
          ridgeY: cabin.ridgeY,
          variant: 'workshop',
          updateSmoke: cabin.updateSmoke,
          dispose: cabin.dispose,
        },
      ];

      const extraHouseSpecs: Array<{
        variant: VillageHouseVariant;
        x: number;
        z: number;
        lookAtX: number;
        lookAtZ: number;
      }> = [
        {
          variant: 'bakery',
          x: 21.8,
          z: 15.6,
          lookAtX: 11.5,
          lookAtZ: 10.2,
        },
        {
          variant: 'chalet',
          x: 20.2,
          z: -19.2,
          lookAtX: 9.5,
          lookAtZ: -14.0,
        },
        {
          variant: 'postoffice',
          x: -22.2,
          z: -18.8,
          lookAtX: -11.0,
          lookAtZ: -11.5,
        },
        {
          variant: 'sweetshop',
          x: 24.2,
          z: 1.0,
          lookAtX: 12.5,
          lookAtZ: 2.0,
        },
        {
          variant: 'inn',
          x: -1.6,
          z: -24.6,
          lookAtX: 0.0,
          lookAtZ: -12.5,
        },
        {
          variant: 'woodhouse',
          x: -20.4,
          z: 16.8,
          lookAtX: -10.0,
          lookAtZ: 11.2,
        },
      ];

      for (const spec of extraHouseSpecs) {
        const rotY = Math.atan2(spec.lookAtX - spec.x, spec.lookAtZ - spec.z);
        const centerY = groundHeightAt(spec.x, spec.z);
        const minCornerY = Math.min(
          centerY,
          groundHeightAt(spec.x - 2.3, spec.z - 2.1),
          groundHeightAt(spec.x + 2.3, spec.z - 2.1),
          groundHeightAt(spec.x - 2.3, spec.z + 2.1),
          groundHeightAt(spec.x + 2.3, spec.z + 2.1)
        );
        const houseY = Math.max(centerY - 0.18, minCornerY - 0.02);
        const house = createWorkshopCabin(sharedMats, false, mistTex, spec.variant, {
          isLow,
          puffCount: isLow ? 0 : 12,
          sharedStoneTex: sharedCabinStoneTex,
        });
        house.group.position.set(spec.x, houseY, spec.z);
        house.group.rotation.y = rotY;
        dioramaGroup.add(house.group);
        markSpot(spec.x, spec.z, 5.8, 0);
        villageHouses.push({
          x: spec.x,
          z: spec.z,
          y: houseY,
          rotY,
          cos: Math.cos(rotY),
          sin: Math.sin(rotY),
          ridgeY: house.ridgeY,
          variant: spec.variant,
          updateSmoke: house.updateSmoke,
          dispose: house.dispose,
        });
      }

      const houseColliders: CircleCollider[] = villageHouses.map((h) => ({
        x: h.x,
        z: h.z,
        r: 3.3,
      }));

      // Cabin Garden Snowman + Bench + Conversing Workshop Elf Duo inside the fenced front yard
      const [cSnowX, cSnowZ] = cabinToWorld(2.25, 2.45);
      const cabinSnowman = createSnowman(sharedMats);
      cabinSnowman.scale.setScalar(0.84);
      cabinSnowman.position.set(cSnowX, groundHeightAt(cSnowX, cSnowZ), cSnowZ);
      cabinSnowman.rotation.y = cabinRot - 0.25;
      dioramaGroup.add(cabinSnowman);
      animatedActors.push({
        group: cabinSnowman,
        baseY: groundHeightAt(cSnowX, cSnowZ),
        phase: 2.2,
        kind: 'snowman',
      });
      markSpot(cSnowX, cSnowZ, 2.3, 0.45);

      const [cBenchX, cBenchZ] = cabinToWorld(3.75, 2.95);
      const benchCabin = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchCabin);
      benchCabin.position.set(cBenchX, groundHeightAt(cBenchX, cBenchZ), cBenchZ);
      benchCabin.rotation.y = cabinRot - 0.65;
      dioramaGroup.add(benchCabin);
      markSpot(cBenchX, cBenchZ, 2.3, 0.72);

      const [elfCabAX, elfCabAZ] = cabinToWorld(-1.05, 3.05);
      const [elfCabBX, elfCabBZ] = cabinToWorld(0.85, 3.1);
      const cabAYaw = Math.atan2(elfCabBX - elfCabAX, elfCabBZ - elfCabAZ);
      const cabBYaw = Math.atan2(elfCabAX - elfCabBX, elfCabAZ - elfCabBZ);
      const elfCabAY = groundHeightAt(elfCabAX, elfCabAZ);
      const elfCabinA = createElf(sharedMats, {
        withBeard: false,
        hatGreen: true,
        hairTone: 'ginger',
        eyeTone: 'sapphire',
        coatStyle: 'berry',
      });
      elfCabinA.group.position.set(elfCabAX, elfCabAY, elfCabAZ);
      elfCabinA.group.rotation.y = cabAYaw;
      dioramaGroup.add(elfCabinA.group);
      const [cabWalkL1X, cabWalkL1Z] = cabinToWorld(-1.55, 4.45);
      const [cabWalkR1X, cabWalkR1Z] = cabinToWorld(0.65, 4.65);
      registerElf(
        elfCabinA,
        elfCabAY,
        cabAYaw,
        0.9,
        'cabin',
        'converseA',
        2.2,
        [
          [elfCabAX, elfCabAZ],
          [cabWalkL1X, cabWalkL1Z],
          [-2.8, 13.6],
          [1.6, 13.8],
        ],
        false
      );
      markSpot(elfCabAX, elfCabAZ, 2.2);

      const elfCabBY = groundHeightAt(elfCabBX, elfCabBZ);
      const elfCabinB = createElf(sharedMats, {
        withBeard: true,
        hatGreen: false,
        eyeTone: 'emerald',
        coatStyle: 'classic',
      });
      elfCabinB.group.position.set(elfCabBX, elfCabBY, elfCabBZ);
      elfCabinB.group.rotation.y = cabBYaw;
      dioramaGroup.add(elfCabinB.group);
      registerElf(
        elfCabinB,
        elfCabBY,
        cabBYaw,
        2.0,
        'cabin',
        'converseB',
        2.2,
        [
          [elfCabBX, elfCabBZ],
          [cabWalkR1X, cabWalkR1Z],
          [3.6, 11.4],
          [5.1, 8.6],
        ],
        true
      );
      markSpot(elfCabBX, elfCabBZ, 2.2);

      // === ZONE 4: WEST PINE GLADE SLEIGH & REINDEER YARD ===
      const sleighX = -13.2;
      const sleighZ = -3.6;
      const sleighRot = 0.8;
      const sleighFwdX = Math.sin(sleighRot);
      const sleighFwdZ = Math.cos(sleighRot);
      const sleighRightX = Math.cos(sleighRot);
      const sleighRightZ = -Math.sin(sleighRot);

      const sleighY = groundHeightAt(sleighX, sleighZ) - 0.02;
      const sleigh = createSantaSleigh(sharedMats);
      sleigh.position.set(sleighX, sleighY, sleighZ);
      sleigh.rotation.y = sleighRot;
      dioramaGroup.add(sleigh);
      markSpot(sleighX, sleighZ, 3.6, 0.95);

      const sleighGift1 = createGiftBox(sharedMats, 0x0e6b35, 0xd4af37, 0.44);
      sleighGift1.position.set(sleighX - 0.1, sleighY + 0.43, sleighZ - 0.1);
      sleighGift1.rotation.y = 0.4;
      dioramaGroup.add(sleighGift1);

      const sleighGift2 = createGiftBox(sharedMats, 0x1d4ed8, 0xef4444, 0.36);
      sleighGift2.position.set(sleighX + 0.22, sleighY + 0.43, sleighZ + 0.12);
      sleighGift2.rotation.y = 1.1;
      dioramaGroup.add(sleighGift2);

      // Gift Wagon feeding gifts directly into the Sleigh
      const wagonX = -15.0;
      const wagonZ = -4.75;
      const wagonY = groundHeightAt(wagonX, wagonZ) - 0.02;
      const wagon = createGiftWagon(sharedMats);
      if (isLow) disableShadows(wagon);
      wagon.position.set(wagonX, wagonY, wagonZ);
      wagon.rotation.y = 0.76;
      dioramaGroup.add(wagon);
      markSpot(wagonX, wagonZ, 3.2, 0.85);

      const wagonGift1 = createGiftBox(sharedMats, 0x0e6b35, 0xd4af37, 0.42);
      wagonGift1.position.set(wagonX - 0.14, wagonY + 0.39, wagonZ - 0.12);
      wagonGift1.rotation.y = 0.25;
      dioramaGroup.add(wagonGift1);

      const wagonGift2 = createGiftBox(sharedMats, 0x1d4ed8, 0xd4af37, 0.36);
      wagonGift2.position.set(wagonX + 0.16, wagonY + 0.39, wagonZ + 0.14);
      wagonGift2.rotation.y = -0.4;
      dioramaGroup.add(wagonGift2);

      // Reindeer Hitching & Feeding Rail directly ahead of Santa's Sleigh
      const hitchX = sleighX + sleighFwdX * 3.85;
      const hitchZ = sleighZ + sleighFwdZ * 3.85;
      const hitchStation = createReindeerHitchStation(sharedMats);
      if (isLow) disableShadows(hitchStation.group);
      hitchStation.group.position.set(hitchX, groundHeightAt(hitchX, hitchZ) - 0.02, hitchZ);
      hitchStation.group.rotation.y = sleighRot;
      dioramaGroup.add(hitchStation.group);
      markSpot(hitchX, hitchZ, 3.0, 0.92);

      const teamCenterX = sleighX + sleighFwdX * 2.55;
      const teamCenterZ = sleighZ + sleighFwdZ * 2.55;
      const rudolphX = teamCenterX + sleighRightX * 0.54;
      const rudolphZ = teamCenterZ + sleighRightZ * 0.54;
      const dasherX = teamCenterX - sleighRightX * 0.54;
      const dasherZ = teamCenterZ - sleighRightZ * 0.54;

      // Two Sleigh Crew Elves: Loader between Wagon & Sleigh + Reindeer Handler beside Rudolph
      const loaderX = -13.95;
      const loaderZ = -4.15;
      const loaderY = groundHeightAt(loaderX, loaderZ);
      const elfSleighLoader = createElf(sharedMats, {
        withBeard: false,
        hatGreen: false,
        hairTone: 'chestnut',
        eyeTone: 'hazel',
        coatStyle: 'berry',
      });
      elfSleighLoader.group.position.set(loaderX, loaderY, loaderZ);
      elfSleighLoader.group.rotation.y = 0.92;
      dioramaGroup.add(elfSleighLoader.group);
      registerElf(
        elfSleighLoader,
        loaderY,
        0.92,
        0.7,
        'ground',
        'converseA',
        4.1,
        [
          [loaderX, loaderZ],
          [-13.4, -5.5],
          [-11.6, -4.9],
          [-11.8, -2.9],
        ],
        false
      );
      markSpot(loaderX, loaderZ, 2.6);

      const tenderX = -10.35;
      const tenderZ = -2.75;
      const tenderY = groundHeightAt(tenderX, tenderZ);
      const tenderYaw = Math.atan2(rudolphX - tenderX, rudolphZ - tenderZ);
      const elfReindeerTender = createElf(sharedMats, {
        withBeard: false,
        hatGreen: true,
        hairTone: 'blonde',
        eyeTone: 'emerald',
        coatStyle: 'classic',
      });
      elfReindeerTender.group.position.set(tenderX, tenderY, tenderZ);
      elfReindeerTender.group.rotation.y = tenderYaw;
      dioramaGroup.add(elfReindeerTender.group);
      registerElf(
        elfReindeerTender,
        tenderY,
        tenderYaw,
        2.3,
        'ground',
        'tendReindeer',
        4.1,
        [
          [tenderX, tenderZ],
          [-9.1, -1.2],
          [-6.9, 0.2],
          [-9.6, 1.5],
        ],
        true
      );
      markSpot(tenderX, tenderZ, 2.6);

      // === ZONE 5: EAST WOODLAND HEARTH & CAMPFIRE CLEARING ===
      const fireX = 13.2;
      const fireZ = -6.4;
      const fireY = groundHeightAt(fireX, fireZ) - 0.03;
      const brazier = createCampfireBrazier(sharedMats, !isSoftwareGl);
      if (isLow) disableShadows(brazier);
      brazier.position.set(fireX, fireY, fireZ);
      dioramaGroup.add(brazier);
      markSpot(fireX, fireZ, 3.6, 1.05);

      // Two Elves facing each other across the warm fire (Storyteller Elder + Listening Friend)
      const elfFireElderX = 14.08;
      const elfFireElderZ = -6.95;
      const elfFireListenX = 12.32;
      const elfFireListenZ = -6.65;
      const fireElderYaw = Math.atan2(elfFireListenX - elfFireElderX, elfFireListenZ - elfFireElderZ);
      const fireListenYaw = Math.atan2(elfFireElderX - elfFireListenX, elfFireElderZ - elfFireListenZ);
      const elfFireElderY = groundHeightAt(elfFireElderX, elfFireElderZ);
      const elfFire = createElf(sharedMats, {
        withBeard: true,
        hatGreen: false,
        eyeTone: 'hazel',
        coatStyle: 'classic',
      });
      elfFire.group.position.set(elfFireElderX, elfFireElderY, elfFireElderZ);
      elfFire.group.rotation.y = fireElderYaw;
      dioramaGroup.add(elfFire.group);
      registerElf(
        elfFire,
        elfFireElderY,
        fireElderYaw,
        1.7,
        'fire',
        'fireStory',
        1.2,
        [
          [elfFireElderX, elfFireElderZ],
          [14.2, -5.45],
          [12.7, -5.0],
          [13.6, -7.8],
        ],
        false
      );
      markSpot(elfFireElderX, elfFireElderZ, 2.6);

      const elfFireListenY = groundHeightAt(elfFireListenX, elfFireListenZ);
      const elfFireListen = createElf(sharedMats, {
        withBeard: false,
        hatGreen: true,
        hairTone: 'ginger',
        eyeTone: 'sapphire',
        coatStyle: 'berry',
      });
      elfFireListen.group.position.set(elfFireListenX, elfFireListenY, elfFireListenZ);
      elfFireListen.group.rotation.y = fireListenYaw;
      dioramaGroup.add(elfFireListen.group);
      registerElf(
        elfFireListen,
        elfFireListenY,
        fireListenYaw,
        2.9,
        'fire',
        'fireListen',
        1.2,
        [
          [elfFireListenX, elfFireListenZ],
          [11.3, -4.8],
          [9.2, -3.5],
          [11.4, -7.7],
        ],
        true
      );
      markSpot(elfFireListenX, elfFireListenZ, 2.6);

      // Hearth Storytelling Bench & Snowman among the East pines
      const benchFire = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchFire);
      benchFire.position.set(14.8, groundHeightAt(14.8, -5.2) - 0.02, -5.2);
      benchFire.rotation.y = -2.08;
      dioramaGroup.add(benchFire);
      markSpot(14.8, -5.2, 2.8, 0.72);

      const snowmanHearth = createSnowman(sharedMats);
      snowmanHearth.position.set(15.5, groundHeightAt(15.5, -7.45), -7.45);
      snowmanHearth.rotation.y = -2.1;
      dioramaGroup.add(snowmanHearth);
      animatedActors.push({
        group: snowmanHearth,
        baseY: groundHeightAt(15.5, -7.45),
        phase: 1.4,
        kind: 'snowman',
      });
      markSpot(15.5, -7.45, 2.6, 0.52);

      // === ZONE 5B: DEEP NORTH-WEST & NORTH-EAST FOREST GLADES (AMONG THE TREES) ===
      // NW Post Office Plaza: Cozy Bench along the path shoulder, Gift & Welcoming Snowman
      const benchNWX = -15.5;
      const benchNWZ = -17.3;
      const benchNW = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchNW);
      const benchNWY = groundHeightAt(benchNWX, benchNWZ) - 0.02;
      benchNW.position.set(benchNWX, benchNWY, benchNWZ);
      benchNW.rotation.y = Math.atan2(-16.5 - benchNWX, -14.6 - benchNWZ);
      dioramaGroup.add(benchNW);
      markSpot(benchNWX, benchNWZ, 2.6, 0.72);

      const giftNW = createGiftBox(sharedMats, 0xb91c1c, 0xd4af37, 0.34);
      giftNW.position.set(-14.6, groundHeightAt(-14.6, -17.5), -17.5);
      giftNW.rotation.y = 0.48;
      dioramaGroup.add(giftNW);

      const snowmanNWX = -16.2;
      const snowmanNWZ = -11.4;
      const snowmanNW = createSnowman(sharedMats);
      snowmanNW.position.set(snowmanNWX, groundHeightAt(snowmanNWX, snowmanNWZ), snowmanNWZ);
      snowmanNW.rotation.y = 0.75;
      dioramaGroup.add(snowmanNW);
      animatedActors.push({
        group: snowmanNW,
        baseY: groundHeightAt(snowmanNWX, snowmanNWZ),
        phase: 2.7,
        kind: 'snowman',
      });
      markSpot(snowmanNWX, snowmanNWZ, 2.7, 0.52);

      // NE Forest Nook: Woodland Stump, Cheerful Elf, Gifts & Chalet Promenade Bench
      const stumpNEX = 10.6;
      const stumpNEZ = -16.8;
      const stumpNEY = groundHeightAt(stumpNEX, stumpNEZ);
      const stumpNE = createStump(sharedMats);
      stumpNE.position.set(stumpNEX, stumpNEY, stumpNEZ);
      stumpNE.rotation.y = -0.55;
      dioramaGroup.add(stumpNE);
      markSpot(stumpNEX, stumpNEZ, 3.0, 0.52);

      const elfWoodland = createElf(sharedMats, {
        withBeard: false,
        hatGreen: false,
        hairTone: 'ginger',
        eyeTone: 'emerald',
        coatStyle: 'classic',
        wavePose: true,
      });
      elfWoodland.group.position.set(stumpNEX, stumpNEY + 0.68, stumpNEZ);
      elfWoodland.group.rotation.y = -0.42;
      dioramaGroup.add(elfWoodland.group);
      registerElf(elfWoodland, stumpNEY + 0.68, -0.42, 3.1, 'stump');

      const giftNE1 = createGiftBox(sharedMats, 0x0e6b35, 0xd4af37, 0.42);
      giftNE1.position.set(11.4, groundHeightAt(11.4, -16.3), -16.3);
      giftNE1.rotation.y = -0.35;
      dioramaGroup.add(giftNE1);

      const giftNE2 = createGiftBox(sharedMats, 0x1d4ed8, 0xef4444, 0.34);
      giftNE2.position.set(9.9, groundHeightAt(9.9, -17.3), -17.3);
      giftNE2.rotation.y = 0.55;
      dioramaGroup.add(giftNE2);

      const benchNEX = 16.0;
      const benchNEZ = -13.4;
      const benchNE = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchNE);
      benchNE.position.set(benchNEX, groundHeightAt(benchNEX, benchNEZ) - 0.02, benchNEZ);
      benchNE.rotation.y = Math.atan2(14.6 - benchNEX, -15.2 - benchNEZ);
      dioramaGroup.add(benchNE);
      markSpot(benchNEX, benchNEZ, 2.5, 0.72);

      const benchInnX = -3.2;
      const benchInnZ = -17.2;
      const benchInn = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchInn);
      benchInn.position.set(benchInnX, groundHeightAt(benchInnX, benchInnZ) - 0.02, benchInnZ);
      benchInn.rotation.y = Math.atan2(-0.5 - benchInnX, -16.8 - benchInnZ);
      dioramaGroup.add(benchInn);
      markSpot(benchInnX, benchInnZ, 2.5, 0.72);

      const benchEastCottageX = 17.2;
      const benchEastCottageZ = -0.25;
      const benchEastCottage = createFestiveBench(sharedMats);
      if (isLow) disableShadows(benchEastCottage);
      benchEastCottage.position.set(
        benchEastCottageX,
        groundHeightAt(benchEastCottageX, benchEastCottageZ) - 0.02,
        benchEastCottageZ
      );
      benchEastCottage.rotation.y = Math.atan2(16.8 - benchEastCottageX, 1.75 - benchEastCottageZ);
      dioramaGroup.add(benchEastCottage);
      markSpot(benchEastCottageX, benchEastCottageZ, 2.5, 0.72);

      // === ZONE 6: STREET LAMPS & CANDY CANES ALIGNED ALONG WIDER CURBS & CROSSROADS ===
      const [cabLampLX, cabLampLZ] = cabinToWorld(-2.05, 4.65);
      const [cabLampRX, cabLampRZ] = cabinToWorld(2.05, 4.65);
      const lampSpecs: Array<[number, number, boolean]> = [
        [-2.75, 14.2, false],                         // Main South Boulevard SW Curb (clear of spawn)
        [1.55, 14.2, false],                          // Main South Boulevard SE Curb
        [-2.15, 7.2, false],                          // Main South Boulevard NW Curb
        [2.15, 7.2, false],                           // Main South Boulevard NE Curb
        [-1.95, -8.0, false],                         // Main North Boulevard West Curb (North Gate)
        [1.95, -8.0, false],                          // Main North Boulevard East Curb (North Gate)
        [cabLampLX, cabLampLZ, false],                // Cabin Garden Gate Pair Left
        [cabLampRX, cabLampRZ, false],                // Cabin Garden Gate Pair Right
        [-5.35, 3.1, false],                          // Plaza West Avenue Corner
        [5.45, 1.15, false],                          // Plaza East Avenue Corner
        [-7.9, -2.8, false],                          // West Sleigh -> Post Office Bend
        [11.8, -3.5, false],                          // East Hearth & Connector Junction
        [16.6, 0.55, false],                          // East Sweetshop & Owl Trail Corner
        [1.1, -18.8, false],                          // North Star Inn Porch Curb
        [-10.75, 10.15, !isLow && !isSoftwareGl],     // SW Pine Glade, Bench & Woodhouse Lamp
        [15.2, 10.1, !isLow && !isSoftwareGl],        // SE Bakery & Connector Junction Lamp
        [-19.2, -14.2, !isLow && !isSoftwareGl],      // NW Post Office Plaza Lamp
        [14.2, -17.3, !isLow && !isSoftwareGl],       // NE Chalet Plaza Lamp
      ];
      for (const [lx, lz, hasLight] of lampSpecs) {
        const lamp = createStreetLamp(sharedMats, hasLight);
        if (isLow) disableShadows(lamp);
        lamp.position.set(lx, groundHeightAt(lx, lz), lz);
        dioramaGroup.add(lamp);
        markSpot(lx, lz, 2.4, 0.26);
      }

      // === CANDY CANES FRAMING WIDER CURBS, CABIN GATE & FOREST GLADES ===
      const canePositions: Array<[number, number, number, number, number]> = [
        [-2.7, 18.8, 0.25, 0.05, 0.09],    // Cabin Gate Curb Left
        [1.0, 18.9, -0.25, 0.05, -0.09],   // Cabin Gate Curb Right
        [-5.8, 2.95, 0.55, 0.05, 0.09],    // West Avenue Shoulder
        [5.6, 0.75, -0.45, 0.05, -0.09],   // East Avenue Shoulder
        [-11.2, 1.1, 0.68, 0.06, 0.08],    // Deep West Sleigh Glade
        [12.1, -2.8, -0.58, 0.05, -0.08],  // East Hearth Trail Shoulder
        [9.6, -15.9, -0.42, 0.05, -0.07],  // NE Chalet & Stump Nook
      ];
      for (const [cx, cz, ry, rx, rz] of canePositions) {
        const cane = createCandyCane(sharedMats);
        if (isLow) disableShadows(cane);
        cane.position.set(cx, groundHeightAt(cx, cz) - 0.02, cz);
        cane.rotation.set(rx, ry, rz);
        dioramaGroup.add(cane);
        markSpot(cx, cz, 1.8);
      }

      // === 4 INTEGRATED REINDEER (2 HITCHED AT SLEIGH TEAM + 2 PATROLLING SCENIC TRAILS) ===
      const registerReindeer = (
        deer: ReturnType<typeof createReindeer>,
        startPos: [number, number],
        rotY: number,
        phase: number,
        waypoints: Array<[number, number]>,
        initialState: 'idle' | 'walk',
        initialTimer: number,
        idleMode: 'look' | 'graze' | 'shake',
        sprintWaypoints?: Array<[number, number]>
      ) => {
        const y = groundHeightAt(startPos[0], startPos[1]);
        deer.group.position.set(startPos[0], y, startPos[1]);
        deer.group.rotation.y = rotY;
        dioramaGroup.add(deer.group);
        for (const [wx, wz] of waypoints) {
          markSpot(wx, wz, 2.5);
        }
        if (sprintWaypoints) {
          for (const [sx, sz] of sprintWaypoints) {
            markSpot(sx, sz, 2.3);
          }
        }

        const actor: AnimatedActor = {
          group: deer.group,
          bodyGroup: deer.bodyGroup,
          neckGroup: deer.neckGroup,
          headGroup: deer.headGroup,
          tailGroup: deer.tailGroup,
          leftEar: deer.leftEar,
          rightEar: deer.rightEar,
          legs: deer.legs,
          baseY: y,
          baseRotY: rotY,
          phase,
          kind: 'reindeer',
          wanderWaypoints: waypoints,
          sprintWaypoints,
          wanderIndex: initialState === 'walk' ? 1 % waypoints.length : 0,
          wanderState: initialState,
          wanderTimer: initialTimer,
          walkSpeed: initialState === 'walk' ? 0.85 : 0,
          gaitPhase: phase,
          idleMode,
          extraBounce: 0,
          deerSprintTimer: 0,
          deerStartleTimer: 0,
          deerSprintBlend: 0,
          deerBankAngle: 0,
          deerJingleCooldown: 0,
        };
        animatedActors.push(actor);
        reindeerActors.push(actor);
        reindeerGroupToActor.set(deer.group, actor);
      };

      // Reindeer team positions (teamCenter/rudolph/dasher already computed above in Zone 4)

      // 1. Rudolph (Lead Right Sleigh Team beside the Reindeer Handler Elf & Hitching Post)
      registerReindeer(
        createReindeer(sharedMats, {
          isRudolph: true,
          antlerVariant: 'majestic',
          harnessColor: 'crimson',
          coatTone: 'chestnut',
          hasSaddleBlanket: true,
        }),
        [rudolphX, rudolphZ],
        sleighRot,
        0.6,
        [[rudolphX, rudolphZ]],
        'idle',
        4.2,
        'look',
        [
          [rudolphX, rudolphZ],
          [-8.0, -1.5],
          [-7.8, -5.4],
          [-11.2, -8.8],
          [-16.2, -8.2],
          [-17.6, -3.6],
          [-14.8, 1.4],
          [-9.8, 1.6],
          [-8.0, -1.5],
        ]
      );

      // 2. Dasher (Lead Left Sleigh Team grazing at the carrot & hay trough)
      registerReindeer(
        createReindeer(sharedMats, {
          isRudolph: false,
          antlerVariant: 'graceful',
          harnessColor: 'emerald',
          coatTone: 'caribou',
          hasSaddleBlanket: true,
        }),
        [dasherX, dasherZ],
        sleighRot,
        2.1,
        [[dasherX, dasherZ]],
        'idle',
        3.4,
        'graze',
        [
          [dasherX, dasherZ],
          [-14.4, -0.4],
          [-17.4, -2.6],
          [-17.0, -7.2],
          [-12.4, -8.8],
          [-8.4, -6.2],
          [-8.6, 1.0],
          [-13.4, 2.2],
          [-14.4, -0.4],
        ]
      );

      // 3. Comet (Scenic Cabin Meadow & South-East Forest Clearing Trail)
      registerReindeer(
        createReindeer(sharedMats, {
          isRudolph: false,
          antlerVariant: 'majestic',
          harnessColor: 'gold',
          coatTone: 'tawny',
          hasSaddleBlanket: true,
        }),
        [5.8, 13.8],
        -0.45,
        3.1,
        [
          [5.8, 13.8],
          [9.8, 14.8],
          [7.6, 19.6],
          [3.6, 17.4],
        ],
        'walk',
        5.2,
        'look'
      );

      // 4. Blitzen (North Clearing Meadow & Northern Pine Glades)
      registerReindeer(
        createReindeer(sharedMats, {
          isRudolph: false,
          antlerVariant: 'graceful',
          harnessColor: 'crimson',
          coatTone: 'chestnut',
          hasSaddleBlanket: true,
        }),
        [2.4, -13.6],
        1.95,
        1.8,
        [
          [2.4, -13.6],
          [8.2, -13.4],
          [5.8, -18.8],
          [-3.8, -15.4],
        ],
        'idle',
        2.4,
        'shake'
      );

      // === RUSTIC SNOW-TOPPED FENCES: CONNECTED CABIN FRONT YARD & NORTH CLEARING BORDER ===
      const placeFenceSegment = (fx: number, fz: number, ry: number, clearR = 2.1, obstacleR = 0.85) => {
        const fence = createSnowFence(sharedMats);
        if (isLow) disableShadows(fence);
        fence.position.set(fx, groundHeightAt(fx, fz), fz);
        fence.rotation.y = ry;
        dioramaGroup.add(fence);
        markSpot(fx, fz, clearR, obstacleR);
      };

      // 1. Workshop Cabin Front Yard Fence (joined corner-to-corner with 3.2m central garden gate)
      const cabinYardSegments: Array<[number, number, number]> = [
        [-2.7, 4.2, cabinRot],                 // Left Wing inner
        [-4.9, 4.2, cabinRot],                 // Left Wing outer
        [-6.0, 3.1, cabinRot + Math.PI / 2],   // Left Side return
        [2.7, 4.2, cabinRot],                  // Right Wing inner
        [4.9, 4.2, cabinRot],                  // Right Wing outer
        [6.0, 3.1, cabinRot - Math.PI / 2],    // Right Side return
      ];
      for (const [lx, lz, ry] of cabinYardSegments) {
        const [wx, wz] = cabinToWorld(lx, lz);
        placeFenceSegment(wx, wz, ry, 2.2, 0.88);
      }

      // 2. North Village Clearing Border Fence (2 left + 2 right wings framing the North Plaza Avenue gate)
      for (const [startX, startZ, angles] of [
        [-5.95, -9.62, [0.18, 0.08]] as const,
        [1.59, -10.19, [-0.08, -0.18]] as const,
      ]) {
        let nfCursorX = startX;
        let nfCursorZ = startZ;
        for (const ry of angles) {
          const dx = 2.2 * Math.cos(ry);
          const dz = -2.2 * Math.sin(ry);
          placeFenceSegment(nfCursorX + dx * 0.5, nfCursorZ + dz * 0.5, ry, 2.1, 0.88);
          nfCursorX += dx;
          nfCursorZ += dz;
        }
      }

      // === QUIET WOODLAND WILDLIFE & NATURAL FOREST VIGNETTES ===
      const stumpOwlX = 15.0;
      const stumpOwlZ = 3.8;
      const stumpOwlY = groundHeightAt(stumpOwlX, stumpOwlZ);
      const stumpOwl = createStump(sharedMats);
      stumpOwl.position.set(stumpOwlX, stumpOwlY, stumpOwlZ);
      stumpOwl.rotation.y = -0.65;
      dioramaGroup.add(stumpOwl);
      markSpot(stumpOwlX, stumpOwlZ, 2.8, 0.52);

      const foxSpecs: Array<{
        waypoints: Array<[number, number]>;
        phase: number;
        startWalk: boolean;
      }> = [
        // 1. South-West Pine Edge -> Deep SW Outer Woods (r=34.5m) -> West Woods
        {
          waypoints: [
            [-7.6, 14.6],
            [-15.4, 18.8],
            [-24.2, 22.8],
            [-29.0, 18.6],
            [-23.8, 9.8],
            [-16.4, 8.2],
          ],
          phase: 0.6,
          startWalk: true,
        },
        // 2. East Woodland Shade -> Deep East Pine Ridge (r=35m) -> South-East Glade
        {
          waypoints: [
            [11.4, 1.8],
            [17.6, 6.6],
            [27.4, 9.8],
            [34.2, 4.4],
            [26.8, -5.8],
            [16.6, -3.4],
          ],
          phase: 1.7,
          startWalk: false,
        },
        // 3. North-East Clearing -> Deep NE Pines (r=34.8m) -> North Timberline
        {
          waypoints: [
            [8.4, -10.8],
            [14.2, -20.8],
            [23.8, -24.6],
            [16.2, -30.8],
            [7.4, -24.2],
            [4.2, -16.2],
          ],
          phase: 2.9,
          startWalk: true,
        },
        // 4. West Woods -> Far West Meadow (r=34.5m) -> North-West Pines (clear of Sleigh Yard)
        {
          waypoints: [
            [-17.8, -8.4],
            [-24.2, -10.8],
            [-32.4, -12.4],
            [-33.2, -2.4],
            [-25.4, 4.2],
            [-18.4, 1.2],
          ],
          phase: 0.9,
          startWalk: true,
        },
        // 5. Rear Cabin Timberline -> Deep South Woods (r=35.2m) -> SE Woods
        {
          waypoints: [
            [9.6, 20.4],
            [16.8, 27.6],
            [10.4, 33.8],
            [-2.8, 34.4],
            [-12.6, 28.8],
            [-7.4, 18.8],
          ],
          phase: 2.1,
          startWalk: false,
        },
        // 6. North-West Deep Pines -> Far North Trail (r=35m)
        {
          waypoints: [
            [-11.8, -14.4],
            [-19.6, -21.8],
            [-14.4, -31.8],
            [-3.6, -34.2],
            [-0.6, -27.2],
            [-7.2, -17.2],
          ],
          phase: 3.4,
          startWalk: true,
        },
      ];
      const foxCoats: Array<'red' | 'silver' | 'golden' | 'white'> = [
        'red',
        'silver',
        'golden',
        'white',
        'red',
        'silver',
      ];
      const foxGroupToActor = new Map<THREE.Object3D, AnimatedActor>();
      for (const [foxIdx, spec] of foxSpecs.entries()) {
        const [fx, fz] = spec.waypoints[0];
        const [nx, nz] = spec.waypoints[1];
        const ry = Math.atan2(nx - fx, nz - fz);
        const fox = createArcticFox(sharedMats, {
          coatTone: foxCoats[foxIdx % foxCoats.length],
        });
        elfDisposables.push(...fox.disposables);
        const fy = groundHeightAt(fx, fz);
        fox.group.position.set(fx, fy, fz);
        fox.group.rotation.y = ry;
        dioramaGroup.add(fox.group);
        markSpot(fx, fz, 2.0);
        const foxActor: AnimatedActor = {
          group: fox.group,
          bodyGroup: fox.bodyGroup,
          foxNeck: fox.neckGroup,
          headGroup: fox.headGroup,
          tailGroup: fox.tailGroup,
          leftEar: fox.leftEar,
          rightEar: fox.rightEar,
          foxLegs: fox.legs,
          baseY: fy,
          phase: spec.phase,
          kind: 'fox',
          wanderWaypoints: spec.waypoints,
          wanderIndex: 1,
          wanderState: spec.startWalk ? 'walk' : 'idle',
          wanderTimer: spec.startWalk ? 6.2 + (spec.phase % 2.4) : 2.1 + (spec.phase % 1.8),
          walkSpeed: spec.startWalk ? 1.4 : 0,
          gaitPhase: spec.phase * 2.1,
        };
        animatedActors.push(foxActor);
        foxGroupToActor.set(fox.group, foxActor);
      }

      const bunnySpecs: Array<{
        waypoints: Array<[number, number]>;
        phase: number;
        startWalk: boolean;
      }> = [
        // 1. South-West Promenade Edge -> Far SW Glade (r=33.8m)
        {
          waypoints: [
            [-4.6, 11.2],
            [-11.8, 16.4],
            [-20.4, 23.6],
            [-25.6, 22.0],
            [-17.2, 13.8],
            [-9.6, 9.4],
          ],
          phase: 0.3,
          startWalk: true,
        },
        // 2. South-East Pines -> Deep SE Woods (r=34.2m)
        {
          waypoints: [
            [9.2, 13.6],
            [14.2, 16.4],
            [24.6, 21.8],
            [28.4, 17.8],
            [21.4, 10.6],
            [15.8, 7.6],
          ],
          phase: 1.8,
          startWalk: false,
        },
        // 3. West Pine Glade -> Far West Pines (r=34.6m)
        {
          waypoints: [
            [-10.2, 5.8],
            [-18.4, 7.2],
            [-28.4, 9.6],
            [-33.8, 4.2],
            [-25.6, -2.6],
            [-17.2, 1.4],
          ],
          phase: 2.3,
          startWalk: true,
        },
        // 4. Far East Pines -> Deep East Woodland (r=34.8m)
        {
          waypoints: [
            [16.6, -3.2],
            [22.6, -6.8],
            [31.8, -11.4],
            [34.0, -3.2],
            [26.2, 3.6],
            [16.2, -0.4],
          ],
          phase: 3.2,
          startWalk: true,
        },
        // 5. North-West Pines -> Deep NW Timberline (r=34.4m)
        {
          waypoints: [
            [-6.6, -12.6],
            [-12.8, -19.8],
            [-21.2, -26.8],
            [-24.8, -20.2],
            [-14.6, -11.4],
            [-10.8, -10.4],
          ],
          phase: 1.1,
          startWalk: false,
        },
        // 6. North-East Clearing -> Far North Pines (r=34.2m)
        {
          waypoints: [
            [6.4, -13.4],
            [11.4, -20.8],
            [14.8, -30.6],
            [6.2, -33.4],
            [4.2, -26.4],
            [3.2, -17.2],
          ],
          phase: 2.7,
          startWalk: true,
        },
        // 7. Rear Cabin South Pines -> Deep South Ridge (r=34.6m)
        {
          waypoints: [
            [7.4, 21.8],
            [13.6, 29.2],
            [5.8, 34.0],
            [-6.4, 33.6],
            [-11.8, 25.4],
            [-6.8, 17.8],
          ],
          phase: 0.9,
          startWalk: false,
        },
      ];
      const bunnyCoats: Array<'brown' | 'cream' | 'silver' | 'spotted' | 'white'> = [
        'brown',
        'cream',
        'silver',
        'spotted',
        'white',
        'brown',
        'silver',
      ];
      const bunnyGroupToActor = new Map<THREE.Object3D, AnimatedActor>();
      for (const [bunnyIdx, spec] of bunnySpecs.entries()) {
        const [bx, bz] = spec.waypoints[0];
        const [nx, nz] = spec.waypoints[1];
        const ry = Math.atan2(nx - bx, nz - bz);
        const bunny = createSnowBunny(sharedMats, {
          coatTone: bunnyCoats[bunnyIdx % bunnyCoats.length],
        });
        elfDisposables.push(...bunny.disposables);
        const by = groundHeightAt(bx, bz);
        bunny.group.position.set(bx, by, bz);
        bunny.group.rotation.y = ry;
        dioramaGroup.add(bunny.group);
        markSpot(bx, bz, 2.0);
        const bunnyActor: AnimatedActor = {
          group: bunny.group,
          bodyGroup: bunny.bodyGroup,
          headGroup: bunny.headGroup,
          tailGroup: bunny.tailGroup,
          leftEar: bunny.leftEar,
          rightEar: bunny.rightEar,
          noseGroup: bunny.noseGroup,
          frontPaws: bunny.frontPaws,
          bunnyFrontLegs: bunny.frontLegs,
          bunnyHindLegs: bunny.hindLegs,
          baseY: by,
          phase: spec.phase,
          kind: 'bunny',
          wanderWaypoints: spec.waypoints,
          wanderIndex: 1,
          wanderState: spec.startWalk ? 'walk' : 'idle',
          wanderTimer: spec.startWalk ? 4.8 + (spec.phase % 2.2) : 1.9 + (spec.phase % 1.9),
          walkSpeed: spec.startWalk ? 1.1 : 0,
          gaitPhase: spec.phase * 1.9,
        };
        animatedActors.push(bunnyActor);
        bunnyGroupToActor.set(bunny.group, bunnyActor);
      }

      const [cabinGateRX, cabinGateRZ] = cabinToWorld(1.6, 4.2);
      const [cabinGateLX, cabinGateLZ] = cabinToWorld(-1.6, 4.2);
      const owlPerches: Array<{ x: number; y: number; z: number; rotY: number }> = [
        { x: signX, y: groundHeightAt(signX, signZ) + 2.94, z: signZ, rotY: 0.62 },
        { x: stumpOwlX, y: stumpOwlY + 0.68, z: stumpOwlZ, rotY: -0.85 },
        { x: cabinGateRX, y: groundHeightAt(cabinGateRX, cabinGateRZ) + 0.99, z: cabinGateRZ, rotY: -2.55 },
        { x: cabinX, y: cabinY - 0.04 + cabin.ridgeY, z: cabinZ, rotY: 0.5 },
        { x: cabinGateLX, y: groundHeightAt(cabinGateLX, cabinGateLZ) + 0.99, z: cabinGateLZ, rotY: 2.55 },
        { x: -2.15, y: groundHeightAt(-2.15, 7.2) + 3.98, z: 7.2, rotY: 0.45 },
        { x: 2.15, y: groundHeightAt(2.15, 7.2) + 3.98, z: 7.2, rotY: -0.45 },
        { x: -2.75, y: groundHeightAt(-2.75, 14.2) + 3.98, z: 14.2, rotY: 0.35 },
        { x: 1.55, y: groundHeightAt(1.55, 14.2) + 3.98, z: 14.2, rotY: -0.35 },
        { x: -7.9, y: groundHeightAt(-7.9, -2.8) + 3.98, z: -2.8, rotY: 0.95 },
        { x: 11.8, y: groundHeightAt(11.8, -3.5) + 3.98, z: -3.5, rotY: -1.1 },
        { x: -10.75, y: groundHeightAt(-10.75, 10.15) + 3.98, z: 10.15, rotY: 0.65 },
        { x: 15.2, y: groundHeightAt(15.2, 10.1) + 3.98, z: 10.1, rotY: -0.75 },
        { x: -19.2, y: groundHeightAt(-19.2, -14.2) + 3.98, z: -14.2, rotY: 0.72 },
        { x: 14.2, y: groundHeightAt(14.2, -17.3) + 3.98, z: -17.3, rotY: -0.58 },
        { x: -5.35, y: groundHeightAt(-5.35, 3.1) + 3.98, z: 3.1, rotY: 0.5 },
        { x: 5.45, y: groundHeightAt(5.45, 1.15) + 3.98, z: 1.15, rotY: -0.5 },
        { x: -1.95, y: groundHeightAt(-1.95, -8.0) + 3.98, z: -8.0, rotY: 0.25 },
        { x: 1.95, y: groundHeightAt(1.95, -8.0) + 3.98, z: -8.0, rotY: -0.25 },
        { x: 16.6, y: groundHeightAt(16.6, 0.55) + 3.98, z: 0.55, rotY: -0.9 },
        { x: 1.1, y: groundHeightAt(1.1, -18.8) + 3.98, z: -18.8, rotY: -0.25 },
        ...villageHouses.slice(1).map((h) => {
          const localZ = h.variant === 'postoffice' || h.variant === 'inn' ? -1.35 : 0;
          return {
            x: h.x + localZ * h.sin,
            y: h.y + h.ridgeY,
            z: h.z + localZ * h.cos,
            rotY: h.rotY + 0.4,
          };
        }),
      ];
      const owlActors: AnimatedActor[] = [];
      const owlGroupToActor = new Map<THREE.Object3D, AnimatedActor>();
      const initialOwlSlots: Array<[number, number, 'tawny' | 'barred' | 'ash' | 'snowy']> = [
        [0, 0.2, 'tawny'],
        [1, 1.6, 'barred'],
        [11, 2.2, 'ash'],
        [13, 2.8, 'snowy'],
      ];
      for (const [perchIdx, phase, plumageTone] of initialOwlSlots) {
        const perch = owlPerches[perchIdx];
        const owl = createSnowOwl(sharedMats, { plumageTone });
        elfDisposables.push(...owl.disposables);
        owl.group.position.set(perch.x, perch.y, perch.z);
        owl.group.rotation.y = perch.rotY;
        dioramaGroup.add(owl.group);
        const actor: AnimatedActor = {
          group: owl.group,
          bodyGroup: owl.bodyGroup,
          headGroup: owl.headGroup,
          leftWing: owl.leftWing,
          rightWing: owl.rightWing,
          owlWingOuterL: owl.leftWingOuter,
          owlWingOuterR: owl.rightWingOuter,
          tailGroup: owl.tailGroup,
          owlLegsGroup: owl.legsGroup,
          leftEyelid: owl.leftEyelid,
          rightEyelid: owl.rightEyelid,
          leftEar: owl.leftEar,
          rightEar: owl.rightEar,
          baseY: perch.y,
          baseRotY: perch.rotY,
          phase,
          kind: 'owl',
          owlPerchIndex: perchIdx,
          owlAlertTimer: 0,
          owlWingFold: 0,
          owlFlight: null,
        };
        animatedActors.push(actor);
        owlActors.push(actor);
        owlGroupToActor.set(owl.group, actor);
      }

      // Spatial 3D proximity creature audio helpers (distance-attenuated & stereo-panned to camera)
      const _audioFwd = new THREE.Vector3();
      const actorSoundTimers = animatedActors.map(
        (_, idx) => 0.4 + ((idx * 0.73 + Math.random() * 1.4) % 2.8)
      );

      const computeSpatialPointAudio = (
        px: number,
        py: number,
        pz: number,
        refDist: number,
        maxDist: number
      ): { pan: number; vol: number } | null => {
        camera.getWorldDirection(_audioFwd);
        let rx = -_audioFwd.z;
        let rz = _audioFwd.x;
        const rLen = Math.hypot(rx, rz);
        if (rLen > 0.001) {
          rx /= rLen;
          rz /= rLen;
        } else {
          rx = 1;
          rz = 0;
        }
        const dx = px - camera.position.x;
        const dy = py - camera.position.y;
        const dz = pz - camera.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist >= maxDist) return null;
        const norm = THREE.MathUtils.clamp(1 - (dist - refDist) / (maxDist - refDist), 0, 1);
        const vol = norm * norm;
        if (vol <= 0.015) return null;
        const pan = THREE.MathUtils.clamp((dx * rx + dz * rz) / Math.max(dist, 0.45), -0.92, 0.92);
        return { pan, vol };
      };

      const computeSpatialActorAudio = (
        actor: AnimatedActor,
        refDist: number,
        maxDist: number
      ): { pan: number; vol: number } | null =>
        computeSpatialPointAudio(
          actor.group.position.x,
          actor.group.position.y + 0.55,
          actor.group.position.z,
          refDist,
          maxDist
        );

      const triggerActorSoundNow = (
        actor: AnimatedActor,
        isReaction = false,
        isFestive = false
      ) => {
        if (!roletaAudio.isReady()) return;
        if (actor.kind === 'elf') {
          const sp = computeSpatialActorAudio(actor, 1.8, 8.2);
          if (!sp) return;
          const pitchMul = 0.86 + ((Math.abs(actor.phase) * 1.37) % 1) * 0.32;
          const isSocial =
            (actor.elfInteractTimer ?? 0) > 0 ||
            actor.elfSceneRole === 'converseA' ||
            actor.elfSceneRole === 'converseB' ||
            actor.elfSceneRole === 'fireStory' ||
            actor.elfSceneRole === 'fireListen';
          const mood: 'whisper' | 'mumble' | 'chuckle' | 'startle' = isReaction
            ? 'startle'
            : isFestive
              ? 'chuckle'
              : isSocial
                ? Math.random() < 0.48
                  ? 'whisper'
                  : Math.random() < 0.82
                    ? 'mumble'
                    : 'chuckle'
                : Math.random() < 0.45
                  ? 'whisper'
                  : 'mumble';
          roletaAudio.playElfMurmur(sp.pan, sp.vol, pitchMul, mood);
        } else if (actor.kind === 'reindeer') {
          const sp = computeSpatialActorAudio(actor, 2.1, 11.0);
          if (!sp) return;
          const deerPitchMul = 0.86 + ((Math.abs(actor.phase) * 1.19) % 1) * 0.28;
          if (isReaction) {
            roletaAudio.playReindeerSound(
              sp.pan,
              sp.vol,
              Math.random() < 0.52 ? 'snort' : 'grunt',
              deerPitchMul
            );
            roletaAudio.playReindeerSound(sp.pan, sp.vol * 0.9, 'jingle', deerPitchMul);
            return;
          }
          const variant =
            actor.wanderState === 'walk'
              ? Math.random() < 0.65
                ? 'jingle'
                : 'snort'
              : actor.idleMode === 'shake'
                ? 'jingle'
                : Math.random() < 0.58
                  ? 'snort'
                  : 'grunt';
          roletaAudio.playReindeerSound(sp.pan, sp.vol, variant, deerPitchMul);
        } else if (actor.kind === 'fox') {
          const sp = computeSpatialActorAudio(actor, 1.9, 9.5);
          if (!sp) return;
          const variant = isReaction || Math.random() < 0.55 ? 'yip' : 'chirp';
          roletaAudio.playFoxSound(sp.pan, sp.vol, variant);
        } else if (actor.kind === 'bunny') {
          const sp = computeSpatialActorAudio(actor, 1.4, 6.8);
          if (!sp) return;
          const variant = isReaction
            ? 'squeak'
            : actor.wanderState === 'walk'
              ? Math.random() < 0.62
                ? 'hop'
                : 'squeak'
              : Math.random() < 0.52
                ? 'sniff'
                : 'squeak';
          roletaAudio.playBunnySound(sp.pan, sp.vol, variant);
        } else if (actor.kind === 'owl') {
          const sp = computeSpatialActorAudio(actor, 2.4, 13.0);
          if (!sp) return;
          const variant = isReaction
            ? 'hoot'
            : actor.owlFlight
              ? Math.random() < 0.72
                ? 'flap'
                : 'hoot'
              : 'hoot';
          roletaAudio.playOwlSound(sp.pan, sp.vol, variant);
        }
      };

      let owlRelocateCursor = 0;
      let owlAutoHopTimer = 17.5;
      let hearthCrackleTimer = 0.8;
      let wheelSparkleTimer = 4.2;
      const launchOwlFlight = (
        owl: AnimatedActor,
        targetPerchIdx: number,
        delay = 0.14,
        bankSide = 1,
        extraArc = 0
      ) => {
        const target = owlPerches[targetPerchIdx];
        const fromX = owl.group.position.x;
        const fromY = owl.group.position.y;
        const fromZ = owl.group.position.z;
        const dx = target.x - fromX;
        const dz = target.z - fromZ;
        const flatDist = Math.max(0.4, Math.hypot(dx, dz));
        const fwdX = dx / flatDist;
        const fwdZ = dz / flatDist;
        const perpX = -fwdZ;
        const perpZ = fwdX;
        const arcH = Math.min(3.4, 1.55 + flatDist * 0.14) + extraArc;
        const curveSway = bankSide * Math.min(1.05, flatDist * 0.09);

        const c1x = fromX + fwdX * flatDist * 0.28 + perpX * curveSway;
        const c1y = Math.max(fromY, target.y) + arcH * 1.05;
        const c1z = fromZ + fwdZ * flatDist * 0.28 + perpZ * curveSway;

        const approachDist = Math.min(2.4, flatDist * 0.28);
        const c2x = target.x - fwdX * approachDist + perpX * curveSway * 0.45;
        const c2y = target.y + Math.max(0.85, arcH * 0.58);
        const c2z = target.z - fwdZ * approachDist + perpZ * curveSway * 0.45;

        owl.owlPerchIndex = targetPerchIdx;
        owl.owlFlight = {
          fromX,
          fromY,
          fromZ,
          fromRotY: owl.group.rotation.y,
          c1x,
          c1y,
          c1z,
          c2x,
          c2y,
          c2z,
          toX: target.x,
          toY: target.y,
          toZ: target.z,
          toRotY: target.rotY,
          t: 0,
          duration: THREE.MathUtils.clamp(flatDist / 5.4, 1.45, 2.55),
          delay,
          bankSide,
          startFlap: 0.18,
        };
      };

      const triggerOwlRelocateFlight = (hitOwl: AnimatedActor) => {
        hitOwl.extraBounce = 0.85;
        hitOwl.owlAlertTimer = 0.9;
        roletaAudio.unlock();
        triggerActorSoundNow(hitOwl, true);
        if (hitOwl.owlFlight) return;

        const freeIndices: number[] = [];
        for (let pIdx = 0; pIdx < owlPerches.length; pIdx++) {
          if (!owlActors.some((o) => o.owlPerchIndex === pIdx)) {
            freeIndices.push(pIdx);
          }
        }
        if (freeIndices.length === 0) return;

        const fromX = hitOwl.group.position.x;
        const fromZ = hitOwl.group.position.z;
        freeIndices.sort((a, b) => {
          const da = Math.hypot(owlPerches[a].x - fromX, owlPerches[a].z - fromZ);
          const db = Math.hypot(owlPerches[b].x - fromX, owlPerches[b].z - fromZ);
          return Math.abs(da - 7.5) - Math.abs(db - 7.5);
        });
        const poolCount = Math.min(freeIndices.length, 3);
        const targetIdx = freeIndices[owlRelocateCursor % poolCount];
        owlRelocateCursor++;
        const target = owlPerches[targetIdx];
        const bankSide = target.x - fromX >= 0 ? 1 : -1;
        launchOwlFlight(hitOwl, targetIdx, 0.14, bankSide, 0);
      };

      const triggerReindeerGallop = (deer: AnimatedActor) => {
        deer.extraBounce = 1.0;
        deer.deerStartleTimer = 0.26;
        deer.deerSprintTimer = 4.8;
        deer.deerJingleCooldown = 0.36;
        roletaAudio.unlock();
        triggerActorSoundNow(deer, true);
        const activePath =
          deer.sprintWaypoints && deer.sprintWaypoints.length > 1
            ? deer.sprintWaypoints
            : deer.wanderWaypoints;
        if (activePath && activePath.length > 1) {
          deer.wanderState = 'walk';
          if (deer.sprintWaypoints && deer.sprintWaypoints.length > 1) {
            if ((deer.wanderIndex ?? 0) === 0) {
              deer.wanderIndex = 1;
            }
          } else {
            deer.wanderIndex = ((deer.wanderIndex ?? 0) + 1) % activePath.length;
          }
          deer.wanderTimer = 9.0;
        }
      };

      const triggerWildlifeFlee = (animal: AnimatedActor) => {
        animal.extraBounce = 1.0;
        animal.wildlifeStartleTimer = 0.28;
        animal.wildlifeFleeTimer = 5.0;
        roletaAudio.unlock();
        triggerActorSoundNow(animal, true);
        const ax = animal.group.position.x;
        const az = animal.group.position.z;
        const awayXRaw = ax - camera.position.x;
        const awayZRaw = az - camera.position.z;
        const awayLen = Math.hypot(awayXRaw, awayZRaw);
        const awayX = awayLen > 0.001 ? awayXRaw / awayLen : Math.sin(animal.group.rotation.y);
        const awayZ = awayLen > 0.001 ? awayZRaw / awayLen : Math.cos(animal.group.rotation.y);
        spawnDeerHoofDust(ax, animal.baseY, az, awayX, awayZ, isLow ? 3 : 5);

        const waypoints = animal.wanderWaypoints;
        if (waypoints && waypoints.length > 1) {
          animal.wanderState = 'walk';
          let bestIdx = ((animal.wanderIndex ?? 0) + 1) % waypoints.length;
          let bestScore = -Infinity;
          for (let i = 0; i < waypoints.length; i++) {
            const [wx, wz] = waypoints[i];
            const dx = wx - ax;
            const dz = wz - az;
            const d = Math.hypot(dx, dz);
            if (d < 3.0) continue;
            const dot = (dx / d) * awayX + (dz / d) * awayZ;
            const score = dot * 2.4 + Math.min(d, 14) * 0.08;
            if (score > bestScore) {
              bestScore = score;
              bestIdx = i;
            }
          }
          animal.wanderIndex = bestIdx;
          animal.wanderTimer = 8.5;
        }
      };

      // --- Dense Yet Breathable 360-Degree Pine Forest (5 Instanced Rings out to Horizon) ---
      const pineArchetypes = [
        createPineArchetype(11),
        createPineArchetype(29),
        createPineArchetype(47),
      ];

      const ringSpecs: Array<{
        count: number;
        angOffset: number;
        baseR: number;
        rStep: number;
        rJitter: number;
        baseScale: number;
        castShadow: boolean;
        allowDecoration: 'all' | 'fairy' | 'none';
      }> = [
        // Ring 0: Inner woodland border framing the clearing
        {
          count: isLow ? 16 : 22,
          angOffset: 0.07,
          baseR: 12.6,
          rStep: 2.2,
          rJitter: 1.1,
          baseScale: 0.88,
          castShadow: !isLow && !isSoftwareGl,
          allowDecoration: 'all',
        },
        // Ring 1: Mid snowy woods wrapping 360 deg including the rear clearing
        {
          count: isLow ? 22 : 28,
          angOffset: 0.19,
          baseR: 18.0,
          rStep: 2.5,
          rJitter: 1.3,
          baseScale: 0.98,
          castShadow: false,
          allowDecoration: 'all',
        },
        // Ring 2: Outer walkable forest behind the cabin and around the glades
        {
          count: isLow ? 26 : 34,
          angOffset: 0.31,
          baseR: 23.2,
          rStep: 2.3,
          rJitter: 1.2,
          baseScale: 1.08,
          castShadow: false,
          allowDecoration: 'fairy',
        },
        // Ring 3: Perimeter pines framing the inside edge of the snow globe glass
        {
          count: isLow ? 26 : 36,
          angOffset: 0.11,
          baseR: 29.8,
          rStep: 1.7,
          rJitter: 0.9,
          baseScale: 1.16,
          castShadow: false,
          allowDecoration: 'fairy',
        },
      ];

      // 5-Channel Vibrant Pisca-Pisca Christmas Fairy Light Materials (Strong, Varied, Twinkling!)
      const piscaChannels = [
        { color: 0xff2b4c, emissive: 0xff0033, baseInt: 5.4 }, // Channel 0: Vibrant Ruby Red
        { color: 0x22ee77, emissive: 0x00cc44, baseInt: 5.0 }, // Channel 1: Vivid Emerald Green
        { color: 0xffc822, emissive: 0xff9900, baseInt: 5.6 }, // Channel 2: Warm Brilliant Gold
        { color: 0x30d5ff, emissive: 0x0099ff, baseInt: 5.2 }, // Channel 3: Glacial Ice Blue
        { color: 0xff38d8, emissive: 0xdd00bb, baseInt: 5.2 }, // Channel 4: Sparkling Neon Magenta
      ];
      const treePiscaMats = piscaChannels.map(
        (c) =>
          new THREE.MeshStandardMaterial({
            color: c.color,
            emissive: c.emissive,
            emissiveIntensity: c.baseInt,
            roughness: 0.15,
            metalness: 0.05,
          })
      );
      const treeStarMat = sharedMats.goldStar.clone();
      treeStarMat.emissiveIntensity = 4.5;
      const treeBaubleMats = [
        new THREE.MeshStandardMaterial({
          color: 0xff1e3a,
          emissive: 0xee0028,
          emissiveIntensity: 4.2,
          roughness: 0.18,
        }),
        new THREE.MeshStandardMaterial({
          color: 0xffc21a,
          emissive: 0xff8800,
          emissiveIntensity: 4.5,
          roughness: 0.18,
        }),
        new THREE.MeshStandardMaterial({
          color: 0x1ad1ff,
          emissive: 0x0088ff,
          emissiveIntensity: 4.2,
          roughness: 0.18,
        }),
      ];
      const treeWindUniforms = {
        uWindTime: { value: 0 },
        uGustTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uShakeSwirl: { value: 0.0 },
        uWhipX: { value: 0.0 },
        uWhipZ: { value: 0.0 },
      };

      const applyTreeWindShader = (mat: THREE.Material) => {
        mat.customProgramCacheKey = () => 'pine-wind-v2';
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uWindTime = treeWindUniforms.uWindTime;
          shader.uniforms.uGustTime = treeWindUniforms.uGustTime;
          shader.uniforms.uWindStrength = treeWindUniforms.uWindStrength;
          shader.uniforms.uShakeSwirl = treeWindUniforms.uShakeSwirl;
          shader.uniforms.uWhipX = treeWindUniforms.uWhipX;
          shader.uniforms.uWhipZ = treeWindUniforms.uWhipZ;

          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
uniform float uWindTime;
uniform float uGustTime;
uniform float uWindStrength;
uniform float uShakeSwirl;
uniform float uWhipX;
uniform float uWhipZ;`
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 treeWorldXZ = instanceMatrix[3].xz;
  float treeHash = fract(sin(dot(treeWorldXZ, vec2(12.9898, 78.233))) * 43758.5453) * 6.283185;

  // Stiff rooted base below y=0.35, smooth Euler-Bernoulli cantilever beam bend up the pine spine
  float uH = clamp((transformed.y - 0.35) / 4.91, 0.0, 1.0);
  float bendF = uH * uH * (1.5 - 0.5 * uH);
  float bendSlopeY = (3.0 * uH - 1.5 * uH * uH) / 4.91;

  // Slow, cohesive valley breeze with rolling gusts (eliminates rubbery gelatin ripples)
  float gustField = 0.58 + 0.42 * sin(dot(treeWorldXZ, vec2(0.09, -0.06)) - uGustTime * 0.68 + treeHash * 0.2);
  float swayMain =
    sin(dot(treeWorldXZ, vec2(0.13, 0.08)) - uWindTime * 0.88 + treeHash * 0.45) * 0.072 +
    cos(uWindTime * 0.52 + treeHash * 1.3) * 0.024 +
    0.022;
  float swayCross =
    sin(uWindTime * 0.66 + treeHash * 2.1 + dot(treeWorldXZ, vec2(-0.07, 0.11))) * 0.028 +
    cos(uWindTime * 0.41 + treeHash * 0.7) * 0.012;

  float worldRLen = length(treeWorldXZ);
  vec2 tangDir = worldRLen > 0.1 ? vec2(-treeWorldXZ.y, treeWorldXZ.x) / worldRLen : vec2(1.0, 0.0);
  float swirlCycle = 0.65 + 0.35 * sin(uWindTime * 1.45 + treeHash * 1.7);
  vec2 tipWorldXZ =
    (vec2(0.86, 0.51) * (swayMain * gustField) + vec2(-0.51, 0.86) * (swayCross * gustField)) * uWindStrength +
    tangDir * (uShakeSwirl * 0.14 * swirlCycle) +
    vec2(uWhipX, uWhipZ);

  vec2 col0 = instanceMatrix[0].xz;
  vec2 col2 = instanceMatrix[2].xz;
  float invS2 = 1.0 / max(0.01, dot(col0, col0));
  vec2 tipLocalXZ = vec2(dot(tipWorldXZ, col0), dot(tipWorldXZ, col2)) * invS2;

  vec2 localDispXZ = tipLocalXZ * bendF;
  vec2 localTiltXZ = tipLocalXZ * bendSlopeY;

  // Rotate each branch whorl rigidly with trunk curvature so boughs stay woody instead of shearing
  float tiltDrop = dot(localTiltXZ, transformed.xz);
  float arcDrop = 0.5 * dot(localDispXZ, localDispXZ) / max(0.8, transformed.y);
  float radialOuter = smoothstep(0.42, 1.55, length(transformed.xz));
  float boughBreath = sin(uWindTime * 1.25 + treeHash) * 0.008 * radialOuter * gustField * uWindStrength;

  transformed.xz += localDispXZ;
  transformed.y -= (tiltDrop + arcDrop);
  transformed.y += boughBreath;
#endif`
            );
        };
      };

      const treeBarkMat = sharedMats.bark.clone();
      const treeFoliageMat = sharedMats.pineGreen.clone();
      const treeSnowMat = sharedMats.snow.clone();
      const treeDepthMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
      });

      const treeExtraMats: THREE.Material[] = [
        treeBarkMat,
        treeFoliageMat,
        treeSnowMat,
        treeDepthMat,
        ...treePiscaMats,
        treeStarMat,
        ...treeBaubleMats,
      ];
      treeExtraMats.forEach(applyTreeWindShader);

      interface TreeInstanceSpec {
        matrix: THREE.Matrix4;
        decoration: 'full' | 'fairy' | 'none';
        castShadow: boolean;
      }
      const perArchSpecs: TreeInstanceSpec[][] = [[], [], []];
      const _treeDummy = new THREE.Object3D();
      const placedTrees: Array<{ x: number; z: number }> = [];
      const treeColliders: CircleCollider[] = [];
      const MIN_TREE_PAIR_SPACING = 4.1;

      let treeGlobalIdx = 0;
      for (let ringIdx = 0; ringIdx < ringSpecs.length; ringIdx++) {
        const ring = ringSpecs[ringIdx];
        for (let idx = 0; idx < ring.count; idx++) {
          const i = treeGlobalIdx++;
          const angJitter = Math.sin(idx * 3.7 + ringIdx * 2.1) * 0.095;
          const baseAng = (idx / ring.count) * Math.PI * 2 + ring.angOffset + angJitter;

          const baseRadius =
            ring.baseR + (idx % 3) * ring.rStep + Math.sin(idx * 2.3 + ringIdx) * ring.rJitter;
          const tx = Math.cos(baseAng) * baseRadius;
          const tz = Math.sin(baseAng) * baseRadius;
          if (Math.hypot(tx, tz) > SNOW_GLOBE_RADIUS - 2.5) continue;

          // Keep the front arrival/orbit sightline between player & wheel clear
          if (Math.abs(tx) < 4.4 && tz > 0 && tz < 10.5) continue;
          // Keep the promenade between player arrival (0, 8.4) and Cabin (-1.2, 24.8) clear
          if (Math.abs(tx + 0.7) < 3.2 && tz >= 7.8 && tz <= 24.8) continue;

          // Skip if too close to any actor, prop, reindeer path, or plaza
          let overlapsSpot = false;
          for (let s = 0; s < occupiedSpots.length; s++) {
            const sp = occupiedSpots[s];
            if (Math.hypot(tx - sp.x, tz - sp.z) < sp.r) {
              overlapsSpot = true;
              break;
            }
          }
          if (overlapsSpot) continue;

          // Enforce generous minimum spacing between every pair of trees
          let tooCloseToTree = false;
          for (let t = 0; t < placedTrees.length; t++) {
            const pt = placedTrees[t];
            if (Math.hypot(tx - pt.x, tz - pt.z) < MIN_TREE_PAIR_SPACING) {
              tooCloseToTree = true;
              break;
            }
          }
          if (tooCloseToTree) continue;

          const scale = ring.baseScale + ((i * 37) % 10) * 0.044;
          placedTrees.push({ x: tx, z: tz });
          treeColliders.push({ x: tx, z: tz, r: 0.45 * scale });

          const decoration: 'full' | 'fairy' | 'none' =
            ring.allowDecoration === 'none'
              ? 'none'
              : ring.allowDecoration === 'fairy'
                ? i % 2 === 0
                  ? 'fairy'
                  : 'none'
                : ringIdx === 0
                  ? i % 3 === 2
                    ? 'fairy'
                    : 'full'
                  : i % 2 === 0
                    ? 'full'
                    : 'fairy';

          _treeDummy.position.set(tx, groundHeightAt(tx, tz) - 0.05, tz);
          _treeDummy.rotation.set(0, i * 1.37, Math.sin(i * 1.9) * 0.022);
          _treeDummy.scale.setScalar(scale);
          _treeDummy.updateMatrix();

          perArchSpecs[i % pineArchetypes.length].push({
            matrix: _treeDummy.matrix.clone(),
            decoration,
            castShadow: ring.castShadow,
          });
        }
      }

      const buildInstancedPart = (
        geo: THREE.BufferGeometry,
        mat: THREE.Material,
        specs: TreeInstanceSpec[],
        castShadow: boolean,
        receiveShadow: boolean
      ) => {
        if (specs.length === 0) return;
        const inst = new THREE.InstancedMesh(geo, mat, specs.length);
        for (let k = 0; k < specs.length; k++) {
          inst.setMatrixAt(k, specs[k].matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.castShadow = castShadow;
        inst.receiveShadow = receiveShadow;
        if (castShadow) {
          inst.customDepthMaterial = treeDepthMat;
        }
        dioramaGroup.add(inst);
      };

      for (let a = 0; a < pineArchetypes.length; a++) {
        const arch = pineArchetypes[a];
        const all = perArchSpecs[a];
        const shadowTrees = all.filter((s) => s.castShadow);
        const nonShadowTrees = all.filter((s) => !s.castShadow);
        const fairyTrees = all.filter((s) => s.decoration !== 'none');
        const fullTrees = all.filter((s) => s.decoration === 'full');

        buildInstancedPart(arch.trunkGeo, treeBarkMat, shadowTrees, !isSoftwareGl, true);
        buildInstancedPart(arch.trunkGeo, treeBarkMat, nonShadowTrees, false, true);
        buildInstancedPart(arch.foliageGeo, treeFoliageMat, shadowTrees, !isSoftwareGl, true);
        buildInstancedPart(arch.foliageGeo, treeFoliageMat, nonShadowTrees, false, true);
        buildInstancedPart(arch.snowGeo, treeSnowMat, all, false, true);
        if (arch.fairyLightGeos && arch.fairyLightGeos.length > 0) {
          for (let c = 0; c < arch.fairyLightGeos.length; c++) {
            buildInstancedPart(
              arch.fairyLightGeos[c],
              treePiscaMats[c % treePiscaMats.length],
              fairyTrees,
              false,
              false
            );
          }
        } else {
          buildInstancedPart(arch.fairyLightGeo, treePiscaMats[2], fairyTrees, false, false);
        }
        buildInstancedPart(arch.starGeo, treeStarMat, fullTrees, false, false);
        for (let b = 0; b < arch.baubleGeos.length; b++) {
          buildInstancedPart(
            arch.baubleGeos[b],
            treeBaubleMats[b % treeBaubleMats.length],
            fullTrees,
            false,
            false
          );
        }
      }

      // Low-lying Drifting Winter Mist Ring framing the inside perimeter of the snow globe
      const mistCount = isLow ? 8 : 16;
      const mistPositions = new Float32Array(mistCount * 3);
      for (let i = 0; i < mistCount; i++) {
        const ang = (i / mistCount) * Math.PI * 2 + (i % 3) * 0.12;
        const rad = 29.2 + (i % 4) * 1.45;
        mistPositions[i * 3] = Math.cos(ang) * rad;
        mistPositions[i * 3 + 1] = 0.8 + (i % 4) * 0.45;
        mistPositions[i * 3 + 2] = Math.sin(ang) * rad;
      }
      const mistGeo = new THREE.BufferGeometry();
      mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
      const mistPointsMat = new THREE.PointsMaterial({
        map: mistTex,
        size: 7.4,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        color: 0x4b7790,
      });
      const mistPoints = new THREE.Points(mistGeo, mistPointsMat);
      mistPoints.visible = mistCount > 0;
      globeInner.add(mistPoints);

      // Soft Falling Snow Particles distributed uniformly throughout the entire 3D Snow Globe interior
      const sampleDomeRoofAt = (rad: number) =>
        Math.min(
          41.8,
          SNOW_GLOBE_CENTER_Y +
            Math.sqrt(Math.max(1, SNOW_GLOBE_SPHERE_R * SNOW_GLOBE_SPHERE_R - rad * rad)) -
            2.1
        );

      const snowCount = isLow ? 320 : 680;
      const snowPositions = new Float32Array(snowCount * 3);
      const snowVelocities = new Float32Array(snowCount * 3);
      const snowSpeeds = new Float32Array(snowCount);
      const snowMaxY = new Float32Array(snowCount);
      for (let i = 0; i < snowCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * (SNOW_GLOBE_RADIUS - 2.6);
        const domeRoof = sampleDomeRoofAt(rad);
        snowMaxY[i] = domeRoof;
        snowPositions[i * 3] = Math.cos(ang) * rad;
        snowPositions[i * 3 + 1] = 0.2 + Math.random() * (domeRoof - 0.2);
        snowPositions[i * 3 + 2] = Math.sin(ang) * rad;
        snowSpeeds[i] = 0.72 + Math.random() * 0.9;
      }
      const snowGeo = new THREE.BufferGeometry();
      snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
      const snowBaseSize = 0.31;
      const snowPointsMat = new THREE.PointsMaterial({
        map: snowFlakeTex,
        size: snowBaseSize,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        color: 0xdbeafe,
      });
      const snowPoints = new THREE.Points(snowGeo, snowPointsMat);
      globeInner.add(snowPoints);

      // Extra snow layer awakened when the snow globe is shaken (fills full 3D interior & drifts down like water-suspended flakes)
      const extraSnowCount = isLow ? 720 : 1850;
      const extraSnowPositions = new Float32Array(extraSnowCount * 3);
      const extraSnowVelocities = new Float32Array(extraSnowCount * 3);
      const extraSnowSpeeds = new Float32Array(extraSnowCount);
      const extraSnowMaxY = new Float32Array(extraSnowCount);
      for (let i = 0; i < extraSnowCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * (SNOW_GLOBE_RADIUS - 2.6);
        const domeRoof = sampleDomeRoofAt(rad);
        extraSnowMaxY[i] = domeRoof;
        extraSnowPositions[i * 3] = Math.cos(ang) * rad;
        extraSnowPositions[i * 3 + 1] = 0.25 + Math.random() * (domeRoof - 0.25);
        extraSnowPositions[i * 3 + 2] = Math.sin(ang) * rad;
        extraSnowSpeeds[i] = 0.82 + Math.random() * 1.05;
      }
      const extraSnowGeo = new THREE.BufferGeometry();
      extraSnowGeo.setAttribute('position', new THREE.BufferAttribute(extraSnowPositions, 3));
      const extraSnowPointsMat = new THREE.PointsMaterial({
        map: snowFlakeTex,
        size: 0.34,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0xffffff,
      });
      const extraSnowPoints = new THREE.Points(extraSnowGeo, extraSnowPointsMat);
      extraSnowPoints.visible = false;
      globeInner.add(extraSnowPoints);

      // Pooled powdery snow spray kicked up behind galloping reindeer hooves
      const deerDustCount = isLow ? 36 : 96;
      const deerDustPositions = new Float32Array(deerDustCount * 3);
      const deerDustVelocities = new Float32Array(deerDustCount * 3);
      const deerDustLives = new Float32Array(deerDustCount);
      for (let i = 0; i < deerDustCount; i++) {
        deerDustPositions[i * 3 + 1] = -999;
      }
      const deerDustGeo = new THREE.BufferGeometry();
      deerDustGeo.setAttribute('position', new THREE.BufferAttribute(deerDustPositions, 3));
      const deerDustMat = new THREE.PointsMaterial({
        map: snowFlakeTex,
        size: 0.34,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        color: 0xeff6ff,
      });
      const deerDustPoints = new THREE.Points(deerDustGeo, deerDustMat);
      deerDustPoints.frustumCulled = false;
      globeInner.add(deerDustPoints);

      let deerDustCursor = 0;
      const spawnDeerHoofDust = (
        x: number,
        y: number,
        z: number,
        fwdX: number,
        fwdZ: number,
        count = 3
      ) => {
        for (let k = 0; k < count; k++) {
          const idx = deerDustCursor;
          deerDustCursor = (deerDustCursor + 1) % deerDustCount;
          const p3 = idx * 3;
          const sideSpread = (Math.random() - 0.5) * 0.45;
          const rightX = -fwdZ;
          const rightZ = fwdX;
          deerDustPositions[p3] = x - fwdX * (0.28 + Math.random() * 0.36) + rightX * sideSpread;
          deerDustPositions[p3 + 1] = y + 0.12 + Math.random() * 0.14;
          deerDustPositions[p3 + 2] = z - fwdZ * (0.28 + Math.random() * 0.36) + rightZ * sideSpread;
          deerDustVelocities[p3] = -fwdX * (1.2 + Math.random() * 1.1) + rightX * (Math.random() - 0.5) * 1.1;
          deerDustVelocities[p3 + 1] = 1.45 + Math.random() * 1.35;
          deerDustVelocities[p3 + 2] = -fwdZ * (1.2 + Math.random() * 1.1) + rightZ * (Math.random() - 0.5) * 1.1;
          deerDustLives[idx] = 0.36 + Math.random() * 0.24;
        }
        (deerDustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      };

      const spawnElfSnowPuff = (elf: AnimatedActor, count = 7) => {
        const ex = elf.group.position.x;
        const ey = elf.group.position.y;
        const ez = elf.group.position.z;
        for (let k = 0; k < count; k++) {
          const idx = deerDustCursor;
          deerDustCursor = (deerDustCursor + 1) % deerDustCount;
          const p3 = idx * 3;
          const ang = (k / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.55;
          const rad = 0.16 + Math.random() * 0.18;
          deerDustPositions[p3] = ex + Math.cos(ang) * rad;
          deerDustPositions[p3 + 1] = ey + 0.54 + Math.random() * 0.32;
          deerDustPositions[p3 + 2] = ez + Math.sin(ang) * rad;
          const speed = 1.15 + Math.random() * 1.45;
          deerDustVelocities[p3] = Math.cos(ang) * speed;
          deerDustVelocities[p3 + 1] = 1.2 + Math.random() * 1.35;
          deerDustVelocities[p3 + 2] = Math.sin(ang) * speed;
          deerDustLives[idx] = 0.34 + Math.random() * 0.22;
        }
        (deerDustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      };

      let elfHitSeq = 0;
      const _elfHitCamLocal = new THREE.Vector3();
      const triggerElfSnowballReaction = (elf: AnimatedActor) => {
        const duration = 1.65;
        elf.elfHitDuration = duration;
        elf.elfHitTimer = duration;
        elf.elfHitVariant = elfHitSeq % 3;
        elfHitSeq++;
        elf.elfHitPuffed = false;
        elf.extraBounce = 1.0;

        camera.getWorldPosition(_elfHitCamLocal);
        dioramaGroup.worldToLocal(_elfHitCamLocal);
        const dx = _elfHitCamLocal.x - elf.group.position.x;
        const dz = _elfHitCamLocal.z - elf.group.position.z;
        elf.elfHitFromYaw =
          dx * dx + dz * dz > 0.01 ? Math.atan2(dx, dz) : elf.group.rotation.y;

        if (elf.elfInteractPartner) {
          if (elf.elfInteractPartner.elfInteractPartner === elf) {
            elf.elfInteractPartner.elfInteractPartner = null;
            elf.elfInteractPartner.elfInteractTimer = 0;
          }
          elf.elfInteractPartner = null;
        }
        elf.elfInteractTimer = 0;

        roletaAudio.unlock();
        triggerActorSoundNow(elf, true);
        spawnElfSnowPuff(elf, 6);
      };

      // Let visible shaders compile naturally on first draw to prevent single-frame GPU watchdog stalls

      // Spin Physics + Elf Crank Windup + Clapper Spring + Camera Damping State
      let wheelAngle = 0;
      let wheelVel = 0;
      let spinPhase: 'idle' | 'windup' | 'spinning' = 'idle';
      let spinWindupTime = 0;
      let spinFollowThrough = 0;
      let celebrateTimer = 0;
      let lastSectorIndex = 0;

      let clapperAngle = 0;
      let clapperVel = 0;
      let activeTargetCameraMode: RoletaCameraMode = cameraModeRef.current;
      let outsideVisualBlend = cameraModeRef.current === 'outside' ? 1 : 0;
      let lastGlassInsideState = cameraModeRef.current === 'firstPerson';

      const domeTransition: {
        active: boolean;
        targetMode: RoletaCameraMode;
        elapsed: number;
        duration: number;
        curve: THREE.CatmullRomCurve3 | null;
        lookCurve: THREE.CatmullRomCurve3 | null;
        startQuat: THREE.Quaternion;
        endQuat: THREE.Quaternion;
        midLookTarget: THREE.Vector3;
        startWheelScale: number;
        targetWheelScale: number;
        startOutsideVisual: number;
        targetOutsideVisual: number;
      } = {
        active: false,
        targetMode: cameraModeRef.current,
        elapsed: 0,
        duration: 1.65,
        curve: null,
        lookCurve: null,
        startQuat: new THREE.Quaternion(),
        endQuat: new THREE.Quaternion(),
        midLookTarget: new THREE.Vector3(0, 5.0, 0),
        startWheelScale: currentWheelScale,
        targetWheelScale: currentWheelScale,
        startOutsideVisual: outsideVisualBlend,
        targetOutsideVisual: outsideVisualBlend,
      };

      const setDomeTransitionActive = (next: boolean) => {
        if (domeTransition.active === next) return;
        domeTransition.active = next;
        onTransitionChangeRef.current?.(next);
      };

      let frameId = 0;
      let frameCount = 0;
      let disposed = false;
      let lastTime = performance.now();
      let totalElapsed = 0;

      const getCurrentSliceIndex = (rotZ: number, count: number): number => {
        const n = Math.max(1, count);
        const arc = (Math.PI * 2) / n;
        const cw = ((rotZ % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        return Math.floor(cw / arc) % n;
      };

      const handleControlsStart = () => {
        if (domeTransition.active) return;
      };
      controls.addEventListener('start', handleControlsStart);

      // Click directly on the 3D GIRAR hub OR any Elf to spin; click a Reindeer or Owl to move/swap perches
      const interactiveTargets: THREE.Object3D[] = [
        wheelRig.hubMesh,
        ...elfSpinTargets,
        ...reindeerActors.map((r) => r.group),
        ...owlActors.map((o) => o.group),
      ];
      // Outside the dome, clicking anywhere on the enlarged wheel assembly spins it; clicking elsewhere on the globe shakes it
      const outsideWheelTargets: THREE.Object3D[] = [wheelRig.hubMesh, wheelRig.wheelAssembly];
      let pointerDown = { x: 0, y: 0 };
      let revealPointerDown: { x: number; y: number } | null = null;
      let revealWalkTimer = 0;
      let lastHoverCheck = 0;
      let isPointerDown = false;
      let isDraggingLook = false;
      let lookPointerId: number | null = null;
      let lastDragPos = { x: 0, y: 0 };
      let pointerNdcX = 0;
      let pointerNdcY = 0;
      const _revealViewerPos = new THREE.Vector3();

      // Snow-globe shake dynamics (for outside-dome view & button/drag shaking)
      let shakeEnergy = 0;
      let shakePhase = 0;
      let snowSwirl = 0;
      let extraSnowIntensity = 0;
      let manualTiltX = 0;
      let manualTiltZ = 0;
      let manualBounceY = 0;
      let isDragShaking = false;
      let dragShakeLastPos = { x: 0, y: 0 };
      let lastShakeSoundAt = 0;
      let treeWindPhase = 0;
      let treeGustPhase = 0;
      let treeWhipX = 0;
      let treeWhipZ = 0;
      let treeWhipVelX = 0;
      let treeWhipVelZ = 0;

      const triggerGlobeShake = (impulse = 1.0) => {
        const wasDormant = extraSnowIntensity < 0.08;
        shakeEnergy = Math.min(1.7, shakeEnergy + impulse);
        snowSwirl = Math.min(2.6, snowSwirl + impulse * 1.35);
        extraSnowIntensity = Math.min(1.15, extraSnowIntensity + impulse * 1.1);

        const kickLayer = (
          positions: Float32Array,
          velocities: Float32Array,
          maxY: Float32Array,
          count: number,
          reseedPositions: boolean
        ) => {
          const kickAmp = Math.min(1.35, 0.55 + impulse * 0.75);
          for (let i = 0; i < count; i++) {
            const idx = i * 3;
            if (reseedPositions) {
              const ang = Math.random() * Math.PI * 2;
              const rad = Math.sqrt(Math.random()) * (SNOW_GLOBE_RADIUS - 2.6);
              const domeRoof = sampleDomeRoofAt(rad);
              maxY[i] = domeRoof;
              positions[idx] = Math.cos(ang) * rad;
              positions[idx + 1] = 0.3 + Math.random() * (domeRoof * 0.9 - 0.3);
              positions[idx + 2] = Math.sin(ang) * rad;
            }
            const px = positions[idx];
            const pz = positions[idx + 2];
            const rad = Math.hypot(px, pz);
            // Gentle inward pull if near glass rim so snow blooms across the center & village
            const inwardBias = rad > 18 ? -(rad - 18) * 0.12 : 0;
            const invR = rad > 0.1 ? 1 / rad : 0;
            velocities[idx] += ((Math.random() - 0.5) * 7.2 + px * invR * inwardBias) * kickAmp;
            velocities[idx + 1] += (2.4 + Math.random() * 7.5) * kickAmp;
            velocities[idx + 2] += ((Math.random() - 0.5) * 7.2 + pz * invR * inwardBias) * kickAmp;
          }
        };

        kickLayer(snowPositions, snowVelocities, snowMaxY, snowCount, false);
        kickLayer(extraSnowPositions, extraSnowVelocities, extraSnowMaxY, extraSnowCount, wasDormant);

        const nowMs = performance.now();
        if (nowMs - lastShakeSoundAt > 240) {
          lastShakeSoundAt = nowMs;
          roletaAudio.playSnowGlobeShake();
        }
      };

      const findActorInMap = (
        obj: THREE.Object3D,
        map: Map<THREE.Object3D, AnimatedActor>
      ): AnimatedActor | null => {
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          const found = map.get(cur);
          if (found) return found;
          cur = cur.parent;
        }
        return null;
      };

      const firstPerson = createFirstPersonController({
        camera,
        scene,
        dioramaGroup,
        actors: animatedActors,
        treeColliders,
        extraObstacles,
        cabinCollider: { x: cabinX, z: cabinZ, r: 3.3 },
        cabinColliders: houseColliders,
        brazierCollider: { x: fireX, z: fireZ, r: 1.35 },
        groundHeightAt,
        getGiftCollider: () => giftRevealRig.getWorldCollider(),
        testGiftSnowballHit: (prevPos, currPos, radius) =>
          giftRevealRig.testSegmentHit(prevPos, currPos, radius),
        onHitWheelCenter: () => {
          actionsRef.current?.spin();
        },
        onHitGiftReveal: () => {
          giftRevealRig.close();
          onDismissRevealRef.current?.();
        },
        onHitActor: (actor) => {
          if (actor.kind === 'owl') {
            triggerOwlRelocateFlight(actor);
            return;
          }
          if (actor.kind === 'reindeer') {
            triggerReindeerGallop(actor);
            return;
          }
          if (actor.kind === 'elf') {
            triggerElfSnowballReaction(actor);
            return;
          }
          if (actor.kind === 'fox' || actor.kind === 'bunny') {
            triggerWildlifeFlee(actor);
            return;
          }
          actor.extraBounce = 1.0;
          triggerActorSoundNow(actor, true);
        },
        onHitSceneObject: (hitObj) => {
          const hitElf = findActorInMap(hitObj, elfGroupToActor);
          if (hitElf) {
            triggerElfSnowballReaction(hitElf);
            return;
          }
          const hitOwl = findActorInMap(hitObj, owlGroupToActor);
          if (hitOwl) {
            triggerOwlRelocateFlight(hitOwl);
            return;
          }
          const hitDeer = findActorInMap(hitObj, reindeerGroupToActor);
          if (hitDeer) {
            triggerReindeerGallop(hitDeer);
            return;
          }
          const hitFox = findActorInMap(hitObj, foxGroupToActor);
          if (hitFox) {
            triggerWildlifeFlee(hitFox);
            return;
          }
          const hitBunny = findActorInMap(hitObj, bunnyGroupToActor);
          if (hitBunny) {
            triggerWildlifeFlee(hitBunny);
          }
        },
      });

      const initialFp = cameraModeRef.current === 'firstPerson';
      firstPerson.setActive(initialFp);
      if (initialFp) {
        firstPerson.resetPose();
      } else {
        camera.position.set(...OUTSIDE_CAMERA_VIEW.pos);
        controls.target.set(...OUTSIDE_CAMERA_VIEW.target);
        controls.minDistance = 45.0;
        controls.maxDistance = 152.0;
        controls.maxPolarAngle = Math.PI * 0.72;
        controls.update();
      }
      controls.enabled = !initialFp && !uiBlockedRef.current;

      const onPointerDown = (e: PointerEvent) => {
        roletaAudio.unlock();
        if (uiBlockedRef.current || domeTransition.active) return;
        if (isScreenRevealOpen()) {
          if (firstPerson.isActive()) {
            if (e.button === 0 && e.pointerType !== 'touch') {
              const isLocked = document.pointerLockElement === renderer.domElement;
              if (!isLocked) {
                try {
                  const lockPromise = renderer.domElement.requestPointerLock?.() as unknown as
                    | Promise<void>
                    | undefined;
                  if (lockPromise && typeof lockPromise.catch === 'function') {
                    lockPromise.catch(() => {});
                  }
                } catch {
                  // Ignore pointer lock rejection in sandboxed iframes
                }
              }
              revealPointerDown = { x: e.clientX, y: e.clientY };
              return;
            }
            isDraggingLook = true;
            lastDragPos = { x: e.clientX, y: e.clientY };
            if (e.pointerType === 'touch') {
              revealPointerDown = { x: e.clientX, y: e.clientY };
            }
            return;
          }
          revealPointerDown = { x: e.clientX, y: e.clientY };
          return;
        }

        if (firstPerson.isActive()) {
          renderer.domElement.focus?.();

          // Mouse on Desktop: requires first click to capture pointer lock
          if (e.pointerType !== 'touch') {
            const isLocked = document.pointerLockElement === renderer.domElement;
            if (!isLocked) {
              // FIRST CLICK: request pointer lock and take control (no throw)
              try {
                const lockPromise = renderer.domElement.requestPointerLock?.() as unknown as
                  | Promise<void>
                  | undefined;
                if (lockPromise && typeof lockPromise.catch === 'function') {
                  lockPromise.catch(() => {});
                }
              } catch {
                // Ignore pointer lock rejection in sandboxed iframes
              }
              return;
            }

            // Pointer IS locked: left click fires a snowball!
            if (e.button === 0) {
              firstPerson.triggerThrow(0, 0);
            }
            return;
          }

          // Touch on Mobile: drag to look around
          if (lookPointerId === null) {
            lookPointerId = e.pointerId;
            isDraggingLook = true;
            lastDragPos = { x: e.clientX, y: e.clientY };
          }
          return;
        }

        isPointerDown = true;
        pointerDown = { x: e.clientX, y: e.clientY };

        if (cameraModeRef.current === 'outside' && (e.button === 2 || e.shiftKey)) {
          isDragShaking = true;
          dragShakeLastPos = { x: e.clientX, y: e.clientY };
          controls.enabled = false;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          pointerNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        }
        if (uiBlockedRef.current || domeTransition.active) {
          renderer.domElement.style.cursor = domeTransition.active ? 'default' : '';
          isDraggingLook = false;
          isDragShaking = false;
          return;
        }

        if (firstPerson.isActive()) {
          const isLocked = document.pointerLockElement === renderer.domElement;
          const sens = lookSensitivityRef.current;
          if (isLocked) {
            firstPerson.applyLookDelta(e.movementX * sens, e.movementY * sens);
            renderer.domElement.style.cursor = isScreenRevealOpen() ? 'pointer' : 'crosshair';
          } else if (
            e.pointerType === 'touch' &&
            isDraggingLook &&
            (lookPointerId === null || e.pointerId === lookPointerId)
          ) {
            const dx = e.clientX - lastDragPos.x;
            const dy = e.clientY - lastDragPos.y;
            lastDragPos = { x: e.clientX, y: e.clientY };
            firstPerson.applyLookDelta(dx * 1.65 * sens, dy * 1.65 * sens);
            renderer.domElement.style.cursor = 'default';
          } else {
            // Unlocked desktop mouse: DO NOT rotate screen; keep standard cursor
            renderer.domElement.style.cursor = isScreenRevealOpen() ? 'pointer' : 'default';
          }
          return;
        }

        if (isDragShaking && cameraModeRef.current === 'outside') {
          const dx = e.clientX - dragShakeLastPos.x;
          const dy = e.clientY - dragShakeLastPos.y;
          dragShakeLastPos = { x: e.clientX, y: e.clientY };
          manualTiltZ = THREE.MathUtils.clamp(manualTiltZ - dx * 0.0024, -0.24, 0.24);
          manualTiltX = THREE.MathUtils.clamp(manualTiltX + dy * 0.0018, -0.18, 0.18);
          manualBounceY = THREE.MathUtils.clamp(manualBounceY - dy * 0.025, -1.6, 2.8);
          const speed = Math.hypot(dx, dy);
          if (speed > 2.5) {
            triggerGlobeShake(Math.min(0.45, speed * 0.012));
          }
          renderer.domElement.style.cursor = 'grabbing';
          return;
        }

        if (isScreenRevealOpen()) {
          renderer.domElement.style.cursor = 'pointer';
          isDraggingLook = false;
          lookPointerId = null;
          return;
        }

        if (isPointerDown || e.pointerType === 'touch') return;
        const now = performance.now();
        if (now - lastHoverCheck < 110) return;
        lastHoverCheck = now;

        _pointer.set(pointerNdcX, pointerNdcY);
        _raycaster.setFromCamera(_pointer, camera);

        if (cameraModeRef.current === 'outside') {
          const wheelHits = _raycaster.intersectObjects(outsideWheelTargets, true);
          if (wheelHits.length > 0) {
            renderer.domElement.style.cursor = 'pointer';
            return;
          }
          const globeHits = _raycaster.intersectObject(snowGlobe.group, true);
          renderer.domElement.style.cursor = globeHits.length > 0 ? 'pointer' : 'grab';
          return;
        }

        const hits = _raycaster.intersectObjects(interactiveTargets, true);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : '';
      };

      const onPointerUp = (e: PointerEvent) => {
        if (isScreenRevealOpen()) {
          isDraggingLook = false;
          lookPointerId = null;
          isPointerDown = false;
          if (!uiBlockedRef.current && revealPointerDown && (e.button === 0 || e.pointerType === 'touch')) {
            const dx = e.clientX - revealPointerDown.x;
            const dy = e.clientY - revealPointerDown.y;
            revealPointerDown = null;
            if (dx * dx + dy * dy <= 100) {
              onDismissRevealRef.current?.();
            }
          } else {
            revealPointerDown = null;
          }
          return;
        }
        if (firstPerson.isActive()) {
          if (lookPointerId === null || e.pointerId === lookPointerId) {
            isDraggingLook = false;
            lookPointerId = null;
          }
          return;
        }
        if (isDragShaking) {
          isDragShaking = false;
          isPointerDown = false;
          controls.enabled = !uiBlockedRef.current;
          return;
        }
        isPointerDown = false;
        if (uiBlockedRef.current || domeTransition.active) return;
        const dx = e.clientX - pointerDown.x;
        const dy = e.clientY - pointerDown.y;
        if (dx * dx + dy * dy > 25) return;

        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointer, camera);

        if (cameraModeRef.current === 'outside') {
          const wheelHits = _raycaster.intersectObjects(outsideWheelTargets, true);
          if (wheelHits.length > 0) {
            onHubClickRef.current?.();
            actionsRef.current?.spin();
            return;
          }
          const globeHits = _raycaster.intersectObject(snowGlobe.group, true);
          if (globeHits.length > 0) {
            triggerGlobeShake(1.05);
          }
          return;
        }

        const hits = _raycaster.intersectObjects(interactiveTargets, true);
        if (hits.length > 0) {
          const hitObj = hits[0].object;
          if (hitObj === wheelRig.hubMesh || hitObj.parent === wheelRig.hubMesh) {
            onHubClickRef.current?.();
            actionsRef.current?.spin();
            return;
          }
          if (isScreenRevealOpen()) return;

          const hitDeer = findActorInMap(hitObj, reindeerGroupToActor);
          if (hitDeer) {
            // Clicking a reindeer makes it perk up & trot to its next scenic spot
            triggerActorSoundNow(hitDeer, true);
            if (hitDeer.wanderWaypoints && hitDeer.wanderWaypoints.length > 1) {
              hitDeer.wanderState = 'walk';
              hitDeer.wanderIndex = ((hitDeer.wanderIndex ?? 0) + 1) % hitDeer.wanderWaypoints.length;
              hitDeer.wanderTimer = 4.5;
              hitDeer.extraBounce = 1.0;
            }
            return;
          }

          const hitOwl = findActorInMap(hitObj, owlGroupToActor);
          if (hitOwl) {
            triggerOwlRelocateFlight(hitOwl);
            return;
          }

          const hitElf = findActorInMap(hitObj, elfGroupToActor);
          if (hitElf) {
            triggerElfSnowballReaction(hitElf);
          }
          actionsRef.current?.spin();
        }
      };

      const onContextMenu = (e: MouseEvent) => {
        if (firstPerson.isActive() || cameraModeRef.current === 'outside') {
          e.preventDefault();
        }
      };

      const onPointerLockChange = () => {
        const locked = document.pointerLockElement === renderer.domElement;
        onPointerLockChangeRef.current?.(locked);
      };

      const onKeyDown = (e: KeyboardEvent) => {
        roletaAudio.unlock();
        if (uiBlockedRef.current) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.code === 'Space' && firstPerson.isActive()) {
          e.preventDefault();
        }
        firstPerson.setKey(e.code, true);
      };

      const onPointerLockError = () => {
        // Pointer lock blocked or unavailable in iframe sandbox; fallback to drag-look
      };

      const onKeyUp = (e: KeyboardEvent) => {
        firstPerson.setKey(e.code, false);
      };

      const onWindowBlur = () => {
        firstPerson.clearKeys();
        isDraggingLook = false;
        lookPointerId = null;
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      renderer.domElement.addEventListener('contextmenu', onContextMenu);
      document.addEventListener('pointerlockchange', onPointerLockChange);
      document.addEventListener('pointerlockerror', onPointerLockError);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onWindowBlur);

      const resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0) return;
        baseCameraFov = computeResponsiveFov(w, h);
        camera.fov = domeTransition.active ? camera.fov : baseCameraFov;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        const modeNow = isSoftwareGl ? 'medium' : qualityModeRef.current;
        const nextPr = modeNow === 'medium' ? 1.0 : highPixelRatio;
        renderer.setPixelRatio(nextPr);
        auroraSky.setPixelRatio(nextPr);
      });
      resizeObserver.observe(container);

      function afterDraw(cb: () => void) {
        if (disposed || contextLost) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || gl.isContextLost() || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed || contextLost || gl.isContextLost()) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const WINDUP_DURATION = 0.24;

      const dampAngle = (current: number, target: number, lambda: number, dt: number): number => {
        let diff = target - current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return current + diff * (1 - Math.exp(-lambda * dt));
      };

      // Zero-GC steering + tree/prop/peer avoidance for village elves
      const stepElfMover = (
        actor: AnimatedActor,
        targetX: number,
        targetZ: number,
        moveSpeed: number,
        turnRate: number,
        dt: number
      ): { dist: number; yaw: number } => {
        const ax = actor.group.position.x;
        const az = actor.group.position.z;
        const dx = targetX - ax;
        const dz = targetZ - az;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.001 && moveSpeed > 0.001) {
          let dirX = dx / dist;
          let dirZ = dz / dist;

          for (let t = 0; t < treeColliders.length; t++) {
            const tr = treeColliders[t];
            const ox = tr.x - ax;
            const oz = tr.z - az;
            if (ox * ox + oz * oz > 9.0) continue;
            const proj = ox * dirX + oz * dirZ;
            if (proj < -0.2 || proj > 2.8) continue;
            const perp = ox * -dirZ + oz * dirX;
            const safeR = tr.r + 0.72;
            if (Math.abs(perp) < safeR) {
              const side = perp >= 0 ? -1 : 1;
              const weight = (1 - Math.max(0, proj) / 2.8) * (safeR - Math.abs(perp)) * 1.4;
              dirX += -dirZ * side * weight;
              dirZ += dirX * side * weight;
            }
          }

          for (let o = 0; o < extraObstacles.length; o++) {
            const ob = extraObstacles[o];
            const ox = ob.x - ax;
            const oz = ob.z - az;
            if (ox * ox + oz * oz > 7.8) continue;
            const proj = ox * dirX + oz * dirZ;
            if (proj < -0.2 || proj > 2.4) continue;
            const perp = ox * -dirZ + oz * dirX;
            const safeR = ob.r + 0.62;
            if (Math.abs(perp) < safeR) {
              const side = perp >= 0 ? -1 : 1;
              const weight = (1 - Math.max(0, proj) / 2.4) * (safeR - Math.abs(perp)) * 1.5;
              dirX += -dirZ * side * weight;
              dirZ += dirX * side * weight;
            }
          }

          // Steer smoothly around the Roleta pedestal & gifts
          const hubProj = -ax * dirX + -az * dirZ;
          if (hubProj > -0.4 && Math.hypot(ax, az) < 6.8) {
            const hubPerp = -ax * -dirZ + -az * dirX;
            if (Math.abs(hubPerp) < 4.6) {
              const side = hubPerp >= 0 ? -1 : 1;
              dirX += -dirZ * side * 1.35;
              dirZ += dirX * side * 1.35;
            }
          }

          // Soft social spacing around other elves
          for (let e = 0; e < elfActors.length; e++) {
            const other = elfActors[e];
            if (other === actor) continue;
            const ex = other.group.position.x - ax;
            const ez = other.group.position.z - az;
            const dSq = ex * ex + ez * ez;
            if (dSq > 3.6 || dSq < 0.0001) continue;
            const proj = ex * dirX + ez * dirZ;
            if (proj > -0.1 && proj < 1.8) {
              const perp = ex * -dirZ + ez * dirX;
              if (Math.abs(perp) < 0.92) {
                const side = perp >= 0 ? -1 : 1;
                dirX += -dirZ * side * 0.95;
                dirZ += dirX * side * 0.95;
              }
            }
          }

          const desiredYaw = Math.atan2(dirX, dirZ);
          actor.group.rotation.y = dampAngle(actor.group.rotation.y, desiredYaw, turnRate, dt);

          const step = Math.min(dist, moveSpeed * dt);
          let nx = ax + Math.sin(actor.group.rotation.y) * step;
          let nz = az + Math.cos(actor.group.rotation.y) * step;

          // Hard push-out from trees, solid village props, hub, cabin walls, reindeer, and peers
          for (let t = 0; t < treeColliders.length; t++) {
            const tr = treeColliders[t];
            const tdx = nx - tr.x;
            const tdz = nz - tr.z;
            const tdist = Math.hypot(tdx, tdz);
            const minD = tr.r + 0.36;
            if (tdist < minD && tdist > 0.0001) {
              const push = minD / tdist;
              nx = tr.x + tdx * push;
              nz = tr.z + tdz * push;
            }
          }
          for (let o = 0; o < extraObstacles.length; o++) {
            const ob = extraObstacles[o];
            const odx = nx - ob.x;
            const odz = nz - ob.z;
            const odist = Math.hypot(odx, odz);
            const minD = ob.r + 0.34;
            if (odist < minD && odist > 0.0001) {
              const push = minD / odist;
              nx = ob.x + odx * push;
              nz = ob.z + odz * push;
            }
          }
          for (let r = 0; r < reindeerActors.length; r++) {
            const deer = reindeerActors[r];
            const rdx = nx - deer.group.position.x;
            const rdz = nz - deer.group.position.z;
            const rdist = Math.hypot(rdx, rdz);
            if (rdist < 0.92 && rdist > 0.0001) {
              const push = 0.92 / rdist;
              nx = deer.group.position.x + rdx * push;
              nz = deer.group.position.z + rdz * push;
            }
          }
          for (let e = 0; e < elfActors.length; e++) {
            const other = elfActors[e];
            if (other === actor || other.elfRole === 'stump' || other.elfRole === 'drum') continue;
            const edx = nx - other.group.position.x;
            const edz = nz - other.group.position.z;
            const edist = Math.hypot(edx, edz);
            if (edist < 0.78 && edist > 0.0001) {
              const push = 0.78 / edist;
              nx = other.group.position.x + edx * push;
              nz = other.group.position.z + edz * push;
            }
          }

          // Village house timber walls & porch clearance (allowing elves right up to the front yard)
          for (let h = 0; h < villageHouses.length; h++) {
            const house = villageHouses[h];
            const relX = nx - house.x;
            const relZ = nz - house.z;
            const cabLocX = relX * house.cos - relZ * house.sin;
            const cabLocZ = relX * house.sin + relZ * house.cos;
            if (Math.abs(cabLocX) < 3.05 && cabLocZ > -2.35 && cabLocZ < 2.65) {
              const pushZ = 2.65;
              nx = house.x + cabLocX * house.cos + pushZ * house.sin;
              nz = house.z - cabLocX * house.sin + pushZ * house.cos;
            }
          }

          const pdist = Math.hypot(nx, nz);
          if (pdist < 4.9 && pdist > 0.0001) {
            const push = 4.9 / pdist;
            nx *= push;
            nz *= push;
          } else if (pdist > 28.0) {
            const pull = 28.0 / pdist;
            nx *= pull;
            nz *= pull;
          }

          actor.group.position.x = nx;
          actor.group.position.z = nz;
          actor.baseY = groundHeightAt(nx, nz);
        }

        return { dist, yaw: actor.group.rotation.y };
      };

      // Zero-GC steering + tree/prop avoidance for woodland foxes & bunnies
      const stepWoodlandMover = (
        actor: AnimatedActor,
        targetX: number,
        targetZ: number,
        moveSpeed: number,
        turnRate: number,
        dt: number
      ): { dist: number; yaw: number } => {
        const ax = actor.group.position.x;
        const az = actor.group.position.z;
        const dx = targetX - ax;
        const dz = targetZ - az;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.001 && moveSpeed > 0.001) {
          let dirX = dx / dist;
          let dirZ = dz / dist;

          // Predictive tree-weaving steering across nearby pine trunks
          for (let t = 0; t < treeColliders.length; t++) {
            const tr = treeColliders[t];
            const ox = tr.x - ax;
            const oz = tr.z - az;
            const dSq = ox * ox + oz * oz;
            if (dSq > 14.4) continue; // > 3.8m
            const proj = ox * dirX + oz * dirZ;
            if (proj < -0.25 || proj > 3.5) continue;
            const perp = ox * -dirZ + oz * dirX;
            const safeR = tr.r + 1.05;
            if (Math.abs(perp) < safeR) {
              const side = perp >= 0 ? -1 : 1;
              const weight = ((1 - Math.max(0, proj) / 3.5) * (safeR - Math.abs(perp))) * 1.45;
              dirX += -dirZ * side * weight;
              dirZ += dirX * side * weight;
            }
          }

          // Gently steer around Central Wheel Plaza (0,0) & Workshop Cabin
          const plazaProj = -ax * dirX + -az * dirZ;
          if (plazaProj > -1.0 && Math.hypot(ax, az) < 11.8) {
            const plazaPerp = -ax * -dirZ + -az * dirX;
            if (Math.abs(plazaPerp) < 8.8) {
              const side = plazaPerp >= 0 ? -1 : 1;
              dirX += -dirZ * side * 1.35;
              dirZ += dirX * side * 1.35;
            }
          }
          for (let h = 0; h < villageHouses.length; h++) {
            const house = villageHouses[h];
            const cOx = house.x - ax;
            const cOz = house.z - az;
            if (cOx * cOx + cOz * cOz < 49) {
              const cProj = cOx * dirX + cOz * dirZ;
              if (cProj > -0.5) {
                const cPerp = cOx * -dirZ + cOz * dirX;
                if (Math.abs(cPerp) < 4.5) {
                  const side = cPerp >= 0 ? -1 : 1;
                  dirX += -dirZ * side * 1.3;
                  dirZ += dirX * side * 1.3;
                }
              }
            }
          }

          const desiredYaw = Math.atan2(dirX, dirZ);
          let yawDiff = desiredYaw - actor.group.rotation.y;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          actor.group.rotation.y += yawDiff * (1 - Math.exp(-turnRate * dt));

          const step = Math.min(dist, moveSpeed * dt);
          let nx = ax + Math.sin(actor.group.rotation.y) * step;
          let nz = az + Math.cos(actor.group.rotation.y) * step;

          // Hard collision push-out from pine trees, village props, cabin, and central plaza
          for (let t = 0; t < treeColliders.length; t++) {
            const tr = treeColliders[t];
            const tdx = nx - tr.x;
            const tdz = nz - tr.z;
            const tdist = Math.hypot(tdx, tdz);
            const minD = tr.r + 0.42;
            if (tdist < minD && tdist > 0.0001) {
              const push = minD / tdist;
              nx = tr.x + tdx * push;
              nz = tr.z + tdz * push;
            }
          }
          for (let o = 0; o < extraObstacles.length; o++) {
            const ob = extraObstacles[o];
            const odx = nx - ob.x;
            const odz = nz - ob.z;
            const odist = Math.hypot(odx, odz);
            const minD = ob.r + 0.36;
            if (odist < minD && odist > 0.0001) {
              const push = minD / odist;
              nx = ob.x + odx * push;
              nz = ob.z + odz * push;
            }
          }
          for (let h = 0; h < villageHouses.length; h++) {
            const house = villageHouses[h];
            const cdx = nx - house.x;
            const cdz = nz - house.z;
            const cdist = Math.hypot(cdx, cdz);
            if (cdist < 3.65 && cdist > 0.0001) {
              const push = 3.65 / cdist;
              nx = house.x + cdx * push;
              nz = house.z + cdz * push;
            }
          }
          const pdist = Math.hypot(nx, nz);
          if (pdist < 8.4 && pdist > 0.0001) {
            const push = 8.4 / pdist;
            nx *= push;
            nz *= push;
          } else if (pdist > 38.5) {
            const pull = 38.5 / pdist;
            nx *= pull;
            nz *= pull;
          }

          const gy = groundHeightAt(nx, nz);
          actor.group.position.x = nx;
          actor.group.position.z = nz;
          actor.baseY = gy;
        }

        return { dist, yaw: actor.group.rotation.y };
      };

      function tick() {
        if (disposed || contextLost) return;

        const now = performance.now();
        const isLowMode = qualityModeRef.current !== 'high' || isSoftwareGl;
        if (uiBlockedRef.current) {
          frameCount++;
          keyLight.shadow.autoUpdate = false;
          if (frameCount % 2 === 1 && !domeTransition.active) {
            lastTime = now;
            if (isSoftwareGl) afterDraw(tick);
            else frameId = requestAnimationFrame(tick);
            return;
          }
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        totalElapsed += dt;

        // Smoothly adapt wheel scale between inside village (1.0x) and outside snow globe view (5.85x)
        if (!domeTransition.active) {
          const targetWheelScale =
            cameraModeRef.current === 'outside' ? OUTSIDE_WHEEL_SCALE : INSIDE_WHEEL_SCALE;
          if (Math.abs(currentWheelScale - targetWheelScale) > 0.001) {
            currentWheelScale = THREE.MathUtils.damp(currentWheelScale, targetWheelScale, 6.0, dt);
            wheelRig.setScale(currentWheelScale);
          }
          const targetOutVisual = cameraModeRef.current === 'outside' ? 1 : 0;
          outsideVisualBlend = THREE.MathUtils.damp(outsideVisualBlend, targetOutVisual, 6.0, dt);
        }

        // 1. Elf-cranked windup -> wheel spin integration & peg-clapper spring collision
        if (spinPhase === 'windup') {
          spinWindupTime += dt;
          const p = Math.min(1, spinWindupTime / WINDUP_DURATION);
          // Subtle anticipatory rock-back on the rim before the elf heaves it upward
          const rockBack = Math.sin(p * Math.PI) * 0.055;
          wheelRig.wheelDiscGroup.rotation.z = wheelAngle - rockBack;

          if (spinWindupTime >= WINDUP_DURATION) {
            spinPhase = 'spinning';
            spinFollowThrough = 0.42;
            wheelVel = 15.5 + Math.random() * 6.5;
            lastSectorIndex = getCurrentSliceIndex(wheelAngle, slicesRef.current.length);
            roletaAudio.playPegTick(0.65);
          }
        } else if (spinPhase === 'spinning') {
          wheelAngle += wheelVel * dt;
          wheelVel *= Math.exp(-0.92 * dt);
          wheelRig.wheelDiscGroup.rotation.z = wheelAngle;

          const sector = getCurrentSliceIndex(wheelAngle, slicesRef.current.length);
          if (sector !== lastSectorIndex) {
            lastSectorIndex = sector;
            clapperVel = -Math.min(18, 6 + wheelVel * 0.9);
            roletaAudio.playPegTick(Math.min(1, wheelVel / 14));
          }

          if (wheelVel < 0.08) {
            wheelVel = 0;
            spinPhase = 'idle';
            celebrateTimer = 3.2;
            const winIdx = getCurrentSliceIndex(wheelAngle, slicesRef.current.length);
            const winner = slicesRef.current[winIdx];
            roletaAudio.playWinChime();
            if (winner) onSpinCompleteRef.current(winner);
          }
        }

        if (spinFollowThrough > 0) {
          spinFollowThrough = Math.max(0, spinFollowThrough - dt);
        }
        if (celebrateTimer > 0) {
          celebrateTimer = Math.max(0, celebrateTimer - dt);
        }

        const springForce = -260 * clapperAngle - 18 * clapperVel;
        clapperVel += springForce * dt;
        clapperAngle = THREE.MathUtils.clamp(clapperAngle + clapperVel * dt, -0.62, 0.35);
        wheelRig.clapperPivot.rotation.z = clapperAngle;

        // 2. Aurora borealis sky flow & marquee bulbs twinkle / chase
        auroraSky.update(totalElapsed);
        wheelRig.updateMarquee(totalElapsed, spinPhase === 'spinning');

        // Christmas tree pisca-pisca sparkling twinkle lights & festive bauble pulse
        if (!isLowMode || frameCount % 3 === 0) {
          const t = totalElapsed;
          // Channel 0 (Ruby Red): rhythmic vibrant flash
          treePiscaMats[0].emissiveIntensity =
            3.2 + 3.6 * Math.pow(Math.max(0.0, Math.sin(t * 5.4 + 0.0)), 2.2);
          // Channel 1 (Emerald Green): alternating lush festive wave
          treePiscaMats[1].emissiveIntensity =
            3.0 + 3.2 * Math.pow(Math.max(0.0, Math.sin(t * 4.8 + 1.4)), 2.0);
          // Channel 2 (Golden Amber): bright fast star shimmer
          treePiscaMats[2].emissiveIntensity =
            3.6 + 4.0 * Math.pow(Math.max(0.0, Math.sin(t * 6.4 + 2.8)), 1.8);
          // Channel 3 (Ice Blue): crisp winter pulse
          treePiscaMats[3].emissiveIntensity =
            3.2 + 3.4 * Math.pow(Math.max(0.0, Math.sin(t * 5.2 + 4.1)), 2.2);
          // Channel 4 (Neon Magenta): lively energetic twinkle
          treePiscaMats[4].emissiveIntensity =
            3.0 + 3.2 * Math.pow(Math.max(0.0, Math.sin(t * 5.8 + 5.3)), 2.0);

          treeStarMat.emissiveIntensity = 4.2 + 2.2 * Math.sin(t * 4.5);
          for (let b = 0; b < treeBaubleMats.length; b++) {
            treeBaubleMats[b].emissiveIntensity =
              3.0 + 2.2 * Math.sin(t * 3.4 + b * 2.1);
          }
        }

        // 3. Expressive character animations (organic elf strolls, social interactions, wheel-crank & cheering)
        const isCheering = spinPhase === 'spinning' || celebrateTimer > 0;
        const isCelebrating = celebrateTimer > 0;
        const isSuspense = spinPhase === 'spinning' && wheelVel < 4.8;

        // Dynamic Elf-to-Elf Social Encounter Detection
        for (let i = 0; i < elfActors.length; i++) {
          const actor = elfActors[i];
          actor.elfInteractCooldown = Math.max(0, (actor.elfInteractCooldown ?? 0) - dt);
          if (
            isCheering ||
            (actor.elfRole === 'spinner' && spinPhase === 'windup') ||
            (actor.elfHitTimer ?? 0) > 0
          ) {
            actor.elfInteractTimer = 0;
            actor.elfInteractPartner = null;
            continue;
          }
          if ((actor.elfInteractTimer ?? 0) > 0) {
            actor.elfInteractTimer = Math.max(0, (actor.elfInteractTimer ?? 0) - dt);
            if ((actor.elfInteractTimer ?? 0) <= 0) {
              actor.elfInteractPartner = null;
              actor.elfInteractCooldown = 8.5 + Math.random() * 5.5;
              if (actor.wanderWaypoints && actor.wanderWaypoints.length > 1) {
                actor.wanderState = Math.random() < 0.72 ? 'walk' : 'idle';
                actor.wanderTimer = 3.6 + Math.random() * 4.0;
              }
            }
            continue;
          }
          if (
            !actor.wanderWaypoints ||
            actor.wanderWaypoints.length < 2 ||
            (actor.elfInteractCooldown ?? 0) > 0
          ) {
            continue;
          }
          for (let j = 0; j < elfActors.length; j++) {
            const other = elfActors[j];
            if (other === actor) continue;
            if (
              (other.elfInteractTimer ?? 0) > 0 ||
              (other.elfInteractCooldown ?? 0) > 0 ||
              (other.elfHitTimer ?? 0) > 0
            ) {
              continue;
            }
            if (other.elfRole === 'spinner' && spinPhase === 'windup') continue;

            const dx = other.group.position.x - actor.group.position.x;
            const dz = other.group.position.z - actor.group.position.z;
            const dSq = dx * dx + dz * dz;
            const triggerR = other.elfRole === 'stump' || other.elfRole === 'drum' ? 2.25 : 2.05;
            if (dSq > 0.65 * 0.65 && dSq < triggerR * triggerR) {
              const dur = 4.4 + Math.random() * 2.4;
              const roll = Math.random();
              const style: AnimatedActor['elfInteractStyle'] =
                other.elfRole === 'stump' || other.elfRole === 'drum'
                  ? roll < 0.48
                    ? 'wave'
                    : 'chat'
                  : roll < 0.45
                    ? 'chat'
                    : roll < 0.74
                      ? 'laugh'
                      : roll < 0.9
                        ? 'wave'
                        : 'highfive';
              actor.elfInteractPartner = other;
              other.elfInteractPartner = actor;
              actor.elfInteractTimer = dur;
              other.elfInteractTimer = dur;
              actor.elfInteractStyle = style;
              other.elfInteractStyle = style;
              actor.scenePairSeed = totalElapsed;
              other.scenePairSeed = totalElapsed;
              actor.wanderState = 'idle';
              if (other.wanderWaypoints) other.wanderState = 'idle';
              triggerActorSoundNow(actor, false, style === 'laugh' || style === 'highfive');
              break;
            }
          }
        }

        for (let i = 0; i < animatedActors.length; i++) {
          const actor = animatedActors[i];
          const t = totalElapsed * 2.1 + actor.phase;

          if (actor.kind === 'elf') {
            const baseRotY = actor.baseRotY ?? actor.group.rotation.y;
            const targetCheer = isCheering ? 1 : 0;
            actor.cheerWeight = THREE.MathUtils.damp(actor.cheerWeight ?? 0, targetCheer, 7.5, dt);
            const cw = actor.cheerWeight;

            if ((actor.extraBounce ?? 0) > 0) {
              actor.extraBounce = Math.max(0, (actor.extraBounce ?? 0) - dt * 2.2);
            }
            if ((actor.elfHitTimer ?? 0) > 0) {
              actor.elfHitTimer = Math.max(0, (actor.elfHitTimer ?? 0) - dt);
            }
            const isHitReacting = (actor.elfHitTimer ?? 0) > 0;
            const pokeEnv = isHitReacting ? 0 : actor.extraBounce ?? 0;
            const pokeHop = Math.sin(pokeEnv * Math.PI) * 0.16;

            const isDrumElf = actor.elfRole === 'drum';
            const isFireElf = actor.elfRole === 'fire';
            const isSpinner = actor.elfRole === 'spinner';
            const isPerched = actor.elfRole === 'stump' || isDrumElf;
            const p = actor.phase;

            // --- Autonomous Wandering & Peer Facing ---
            const partner = (actor.elfInteractTimer ?? 0) > 0 ? actor.elfInteractPartner ?? null : null;
            const isInteracting = partner !== null;
            let isActuallyWalking = false;

            if (
              actor.wanderWaypoints &&
              actor.wanderWaypoints.length > 1 &&
              !isCheering &&
              !(isSpinner && spinPhase === 'windup') &&
              !isInteracting &&
              !isHitReacting
            ) {
              actor.wanderTimer = (actor.wanderTimer ?? 2.5) - dt;
              if ((actor.wanderTimer ?? 0) <= 0) {
                if (actor.wanderState === 'walk') {
                  actor.wanderState = 'idle';
                  actor.wanderTimer = 2.6 + Math.random() * 3.8;
                } else {
                  actor.wanderState = 'walk';
                  actor.wanderTimer = 4.8 + Math.random() * 5.2;
                  const len = actor.wanderWaypoints.length;
                  actor.wanderIndex = ((actor.wanderIndex ?? 0) + 1 + (Math.random() < 0.35 && len > 2 ? 1 : 0)) % len;
                }
              }

              if (actor.wanderState === 'walk') {
                const [tx, tz] = actor.wanderWaypoints[actor.wanderIndex ?? 0];
                const cruiseSpeed = isSpinner ? 0.92 : isFireElf ? 0.96 : 1.18 + (p % 0.18);
                actor.walkSpeed = THREE.MathUtils.damp(actor.walkSpeed ?? 0, cruiseSpeed, 5.5, dt);
                const moved = stepElfMover(actor, tx, tz, actor.walkSpeed, 5.4, dt);
                isActuallyWalking = actor.walkSpeed > 0.15;
                if (moved.dist < 0.42) {
                  actor.wanderState = 'idle';
                  actor.wanderTimer = 2.4 + Math.random() * 3.4;
                }
              } else {
                actor.walkSpeed = THREE.MathUtils.damp(actor.walkSpeed ?? 0, 0, 7.5, dt);
              }
            } else {
              actor.walkSpeed = THREE.MathUtils.damp(actor.walkSpeed ?? 0, 0, 9.0, dt);
            }

            const moveTarget = isActuallyWalking && !isCheering && !isHitReacting ? 1 : 0;
            actor.elfMoveBlend = THREE.MathUtils.damp(actor.elfMoveBlend ?? 0, moveTarget, 8.2, dt);
            const mb = actor.elfMoveBlend;
            if (mb > 0.01) {
              actor.gaitPhase = (actor.gaitPhase ?? 0) + Math.max(0.45, actor.walkSpeed ?? 0.9) * dt * 4.2;
            }
            const gp = actor.gaitPhase ?? 0;

            // --- A. Organic Multi-Harmonic Idle + Rich Social Interaction Gestures ---
            const breath = Math.sin(totalElapsed * 1.65 + p) + Math.sin(totalElapsed * 0.82 + p * 1.4) * 0.28;
            const weightShift = Math.tanh(
              (Math.sin(totalElapsed * 0.44 + p * 1.3) + Math.sin(totalElapsed * 0.27 + p * 2.1) * 0.65) * 1.4
            );
            const glanceNoise =
              Math.sin(totalElapsed * 0.52 + p * 1.3) * 0.62 +
              Math.sin(totalElapsed * 0.87 + p * 2.7) * 0.38;

            const interactStyle = actor.elfInteractStyle ?? 'chat';
            const pairSeed = actor.scenePairSeed ?? 0;
            const isPrimaryTalker = isInteracting
              ? (actor.elfInteractPartner?.phase ?? 0) > actor.phase
              : actor.elfSceneRole === 'converseA' || actor.elfSceneRole === 'fireStory';
            const talkWave = Math.sin(totalElapsed * 1.15 + pairSeed);
            const speakWeight = isInteracting
              ? isPrimaryTalker
                ? THREE.MathUtils.smoothstep(talkWave, -0.15, 0.35)
                : THREE.MathUtils.smoothstep(-talkWave, -0.15, 0.35)
              : isFireElf
                ? THREE.MathUtils.smoothstep(talkWave, -0.18, 0.32)
                : 0;
            const listenWeight = isInteracting || isFireElf ? 1 - speakWeight : 0;

            const pokeCrouch = pokeEnv > 0.65 ? (pokeEnv - 0.65) * 0.9 : 0;
            let idleLeftHipX = Math.max(0, weightShift) * -0.14 - pokeCrouch * 0.32;
            let idleLeftKneeX = Math.max(0, weightShift) * 0.28 + pokeCrouch * 0.64;
            let idleLeftFootX = -(idleLeftHipX + idleLeftKneeX);
            let idleRightHipX = Math.max(0, -weightShift) * -0.14 - pokeCrouch * 0.32;
            let idleRightKneeX = Math.max(0, -weightShift) * 0.28 + pokeCrouch * 0.64;
            let idleRightFootX = -(idleRightHipX + idleRightKneeX);

            const tapTrigger = Math.pow(Math.max(0, Math.sin(totalElapsed * 0.62 + p * 1.9)), 8);
            const toeTap = tapTrigger * Math.max(0, Math.sin(totalElapsed * 10.5 + p)) * 0.24;
            if (isDrumElf && !isInteracting) {
              const drumBeat = totalElapsed * 3.8 + p;
              const lBounce = 0.14 + Math.max(0, Math.sin(drumBeat)) * 0.22;
              const rBounce = 0.14 + Math.max(0, -Math.sin(drumBeat)) * 0.22;
              idleLeftHipX = -lBounce * 0.5;
              idleLeftKneeX = lBounce;
              idleLeftFootX = -lBounce * 0.5;
              idleRightHipX = -rBounce * 0.5;
              idleRightKneeX = rBounce;
              idleRightFootX = -rBounce * 0.5;
            } else if (weightShift > 0.35) {
              idleLeftFootX -= toeTap;
            } else if (weightShift < -0.35) {
              idleRightFootX -= toeTap;
            }

            const kneeDrop = (Math.max(idleLeftKneeX, idleRightKneeX) - 0.08) * 0.055;
            const drumBounceY = isDrumElf ? Math.abs(Math.sin(totalElapsed * 3.8 + p)) * 0.022 : 0;
            const laughBounceY =
              isInteracting && interactStyle === 'laugh'
                ? Math.abs(Math.sin(totalElapsed * 7.2 + p)) * 0.026
                : 0;
            const idleY = actor.baseY + pokeHop + drumBounceY + laughBounceY - Math.max(0, kneeDrop);

            // Facing target when idle or interacting
            let idleBodyRotY = actor.group.rotation.y;
            if (isInteracting && partner) {
              const toPartnerYaw = Math.atan2(
                partner.group.position.x - actor.group.position.x,
                partner.group.position.z - actor.group.position.z
              );
              idleBodyRotY = toPartnerYaw + weightShift * 0.04;
            } else if (isPerched) {
              idleBodyRotY = baseRotY + weightShift * 0.07;
            } else if (!actor.wanderWaypoints) {
              idleBodyRotY = baseRotY + weightShift * 0.07;
            } else if (actor.wanderState === 'idle') {
              // Subtle natural look-around sway while pausing on a stroll
              idleBodyRotY = actor.group.rotation.y + Math.sin(totalElapsed * 0.48 + p) * 0.004;
            }

            const idleTorsoY = 0.45 + breath * 0.008;
            let idleTorsoRotX = 0.025 + breath * 0.016 + pokeCrouch * 0.22;
            let idleTorsoRotY = glanceNoise * 0.11 + weightShift * 0.06;
            let idleTorsoRotZ = weightShift * 0.045;

            let idleHeadRotY = glanceNoise * 0.26;
            let idleHeadRotZ = -weightShift * 0.055 + Math.sin(totalElapsed * 0.66 + p * 0.8) * 0.06;
            let idleHeadRotX = -0.02 + Math.sin(totalElapsed * 1.1 + p) * 0.042;

            let idleLeftArmX = -0.10 + Math.cos(totalElapsed * 0.88 + p) * 0.06;
            let idleLeftArmY = 0.08 + weightShift * 0.06;
            let idleLeftArmZ = -0.30 - weightShift * 0.05;
            let idleLeftElbowX = -0.52 - breath * 0.07;
            let idleLeftElbowZ = 0.06;
            let idleLeftHandX = 0.08 + Math.cos(totalElapsed * 0.88 + p - 0.45) * 0.08;
            let idleLeftHandY = 0;
            let idleLeftHandZ = 0.06;

            let idleRightArmX = -0.10 - Math.cos(totalElapsed * 0.88 + p) * 0.06;
            let idleRightArmY = -0.08 + weightShift * 0.06;
            let idleRightArmZ = 0.30 - weightShift * 0.05;
            let idleRightElbowX = -0.52 + breath * 0.07;
            let idleRightElbowZ = -0.06;
            let idleRightHandX = 0.08 - Math.cos(totalElapsed * 0.88 + p - 0.45) * 0.08;
            let idleRightHandY = 0;
            let idleRightHandZ = -0.06;

            if (isInteracting && partner) {
              // Social interaction choreography (chatting, waving, laughing, or celebratory high-five)
              const gWave = Math.sin(totalElapsed * 3.8 + p);
              const gLag = Math.sin(totalElapsed * 3.8 + p - 0.36);
              const gWrist = Math.sin(totalElapsed * 3.8 + p - 0.68);
              const heightPitch = THREE.MathUtils.clamp(
                (actor.baseY - partner.baseY) * 0.28,
                -0.16,
                0.18
              );

              if (interactStyle === 'wave') {
                const waveT = totalElapsed * 6.4 + p;
                idleTorsoRotX = 0.02 + breath * 0.02;
                idleTorsoRotZ = Math.sin(waveT * 0.5) * 0.06;
                idleHeadRotY = Math.sin(waveT * 0.4) * 0.12;
                idleHeadRotX = -0.04 + heightPitch;
                idleHeadRotZ = 0.09;
                idleRightArmZ = 2.02 + Math.sin(waveT) * 0.18;
                idleRightArmX = -0.32;
                idleRightArmY = -0.18;
                idleRightElbowX = -0.56 - Math.sin(waveT - 0.25) * 0.28;
                idleRightHandZ = -0.25 + Math.sin(waveT - 0.5) * 0.34;
                idleLeftArmZ = -0.34;
                idleLeftElbowX = -0.68;
              } else if (interactStyle === 'laugh') {
                const chuckT = totalElapsed * 7.2 + p;
                idleTorsoRotX = -0.05 + Math.sin(chuckT) * 0.07;
                idleTorsoRotZ = Math.sin(chuckT * 0.5) * 0.07;
                idleHeadRotX = -0.08 + heightPitch + Math.sin(chuckT) * 0.08;
                idleHeadRotY = Math.sin(chuckT * 0.5) * 0.14;
                idleHeadRotZ = Math.cos(chuckT * 0.5) * 0.1;
                idleLeftArmX = -0.62 + Math.sin(chuckT) * 0.14;
                idleLeftArmY = 0.34;
                idleLeftArmZ = -0.18;
                idleLeftElbowX = -0.96 - Math.cos(chuckT) * 0.18;
                idleRightArmX = -0.62 - Math.sin(chuckT) * 0.14;
                idleRightArmY = -0.34;
                idleRightArmZ = 0.18;
                idleRightElbowX = -0.96 + Math.cos(chuckT) * 0.18;
              } else if (interactStyle === 'highfive') {
                const clapT = totalElapsed * 5.2 + pairSeed;
                const reach = Math.max(0, Math.sin(clapT));
                idleTorsoRotX = 0.06 * reach;
                idleHeadRotX = -0.04 + heightPitch;
                idleRightArmX = -0.45 - reach * 0.92;
                idleRightArmZ = 0.42 + reach * 0.78;
                idleRightElbowX = -0.65 + reach * 0.38;
                idleRightHandX = -0.12 - reach * 0.24;
                idleLeftArmX = -0.22;
                idleLeftElbowX = -0.76;
              } else {
                // Turn-taking warm conversation with nodding & expressive hands
                idleTorsoRotX = 0.03 + breath * 0.018 + speakWeight * 0.07;
                idleTorsoRotY = speakWeight * Math.sin(totalElapsed * 1.9 + p) * 0.15;
                idleTorsoRotZ = weightShift * 0.045 + speakWeight * gWave * 0.04;
                idleHeadRotY =
                  speakWeight * Math.sin(totalElapsed * 2.2 + p) * 0.16 +
                  listenWeight * Math.sin(totalElapsed * 0.85 + p) * 0.12;
                const listenNod = Math.pow(Math.max(0, Math.sin(totalElapsed * 2.6 + pairSeed)), 8) * 0.14;
                idleHeadRotX =
                  heightPitch +
                  speakWeight * Math.sin(totalElapsed * 4.0 + p) * 0.06 +
                  listenWeight * (0.02 + listenNod);
                idleHeadRotZ = listenWeight * (0.12 * Math.sin(totalElapsed * 0.7 + pairSeed)) + speakWeight * gLag * 0.06;

                idleRightArmX = -0.18 - speakWeight * (0.56 + gWave * 0.2);
                idleRightArmY = -0.12 - speakWeight * (0.16 - gWave * 0.22);
                idleRightArmZ = 0.28 + speakWeight * (0.34 + Math.max(0, gWave) * 0.22);
                idleRightElbowX = -0.58 - speakWeight * (0.4 + gLag * 0.2);
                idleRightElbowZ = -0.1 - speakWeight * 0.14;
                idleRightHandX = 0.08 - speakWeight * (0.24 + gWrist * 0.3);
                idleRightHandY = speakWeight * (-0.32 + gWrist * 0.2);

                const twoHandW = speakWeight * 0.55;
                idleLeftArmX = -0.14 - twoHandW * (0.42 - gWave * 0.16) - listenWeight * 0.12;
                idleLeftArmY = 0.14 + twoHandW * 0.2;
                idleLeftArmZ = -0.28 - twoHandW * (0.26 + Math.max(0, -gWave) * 0.16);
                idleLeftElbowX = -0.64 - twoHandW * (0.32 - gLag * 0.16) - listenWeight * 0.2;
                idleLeftElbowZ = 0.12 + listenWeight * 0.14;
              }
            } else if (isFireElf && Math.hypot(actor.group.position.x - fireX, actor.group.position.z - fireZ) < 2.15) {
              // Warming hands warmly near the campfire brazier when standing beside the fire
              const rubPhase = totalElapsed * 5.6 + p;
              idleTorsoRotX = 0.1 + breath * 0.02;
              idleHeadRotX = 0.04 + Math.sin(totalElapsed * 1.4 + p) * 0.04;
              idleLeftArmX = -0.76 + Math.sin(rubPhase) * 0.04;
              idleLeftArmY = 0.34;
              idleLeftArmZ = -0.14;
              idleLeftElbowX = -0.78 + Math.cos(rubPhase) * 0.08;
              idleLeftElbowZ = 0.24;
              idleLeftHandX = -0.24 + Math.sin(rubPhase - 0.4) * 0.14;
              idleLeftHandY = -0.34;

              idleRightArmX = -0.76 - Math.sin(rubPhase) * 0.04;
              idleRightArmY = -0.34;
              idleRightArmZ = 0.14;
              idleRightElbowX = -0.78 - Math.cos(rubPhase) * 0.08;
              idleRightElbowZ = -0.24;
              idleRightHandX = -0.24 - Math.sin(rubPhase - 0.4) * 0.14;
              idleRightHandY = 0.34;
            } else if (actor.elfSceneRole === 'tendReindeer' && actor.wanderState === 'idle' && Math.hypot(actor.group.position.x - rudolphX, actor.group.position.z - rudolphZ) < 2.2) {
              const petT = totalElapsed * 2.35 + p;
              const strokePhase = Math.sin(petT);
              const strokeLag = Math.sin(petT - 0.45);
              idleTorsoRotX = 0.08 + Math.max(0, strokePhase) * 0.04;
              idleHeadRotX = 0.03 + strokePhase * 0.04;
              idleRightArmX = -0.8 + strokePhase * 0.22;
              idleRightArmY = -0.2 + strokePhase * 0.1;
              idleRightArmZ = 0.4 + Math.cos(petT) * 0.1;
              idleRightElbowX = -0.44 + strokeLag * 0.22;
              idleLeftArmX = -0.18;
              idleLeftElbowX = -0.76;
            } else if (isDrumElf) {
              const beat = totalElapsed * 3.8 + p;
              const beatLag = totalElapsed * 3.8 + p - 0.38;
              idleTorsoRotX = 0.05 + Math.abs(Math.sin(beat)) * 0.05;
              idleTorsoRotY = Math.sin(beat) * 0.12;
              idleTorsoRotZ = Math.sin(beat) * 0.07;
              idleHeadRotX = Math.sin(beat * 2) * 0.05;
              idleHeadRotY = Math.sin(beat * 0.5) * 0.18;
              idleLeftArmX = -0.45 - Math.sin(beat) * 0.28;
              idleLeftArmZ = -0.44 - Math.cos(beat) * 0.12;
              idleLeftElbowX = -0.72 + Math.sin(beatLag) * 0.32;
              idleLeftHandX = Math.sin(beatLag - 0.35) * 0.35;
              idleRightArmX = -0.45 + Math.sin(beat) * 0.28;
              idleRightArmZ = 0.44 + Math.cos(beat) * 0.12;
              idleRightElbowX = -0.72 - Math.sin(beatLag) * 0.32;
              idleRightHandX = -Math.sin(beatLag - 0.35) * 0.35;
            } else if (isSpinner) {
              const rubT = totalElapsed * 5.0 + p;
              const rubEnv = THREE.MathUtils.smoothstep(Math.sin(totalElapsed * 0.65 + p), 0.15, 0.65);
              idleLeftArmX = THREE.MathUtils.lerp(idleLeftArmX, -0.66, rubEnv);
              idleLeftArmY = THREE.MathUtils.lerp(idleLeftArmY, 0.34, rubEnv);
              idleLeftElbowX = THREE.MathUtils.lerp(idleLeftElbowX, -0.8 + Math.sin(rubT) * 0.1, rubEnv);
              idleRightArmX = THREE.MathUtils.lerp(idleRightArmX, -0.66, rubEnv);
              idleRightArmY = THREE.MathUtils.lerp(idleRightArmY, -0.34, rubEnv);
              idleRightElbowX = THREE.MathUtils.lerp(idleRightElbowX, -0.8 - Math.sin(rubT) * 0.1, rubEnv);
            } else {
              // Curious village idle with periodic friendly wave & gentle breathing
              const waveSignal = Math.sin(totalElapsed * 0.4 + p * 1.9);
              const waveEnv = THREE.MathUtils.smoothstep(waveSignal, 0.48, 0.8);
              const wavePhase = totalElapsed * 5.4 + p;
              const wristWave = Math.sin(wavePhase - 0.48);
              idleRightArmZ = THREE.MathUtils.lerp(idleRightArmZ, 1.92 + Math.sin(wavePhase) * 0.16, waveEnv);
              idleRightArmX = THREE.MathUtils.lerp(idleRightArmX, -0.34, waveEnv);
              idleRightArmY = THREE.MathUtils.lerp(idleRightArmY, -0.18, waveEnv);
              idleRightElbowX = THREE.MathUtils.lerp(idleRightElbowX, -0.62 - Math.sin(wavePhase - 0.22) * 0.28, waveEnv);
              idleRightHandZ = THREE.MathUtils.lerp(idleRightHandZ, -0.26 + wristWave * 0.34, waveEnv);
              idleHeadRotZ += waveEnv * 0.09;
            }

            // --- A2. Organic Walking Stride Kinematics (swing knee clearance, spine counter-twist, arm lag) ---
            const walkLeftSwing = Math.sin(gp);
            const walkRightSwing = Math.sin(gp + Math.PI);
            const walkLeftLift = Math.max(0, Math.cos(gp));
            const walkRightLift = Math.max(0, -Math.cos(gp));

            const walkY = actor.baseY + Math.abs(Math.sin(gp)) * 0.036 + pokeHop;
            const walkTorsoY = 0.45 + Math.abs(Math.cos(gp)) * 0.012;
            const walkTorsoRotX = 0.075 + Math.sin(gp * 2) * 0.02;
            const walkTorsoRotY = -walkLeftSwing * 0.13;
            const walkTorsoRotZ = Math.cos(gp) * 0.048;
            const walkHeadRotY = walkLeftSwing * 0.06 + Math.sin(totalElapsed * 0.7 + p) * 0.16;
            const walkHeadRotZ = -Math.cos(gp) * 0.035;
            const walkHeadRotX = -0.02 + Math.cos(gp * 2) * 0.03;

            const walkLeftHipX = -walkLeftSwing * 0.54;
            const walkLeftKneeX = 0.08 + walkLeftLift * 0.68 + Math.max(0, walkLeftSwing) * 0.16;
            const walkLeftFootX = -walkLeftLift * 0.32 - Math.max(0, -walkLeftSwing) * 0.22;

            const walkRightHipX = -walkRightSwing * 0.54;
            const walkRightKneeX = 0.08 + walkRightLift * 0.68 + Math.max(0, walkRightSwing) * 0.16;
            const walkRightFootX = -walkRightLift * 0.32 - Math.max(0, -walkRightSwing) * 0.22;

            const walkLeftArmX = -0.08 + walkRightSwing * 0.44;
            const walkLeftArmY = 0.06 - walkRightSwing * 0.06;
            const walkLeftArmZ = -0.32;
            const walkLeftElbowX = -0.44 - Math.max(0, walkRightSwing) * 0.34;
            const walkLeftHandX = 0.06 + Math.sin(gp + Math.PI - 0.5) * 0.16;

            const walkRightArmX = -0.08 + walkLeftSwing * 0.44;
            const walkRightArmY = -0.06 + walkLeftSwing * 0.06;
            const walkRightArmZ = 0.32;
            const walkRightElbowX = -0.44 - Math.max(0, walkLeftSwing) * 0.34;
            const walkRightHandX = 0.06 + Math.sin(gp - 0.5) * 0.16;

            // Blend Idle/Interact <-> Walking cleanly
            const poseY = THREE.MathUtils.lerp(idleY, walkY, mb);
            const poseBodyRotY = mb > 0.15 ? actor.group.rotation.y : idleBodyRotY;
            const poseTorsoY = THREE.MathUtils.lerp(idleTorsoY, walkTorsoY, mb);
            const poseTorsoRotX = THREE.MathUtils.lerp(idleTorsoRotX, walkTorsoRotX, mb);
            const poseTorsoRotY = THREE.MathUtils.lerp(idleTorsoRotY, walkTorsoRotY, mb);
            const poseTorsoRotZ = THREE.MathUtils.lerp(idleTorsoRotZ, walkTorsoRotZ, mb);
            const poseHeadRotY = THREE.MathUtils.lerp(idleHeadRotY, walkHeadRotY, mb);
            const poseHeadRotZ = THREE.MathUtils.lerp(idleHeadRotZ, walkHeadRotZ, mb);
            const poseHeadRotX = THREE.MathUtils.lerp(idleHeadRotX, walkHeadRotX, mb);

            const poseLeftArmX = THREE.MathUtils.lerp(idleLeftArmX, walkLeftArmX, mb);
            const poseLeftArmY = THREE.MathUtils.lerp(idleLeftArmY, walkLeftArmY, mb);
            const poseLeftArmZ = THREE.MathUtils.lerp(idleLeftArmZ, walkLeftArmZ, mb);
            const poseLeftElbowX = THREE.MathUtils.lerp(idleLeftElbowX, walkLeftElbowX, mb);
            const poseLeftElbowZ = THREE.MathUtils.lerp(idleLeftElbowZ, 0.05, mb);
            const poseLeftHandX = THREE.MathUtils.lerp(idleLeftHandX, walkLeftHandX, mb);

            const poseRightArmX = THREE.MathUtils.lerp(idleRightArmX, walkRightArmX, mb);
            const poseRightArmY = THREE.MathUtils.lerp(idleRightArmY, walkRightArmY, mb);
            const poseRightArmZ = THREE.MathUtils.lerp(idleRightArmZ, walkRightArmZ, mb);
            const poseRightElbowX = THREE.MathUtils.lerp(idleRightElbowX, walkRightElbowX, mb);
            const poseRightElbowZ = THREE.MathUtils.lerp(idleRightElbowZ, -0.05, mb);
            const poseRightHandX = THREE.MathUtils.lerp(idleRightHandX, walkRightHandX, mb);

            const poseLeftHipX = THREE.MathUtils.lerp(idleLeftHipX, walkLeftHipX, mb);
            const poseLeftKneeX = THREE.MathUtils.lerp(idleLeftKneeX, walkLeftKneeX, mb);
            const poseLeftFootX = THREE.MathUtils.lerp(idleLeftFootX, walkLeftFootX, mb);
            const poseRightHipX = THREE.MathUtils.lerp(idleRightHipX, walkRightHipX, mb);
            const poseRightKneeX = THREE.MathUtils.lerp(idleRightKneeX, walkRightKneeX, mb);
            const poseRightFootX = THREE.MathUtils.lerp(idleRightFootX, walkRightFootX, mb);

            // --- B. Diverse Per-Elf Cheering & Victory Choreography ---
            const cheerStyle: ElfCheerStyle = actor.elfCheerStyle ?? 'doubleCheer';
            const cheerRate = isCelebrating ? 7.4 : isSuspense ? 8.0 : 6.2;
            const ct = totalElapsed * cheerRate + p * 1.7;
            const perchJumpScale = isPerched ? 0.72 : 1.0;

            const toWheelX = -actor.group.position.x;
            const toWheelZ = -actor.group.position.z;
            const wheelFocusRotY = Math.atan2(toWheelX, toWheelZ);

            let cheerY = actor.baseY + pokeHop;
            let cheerBodyRotY = wheelFocusRotY;
            let cheerTorsoY = 0.45;
            let cheerTorsoRotX = 0;
            let cheerTorsoRotY = 0;
            let cheerTorsoRotZ = 0;
            let cheerHeadRotY = 0;
            let cheerHeadRotZ = 0;
            let cheerHeadRotX = -0.14;

            let cheerLeftArmZ = -2.12;
            let cheerLeftArmX = -0.34;
            let cheerLeftArmY = 0.22;
            let cheerLeftElbowX = -0.54;
            let cheerLeftElbowZ = 0;
            let cheerLeftHandX = -0.22;
            let cheerLeftHandY = 0;
            let cheerLeftHandZ = 0;

            let cheerRightArmZ = 2.12;
            let cheerRightArmX = -0.34;
            let cheerRightArmY = -0.22;
            let cheerRightElbowX = -0.54;
            let cheerRightElbowZ = 0;
            let cheerRightHandX = -0.22;
            let cheerRightHandY = 0;
            let cheerRightHandZ = 0;

            let cheerLeftHipX = 0;
            let cheerLeftKneeX = 0;
            let cheerLeftFootX = 0;
            let cheerRightHipX = 0;
            let cheerRightKneeX = 0;
            let cheerRightFootX = 0;

            if (cheerStyle === 'clap') {
              // Enthusiastic rhythmic clapping with eager knee bounce & joyful head nod
              const clapWave = Math.sin(ct * 1.35);
              const clapClose = Math.pow(Math.max(0, clapWave), 1.6);
              const clapGap = 1 - clapClose;
              const kneeBounce = Math.abs(Math.sin(ct * 0.675));
              const hopLift = isCelebrating ? Math.max(0, kneeBounce - 0.35) * 0.17 : Math.max(0, kneeBounce - 0.55) * 0.09;

              cheerY = actor.baseY + hopLift * perchJumpScale - (1 - kneeBounce) * 0.024 + pokeHop;
              cheerBodyRotY = wheelFocusRotY + Math.sin(ct * 0.35) * 0.09;
              cheerTorsoY = 0.45 + Math.cos(ct * 1.35) * 0.012;
              cheerTorsoRotX = (isCelebrating ? -0.02 : 0.14) + clapClose * 0.05;
              cheerTorsoRotY = Math.sin(ct * 0.35) * 0.08;
              cheerTorsoRotZ = Math.sin(ct * 0.675) * 0.06;
              cheerHeadRotX = -0.1 + clapClose * 0.09;
              cheerHeadRotY = Math.sin(ct * 0.4) * 0.1;
              cheerHeadRotZ = Math.sin(ct * 0.675) * 0.11;

              const armHeightX = isCelebrating ? -1.24 : -0.84;
              cheerLeftArmX = armHeightX + clapGap * 0.1;
              cheerLeftArmY = 0.12;
              cheerLeftArmZ = 0.36 - clapGap * 0.32;
              cheerLeftElbowX = -0.88 - clapClose * 0.16;
              cheerLeftElbowZ = 0.44 - clapGap * 0.34;
              cheerLeftHandX = -0.14;
              cheerLeftHandY = -0.18;
              cheerLeftHandZ = 0.24 - clapGap * 0.18;

              cheerRightArmX = armHeightX + clapGap * 0.1;
              cheerRightArmY = -0.12;
              cheerRightArmZ = -0.36 + clapGap * 0.32;
              cheerRightElbowX = -0.88 - clapClose * 0.16;
              cheerRightElbowZ = -0.44 + clapGap * 0.34;
              cheerRightHandX = -0.14;
              cheerRightHandY = 0.18;
              cheerRightHandZ = -0.24 + clapGap * 0.18;

              const bend = (1 - kneeBounce) * 0.36;
              cheerLeftHipX = -bend * 0.55;
              cheerLeftKneeX = bend;
              cheerLeftFootX = -bend * 0.45;
              cheerRightHipX = -bend * 0.55;
              cheerRightKneeX = bend;
              cheerRightFootX = -bend * 0.45;
            } else if (cheerStyle === 'fistPump') {
              // Alternating single-fist pumps high overhead while opposite hand pulls down to hip
              const beat = ct * 0.85;
              const sideSway = Math.sin(beat);
              const leftPunch = THREE.MathUtils.smoothstep(sideSway, -0.15, 0.75);
              const rightPunch = THREE.MathUtils.smoothstep(-sideSway, -0.15, 0.75);
              const punchHop = Math.pow(Math.abs(sideSway), 1.4) * (isCelebrating ? 0.19 : 0.11) * perchJumpScale;
              const crouch = (1 - Math.abs(sideSway)) * 0.32;

              cheerY = actor.baseY + punchHop - crouch * 0.08 + pokeHop;
              cheerBodyRotY = wheelFocusRotY + sideSway * 0.24;
              cheerTorsoY = 0.45 + Math.abs(sideSway) * 0.015;
              cheerTorsoRotX = -0.05 + crouch * 0.35;
              cheerTorsoRotY = sideSway * 0.26;
              cheerTorsoRotZ = -sideSway * 0.14;
              cheerHeadRotY = -sideSway * 0.1;
              cheerHeadRotZ = sideSway * 0.12;
              cheerHeadRotX = -0.16 + Math.abs(sideSway) * 0.08;

              cheerLeftArmZ = THREE.MathUtils.lerp(-0.42, -2.52, leftPunch);
              cheerLeftArmX = THREE.MathUtils.lerp(-0.22, -0.44, leftPunch);
              cheerLeftArmY = THREE.MathUtils.lerp(0.08, 0.26, leftPunch);
              cheerLeftElbowX = THREE.MathUtils.lerp(-1.26, -0.24, leftPunch);
              cheerLeftElbowZ = THREE.MathUtils.lerp(-0.1, 0.05, leftPunch);
              cheerLeftHandX = THREE.MathUtils.lerp(0.1, -0.26, leftPunch);

              cheerRightArmZ = THREE.MathUtils.lerp(0.42, 2.52, rightPunch);
              cheerRightArmX = THREE.MathUtils.lerp(-0.22, -0.44, rightPunch);
              cheerRightArmY = THREE.MathUtils.lerp(-0.08, -0.26, rightPunch);
              cheerRightElbowX = THREE.MathUtils.lerp(-1.26, -0.24, rightPunch);
              cheerRightElbowZ = THREE.MathUtils.lerp(0.1, -0.05, rightPunch);
              cheerRightHandX = THREE.MathUtils.lerp(0.1, -0.26, rightPunch);

              cheerLeftHipX = -crouch * 0.5 - leftPunch * 0.26;
              cheerLeftKneeX = crouch + leftPunch * 0.36;
              cheerLeftFootX = -(cheerLeftHipX + cheerLeftKneeX) * 0.85;
              cheerRightHipX = -crouch * 0.5 - rightPunch * 0.26;
              cheerRightKneeX = crouch + rightPunch * 0.36;
              cheerRightFootX = -(cheerRightHipX + cheerRightKneeX) * 0.85;
            } else if (cheerStyle === 'danceTwist') {
              // Jolly festive hip-twist jig with counter-rotating shoulders & alternating knee steps
              const jig = ct * 0.78;
              const twist = Math.sin(jig);
              const groove = Math.cos(jig);
              const stepPulse = Math.abs(Math.sin(jig));

              cheerY = actor.baseY + stepPulse * (isCelebrating ? 0.12 : 0.08) * perchJumpScale + pokeHop;
              cheerBodyRotY = wheelFocusRotY + twist * 0.44;
              cheerTorsoY = 0.45 + stepPulse * 0.018;
              cheerTorsoRotX = 0.04 + groove * 0.07;
              cheerTorsoRotY = -twist * 0.32;
              cheerTorsoRotZ = groove * 0.16;
              cheerHeadRotY = twist * 0.18;
              cheerHeadRotZ = -groove * 0.16;
              cheerHeadRotX = -0.1 + Math.sin(jig * 2) * 0.06;

              // Both arms groove rhythmically side-to-side together at chest/shoulder height
              cheerLeftArmZ = -0.92 - twist * 0.46;
              cheerLeftArmX = -0.58 + groove * 0.28;
              cheerLeftArmY = 0.24 - twist * 0.22;
              cheerLeftElbowX = -0.95 - Math.max(0, twist) * 0.36;
              cheerLeftHandZ = 0.2 + groove * 0.25;

              cheerRightArmZ = 0.92 - twist * 0.46;
              cheerRightArmX = -0.58 - groove * 0.28;
              cheerRightArmY = -0.24 - twist * 0.22;
              cheerRightElbowX = -0.95 - Math.max(0, -twist) * 0.36;
              cheerRightHandZ = -0.2 + groove * 0.25;

              const lLift = Math.max(0, twist);
              const rLift = Math.max(0, -twist);
              cheerLeftHipX = -0.14 - lLift * 0.38;
              cheerLeftKneeX = 0.24 + lLift * 0.68;
              cheerLeftFootX = -0.1 - lLift * 0.24;
              cheerRightHipX = -0.14 - rLift * 0.38;
              cheerRightKneeX = 0.24 + rLift * 0.68;
              cheerRightFootX = -0.1 - rLift * 0.24;
            } else if (cheerStyle === 'nervousBounce') {
              // Anxious tippy-toe rooting during the spin -> huge arms-flung-wide relief burst on win
              if (isCelebrating) {
                const winJump = Math.max(0, Math.sin(ct * 0.58));
                cheerY = actor.baseY + Math.pow(winJump, 1.2) * 0.24 * perchJumpScale + pokeHop;
                cheerBodyRotY = wheelFocusRotY + Math.sin(ct * 0.4) * 0.16;
                cheerTorsoRotX = -0.11 + Math.cos(ct * 1.1) * 0.06;
                cheerTorsoRotZ = Math.sin(ct * 0.5) * 0.1;
                cheerHeadRotX = -0.22;
                cheerHeadRotZ = Math.sin(ct * 0.55) * 0.12;

                cheerLeftArmZ = -2.22 - Math.sin(ct) * 0.26;
                cheerLeftArmX = -0.28;
                cheerLeftArmY = 0.26;
                cheerLeftElbowX = -0.4;
                cheerRightArmZ = 2.22 + Math.sin(ct) * 0.26;
                cheerRightArmX = -0.28;
                cheerRightArmY = -0.26;
                cheerRightElbowX = -0.4;

                cheerLeftHipX = -winJump * 0.24;
                cheerLeftKneeX = (1 - winJump) * 0.34;
                cheerLeftFootX = -(cheerLeftHipX + cheerLeftKneeX) * 0.7;
                cheerRightHipX = -winJump * 0.24;
                cheerRightKneeX = (1 - winJump) * 0.34;
                cheerRightFootX = -(cheerRightHipX + cheerRightKneeX) * 0.7;
              } else {
                const tippy = ct * 1.45;
                const shift = Math.sin(tippy);
                const bounce = Math.abs(Math.cos(tippy));

                cheerY = actor.baseY + bounce * 0.065 * perchJumpScale + pokeHop;
                cheerBodyRotY = wheelFocusRotY + shift * 0.07;
                cheerTorsoY = 0.445 + bounce * 0.01;
                cheerTorsoRotX = 0.23 + Math.sin(tippy * 2) * 0.04;
                cheerTorsoRotZ = shift * 0.07;
                cheerHeadRotX = -0.22 + Math.sin(tippy * 0.5) * 0.05;
                cheerHeadRotZ = Math.sin(ct * 0.45) * 0.15;
                cheerHeadRotY = Math.sin(ct * 0.35) * 0.12;

                // Mittens clasped nervously close to chin/chest
                const tremble = Math.sin(ct * 2.4) * 0.05;
                cheerLeftArmX = -1.04 + tremble;
                cheerLeftArmY = 0.22;
                cheerLeftArmZ = 0.32;
                cheerLeftElbowX = -1.16;
                cheerLeftElbowZ = 0.34;
                cheerLeftHandX = -0.32;
                cheerLeftHandY = -0.22;
                cheerLeftHandZ = 0.18;

                cheerRightArmX = -1.04 - tremble;
                cheerRightArmY = -0.22;
                cheerRightArmZ = -0.32;
                cheerRightElbowX = -1.16;
                cheerRightElbowZ = -0.34;
                cheerRightHandX = -0.32;
                cheerRightHandY = 0.22;
                cheerRightHandZ = -0.18;

                const lTip = Math.max(0, shift);
                const rTip = Math.max(0, -shift);
                cheerLeftHipX = -0.18 - lTip * 0.18;
                cheerLeftKneeX = 0.34 + lTip * 0.28;
                cheerLeftFootX = -0.12 + bounce * 0.18;
                cheerRightHipX = -0.18 - rTip * 0.18;
                cheerRightKneeX = 0.34 + rTip * 0.28;
                cheerRightFootX = -0.12 + bounce * 0.18;
              }
            } else if (cheerStyle === 'spinJump') {
              // High star-jumps with heel-kick knees & celebratory 360° pirouettes
              const rawJump = Math.sin(ct * 0.54);
              const hopAir = Math.max(0, Math.abs(rawJump) - 0.18) / 0.82;
              const crouchAmt = 1 - Math.min(1, Math.abs(rawJump) / 0.24);
              const jumpAmp = (isCelebrating ? 0.26 : isSuspense ? 0.14 : 0.19) * perchJumpScale;

              cheerY = actor.baseY + Math.pow(hopAir, 1.15) * jumpAmp - crouchAmt * 0.036 + pokeHop;
              const twirlSpeed = isCelebrating ? 3.2 : 1.7;
              cheerBodyRotY = wheelFocusRotY + (cw > 0.35 ? totalElapsed * twirlSpeed + p * 2.1 : 0);
              cheerTorsoY = 0.45 + hopAir * 0.018;
              cheerTorsoRotX = crouchAmt * 0.2 - hopAir * 0.08;
              cheerTorsoRotZ = Math.sin(ct * 0.54) * 0.1;
              cheerHeadRotX = -0.14 - hopAir * 0.08;
              cheerHeadRotZ = Math.sin(ct * 0.54) * 0.1;

              // Star-jump wide arms opening overhead at jump apex
              const armSpan = 1.48 + hopAir * 0.88;
              cheerLeftArmZ = -armSpan;
              cheerLeftArmX = -0.2 + hopAir * 0.08;
              cheerLeftArmY = 0.26;
              cheerLeftElbowX = -0.58 + hopAir * 0.32;

              cheerRightArmZ = armSpan;
              cheerRightArmX = -0.2 + hopAir * 0.08;
              cheerRightArmY = -0.26;
              cheerRightElbowX = -0.58 + hopAir * 0.32;

              // Mid-air heel-kick knees
              cheerLeftHipX = -crouchAmt * 0.3 + hopAir * 0.14;
              cheerLeftKneeX = crouchAmt * 0.62 + hopAir * 0.54;
              cheerLeftFootX = -(cheerLeftHipX + cheerLeftKneeX) * (1 - hopAir * 0.65) + hopAir * 0.2;
              cheerRightHipX = -crouchAmt * 0.3 + hopAir * 0.14;
              cheerRightKneeX = crouchAmt * 0.62 + hopAir * 0.54;
              cheerRightFootX = -(cheerRightHipX + cheerRightKneeX) * (1 - hopAir * 0.65) + hopAir * 0.2;
            } else {
              // 'doubleCheer': Classic knee-cushioned two-arms-up crowd wave
              const rawHop = Math.sin(ct * 0.5);
              const hopAir = Math.max(0, Math.abs(rawHop) - 0.22) / 0.78;
              const crouchAmt = 1 - Math.min(1, Math.abs(rawHop) / 0.28);
              const cheerJumpAmp = (isCelebrating ? 0.24 : isSuspense ? 0.12 : 0.17) * perchJumpScale;
              cheerY = actor.baseY + Math.pow(hopAir, 1.25) * cheerJumpAmp - crouchAmt * 0.032 + pokeHop;

              cheerBodyRotY = wheelFocusRotY + Math.sin(ct * 0.5) * (isCelebrating ? 0.20 : 0.10);
              cheerTorsoY = 0.45 + Math.cos(ct) * 0.015;
              cheerTorsoRotX = (isSuspense ? 0.14 : -0.04) + crouchAmt * 0.16 + Math.sin(ct) * 0.08;
              cheerTorsoRotY = Math.sin(ct * 0.5) * 0.16;
              cheerTorsoRotZ = Math.sin(ct * 0.5) * 0.09;
              cheerHeadRotY = Math.sin(ct * 0.45) * 0.14;
              cheerHeadRotZ = Math.sin(ct * 0.6) * 0.11;
              cheerHeadRotX = -0.15 + Math.sin(ct - 0.3) * 0.10;

              const altWave = i % 2 === 0 ? 0.45 : Math.PI;
              cheerLeftArmZ = -2.12 - Math.sin(ct) * 0.30;
              cheerLeftArmX = -0.34 + Math.cos(ct) * 0.20;
              cheerLeftArmY = 0.22;
              cheerLeftElbowX = -0.54 - Math.abs(Math.sin(ct - 0.25)) * 0.48;
              cheerLeftHandX = -0.22 + Math.sin(ct - 0.5) * 0.28;

              cheerRightArmZ = 2.12 + Math.sin(ct + altWave) * 0.30;
              cheerRightArmX = -0.34 + Math.cos(ct + altWave) * 0.20;
              cheerRightArmY = -0.22;
              cheerRightElbowX = -0.54 - Math.abs(Math.sin(ct + altWave - 0.25)) * 0.48;
              cheerRightHandX = -0.22 + Math.sin(ct + altWave - 0.5) * 0.28;

              cheerLeftHipX = -crouchAmt * 0.28 - hopAir * Math.max(0, Math.sin(ct * 0.5)) * 0.26;
              cheerLeftKneeX = crouchAmt * 0.56 + hopAir * Math.max(0, -Math.sin(ct * 0.5)) * 0.36;
              cheerLeftFootX = -(cheerLeftHipX + cheerLeftKneeX) * (1 - hopAir * 0.6) + hopAir * 0.18;

              cheerRightHipX = -crouchAmt * 0.28 - hopAir * Math.max(0, -Math.sin(ct * 0.5)) * 0.26;
              cheerRightKneeX = crouchAmt * 0.56 + hopAir * Math.max(0, Math.sin(ct * 0.5)) * 0.36;
              cheerRightFootX = -(cheerRightHipX + cheerRightKneeX) * (1 - hopAir * 0.6) + hopAir * 0.18;
            }

            // Blend Idle/Walk <-> Cheering smoothly
            let finalY = THREE.MathUtils.lerp(poseY, cheerY, cw);
            let finalBodyRotY = cw > 0.02 ? dampAngle(poseBodyRotY, cheerBodyRotY, cw * 14, dt) : poseBodyRotY;
            let finalTorsoY = THREE.MathUtils.lerp(poseTorsoY, cheerTorsoY, cw);
            let finalTorsoRotX = THREE.MathUtils.lerp(poseTorsoRotX, cheerTorsoRotX, cw);
            let finalTorsoRotY = THREE.MathUtils.lerp(poseTorsoRotY, cheerTorsoRotY, cw);
            let finalTorsoRotZ = THREE.MathUtils.lerp(poseTorsoRotZ, cheerTorsoRotZ, cw);
            let finalHeadRotY = THREE.MathUtils.lerp(poseHeadRotY, cheerHeadRotY, cw);
            let finalHeadRotZ = THREE.MathUtils.lerp(poseHeadRotZ, cheerHeadRotZ, cw);
            let finalHeadRotX = THREE.MathUtils.lerp(poseHeadRotX, cheerHeadRotX, cw);

            let finalLeftArmZ = THREE.MathUtils.lerp(poseLeftArmZ, cheerLeftArmZ, cw);
            let finalLeftArmX = THREE.MathUtils.lerp(poseLeftArmX, cheerLeftArmX, cw);
            let finalLeftArmY = THREE.MathUtils.lerp(poseLeftArmY, cheerLeftArmY, cw);
            let finalLeftElbowX = THREE.MathUtils.lerp(poseLeftElbowX, cheerLeftElbowX, cw);
            let finalLeftElbowZ = THREE.MathUtils.lerp(poseLeftElbowZ, cheerLeftElbowZ, cw);
            let finalLeftHandX = THREE.MathUtils.lerp(poseLeftHandX, cheerLeftHandX, cw);
            let finalLeftHandY = THREE.MathUtils.lerp(idleLeftHandY * (1 - mb), cheerLeftHandY, cw);
            let finalLeftHandZ = THREE.MathUtils.lerp(idleLeftHandZ * (1 - mb), cheerLeftHandZ, cw);

            let finalRightArmZ = THREE.MathUtils.lerp(poseRightArmZ, cheerRightArmZ, cw);
            let finalRightArmX = THREE.MathUtils.lerp(poseRightArmX, cheerRightArmX, cw);
            let finalRightArmY = THREE.MathUtils.lerp(poseRightArmY, cheerRightArmY, cw);
            let finalRightElbowX = THREE.MathUtils.lerp(poseRightElbowX, cheerRightElbowX, cw);
            let finalRightElbowZ = THREE.MathUtils.lerp(poseRightElbowZ, cheerRightElbowZ, cw);
            let finalRightHandX = THREE.MathUtils.lerp(poseRightHandX, cheerRightHandX, cw);
            let finalRightHandY = THREE.MathUtils.lerp(idleRightHandY * (1 - mb), cheerRightHandY, cw);
            let finalRightHandZ = THREE.MathUtils.lerp(idleRightHandZ * (1 - mb), cheerRightHandZ, cw);

            let finalLeftHipX = THREE.MathUtils.lerp(poseLeftHipX, cheerLeftHipX, cw);
            let finalLeftKneeX = THREE.MathUtils.lerp(poseLeftKneeX, cheerLeftKneeX, cw);
            let finalLeftFootX = THREE.MathUtils.lerp(poseLeftFootX, cheerLeftFootX, cw);
            let finalRightHipX = THREE.MathUtils.lerp(poseRightHipX, cheerRightHipX, cw);
            let finalRightKneeX = THREE.MathUtils.lerp(poseRightKneeX, cheerRightKneeX, cw);
            let finalRightFootX = THREE.MathUtils.lerp(poseRightFootX, cheerRightFootX, cw);

            // --- C. Spinner Elf Physical Wheel-Crank Windup & Knee-Driven Launch ---
            if (isSpinner && (spinPhase === 'windup' || spinFollowThrough > 0)) {
              const crankWeight =
                spinPhase === 'windup'
                  ? THREE.MathUtils.smoothstep(spinWindupTime / WINDUP_DURATION, 0, 0.35)
                  : THREE.MathUtils.smoothstep(spinFollowThrough / 0.42, 0, 1);

              let targetBodyY = finalY;
              const targetRotY = Math.atan2(-actor.group.position.x, -actor.group.position.z);
              let targetTorsoY = 0.45;
              let targetTorsoX = 0.25;
              let targetTorsoYRot = 0.22;
              let targetTorsoZ = -0.14;
              let targetLArmZ = -0.78;
              let targetLArmX = -0.82;
              let targetLElbowX = -0.75;
              let targetRArmZ = 0.95;
              let targetRArmX = -0.88;
              let targetRElbowX = -0.72;
              let targetKneeBend = 0;

              if (spinPhase === 'windup') {
                const wp = Math.min(1, spinWindupTime / WINDUP_DURATION);
                if (wp < 0.55) {
                  const g = wp / 0.55;
                  targetKneeBend = 0.48 * g;
                  targetBodyY = actor.baseY - 0.03 * g;
                  targetTorsoY = 0.45 - 0.04 * g;
                  targetTorsoX = 0.32 * g;
                  targetTorsoYRot = 0.26 * g;
                  targetTorsoZ = -0.16 * g;
                  targetLArmZ = THREE.MathUtils.lerp(-0.32, -0.78, g);
                  targetLArmX = THREE.MathUtils.lerp(-0.14, -0.85, g);
                  targetLElbowX = THREE.MathUtils.lerp(-0.56, -0.88, g);
                  targetRArmZ = THREE.MathUtils.lerp(0.32, 0.98, g);
                  targetRArmX = THREE.MathUtils.lerp(-0.16, -0.92, g);
                  targetRElbowX = THREE.MathUtils.lerp(-0.58, -0.85, g);
                } else {
                  const h = (wp - 0.55) / 0.45;
                  targetKneeBend = 0.48 * (1 - h);
                  targetBodyY = actor.baseY + Math.sin(h * Math.PI * 0.5) * 0.15;
                  targetTorsoY = THREE.MathUtils.lerp(0.41, 0.47, h);
                  targetTorsoX = THREE.MathUtils.lerp(0.32, -0.16, h);
                  targetTorsoYRot = THREE.MathUtils.lerp(0.26, -0.1, h);
                  targetTorsoZ = THREE.MathUtils.lerp(-0.16, 0.12, h);
                  targetLArmZ = THREE.MathUtils.lerp(-0.78, -2.28, h);
                  targetLArmX = THREE.MathUtils.lerp(-0.85, -0.35, h);
                  targetLElbowX = THREE.MathUtils.lerp(-0.88, -0.42, h);
                  targetRArmZ = THREE.MathUtils.lerp(0.98, 2.32, h);
                  targetRArmX = THREE.MathUtils.lerp(-0.92, -0.35, h);
                  targetRElbowX = THREE.MathUtils.lerp(-0.85, -0.42, h);
                }
              } else {
                const ft = spinFollowThrough / 0.42;
                targetBodyY = actor.baseY + ft * 0.12;
                targetTorsoY = 0.45 + ft * 0.02;
                targetTorsoX = -0.15 * ft;
                targetTorsoYRot = -0.08 * ft;
                targetTorsoZ = 0.1 * ft;
                targetLArmZ = -2.28;
                targetLArmX = -0.35;
                targetLElbowX = -0.48;
                targetRArmZ = 2.32;
                targetRArmX = -0.35;
                targetRElbowX = -0.48;
              }

              finalY = THREE.MathUtils.lerp(finalY, targetBodyY, crankWeight);
              finalBodyRotY = dampAngle(finalBodyRotY, targetRotY, crankWeight * 16, dt);
              finalTorsoY = THREE.MathUtils.lerp(finalTorsoY, targetTorsoY, crankWeight);
              finalTorsoRotX = THREE.MathUtils.lerp(finalTorsoRotX, targetTorsoX, crankWeight);
              finalTorsoRotY = THREE.MathUtils.lerp(finalTorsoRotY, targetTorsoYRot, crankWeight);
              finalTorsoRotZ = THREE.MathUtils.lerp(finalTorsoRotZ, targetTorsoZ, crankWeight);
              finalLeftArmZ = THREE.MathUtils.lerp(finalLeftArmZ, targetLArmZ, crankWeight);
              finalLeftArmX = THREE.MathUtils.lerp(finalLeftArmX, targetLArmX, crankWeight);
              finalLeftElbowX = THREE.MathUtils.lerp(finalLeftElbowX, targetLElbowX, crankWeight);
              finalRightArmZ = THREE.MathUtils.lerp(finalRightArmZ, targetRArmZ, crankWeight);
              finalRightArmX = THREE.MathUtils.lerp(finalRightArmX, targetRArmX, crankWeight);
              finalRightElbowX = THREE.MathUtils.lerp(finalRightElbowX, targetRElbowX, crankWeight);
              finalLeftHipX = THREE.MathUtils.lerp(finalLeftHipX, -targetKneeBend * 0.5, crankWeight);
              finalLeftKneeX = THREE.MathUtils.lerp(finalLeftKneeX, targetKneeBend, crankWeight);
              finalLeftFootX = THREE.MathUtils.lerp(finalLeftFootX, -targetKneeBend * 0.5, crankWeight);
              finalRightHipX = THREE.MathUtils.lerp(finalRightHipX, -targetKneeBend * 0.5, crankWeight);
              finalRightKneeX = THREE.MathUtils.lerp(finalRightKneeX, targetKneeBend, crankWeight);
              finalRightFootX = THREE.MathUtils.lerp(finalRightFootX, -targetKneeBend * 0.5, crankWeight);
            }

            // --- D. Expressive Snowball-Hit Reaction Choreography ---
            let hitWinceAmt = 0;
            let hitHatWhipX = 0;
            let hitHatWhipZ = 0;
            if (isHitReacting) {
              const hitDur = actor.elfHitDuration ?? 1.65;
              const u = THREE.MathUtils.clamp(1 - (actor.elfHitTimer ?? 0) / hitDur, 0, 1);
              const hitBlend =
                THREE.MathUtils.smoothstep(u, 0.0, 0.06) *
                (1 - THREE.MathUtils.smoothstep(u, 0.78, 1.0));
              const hitAirScale = isPerched ? 0.56 : 1.0;
              const fromYaw = actor.elfHitFromYaw ?? finalBodyRotY;
              const variant = actor.elfHitVariant ?? 0;

              let hitY = actor.baseY;
              let hitBodyRotY = fromYaw;
              let hitTorsoY = 0.45;
              let hitTorsoRotX = 0;
              let hitTorsoRotY = 0;
              let hitTorsoRotZ = 0;
              let hitHeadRotX = 0;
              let hitHeadRotY = 0;
              let hitHeadRotZ = 0;

              let hitLArmZ = -0.34;
              let hitLArmX = -0.18;
              let hitLArmY = 0.14;
              let hitLElbowX = -0.62;
              let hitLElbowZ = 0.08;
              let hitLHandX = 0;
              let hitLHandZ = 0.08;

              let hitRArmZ = 0.34;
              let hitRArmX = -0.18;
              let hitRArmY = -0.14;
              let hitRElbowX = -0.62;
              let hitRElbowZ = -0.08;
              let hitRHandX = 0;
              let hitRHandZ = -0.08;

              let hitLHipX = 0;
              let hitLKneeX = 0;
              let hitLFootX = 0;
              let hitRHipX = 0;
              let hitRKneeX = 0;
              let hitRFootX = 0;

              if (u < 0.24) {
                // Phase 1: Startled leap, backward recoil, arms flung wide, eyes squeezed shut
                const p1 = u / 0.24;
                const leap = Math.sin(p1 * Math.PI);
                hitY = actor.baseY + leap * 0.28 * hitAirScale;
                hitBodyRotY = fromYaw;
                hitTorsoY = 0.45 + leap * 0.02;
                hitTorsoRotX = -0.38 * leap;
                hitTorsoRotZ = (variant === 1 ? 0.16 : -0.14) * leap;
                hitHeadRotX = -0.34 * leap;
                hitHeadRotZ = -hitTorsoRotZ * 0.8;

                hitLArmZ = -0.45 - leap * 1.85;
                hitLArmX = -0.25 + leap * 0.15;
                hitLArmY = 0.28;
                hitLElbowX = -0.48 + leap * 0.16;

                hitRArmZ = 0.45 + leap * 1.85;
                hitRArmX = -0.25 + leap * 0.15;
                hitRArmY = -0.28;
                hitRElbowX = -0.48 + leap * 0.16;

                hitLHipX = -0.36 * leap;
                hitLKneeX = 0.64 * leap;
                hitLFootX = -0.18 * leap;
                hitRHipX = -0.36 * leap;
                hitRKneeX = 0.64 * leap;
                hitRFootX = -0.18 * leap;

                hitWinceAmt = leap * 0.96;
                hitHatWhipX = 0.48 * Math.sin(p1 * Math.PI * 1.4);
                hitHatWhipZ = -hitTorsoRotZ * 1.4;
              } else if (u < 0.72) {
                // Phase 2: Shake off snow (shimmy / 360 pirouette / dramatic hat-shield duck)
                if (u >= 0.30 && !actor.elfHitPuffed) {
                  actor.elfHitPuffed = true;
                  spawnElfSnowPuff(actor, 8);
                }
                const p2 = (u - 0.24) / 0.48;
                const env = Math.sin(p2 * Math.PI);

                if (variant === 1) {
                  // Comical 360-degree spin + dizzy head wobble at end
                  const spinEase = THREE.MathUtils.smoothstep(p2, 0.0, 0.78);
                  const bounce = Math.sin(p2 * Math.PI);
                  hitY = actor.baseY + bounce * 0.16 * hitAirScale;
                  hitBodyRotY = isPerched
                    ? fromYaw + Math.sin(p2 * Math.PI * 4) * 0.58
                    : fromYaw + spinEase * Math.PI * 2;
                  hitTorsoRotX = -0.08 * bounce;
                  hitTorsoRotZ = Math.sin(p2 * Math.PI * 3) * 0.22 * env;
                  hitHeadRotZ =
                    p2 > 0.65
                      ? Math.sin((p2 - 0.65) * Math.PI * 9) * 0.28
                      : -hitTorsoRotZ * 0.7;
                  hitHeadRotX = -0.1;

                  hitLArmZ = -1.68 * env - 0.34 * (1 - env);
                  hitLArmX = -0.22;
                  hitLElbowX = -0.45;
                  hitRArmZ = 1.68 * env + 0.34 * (1 - env);
                  hitRArmX = -0.22;
                  hitRElbowX = -0.45;

                  hitLHipX = -0.22 * bounce;
                  hitLKneeX = 0.42 * bounce;
                  hitLFootX = -0.18 * bounce;
                  hitRHipX = -0.22 * bounce;
                  hitRKneeX = 0.42 * bounce;
                  hitRFootX = -0.18 * bounce;

                  hitWinceAmt = Math.max(0, 1 - p2 * 2.2) * 0.65;
                  hitHatWhipX = 0.32 * env;
                  hitHatWhipZ = Math.cos(p2 * Math.PI * 4) * 0.42 * env;
                } else if (variant === 2) {
                  // Dramatic duck shielding hat, then quick peek toward thrower
                  const duckEnv = Math.sin(Math.min(1, p2 * 1.25) * Math.PI);
                  hitY = actor.baseY - duckEnv * 0.045 * hitAirScale;
                  hitBodyRotY = fromYaw + Math.sin(p2 * Math.PI * 3) * 0.16;
                  hitTorsoY = 0.45 - duckEnv * 0.03;
                  hitTorsoRotX = 0.34 * duckEnv;
                  hitTorsoRotZ = Math.sin(p2 * Math.PI * 5) * 0.14 * env;
                  hitHeadRotX = 0.22 * duckEnv - (p2 > 0.68 ? 0.18 : 0);
                  hitHeadRotY = p2 > 0.68 ? Math.sin(p2 * Math.PI * 4) * 0.18 : 0;

                  hitLArmX = -1.38 * duckEnv - 0.2 * (1 - duckEnv);
                  hitLArmZ = -0.58;
                  hitLArmY = 0.36;
                  hitLElbowX = -1.32 * duckEnv - 0.55 * (1 - duckEnv);
                  hitRArmX = -1.38 * duckEnv - 0.2 * (1 - duckEnv);
                  hitRArmZ = 0.58;
                  hitRArmY = -0.36;
                  hitRElbowX = -1.32 * duckEnv - 0.55 * (1 - duckEnv);

                  const kneeDuck = 0.56 * duckEnv;
                  hitLHipX = -kneeDuck * 0.52;
                  hitLKneeX = kneeDuck;
                  hitLFootX = -kneeDuck * 0.48;
                  hitRHipX = -kneeDuck * 0.52;
                  hitRKneeX = kneeDuck;
                  hitRFootX = -kneeDuck * 0.48;

                  hitWinceAmt = duckEnv * 0.85;
                  hitHatWhipX = -0.28 * duckEnv;
                  hitHatWhipZ = Math.sin(p2 * Math.PI * 5) * 0.32;
                } else {
                  // Variant 0: Brisk snow-brush shimmy shake-off!
                  const shimmy = Math.sin(p2 * Math.PI * 7);
                  const shimmyCos = Math.cos(p2 * Math.PI * 7);
                  const bounce = Math.abs(Math.sin(p2 * Math.PI * 3.5));
                  hitY = actor.baseY + bounce * 0.055 * hitAirScale;
                  hitBodyRotY = fromYaw + shimmy * 0.22 * env;
                  hitTorsoY = 0.45 + bounce * 0.015;
                  hitTorsoRotX = 0.12 * env;
                  hitTorsoRotY = shimmyCos * 0.32 * env;
                  hitTorsoRotZ = shimmy * 0.26 * env;
                  hitHeadRotZ = -shimmy * 0.34 * env;
                  hitHeadRotY = -shimmyCos * 0.22 * env;
                  hitHeadRotX = -0.06;

                  // Mittens alternating brushing snow off jacket
                  hitLArmX = -0.78 + shimmy * 0.36;
                  hitLArmY = 0.28;
                  hitLArmZ = -0.44 - Math.abs(shimmy) * 0.2;
                  hitLElbowX = -1.16 + shimmyCos * 0.25;
                  hitLHandX = -0.24;

                  hitRArmX = -0.78 - shimmy * 0.36;
                  hitRArmY = -0.28;
                  hitRArmZ = 0.44 + Math.abs(shimmy) * 0.2;
                  hitRElbowX = -1.16 - shimmyCos * 0.25;
                  hitRHandX = -0.24;

                  const kneeBounce = 0.22 + bounce * 0.22;
                  hitLHipX = -kneeBounce * 0.5;
                  hitLKneeX = kneeBounce;
                  hitLFootX = -kneeBounce * 0.5;
                  hitRHipX = -kneeBounce * 0.5;
                  hitRKneeX = kneeBounce;
                  hitRFootX = -kneeBounce * 0.5;

                  hitWinceAmt = Math.max(0, 0.55 - p2 * 0.8);
                  hitHatWhipX = shimmyCos * 0.24 * env;
                  hitHatWhipZ = -shimmy * 0.48 * env;
                }
              } else {
                // Phase 3: Happy recovery hop & cheeky wave back at the thrower
                const p3 = (u - 0.72) / 0.28;
                const hop = Math.sin(p3 * Math.PI);
                const wave = Math.sin(p3 * Math.PI * 3.5);
                const waveLag = Math.sin(p3 * Math.PI * 3.5 - 0.45);
                hitY = actor.baseY + hop * 0.08 * hitAirScale;
                hitBodyRotY = fromYaw;
                hitTorsoRotX = -0.04;
                hitTorsoRotZ = 0.08 * hop;
                hitHeadRotX = -0.08;
                hitHeadRotZ = 0.16;

                hitLArmZ = -0.36;
                hitLArmX = -0.14;
                hitLElbowX = -0.58;

                hitRArmZ = 2.02 + wave * 0.22;
                hitRArmX = -0.34;
                hitRArmY = -0.18;
                hitRElbowX = -0.62 - waveLag * 0.24;
                hitRHandZ = -0.22 + waveLag * 0.36;

                const landBend = Math.max(0, 1 - p3 * 2.4) * 0.28;
                hitLHipX = -landBend * 0.5;
                hitLKneeX = landBend;
                hitLFootX = -landBend * 0.5;
                hitRHipX = -landBend * 0.5;
                hitRKneeX = landBend;
                hitRFootX = -landBend * 0.5;

                hitHatWhipX = -0.12 * hop;
                hitHatWhipZ = -0.18;
              }

              finalY = THREE.MathUtils.lerp(finalY, hitY, hitBlend);
              finalBodyRotY = dampAngle(actor.group.rotation.y, hitBodyRotY, hitBlend * 22, dt);
              finalTorsoY = THREE.MathUtils.lerp(finalTorsoY, hitTorsoY, hitBlend);
              finalTorsoRotX = THREE.MathUtils.lerp(finalTorsoRotX, hitTorsoRotX, hitBlend);
              finalTorsoRotY = THREE.MathUtils.lerp(finalTorsoRotY, hitTorsoRotY, hitBlend);
              finalTorsoRotZ = THREE.MathUtils.lerp(finalTorsoRotZ, hitTorsoRotZ, hitBlend);
              finalHeadRotY = THREE.MathUtils.lerp(finalHeadRotY, hitHeadRotY, hitBlend);
              finalHeadRotZ = THREE.MathUtils.lerp(finalHeadRotZ, hitHeadRotZ, hitBlend);
              finalHeadRotX = THREE.MathUtils.lerp(finalHeadRotX, hitHeadRotX, hitBlend);

              finalLeftArmZ = THREE.MathUtils.lerp(finalLeftArmZ, hitLArmZ, hitBlend);
              finalLeftArmX = THREE.MathUtils.lerp(finalLeftArmX, hitLArmX, hitBlend);
              finalLeftArmY = THREE.MathUtils.lerp(finalLeftArmY, hitLArmY, hitBlend);
              finalLeftElbowX = THREE.MathUtils.lerp(finalLeftElbowX, hitLElbowX, hitBlend);
              finalLeftElbowZ = THREE.MathUtils.lerp(finalLeftElbowZ, hitLElbowZ, hitBlend);
              finalLeftHandX = THREE.MathUtils.lerp(finalLeftHandX, hitLHandX, hitBlend);
              finalLeftHandZ = THREE.MathUtils.lerp(finalLeftHandZ, hitLHandZ, hitBlend);

              finalRightArmZ = THREE.MathUtils.lerp(finalRightArmZ, hitRArmZ, hitBlend);
              finalRightArmX = THREE.MathUtils.lerp(finalRightArmX, hitRArmX, hitBlend);
              finalRightArmY = THREE.MathUtils.lerp(finalRightArmY, hitRArmY, hitBlend);
              finalRightElbowX = THREE.MathUtils.lerp(finalRightElbowX, hitRElbowX, hitBlend);
              finalRightElbowZ = THREE.MathUtils.lerp(finalRightElbowZ, hitRElbowZ, hitBlend);
              finalRightHandX = THREE.MathUtils.lerp(finalRightHandX, hitRHandX, hitBlend);
              finalRightHandZ = THREE.MathUtils.lerp(finalRightHandZ, hitRHandZ, hitBlend);

              finalLeftHipX = THREE.MathUtils.lerp(finalLeftHipX, hitLHipX, hitBlend);
              finalLeftKneeX = THREE.MathUtils.lerp(finalLeftKneeX, hitLKneeX, hitBlend);
              finalLeftFootX = THREE.MathUtils.lerp(finalLeftFootX, hitLFootX, hitBlend);
              finalRightHipX = THREE.MathUtils.lerp(finalRightHipX, hitRHipX, hitBlend);
              finalRightKneeX = THREE.MathUtils.lerp(finalRightKneeX, hitRKneeX, hitBlend);
              finalRightFootX = THREE.MathUtils.lerp(finalRightFootX, hitRFootX, hitBlend);
            }

            actor.group.position.y = THREE.MathUtils.damp(actor.group.position.y, finalY, 18, dt);
            if (!isActuallyWalking || isCheering || (isSpinner && spinPhase === 'windup') || isHitReacting) {
              actor.group.rotation.y = dampAngle(
                actor.group.rotation.y,
                finalBodyRotY,
                isHitReacting ? 18 : 10,
                dt
              );
            }

            if (actor.torsoGroup) {
              actor.torsoGroup.position.y = THREE.MathUtils.damp(actor.torsoGroup.position.y, finalTorsoY, 14, dt);
              actor.torsoGroup.rotation.x = THREE.MathUtils.damp(actor.torsoGroup.rotation.x, finalTorsoRotX, 14, dt);
              actor.torsoGroup.rotation.y = THREE.MathUtils.damp(actor.torsoGroup.rotation.y, finalTorsoRotY, 12, dt);
              actor.torsoGroup.rotation.z = THREE.MathUtils.damp(actor.torsoGroup.rotation.z, finalTorsoRotZ, 14, dt);
            }
            if (actor.headGroup) {
              actor.headGroup.rotation.y = THREE.MathUtils.damp(actor.headGroup.rotation.y, finalHeadRotY, 12, dt);
              actor.headGroup.rotation.z = THREE.MathUtils.damp(actor.headGroup.rotation.z, finalHeadRotZ, 12, dt);
              actor.headGroup.rotation.x = THREE.MathUtils.damp(actor.headGroup.rotation.x, finalHeadRotX, 12, dt);
            }
            if (actor.leftArm) {
              actor.leftArm.rotation.z = THREE.MathUtils.damp(actor.leftArm.rotation.z, finalLeftArmZ, 15, dt);
              actor.leftArm.rotation.x = THREE.MathUtils.damp(actor.leftArm.rotation.x, finalLeftArmX, 15, dt);
              actor.leftArm.rotation.y = THREE.MathUtils.damp(actor.leftArm.rotation.y, finalLeftArmY, 14, dt);
            }
            if (actor.leftForearm) {
              actor.leftForearm.rotation.x = THREE.MathUtils.damp(actor.leftForearm.rotation.x, finalLeftElbowX, 16, dt);
              actor.leftForearm.rotation.z = THREE.MathUtils.damp(actor.leftForearm.rotation.z, finalLeftElbowZ, 16, dt);
            }
            if (actor.leftHand) {
              actor.leftHand.rotation.x = THREE.MathUtils.damp(actor.leftHand.rotation.x, finalLeftHandX, 18, dt);
              actor.leftHand.rotation.y = THREE.MathUtils.damp(actor.leftHand.rotation.y, finalLeftHandY, 18, dt);
              actor.leftHand.rotation.z = THREE.MathUtils.damp(actor.leftHand.rotation.z, finalLeftHandZ, 18, dt);
            }
            if (actor.rightArm) {
              actor.rightArm.rotation.z = THREE.MathUtils.damp(actor.rightArm.rotation.z, finalRightArmZ, 15, dt);
              actor.rightArm.rotation.x = THREE.MathUtils.damp(actor.rightArm.rotation.x, finalRightArmX, 15, dt);
              actor.rightArm.rotation.y = THREE.MathUtils.damp(actor.rightArm.rotation.y, finalRightArmY, 14, dt);
            }
            if (actor.rightForearm) {
              actor.rightForearm.rotation.x = THREE.MathUtils.damp(actor.rightForearm.rotation.x, finalRightElbowX, 16, dt);
              actor.rightForearm.rotation.z = THREE.MathUtils.damp(actor.rightForearm.rotation.z, finalRightElbowZ, 16, dt);
            }
            if (actor.rightHand) {
              actor.rightHand.rotation.x = THREE.MathUtils.damp(actor.rightHand.rotation.x, finalRightHandX, 18, dt);
              actor.rightHand.rotation.y = THREE.MathUtils.damp(actor.rightHand.rotation.y, finalRightHandY, 18, dt);
              actor.rightHand.rotation.z = THREE.MathUtils.damp(actor.rightHand.rotation.z, finalRightHandZ, 18, dt);
            }
            if (actor.leftLeg && actor.rightLeg) {
              actor.leftLeg.rotation.x = THREE.MathUtils.damp(actor.leftLeg.rotation.x, finalLeftHipX, 16, dt);
              actor.rightLeg.rotation.x = THREE.MathUtils.damp(actor.rightLeg.rotation.x, finalRightHipX, 16, dt);
            }
            if (actor.leftKnee && actor.rightKnee) {
              actor.leftKnee.rotation.x = THREE.MathUtils.damp(actor.leftKnee.rotation.x, finalLeftKneeX, 16, dt);
              actor.rightKnee.rotation.x = THREE.MathUtils.damp(actor.rightKnee.rotation.x, finalRightKneeX, 16, dt);
            }
            if (actor.leftFoot && actor.rightFoot) {
              actor.leftFoot.rotation.x = THREE.MathUtils.damp(actor.leftFoot.rotation.x, finalLeftFootX, 18, dt);
              actor.rightFoot.rotation.x = THREE.MathUtils.damp(actor.rightFoot.rotation.x, finalRightFootX, 18, dt);
            }
            if (actor.leftEyelid && actor.rightEyelid) {
              const blinkCycle = (totalElapsed + p * 1.9) % 3.8;
              const blinkAmt = Math.max(
                blinkCycle < 0.16 ? Math.sin((blinkCycle / 0.16) * Math.PI) : 0,
                hitWinceAmt
              );
              const openLid = isCelebrating || (isInteracting && interactStyle === 'laugh') ? -0.46 : -0.62;
              const lidRot = THREE.MathUtils.lerp(openLid, 0.42, blinkAmt);
              actor.leftEyelid.rotation.x = lidRot;
              actor.rightEyelid.rotation.x = lidRot;
            }
            if (actor.hatTipPivot) {
              const bounceTrail = isCheering
                ? Math.sin(ct - 0.6) * 0.055
                : mb > 0.05
                  ? Math.sin(gp * 2 - 0.5) * 0.045 * mb
                  : Math.sin(totalElapsed * 1.8 + p) * 0.018;
              actor.hatTipPivot.rotation.x = THREE.MathUtils.damp(
                actor.hatTipPivot.rotation.x,
                bounceTrail + finalTorsoRotX * 0.18 + hitHatWhipX,
                isHitReacting ? 16 : 10,
                dt
              );
              actor.hatTipPivot.rotation.z = THREE.MathUtils.damp(
                actor.hatTipPivot.rotation.z,
                -finalHeadRotZ * 0.28 + hitHatWhipZ,
                isHitReacting ? 16 : 10,
                dt
              );
            }
          } else if (actor.kind === 'reindeer') {
            const hasSprintLoop = Boolean(actor.sprintWaypoints && actor.sprintWaypoints.length > 1);
            const activePath = hasSprintLoop ? actor.sprintWaypoints! : actor.wanderWaypoints;
            let curSpeed = actor.walkSpeed ?? 0;

            if ((actor.deerStartleTimer ?? 0) > 0) {
              actor.deerStartleTimer = Math.max(0, (actor.deerStartleTimer ?? 0) - dt);
            }
            if ((actor.deerSprintTimer ?? 0) > 0) {
              actor.deerSprintTimer = Math.max(0, (actor.deerSprintTimer ?? 0) - dt);
            }
            const isSprinting = (actor.deerSprintTimer ?? 0) > 0;
            const startleArc =
              (actor.deerStartleTimer ?? 0) > 0
                ? Math.sin(((actor.deerStartleTimer ?? 0) / 0.26) * Math.PI)
                : 0;

            if (isSprinting) {
              actor.deerJingleCooldown = (actor.deerJingleCooldown ?? 0) - dt;
              if ((actor.deerJingleCooldown ?? 0) <= 0) {
                actor.deerJingleCooldown = 0.62 + Math.random() * 0.34;
                if (roletaAudio.isReady()) {
                  const sp = computeSpatialActorAudio(actor, 2.2, 13.0);
                  if (sp) {
                    const deerPitchMul = 0.86 + ((Math.abs(actor.phase) * 1.19) % 1) * 0.28;
                    roletaAudio.playReindeerSound(
                      sp.pan,
                      Math.min(1, sp.vol * 0.92),
                      Math.random() < 0.78 ? 'jingle' : 'snort',
                      deerPitchMul
                    );
                  }
                }
              }
            }

            let turnRateSignal = 0;

            if (activePath && activePath.length === 1) {
              actor.wanderTimer = (actor.wanderTimer ?? 0) - dt;
              if ((actor.wanderTimer ?? 0) <= 0) {
                actor.wanderTimer = 4.2 + ((actor.phase * 1.3) % 2.4);
                const modes: Array<'look' | 'graze' | 'shake'> = ['graze', 'look', 'shake'];
                const mIdx = Math.floor((totalElapsed * 0.32 + actor.phase * 1.7) % modes.length);
                actor.idleMode = modes[mIdx];
              }
            } else if (activePath && activePath.length > 1) {
              if (isSprinting) {
                actor.wanderState = 'walk';
              }
              actor.wanderTimer = (actor.wanderTimer ?? 0) - dt;
              const targetIdx = actor.wanderIndex ?? 0;
              const [tx, tz] = activePath[targetIdx];
              const dx = tx - actor.group.position.x;
              const dz = tz - actor.group.position.z;
              const dist = Math.hypot(dx, dz);
              const isReturningHome = hasSprintLoop && !isSprinting && targetIdx === 0;

              if (actor.wanderState === 'walk') {
                // Soft peer avoidance & lateral steering when another reindeer is right ahead
                let blockedByPeer = false;
                let steerAvoidX = 0;
                let steerAvoidZ = 0;
                const fwdX = Math.sin(actor.group.rotation.y);
                const fwdZ = Math.cos(actor.group.rotation.y);
                for (let j = 0; j < reindeerActors.length; j++) {
                  const other = reindeerActors[j];
                  if (other === actor) continue;
                  const ox = other.group.position.x - actor.group.position.x;
                  const oz = other.group.position.z - actor.group.position.z;
                  const od = Math.hypot(ox, oz);
                  if (od < 2.1 && od > 0.001 && ox * fwdX + oz * fwdZ > 0.15) {
                    if (isSprinting) {
                      const awayScale = (2.1 - od) * 1.4;
                      steerAvoidX -= (ox / od) * awayScale;
                      steerAvoidZ -= (oz / od) * awayScale;
                    } else if (od < 1.75) {
                      blockedByPeer = true;
                      break;
                    }
                  }
                }

                const cornerRadius = isSprinting ? 1.05 : isReturningHome ? 0.22 : 0.28;
                if (dist < cornerRadius || (!isSprinting && !hasSprintLoop && (actor.wanderTimer ?? 0) <= 0)) {
                  if (isSprinting) {
                    let nextIdx = (targetIdx + 1) % activePath.length;
                    if (hasSprintLoop && nextIdx === 0 && (actor.deerSprintTimer ?? 0) > 0.55) {
                      nextIdx = 1;
                    }
                    actor.wanderIndex = nextIdx;
                    actor.wanderTimer = 8.0;
                  } else if (hasSprintLoop && targetIdx !== 0) {
                    // Continue smoothly around the perimeter arc back to home station (index 0)
                    actor.wanderIndex = (targetIdx + 1) % activePath.length;
                    actor.wanderTimer = 8.0;
                  } else {
                    // Arrived at scenic waypoint or home station -> transition cleanly to idle
                    actor.wanderState = 'idle';
                    actor.wanderTimer = 3.6 + ((actor.phase * 1.7) % 2.4);
                    const modes: Array<'look' | 'graze' | 'shake'> = ['look', 'graze', 'shake'];
                    actor.idleMode = modes[Math.floor((totalElapsed + actor.phase) * 1.3) % modes.length];
                  }
                } else {
                  const steerDx = dx + steerAvoidX;
                  const steerDz = dz + steerAvoidZ;
                  const desiredYaw = Math.atan2(steerDx, steerDz);
                  let yawDiff = desiredYaw - actor.group.rotation.y;
                  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
                  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
                  turnRateSignal = yawDiff;
                  const turnTightness = isSprinting ? 5.8 : isReturningHome ? 4.4 : 3.4;
                  actor.group.rotation.y += yawDiff * (1 - Math.exp(-turnTightness * dt));

                  const startleSlowFactor =
                    (actor.deerStartleTimer ?? 0) > 0.13 ? 0.35 : 1.0;
                  const targetSpeed = blockedByPeer
                    ? 0
                    : isSprinting
                      ? 4.75 * startleSlowFactor
                      : hasSprintLoop
                        ? THREE.MathUtils.clamp(dist * 1.35, 0.95, 1.85)
                        : (actor.extraBounce ?? 0) > 0.1
                          ? 1.28
                          : 0.92;
                  const accelDamp = isSprinting ? 7.2 : 4.6;
                  curSpeed = THREE.MathUtils.damp(curSpeed, targetSpeed, accelDamp, dt);

                  const step = Math.min(dist, curSpeed * dt);
                  let nx = actor.group.position.x + Math.sin(actor.group.rotation.y) * step;
                  let nz = actor.group.position.z + Math.cos(actor.group.rotation.y) * step;

                  // Smooth collider push-out around trees, central plaza, cabin & village props
                  for (let t = 0; t < treeColliders.length; t++) {
                    const tr = treeColliders[t];
                    const tdx = nx - tr.x;
                    const tdz = nz - tr.z;
                    const tdist = Math.hypot(tdx, tdz);
                    const minD = tr.r + 0.85;
                    if (tdist < minD && tdist > 0.0001) {
                      const push = minD / tdist;
                      nx = tr.x + tdx * push;
                      nz = tr.z + tdz * push;
                    }
                  }
                  if (!isReturningHome || dist > 1.2) {
                    for (let o = 0; o < extraObstacles.length; o++) {
                      const ob = extraObstacles[o];
                      const odx = nx - ob.x;
                      const odz = nz - ob.z;
                      const odist = Math.hypot(odx, odz);
                      const minD = ob.r + 0.66;
                      if (odist < minD && odist > 0.0001) {
                        const push = minD / odist;
                        nx = ob.x + odx * push;
                        nz = ob.z + odz * push;
                      }
                    }
                  }
                  const plazaDist = Math.hypot(nx, nz);
                  if (plazaDist < 5.8 && plazaDist > 0.0001) {
                    const push = 5.8 / plazaDist;
                    nx *= push;
                    nz *= push;
                  }

                  const gy = groundHeightAt(nx, nz);
                  actor.group.position.set(nx, gy, nz);
                  actor.baseY = gy;
                }
              } else {
                curSpeed = THREE.MathUtils.damp(curSpeed, 0, 5.8, dt);
                if (hasSprintLoop && actor.baseRotY !== undefined) {
                  let yawDiff = actor.baseRotY - actor.group.rotation.y;
                  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
                  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
                  actor.group.rotation.y += yawDiff * (1 - Math.exp(-3.8 * dt));
                }
                if ((actor.wanderTimer ?? 0) <= 0) {
                  if (hasSprintLoop) {
                    actor.wanderTimer = 4.2 + ((actor.phase * 1.3) % 2.4);
                    const modes: Array<'look' | 'graze' | 'shake'> = ['graze', 'look', 'shake'];
                    const mIdx = Math.floor((totalElapsed * 0.32 + actor.phase * 1.7) % modes.length);
                    actor.idleMode = modes[mIdx];
                  } else {
                    actor.wanderState = 'walk';
                    actor.wanderIndex = (targetIdx + 1) % activePath.length;
                    actor.wanderTimer = 5.5 + ((actor.phase * 1.3) % 2.5);
                  }
                }
              }
            }

            if ((actor.extraBounce ?? 0) > 0) {
              actor.extraBounce = Math.max(0, (actor.extraBounce ?? 0) - dt * 1.4);
            }

            actor.walkSpeed = curSpeed;
            const moveBlend = Math.min(1, curSpeed / 0.82);
            const targetSprintBlend = isSprinting
              ? 1
              : THREE.MathUtils.clamp((curSpeed - 1.35) / 2.25, 0, 1);
            const sprintBlend = THREE.MathUtils.damp(
              actor.deerSprintBlend ?? 0,
              targetSprintBlend,
              isSprinting ? 8.5 : 5.2,
              dt
            );
            actor.deerSprintBlend = sprintBlend;

            const prevGp = actor.gaitPhase ?? actor.phase;
            const phaseRate = THREE.MathUtils.lerp(4.6, 3.15, sprintBlend);
            actor.gaitPhase = prevGp + curSpeed * phaseRate * dt;
            const gp = actor.gaitPhase;

            // Emit powdery hoof snow kick-up particles at each hoof strike during gallop
            if (sprintBlend > 0.42 && curSpeed > 2.3) {
              const prevBeat = Math.floor(prevGp / (Math.PI * 0.5));
              const curBeat = Math.floor(gp / (Math.PI * 0.5));
              if (curBeat !== prevBeat) {
                const fwdX = Math.sin(actor.group.rotation.y);
                const fwdZ = Math.cos(actor.group.rotation.y);
                spawnDeerHoofDust(
                  actor.group.position.x,
                  actor.group.position.y,
                  actor.group.position.z,
                  fwdX,
                  fwdZ,
                  isLow ? 2 : 3
                );
              }
            }

            // Terrain slope pitch alignment
            const fwdX = Math.sin(actor.group.rotation.y);
            const fwdZ = Math.cos(actor.group.rotation.y);
            const hAhead = groundHeightAt(
              actor.group.position.x + fwdX * 0.48,
              actor.group.position.z + fwdZ * 0.48
            );
            const hBack = groundHeightAt(
              actor.group.position.x - fwdX * 0.48,
              actor.group.position.z - fwdZ * 0.48
            );
            const slopePitch = THREE.MathUtils.clamp(-Math.atan2(hAhead - hBack, 0.96), -0.24, 0.24);

            // 1) Relaxed 4-Beat Walk Gait (with proper swing knee/hock clearance)
            const flP = gp;
            const brP = gp + 0.45;
            const frP = gp + Math.PI;
            const blP = gp + Math.PI + 0.45;

            const walkFlHip = -Math.cos(flP) * 0.36;
            const walkFrHip = -Math.cos(frP) * 0.36;
            const walkBlHip = -Math.cos(blP) * 0.34;
            const walkBrHip = -Math.cos(brP) * 0.34;

            const walkFlKnee = Math.max(0, -Math.sin(flP)) * 0.68 + Math.max(0, Math.sin(flP)) * 0.08;
            const walkFrKnee = Math.max(0, -Math.sin(frP)) * 0.68 + Math.max(0, Math.sin(frP)) * 0.08;
            const walkBlHock = Math.max(0, Math.sin(blP)) * 0.22 - Math.max(0, -Math.sin(blP)) * 0.34;
            const walkBrHock = Math.max(0, Math.sin(brP)) * 0.22 - Math.max(0, -Math.sin(brP)) * 0.34;

            // 2) Full-Power Bounding Rotary Gallop Gait (staggered fore/hind pairs + deep swing tuck)
            const gFlP = gp;
            const gFrP = gp + 0.62;
            const gBlP = gp + Math.PI + 0.24;
            const gBrP = gp + Math.PI + 0.86;

            const evalGallopFrontHip = (p: number) => -Math.cos(p) * 0.78 - 0.04;
            const evalGallopFrontKnee = (p: number) =>
              Math.max(0, -Math.sin(p)) * 1.25 + Math.pow(Math.max(0, Math.sin(p)), 2) * 0.16;
            const evalGallopHindHip = (p: number) => -Math.cos(p) * 0.72 + 0.06;
            const evalGallopHindHock = (p: number) =>
              Math.max(0, Math.sin(p)) * 0.36 - Math.max(0, -Math.sin(p)) * 0.65;

            const moveFlHip = THREE.MathUtils.lerp(walkFlHip, evalGallopFrontHip(gFlP), sprintBlend);
            const moveFrHip = THREE.MathUtils.lerp(walkFrHip, evalGallopFrontHip(gFrP), sprintBlend);
            const moveBlHip = THREE.MathUtils.lerp(walkBlHip, evalGallopHindHip(gBlP), sprintBlend);
            const moveBrHip = THREE.MathUtils.lerp(walkBrHip, evalGallopHindHip(gBrP), sprintBlend);

            const moveFlKnee = THREE.MathUtils.lerp(walkFlKnee, evalGallopFrontKnee(gFlP), sprintBlend);
            const moveFrKnee = THREE.MathUtils.lerp(walkFrKnee, evalGallopFrontKnee(gFrP), sprintBlend);
            const moveBlHock = THREE.MathUtils.lerp(walkBlHock, evalGallopHindHock(gBlP), sprintBlend);
            const moveBrHock = THREE.MathUtils.lerp(walkBrHock, evalGallopHindHock(gBrP), sprintBlend);

            // Expressive Idle Poses (look around, snow grazing, antler shake, ear flicks, tail wags)
            const idleClock = totalElapsed * 1.2 + actor.phase;
            const earFlick = Math.pow(Math.max(0, Math.sin(totalElapsed * 1.55 + actor.phase * 2.1)), 14);
            const grazeWave =
              actor.idleMode === 'graze' && !isCheering && !isSprinting
                ? THREE.MathUtils.smoothstep(Math.sin(idleClock * 0.65), -0.1, 0.75)
                : 0;
            const shakeEnv =
              actor.idleMode === 'shake' && !isSprinting
                ? Math.pow(Math.max(0, Math.sin(totalElapsed * 0.8 + actor.phase)), 6)
                : 0;

            const idleNeckX = isCheering
              ? -0.08 + Math.sin(totalElapsed * 4.5 + actor.phase) * 0.06
              : grazeWave * 0.68 + Math.sin(idleClock * 0.9) * 0.04;
            const idleHeadX = isCheering
              ? -0.12 + Math.sin(totalElapsed * 5.0 + actor.phase) * 0.09
              : grazeWave * 0.22 +
                Math.sin(totalElapsed * 4.6 + actor.phase) * 0.055 * grazeWave +
                Math.sin(idleClock * 1.1) * 0.05;
            const idleHeadY = isCheering
              ? Math.sin(totalElapsed * 2.2 + actor.phase) * 0.16
              : Math.sin(idleClock * 0.52) * 0.32 + Math.sin(idleClock * 2.1) * 0.12 * grazeWave;
            const idleHeadZ =
              Math.sin(idleClock * 0.42 + 1.0) * 0.08 +
              Math.sin(totalElapsed * 13.0 + actor.phase) * 0.18 * shakeEnv;

            // Body suspension bounce, spine bounding pitch & aerodynamic turn bank
            const walkBodyY = Math.abs(Math.sin(gp * 2)) * 0.028;
            const gallopBodyY = 0.03 + Math.pow(Math.abs(Math.sin(gp + 0.35)), 1.35) * 0.145;
            const targetBodyY =
              THREE.MathUtils.lerp(walkBodyY, gallopBodyY, sprintBlend) * moveBlend +
              Math.sin(idleClock * 1.3) * 0.008 * (1 - moveBlend) +
              startleArc * 0.09;

            const targetBank = THREE.MathUtils.clamp(-turnRateSignal * 0.42, -0.24, 0.24) * sprintBlend;
            actor.deerBankAngle = THREE.MathUtils.damp(actor.deerBankAngle ?? 0, targetBank, 8, dt);
            const targetBodyZ = THREE.MathUtils.lerp(
              Math.sin(gp) * 0.032 * moveBlend,
              (actor.deerBankAngle ?? 0) + Math.sin(gp) * 0.022,
              sprintBlend
            );

            const gallopSpinePitch = -Math.cos(gp + 0.25) * 0.16 * sprintBlend * moveBlend;
            const targetBodyX = slopePitch + gallopSpinePitch - startleArc * 0.28;

            // Charging stretched neck + level stabilized head looking into turns
            const moveNeckX = THREE.MathUtils.lerp(
              0.08 + Math.sin(gp * 2 - 0.5) * 0.085,
              0.36 + Math.cos(gp - 0.3) * 0.12,
              sprintBlend
            );
            const moveHeadX = THREE.MathUtils.lerp(
              -0.06 - Math.sin(gp * 2 - 0.5) * 0.055,
              -0.28 - Math.cos(gp - 0.3) * 0.08,
              sprintBlend
            );
            const moveHeadY = THREE.MathUtils.lerp(
              Math.sin(gp) * 0.06,
              THREE.MathUtils.clamp(turnRateSignal * 0.36, -0.32, 0.32),
              sprintBlend
            );
            const moveHeadZ = THREE.MathUtils.lerp(
              Math.cos(gp) * 0.035,
              (actor.deerBankAngle ?? 0) * 0.45,
              sprintBlend
            );

            const targetNeckX = THREE.MathUtils.lerp(idleNeckX, moveNeckX, moveBlend) - startleArc * 0.24;
            const targetHeadX = THREE.MathUtils.lerp(idleHeadX, moveHeadX, moveBlend) + startleArc * 0.12;
            const targetHeadY = THREE.MathUtils.lerp(idleHeadY, moveHeadY, moveBlend);
            const targetHeadZ = THREE.MathUtils.lerp(idleHeadZ, moveHeadZ, moveBlend);

            if (actor.legs) {
              const grazeFrontStance = grazeWave * (1 - moveBlend);
              let flHip = THREE.MathUtils.lerp(0.03 - grazeFrontStance * 0.1, moveFlHip, moveBlend);
              let frHip = THREE.MathUtils.lerp(-0.03 + grazeFrontStance * 0.1, moveFrHip, moveBlend);
              let blHip = THREE.MathUtils.lerp(-0.02, moveBlHip, moveBlend);
              let brHip = THREE.MathUtils.lerp(0.02, moveBrHip, moveBlend);

              let flKnee = moveFlKnee * moveBlend;
              let frKnee = moveFrKnee * moveBlend;
              let blHock = moveBlHock * moveBlend;
              let brHock = moveBrHock * moveBlend;

              if (startleArc > 0.01) {
                flHip = THREE.MathUtils.lerp(flHip, -0.78, startleArc * 0.85);
                frHip = THREE.MathUtils.lerp(frHip, -0.62, startleArc * 0.85);
                blHip = THREE.MathUtils.lerp(blHip, -0.2, startleArc * 0.55);
                brHip = THREE.MathUtils.lerp(brHip, -0.15, startleArc * 0.55);
                flKnee = THREE.MathUtils.lerp(flKnee, 1.15, startleArc * 0.9);
                frKnee = THREE.MathUtils.lerp(frKnee, 0.92, startleArc * 0.9);
                blHock = THREE.MathUtils.lerp(blHock, -0.28, startleArc * 0.55);
                brHock = THREE.MathUtils.lerp(brHock, -0.24, startleArc * 0.55);
              }

              const hipDamp = sprintBlend > 0.2 || startleArc > 0.05 ? 20 : 12;
              const kneeDamp = sprintBlend > 0.2 || startleArc > 0.05 ? 22 : 14;
              actor.legs.fl.upper.rotation.x = THREE.MathUtils.damp(actor.legs.fl.upper.rotation.x, flHip, hipDamp, dt);
              actor.legs.fr.upper.rotation.x = THREE.MathUtils.damp(actor.legs.fr.upper.rotation.x, frHip, hipDamp, dt);
              actor.legs.bl.upper.rotation.x = THREE.MathUtils.damp(actor.legs.bl.upper.rotation.x, blHip, hipDamp, dt);
              actor.legs.br.upper.rotation.x = THREE.MathUtils.damp(actor.legs.br.upper.rotation.x, brHip, hipDamp, dt);

              actor.legs.fl.lower.rotation.x = THREE.MathUtils.damp(actor.legs.fl.lower.rotation.x, flKnee, kneeDamp, dt);
              actor.legs.fr.lower.rotation.x = THREE.MathUtils.damp(actor.legs.fr.lower.rotation.x, frKnee, kneeDamp, dt);
              actor.legs.bl.lower.rotation.x = THREE.MathUtils.damp(actor.legs.bl.lower.rotation.x, blHock, kneeDamp, dt);
              actor.legs.br.lower.rotation.x = THREE.MathUtils.damp(actor.legs.br.lower.rotation.x, brHock, kneeDamp, dt);
            }

            if (actor.bodyGroup) {
              actor.bodyGroup.position.y = THREE.MathUtils.damp(actor.bodyGroup.position.y, targetBodyY, 14, dt);
              actor.bodyGroup.rotation.x = THREE.MathUtils.damp(actor.bodyGroup.rotation.x, targetBodyX, 12, dt);
              actor.bodyGroup.rotation.z = THREE.MathUtils.damp(actor.bodyGroup.rotation.z, targetBodyZ, 11, dt);
            }
            if (actor.neckGroup) {
              actor.neckGroup.rotation.x = THREE.MathUtils.damp(actor.neckGroup.rotation.x, targetNeckX, 10, dt);
            }
            if (actor.headGroup) {
              actor.headGroup.rotation.x = THREE.MathUtils.damp(actor.headGroup.rotation.x, targetHeadX, 11, dt);
              actor.headGroup.rotation.y = THREE.MathUtils.damp(actor.headGroup.rotation.y, targetHeadY, 8, dt);
              actor.headGroup.rotation.z = THREE.MathUtils.damp(actor.headGroup.rotation.z, targetHeadZ, 10, dt);
            }
            if (actor.tailGroup) {
              const tailWag =
                Math.sin(totalElapsed * (7.5 + sprintBlend * 6.5) + actor.phase) *
                  (0.14 * moveBlend + (isCheering ? 0.25 : 0.06)) +
                Math.sin(totalElapsed * 14 + actor.phase) * 0.25 * earFlick;
              actor.tailGroup.rotation.z = tailWag;
              actor.tailGroup.rotation.x = THREE.MathUtils.damp(
                actor.tailGroup.rotation.x,
                -0.88 - sprintBlend * 0.42 + Math.sin(gp * 2) * 0.14 * sprintBlend - startleArc * 0.28,
                12,
                dt
              );
            }
            if (actor.leftEar && actor.rightEar) {
              const earBase = isCheering ? -0.18 : sprintBlend * 0.14;
              const earSweepX = -0.26 * sprintBlend - 0.16 * startleArc;
              actor.leftEar.rotation.x = THREE.MathUtils.damp(actor.leftEar.rotation.x, earSweepX, 12, dt);
              actor.rightEar.rotation.x = THREE.MathUtils.damp(actor.rightEar.rotation.x, earSweepX, 12, dt);
              actor.leftEar.rotation.z = 1.02 + earBase + earFlick * 0.28 + Math.sin(totalElapsed * 12) * 0.2 * shakeEnv;
              actor.rightEar.rotation.z = -1.02 - earBase - earFlick * 0.22 - Math.sin(totalElapsed * 12) * 0.2 * shakeEnv;
            }
          } else if (actor.kind === 'snowman') {
            actor.group.rotation.z = Math.sin(t * 0.5) * 0.03;
          } else if (actor.kind === 'fox') {
            if ((actor.wildlifeStartleTimer ?? 0) > 0) {
              actor.wildlifeStartleTimer = Math.max(0, (actor.wildlifeStartleTimer ?? 0) - dt);
            }
            if ((actor.wildlifeFleeTimer ?? 0) > 0) {
              actor.wildlifeFleeTimer = Math.max(0, (actor.wildlifeFleeTimer ?? 0) - dt);
            }
            const isFleeing = (actor.wildlifeFleeTimer ?? 0) > 0;
            const startleProgress =
              (actor.wildlifeStartleTimer ?? 0) > 0
                ? 1 - (actor.wildlifeStartleTimer ?? 0) / 0.28
                : 0;
            const startleArc =
              (actor.wildlifeStartleTimer ?? 0) > 0 ? Math.sin(startleProgress * Math.PI) : 0;

            const waypoints = actor.wanderWaypoints;
            let curSpeed = actor.walkSpeed ?? 0;

            if (waypoints && waypoints.length > 1) {
              actor.wanderTimer = (actor.wanderTimer ?? 0) - dt;
              const targetIdx = actor.wanderIndex ?? 0;
              const [tx, tz] = waypoints[targetIdx];
              const dx = tx - actor.group.position.x;
              const dz = tz - actor.group.position.z;
              const dist = Math.hypot(dx, dz);

              if (actor.wanderState === 'walk' || isFleeing) {
                actor.wanderState = 'walk';
                const arriveDist = isFleeing ? 0.78 : 0.48;
                if (dist < arriveDist || (actor.wanderTimer ?? 0) <= 0) {
                  if (isFleeing) {
                    // Keep bolting across waypoints continuously while startled
                    actor.wanderIndex = (targetIdx + 1) % waypoints.length;
                    actor.wanderTimer = 7.5;
                  } else {
                    actor.wanderState = 'idle';
                    actor.wanderTimer = 2.6 + ((actor.phase * 1.4) % 2.2);
                  }
                } else {
                  const startleSlowFactor =
                    (actor.wildlifeStartleTimer ?? 0) > 0.16 ? 0.4 : 1.0;
                  const targetSpeed = isFleeing
                    ? 4.65 * startleSlowFactor
                    : (actor.extraBounce ?? 0) > 0.1
                      ? 2.65
                      : 1.85;
                  const accelDamp = isFleeing ? 9.5 : 6.2;
                  const turnRate = isFleeing ? 8.6 : 5.6;
                  curSpeed = THREE.MathUtils.damp(curSpeed, targetSpeed, accelDamp, dt);
                  stepWoodlandMover(actor, tx, tz, curSpeed, turnRate, dt);
                }
              } else {
                curSpeed = THREE.MathUtils.damp(curSpeed, 0, 8.0, dt);
                if ((actor.wanderTimer ?? 0) <= 0) {
                  actor.wanderState = 'walk';
                  actor.wanderIndex = (targetIdx + 1) % waypoints.length;
                  actor.wanderTimer = 7.5 + ((actor.phase * 1.7) % 3.2);
                }
              }
            }

            if ((actor.extraBounce ?? 0) > 0) {
              actor.extraBounce = Math.max(0, (actor.extraBounce ?? 0) - dt * 1.2);
            }

            actor.walkSpeed = curSpeed;
            const fleeBlend = THREE.MathUtils.damp(
              actor.wildlifeFleeBlend ?? 0,
              isFleeing ? 1 : 0,
              isFleeing ? 10 : 5,
              dt
            );
            actor.wildlifeFleeBlend = fleeBlend;

            const moveBlend = Math.min(1, curSpeed / 1.55);
            const prevGp = actor.gaitPhase ?? actor.phase;
            const cadenceRate = THREE.MathUtils.lerp(6.4, 5.2, fleeBlend);
            actor.gaitPhase = prevGp + curSpeed * cadenceRate * dt;
            const gp = actor.gaitPhase;

            // Emit powdery paw snow kick-ups on bounding strides when startled
            if (fleeBlend > 0.45 && curSpeed > 2.6) {
              const prevBeat = Math.floor(prevGp / (Math.PI * 0.75));
              const curBeat = Math.floor(gp / (Math.PI * 0.75));
              if (curBeat !== prevBeat) {
                const fX = Math.sin(actor.group.rotation.y);
                const fZ = Math.cos(actor.group.rotation.y);
                spawnDeerHoofDust(
                  actor.group.position.x,
                  actor.baseY,
                  actor.group.position.z,
                  fX,
                  fZ,
                  1
                );
              }
            }

            // Terrain slope pitch alignment
            const fwdX = Math.sin(actor.group.rotation.y);
            const fwdZ = Math.cos(actor.group.rotation.y);
            const hAhead = groundHeightAt(
              actor.group.position.x + fwdX * 0.35,
              actor.group.position.z + fwdZ * 0.35
            );
            const hBack = groundHeightAt(
              actor.group.position.x - fwdX * 0.35,
              actor.group.position.z - fwdZ * 0.35
            );
            const slopePitch = THREE.MathUtils.clamp(-Math.atan2(hAhead - hBack, 0.7), -0.24, 0.24);

            actor.group.position.y = THREE.MathUtils.damp(
              actor.group.position.y,
              actor.baseY + startleArc * 0.22,
              22,
              dt
            );

            const foxClock = totalElapsed * 1.35 + actor.phase * 2.3;
            const idleCycle = foxClock % 7.0;
            const isSniffing = !isCheering && !isFleeing && moveBlend < 0.2 && idleCycle < 3.4;
            const sniffDip = isSniffing
              ? THREE.MathUtils.smoothstep(Math.sin((idleCycle / 3.4) * Math.PI), 0.0, 0.45)
              : 0;

            // Horizontal quadruped spine with crisp trot/gallop suspension & shock flinch
            if (actor.bodyGroup) {
              const breathe = Math.sin(foxClock * 1.8);
              const trotBobY =
                Math.abs(Math.sin(gp * 2)) * THREE.MathUtils.lerp(0.028, 0.085, fleeBlend) * moveBlend;
              const cheerBounceY = isCheering && moveBlend < 0.2
                ? Math.abs(Math.sin(totalElapsed * 6.5 + actor.phase)) * 0.045
                : 0;
              const targetBodyX =
                slopePitch +
                Math.sin(gp * 2) * THREE.MathUtils.lerp(0.045, 0.135, fleeBlend) * moveBlend +
                sniffDip * 0.14 * (1 - moveBlend) -
                startleArc * 0.24;

              actor.bodyGroup.position.y = THREE.MathUtils.damp(
                actor.bodyGroup.position.y,
                trotBobY + cheerBounceY,
                16,
                dt
              );
              actor.bodyGroup.scale.y = 1.0 + breathe * 0.018 * (1 - moveBlend);
              actor.bodyGroup.scale.x = 1.0 - breathe * 0.01 * (1 - moveBlend);
              actor.bodyGroup.rotation.x = THREE.MathUtils.damp(actor.bodyGroup.rotation.x, targetBodyX, 14, dt);
              actor.bodyGroup.rotation.z = THREE.MathUtils.damp(
                actor.bodyGroup.rotation.z,
                Math.sin(gp) * THREE.MathUtils.lerp(0.038, 0.065, fleeBlend) * moveBlend,
                12,
                dt
              );
            }

            // Articulated 2-joint quadruped trot -> frantic bounding gallop when fleeing
            if (actor.foxLegs) {
              const flP = gp;
              const brP = gp + THREE.MathUtils.lerp(0.35, 0.65, fleeBlend);
              const frP = gp + THREE.MathUtils.lerp(Math.PI, 0.48, fleeBlend);
              const blP = gp + Math.PI + THREE.MathUtils.lerp(0.35, 0.55, fleeBlend);

              const strideAmp = 1 + fleeBlend * 0.44;
              const evalFrontHip = (p: number) => -Math.cos(p) * 0.5 * strideAmp;
              const evalFrontKnee = (p: number) =>
                Math.max(0, -Math.sin(p)) * (0.74 + fleeBlend * 0.38);
              const evalHindHip = (p: number) => -Math.cos(p) * 0.46 * strideAmp;
              const evalHindHock = (p: number) =>
                -Math.max(0, -Math.sin(p)) * (0.64 + fleeBlend * 0.32);

              const idleFrontSpread = sniffDip * 0.12 * (1 - moveBlend);
              const legDamp = fleeBlend > 0.2 ? 22 : 16;
              actor.foxLegs.fl.upper.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.fl.upper.rotation.x,
                THREE.MathUtils.lerp(-idleFrontSpread, evalFrontHip(flP), moveBlend),
                legDamp,
                dt
              );
              actor.foxLegs.fr.upper.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.fr.upper.rotation.x,
                THREE.MathUtils.lerp(-idleFrontSpread * 0.5, evalFrontHip(frP), moveBlend),
                legDamp,
                dt
              );
              actor.foxLegs.bl.upper.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.bl.upper.rotation.x,
                evalHindHip(blP) * moveBlend,
                legDamp,
                dt
              );
              actor.foxLegs.br.upper.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.br.upper.rotation.x,
                evalHindHip(brP) * moveBlend,
                legDamp,
                dt
              );

              actor.foxLegs.fl.lower.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.fl.lower.rotation.x,
                evalFrontKnee(flP) * moveBlend,
                legDamp + 2,
                dt
              );
              actor.foxLegs.fr.lower.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.fr.lower.rotation.x,
                evalFrontKnee(frP) * moveBlend,
                legDamp + 2,
                dt
              );
              actor.foxLegs.bl.lower.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.bl.lower.rotation.x,
                evalHindHock(blP) * moveBlend,
                legDamp + 2,
                dt
              );
              actor.foxLegs.br.lower.rotation.x = THREE.MathUtils.damp(
                actor.foxLegs.br.lower.rotation.x,
                evalHindHock(brP) * moveBlend,
                legDamp + 2,
                dt
              );
            }

            // Articulated neck & head: lean forward sleekly while bolting, shock jerk on impact
            const idleHeadYaw = isCheering
              ? Math.sin(totalElapsed * 3.5 + actor.phase) * 0.2
              : Math.sin(foxClock * 0.65) * 0.36 + Math.sin(foxClock * 1.4) * 0.14;
            const idleHeadRoll = isSniffing
              ? Math.sin(foxClock * 2.1) * 0.14
              : Math.sin(foxClock * 0.9 + 1.2) * 0.24;

            if (actor.foxNeck) {
              const idleNeckX = isCheering
                ? -0.1 + Math.sin(totalElapsed * 6.5 + actor.phase) * 0.05
                : sniffDip * 0.56 + Math.sin(foxClock * 1.2) * 0.04;
              const trotNeckX =
                0.08 + fleeBlend * 0.26 + Math.sin(gp * 2 - 0.4) * (0.06 + fleeBlend * 0.06);
              actor.foxNeck.rotation.x = THREE.MathUtils.damp(
                actor.foxNeck.rotation.x,
                THREE.MathUtils.lerp(idleNeckX, trotNeckX, moveBlend) - startleArc * 0.22,
                14,
                dt
              );
              actor.foxNeck.rotation.y = THREE.MathUtils.damp(
                actor.foxNeck.rotation.y,
                THREE.MathUtils.lerp(idleHeadYaw * 0.35, Math.sin(gp) * 0.05, moveBlend),
                10,
                dt
              );
            }

            if (actor.headGroup) {
              const idleHeadX = isCheering
                ? -0.14 + Math.sin(totalElapsed * 7.0 + actor.phase) * 0.06
                : sniffDip * (0.24 + Math.sin(totalElapsed * 7.5 + actor.phase) * 0.08) - 0.04;
              const trotHeadX =
                -0.09 - fleeBlend * 0.18 - Math.sin(gp * 2 - 0.4) * 0.05;

              actor.headGroup.rotation.y = THREE.MathUtils.damp(
                actor.headGroup.rotation.y,
                THREE.MathUtils.lerp(idleHeadYaw * 0.65, Math.sin(gp) * 0.06, moveBlend),
                11,
                dt
              );
              actor.headGroup.rotation.x = THREE.MathUtils.damp(
                actor.headGroup.rotation.x,
                THREE.MathUtils.lerp(idleHeadX, trotHeadX, moveBlend) + startleArc * 0.16,
                14,
                dt
              );
              actor.headGroup.rotation.z = THREE.MathUtils.damp(
                actor.headGroup.rotation.z,
                THREE.MathUtils.lerp(idleHeadRoll, Math.cos(gp) * 0.04, moveBlend),
                11,
                dt
              );
            }

            // Streaming fluffy brush tail swish (flattened straight back while bolting)
            if (actor.tailGroup) {
              const tailWagSpeed = isCheering ? 12.0 : 2.6 + moveBlend * 4.4 + fleeBlend * 4.0;
              const tailWagAmp = isCheering ? 0.44 : (0.22 + moveBlend * 0.14) * (1 - fleeBlend * 0.4);
              const tailSwish = Math.sin(totalElapsed * tailWagSpeed + actor.phase) * tailWagAmp;
              const tailLift = isCheering
                ? 0.28 + Math.sin(totalElapsed * 9.0) * 0.08
                : THREE.MathUtils.lerp(
                    0.06 + Math.cos(foxClock * 1.6) * 0.06,
                    THREE.MathUtils.lerp(0.16, -0.16, fleeBlend) + Math.sin(gp * 2) * 0.07,
                    moveBlend
                  );
              actor.tailGroup.rotation.x = THREE.MathUtils.damp(actor.tailGroup.rotation.x, tailLift, 12, dt);
              actor.tailGroup.rotation.y = THREE.MathUtils.damp(actor.tailGroup.rotation.y, tailSwish, 12, dt);
              actor.tailGroup.rotation.z = THREE.MathUtils.damp(
                actor.tailGroup.rotation.z,
                Math.sin(gp) * 0.08 * moveBlend,
                10,
                dt
              );
            }

            // Independent ear twitches & pinned-back startled ears when fleeing
            if (actor.leftEar && actor.rightEar) {
              const flickL = Math.pow(Math.max(0, Math.sin(totalElapsed * 2.1 + actor.phase * 3.7)), 16);
              const flickR = Math.pow(Math.max(0, Math.sin(totalElapsed * 1.8 + actor.phase * 2.3)), 16);
              const earAlert = isCheering || moveBlend > 0.3 ? 0.12 : 0;

              actor.leftEar.rotation.z =
                0.26 - earAlert + fleeBlend * 0.14 + flickL * 0.22 + Math.sin(foxClock * 1.2) * 0.05;
              actor.rightEar.rotation.z =
                -0.26 + earAlert - fleeBlend * 0.14 - flickR * 0.22 - Math.sin(foxClock * 1.4) * 0.05;
              actor.leftEar.rotation.x =
                0.1 - earAlert * 0.5 - fleeBlend * 0.42 + startleArc * 0.18 + flickL * 0.15;
              actor.rightEar.rotation.x =
                0.1 - earAlert * 0.5 - fleeBlend * 0.42 + startleArc * 0.18 + flickR * 0.15;
            }
          } else if (actor.kind === 'bunny') {
            if ((actor.wildlifeStartleTimer ?? 0) > 0) {
              actor.wildlifeStartleTimer = Math.max(0, (actor.wildlifeStartleTimer ?? 0) - dt);
            }
            if ((actor.wildlifeFleeTimer ?? 0) > 0) {
              actor.wildlifeFleeTimer = Math.max(0, (actor.wildlifeFleeTimer ?? 0) - dt);
            }
            const isFleeing = (actor.wildlifeFleeTimer ?? 0) > 0;
            const startleProgress =
              (actor.wildlifeStartleTimer ?? 0) > 0
                ? 1 - (actor.wildlifeStartleTimer ?? 0) / 0.28
                : 0;
            const startleArc =
              (actor.wildlifeStartleTimer ?? 0) > 0 ? Math.sin(startleProgress * Math.PI) : 0;

            const fleeBlend = THREE.MathUtils.damp(
              actor.wildlifeFleeBlend ?? 0,
              isFleeing ? 1 : 0,
              isFleeing ? 11 : 5.5,
              dt
            );
            actor.wildlifeFleeBlend = fleeBlend;

            const bPhase = actor.phase * 3.1;
            const waypoints = actor.wanderWaypoints;
            let curSpeed = actor.walkSpeed ?? 0;

            let targetHopY = 0;
            let targetBodyRotX = 0;
            let targetBodyScaleY = 1.0;
            let targetBodyScaleZ = 1.0;
            let targetFrontLeftX = 0.25;
            let targetFrontRightX = 0.25;
            let targetHindRotX = 0;
            let targetFootRotX = 0;
            let targetHeadRotX = 0;
            let targetHeadRotY = 0;
            let isPeriscopeIdle = false;

            if (waypoints && waypoints.length > 1) {
              actor.wanderTimer = (actor.wanderTimer ?? 0) - dt;
              const targetIdx = actor.wanderIndex ?? 0;
              const [tx, tz] = waypoints[targetIdx];
              const dx = tx - actor.group.position.x;
              const dz = tz - actor.group.position.z;
              const dist = Math.hypot(dx, dz);

              if (actor.wanderState === 'walk' || isFleeing) {
                actor.wanderState = 'walk';
                const arriveDist = isFleeing ? 0.72 : 0.45;
                if (dist < arriveDist || (actor.wanderTimer ?? 0) <= 0) {
                  if (isFleeing) {
                    // Keep hopping rapidly between glade waypoints until calm
                    actor.wanderIndex = (targetIdx + 1) % waypoints.length;
                    actor.wanderTimer = 7.0;
                  } else {
                    actor.wanderState = 'idle';
                    actor.wanderTimer = 2.6 + ((actor.phase * 1.5) % 2.4);
                  }
                } else {
                  const hopRate = THREE.MathUtils.lerp(1.85, 3.45, fleeBlend);
                  const prevGp = actor.gaitPhase ?? actor.phase;
                  actor.gaitPhase = prevGp + dt * hopRate;
                  const hopPhase = actor.gaitPhase % 1.0;
                  const startleSlowFactor =
                    (actor.wildlifeStartleTimer ?? 0) > 0.16 ? 0.38 : 1.0;
                  const baseHopSpeed =
                    THREE.MathUtils.lerp(1.72, 4.15, fleeBlend) * startleSlowFactor;
                  const maxHopH = THREE.MathUtils.lerp(0.26, 0.44, fleeBlend);
                  const turnRate = THREE.MathUtils.lerp(7.0, 10.5, fleeBlend);

                  // Kick up snow puffs on panicked hind-leg launch
                  if (fleeBlend > 0.4 && Math.floor(prevGp) !== Math.floor(actor.gaitPhase)) {
                    const fX = Math.sin(actor.group.rotation.y);
                    const fZ = Math.cos(actor.group.rotation.y);
                    spawnDeerHoofDust(
                      actor.group.position.x,
                      actor.baseY,
                      actor.group.position.z,
                      fX,
                      fZ,
                      1
                    );
                  }

                  if (hopPhase < 0.18) {
                    // Phase A: Explosive hind takeoff push
                    const u = hopPhase / 0.18;
                    const pushCurve = Math.sin(u * Math.PI * 0.5);
                    curSpeed = THREE.MathUtils.damp(curSpeed, baseHopSpeed * (0.45 + 0.95 * pushCurve), 18, dt);

                    targetHopY = pushCurve * 0.08;
                    targetBodyRotX = -0.34 * pushCurve;
                    targetBodyScaleY = 1.0 + 0.06 * pushCurve;
                    targetBodyScaleZ = 1.0 + 0.1 * pushCurve;
                    targetHindRotX = 0.88 * pushCurve;
                    targetFootRotX = 0.55 * pushCurve;
                    targetFrontLeftX = -0.45 * pushCurve;
                    targetFrontRightX = -0.38 * pushCurve;
                    targetHeadRotX = 0.08 * pushCurve;
                  } else if (hopPhase < 0.52) {
                    // Phase B: Airborne stretch & arc apex
                    const u = (hopPhase - 0.18) / 0.34;
                    const apexSin = Math.sin(u * Math.PI);
                    curSpeed = THREE.MathUtils.damp(curSpeed, baseHopSpeed * (1.25 + 0.35 * apexSin), 16, dt);

                    targetHopY = 0.08 + apexSin * (maxHopH - 0.08);
                    targetBodyRotX = THREE.MathUtils.lerp(-0.32, 0.16, u);
                    targetBodyScaleY = 0.94;
                    targetBodyScaleZ = 1.18 + fleeBlend * 0.1;
                    targetHindRotX = THREE.MathUtils.lerp(0.92, 0.65, u);
                    targetFootRotX = THREE.MathUtils.lerp(0.52, 0.32, u);
                    targetFrontLeftX = -0.68;
                    targetFrontRightX = -0.6;
                    targetHeadRotX = -0.1;
                  } else if (hopPhase < 0.76) {
                    // Phase C: Tuck hind legs forward under belly & reach front paws to snow
                    const u = (hopPhase - 0.52) / 0.24;
                    curSpeed = THREE.MathUtils.damp(curSpeed, baseHopSpeed * (1.1 - 0.55 * u), 16, dt);

                    targetHopY = Math.max(0, (1 - u) * (maxHopH * 0.78));
                    targetBodyRotX = THREE.MathUtils.lerp(0.2, 0.08, u);
                    targetBodyScaleY = 0.96;
                    targetBodyScaleZ = THREE.MathUtils.lerp(1.14, 1.04, u);
                    targetHindRotX = THREE.MathUtils.lerp(0.65, -0.54, u);
                    targetFootRotX = THREE.MathUtils.lerp(0.32, 0.36, u);
                    targetFrontLeftX = THREE.MathUtils.lerp(-0.52, 0.32, u);
                    targetFrontRightX = THREE.MathUtils.lerp(-0.46, 0.28, u);
                    targetHeadRotX = THREE.MathUtils.lerp(-0.08, 0.1, u);
                  } else {
                    // Phase D: Cushioned landing compression & coil for next spring
                    const u = (hopPhase - 0.76) / 0.24;
                    curSpeed = THREE.MathUtils.damp(curSpeed, baseHopSpeed * 0.22, 18, dt);

                    targetHopY = 0;
                    targetBodyRotX = 0.08 * (1 - u);
                    targetBodyScaleY = 0.86 + u * 0.12;
                    targetBodyScaleZ = 1.12 - u * 0.1;
                    targetHindRotX = -0.45 * (1 - u * 0.5);
                    targetFootRotX = 0.32 * (1 - u * 0.4);
                    targetFrontLeftX = 0.36 * (1 - u * 0.3);
                    targetFrontRightX = 0.36 * (1 - u * 0.3);
                    targetHeadRotX = 0.06 * (1 - u);
                  }

                  stepWoodlandMover(actor, tx, tz, curSpeed, turnRate, dt);
                }
              } else {
                curSpeed = THREE.MathUtils.damp(curSpeed, 0, 12, dt);
                if ((actor.wanderTimer ?? 0) <= 0) {
                  actor.wanderState = 'walk';
                  actor.wanderIndex = (targetIdx + 1) % waypoints.length;
                  actor.wanderTimer = 6.5 + ((actor.phase * 1.6) % 2.8);
                }
              }
            }

            if ((actor.extraBounce ?? 0) > 0) {
              actor.extraBounce = Math.max(0, (actor.extraBounce ?? 0) - dt * 1.2);
            }

            actor.walkSpeed = curSpeed;
            const isMoving = actor.wanderState === 'walk' && curSpeed > 0.08;

            // Rapid continuous nose twitch & cheek sniffing
            if (actor.noseGroup) {
              const twitch = Math.sin(totalElapsed * 26.0 + bPhase);
              actor.noseGroup.position.y = -0.016 + twitch * 0.005;
              actor.noseGroup.scale.x = 1.0 + twitch * 0.04;
              actor.noseGroup.scale.y = 1.0 - twitch * 0.04;
            }

            // Tail quick wiggles
            if (actor.tailGroup) {
              const tailWiggle = Math.sin(totalElapsed * 18.0 + bPhase) * Math.pow(Math.max(0, Math.sin(totalElapsed * 1.3 + bPhase)), 10) * 0.24;
              actor.tailGroup.rotation.z = tailWiggle;
            }

            if (!isMoving && !isFleeing) {
              const cycleTime = (totalElapsed * 0.85 + bPhase) % 7.2;
              if (isCheering) {
                const cheerHopT = (totalElapsed * 4.2 + bPhase) % 1.0;
                const hopSine = Math.sin(cheerHopT * Math.PI);
                targetHopY = hopSine * 0.16;
                targetBodyScaleY = hopSine > 0.1 ? 1.08 : 0.92;
                targetBodyScaleZ = hopSine > 0.1 ? 0.96 : 1.06;
                targetBodyRotX = -0.28;
                targetFrontLeftX = -0.55 + Math.sin(totalElapsed * 12.0) * 0.28;
                targetFrontRightX = -0.55 - Math.sin(totalElapsed * 12.0) * 0.28;
                targetHindRotX = hopSine * 0.45;
                targetFootRotX = hopSine * 0.25;
                targetHeadRotX = -0.15;
              } else if (cycleTime < 2.2) {
                // Whisker & face grooming with alternating front paws
                const groomT = totalElapsed * 11.5 + bPhase;
                targetBodyRotX = -0.2;
                targetHopY = 0.015;
                targetBodyScaleY = 1.03;
                targetFrontLeftX = -1.05 + Math.sin(groomT) * 0.24;
                targetFrontRightX = -1.05 - Math.sin(groomT) * 0.24;
                targetHindRotX = 0.2;
                targetFootRotX = 0.04;
                targetHeadRotX = 0.24 + Math.sin(groomT * 2.0) * 0.07;
                targetHeadRotY = Math.sin(cycleTime * 1.5) * 0.14;
              } else if (cycleTime < 5.0) {
                // Ground sniffing & foraging in the snow
                const sniffT = cycleTime - 2.2;
                targetHeadRotX = 0.14 + Math.sin(sniffT * 6.5) * 0.07;
                targetHeadRotY = Math.sin(sniffT * 1.4) * 0.26;
                targetBodyScaleY = 1.0 + Math.sin(sniffT * 3.0) * 0.02;
                targetFrontLeftX = 0.25 + Math.sin(sniffT * 6.0) * 0.05;
                targetFrontRightX = 0.25 - Math.sin(sniffT * 6.0) * 0.05;
              } else {
                // Tall Periscope Stand with long hind feet planted flat on snow
                isPeriscopeIdle = true;
                targetBodyRotX = -0.44;
                targetHopY = 0.042;
                targetBodyScaleY = 1.06;
                targetBodyScaleZ = 0.96;
                targetFrontLeftX = -0.78;
                targetFrontRightX = -0.78;
                targetHindRotX = 0.38;
                targetFootRotX = 0.06;
                targetHeadRotX = -0.14 + Math.sin(cycleTime * 2.4) * 0.05;
                targetHeadRotY = Math.sin(cycleTime * 1.6) * 0.36;
              }
            }

            // Immediate vertical shock-jump on snowball hit
            targetHopY = Math.max(targetHopY, startleArc * 0.34);
            if (startleArc > 0.02) {
              targetBodyRotX -= startleArc * 0.22;
            }

            actor.group.position.y = THREE.MathUtils.damp(actor.group.position.y, actor.baseY + targetHopY, 24, dt);
            if (actor.bodyGroup) {
              actor.bodyGroup.rotation.x = THREE.MathUtils.damp(actor.bodyGroup.rotation.x, targetBodyRotX, 16, dt);
              actor.bodyGroup.scale.y = THREE.MathUtils.damp(actor.bodyGroup.scale.y, targetBodyScaleY, 18, dt);
              actor.bodyGroup.scale.z = THREE.MathUtils.damp(actor.bodyGroup.scale.z, targetBodyScaleZ, 18, dt);
            }
            if (actor.bunnyFrontLegs) {
              actor.bunnyFrontLegs.left.rotation.x = THREE.MathUtils.damp(
                actor.bunnyFrontLegs.left.rotation.x,
                targetFrontLeftX,
                18,
                dt
              );
              actor.bunnyFrontLegs.right.rotation.x = THREE.MathUtils.damp(
                actor.bunnyFrontLegs.right.rotation.x,
                targetFrontRightX,
                18,
                dt
              );
            } else if (actor.frontPaws) {
              actor.frontPaws.rotation.x = THREE.MathUtils.damp(actor.frontPaws.rotation.x, targetFrontLeftX, 16, dt);
            }
            if (actor.bunnyHindLegs) {
              actor.bunnyHindLegs.left.rotation.x = THREE.MathUtils.damp(
                actor.bunnyHindLegs.left.rotation.x,
                targetHindRotX,
                18,
                dt
              );
              actor.bunnyHindLegs.right.rotation.x = THREE.MathUtils.damp(
                actor.bunnyHindLegs.right.rotation.x,
                targetHindRotX,
                18,
                dt
              );
              actor.bunnyHindLegs.leftFoot.rotation.x = THREE.MathUtils.damp(
                actor.bunnyHindLegs.leftFoot.rotation.x,
                targetFootRotX,
                18,
                dt
              );
              actor.bunnyHindLegs.rightFoot.rotation.x = THREE.MathUtils.damp(
                actor.bunnyHindLegs.rightFoot.rotation.x,
                targetFootRotX,
                18,
                dt
              );
            }
            if (actor.headGroup) {
              actor.headGroup.rotation.x = THREE.MathUtils.damp(actor.headGroup.rotation.x, targetHeadRotX, 14, dt);
              actor.headGroup.rotation.y = THREE.MathUtils.damp(actor.headGroup.rotation.y, targetHeadRotY, 12, dt);
            }

            // Tall ears independent twitch, swivel, & swept-back wind tuck during panicked bounds
            if (actor.leftEar && actor.rightEar) {
              const earFlickL = Math.pow(Math.max(0, Math.sin(totalElapsed * 2.3 + bPhase)), 18);
              const earFlickR = Math.pow(Math.max(0, Math.sin(totalElapsed * 1.9 + bPhase * 1.7)), 18);
              const earAlert = (isCheering || isPeriscopeIdle) ? 0.22 : 0;
              const hopEarSweep =
                isMoving || fleeBlend > 0.05
                  ? THREE.MathUtils.lerp(-0.28, -0.78, fleeBlend) - Math.min(0.28, targetHopY * 1.2)
                  : 0;

              actor.leftEar.rotation.z = 0.18 - earAlert * 0.5 + earFlickL * 0.25;
              actor.rightEar.rotation.z = -0.32 + earAlert * 0.5 - earFlickR * 0.25;
              actor.leftEar.rotation.x = hopEarSweep + startleArc * 0.25;
              actor.rightEar.rotation.x = hopEarSweep + startleArc * 0.25;
              actor.leftEar.rotation.y = Math.sin(totalElapsed * 1.4 + bPhase) * 0.18;
              actor.rightEar.rotation.y = Math.cos(totalElapsed * 1.6 + bPhase) * 0.18;
            }
          } else if (actor.kind === 'owl') {
            const oPhase = actor.phase * 2.7;
            if ((actor.owlAlertTimer ?? 0) > 0) {
              actor.owlAlertTimer = Math.max(0, (actor.owlAlertTimer ?? 0) - dt);
            }
            if ((actor.extraBounce ?? 0) > 0) {
              actor.extraBounce = Math.max(0, (actor.extraBounce ?? 0) - dt * 2.4);
            }

            if (actor.owlFlight) {
              const fl = actor.owlFlight;
              if (fl.delay > 0) {
                fl.delay = Math.max(0, fl.delay - dt);
                // Crouch, lean toward takeoff vector & start unfolding wings
                const readyT = 1 - fl.delay / 0.14;
                actor.owlWingFold = THREE.MathUtils.damp(actor.owlWingFold ?? 0, 0.58 * readyT, 20, dt);

                const aimYaw = Math.atan2(fl.c1x - fl.fromX, fl.c1z - fl.fromZ);
                let aimDiff = aimYaw - actor.group.rotation.y;
                while (aimDiff > Math.PI) aimDiff -= Math.PI * 2;
                while (aimDiff < -Math.PI) aimDiff += Math.PI * 2;
                actor.group.rotation.y += aimDiff * Math.min(1, dt * 14);

                if (actor.bodyGroup) {
                  actor.bodyGroup.scale.set(
                    1 + readyT * 0.05,
                    1 - readyT * 0.1,
                    1 + readyT * 0.05
                  );
                  actor.bodyGroup.rotation.x = THREE.MathUtils.damp(
                    actor.bodyGroup.rotation.x,
                    0.26,
                    18,
                    dt
                  );
                }
                const spread = actor.owlWingFold;
                if (actor.leftWing && actor.rightWing) {
                  actor.leftWing.rotation.set(
                    THREE.MathUtils.lerp(-0.48, -0.05, spread),
                    THREE.MathUtils.lerp(-0.38, -0.06, spread),
                    THREE.MathUtils.lerp(1.32, -0.58, spread)
                  );
                  actor.rightWing.rotation.set(
                    THREE.MathUtils.lerp(-0.48, -0.05, spread),
                    THREE.MathUtils.lerp(0.38, 0.06, spread),
                    THREE.MathUtils.lerp(-1.32, 0.58, spread)
                  );
                }
                if (actor.owlWingOuterL && actor.owlWingOuterR) {
                  actor.owlWingOuterL.rotation.set(
                    0.05 * (1 - spread),
                    THREE.MathUtils.lerp(-0.18, -0.18, spread),
                    THREE.MathUtils.lerp(-0.22, 0.25, spread)
                  );
                  actor.owlWingOuterR.rotation.set(
                    0.05 * (1 - spread),
                    THREE.MathUtils.lerp(0.18, 0.18, spread),
                    THREE.MathUtils.lerp(0.22, -0.25, spread)
                  );
                }
              } else {
                fl.t += dt;
                const u = Math.min(1, fl.t / fl.duration);
                const inv = 1 - u;

                // Cubic Bezier trajectory P0 -> C1 -> C2 -> P3
                const b0 = inv * inv * inv;
                const b1 = 3 * inv * inv * u;
                const b2 = 3 * inv * u * u;
                const b3 = u * u * u;

                const curX = b0 * fl.fromX + b1 * fl.c1x + b2 * fl.c2x + b3 * fl.toX;
                const curY = b0 * fl.fromY + b1 * fl.c1y + b2 * fl.c2y + b3 * fl.toY;
                const curZ = b0 * fl.fromZ + b1 * fl.c1z + b2 * fl.c2z + b3 * fl.toZ;
                actor.group.position.set(curX, curY, curZ);

                // Exact analytic Bezier tangent for natural forward-facing flight yaw
                const d0 = -3 * inv * inv;
                const d1 = 3 * inv * inv - 6 * inv * u;
                const d2 = 6 * inv * u - 3 * u * u;
                const d3 = 3 * u * u;
                const tanX = d0 * fl.fromX + d1 * fl.c1x + d2 * fl.c2x + d3 * fl.toX;
                const tanY = d0 * fl.fromY + d1 * fl.c1y + d2 * fl.c2y + d3 * fl.toY;
                const tanZ = d0 * fl.fromZ + d1 * fl.c1z + d2 * fl.c2z + d3 * fl.toZ;

                const travelYaw = Math.atan2(tanX, tanZ);
                const landBlend = THREE.MathUtils.smoothstep(u, 0.78, 1.0);
                let yawDiff = fl.toRotY - travelYaw;
                while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
                while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
                actor.group.rotation.y = travelYaw + yawDiff * landBlend;

                // Aerodynamic body pitch: forward cruise tilt -> upright landing brake flare
                const flatTan = Math.max(0.25, Math.hypot(tanX, tanZ));
                const climbAngle = Math.atan2(tanY, flatTan);
                const cruisePitch = THREE.MathUtils.clamp(-0.34 - climbAngle * 0.25, -0.52, -0.16);
                const flareEnv = THREE.MathUtils.smoothstep(u, 0.7, 0.96);
                const targetBodyPitch = THREE.MathUtils.lerp(cruisePitch, 0.36, flareEnv);
                const bankEnv = Math.sin(Math.PI * u);
                const bankRoll =
                  fl.bankSide * 0.22 * bankEnv * (1 - THREE.MathUtils.smoothstep(u, 0.65, 0.92));

                if (actor.bodyGroup) {
                  actor.bodyGroup.scale.set(1, 1, 1);
                  actor.bodyGroup.rotation.x = THREE.MathUtils.damp(
                    actor.bodyGroup.rotation.x,
                    targetBodyPitch,
                    12,
                    dt
                  );
                  actor.bodyGroup.rotation.z = THREE.MathUtils.damp(
                    actor.bodyGroup.rotation.z,
                    bankRoll,
                    10,
                    dt
                  );
                }

                // Owl stabilizes head level toward landing perch (vestibulo-ocular reflex)
                if (actor.headGroup) {
                  actor.headGroup.rotation.x = THREE.MathUtils.damp(
                    actor.headGroup.rotation.x,
                    -targetBodyPitch * 0.82 - 0.06,
                    14,
                    dt
                  );
                  actor.headGroup.rotation.y = THREE.MathUtils.damp(
                    actor.headGroup.rotation.y,
                    0,
                    12,
                    dt
                  );
                  actor.headGroup.rotation.z = THREE.MathUtils.damp(
                    actor.headGroup.rotation.z,
                    -bankRoll * 0.68,
                    12,
                    dt
                  );
                  actor.headGroup.position.y = 0.455;
                }

                // Asymmetric Bird Wingbeat Cycle: strong fast downstroke (42%) + feathered upstroke (58%)
                // Phase 1 (u 0..0.44): climb flaps | Phase 2 (u 0.44..0.72): silent glide | Phase 3 (u 0.72..1): braking flaps
                const glideEnv =
                  THREE.MathUtils.smoothstep(u, 0.4, 0.5) *
                  (1 - THREE.MathUtils.smoothstep(u, 0.68, 0.78));
                const flapAmp = 1 - glideEnv * 0.92;
                const brakeBoost = THREE.MathUtils.smoothstep(u, 0.72, 0.9) * (1 - THREE.MathUtils.smoothstep(u, 0.92, 1.0));

                const flapFreq = 18.5 + brakeBoost * 5.0;
                const rawPhase = fl.startFlap + fl.t * flapFreq;
                const cycle = ((rawPhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);

                let stroke = 0; // +1 at top of upstroke, -1 at bottom of downstroke
                let isUpstroke = 0;
                if (cycle < 0.42) {
                  const s = cycle / 0.42;
                  stroke = Math.cos(s * Math.PI);
                  isUpstroke = 0;
                } else {
                  const s = (cycle - 0.42) / 0.58;
                  stroke = -Math.cos(s * Math.PI);
                  isUpstroke = Math.sin(s * Math.PI);
                }

                const spreadTarget = 1 - THREE.MathUtils.smoothstep(u, 0.91, 1.0);
                actor.owlWingFold = THREE.MathUtils.damp(
                  actor.owlWingFold ?? 1,
                  spreadTarget,
                  18,
                  dt
                );
                const sp = actor.owlWingFold;

                // Flap angle around horizontal flight plane (positive = UP, negative = DOWN)
                const glideDihedral = 0.16 * glideEnv;
                const flapAngle =
                  (0.1 + stroke * 0.62 * flapAmp + glideDihedral) * (1 - brakeBoost * 0.15);
                const wingPitch =
                  (0.12 - isUpstroke * 0.34 * flapAmp) * (1 - glideEnv * 0.7) -
                  brakeBoost * 0.25;
                const wingSweep = 0.08 + glideEnv * 0.14 + isUpstroke * 0.12 * flapAmp;
                const wristBend =
                  (stroke * 0.24 - isUpstroke * 0.58) * flapAmp + 0.06 * glideEnv;
                const wristSweep = 0.06 + isUpstroke * 0.34 * flapAmp + glideEnv * 0.08;

                if (actor.leftWing && actor.rightWing) {
                  actor.leftWing.rotation.set(
                    THREE.MathUtils.lerp(-0.48, wingPitch, sp),
                    THREE.MathUtils.lerp(-0.38, -wingSweep, sp),
                    THREE.MathUtils.lerp(1.32, -flapAngle, sp)
                  );
                  actor.rightWing.rotation.set(
                    THREE.MathUtils.lerp(-0.48, wingPitch, sp),
                    THREE.MathUtils.lerp(0.38, wingSweep, sp),
                    THREE.MathUtils.lerp(-1.32, flapAngle, sp)
                  );
                }
                if (actor.owlWingOuterL && actor.owlWingOuterR) {
                  actor.owlWingOuterL.rotation.set(
                    0.05 * (1 - sp),
                    THREE.MathUtils.lerp(-0.18, -wristSweep, sp),
                    THREE.MathUtils.lerp(-0.22, -wristBend, sp)
                  );
                  actor.owlWingOuterR.rotation.set(
                    0.05 * (1 - sp),
                    THREE.MathUtils.lerp(0.18, wristSweep, sp),
                    THREE.MathUtils.lerp(0.22, wristBend, sp)
                  );
                }

                // Tail fans wide during glide and pitches down as airbrake during landing flare
                if (actor.tailGroup) {
                  const tailSpread = 1 + 0.52 * sp * (0.65 + 0.35 * glideEnv + 0.25 * flareEnv);
                  actor.tailGroup.scale.set(tailSpread, 1, 1);
                  actor.tailGroup.rotation.x = 0.32 + 0.22 * sp + flareEnv * 0.36;
                }

                // Talons tuck cleanly backward during cruise (+0.78), then swing forward (-0.64) to grasp perch
                if (actor.owlLegsGroup) {
                  const legPose = THREE.MathUtils.lerp(
                    0.78,
                    -0.64,
                    THREE.MathUtils.smoothstep(u, 0.68, 0.94)
                  );
                  actor.owlLegsGroup.rotation.x = legPose * (1 - THREE.MathUtils.smoothstep(u, 0.94, 1.0));
                }

                if (actor.leftEar && actor.rightEar) {
                  actor.leftEar.rotation.x = -0.24 - 0.35 * sp;
                  actor.rightEar.rotation.x = -0.24 - 0.35 * sp;
                }

                if (u >= 1) {
                  actor.group.position.set(fl.toX, fl.toY, fl.toZ);
                  actor.group.rotation.y = fl.toRotY;
                  actor.baseY = fl.toY;
                  actor.baseRotY = fl.toRotY;
                  actor.extraBounce = 0.72;
                  actor.owlWingFold = 0.18;
                  actor.owlFlight = null;
                  if (actor.tailGroup) actor.tailGroup.scale.set(1, 1, 1);
                  if (actor.owlLegsGroup) actor.owlLegsGroup.rotation.x = 0;
                  if (actor.bodyGroup) actor.bodyGroup.rotation.set(0, 0, 0);
                }
              }
            } else {
              const owlTime = totalElapsed * 0.6 + oPhase;

              // Staccato saccadic head turns: discrete gaze targets with rapid snap transitions
              const stepIndex = Math.floor(owlTime);
              const stepFrac = owlTime - stepIndex;
              const gazeAngles = [0, 0.58, -0.72, 1.15, -0.32, 0.46, -1.05, 0];
              const fromAngle = gazeAngles[stepIndex % gazeAngles.length];
              const toAngle = gazeAngles[(stepIndex + 1) % gazeAngles.length];

              // Snap transition in first 20% of window, then freeze and focus
              const snapT = THREE.MathUtils.smoothstep(stepFrac, 0.0, 0.2);
              const saccadicYaw = THREE.MathUtils.lerp(fromAngle, toAngle, snapT);

              // Depth-judging curious head bob & head tilt
              const bobCycle = Math.sin(totalElapsed * 1.55 + oPhase);
              const headBobY = 0.455 + (Math.abs(bobCycle) > 0.72 ? Math.sin(totalElapsed * 4.4) * 0.014 : 0);
              const headTiltZ = Math.sin(totalElapsed * 1.05 + oPhase) * 0.14;
              const headPitchX = -0.04 + Math.sin(totalElapsed * 2.1 + oPhase) * 0.05;

              const landDip = Math.sin((actor.extraBounce ?? 0) * Math.PI) * 0.045;
              actor.group.position.y = actor.baseY - landDip * 0.35;

              if (actor.headGroup) {
                const targetYaw = isCheering ? Math.sin(totalElapsed * 4.5) * 0.24 : saccadicYaw;
                const targetPitch = isCheering ? -0.14 : headPitchX;
                actor.headGroup.rotation.y = THREE.MathUtils.damp(actor.headGroup.rotation.y, targetYaw, 14, dt);
                actor.headGroup.rotation.x = THREE.MathUtils.damp(actor.headGroup.rotation.x, targetPitch, 12, dt);
                actor.headGroup.rotation.z = THREE.MathUtils.damp(actor.headGroup.rotation.z, headTiltZ, 10, dt);
                actor.headGroup.position.y = THREE.MathUtils.damp(actor.headGroup.position.y, headBobY - landDip * 0.4, 14, dt);
              }

              // Natural eyelid blink every ~3.4s (with occasional cozy double-blink)
              if (actor.leftEyelid && actor.rightEyelid) {
                const blinkPhase = (totalElapsed + oPhase * 1.3) % 3.4;
                const blinkA = blinkPhase < 0.18 ? Math.sin((blinkPhase / 0.18) * Math.PI) : 0;
                const blinkB =
                  blinkPhase > 0.28 && blinkPhase < 0.44 && Math.floor((totalElapsed + oPhase) / 3.4) % 3 === 0
                    ? Math.sin(((blinkPhase - 0.28) / 0.16) * Math.PI)
                    : 0;
                const lidRot = THREE.MathUtils.lerp(-1.04, 0.64, Math.max(blinkA, blinkB));
                actor.leftEyelid.rotation.x = lidRot;
                actor.rightEyelid.rotation.x = lidRot;
              }

              // Expressive ear tufts (perk upright when alert or cheering)
              if (actor.leftEar && actor.rightEar) {
                const alertAmt = Math.min(1, (actor.owlAlertTimer ?? 0) * 1.4 + (isCheering ? 0.65 : 0));
                const earTwitch = Math.pow(Math.max(0, Math.sin(totalElapsed * 2.1 + oPhase)), 18) * 0.14;
                actor.leftEar.rotation.z = THREE.MathUtils.damp(actor.leftEar.rotation.z, 0.44 - alertAmt * 0.22 - earTwitch, 12, dt);
                actor.rightEar.rotation.z = THREE.MathUtils.damp(actor.rightEar.rotation.z, -0.44 + alertAmt * 0.22 + earTwitch, 12, dt);
                actor.leftEar.rotation.x = THREE.MathUtils.damp(actor.leftEar.rotation.x, -0.24 + alertAmt * 0.18, 12, dt);
                actor.rightEar.rotation.x = THREE.MathUtils.damp(actor.rightEar.rotation.x, -0.24 + alertAmt * 0.18, 12, dt);
              }

              // Feather mantle breathing & landing settle
              if (actor.bodyGroup) {
                const breathe = Math.sin(totalElapsed * 1.5 + oPhase);
                actor.bodyGroup.scale.y = 1.0 + breathe * 0.02 - landDip * 1.2;
                actor.bodyGroup.scale.x = 1.0 - breathe * 0.012 + landDip * 0.8;
                actor.bodyGroup.rotation.x = THREE.MathUtils.damp(actor.bodyGroup.rotation.x, 0.05, 12, dt);
                actor.bodyGroup.rotation.z = THREE.MathUtils.damp(actor.bodyGroup.rotation.z, 0, 12, dt);
              }

              // Wing ruffle / flutter cycle smoothly unfolding from perched side-tuck pose
              if (actor.leftWing && actor.rightWing) {
                const ruffleSignal = Math.sin(totalElapsed * 0.52 + oPhase);
                const ruffleEnv = THREE.MathUtils.smoothstep(ruffleSignal, 0.7, 0.96);
                const ruffleFlutter = Math.max(0, Math.sin(totalElapsed * 14.0)) * 0.18 * ruffleEnv;
                const landSettleWing = (actor.extraBounce ?? 0) * 0.25;
                const cheerFlutter = isCheering ? 0.28 + Math.sin(totalElapsed * 11.0 + oPhase) * 0.16 : 0;

                const targetSpread = Math.min(0.65, ruffleFlutter + cheerFlutter + landSettleWing);
                actor.owlWingFold = THREE.MathUtils.damp(actor.owlWingFold ?? 0, targetSpread, 12, dt);
                const sp = actor.owlWingFold;

                actor.leftWing.rotation.x = THREE.MathUtils.lerp(-0.48, 0.02, sp);
                actor.rightWing.rotation.x = THREE.MathUtils.lerp(-0.48, 0.02, sp);
                actor.leftWing.rotation.y = THREE.MathUtils.lerp(-0.38, -0.08, sp);
                actor.rightWing.rotation.y = THREE.MathUtils.lerp(0.38, 0.08, sp);
                actor.leftWing.rotation.z = THREE.MathUtils.lerp(1.32, 0.18, sp);
                actor.rightWing.rotation.z = THREE.MathUtils.lerp(-1.32, -0.18, sp);

                if (actor.owlWingOuterL && actor.owlWingOuterR) {
                  actor.owlWingOuterL.rotation.set(
                    0.05 * (1 - sp),
                    THREE.MathUtils.lerp(-0.18, -0.12, sp),
                    THREE.MathUtils.lerp(-0.22, 0.06, sp)
                  );
                  actor.owlWingOuterR.rotation.set(
                    0.05 * (1 - sp),
                    THREE.MathUtils.lerp(0.18, 0.12, sp),
                    THREE.MathUtils.lerp(0.22, -0.06, sp)
                  );
                }
              }

              if (actor.tailGroup) {
                actor.tailGroup.scale.set(1, 1, 1);
                actor.tailGroup.rotation.x = THREE.MathUtils.damp(
                  actor.tailGroup.rotation.x,
                  0.3 + Math.sin(totalElapsed * 1.5 + oPhase) * 0.04,
                  10,
                  dt
                );
              }
              if (actor.owlLegsGroup) {
                actor.owlLegsGroup.rotation.x = THREE.MathUtils.damp(actor.owlLegsGroup.rotation.x, 0, 14, dt);
              }
            }
          }
        }

        // Occasional natural autonomous owl perch hop to an empty perch when all owls are resting
        owlAutoHopTimer -= dt;
        if (owlAutoHopTimer <= 0) {
          owlAutoHopTimer = 18.0 + Math.random() * 9.0;
          if (owlActors.every((o) => !o.owlFlight)) {
            const mover = owlActors[Math.floor(Math.random() * owlActors.length)];
            const freeIndices: number[] = [];
            for (let pIdx = 0; pIdx < owlPerches.length; pIdx++) {
              if (!owlActors.some((o) => o.owlPerchIndex === pIdx)) freeIndices.push(pIdx);
            }
            if (mover && freeIndices.length > 0) {
              const targetIdx = freeIndices[Math.floor(Math.random() * freeIndices.length)];
              const target = owlPerches[targetIdx];
              const bankSide = target.x - mover.group.position.x >= 0 ? 1 : -1;
              launchOwlFlight(mover, targetIdx, 0.14, bankSide, 0);
            }
          }
        }

        // Spatial proximity creature vocalizations (only active once audio is unlocked)
        if (roletaAudio.isReady()) {
          const isFestiveNow = spinPhase === 'spinning' || celebrateTimer > 0;
          for (let i = 0; i < animatedActors.length; i++) {
            const actor = animatedActors[i];
            if (actor.kind === 'snowman') continue;

            actorSoundTimers[i] -= dt;
            if (actor.kind === 'owl' && actor.owlFlight && actorSoundTimers[i] > 0.65) {
              actorSoundTimers[i] = 0.35;
            }
            if (actorSoundTimers[i] <= 0) {
              if (actor.kind === 'elf') {
                actorSoundTimers[i] = isFestiveNow
                  ? 1.4 + Math.random() * 1.6
                  : 2.3 + Math.random() * 3.1;
              } else if (actor.kind === 'reindeer') {
                actorSoundTimers[i] =
                  actor.wanderState === 'walk'
                    ? 1.8 + Math.random() * 2.0
                    : 2.9 + Math.random() * 3.8;
              } else if (actor.kind === 'fox') {
                actorSoundTimers[i] = 2.8 + Math.random() * 4.0;
              } else if (actor.kind === 'bunny') {
                actorSoundTimers[i] =
                  actor.wanderState === 'walk'
                    ? 1.7 + Math.random() * 2.0
                    : 2.4 + Math.random() * 3.4;
              } else if (actor.kind === 'owl') {
                actorSoundTimers[i] = actor.owlFlight
                  ? 0.55 + Math.random() * 0.35
                  : 4.2 + Math.random() * 5.0;
              }
              triggerActorSoundNow(actor, false, isFestiveNow);
            }
          }

          hearthCrackleTimer -= dt;
          if (hearthCrackleTimer <= 0) {
            hearthCrackleTimer = 0.52 + Math.random() * 0.68;
            const fireSp = computeSpatialPointAudio(fireX, fireY + 0.45, fireZ, 1.8, 10.5);
            if (fireSp) {
              roletaAudio.playCampfireCrackle(fireSp.pan, fireSp.vol);
            }
          }

          wheelSparkleTimer -= dt;
          if (wheelSparkleTimer <= 0) {
            wheelSparkleTimer = isFestiveNow ? 2.6 + Math.random() * 2.2 : 5.4 + Math.random() * 4.5;
            const wheelSp = computeSpatialPointAudio(0, 3.2, 0, 3.2, 13.0);
            if (wheelSp) {
              roletaAudio.playMagicalSparkle(wheelSp.pan, wheelSp.vol * (isFestiveNow ? 1.0 : 0.72));
            }
          }
        }

        // 4. Falling & swirling blizzard snow particles, physical globe shake, chimney smoke & perimeter mist
        snowGlobe.update(totalElapsed);
        for (let h = 0; h < villageHouses.length; h++) {
          villageHouses[h].updateSmoke(totalElapsed);
        }
        mistPoints.rotation.y = totalElapsed * (0.014 + snowSwirl * 0.42);

        // Snow globe rocking/bouncing spring dynamics around waist pivot
        if (cameraModeRef.current !== 'outside' && shakeEnergy > 0.001) {
          shakeEnergy *= Math.exp(-3.5 * dt);
        }
        if (shakeEnergy > 0.001 || Math.abs(manualTiltX) > 0.001 || Math.abs(manualTiltZ) > 0.001 || Math.abs(manualBounceY) > 0.001) {
          shakeEnergy *= Math.exp(-2.6 * dt);
          if (shakeEnergy < 0.003) shakeEnergy = 0;
          shakePhase += dt * (15.5 + shakeEnergy * 5.2);

          if (!isDragShaking) {
            manualTiltX = THREE.MathUtils.damp(manualTiltX, 0, 10, dt);
            manualTiltZ = THREE.MathUtils.damp(manualTiltZ, 0, 10, dt);
            manualBounceY = THREE.MathUtils.damp(manualBounceY, 0, 10, dt);
          }

          const targetRotZ = Math.sin(shakePhase) * 0.115 * shakeEnergy + manualTiltZ;
          const targetRotX = Math.cos(shakePhase * 0.87) * 0.068 * shakeEnergy + manualTiltX;
          const targetPosX = Math.sin(shakePhase * 0.95) * 1.45 * shakeEnergy;
          const targetPosY =
            GLOBE_PIVOT_Y +
            Math.abs(Math.sin(shakePhase * 1.08)) * 1.85 * shakeEnergy +
            manualBounceY;

          globePivot.rotation.z = THREE.MathUtils.damp(globePivot.rotation.z, targetRotZ, 22, dt);
          globePivot.rotation.x = THREE.MathUtils.damp(globePivot.rotation.x, targetRotX, 22, dt);
          globePivot.position.x = THREE.MathUtils.damp(globePivot.position.x, targetPosX, 22, dt);
          globePivot.position.y = THREE.MathUtils.damp(globePivot.position.y, targetPosY, 22, dt);
        } else {
          globePivot.rotation.z = THREE.MathUtils.damp(globePivot.rotation.z, 0, 12, dt);
          globePivot.rotation.x = THREE.MathUtils.damp(globePivot.rotation.x, 0, 12, dt);
          globePivot.position.x = THREE.MathUtils.damp(globePivot.position.x, 0, 12, dt);
          globePivot.position.y = THREE.MathUtils.damp(globePivot.position.y, GLOBE_PIVOT_Y, 12, dt);
        }

        // Swirl & extra snowfall decay + point size boost while shaken snow fills the dome
        if (snowSwirl > 0) {
          snowSwirl = Math.max(0, snowSwirl - dt * 0.24);
        }
        if (extraSnowIntensity > 0) {
          extraSnowIntensity = Math.max(0, extraSnowIntensity - dt * 0.052);
        }

        // Update constant forest winter breeze & snow-globe shake spring-whip response
        treeWindPhase += dt * (1.0 + Math.min(0.45, snowSwirl * 0.25));
        treeGustPhase += dt * (0.72 + Math.min(0.35, snowSwirl * 0.2));
        const whipTargetX = THREE.MathUtils.clamp(-globePivot.rotation.z * 1.65, -0.34, 0.34);
        const whipTargetZ = THREE.MathUtils.clamp(globePivot.rotation.x * 1.65, -0.34, 0.34);
        treeWhipVelX += ((whipTargetX - treeWhipX) * 22 - treeWhipVelX * 6.4) * dt;
        treeWhipVelZ += ((whipTargetZ - treeWhipZ) * 22 - treeWhipVelZ * 6.4) * dt;
        treeWhipX = THREE.MathUtils.clamp(treeWhipX + treeWhipVelX * dt, -0.38, 0.38);
        treeWhipZ = THREE.MathUtils.clamp(treeWhipZ + treeWhipVelZ * dt, -0.38, 0.38);

        treeWindUniforms.uWindTime.value = treeWindPhase;
        treeWindUniforms.uGustTime.value = treeGustPhase;
        treeWindUniforms.uWindStrength.value = 1.0 + Math.min(0.65, snowSwirl * 0.42);
        treeWindUniforms.uShakeSwirl.value = Math.min(0.8, snowSwirl * 0.45);
        treeWindUniforms.uWhipX.value = treeWhipX;
        treeWindUniforms.uWhipZ.value = treeWhipZ;

        const outsideFlakeBoost = 0.28 * outsideVisualBlend;
        snowPointsMat.size =
          snowBaseSize +
          0.08 * outsideVisualBlend +
          Math.min(0.18, snowSwirl * 0.07) +
          outsideFlakeBoost * Math.min(1, extraSnowIntensity);
        snowPointsMat.opacity = Math.min(0.98, 0.84 + extraSnowIntensity * 0.14);
        const fallBoost = 1 + extraSnowIntensity * 0.45;

        // Realistic volumetric liquid-suspended snowfall & 3D fluid eddies (fills center & whole interior)
        const turbulence = Math.min(2.2, snowSwirl);
        const eddyStrength = turbulence * 3.4;
        const fluidDrag = Math.exp(-(1.65 + (turbulence > 0.05 ? 0.5 : 0)) * dt);
        const maxContainR = SNOW_GLOBE_SPHERE_R - 1.65;

        const stepSnowBuffer = (
          positions: Float32Array,
          velocities: Float32Array,
          speeds: Float32Array,
          maxY: Float32Array,
          count: number,
          phaseSeedOffset: number,
          isExtraLayer: boolean
        ) => {
          for (let i = 0; i < count; i++) {
            const idx = i * 3;
            let px = positions[idx];
            let py = positions[idx + 1];
            let pz = positions[idx + 2];
            let vx = velocities[idx];
            let vy = velocities[idx + 1];
            let vz = velocities[idx + 2];
            const seed = i + phaseSeedOffset;

            // 1. Apply water/glycerin viscous drag to shake momentum
            vx *= fluidDrag;
            vy *= fluidDrag;
            vz *= fluidDrag;

            // 2. Multi-pocket 3D fluid eddies when shaken (no centrifugal wall-spin)
            if (eddyStrength > 0.03) {
              const eddyX = Math.sin(py * 0.21 + pz * 0.14 + totalElapsed * 1.45 + seed * 0.37);
              const eddyZ = Math.cos(py * 0.19 - px * 0.15 + totalElapsed * 1.35 + seed * 0.53);
              const eddyY = Math.sin(px * 0.17 + pz * 0.17 + totalElapsed * 1.6 + seed * 0.29);
              vx += eddyX * eddyStrength * dt;
              vz += eddyZ * eddyStrength * dt;
              vy += (eddyY * eddyStrength * 0.72 + turbulence * 0.55) * dt;
            }

            // 3. Soft individual snowflake flutter & natural downward settling in liquid
            const flutterX = Math.sin(totalElapsed * 1.25 + seed * 0.73) * (0.28 + extraSnowIntensity * 0.25);
            const flutterZ = Math.cos(totalElapsed * 1.05 + seed * 0.91) * (0.28 + extraSnowIntensity * 0.25);
            const targetFall = -speeds[i] * fallBoost;
            vy += (targetFall - vy) * Math.min(1, dt * 1.55);

            px += (vx + flutterX) * dt;
            py += vy * dt;
            pz += (vz + flutterZ) * dt;

            // 4. Ground contact: respawn evenly across full interior ceiling or settle softly as storm fades
            if (py < 0.14) {
              if (isExtraLayer && extraSnowIntensity < 0.2) {
                py = 0.14;
                vx *= 0.2;
                vy = 0;
                vz *= 0.2;
              } else if (turbulence > 0.32) {
                // Convective floor lift keeps shaken snow drifting throughout center & village
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.sqrt(Math.random()) * (SNOW_GLOBE_RADIUS - 3.2);
                const roof = sampleDomeRoofAt(rad);
                maxY[i] = roof;
                px = Math.cos(ang) * rad;
                pz = Math.sin(ang) * rad;
                py = 0.22 + Math.random() * Math.min(6.0, roof * 0.25);
                vy = 1.8 + Math.random() * 3.8 * Math.min(1.2, turbulence);
              } else {
                const ang = Math.random() * Math.PI * 2;
                const rad = Math.sqrt(Math.random()) * (SNOW_GLOBE_RADIUS - 2.6);
                const roof = sampleDomeRoofAt(rad);
                maxY[i] = roof;
                px = Math.cos(ang) * rad;
                pz = Math.sin(ang) * rad;
                py = roof;
                vx *= 0.35;
                vy = -speeds[i] * 0.6;
                vz *= 0.35;
              }
            }

            // 5. Soft spherical dome bounce: keeps snow inside & deflects inward rather than sticking to glass sides
            const dyFromCenter = py - SNOW_GLOBE_CENTER_Y;
            const dist3D = Math.hypot(px, dyFromCenter, pz);
            if (dist3D > maxContainR) {
              const inv = maxContainR / dist3D;
              const nx = px / dist3D;
              const ny = dyFromCenter / dist3D;
              const nz = pz / dist3D;
              px *= inv;
              py = SNOW_GLOBE_CENTER_Y + dyFromCenter * inv;
              pz *= inv;
              if (py < 0.16) py = 0.16;

              const vDotN = vx * nx + vy * ny + vz * nz;
              if (vDotN > 0) {
                vx -= 1.45 * vDotN * nx;
                vy -= 1.45 * vDotN * ny;
                vz -= 1.45 * vDotN * nz;
              }
            }

            positions[idx] = px;
            positions[idx + 1] = py;
            positions[idx + 2] = pz;
            velocities[idx] = vx;
            velocities[idx + 1] = vy;
            velocities[idx + 2] = vz;
          }
        };

        stepSnowBuffer(snowPositions, snowVelocities, snowSpeeds, snowMaxY, snowCount, 0, false);
        (snowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

        const extraSnowVisible = extraSnowIntensity > 0.01;
        extraSnowPoints.visible = extraSnowVisible;
        if (extraSnowVisible) {
          extraSnowPointsMat.opacity = Math.min(1.0, extraSnowIntensity * 1.5) * 0.96;
          extraSnowPointsMat.size =
            0.4 + Math.min(0.22, snowSwirl * 0.09) + outsideFlakeBoost;
          stepSnowBuffer(
            extraSnowPositions,
            extraSnowVelocities,
            extraSnowSpeeds,
            extraSnowMaxY,
            extraSnowCount,
            snowCount,
            true
          );
          (extraSnowGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }

        let anyDeerDustMoved = false;
        for (let i = 0; i < deerDustCount; i++) {
          if (deerDustLives[i] <= 0) continue;
          anyDeerDustMoved = true;
          deerDustLives[i] = Math.max(0, deerDustLives[i] - dt);
          const p3 = i * 3;
          if (deerDustLives[i] <= 0) {
            deerDustPositions[p3 + 1] = -999;
          } else {
            deerDustVelocities[p3 + 1] -= 7.8 * dt;
            deerDustPositions[p3] += deerDustVelocities[p3] * dt;
            deerDustPositions[p3 + 1] += deerDustVelocities[p3 + 1] * dt;
            deerDustPositions[p3 + 2] += deerDustVelocities[p3 + 2] * dt;
          }
        }
        if (anyDeerDustMoved) {
          (deerDustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }

        frameCount++;
        if (uiBlockedRef.current) {
          keyLight.shadow.autoUpdate = false;
        } else if (isLowMode) {
          keyLight.shadow.autoUpdate =
            spinPhase === 'spinning' || spinPhase === 'windup' || frameCount % 4 === 0;
        } else {
          keyLight.shadow.autoUpdate = true;
        }

        // 5. First-person locomotion & snowball simulation OR OrbitControls preset transitions
        firstPerson.update(
          dt,
          totalElapsed,
          !uiBlockedRef.current
        );

        if (
          !uiBlockedRef.current &&
          firstPerson.isActive() &&
          isScreenRevealOpen() &&
          giftRevealRig.getOpenElapsed() > 1.6 &&
          firstPerson.isMoving()
        ) {
          revealWalkTimer += dt;
          if (revealWalkTimer >= 0.35) {
            revealWalkTimer = 0;
            onDismissRevealRef.current?.();
          }
        } else {
          revealWalkTimer = 0;
        }

        if (!firstPerson.isActive()) {
          if (domeTransition.active && domeTransition.curve) {
            domeTransition.elapsed += dt;
            const u = Math.min(1, domeTransition.elapsed / domeTransition.duration);
            // Monotonic asymmetric glide ease: graceful launch, flowing cruise, long silky landing settle
            const w = u + 0.085 * Math.sin(u * Math.PI);
            const s = w * w * w * (w * (w * 6 - 15) + 10);

            domeTransition.curve.getPointAt(s, _transPos);
            camera.position.copy(_transPos);

            // Dynamic aerial FOV breathe (subtle speed sensation mid-flight, zero at takeoff & landing)
            const nextFov = baseCameraFov + Math.sin(Math.PI * s) * 3.6;
            if (Math.abs(camera.fov - nextFov) > 0.01) {
              camera.fov = nextFov;
              camera.updateProjectionMatrix();
            }

            // Continuously gliding look-target spline + seamless start/end orientation blend
            if (domeTransition.lookCurve) {
              domeTransition.lookCurve.getPointAt(s, _transLookPos);
            } else {
              _transLookPos.copy(domeTransition.midLookTarget);
            }
            if (_transLookPos.distanceToSquared(_transPos) < 0.04) {
              _transLookPos.copy(_transPos).add(_transForwardFallback);
            }
            _transLookMat.lookAt(_transPos, _transLookPos, _transUp);
            _transMidQuat.setFromRotationMatrix(_transLookMat);
            const wStart = THREE.MathUtils.smoothstep(s, 0.0, 0.24);
            const wEnd = THREE.MathUtils.smoothstep(s, 0.74, 1.0);
            _transCurQuat.copy(domeTransition.startQuat).slerp(_transMidQuat, wStart);
            _transCurQuat.slerp(domeTransition.endQuat, wEnd);

            // Subtle organic flight banking roll into horizontal turns (strictly zero at endpoints)
            domeTransition.curve.getTangentAt(Math.max(0, s - 0.045), _transTanBehind);
            domeTransition.curve.getTangentAt(Math.min(1, s + 0.045), _transTanAhead);
            _transTurnDelta.subVectors(_transTanAhead, _transTanBehind);
            _transRight.set(1, 0, 0).applyQuaternion(_transCurQuat);
            const bankRaw = _transTurnDelta.dot(_transRight);
            const bankAngle =
              THREE.MathUtils.clamp(-bankRaw * 0.28, -0.06, 0.06) * Math.sin(Math.PI * s);
            _transRollQuat.setFromAxisAngle(_transForwardZ, bankAngle);
            camera.quaternion.copy(_transCurQuat).multiply(_transRollQuat);

            // Perceptually uniform logarithmic wheel scale morph with staggered timing & soft spring cushion
            const isEntering = domeTransition.targetMode === 'firstPerson';
            const scaleStart = isEntering ? 0.04 : 0.11;
            const scaleSpan = isEntering ? 0.82 : 0.77;
            const st = THREE.MathUtils.clamp((u - scaleStart) / scaleSpan, 0, 1);
            const stEase = st * st * st * (st * (st * 6 - 15) + 10);
            const logStart = Math.log(Math.max(0.25, domeTransition.startWheelScale));
            const logTarget = Math.log(Math.max(0.25, domeTransition.targetWheelScale));
            const logSpan = Math.abs(logTarget - logStart);
            let logCushion = 0;
            if (logSpan > 0.25 && u > 0.66) {
              const cPhase = Math.min(1, (u - 0.66) / 0.34);
              const bell = Math.sin(cPhase * Math.PI);
              logCushion = bell * bell * (isEntering ? -0.045 : 0.048);
            }
            currentWheelScale = Math.exp(
              THREE.MathUtils.lerp(logStart, logTarget, stEase) + logCushion
            );
            wheelRig.setScale(currentWheelScale);

            outsideVisualBlend = THREE.MathUtils.lerp(
              domeTransition.startOutsideVisual,
              domeTransition.targetOutsideVisual,
              stEase
            );

            // Swap glass dome FrontSide <-> BackSide right when crossing the crystal sphere wall
            snowGlobe.glassDome.getWorldPosition(_globeWorldCenter);
            const camInsideGlass =
              camera.position.distanceTo(_globeWorldCenter) < SNOW_GLOBE_SPHERE_R;
            if (camInsideGlass !== lastGlassInsideState) {
              lastGlassInsideState = camInsideGlass;
              snowGlobe.setInsideView(camInsideGlass);
            }

            if (u >= 1) {
              const landedMode = domeTransition.targetMode;
              setDomeTransitionActive(false);
              domeTransition.curve = null;
              domeTransition.lookCurve = null;
              if (Math.abs(camera.fov - baseCameraFov) > 0.01) {
                camera.fov = baseCameraFov;
                camera.updateProjectionMatrix();
              }
              currentWheelScale = domeTransition.targetWheelScale;
              wheelRig.setScale(currentWheelScale);
              outsideVisualBlend = domeTransition.targetOutsideVisual;

              if (landedMode === 'firstPerson') {
                lastGlassInsideState = true;
                snowGlobe.setInsideView(true);
                firstPerson.setActive(true);
                firstPerson.resetPose();
                controls.enabled = false;
                renderer.domElement.focus?.({ preventScroll: true });
              } else {
                lastGlassInsideState = false;
                snowGlobe.setInsideView(false);
                camera.position.set(...OUTSIDE_CAMERA_VIEW.pos);
                controls.target.set(...OUTSIDE_CAMERA_VIEW.target);
                controls.minDistance = 45.0;
                controls.maxDistance = 152.0;
                controls.maxPolarAngle = Math.PI * 0.72;
                controls.enabled = !uiBlockedRef.current;
                controls.update();
              }
            }
          } else {
            controls.minDistance = 45.0;
            controls.maxDistance = 152.0;
            controls.maxPolarAngle = Math.PI * 0.72;
            controls.update();
          }
        }

        if (giftRevealRig.isActive() && giftRevealRig.isWorldSpace()) {
          dioramaGroup.updateMatrixWorld();
          camera.updateMatrixWorld();
          camera.getWorldPosition(_revealViewerPos);
          dioramaGroup.worldToLocal(_revealViewerPos);
          giftRevealRig.update(
            dt,
            totalElapsed,
            camera.aspect,
            pointerNdcX,
            pointerNdcY,
            _revealViewerPos
          );
        } else {
          giftRevealRig.update(dt, totalElapsed, camera.aspect, pointerNdcX, pointerNdcY);
        }
        if (!renderer.getContext().isContextLost()) {
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      }

      actionsRef.current = {
        spin: () => {
          if (spinPhase !== 'idle' || slicesRef.current.length === 0) return;
          elfCheerSpinSeq += 1;
          // Assign a fresh balanced mix of cheering styles across all elves on every spin
          const n = elfActors.length;
          const styleOffset = elfCheerSpinSeq;
          for (let e = 0; e < n; e++) {
            const idx = (e + styleOffset) % ELF_CHEER_STYLES.length;
            elfActors[e].elfCheerStyle = ELF_CHEER_STYLES[idx];
          }
          for (let e = n - 1; e > 0; e--) {
            const swapIdx = Math.floor(Math.random() * (e + 1));
            const tmp = elfActors[e].elfCheerStyle;
            elfActors[e].elfCheerStyle = elfActors[swapIdx].elfCheerStyle;
            elfActors[swapIdx].elfCheerStyle = tmp;
          }
          giftRevealRig.close();
          controls.enabled = !firstPerson.isActive() && !domeTransition.active && !uiBlockedRef.current;
          spinPhase = 'windup';
          spinWindupTime = 0;
          celebrateTimer = 0;
          roletaAudio.playUiClick();
          onSpinStartRef.current();
        },
        setFirstPersonKey: (code, down) => {
          firstPerson.setKey(code, down);
        },
        setFirstPersonMoveStick: (x, y) => {
          firstPerson.setMoveStick(x, y);
        },
        triggerFirstPersonJump: () => {
          firstPerson.triggerJump();
        },
        triggerFirstPersonThrow: () => {
          firstPerson.triggerThrow(0, 0);
        },
        shakeGlobe: (impulse = 1.05) => {
          triggerGlobeShake(impulse);
        },
        setLookSensitivity: (sens) => {
          lookSensitivityRef.current = sens;
          controls.rotateSpeed = sens;
        },
        setCameraMode: (mode) => {
          cameraModeRef.current = mode;
          if (mode === activeTargetCameraMode) {
            return;
          }
          const prevTargetMode = activeTargetCameraMode;
          activeTargetCameraMode = mode;

          const nextFp = mode === 'firstPerson';
          if (nextFp !== (prevTargetMode === 'firstPerson') && giftRevealRig.isActive()) {
            giftRevealRig.close();
            onDismissRevealRef.current?.();
          }

          if (!nextFp && document.pointerLockElement === renderer.domElement) {
            document.exitPointerLock?.();
          }

          // Snapshot exact current camera pose before disabling firstPerson / OrbitControls
          const startPos = camera.position.clone();
          _transStartQuat.copy(camera.quaternion);
          firstPerson.setActive(false);
          controls.enabled = false;
          isDraggingLook = false;
          isDragShaking = false;

          snowGlobe.glassDome.getWorldPosition(_globeWorldCenter);
          const currentlyInsideGlass = startPos.distanceTo(_globeWorldCenter) < SNOW_GLOBE_SPHERE_R - 1.0;
          lastGlassInsideState = startPos.distanceTo(_globeWorldCenter) < SNOW_GLOBE_SPHERE_R;
          snowGlobe.setInsideView(lastGlassInsideState);

          const points: THREE.Vector3[] = [startPos];
          const startForward = new THREE.Vector3(0, 0, -1).applyQuaternion(_transStartQuat);
          const startLookTarget = startPos.clone().addScaledVector(startForward, 16);
          let midLookTarget = new THREE.Vector3(0, 4.4, 0);
          let endLookTarget = new THREE.Vector3(0, 4.4, 0);

          if (mode === 'firstPerson') {
            const spawn = firstPerson.getSpawnPose();
            _transEndQuat.setFromEuler(new THREE.Euler(spawn.pitch, spawn.yaw, 0, 'YXZ'));
            const spawnFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(_transEndQuat);
            endLookTarget = spawn.pos.clone().addScaledVector(spawnFwd, 16);
            midLookTarget.set(0, 4.4, 0);

            if (currentlyInsideGlass) {
              // Mid-exit reversal while camera is still inside the dome: glide cleanly to spawn
              const midX = startPos.x * 0.4;
              const midY = THREE.MathUtils.clamp(Math.max(startPos.y + 0.9, 5.2), 3.6, 12.0);
              const midZ = THREE.MathUtils.clamp(Math.max(startPos.z * 0.55, 14.0), 12.2, 22.0);
              const midPt = new THREE.Vector3(midX, midY, midZ);
              if (startPos.distanceToSquared(midPt) > 4 && midPt.distanceToSquared(spawn.pos) > 4) {
                points.push(midPt);
              }
            } else {
              // Orbit gracefully around the outside of the globe if entering from the side or rear
              const az = Math.atan2(startPos.x, startPos.z);
              const horizDist = Math.hypot(startPos.x, startPos.z);
              if (Math.abs(az) > 1.05 || startPos.z < 24) {
                const sideSign = Math.abs(startPos.x) > 0.5 ? Math.sign(startPos.x) : 1;
                const midAz = Math.abs(az) > 2.6 ? sideSign * 1.45 : az * 0.48;
                const rSwing = Math.max(54, Math.min(84, horizDist * 0.82));
                const ySwing = Math.max(20.0, Math.min(34, startPos.y * 0.85 + 3.5));
                points.push(
                  new THREE.Vector3(Math.sin(midAz) * rSwing, ySwing, Math.cos(midAz) * rSwing)
                );
              }

              // Sweeping dive through the upper-front crystal dome -> smooth snow avenue approach
              const portalX = THREE.MathUtils.clamp(startPos.x * 0.08, -3.5, 3.5);
              const portalPt = new THREE.Vector3(portalX, 15.6, 44.0);
              if (startPos.distanceToSquared(portalPt) > 16) {
                points.push(portalPt);
              }
              points.push(new THREE.Vector3(portalX * 0.35, 9.6, 26.8));
              points.push(new THREE.Vector3(0, 4.1, 17.2));
            }

            points.push(spawn.pos.clone());
            domeTransition.midLookTarget.copy(midLookTarget);
            domeTransition.targetWheelScale = INSIDE_WHEEL_SCALE;
            domeTransition.targetOutsideVisual = 0;
          } else {
            const endPos = new THREE.Vector3(...OUTSIDE_CAMERA_VIEW.pos);
            const endTarget = new THREE.Vector3(...OUTSIDE_CAMERA_VIEW.target);
            _transLookMat.lookAt(endPos, endTarget, _transUp);
            _transEndQuat.setFromRotationMatrix(_transLookMat);
            endLookTarget = endTarget.clone();
            midLookTarget.set(0, 8.8, 0);

            if (currentlyInsideGlass) {
              const sideSign = Math.abs(startPos.x) > 0.6 ? Math.sign(startPos.x) : 1;
              if (startPos.z < 5.0) {
                // Behind or beside the central wheel: arc gracefully around the plaza so camera never clips the growing wheel
                points.push(
                  new THREE.Vector3(
                    startPos.x * 0.65 + sideSign * 4.5,
                    Math.max(startPos.y + 4.8, 11.8),
                    Math.max(startPos.z, -16.0)
                  )
                );
                points.push(new THREE.Vector3(sideSign * 17.5, 15.8, 10.5));
                points.push(new THREE.Vector3(sideSign * 3.5, 16.4, 43.8));
              } else {
                let liftX = startPos.x * 0.45;
                let liftZ = THREE.MathUtils.clamp(startPos.z + 6.0, 12.0, 26.0);
                const liftR = Math.hypot(liftX, liftZ);
                if (liftR > 27) {
                  liftX *= 27 / liftR;
                  liftZ *= 27 / liftR;
                }
                const liftY = Math.max(startPos.y + 4.4, 11.4);
                points.push(new THREE.Vector3(liftX, liftY, liftZ));

                const portalX = THREE.MathUtils.clamp(startPos.x * 0.14, -4.0, 4.0);
                points.push(new THREE.Vector3(portalX, 16.2, 43.8));
              }
            } else {
              const az = Math.atan2(startPos.x, startPos.z);
              const horizDist = Math.hypot(startPos.x, startPos.z);
              if (Math.abs(az) > 1.05 || startPos.z < 24) {
                const sideSign = Math.abs(startPos.x) > 0.5 ? Math.sign(startPos.x) : 1;
                const midAz = Math.abs(az) > 2.6 ? sideSign * 1.45 : az * 0.48;
                const rSwing = Math.max(54, Math.min(84, horizDist * 0.85));
                const ySwing = Math.max(19.0, Math.min(32, startPos.y * 0.85 + 3.0));
                points.push(
                  new THREE.Vector3(Math.sin(midAz) * rSwing, ySwing, Math.cos(midAz) * rSwing)
                );
              }
            }

            points.push(endPos);
            domeTransition.midLookTarget.copy(midLookTarget);
            domeTransition.targetWheelScale = OUTSIDE_WHEEL_SCALE;
            domeTransition.targetOutsideVisual = 1;
          }

          if (points.length === 2) {
            points.splice(1, 0, startPos.clone().lerp(points[1], 0.5));
          }

          const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
          const lookCurve = new THREE.CatmullRomCurve3(
            [startLookTarget, midLookTarget, endLookTarget],
            false,
            'centripetal',
            0.5
          );
          const arcLen = curve.getLength();
          domeTransition.targetMode = mode;
          domeTransition.elapsed = 0;
          domeTransition.duration = THREE.MathUtils.clamp(1.12 + arcLen * 0.0082, 1.32, 2.22);
          domeTransition.curve = curve;
          domeTransition.lookCurve = lookCurve;
          domeTransition.startQuat.copy(_transStartQuat);
          domeTransition.endQuat.copy(_transEndQuat);
          domeTransition.startWheelScale = currentWheelScale;
          domeTransition.startOutsideVisual = outsideVisualBlend;
          setDomeTransitionActive(true);
        },
        enterFirstPerson: (capturePointer = true) => {
          actionsRef.current?.setCameraMode('firstPerson');
          renderer.domElement.focus?.({ preventScroll: true });
          if (capturePointer) {
            try {
              if (document.pointerLockElement !== renderer.domElement) {
                const lockPromise = renderer.domElement.requestPointerLock?.() as unknown as
                  | Promise<void>
                  | undefined;
                if (lockPromise && typeof lockPromise.catch === 'function') {
                  lockPromise.catch(() => {});
                }
              }
            } catch {
              // Ignore pointer lock rejection in sandboxed iframes
            }
          }
        },
        setQualityMode: (mode) => {
          qualityModeRef.current = mode;
          const modeNow = isSoftwareGl ? 'medium' : mode;
          const isLowMode = modeNow !== 'high';
          const nextPr = modeNow === 'medium' ? 1.0 : highPixelRatio;
          renderer.setPixelRatio(nextPr);
          auroraSky.setPixelRatio(nextPr);
          renderer.shadowMap.type = isLowMode ? THREE.BasicShadowMap : THREE.PCFShadowMap;
          const w = container.clientWidth || window.innerWidth;
          const h = container.clientHeight || window.innerHeight;
          renderer.setSize(w, h);
          const newShadowRes = isLowMode ? 512 : 1024;
          keyLight.shadow.mapSize.width = newShadowRes;
          keyLight.shadow.mapSize.height = newShadowRes;
          keyLight.shadow.bias = isLowMode ? -0.0008 : -0.0005;
          keyLight.shadow.normalBias = isLowMode ? 0.025 : 0.02;
          keyLight.shadow.autoUpdate = !isSoftwareGl && !uiBlockedRef.current;
          keyLight.shadow.map?.dispose();
          keyLight.shadow.map = null;
          renderer.shadowMap.needsUpdate = !isSoftwareGl;
        },
        requestPointerLock: () => {
          if (!firstPerson.isActive() || cameraModeRef.current !== 'firstPerson') return;
          try {
            if (document.pointerLockElement !== renderer.domElement) {
              const lockPromise = renderer.domElement.requestPointerLock?.() as unknown as
                | Promise<void>
                | undefined;
              if (lockPromise && typeof lockPromise.catch === 'function') {
                lockPromise.catch(() => {});
              }
            }
          } catch {
            // Ignore pointer lock errors
          }
          renderer.domElement.focus?.({ preventScroll: true });
        },
        setUiBlocked: (blocked) => {
          uiBlockedRef.current = blocked;
          if (blocked) {
            firstPerson.clearKeys();
            isDraggingLook = false;
            controls.enabled = false;
            if (document.pointerLockElement === renderer.domElement) {
              document.exitPointerLock?.();
            }
          } else {
            controls.enabled = !firstPerson.isActive() && !domeTransition.active;
          }
        },
        exportGlb: async () => {
          const exporter = new GLTFExporter();
          await new Promise<void>((resolve, reject) => {
            exporter.parse(
              dioramaGroup,
              (result) => {
                const blob =
                  result instanceof ArrayBuffer
                    ? new Blob([result], { type: 'model/gltf-binary' })
                    : new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download =
                  result instanceof ArrayBuffer ? 'roleta-natalina.glb' : 'roleta-natalina.gltf';
                link.click();
                URL.revokeObjectURL(url);
                resolve();
              },
              (err) => reject(err),
              { binary: true }
            );
          });
        },
        exportPng: () => {
          renderer.render(scene, camera);
          const dataUrl = renderer.domElement.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = dataUrl;
          link.download = 'roleta-natalina.png';
          link.click();
        },
        syncSlices: (next) => {
          wheelRig.updateSlices(next, maxAniso);
          lastSectorIndex = getCurrentSliceIndex(wheelAngle, next.length);
        },
        setRevealWinner: (next) => {
          revealWalkTimer = 0;
          if (next) {
            const worldMode = cameraModeRef.current === 'firstPerson';
            if (worldMode) {
              if (giftRevealRig.group.parent !== dioramaGroup) {
                dioramaGroup.add(giftRevealRig.group);
              }
              dioramaGroup.updateMatrixWorld();
              const wheelHubLocal = new THREE.Vector3();
              wheelRig.hubMesh.getWorldPosition(wheelHubLocal);
              wheelHubLocal.z += 0.25;
              dioramaGroup.worldToLocal(wheelHubLocal);
              giftRevealRig.open(next, wheelHubLocal, true);
            } else {
              controls.enabled = false;
              isDraggingLook = false;
              if (giftRevealRig.group.parent !== camera) {
                camera.add(giftRevealRig.group);
              }
              camera.updateMatrixWorld();
              const wheelHubCam = new THREE.Vector3();
              wheelRig.hubMesh.getWorldPosition(wheelHubCam);
              wheelHubCam.z += 0.25;
              camera.worldToLocal(wheelHubCam);
              giftRevealRig.open(next, wheelHubCam, false);
            }
          } else {
            controls.enabled =
              !firstPerson.isActive() && !domeTransition.active && !uiBlockedRef.current;
            giftRevealRig.close();
          }
        },
      };

      if (winnerRef.current) {
        actionsRef.current.setRevealWinner(winnerRef.current);
      }
      if (roletaAudio.isReady()) {
        roletaAudio.startAmbient();
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        setDomeTransitionActive(false);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', handleControlsStart);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        renderer.domElement.removeEventListener('contextmenu', onContextMenu);
        document.removeEventListener('pointerlockchange', onPointerLockChange);
        document.removeEventListener('pointerlockerror', onPointerLockError);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onWindowBlur);
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
        renderer.domElement.style.cursor = '';
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

        firstPerson.dispose();
        roletaAudio.stopAmbient();
        auroraSky.dispose();
        snowGlobe.dispose();
        villageHouses.forEach((h) => h.dispose());
        hitchStation.dispose();
        villagePathway.dispose();
        wheelRig.dispose();
        giftRevealRig.dispose();
        pineArchetypes.forEach((a) => a.dispose());
        groundGeo.dispose();
        mistGeo.dispose();
        mistPointsMat.dispose();
        snowGeo.dispose();
        snowPointsMat.dispose();
        extraSnowGeo.dispose();
        extraSnowPointsMat.dispose();
        deerDustGeo.dispose();
        deerDustMat.dispose();
        walnutTex.dispose();
        barkTex.dispose();
        stumpTopTex.dispose();
        candyTex.dispose();
        sharedCabinStoneTex.dispose();
        snowFlakeTex.dispose();
        mistTex.dispose();
        extraTextures.forEach((t) => t.dispose());
        elfDisposables.forEach((d) => d.dispose());
        treeExtraMats.forEach((m) => m.dispose());
        Object.values(sharedMats).forEach((m) => {
          if (Array.isArray(m)) m.forEach((sub) => sub.dispose());
          else m.dispose();
        });
        envTarget?.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        actionsRef.current = null;
      };
    }, [qualityMode]);

    return (
      <div className="relative h-full w-full">
        <div
          ref={mountRef}
          className={`h-full w-full touch-none ${
            cameraMode === 'firstPerson'
              ? 'cursor-default'
              : 'cursor-grab active:cursor-grabbing'
          }`}
        />
        {webglError && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#06151c] p-6">
            <div className="max-w-md rounded-xl border border-white/15 bg-[#121e24] p-6 text-center">
              <h2 className="font-display text-lg font-semibold text-white">
                Cena 3D indisponível
              </h2>
              <p className="mt-2 text-sm text-slate-300">{webglError}</p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
