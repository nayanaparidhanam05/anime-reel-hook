import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {staticFile} from 'remotion';
import {HOOK_COLORS} from '../hookTheme';
import {PLACEHOLDER_CARDS, STILL_FILES, TOTAL_WALL_CARDS, PlaceholderCardMeta} from '../stillsConfig';
import {clamp01, easeInOutCubic, easeOutCubic, lerp} from '../utils/prng';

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

/**
 * Generates a rich stylized anime-frame placeholder texture when public/stills/ has < 12 stills.
 */
function createPlaceholderCardTexture(meta: PlaceholderCardMeta, index: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 420;
  c.height = 520;
  const ctx = c.getContext('2d')!;

  // Layered atmospheric sky.
  const sky = ctx.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, meta.bgTop);
  sky.addColorStop(0.68, meta.bgBottom);
  sky.addColorStop(1, '#0C0D12');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, c.width, c.height);

  // Glowing anime moon / sun disc.
  const mx = 110 + ((index * 73) % 200);
  const my = 145 + ((index * 41) % 80);
  const halo = ctx.createRadialGradient(mx, my, 12, mx, my, 125);
  halo.addColorStop(0, meta.moonColor);
  halo.addColorStop(0.32, `${meta.accent}55`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.beginPath();
  ctx.arc(mx, my, 46, 0, Math.PI * 2);
  ctx.fillStyle = meta.moonColor;
  ctx.fill();

  // Diagonal anime speed lines.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const sx = (i * 68 + index * 29) % 420;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx - 120, c.height);
    ctx.stroke();
  }
  ctx.restore();

  // Stylized foreground silhouette skyline / hills.
  ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(0, 340);
  const steps = 6;
  for (let s = 0; s <= steps; s++) {
    const px = (s / steps) * 420;
    const py = 270 + ((s * 57 + index * 37) % 105);
    ctx.lineTo(px, py);
  }
  ctx.lineTo(420, 520);
  ctx.closePath();
  ctx.fill();

  // Subtle glowing accent horizon bars / neon windows.
  ctx.fillStyle = meta.accent;
  for (let b = 0; b < 5; b++) {
    const bx = 38 + b * 76 + ((index * 13) % 18);
    const by = 360 + ((b * 23 + index * 17) % 50);
    ctx.globalAlpha = 0.72;
    ctx.fillRect(bx, by, 22, 6);
  }
  ctx.globalAlpha = 1;

  // Frame border & bottom metadata badge.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 8, 8, c.width - 16, c.height - 16, 20);
  ctx.stroke();

  // Episode tag pill.
  drawRoundRect(ctx, 26, 28, 152, 36, 18);
  ctx.fillStyle = 'rgba(12, 12, 16, 0.72)';
  ctx.fill();
  ctx.font = '700 18px Figtree, Inter, sans-serif';
  ctx.fillStyle = meta.accent;
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.tag, 42, 46);

  // Title caption bar at bottom.
  const botGrad = ctx.createLinearGradient(0, 395, 0, 520);
  botGrad.addColorStop(0, 'rgba(12,12,16,0)');
  botGrad.addColorStop(1, 'rgba(12,12,16,0.92)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, 395, c.width, 125);

  ctx.font = '800 28px Figtree, Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(meta.title, 28, 468);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Soft studio gradient backdrop dome so background feels rich matte charcoal, never dead void. */
export const StudioBackdrop: React.FC<{beatIndex: number; frame: number}> = ({beatIndex, frame}) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = HOOK_COLORS.bgMatte;
    ctx.fillRect(0, 0, 512, 512);

    const g1 = ctx.createRadialGradient(256, 220, 20, 256, 230, 340);
    g1.addColorStop(0, 'rgba(42, 54, 82, 0.55)');
    g1.addColorStop(0.55, 'rgba(24, 24, 28, 0.25)');
    g1.addColorStop(1, 'rgba(18, 18, 18, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 512, 512);

    const g2 = ctx.createRadialGradient(256, 360, 10, 256, 360, 240);
    g2.addColorStop(0, 'rgba(242, 159, 36, 0.14)');
    g2.addColorStop(1, 'rgba(18, 18, 18, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 512, 512);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useEffect(() => () => tex.dispose(), [tex]);

  const pulse = 0.85 + Math.sin(frame * 0.05) * 0.08 + (beatIndex === 2 ? 0.15 : 0);

  return (
    <mesh position={[0, 0.2, -13]} scale={[18, 22, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={tex}
        transparent
        opacity={Math.min(1, pulse)}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
};

interface StillsWallProps {
  frame: number;
  opacity: number;
  visible: boolean;
}

/**
 * Beat 1: Full-bleed tilted 3D wall of 12 stills drifting smoothly in depth with fog falloff.
 */
export const StillsWall: React.FC<StillsWallProps> = ({frame, opacity, visible}) => {
  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    return Array.from({length: TOTAL_WALL_CARDS}, (_, i) => {
      const file = STILL_FILES[i];
      if (file) {
        const t = loader.load(staticFile(`stills/${file}`));
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      }
      return createPlaceholderCardTexture(PLACEHOLDER_CARDS[i % PLACEHOLDER_CARDS.length], i);
    });
  }, []);

  useEffect(() => {
    return () => {
      textures.forEach((t) => t.dispose());
    };
  }, [textures]);

  if (!visible || opacity <= 0.01) return null;

  const driftY = (frame / 90) * 0.85;
  const driftZ = (frame / 90) * 1.15;

  const cols = 3;
  const rows = 4;
  const spacingX = 1.52;
  const spacingY = 1.88;

  return (
    <group
      position={[0.12, -0.35 + driftY, -4.4 + driftZ]}
      rotation={[-0.24, -0.26, 0.08]}
    >
      {Array.from({length: TOTAL_WALL_CARDS}, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = (col - 1) * spacingX;
        const y = (1.5 - row) * spacingY;
        const zOff = ((i % 3) - 1) * 0.24 + Math.sin(frame * 0.04 + i) * 0.08;
        return (
          <group key={i} position={[x, y, zOff]}>
            <mesh>
              <boxGeometry args={[1.28, 1.58, 0.04]} />
              <meshStandardMaterial color="#1A1B20" roughness={0.6} metalness={0.25} />
            </mesh>
            <mesh position={[0, 0, 0.022]}>
              <planeGeometry args={[1.24, 1.54]} />
              <meshBasicMaterial
                map={textures[i]}
                transparent
                opacity={opacity}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

interface InsightsCardProps {
  progress: number; // 0..1 curve & counter rise
  enterY: number;
  tiltX: number;
  tiltY: number;
  visible: boolean;
  scale?: number;
  /** Returns leading world point of spline curve so Mascot can ride it cleanly. */
  curvePoints: THREE.CatmullRomCurve3;
}

export function buildInsightsCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.05, -0.58, 0.26),
    new THREE.Vector3(-0.55, -0.44, 0.29),
    new THREE.Vector3(-0.08, -0.10, 0.34),
    new THREE.Vector3(0.36, 0.42, 0.38),
    new THREE.Vector3(0.72, 1.12, 0.42),
    new THREE.Vector3(0.96, 1.82, 0.46), // Shoots clearly past card upper border!
  ]);
}

/**
 * Beat 2: Sleek dark 3D glass Insights card with fast-climbing illustrative counter
 * and a thick glowing 3D spline curve shooting past its upper border.
 */
export const InsightsCard: React.FC<InsightsCardProps> = ({
  progress,
  enterY,
  tiltX,
  tiltY,
  visible,
  scale = 1,
  curvePoints,
}) => {
  const {canvas, tex} = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 680;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return {canvas: c, tex: t};
  }, []);

  const tubeGeo = useMemo(() => {
    return new THREE.TubeGeometry(curvePoints, 72, 0.056, 12, false);
  }, [curvePoints]);

  const glowTubeGeo = useMemo(() => {
    return new THREE.TubeGeometry(curvePoints, 72, 0.105, 10, false);
  }, [curvePoints]);

  useEffect(() => {
    return () => {
      tex.dispose();
      tubeGeo.dispose();
      glowTubeGeo.dispose();
    };
  }, [tex, tubeGeo, glowTubeGeo]);

  // Progressive curve reveal using setDrawRange (fast & deterministic on Swangle).
  const clampedP = clamp01(progress);
  const drawRatio = easeInOutCubic(clampedP);
  const totalTubeIdx = tubeGeo.index ? tubeGeo.index.count : 0;
  tubeGeo.setDrawRange(0, Math.floor(totalTubeIdx * drawRatio / 3) * 3);
  const totalGlowIdx = glowTubeGeo.index ? glowTubeGeo.index.count : 0;
  glowTubeGeo.setDrawRange(0, Math.floor(totalGlowIdx * drawRatio / 3) * 3);

  const tipPt = curvePoints.getPointAt(Math.max(0.001, Math.min(0.999, drawRatio)));

  // Repaint Insights card canvas face.
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Frosted dark glass slab.
    drawRoundRect(ctx, 8, 8, W - 16, H - 16, 42);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(30, 34, 46, 0.92)');
    bg.addColorStop(1, 'rgba(18, 19, 24, 0.95)');
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.stroke();

    // Header row.
    ctx.font = '800 28px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText('Insights', 48, 66);

    ctx.font = '600 20px Figtree, Inter, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.fillText('Illustrative reach · 28d', 48, 102);

    // Growth pill top-right.
    const pct = Math.round(120 + easeOutCubic(clampedP) * 1720);
    const pillTxt = `+${pct.toLocaleString()}% ↑`;
    ctx.font = '800 24px Figtree, Inter, sans-serif';
    const pw = ctx.measureText(pillTxt).width;
    drawRoundRect(ctx, W - pw - 86, 48, pw + 40, 46, 23);
    ctx.fillStyle = 'rgba(242, 159, 36, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 159, 36, 0.52)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = HOOK_COLORS.amberBright;
    ctx.fillText(pillTxt, W - pw - 66, 72);

    // Climbing illustrative counter.
    const viewsM = lerp(0.014, 2.4, easeOutCubic(clampedP));
    const displayViews =
      viewsM < 1.0 ? `${Math.round(viewsM * 1000)}K` : `${viewsM.toFixed(2)}M`;

    ctx.font = '800 108px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(displayViews, 44, 198);

    ctx.font = '700 26px Figtree, Inter, sans-serif';
    ctx.fillStyle = HOOK_COLORS.cyanGlow;
    ctx.fillText('VIEWS', 48, 266);

    // Subtle chart gridlines.
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    for (let g = 0; g < 4; g++) {
      const gy = 335 + g * 80;
      ctx.beginPath();
      ctx.moveTo(48, gy);
      ctx.lineTo(W - 48, gy);
      ctx.stroke();
    }

    // Bottom metric row.
    const metrics = [
      {label: 'SHARES', val: `${Math.round(2.4 + clampedP * 84)}K`},
      {label: 'SAVES', val: `${Math.round(4.1 + clampedP * 118)}K`},
      {label: 'AVG WATCH', val: `${Math.round(62 + clampedP * 32)}%`},
    ];
    metrics.forEach((m, idx) => {
      const mx = 52 + idx * 238;
      ctx.font = '700 17px Figtree, Inter, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fillText(m.label, mx, 608);
      ctx.font = '800 28px Figtree, Inter, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(m.val, mx, 638);
    });

    tex.needsUpdate = true;
  }

  if (!visible) return null;

  return (
    <group
      position={[0, enterY, 0]}
      rotation={[tiltX, tiltY, 0]}
      scale={[scale, scale, scale]}
    >
      {/* Glass backing body */}
      <mesh>
        <boxGeometry args={[2.76, 2.44, 0.14]} />
        <meshStandardMaterial
          color="#161922"
          roughness={0.28}
          metalness={0.55}
          transparent
          opacity={0.86}
        />
      </mesh>
      {/* Front UI face */}
      <mesh position={[0, 0, 0.075]}>
        <planeGeometry args={[2.72, 2.40]} />
        <meshBasicMaterial map={tex} transparent />
      </mesh>
      {/* Glowing soft outer halo spline */}
      {drawRatio > 0.02 && (
        <mesh geometry={glowTubeGeo}>
          <meshBasicMaterial
            color={HOOK_COLORS.amber}
            transparent
            opacity={0.26}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* Crisp thick glowing 3D spline curve shooting upward past top border */}
      {drawRatio > 0.02 && (
        <mesh geometry={tubeGeo}>
          <meshStandardMaterial
            color={HOOK_COLORS.amberBright}
            emissive={HOOK_COLORS.amber}
            emissiveIntensity={1.65}
            roughness={0.2}
            metalness={0.15}
          />
        </mesh>
      )}
      {/* Glowing tip orb riding the leading head of the curve */}
      {drawRatio > 0.04 && (
        <mesh position={[tipPt.x, tipPt.y, tipPt.z]}>
          <sphereGeometry args={[0.105, 16, 12]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      )}
    </group>
  );
};

interface TutorialLockCardsProps {
  frame: number;
  startFrame: number;
  visible: boolean;
  scale?: number;
}

const TUTORIAL_TITLES = [
  'AI ANIME IN 5 MIN',
  'FULL WORKFLOW',
  'VIRAL SECRET',
  'FREE TOOL?',
  'CHARACTER LOCK',
  'CLEAN STYLE',
];

function createTutorialFrontTexture(title: string, idx: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 240;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 400, 240);
  grad.addColorStop(0, idx % 2 === 0 ? '#1E293B' : '#272038');
  grad.addColorStop(1, '#121318');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 400, 240);

  drawRoundRect(ctx, 8, 8, 384, 224, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Play circle.
  ctx.beginPath();
  ctx.arc(200, 96, 32, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(242, 159, 36, 0.9)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(192, 82);
  ctx.lineTo(216, 96);
  ctx.lineTo(192, 110);
  ctx.closePath();
  ctx.fillStyle = '#121212';
  ctx.fill();

  ctx.font = '800 24px Figtree, Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(title, 200, 178);

  ctx.font = '600 16px Figtree, Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('TUTORIAL · 12:40', 200, 206);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createLockedBackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 240;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#141113';
  ctx.fillRect(0, 0, 400, 240);

  drawRoundRect(ctx, 8, 8, 384, 224, 22);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.58)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Soft red warning halo behind lock.
  const halo = ctx.createRadialGradient(200, 95, 6, 200, 95, 68);
  halo.addColorStop(0, 'rgba(239, 68, 68, 0.35)');
  halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(120, 20, 160, 150);

  // Crisp red padlock icon.
  ctx.strokeStyle = HOOK_COLORS.crimsonLock;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(200, 78, 18, Math.PI, 0, false);
  ctx.stroke();
  drawRoundRect(ctx, 172, 82, 56, 44, 10);
  ctx.fillStyle = HOOK_COLORS.crimsonLock;
  ctx.fill();
  ctx.fillStyle = '#141113';
  ctx.beginPath();
  ctx.arc(200, 101, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(197, 105, 6, 11);

  ctx.font = '800 24px Figtree, Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('Video unavailable', 200, 168);

  ctx.font = '600 15px Figtree, Inter, sans-serif';
  ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
  ctx.fillText('LOCKED · PRIVATE', 200, 198);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Beat 3: Six floating background tutorial cards flipping in 3D space
 * into darkened locked "Video unavailable" cards with red lock icons.
 */
export const TutorialLockCards: React.FC<TutorialLockCardsProps> = ({
  frame,
  startFrame,
  visible,
  scale = 1,
}) => {
  const fronts = useMemo(
    () => TUTORIAL_TITLES.map((t, i) => createTutorialFrontTexture(t, i)),
    [],
  );
  const backTex = useMemo(() => createLockedBackTexture(), []);

  useEffect(() => {
    return () => {
      fronts.forEach((f) => f.dispose());
      backTex.dispose();
    };
  }, [fronts, backTex]);

  if (!visible) return null;

  const slots: Array<{pos: [number, number, number]; tiltZ: number}> = [
    {pos: [-1.05, 1.05, -2.0], tiltZ: -0.06},
    {pos: [0.02, 1.25, -2.35], tiltZ: 0.03},
    {pos: [1.08, 1.02, -1.95], tiltZ: 0.07},
    {pos: [-1.02, -0.02, -1.75], tiltZ: 0.04},
    {pos: [0.02, 0.14, -2.05], tiltZ: -0.02},
    {pos: [1.06, -0.04, -1.7], tiltZ: -0.05},
  ];

  return (
    <group scale={[scale, scale, scale]}>
      {slots.map((slot, i) => {
        const delay = startFrame + 10 + i * 4;
        const flipP = easeInOutCubic(clamp01((frame - delay) / 14));
        const rotY = flipP * Math.PI;
        const floatY = Math.sin(frame * 0.06 + i * 1.1) * 0.045;
        return (
          <group
            key={i}
            position={[slot.pos[0], slot.pos[1] + floatY, slot.pos[2]]}
            rotation={[0.04, rotY, slot.tiltZ]}
          >
            {/* Thin dark slate slab */}
            <mesh>
              <boxGeometry args={[1.18, 0.72, 0.04]} />
              <meshStandardMaterial color="#18181B" roughness={0.6} metalness={0.3} />
            </mesh>
            {/* Front: tutorial promise */}
            <mesh position={[0, 0, 0.022]}>
              <planeGeometry args={[1.15, 0.69]} />
              <meshBasicMaterial map={fronts[i]} />
            </mesh>
            {/* Back: darkened locked card with red lock icon */}
            <mesh position={[0, 0, -0.022]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.15, 0.69]} />
              <meshBasicMaterial map={backTex} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** Subtle 3D speed streak ribbons flashing during the Beat 2 -> Beat 3 whip-pan. */
export const WhipStreaks: React.FC<{intensity: number}> = ({intensity}) => {
  if (intensity <= 0.01) return null;
  const rows = [
    {y: 1.5, z: -0.5, w: 3.8, c: HOOK_COLORS.amber},
    {y: 0.6, z: 0.2, w: 4.2, c: HOOK_COLORS.figmaBlue},
    {y: -0.2, z: -0.3, w: 3.6, c: '#FFFFFF'},
    {y: -1.0, z: 0.4, w: 4.0, c: HOOK_COLORS.amberBright},
    {y: 1.1, z: 0.5, w: 2.8, c: HOOK_COLORS.cyanGlow},
  ];
  return (
    <group>
      {rows.map((r, i) => (
        <mesh key={i} position={[0, r.y, r.z]}>
          <boxGeometry args={[r.w * intensity, 0.022, 0.015]} />
          <meshBasicMaterial
            color={r.c}
            transparent
            opacity={0.48 * intensity}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
};
