import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {HOOK_BEATS, HOOK_COLORS} from '../hookTheme';
import {clamp01, createSeededRng, easeInOutCubic, easeOutCubic, lerp} from '../utils/prng';

const SHARD_COUNT = 120; // Beat 2 perimeter slanted cyan/white spark shards
const FOOT_SPARK_COUNT = 90; // Beat 2 crisp tiny downward sparks beneath spline-riding hero
const BURST_SHARD_COUNT = 1100; // Beat 4a tiny crisp radial micro-shards (scale 0.02–0.05)
const GLOBE_DOT_COUNT = 900; // Beat 4b latitude/longitude surface dots on matte graphite globe

export const GLOBE_CORE_RADIUS = 1.16;
export const GLOBE_DOT_RADIUS = 1.20;
export const GLOBE_CENTER_Y = -0.10;
export const CAROUSEL_RADIUS = 1.44;

interface ParticlesProps {
  frame: number;
  /** Live world-space position of the hero penguin feet during Beat 2 spline ride. */
  rocketFeetWorldPos?: [number, number, number] | null;
}

interface ShardSeed {
  x: number;
  y: number;
  z: number;
  speedY: number;
  speedX: number;
  delay: number;
  len: number;
  thick: number;
  color: string;
}

interface BurstSeed {
  dirX: number;
  dirY: number;
  dirZ: number;
  speed: number;
  poolBias: number; // >0 pools thickly along ground plane beneath feet
  size: number;
  elong: number;
  color: string;
  spinRate: number;
  globeX: number;
  globeY: number;
  globeZ: number;
}

interface ToolTileSpec {
  id: string;
  label: string;
  bgA: string;
  bgB: string;
  isMystery?: boolean;
  icon: 'script' | 'scene' | 'voice' | 'edit' | 'fx' | 'mystery';
}

const TOOL_TILES: ToolTileSpec[] = [
  // Index 0 sits squarely at front (+Z) when carouselAngle === 0!
  {id: 'mystery', label: '', bgA: '#111216', bgB: '#0D0E12', isMystery: true, icon: 'mystery'},
  {id: 'fx', label: 'FX', bgA: '#F59E0B', bgB: '#D97706', icon: 'fx'},
  {id: 'edit', label: 'Edit', bgA: '#2563EB', bgB: '#1D4ED8', icon: 'edit'},
  {id: 'voice', label: 'Voice', bgA: '#EC4899', bgB: '#BE185D', icon: 'voice'},
  {id: 'scene', label: 'Scene', bgA: '#7C3AED', bgB: '#5B21B6', icon: 'scene'},
  {id: 'script', label: 'Script', bgA: '#EF4444', bgB: '#B91C1C', icon: 'script'},
];

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function makeRoundedSquareShape(size: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

function createToolTileTexture(spec: ToolTileSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  if (spec.isMystery) {
    // Empty dark rounded-square mystery slot with crisp white dashed border.
    ctx.fillStyle = '#0F1014';
    ctx.fillRect(0, 0, 256, 256);
    drawRoundRect(ctx, 18, 18, 220, 220, 34);
    ctx.fillStyle = '#111318';
    ctx.fill();
    ctx.save();
    ctx.setLineDash([20, 14]);
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.stroke();
    ctx.restore();

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // Glossy vibrant rounded square gradient tile face.
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, spec.bgA);
  g.addColorStop(1, spec.bgB);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle top glossy highlight arc
  const gloss = ctx.createLinearGradient(0, 0, 0, 140);
  gloss.addColorStop(0, 'rgba(255,255,255,0.34)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, 256, 130);

  // Crisp white vector icon centered in upper half
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (spec.icon) {
    case 'script':
      // Lines / script page
      drawRoundRect(ctx, 84, 58, 88, 96, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(104, 86);
      ctx.lineTo(152, 86);
      ctx.moveTo(104, 110);
      ctx.lineTo(148, 110);
      ctx.moveTo(104, 134);
      ctx.lineTo(132, 134);
      ctx.stroke();
      break;
    case 'scene':
      // Clapper / frame icon
      drawRoundRect(ctx, 74, 68, 108, 82, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(74, 96);
      ctx.lineTo(182, 96);
      ctx.moveTo(104, 68);
      ctx.lineTo(94, 96);
      ctx.moveTo(144, 68);
      ctx.lineTo(134, 96);
      ctx.stroke();
      break;
    case 'voice':
      // Microphone capsule
      drawRoundRect(ctx, 106, 56, 44, 66, 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(128, 108, 34, 0.15, Math.PI - 0.15, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(128, 142);
      ctx.lineTo(128, 160);
      ctx.stroke();
      break;
    case 'edit':
      // Scissors / cut blades
      ctx.beginPath();
      ctx.arc(98, 132, 16, 0, Math.PI * 2);
      ctx.arc(158, 132, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(108, 120);
      ctx.lineTo(160, 62);
      ctx.moveTo(148, 120);
      ctx.lineTo(96, 62);
      ctx.stroke();
      break;
    case 'fx':
      // Sparkle star
      ctx.beginPath();
      ctx.moveTo(128, 56);
      ctx.lineTo(144, 96);
      ctx.lineTo(184, 110);
      ctx.lineTo(144, 124);
      ctx.lineTo(128, 164);
      ctx.lineTo(112, 124);
      ctx.lineTo(72, 110);
      ctx.lineTo(112, 96);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      break;
  }
  ctx.restore();

  // Label cleanly anchored in lower third
  ctx.font = '800 36px Figtree, Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.label, 128, 206);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Deterministic latitude/longitude surface dot positions (~900 dots) on radius `GLOBE_DOT_RADIUS`.
 */
function buildLatLonDots(radius: number, targetCount: number): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  const rings = 24;
  for (let r = 1; r < rings; r++) {
    const phi = (r / rings) * Math.PI; // 0 (north pole) -> PI (south pole)
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const circumference = sinP * 2 * Math.PI;
    const countOnRing = Math.max(8, Math.round((circumference / (2 * Math.PI)) * 56));
    for (let k = 0; k < countOnRing; k++) {
      const theta = (k / countOnRing) * Math.PI * 2;
      pts.push([
        sinP * Math.cos(theta) * radius,
        cosP * radius,
        sinP * Math.sin(theta) * radius,
      ]);
    }
  }
  // Cap or pad cleanly near targetCount (~900).
  return pts.slice(0, targetCount);
}

/**
 * Compute deterministic carousel rotation angle so the empty dashed mystery slot (index 0)
 * spins briskly during 238–256f and eases squarely to front (+Z, angle=0) during 256–270f.
 */
export function getCarouselAngle(frame: number): number {
  if (frame < 226) return Math.PI * 1.4;
  if (frame < 256) {
    // Smooth lively spin of ~1.1 revolutions approaching the front.
    const t = clamp01((frame - 226) / 30);
    return lerp(Math.PI * 1.65, Math.PI * 0.48, easeOutCubic(t));
  }
  // Ease squarely onto the empty dashed black mystery tile at angle = 0!
  const settle = easeInOutCubic(clamp01((frame - 256) / 14));
  return lerp(Math.PI * 0.48, 0.0, settle);
}

/**
 * 100% deterministic InstancedMesh particle systems + Beat 4 Dotted 3D Globe & 6-Tile Carousel:
 *  - ZERO Math.random(), ZERO useFrame(), ZERO THREE.Clock.
 *  - MeshStandardMaterial ONLY.
 *  - ZERO chunky Lego-brick explosions or flat brown sticker circle!
 */
export const Particles: React.FC<ParticlesProps> = ({frame, rocketFeetWorldPos = null}) => {
  const shardRef = useRef<THREE.InstancedMesh>(null);
  const footSparkRef = useRef<THREE.InstancedMesh>(null);
  const burstRef = useRef<THREE.InstancedMesh>(null);
  const globeDotsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // --- Beat 2 perimeter slanted spark shards (keeping 2.4M counter & digits unobstructed!) ---
  const shardSeeds = useMemo<ShardSeed[]>(() => {
    const rng = createSeededRng(20261231);
    const palette = [HOOK_COLORS.cyanGlow, '#FFFFFF', '#93C5FD', '#E2E8F0'];
    return Array.from({length: SHARD_COUNT}, (_, i) => {
      // Push X strictly toward outer perimeter (|x| > 1.25) or high/low bands.
      const side = rng() < 0.5 ? -1 : 1;
      const inOuter = rng() < 0.72;
      const x = inOuter ? side * (1.28 + rng() * 0.95) : (rng() - 0.5) * 3.0;
      const y = inOuter ? (rng() - 0.5) * 3.6 : (rng() < 0.5 ? 1.55 + rng() * 0.9 : -1.55 - rng() * 0.9);
      return {
        x,
        y,
        z: -0.9 + rng() * 1.4,
        speedY: 1.8 + rng() * 2.4,
        speedX: side * (0.25 + rng() * 0.45),
        delay: rng() * 24,
        len: 0.14 + rng() * 0.24,
        thick: 0.008 + rng() * 0.008,
        color: palette[i % palette.length],
      };
    });
  }, []);

  // --- Beat 2 downward foot sparks beneath spline-riding hero ---
  const footSeeds = useMemo(() => {
    const rng = createSeededRng(884422);
    return Array.from({length: FOOT_SPARK_COUNT}, (_, i) => ({
      offsetX: (rng() - 0.5) * 0.22,
      spreadX: (rng() - 0.5) * 0.65,
      spreadZ: (rng() - 0.5) * 0.35,
      speedY: 1.4 + rng() * 2.2,
      phase: rng(),
      size: 0.016 + rng() * 0.022,
      color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? HOOK_COLORS.cyanGlow : HOOK_COLORS.splineBlue,
    }));
  }, []);

  // --- Beat 4 latitude/longitude surface dots (~900 dots) ---
  const globeDots = useMemo(() => buildLatLonDots(GLOBE_DOT_RADIUS, GLOBE_DOT_COUNT), []);

  // --- Beat 4a 1,100 tiny crisp micro-shards (scale 0.02–0.05) erupting & pooling on ground ---
  const burstSeeds = useMemo<BurstSeed[]>(() => {
    const rng = createSeededRng(909095);
    return Array.from({length: BURST_SHARD_COUNT}, (_, i) => {
      const ang = rng() * Math.PI * 2;
      const elev = (rng() - 0.35) * Math.PI * 0.85;
      const dx = Math.cos(ang) * Math.cos(elev);
      const dy = Math.sin(elev);
      const dz = Math.sin(ang) * Math.cos(elev);

      const cPick = rng();
      const color =
        cPick < 0.44
          ? '#DCE2EC'
          : cPick < 0.64
            ? '#FFFFFF'
            : cPick < 0.86
              ? HOOK_COLORS.cyanGlow
              : '#D97706'; // muted amber accent

      const targetDot = globeDots[i % globeDots.length];
      return {
        dirX: dx,
        dirY: dy,
        dirZ: dz,
        speed: 1.05 + rng() * 1.95,
        poolBias: rng() < 0.36 ? 1.0 : 0.0,
        size: 0.015 + rng() * 0.019, // ultra-crisp fine micro-shards!
        elong: 1.8 + rng() * 1.9,
        color,
        spinRate: 5 + rng() * 12,
        globeX: targetDot[0],
        globeY: targetDot[1] + GLOBE_CENTER_Y,
        globeZ: targetDot[2],
      };
    });
  }, [globeDots]);

  // Glossy bevel-rounded square tile geometry & textures
  const {tileGeo, tileFaceGeo, tileTextures} = useMemo(() => {
    const size = 0.76;
    const shape = makeRoundedSquareShape(size, 0.13);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.10,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 10,
    });
    geo.center();

    // Front face plane strictly proud of bevel front (+0.078 vs slab front +0.078 -> place at +0.088)
    const face = new THREE.PlaneGeometry(size - 0.05, size - 0.05);
    const textures = TOOL_TILES.map((t) => createToolTileTexture(t));
    return {tileGeo: geo, tileFaceGeo: face, tileTextures: textures};
  }, []);

  useEffect(() => {
    return () => {
      tileGeo.dispose();
      tileFaceGeo.dispose();
      tileTextures.forEach((t) => t.dispose());
    };
  }, [tileGeo, tileFaceGeo, tileTextures]);

  // Initialize instance colors once.
  useLayoutEffect(() => {
    const tmp = new THREE.Color();
    if (shardRef.current) {
      shardSeeds.forEach((s, i) => {
        tmp.set(s.color);
        shardRef.current!.setColorAt(i, tmp);
      });
      if (shardRef.current.instanceColor) shardRef.current.instanceColor.needsUpdate = true;
    }
    if (footSparkRef.current) {
      footSeeds.forEach((s, i) => {
        tmp.set(s.color);
        footSparkRef.current!.setColorAt(i, tmp);
      });
      if (footSparkRef.current.instanceColor) footSparkRef.current.instanceColor.needsUpdate = true;
    }
    if (burstRef.current) {
      burstSeeds.forEach((s, i) => {
        tmp.set(s.color);
        burstRef.current!.setColorAt(i, tmp);
      });
      if (burstRef.current.instanceColor) burstRef.current.instanceColor.needsUpdate = true;
    }
    if (globeDotsRef.current) {
      globeDots.forEach((_, i) => {
        const shade = i % 5 === 0 ? '#E2E8F0' : i % 2 === 0 ? '#B5BDC9' : '#8C96A6';
        tmp.set(shade);
        globeDotsRef.current!.setColorAt(i, tmp);
      });
      if (globeDotsRef.current.instanceColor) globeDotsRef.current.instanceColor.needsUpdate = true;
    }
  }, [shardSeeds, footSeeds, burstSeeds, globeDots]);

  const showBeat2Shards = frame >= 100 && frame < 152;
  const showFootSparks = frame >= 122 && frame < 149 && Boolean(rocketFeetWorldPos);
  const showBurst = frame >= 216 && frame < 238;
  const showGlobe = frame >= 224;

  // Compute deterministic matrices every render.
  useLayoutEffect(() => {
    if (shardRef.current && showBeat2Shards) {
      const localF = frame - 100;
      const env = clamp01(localF / 8) * clamp01((152 - frame) / 8);
      for (let i = 0; i < SHARD_COUNT; i++) {
        const s = shardSeeds[i];
        const cycle = ((localF * 0.055 + s.delay * 0.08) % 1 + 1) % 1;
        const px = s.x + s.speedX * cycle;
        const py = s.y - 1.4 + s.speedY * cycle;
        const pz = s.z;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, -0.32); // crisp slanted streaks
        dummy.scale.set(s.thick * env, s.len * env, s.thick * env);
        dummy.updateMatrix();
        shardRef.current.setMatrixAt(i, dummy.matrix);
      }
      shardRef.current.instanceMatrix.needsUpdate = true;
    }

    if (footSparkRef.current && showFootSparks && rocketFeetWorldPos) {
      const [fx, fy, fz] = rocketFeetWorldPos;
      const localF = frame - 122;
      for (let i = 0; i < FOOT_SPARK_COUNT; i++) {
        const s = footSeeds[i];
        const t = ((localF * 0.14 + s.phase) % 1 + 1) % 1;
        const px = fx + s.offsetX + s.spreadX * t;
        const py = fy - s.speedY * t * 0.85;
        const pz = fz + s.spreadZ * t;
        const fade = (1 - t) * 1.1;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, 0, s.spreadX * 0.45);
        dummy.scale.set(s.size * fade, s.size * 2.4 * fade, s.size * fade);
        dummy.updateMatrix();
        footSparkRef.current.setMatrixAt(i, dummy.matrix);
      }
      footSparkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (burstRef.current && showBurst) {
      const originY = -0.92;
      const floorY = -1.34;
      const burstT = easeOutCubic(clamp01((frame - 216) / 7));
      const snapT = easeInOutCubic(clamp01((frame - 223) / 11));
      const fadeOut = clamp01((238 - frame) / 5);

      for (let i = 0; i < BURST_SHARD_COUNT; i++) {
        const s = burstSeeds[i];
        const minRad = 0.56; // keep squashed hero penguin's > < eyes razor clear!
        const bx = s.dirX * (minRad + burstT * s.speed * 1.22);
        let by =
          originY +
          s.dirY * (minRad * 0.55 + burstT * s.speed * 1.15) -
          burstT * burstT * (s.poolBias > 0 ? 0.92 : 0.22);
        const bz = s.dirZ * (minRad * 0.65 + burstT * s.speed * 1.05);
        // Keep central face corridor open on front side.
        if (bz > 0.1 && Math.hypot(bx, by - originY) < 0.55) {
          by += by >= originY ? 0.55 : -0.45;
        }
        // Pool thickly along ground plane beneath squashed penguin feet!
        if (s.poolBias > 0 && by < floorY) {
          by = floorY + (i % 7) * 0.012;
        }

        const x = lerp(bx, s.globeX, snapT);
        const y = lerp(by, s.globeY, snapT);
        const z = lerp(bz, s.globeZ, snapT);
        const sc = s.size * (0.65 + 0.5 * burstT) * (snapT > 0.7 ? fadeOut : 1);

        dummy.position.set(x, y, z);
        dummy.rotation.set(s.spinRate * burstT, s.spinRate * 0.6 * burstT, s.dirX * 0.5);
        dummy.scale.set(sc * 0.72, sc * lerp(s.elong, 1.0, snapT), sc * 0.72);
        dummy.updateMatrix();
        burstRef.current.setMatrixAt(i, dummy.matrix);
      }
      burstRef.current.instanceMatrix.needsUpdate = true;
    }

    if (globeDotsRef.current && showGlobe) {
      for (let i = 0; i < globeDots.length; i++) {
        const p = globeDots[i];
        dummy.position.set(p[0], p[1], p[2]);
        dummy.rotation.set(0, 0, 0);
        const ds = 0.016;
        dummy.scale.set(ds, ds, ds);
        dummy.updateMatrix();
        globeDotsRef.current.setMatrixAt(i, dummy.matrix);
      }
      globeDotsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [
    frame,
    showBeat2Shards,
    showFootSparks,
    showBurst,
    showGlobe,
    rocketFeetWorldPos,
    shardSeeds,
    footSeeds,
    burstSeeds,
    globeDots,
    dummy,
  ]);

  // Beat 4 globe grow-in & gentle spin.
  const globeScale = showGlobe ? easeOutCubic(clamp01((frame - 224) / 10)) : 0;
  const globeSpinY = (frame - 224) * 0.028;
  const carouselAngle = getCarouselAngle(frame);

  return (
    <group>
      {/* Beat 2 perimeter slanted cyan/white spark shards */}
      <instancedMesh
        ref={shardRef}
        args={[undefined, undefined, SHARD_COUNT]}
        visible={showBeat2Shards}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.35}
          metalness={0.2}
          emissive="#38BDF8"
          emissiveIntensity={0.65}
        />
      </instancedMesh>

      {/* Beat 2 crisp tiny downward sparks beneath hero penguin's feet */}
      <instancedMesh
        ref={footSparkRef}
        args={[undefined, undefined, FOOT_SPARK_COUNT]}
        visible={showFootSparks}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.25}
          metalness={0.15}
          emissive="#38BDF8"
          emissiveIntensity={1.1}
        />
      </instancedMesh>

      {/* Beat 4a ~1,100 tiny crisp micro-shards (scale 0.02–0.05) erupting radially & pooling */}
      <instancedMesh
        ref={burstRef}
        args={[undefined, undefined, BURST_SHARD_COUNT]}
        visible={showBurst}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.32} metalness={0.65} />
      </instancedMesh>

      {/* Beat 4b Dotted Matte Dark-Graphite 3D Globe + 6-Tile Equator Carousel */}
      {showGlobe && (
        <group position={[0, GLOBE_CENTER_Y, 0]} scale={[globeScale, globeScale, globeScale]}>
          {/* Rotating inner dark-graphite core sphere (occludes back dots cleanly) + surface dots */}
          <group rotation={[0.14, globeSpinY, 0]}>
            <mesh>
              <sphereGeometry args={[GLOBE_CORE_RADIUS, 36, 28]} />
              <meshStandardMaterial
                color={HOOK_COLORS.globeDark}
                roughness={0.82}
                metalness={0.12}
              />
            </mesh>
            <instancedMesh
              ref={globeDotsRef}
              args={[undefined, undefined, globeDots.length]}
              frustumCulled={false}
            >
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial
                color="#CFD6E0"
                emissive="#94A3B8"
                emissiveIntensity={0.28}
                roughness={0.45}
                metalness={0.4}
              />
            </instancedMesh>
          </group>

          {/* 6 glossy bevel-rounded 3D square tiles orbiting the equator */}
          <group>
            {TOOL_TILES.map((spec, idx) => {
              const theta = carouselAngle + (idx / TOOL_TILES.length) * Math.PI * 2;
              const normTheta = Math.atan2(Math.sin(theta), Math.cos(theta));
              const tx = Math.sin(theta) * CAROUSEL_RADIUS;
              const tz = Math.cos(theta) * CAROUSEL_RADIUS;
              const ty = spec.isMystery ? -0.02 : Math.sin(theta * 2 + frame * 0.04) * 0.04;
              // Keep front & flanking side tiles oriented warmly toward the camera (never showing back face!).
              const rotY = normTheta * 0.62;
              return (
                <group key={spec.id} position={[tx, ty, tz]} rotation={[0, rotY, 0]}>
                  <mesh geometry={tileGeo}>
                    <meshStandardMaterial
                      color={spec.isMystery ? '#14151B' : spec.bgB}
                      roughness={spec.isMystery ? 0.68 : 0.28}
                      metalness={spec.isMystery ? 0.15 : 0.18}
                    />
                  </mesh>
                  {/* Crisp tile face offset safely proud of bevel front (zero Z-fighting) */}
                  <mesh geometry={tileFaceGeo} position={[0, 0, 0.092]}>
                    <meshStandardMaterial
                      color="#000000"
                      emissive="#FFFFFF"
                      emissiveMap={tileTextures[idx]}
                      emissiveIntensity={spec.isMystery ? 1.0 : 0.96}
                      roughness={1}
                      metalness={0}
                      side={THREE.FrontSide}
                    />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>
      )}
    </group>
  );
};
