import * as THREE from 'three';

export interface AuroraSkyRig {
  group: THREE.Group;
  update: (elapsedSeconds: number) => void;
  setPixelRatio: (pr: number) => void;
  dispose: () => void;
}

const _tmpStarPos = new THREE.Vector3();
const _tmpStarLook = new THREE.Vector3();
const _tmpSideVec = new THREE.Vector3();
const _tmpInward = new THREE.Vector3();
const _UP_DOWN_VEC = new THREE.Vector3(0, -1, 0);

interface CurtainSpec {
  controlPoints: Array<[number, number]>;
  baseY: number;
  archBoostY: number;
  baseWaveAmp: number;
  height: number;
  archBoost: number;
  speed: number;
  phase: number;
  intensity: number;
  rayScale: number;
  paletteShift: number;
  violetBias: number;
  segsU: number;
  segsV: number;
}

/**
 * Builds a smooth undulating 3D curtain mesh along a horizontal CatmullRom spline,
 * rising into the polar night sky with uv.x along ribbon length and uv.y from base to crown.
 */
function buildAuroraCurtainGeometry(spec: CurtainSpec): THREE.BufferGeometry {
  const {
    controlPoints,
    baseY,
    archBoostY,
    baseWaveAmp,
    height,
    archBoost,
    segsU,
    segsV,
  } = spec;

  const splinePts = controlPoints.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(splinePts, false, 'catmullrom', 0.5);

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const stride = segsU + 1;
  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const p = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u);
      const nx = -tangent.z;
      const nz = tangent.x;

      const archEnv = Math.sin(u * Math.PI);
      const yStart =
        baseY +
        archEnv * archBoostY +
        Math.sin(u * Math.PI * 5.5 + spec.phase) * baseWaveAmp +
        Math.sin(u * Math.PI * 10.5 - spec.phase * 1.35) * (baseWaveAmp * 0.48);
      const localHeight = height + archEnv * archBoost;

      // Graceful inward tilt toward polar zenith (magnetic field line convergence)
      const tilt = v * 2.2 + v * v * 4.8;
      const foldSway =
        Math.sin(u * Math.PI * 7.0 + spec.phase + v * 1.35) * (1.85 * v * archEnv);
      const px = p.x + nx * (tilt + foldSway);
      const py = yStart + v * localHeight;
      const pz = p.z + nz * (tilt + foldSway);

      pos.push(px, py, pz);
      uv.push(u, v);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = iv * stride + (iu + 1);
      const c = (iv + 1) * stride + (iu + 1);
      const d = (iv + 1) * stride + iu;
      idx.push(a, b, d);
      idx.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ==================== CLEAN POLAR SKY DOME SHADERS ====================
const SKY_DOME_VERT = /* glsl */ `
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uHorizonColor;

  varying vec3 vLocalDir;

  void main() {
    vec3 dir = normalize(vLocalDir);
    float absElev = abs(dir.y);
    float elev = clamp(dir.y, -1.0, 1.0);

    // Pure, deep, crystalline 360-degree polar night gradient
    vec3 lowSky    = vec3(0.0055, 0.016, 0.035);  // Deep polar indigo along horizon band
    vec3 midSky    = vec3(0.0028, 0.0085, 0.020); // Midnight sapphire
    vec3 zenithSky = vec3(0.0008, 0.0020, 0.0065); // Velvet space black-blue

    vec3 skyCol = mix(uHorizonColor, lowSky, smoothstep(0.0, 0.16, absElev));
    skyCol = mix(skyCol, midSky, smoothstep(0.12, 0.45, absElev));
    skyCol = mix(skyCol, zenithSky, smoothstep(0.40, 0.88, absElev));

    // Luminous polar auroral bloom backlighting the northern sky
    float northGlow = smoothstep(-0.35, 0.85, -dir.z) * exp(-pow((elev - 0.14) * 4.2, 2.0));
    skyCol += vec3(0.008, 0.036, 0.034) * northGlow;
    float crownGlow = smoothstep(-0.25, 0.85, -dir.z) * exp(-pow((elev - 0.30) * 4.6, 2.0));
    skyCol += vec3(0.016, 0.010, 0.036) * crownGlow;

    // Celestial stardust river (Milky Way) wrapping seamlessly around the full sphere
    vec3 milkyNormal = normalize(vec3(0.48, 0.62, -0.62));
    float galacticDist = abs(dot(dir, milkyNormal));
    float galacticBand = exp(-pow(galacticDist * 3.8, 2.0)) * smoothstep(0.03, 0.32, absElev + 0.12);
    skyCol += vec3(0.0038, 0.0080, 0.017) * galacticBand;

    gl_FragColor = vec4(skyCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ==================== SPARKLING CRYSTALLINE STARFIELD SHADERS ====================
const STAR_POINTS_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute vec3 aColor;
  attribute vec4 aParams; // x: twinkleSpeed, y: twinklePhase, z: isMajor, w: twinkleDepth

  varying vec3 vColor;
  varying float vIsMajor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vIsMajor = aParams.z;

    // Multi-harmonic natural scintillation (twinkling)
    float t = uTime * aParams.x + aParams.y;
    float tw = sin(t) * 0.54 + sin(t * 2.4 + 1.2) * 0.32 + sin(t * 5.2 + 2.7) * 0.14;
    float twinkle = 1.0 + tw * aParams.w;
    vTwinkle = clamp(twinkle, 0.15, 2.2);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Elegant, crisp point size in screen pixels
    float baseSize = aSize * (0.85 + 0.30 * vTwinkle);
    gl_PointSize = max(1.0, baseSize * uPixelRatio);
  }
`;

const STAR_POINTS_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vIsMajor;
  varying float vTwinkle;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float r = length(p);

    if (r > 0.5) discard;
    float circle = smoothstep(0.5, 0.22, r);

    // 1. Brilliant Gaussian Airy core + soft subtle starlight corona
    float core = exp(-r * r * 46.0);
    float halo = exp(-r * 7.2) * 0.35;

    // 2. Delicate micro-diamond shimmer for bright stars (strictly local, no harsh reticle lines)
    float glint = 0.0;
    if (vIsMajor > 0.2) {
      float cross4 = exp(-abs(p.x * p.y) * 190.0) * exp(-r * 8.5);
      glint = cross4 * (0.35 * vIsMajor);
    }

    float intensity = (core * 2.2 + halo + glint) * circle * vTwinkle;
    if (intensity < 0.008) discard;

    vec3 col = mix(vColor, vec3(1.0), core * 0.88) * intensity;
    gl_FragColor = vec4(col, clamp(intensity * 1.1, 0.0, 1.0));
  }
`;

// ==================== SEAMLESS VOLUMETRIC AURORA BOREALIS SHADERS ====================
const AURORA_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPhase;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float t = uTime * uSpeed + uPhase;
    // Flowing multi-harmonic auroral wind undulations across length & height
    float uEnvelope = smoothstep(0.0, 0.16, uv.x) * smoothstep(1.0, 0.84, uv.x);
    float sway = smoothstep(0.0, 0.12, uv.y) * uEnvelope;
    float waveA = sin(uv.x * 18.0 - t * 1.12) * 3.6;
    float waveB = cos(uv.x * 31.0 + t * 0.90) * 2.05;
    float waveC = sin(uv.x * 52.0 - t * 1.48 + uv.y * 2.1) * 0.95;
    float waveVert =
      (sin(uv.x * 16.5 + t * 0.92) * 1.65 + cos(uv.x * 33.0 - t * 1.22) * 0.85) *
      (0.32 + 0.68 * uv.y) *
      uEnvelope;

    pos.z += (waveA + waveB * 0.85 + waveC * 0.55) * sway;
    pos.x += (waveB - waveC * 1.05) * 0.92 * sway;
    pos.y += waveVert;

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const AURORA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPhase;
  uniform float uIntensity;
  uniform float uRayScale;
  uniform float uPaletteShift;
  uniform float uVioletBias;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbmRays(vec2 p) {
    float v = 0.0;
    float a = 0.54;
    vec2 shift = vec2(100.0);
    #ifdef LOW_QUALITY
    for (int i = 0; i < 2; i++) {
      v += a * noise2D(p);
      p = p * 2.12 + shift;
      a *= 0.5;
    }
    #else
    for (int i = 0; i < 3; i++) {
      v += a * noise2D(p);
      p = p * 2.12 + shift;
      a *= 0.5;
    }
    #endif
    return v;
  }

  void main() {
    float u = vUv.x;
    float v = vUv.y;
    float t = uTime * uSpeed + uPhase;

    // 1. Seamless zero-edge envelope (zero hard polygon borders at curtain ends or top/bottom)
    float fadeU = smoothstep(0.0, 0.14, u) * smoothstep(1.0, 0.86, u);
    float fadeV = smoothstep(0.0, 0.085, v) * smoothstep(1.0, 0.68, v);
    float edgeEnvelope = fadeU * fadeV;
    if (edgeEnvelope < 0.001) discard;

    // 2. Crisp vertical curtain striations & variable-height geomagnetic pillars
    vec2 rayCoordBroad = vec2(u * (uRayScale * 0.52) - t * 0.18, v * 0.28);
    vec2 rayCoordFine  = vec2(u * (uRayScale * 1.55) + t * 0.28, v * 0.55);

    float broadPillars = fbmRays(rayCoordBroad);
    float fineStreaks  = noise2D(rayCoordFine);

    #ifdef LOW_QUALITY
    float curtainFold = sin(u * (uRayScale * 0.85) - t * 0.65 + broadPillars * 2.8) * 0.5 + 0.5;
    float rayStructure =
      broadPillars * 0.56 +
      fineStreaks * 0.44;
    #else
    vec2 rayCoordMicro = vec2(u * (uRayScale * 3.40) - t * 0.42, v * 0.90);
    float microStreaks = noise2D(rayCoordMicro);

    float curtainFold = sin(u * (uRayScale * 0.85) - t * 0.65 + broadPillars * 2.8) * 0.5 + 0.5;
    float rayStructure =
      broadPillars * 0.42 +
      fineStreaks * 0.36 +
      microStreaks * 0.22;
    #endif
    float fluting = pow(clamp(rayStructure * 0.74 + curtainFold * 0.32, 0.0, 1.1), 1.85);

    // 3. Delicate slender undulating lower rim + airy vertical cascading rays
    float vCore =
      0.165 +
      0.048 * sin(u * 20.0 - t * 0.88) +
      0.026 * cos(u * 36.0 + t * 1.10);

    // Sleek, thin glowing emerald-cyan lower edge
    float lowerEdgeGlow = exp(-pow((v - vCore) * 26.0, 2.0)) * (0.62 + 0.45 * curtainFold);
    // Subtle soft skirt just above the rim
    float lowerHalo = exp(-pow((v - (vCore + 0.025)) * 11.5, 2.0)) * 0.28;

    // Airy, fine vertical rays tapering cleanly upward with dark-sky breathing room
    float aboveCore = max(0.0, v - vCore);
    float rayReach = mix(9.2, 3.6, clamp(broadPillars * 0.65 + fineStreaks * 0.45, 0.0, 1.0));
    float verticalRays =
      smoothstep(vCore - 0.025, vCore + 0.045, v) *
      exp(-aboveCore * rayReach) *
      (0.14 + 1.15 * fluting);

    float baseLuminance =
      lowerEdgeGlow * (0.52 + 0.48 * fluting) +
      lowerHalo * (0.35 + 0.45 * fluting) +
      verticalRays * 0.78;

    float alpha = clamp(baseLuminance * edgeEnvelope * uIntensity, 0.0, 0.54);
    if (alpha < 0.003) discard;

    // 4. Soft, balanced polar spectral colors:
    vec3 colEmerald = vec3(0.05, 0.88, 0.48);
    vec3 colCyan    = vec3(0.04, 0.80, 0.78);
    vec3 colBlue    = vec3(0.16, 0.38, 0.88);
    vec3 colViolet  = vec3(0.48, 0.16, 0.88);
    vec3 colMagenta = vec3(0.84, 0.18, 0.66);

    float tealMix = 0.38 + 0.35 * sin(u * 9.5 + uPaletteShift + curtainFold * 1.8);
    vec3 lowerCol = mix(colEmerald, colCyan, clamp(tealMix, 0.0, 1.0));
    lowerCol = mix(lowerCol, vec3(0.48, 0.96, 0.78), clamp(lowerEdgeGlow * 0.16, 0.0, 0.16));

    float hNorm = clamp((v - vCore) / 0.64, 0.0, 1.0);
    vec3 midCol = mix(lowerCol, colCyan, smoothstep(0.04, 0.22, hNorm) * 0.55);
    midCol = mix(midCol, colBlue, smoothstep(0.16, 0.44, hNorm) * 0.52);
    midCol = mix(midCol, colViolet, smoothstep(0.22 - uVioletBias * 0.08, 0.58, hNorm));

    float magentaBand = smoothstep(0.38, 0.80, hNorm) * (0.55 + 0.45 * sin(u * 14.0 + t * 0.55 + uPaletteShift));
    vec3 auroraCol = mix(midCol, colMagenta, clamp(magentaBand * (0.52 + uVioletBias * 0.22), 0.0, 0.72));

    auroraCol *= smoothstep(0.0, 0.05, edgeEnvelope);

    gl_FragColor = vec4(auroraCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAuroraSky(
  skyColorHex = 0x06151c,
  options?: { isLow?: boolean; qualityTier?: 'medium' | 'high'; pixelRatio?: number }
): AuroraSkyRig {
  const tier = options?.qualityTier ?? (options?.isLow ? 'medium' : 'high');
  const isLow = tier !== 'high';
  const group = new THREE.Group();
  group.name = 'Aurora_Boreal_Ceu';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // ==================== 1. NIGHT SKY DOME ====================
  const skyGeo = new THREE.SphereGeometry(178, isLow ? 20 : 32, isLow ? 12 : 20);
  geometries.push(skyGeo);

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHorizonColor: { value: new THREE.Color(skyColorHex) },
    },
    vertexShader: SKY_DOME_VERT,
    fragmentShader: SKY_DOME_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  materials.push(skyMat);

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.renderOrder = -12;
  skyMesh.frustumCulled = false;
  group.add(skyMesh);

  // ==================== 2. CRISP, SHIMMERING 360° STARFIELD ====================
  const STAR_RADIUS = 166.0;
  const starCount = isLow ? 1200 : 3100;

  const starPositions = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starColors = new Float32Array(starCount * 3);
  const starParams = new Float32Array(starCount * 4); // x: speed, y: phase, z: isMajor, w: depth

  let starIdx = 0;

  const addStar = (
    lat: number,
    azimuth: number,
    size: number,
    col: [number, number, number],
    speed: number,
    phase: number,
    isMajor = 0.0,
    depth = 0.55
  ) => {
    if (starIdx >= starCount) return;
    const r = STAR_RADIUS + (Math.sin(starIdx * 9.7) * 0.4);
    const cosLat = Math.cos(lat);
    const x = r * cosLat * Math.sin(azimuth);
    const y = r * Math.sin(lat);
    const z = r * cosLat * Math.cos(azimuth);

    starPositions[starIdx * 3] = x;
    starPositions[starIdx * 3 + 1] = y;
    starPositions[starIdx * 3 + 2] = z;

    starSizes[starIdx] = size;

    starColors[starIdx * 3] = col[0];
    starColors[starIdx * 3 + 1] = col[1];
    starColors[starIdx * 3 + 2] = col[2];

    starParams[starIdx * 4] = speed;
    starParams[starIdx * 4 + 1] = phase;
    starParams[starIdx * 4 + 2] = isMajor;
    starParams[starIdx * 4 + 3] = depth;

    starIdx++;
  };

  // --- A. Polaris (North Star / Estrela Polar) ---
  const polarisLat = 0.72; // ~41° elevation
  const polarisAzimuth = Math.PI + 0.06; // North, slightly NNE
  addStar(
    polarisLat,
    polarisAzimuth,
    24.0,
    [1.0, 0.98, 0.92],
    0.95,
    0.0,
    1.0,
    0.35
  );

  // --- B. Ursa Major (Big Dipper / Grande Ursa) pointers ---
  const dipperStars: Array<{ lat: number; az: number; size: number; col: [number, number, number] }> = [
    { lat: 0.88, az: Math.PI - 0.42, size: 13.0, col: [0.92, 0.96, 1.0] }, // Alkaid
    { lat: 0.84, az: Math.PI - 0.35, size: 12.0, col: [1.0, 1.0, 1.0] },    // Mizar
    { lat: 0.80, az: Math.PI - 0.28, size: 13.5, col: [0.94, 0.98, 1.0] }, // Alioth
    { lat: 0.75, az: Math.PI - 0.21, size: 11.5, col: [1.0, 0.97, 0.92] }, // Megrez
    { lat: 0.68, az: Math.PI - 0.23, size: 12.5, col: [0.95, 0.98, 1.0] }, // Phecda
    { lat: 0.65, az: Math.PI - 0.14, size: 14.0, col: [0.94, 0.98, 1.0] }, // Merak
    { lat: 0.72, az: Math.PI - 0.12, size: 15.0, col: [1.0, 0.94, 0.82] }, // Dubhe
  ];
  dipperStars.forEach((s, idx) => {
    addStar(s.lat, s.az, s.size, s.col, 1.4 + idx * 0.2, idx * 0.85, 0.6, 0.5);
  });

  // --- C. Cassiopeia (Northern "W") ---
  const cassiopeiaStars: Array<{ lat: number; az: number; size: number; col: [number, number, number] }> = [
    { lat: 0.68, az: Math.PI + 0.38, size: 13.0, col: [1.0, 0.96, 0.90] },
    { lat: 0.74, az: Math.PI + 0.32, size: 14.5, col: [1.0, 0.88, 0.75] },
    { lat: 0.79, az: Math.PI + 0.24, size: 15.0, col: [0.90, 0.96, 1.0] },
    { lat: 0.73, az: Math.PI + 0.18, size: 12.5, col: [0.96, 0.98, 1.0] },
    { lat: 0.76, az: Math.PI + 0.12, size: 12.0, col: [0.92, 0.96, 1.0] },
  ];
  cassiopeiaStars.forEach((s, idx) => {
    addStar(s.lat, s.az, s.size, s.col, 1.5 + idx * 0.25, idx * 1.1, 0.6, 0.52);
  });

  // --- D. Orion & Major Winter Gems ---
  const winterBeacons: Array<{ lat: number; az: number; size: number; col: [number, number, number]; isMajor: number }> = [
    { lat: 0.22, az: 0.65, size: 22.0, col: [0.88, 0.95, 1.0], isMajor: 1.0 }, // Sirius
    { lat: 0.52, az: 0.78, size: 19.0, col: [1.0, 0.84, 0.62], isMajor: 1.0 }, // Betelgeuse
    { lat: 0.30, az: 0.96, size: 20.0, col: [0.88, 0.95, 1.0], isMajor: 1.0 }, // Rigel
    { lat: 0.78, az: 1.25, size: 18.0, col: [1.0, 0.95, 0.82], isMajor: 0.8 }, // Capella
    { lat: 0.64, az: -0.95, size: 18.0, col: [0.90, 0.96, 1.0], isMajor: 0.8 }, // Vega
    { lat: 0.38, az: 1.08, size: 17.0, col: [1.0, 0.85, 0.68], isMajor: 0.7 }, // Aldebaran
    { lat: 0.38, az: 0.84, size: 12.5, col: [0.95, 0.98, 1.0], isMajor: 0.4 }, // Orion Belt 1
    { lat: 0.39, az: 0.86, size: 13.0, col: [0.96, 0.99, 1.0], isMajor: 0.4 }, // Orion Belt 2
    { lat: 0.40, az: 0.88, size: 12.5, col: [0.95, 0.98, 1.0], isMajor: 0.4 }, // Orion Belt 3
  ];
  winterBeacons.forEach((b, idx) => {
    addStar(b.lat, b.az, b.size, b.col, 1.3 + idx * 0.25, idx * 0.9, b.isMajor, 0.58);
  });

  // --- D2. Southern Cross (Crux) & Canopus below the horizon for outside-dome views ---
  const southernStars: Array<{ lat: number; az: number; size: number; col: [number, number, number]; isMajor: number }> = [
    { lat: -0.34, az: 0.42, size: 18.5, col: [0.90, 0.96, 1.0], isMajor: 0.9 }, // Acrux
    { lat: -0.22, az: 0.43, size: 16.5, col: [1.0, 0.88, 0.74], isMajor: 0.8 }, // Gacrux
    { lat: -0.28, az: 0.36, size: 15.5, col: [0.92, 0.97, 1.0], isMajor: 0.6 }, // Mimosa
    { lat: -0.28, az: 0.49, size: 14.0, col: [0.95, 0.98, 1.0], isMajor: 0.5 }, // Imai
    { lat: -0.31, az: 0.45, size: 11.5, col: [1.0, 0.92, 0.80], isMajor: 0.3 }, // Epsilon Crucis
    { lat: -0.45, az: -1.15, size: 21.0, col: [1.0, 0.97, 0.88], isMajor: 1.0 }, // Canopus
    { lat: -0.26, az: -2.25, size: 17.5, col: [0.90, 0.96, 1.0], isMajor: 0.8 }, // Achernar
  ];
  southernStars.forEach((s, idx) => {
    addStar(s.lat, s.az, s.size, s.col, 1.35 + idx * 0.22, idx * 1.15, s.isMajor, 0.56);
  });

  // --- E. Pleiades (Tight Shimmering Cluster) ---
  const pleiadesOffsets: Array<[number, number, number]> = [
    [0.0, 0.0, 11.0],
    [0.015, -0.012, 9.5],
    [-0.012, 0.014, 9.0],
    [0.022, 0.010, 8.5],
    [-0.018, -0.015, 8.0],
    [0.028, -0.024, 7.5],
    [-0.025, 0.022, 7.5],
  ];
  pleiadesOffsets.forEach(([dLat, dAz, sz], idx) => {
    addStar(
      0.56 + dLat,
      1.18 + dAz,
      sz,
      [0.86, 0.96, 1.0],
      2.0 + idx * 0.35,
      idx * 0.75,
      0.3,
      0.65
    );
  });

  // --- F. Full-Sphere Semi-Random Starfield (both upper polar sky and lower cosmos) ---
  const remaining = starCount - starIdx;
  for (let i = 0; i < remaining; i++) {
    const u = Math.random();
    const isUpper = i < remaining * 0.62;
    const lat = isUpper
      ? Math.asin(0.01 + 0.98 * Math.pow(u, 0.82))
      : -Math.asin(0.01 + 0.98 * Math.pow(u, 0.86));
    let azimuth = Math.random() * Math.PI * 2;

    if (Math.random() < 0.28) {
      const milkyAz = -0.8 + (Math.random() - 0.5) * 1.1;
      azimuth = azimuth * 0.45 + milkyAz * 0.55;
    }

    const tier = Math.random();
    let size = 3.6 + Math.random() * 4.2;
    let isMajor = 0.0;
    let depth = 0.35 + Math.random() * 0.35;

    if (tier < 0.82) {
      size = 3.6 + Math.random() * 4.4;
      isMajor = 0.0;
    } else if (tier < 0.97) {
      size = 7.5 + Math.random() * 5.0;
      isMajor = 0.3;
      depth = 0.55;
    } else {
      size = 12.5 + Math.random() * 5.5;
      isMajor = 0.8;
      depth = 0.65;
    }

    const cRoll = Math.random();
    let col: [number, number, number] = [0.94, 0.97, 1.0];
    if (cRoll < 0.68) {
      col = [0.93, 0.97, 1.0];
    } else if (cRoll < 0.88) {
      col = [1.0, 1.0, 1.0];
    } else if (cRoll < 0.96) {
      col = [1.0, 0.93, 0.80];
    } else {
      col = [0.86, 0.93, 1.0];
    }

    const speed = 1.0 + Math.random() * 3.2;
    const phase = Math.random() * Math.PI * 2;

    addStar(lat, azimuth, size, col, speed, phase, isMajor, depth);
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aParams', new THREE.BufferAttribute(starParams, 4));
  geometries.push(starGeo);

  const pixelRatio =
    options?.pixelRatio ??
    (typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, isLow ? 1.0 : 2) : 1);
  const starPointsMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: STAR_POINTS_VERT,
    fragmentShader: STAR_POINTS_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  materials.push(starPointsMat);

  const starfieldPoints = new THREE.Points(starGeo, starPointsMat);
  starfieldPoints.name = 'Constelacoes_Estrelas_3D';
  starfieldPoints.renderOrder = -8;
  starfieldPoints.frustumCulled = false;
  group.add(starfieldPoints);

  // ==================== 3. SWEEPING HORSESHOE AURORA BOREALIS ====================
  // Elliptical horseshoe curtains wrapping around the snow globe with flowing S-waves
  const buildUndulatingArcPoints = (
    radiusX: number,
    radiusZ: number,
    arcHalfAngle: number,
    pointCount: number,
    waveFreqA: number,
    waveAmpA: number,
    waveFreqB: number,
    waveAmpB: number,
    phase: number
  ): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < pointCount; i++) {
      const frac = i / (pointCount - 1);
      const envelope = Math.sin(frac * Math.PI);
      const angle = (frac - 0.5) * 2 * arcHalfAngle;
      const rOffset =
        (Math.sin(frac * Math.PI * waveFreqA + phase) * waveAmpA +
          Math.cos(frac * Math.PI * waveFreqB - phase * 1.25) * waveAmpB) *
        envelope;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      // Slight inward hook at the outer wing tips to form the sweeping horseshoe curl
      const wingCurl = 1.0 - 0.08 * Math.pow(Math.abs(frac - 0.5) * 2.0, 2.2);
      const rx = (radiusX + rOffset) * wingCurl;
      const rz = radiusZ + rOffset;
      pts.push([sinA * rx, -cosA * rz]);
    }
    return pts;
  };

  const curtainSpecs: CurtainSpec[] = [
    // 1. Hero Slender Sweeping Horseshoe Curtain (Delicate Emerald Rim -> Cyan -> Violet/Magenta Rays)
    {
      controlPoints: buildUndulatingArcPoints(62.0, 96.0, 1.86, 25, 6.0, 5.8, 11.0, 2.6, 0.45),
      baseY: 13.5,
      archBoostY: 10.5,
      baseWaveAmp: 3.1,
      height: 30.0,
      archBoost: 6.5,
      speed: 0.42,
      phase: 0.45,
      intensity: 0.34,
      rayScale: 72.0,
      paletteShift: 0.0,
      violetBias: 0.35,
      segsU: isLow ? 96 : 200,
      segsV: isLow ? 16 : 32,
    },
    // 2. Secondary Upper Layered Curtain (Offset waves & delicate violet-magenta crown pillars)
    {
      controlPoints: buildUndulatingArcPoints(71.0, 107.0, 1.70, 23, 5.0, 6.4, 9.5, 2.9, 2.35),
      baseY: 16.8,
      archBoostY: 11.0,
      baseWaveAmp: 3.4,
      height: 32.0,
      archBoost: 6.0,
      speed: 0.34,
      phase: 2.35,
      intensity: 0.24,
      rayScale: 62.0,
      paletteShift: 1.85,
      violetBias: 0.78,
      segsU: isLow ? 84 : 180,
      segsV: isLow ? 14 : 28,
    },
    // 3. Inner Luminous Flank Fold (Subtle lower emerald-cyan ribbon curl framing left & right sides)
    {
      controlPoints: buildUndulatingArcPoints(56.0, 88.0, 1.62, 21, 7.0, 4.8, 12.0, 2.1, 4.1),
      baseY: 11.2,
      archBoostY: 8.5,
      baseWaveAmp: 2.6,
      height: 23.0,
      archBoost: 4.5,
      speed: 0.48,
      phase: 4.1,
      intensity: 0.19,
      rayScale: 84.0,
      paletteShift: 0.9,
      violetBias: 0.15,
      segsU: isLow ? 72 : 160,
      segsV: isLow ? 12 : 24,
    },
  ];

  const curtainMats: THREE.ShaderMaterial[] = [];
  const auroraFragShader = isLow ? `#define LOW_QUALITY 1\n${AURORA_FRAG}` : AURORA_FRAG;

  curtainSpecs.forEach((spec, idx) => {
    const geo = buildAuroraCurtainGeometry(spec);
    geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: spec.speed },
        uPhase: { value: spec.phase },
        uIntensity: { value: spec.intensity },
        uRayScale: { value: spec.rayScale },
        uPaletteShift: { value: spec.paletteShift },
        uVioletBias: { value: spec.violetBias },
      },
      vertexShader: AURORA_VERT,
      fragmentShader: auroraFragShader,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    materials.push(mat);
    curtainMats.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `Aurora_Cortina_${idx + 1}`;
    mesh.renderOrder = -5 + idx;
    mesh.frustumCulled = false;
    group.add(mesh);
  });

  // Ethereal dynamic northern ambient bounce light casting subtle teal-emerald starlight on the snow
  const auroraGlowLight = isLow ? null : new THREE.DirectionalLight(0x1fe8aa, 0.16);
  if (auroraGlowLight) {
    auroraGlowLight.position.set(0, 32, -58);
    group.add(auroraGlowLight);
  }

  // ==================== 4. DYNAMIC SHOOTING STARS (ESTRELAS CADENTES) ====================
  interface ShootingStarSlot {
    root: THREE.Group;
    headMat: THREE.MeshBasicMaterial;
    glowMat: THREE.MeshBasicMaterial;
    trailMat: THREE.MeshBasicMaterial;
    trailMesh: THREE.Mesh;
    active: boolean;
    progress: number;
    duration: number;
    speed: number;
    timer: number;
    startPos: THREE.Vector3;
    direction: THREE.Vector3;
    trailLen: number;
  }

  const shootingStars: ShootingStarSlot[] = [];
  const shootingStarCount = 4;
  const initialDelays = [0.8, 2.5, 4.4, 6.2];

  const trailConeGeo = new THREE.ConeGeometry(0.20, 16.0, 10);
  trailConeGeo.translate(0, -8.0, 0);
  trailConeGeo.rotateX(-Math.PI / 2);
  geometries.push(trailConeGeo);

  const headGeo = new THREE.SphereGeometry(0.22, 12, 10);
  geometries.push(headGeo);

  const glowGeo = new THREE.SphereGeometry(0.52, 12, 10);
  geometries.push(glowGeo);

  for (let s = 0; s < shootingStarCount; s++) {
    const starRoot = new THREE.Group();
    starRoot.visible = false;
    group.add(starRoot);

    const headMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    materials.push(headMat);

    const glowColor = s % 2 === 0 ? 0xa8e8ff : 0xfffae2;
    const glowMat = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    materials.push(glowMat);

    const trailColor = s % 2 === 0 ? 0xd0f4ff : 0xfff6d8;
    const trailMat = new THREE.MeshBasicMaterial({
      color: trailColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    materials.push(trailMat);

    const headMesh = new THREE.Mesh(headGeo, headMat);
    starRoot.add(headMesh);

    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    starRoot.add(glowMesh);

    const trailMesh = new THREE.Mesh(trailConeGeo, trailMat);
    starRoot.add(trailMesh);

    shootingStars.push({
      root: starRoot,
      headMat,
      glowMat,
      trailMat,
      trailMesh,
      active: false,
      progress: 0,
      duration: 0.8,
      speed: 52,
      timer: initialDelays[s],
      startPos: new THREE.Vector3(),
      direction: new THREE.Vector3(),
      trailLen: 18,
    });
  }

  let prevElapsed = 0;

  return {
    group,
    update: (elapsedSeconds: number) => {
      const dt = Math.min(0.1, Math.max(0.001, elapsedSeconds - prevElapsed));
      prevElapsed = elapsedSeconds;

      // Update Sky Dome and Starfield shaders
      skyMat.uniforms.uTime.value = elapsedSeconds;
      starPointsMat.uniforms.uTime.value = elapsedSeconds;

      // Update Aurora curtains
      for (let i = 0; i < curtainMats.length; i++) {
        curtainMats[i].uniforms.uTime.value = elapsedSeconds;
      }

      // Soft breathing aurora light casting gentle moonlight on the winter scenery
      if (auroraGlowLight) {
        auroraGlowLight.intensity = 0.11 + Math.sin(elapsedSeconds * 0.45) * 0.025;
      }

      // Update Shooting Stars with smooth randomized streaks
      for (let i = 0; i < shootingStars.length; i++) {
        const star = shootingStars[i];
        if (!star.active) {
          star.timer -= dt;
          if (star.timer <= 0) {
            star.active = true;
            star.root.visible = true;
            star.progress = 0;
            star.duration = 0.75 + Math.random() * 0.45;
            star.speed = 72.0 + Math.random() * 34.0;
            star.trailLen = 20.0 + Math.random() * 14.0;

            const az = Math.random() * Math.PI * 2;
            const el = 0.48 + Math.random() * 0.40;
            const r = 122.0 + Math.random() * 10.0;
            star.startPos.set(
              Math.cos(az) * Math.cos(el) * r,
              Math.sin(el) * r,
              Math.sin(az) * Math.cos(el) * r
            );

            _tmpSideVec.set(-star.startPos.z, 0, star.startPos.x).normalize();
            _tmpInward.copy(star.startPos).negate().normalize();
            star.direction
              .copy(_tmpSideVec)
              .multiplyScalar((Math.random() > 0.5 ? 1 : -1) * (0.65 + Math.random() * 0.35))
              .addScaledVector(_UP_DOWN_VEC, 0.42 + Math.random() * 0.3)
              .addScaledVector(_tmpInward, 0.12)
              .normalize();
          }
        } else {
          star.progress += dt / star.duration;
          if (star.progress >= 1.0) {
            star.active = false;
            star.root.visible = false;
            star.timer = 2.2 + Math.random() * 4.2;
            star.headMat.opacity = 0;
            star.glowMat.opacity = 0;
            star.trailMat.opacity = 0;
          } else {
            const dist = star.progress * star.speed * star.duration;
            _tmpStarPos.copy(star.startPos).addScaledVector(star.direction, dist);
            star.root.position.copy(_tmpStarPos);
            _tmpStarLook.copy(_tmpStarPos).add(star.direction);
            star.root.lookAt(_tmpStarLook);

            const fadeIn = THREE.MathUtils.smoothstep(star.progress, 0.0, 0.12);
            const fadeOut = Math.pow(1.0 - star.progress, 1.4);
            const alpha = fadeIn * fadeOut;

            star.headMat.opacity = alpha * 1.45;
            star.glowMat.opacity = alpha * 0.85;
            star.trailMat.opacity = alpha * 1.1;
            star.trailMesh.scale.set(1.0, 1.0, THREE.MathUtils.lerp(0.35, star.trailLen / 14.0, fadeIn));
          }
        }
      }
    },
    setPixelRatio: (pr: number) => {
      starPointsMat.uniforms.uPixelRatio.value = pr;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
