import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {staticFile} from 'remotion';
import {HOOK_COLORS} from '../hookTheme';
import {
  PLACEHOLDER_CARDS,
  STILL_FILES,
  TOTAL_WALL_CARDS,
  PlaceholderCardMeta,
} from '../stillsConfig';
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
 * Rich varied anime composition artwork generator (fallback when public/stills/ is empty).
 * Produces distinct silhouettes, skies, buildings, waves, lanterns, tracks, and clouds per slot.
 */
function paintAnimeArtwork(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  meta: PlaceholderCardMeta,
  idx: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const [cTop, cMid, cGround, cAccent] = meta.palette;
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, cTop);
  sky.addColorStop(0.58, cMid);
  sky.addColorStop(1, cGround);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // Diagonal anime light shafts for depth.
  const shaft = ctx.createLinearGradient(x, y, x + w * 0.8, y + h * 0.8);
  shaft.addColorStop(0, `${cAccent}38`);
  shaft.addColorStop(0.5, `${cAccent}10`);
  shaft.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(x + w * (0.1 + (idx % 3) * 0.2), y);
  ctx.lineTo(x + w * (0.45 + (idx % 3) * 0.15), y);
  ctx.lineTo(x + w * 0.9, y + h);
  ctx.lineTo(x + w * 0.4, y + h);
  ctx.closePath();
  ctx.fill();

  switch (meta.style) {
    case 'sunset_city': {
      // Glowing low sun
      const sg = ctx.createRadialGradient(x + w * 0.52, y + h * 0.52, 4, x + w * 0.52, y + h * 0.52, w * 0.42);
      sg.addColorStop(0, cAccent);
      sg.addColorStop(0.4, `${cMid}88`);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(x, y, w, h);
      // City skyline silhouettes
      ctx.fillStyle = cGround;
      for (let i = 0; i < 9; i++) {
        const bw = w / 8;
        const bh = h * (0.22 + ((i * 37 + idx * 13) % 35) / 100);
        ctx.fillRect(x + i * bw * 0.9, y + h - bh, bw * 0.86, bh);
        // Tiny warm windows
        ctx.fillStyle = `${cAccent}BB`;
        for (let r = 0; r < 3; r++) {
          ctx.fillRect(x + i * bw * 0.9 + 6, y + h - bh + 12 + r * 14, bw * 0.18, 5);
          ctx.fillRect(x + i * bw * 0.9 + bw * 0.42, y + h - bh + 18 + r * 14, bw * 0.16, 5);
        }
        ctx.fillStyle = cGround;
      }
      break;
    }
    case 'ocean_wave': {
      // Fluffy bright anime clouds
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(x + w * (0.18 + c * 0.22), y + h * (0.24 + (c % 2) * 0.06), w * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      // Layered rolling waves
      for (let layer = 0; layer < 4; layer++) {
        ctx.fillStyle = layer === 3 ? '#FFFFFF' : layer % 2 === 0 ? cGround : cMid;
        ctx.beginPath();
        const baseY = y + h * (0.56 + layer * 0.11);
        ctx.moveTo(x, y + h);
        for (let s = 0; s <= 12; s++) {
          const px = x + (s / 12) * w;
          const py = baseY + Math.sin(s * 0.9 + layer + idx) * (h * 0.05);
          ctx.lineTo(px, py);
        }
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'sakura_path': {
      // Sunlit path receding
      ctx.fillStyle = '#3B1E4E';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.42, y + h * 0.56);
      ctx.lineTo(x + w * 0.58, y + h * 0.56);
      ctx.lineTo(x + w * 0.88, y + h);
      ctx.lineTo(x + w * 0.12, y + h);
      ctx.closePath();
      ctx.fill();
      // Blossom canopies
      for (let p = 0; p < 14; p++) {
        ctx.fillStyle = p % 2 === 0 ? cAccent : cMid;
        ctx.beginPath();
        const side = p < 7 ? 0.08 + (p % 4) * 0.1 : 0.65 + (p % 4) * 0.1;
        ctx.arc(x + w * side, y + h * (0.14 + ((p * 23) % 34) / 100), w * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      // Floating petals
      ctx.fillStyle = '#FFF5F9';
      for (let d = 0; d < 18; d++) {
        ctx.beginPath();
        ctx.ellipse(
          x + ((d * 53 + idx * 19) % Math.max(1, w)),
          y + ((d * 37 + idx * 29) % Math.max(1, h)),
          4,
          2,
          d * 0.6,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      break;
    }
    case 'torii_dusk': {
      // Distant mountain ridge
      ctx.fillStyle = cGround;
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + h * 0.62);
      ctx.lineTo(x + w * 0.34, y + h * 0.46);
      ctx.lineTo(x + w * 0.65, y + h * 0.58);
      ctx.lineTo(x + w, y + h * 0.42);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      // Crisp crimson torii silhouette
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(x + w * 0.22, y + h * 0.32, w * 0.56, h * 0.06);
      ctx.fillRect(x + w * 0.28, y + h * 0.41, w * 0.44, h * 0.045);
      ctx.fillRect(x + w * 0.33, y + h * 0.34, w * 0.06, h * 0.56);
      ctx.fillRect(x + w * 0.61, y + h * 0.34, w * 0.06, h * 0.56);
      // Warm glow behind gate
      ctx.fillStyle = `${cAccent}45`;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.52, w * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lantern_night': {
      // Dark water reflection base
      ctx.fillStyle = '#090B14';
      ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
      // Floating lanterns + water trails
      for (let i = 0; i < 8; i++) {
        const lx = x + w * (0.1 + i * 0.115);
        const ly = y + h * (0.34 + ((i * 19 + idx * 7) % 24) / 100);
        const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, w * 0.09);
        lg.addColorStop(0, '#FEF08A');
        lg.addColorStop(0.45, cAccent);
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, w * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `${cAccent}55`;
        ctx.fillRect(lx - 4, y + h * 0.65, 8, h * 0.25);
      }
      break;
    }
    case 'cloud_train': {
      // Dramatic viaduct bridge across sunset clouds
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let c = 0; c < 6; c++) {
        ctx.beginPath();
        ctx.arc(x + w * (c * 0.2), y + h * 0.72, w * 0.19, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = cGround;
      ctx.fillRect(x, y + h * 0.52, w, h * 0.06);
      for (let p = 0; p < 5; p++) {
        ctx.fillRect(x + w * (0.1 + p * 0.2), y + h * 0.56, w * 0.05, h * 0.44);
      }
      // Glowing train car windows
      ctx.fillStyle = '#1E1B4B';
      ctx.fillRect(x + w * 0.06, y + h * 0.43, w * 0.72, h * 0.095);
      ctx.fillStyle = cAccent;
      for (let win = 0; win < 8; win++) {
        ctx.fillRect(x + w * (0.09 + win * 0.085), y + h * 0.455, w * 0.055, h * 0.042);
      }
      break;
    }
    case 'neon_alley':
    case 'cyber_rooftop': {
      // Perspective neon alley walls
      ctx.fillStyle = cGround;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.3, y + h * 0.35);
      ctx.lineTo(x + w * 0.3, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.lineTo(x + w * 0.7, y + h * 0.35);
      ctx.lineTo(x + w * 0.7, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      // Vertical neon signs
      ctx.fillStyle = cAccent;
      ctx.fillRect(x + w * 0.14, y + h * 0.18, w * 0.07, h * 0.38);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(x + w * 0.79, y + h * 0.22, w * 0.07, h * 0.34);
      // Rain streaks
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      for (let r = 0; r < 14; r++) {
        const rx = x + ((r * 41 + idx * 17) % Math.max(1, w));
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx - 18, y + h);
        ctx.stroke();
      }
      break;
    }
    case 'mecha_grid': {
      // Blueprint grid floor + cockpit silhouette
      ctx.strokeStyle = `${cAccent}45`;
      ctx.lineWidth = 2;
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        ctx.moveTo(x, y + h * (0.55 + g * 0.08));
        ctx.lineTo(x + w, y + h * (0.55 + g * 0.08));
        ctx.stroke();
      }
      ctx.fillStyle = cGround;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.28, y + h);
      ctx.lineTo(x + w * 0.38, y + h * 0.32);
      ctx.lineTo(x + w * 0.5, y + h * 0.2);
      ctx.lineTo(x + w * 0.62, y + h * 0.32);
      ctx.lineTo(x + w * 0.72, y + h);
      ctx.closePath();
      ctx.fill();
      // Glowing visor slit
      ctx.fillStyle = cAccent;
      ctx.fillRect(x + w * 0.42, y + h * 0.33, w * 0.16, h * 0.04);
      break;
    }
    case 'alpine_sky':
    default: {
      // Bright layered clouds & crisp alpine peaks
      ctx.fillStyle = '#FFFFFF';
      for (let c = 0; c < 5; c++) {
        ctx.beginPath();
        ctx.arc(x + w * (0.14 + c * 0.2), y + h * 0.34, w * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = cGround;
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + w * 0.28, y + h * 0.5);
      ctx.lineTo(x + w * 0.55, y + h * 0.72);
      ctx.lineTo(x + w * 0.82, y + h * 0.44);
      ctx.lineTo(x + w, y + h * 0.68);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function boxBlurCanvas(src: HTMLCanvasElement, radius = 3, passes = 3): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const tmp = new Uint8ClampedArray(d.length);
  const dia = radius * 2 + 1;

  for (let p = 0; p < passes; p++) {
    // Horizontal pass
    for (let y = 0; y < h; y++) {
      let r = 0, g = 0, b = 0;
      const row = y * w;
      for (let k = -radius; k <= radius; k++) {
        const cx = Math.max(0, Math.min(w - 1, k));
        const idx = (row + cx) * 4;
        r += d[idx]; g += d[idx + 1]; b += d[idx + 2];
      }
      for (let x = 0; x < w; x++) {
        const oi = (row + x) * 4;
        tmp[oi] = r / dia; tmp[oi + 1] = g / dia; tmp[oi + 2] = b / dia; tmp[oi + 3] = 255;
        const leftX = Math.max(0, x - radius);
        const rightX = Math.min(w - 1, x + radius + 1);
        const li = (row + leftX) * 4;
        const ri = (row + rightX) * 4;
        r += d[ri] - d[li];
        g += d[ri + 1] - d[li + 1];
        b += d[ri + 2] - d[li + 2];
      }
    }
    // Vertical pass
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let k = -radius; k <= radius; k++) {
        const cy = Math.max(0, Math.min(h - 1, k));
        const idx = (cy * w + x) * 4;
        r += tmp[idx]; g += tmp[idx + 1]; b += tmp[idx + 2];
      }
      for (let y = 0; y < h; y++) {
        const oi = (y * w + x) * 4;
        d[oi] = r / dia; d[oi + 1] = g / dia; d[oi + 2] = b / dia; d[oi + 3] = 255;
        const topY = Math.max(0, y - radius);
        const botY = Math.min(h - 1, y + radius + 1);
        const ti = (topY * w + x) * 4;
        const bi = (botY * w + x) * 4;
        r += tmp[bi] - tmp[ti];
        g += tmp[bi + 1] - tmp[ti + 1];
        b += tmp[bi + 2] - tmp[ti + 2];
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function createBlurredWallCardTexture(meta: PlaceholderCardMeta, idx: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 148;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#14161D';
  ctx.fillRect(0, 0, c.width, c.height);
  paintAnimeArtwork(ctx, 4, 4, c.width - 8, 102, meta, idx);

  // Subtle title strip hints (NO white border outline!)
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillRect(10, 114, 112, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(10, 128, 74, 6);

  const blurred = boxBlurCanvas(c, 3, 3);
  const tex = new THREE.CanvasTexture(blurred);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createSoftShadowPlaneTexture(w = 256, h = 200, r = 34): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 7; i++) {
    const pad = 6 + i * 6;
    drawRoundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, r);
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.065 + i * 0.025).toFixed(3)})`;
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createTileTexture(meta: PlaceholderCardMeta, idx: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 176;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 176);
  drawRoundRect(ctx, 2, 2, 252, 172, 18);
  ctx.save();
  ctx.clip();
  paintAnimeArtwork(ctx, 2, 2, 252, 172, meta, idx);
  ctx.restore();
  // Soft inner shading only — NO white outline stroke.
  const bot = ctx.createLinearGradient(0, 128, 0, 176);
  bot.addColorStop(0, 'rgba(0,0,0,0)');
  bot.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = bot;
  drawRoundRect(ctx, 2, 2, 252, 172, 18);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft studio gradient backdrop so background feels rich matte dark slate, never void. */
export const StudioBackdrop: React.FC<{beatIndex: number; frame: number}> = ({beatIndex, frame}) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = HOOK_COLORS.bgMatte;
    ctx.fillRect(0, 0, 512, 512);

    const g1 = ctx.createRadialGradient(256, 230, 18, 256, 230, 340);
    g1.addColorStop(0, 'rgba(46, 56, 82, 0.45)');
    g1.addColorStop(0.55, 'rgba(24, 25, 32, 0.22)');
    g1.addColorStop(1, 'rgba(18, 18, 21, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 512, 512);

    const g2 = ctx.createRadialGradient(256, 360, 12, 256, 360, 230);
    g2.addColorStop(0, 'rgba(245, 158, 11, 0.12)');
    g2.addColorStop(1, 'rgba(18, 18, 21, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 512, 512);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useEffect(() => () => tex.dispose(), [tex]);

  const pulse = 0.85 + Math.sin(frame * 0.05) * 0.06 + (beatIndex === 2 ? 0.12 : 0);

  return (
    <mesh position={[0, 0.2, -13.5]} scale={[20, 24, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial
        color="#000000"
        emissive="#FFFFFF"
        emissiveMap={tex}
        emissiveIntensity={Math.min(1, pulse)}
        roughness={1}
        metalness={0}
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
 * Beat 1: Dense curved wall of 28 pre-blurred anime cards darkened to ~35% brightness,
 * drifting diagonally with soft edges and ZERO white outlines.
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
      return createBlurredWallCardTexture(PLACEHOLDER_CARDS[i % PLACEHOLDER_CARDS.length], i);
    });
  }, []);

  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);

  if (!visible || opacity <= 0.01) return null;

  const cols = 4;
  const rows = 7;
  const spacingX = 1.54;
  const spacingY = 1.24;
  // Diagonal background drift across Beat 1!
  const driftX = (frame / 84) * 0.55 - 0.25;
  const driftY = (frame / 84) * 0.68 - 0.30;
  const driftZ = (frame / 84) * 0.35;

  return (
    <group position={[driftX, -0.15 + driftY, -4.8 + driftZ]} rotation={[-0.08, 0.04, 0.05]}>
      {Array.from({length: TOTAL_WALL_CARDS}, (_, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const nx = (col - (cols - 1) / 2) / ((cols - 1) / 2);
        const ny = ((rows - 1) / 2 - row) / ((rows - 1) / 2);
        const x = (col - (cols - 1) / 2) * spacingX;
        const y = ((rows - 1) / 2 - row) * spacingY;
        const curveZ = (nx * nx) * 0.65 + (ny * ny) * 0.20;
        const rotY = -nx * 0.18;
        const rotX = ny * 0.05;
        // Darkened to ~35% brightness (slightly softer toward edges for vignette depth).
        const dist = Math.hypot(nx * 0.72, ny * 0.70);
        const dim = Math.max(0.20, 0.38 - dist * 0.14) * opacity;

        return (
          <group key={i} position={[x, y, curveZ]} rotation={[rotX, rotY, 0]}>
            <mesh>
              <planeGeometry args={[1.38, 1.06]} />
              <meshStandardMaterial
                color="#000000"
                emissive="#FFFFFF"
                emissiveMap={textures[i]}
                emissiveIntensity={dim}
                roughness={1}
                metalness={0}
                side={THREE.FrontSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** Exact card local coordinates for the 2x3 thumbnail grid slots inside AnimeStudioCard. */
export const STUDIO_CARD_W = 2.74;
export const STUDIO_CARD_H = 2.02;

export function getStudioSlotLocalPos(slotIdx: number): [number, number, number] {
  const col = slotIdx % 3;
  const row = Math.floor(slotIdx / 3);
  const x = (col - 1) * 0.80;
  const y = row === 0 ? -0.14 : -0.68;
  return [x, y, 0.08];
}

interface AnimeStudioCardProps {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  visible: boolean;
  /** Array of 6 booleans indicating which slots have been snapped full. */
  filledSlots: boolean[];
  /** Per-slot bounce scale multiplier when a tile snaps in. */
  slotBounces?: number[];
}

/**
 * Beat 1: Dark `Anime Studio` feed/channel card rising above the bar with 6 empty dark slots,
 * soft rounded edges + drop shadow (NO white border outline), and per-slot arrival bounces.
 */
export const AnimeStudioCard: React.FC<AnimeStudioCardProps> = ({
  position,
  rotation,
  scale = 1,
  visible,
  filledSlots,
  slotBounces = [1, 1, 1, 1, 1, 1],
}) => {
  const tileTextures = useMemo(
    () =>
      [0, 1, 2, 3, 4, 8].map((cardIdx, i) => createTileTexture(PLACEHOLDER_CARDS[cardIdx], i)),
    [],
  );
  const shadowTex = useMemo(() => createSoftShadowPlaneTexture(256, 200, 34), []);

  const {canvas, tex} = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 880;
    c.height = 650;
    const ctx = c.getContext('2d')!;
    // Sleek dark channel card backing (NO white outline stroke!).
    drawRoundRect(ctx, 2, 2, c.width - 4, c.height - 4, 34);
    const bg = ctx.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, '#232631');
    bg.addColorStop(1, '#14161D');
    ctx.fillStyle = bg;
    ctx.fill();

    // Subtle soft top sheen
    const sheen = ctx.createLinearGradient(120, 0, c.width - 120, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(100, 4, c.width - 200, 3);

    // Mini banner strip at top
    ctx.save();
    drawRoundRect(ctx, 20, 20, c.width - 40, 96, 20);
    ctx.clip();
    const banner = ctx.createLinearGradient(20, 20, c.width - 20, 116);
    banner.addColorStop(0, '#1E3A8A');
    banner.addColorStop(0.5, '#6D28D9');
    banner.addColorStop(1, '#F59E0B');
    ctx.fillStyle = banner;
    ctx.fillRect(20, 20, c.width - 40, 96);
    ctx.restore();

    // Avatar circle + studio title + Subscribe button
    ctx.beginPath();
    ctx.arc(82, 168, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.font = '800 32px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#141418';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 82, 169);

    ctx.textAlign = 'left';
    ctx.font = '800 34px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Anime Studio', 138, 154);
    ctx.font = '600 20px Figtree, Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('@rishika_ai_studio · 412K subscribers', 138, 188);

    // Subscribe pill
    drawRoundRect(ctx, c.width - 172, 144, 138, 48, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.font = '700 20px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#121215';
    ctx.textAlign = 'center';
    ctx.fillText('Subscribe', c.width - 103, 169);

    // Tabs row
    ctx.textAlign = 'left';
    ctx.font = '700 20px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Videos', 42, 238);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText('Shorts', 132, 238);
    ctx.fillText('Workflows', 222, 238);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(42, 256, 66, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(28, 260, c.width - 56, 2);

    // 6 empty dark rounded thumbnail slot frames (matching getStudioSlotLocalPos)
    const slotW = 242;
    const slotH = 152;
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 3; col++) {
        const sx = 46 + col * 268;
        const sy = 294 + r * 174;
        drawRoundRect(ctx, sx, sy, slotW, slotH, 16);
        ctx.fillStyle = '#0D0E13';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return {canvas: c, tex: t};
  }, []);

  useEffect(() => {
    return () => {
      tex.dispose();
      shadowTex.dispose();
      tileTextures.forEach((t) => t.dispose());
    };
  }, [tex, shadowTex, tileTextures, canvas]);

  if (!visible) return null;

  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      {/* Soft drop shadow behind card */}
      <mesh position={[0, -0.10, -0.14]} renderOrder={1}>
        <planeGeometry args={[STUDIO_CARD_W + 0.56, STUDIO_CARD_H + 0.48]} />
        <meshStandardMaterial
          color="#000000"
          map={shadowTex}
          transparent
          opacity={0.76}
          roughness={1}
          metalness={0}
          depthWrite={false}
        />
      </mesh>
      {/* Solid dark backing slab */}
      <mesh>
        <boxGeometry args={[STUDIO_CARD_W, STUDIO_CARD_H, 0.08]} />
        <meshStandardMaterial color="#15171E" roughness={0.58} metalness={0.18} />
      </mesh>
      {/* Front face clearly offset (+0.056) with alphaTest to avoid transparent sorting artifacts */}
      <mesh position={[0, 0, 0.056]}>
        <planeGeometry args={[STUDIO_CARD_W - 0.02, STUDIO_CARD_H - 0.02]} />
        <meshStandardMaterial
          color="#000000"
          emissive="#FFFFFF"
          emissiveMap={tex}
          emissiveIntensity={1.0}
          roughness={1}
          metalness={0}
          transparent
          alphaTest={0.05}
          side={THREE.FrontSide}
        />
      </mesh>
      {/* Filled thumbnail tiles snapped into each slot with per-slot arrival bounce! */}
      {filledSlots.map((filled, idx) => {
        if (!filled) return null;
        const sp = getStudioSlotLocalPos(idx);
        const bs = slotBounces[idx] ?? 1;
        return (
          <mesh key={idx} position={[sp[0], sp[1], sp[2] + 0.012]} scale={[bs, bs, 1]}>
            <planeGeometry args={[0.72, 0.45]} />
            <meshStandardMaterial
              color="#000000"
              emissive="#FFFFFF"
              emissiveMap={tileTextures[idx]}
              emissiveIntensity={1.0}
              roughness={1}
              metalness={0}
              transparent
              alphaTest={0.05}
              side={THREE.FrontSide}
            />
          </mesh>
        );
      })}
    </group>
  );
};

export interface FlyingTileState {
  idx: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  visible: boolean;
}

/**
 * Glowing flying/carried thumbnail tiles for Beat 1's toss-and-carry choreography.
 */
export const FlyingTiles: React.FC<{tiles: FlyingTileState[]}> = ({tiles}) => {
  const textures = useMemo(
    () =>
      [0, 1, 2, 3, 4, 8].map((cardIdx, i) => createTileTexture(PLACEHOLDER_CARDS[cardIdx], i)),
    [],
  );
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);

  return (
    <group>
      {tiles.map((t) => {
        if (!t.visible) return null;
        return (
          <group
            key={t.idx}
            position={t.position}
            rotation={t.rotation}
            scale={[t.scale, t.scale, t.scale]}
          >
            <mesh>
              <boxGeometry args={[0.74, 0.47, 0.04]} />
              <meshStandardMaterial
                color="#181A22"
                roughness={0.48}
                metalness={0.22}
              />
            </mesh>
            <mesh position={[0, 0, 0.026]}>
              <planeGeometry args={[0.72, 0.45]} />
              <meshStandardMaterial
                color="#000000"
                emissive="#FFFFFF"
                emissiveMap={textures[t.idx]}
                emissiveIntensity={1.05}
                roughness={1}
                metalness={0}
                transparent
                alphaTest={0.05}
                side={THREE.FrontSide}
              />
            </mesh>
            <mesh position={[0, 0, -0.026]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.72, 0.45]} />
              <meshStandardMaterial
                color="#20232D"
                roughness={0.6}
                metalness={0.2}
                side={THREE.FrontSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/**
 * Beat 2 spline curve kept STRICTLY clamped so tip + hero penguin head stay below y = 460px
 * and stay clear on the RIGHT side away from the `2.4M` counter in the top-left quadrant.
 */
export function buildInsightsCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, -0.78, 0.16),
    new THREE.Vector3(-0.62, -0.68, 0.16),
    new THREE.Vector3(-0.18, -0.50, 0.17),
    new THREE.Vector3(0.24, -0.22, 0.18),
    new THREE.Vector3(0.60, 0.24, 0.19),
    new THREE.Vector3(0.88, 0.88, 0.20),
    new THREE.Vector3(1.04, 1.44, 0.21), // Rises cleanly above rim (~1.12) while staying safely below y=460px!
  ]);
}

function buildAreaFillGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  baseY: number,
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const clampedTopY = Math.min(p.y, 1.04); // keep area fill neatly tucked under card rim
    const vIdx = i * 2;
    positions[vIdx * 3 + 0] = p.x;
    positions[vIdx * 3 + 1] = baseY;
    positions[vIdx * 3 + 2] = p.z - 0.025;
    positions[(vIdx + 1) * 3 + 0] = p.x;
    positions[(vIdx + 1) * 3 + 1] = clampedTopY;
    positions[(vIdx + 1) * 3 + 2] = p.z - 0.025;

    uvs[vIdx * 2 + 0] = t;
    uvs[vIdx * 2 + 1] = 0;
    uvs[(vIdx + 1) * 2 + 0] = t;
    uvs[(vIdx + 1) * 2 + 1] = 1;

    if (i < segments) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface InsightsCardProps {
  progress: number; // 0..1 curve & counter rise
  position: [number, number, number];
  rotation: [number, number, number];
  visible: boolean;
  scale?: number;
  curvePoints: THREE.CatmullRomCurve3;
}

export const INSIGHTS_CARD_W = 2.74;
export const INSIGHTS_CARD_H = 2.24;

/**
 * Beat 2: Sleek dark 3D glass `Insights` card:
 * - Axes 0–3M, dates, gridlines, counter strictly locked in top-left quadrant.
 * - Sleek thin glowing spline (`TubeGeometry`, radius `0.045`, `#3B82F6`) + vertical area-fill gradient.
 * - MeshStandardMaterial only.
 */
export const InsightsCard: React.FC<InsightsCardProps> = ({
  progress,
  position,
  rotation,
  visible,
  scale = 1,
  curvePoints,
}) => {
  const {canvas, tex} = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 628;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return {canvas: c, tex: t};
  }, []);

  const areaTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(59, 130, 246, 0.50)');
    g.addColorStop(0.55, 'rgba(56, 189, 248, 0.22)');
    g.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  const tubeGeo = useMemo(() => new THREE.TubeGeometry(curvePoints, 72, 0.045, 12, false), [curvePoints]);
  const glowTubeGeo = useMemo(() => new THREE.TubeGeometry(curvePoints, 72, 0.088, 10, false), [curvePoints]);
  const areaGeo = useMemo(() => buildAreaFillGeometry(curvePoints, 64, -0.82), [curvePoints]);

  useEffect(() => {
    return () => {
      tex.dispose();
      areaTex.dispose();
      tubeGeo.dispose();
      glowTubeGeo.dispose();
      areaGeo.dispose();
    };
  }, [tex, areaTex, tubeGeo, glowTubeGeo, areaGeo]);

  const drawRatio = easeInOutCubic(clamp01(progress));
  const totalTubeIdx = tubeGeo.index ? tubeGeo.index.count : 0;
  tubeGeo.setDrawRange(0, Math.floor((totalTubeIdx * drawRatio) / 3) * 3);
  const totalGlowIdx = glowTubeGeo.index ? glowTubeGeo.index.count : 0;
  glowTubeGeo.setDrawRange(0, Math.floor((totalGlowIdx * drawRatio) / 3) * 3);
  const totalAreaIdx = areaGeo.index ? areaGeo.index.count : 0;
  areaGeo.setDrawRange(0, Math.floor((totalAreaIdx * drawRatio) / 6) * 6);

  const tipPt = curvePoints.getPointAt(Math.max(0.001, Math.min(0.999, drawRatio)));

  // Paint Insights face (counter strictly in top-left quadrant).
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    drawRoundRect(ctx, 8, 8, W - 16, H - 16, 36);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#20242E');
    bg.addColorStop(1, '#121318');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();

    // Header row
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '800 30px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Insights', 44, 58);

    ctx.textAlign = 'right';
    ctx.font = '600 18px Figtree, Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.fillText('Last 28 days', 478, 96);

    // Subtle tabs
    ctx.textAlign = 'left';
    ctx.font = '700 20px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('Overview', 44, 96);
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.fillText('Content', 158, 96);
    ctx.fillText('Audience', 260, 96);
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(44, 114, 92, 3);

    // Counter strictly locked in top-left quadrant
    ctx.font = '600 20px Figtree, Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.fillText('Views', 44, 152);

    const viewsM = lerp(0, 2.4, easeOutCubic(clamp01(progress)));
    const displayViews =
      viewsM < 0.01 ? '0' : viewsM < 1.0 ? `${Math.round(viewsM * 1000)}K` : `${viewsM.toFixed(1)}M`;

    ctx.font = '800 84px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(displayViews, 42, 212);

    // Small growth badge next to counter
    if (progress > 0.05) {
      const vw = ctx.measureText(displayViews).width;
      const pct = Math.round(easeOutCubic(clamp01(progress)) * 1840);
      drawRoundRect(ctx, 56 + vw, 190, 118, 42, 21);
      ctx.fillStyle = 'rgba(59, 130, 246, 0.20)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '800 20px Figtree, Inter, sans-serif';
      ctx.fillStyle = '#38BDF8';
      ctx.textAlign = 'center';
      ctx.fillText(`+${pct}% ↑`, 56 + vw + 59, 212);
    }

    // Horizontal gridlines & Y-axis labels (0–3M)
    const yLabels = ['3M', '2M', '1M', '0'];
    ctx.font = '600 18px Figtree, Inter, sans-serif';
    yLabels.forEach((lbl, idx) => {
      const gy = 300 + idx * 80;
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(44, gy);
      ctx.lineTo(W - 88, gy);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.fillText(lbl, W - 74, gy + 1);
    });

    // Bottom X-axis date ticks
    const dates = ['Nov 22', 'Nov 29', 'Dec 6', 'Dec 13', 'Dec 19'];
    ctx.textAlign = 'center';
    dates.forEach((d, idx) => {
      const dx = 72 + idx * 144;
      ctx.fillStyle = 'rgba(255,255,255,0.46)';
      ctx.fillText(d, dx, 576);
    });

    tex.needsUpdate = true;
  }

  if (!visible) return null;

  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      {/* Dark glass backing slab */}
      <mesh>
        <boxGeometry args={[INSIGHTS_CARD_W, INSIGHTS_CARD_H, 0.12]} />
        <meshStandardMaterial color="#151821" roughness={0.38} metalness={0.35} />
      </mesh>
      {/* Front UI face safely offset (+0.078) */}
      <mesh position={[0, 0, 0.078]}>
        <planeGeometry args={[INSIGHTS_CARD_W - 0.02, INSIGHTS_CARD_H - 0.02]} />
        <meshStandardMaterial
          color="#000000"
          emissive="#FFFFFF"
          emissiveMap={tex}
          emissiveIntensity={1.0}
          roughness={1}
          metalness={0}
          transparent
          side={THREE.FrontSide}
        />
      </mesh>
      {/* Translucent vertical area-fill gradient under curve */}
      {drawRatio > 0.02 && (
        <mesh geometry={areaGeo}>
          <meshStandardMaterial
            color="#000000"
            emissive="#FFFFFF"
            emissiveMap={areaTex}
            emissiveIntensity={0.85}
            map={areaTex}
            transparent
            opacity={0.78}
            roughness={1}
            metalness={0}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* Soft electric-blue outer glow tube */}
      {drawRatio > 0.02 && (
        <mesh geometry={glowTubeGeo}>
          <meshStandardMaterial
            color={HOOK_COLORS.splineBlue}
            emissive={HOOK_COLORS.cyanGlow}
            emissiveIntensity={0.85}
            roughness={0.45}
            metalness={0.1}
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* Crisp sleek thin glowing spline tube (radius 0.045) */}
      {drawRatio > 0.02 && (
        <mesh geometry={tubeGeo}>
          <meshStandardMaterial
            color="#DBEAFE"
            emissive={HOOK_COLORS.splineBlue}
            emissiveIntensity={1.6}
            roughness={0.22}
            metalness={0.15}
          />
        </mesh>
      )}
      {/* Crisp glowing spline tip cap */}
      {drawRatio > 0.04 && (
        <mesh position={[tipPt.x, tipPt.y, tipPt.z]}>
          <sphereGeometry args={[0.068, 14, 12]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive={HOOK_COLORS.cyanGlow}
            emissiveIntensity={1.8}
            roughness={0.15}
            metalness={0.1}
          />
        </mesh>
      )}
    </group>
  );
};

const HERO_TUTORIAL_META = [
  {title: 'AI Anime in 5 Min', sub: 'Complete Guide · 18:20', bgA: '#1E3A8A', bgB: '#4C1D95'},
  {title: 'Viral Anime Workflow', sub: 'Full Breakdown · 14:05', bgA: '#0F766E', bgB: '#1E293B'},
  {title: 'Make AI Anime Fast', sub: 'Secret Method · 11:48', bgA: '#4338CA', bgB: '#7E22CE'},
];

function createTutorialFrontTexture(title: string, sub: string, bgA: string, bgB: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 410;
  const ctx = c.getContext('2d')!;
  drawRoundRect(ctx, 6, 6, 628, 398, 28);
  const g = ctx.createLinearGradient(0, 0, 640, 410);
  g.addColorStop(0, bgA);
  g.addColorStop(1, bgB);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Play button in center
  drawRoundRect(ctx, 266, 134, 108, 76, 20);
  ctx.fillStyle = '#EF4444';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(308, 154);
  ctx.lineTo(338, 172);
  ctx.lineTo(308, 190);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Title bottom strip
  const bot = ctx.createLinearGradient(0, 260, 0, 410);
  bot.addColorStop(0, 'rgba(12,13,18,0)');
  bot.addColorStop(1, 'rgba(12,13,18,0.92)');
  ctx.fillStyle = bot;
  ctx.fillRect(6, 260, 628, 144);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px Figtree, Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(title, 36, 326);
  ctx.font = '600 22px Figtree, Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fillText(sub, 36, 368);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function createLockedHeroTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 410;
  const ctx = c.getContext('2d')!;
  drawRoundRect(ctx, 6, 6, 628, 398, 28);
  ctx.fillStyle = '#121216';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Crisp white padlock icon
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(320, 96, 24, Math.PI, 0, false);
  ctx.stroke();
  drawRoundRect(ctx, 280, 102, 80, 60, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#121216';
  ctx.beginPath();
  ctx.arc(320, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(316, 134, 8, 14);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px Figtree, Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Video unavailable', 320, 214);

  ctx.font = '600 24px Figtree, Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.fillText('This video is private', 320, 260);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function createDimLockedBgTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 170;
  const ctx = c.getContext('2d')!;
  drawRoundRect(ctx, 4, 4, 248, 162, 16);
  ctx.fillStyle = '#18181D';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Softly dimmed padlock silhouette
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 68, 14, Math.PI, 0, false);
  ctx.stroke();
  drawRoundRect(ctx, 108, 72, 40, 30, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Beat3Props {
  frame: number;
  visible: boolean;
  scale?: number;
  card3PushTiltZ: number;
  card3DipY: number;
}

/**
 * Beat 3: Dim softly blurred locked thumbnail background field + 3 slamming tutorial cards
 * (164f, 174f, 184f) where card 3 flips cleanly with ZERO Z-fighting into
 * "Video unavailable — This video is private".
 */
export const Beat3Cards: React.FC<Beat3Props> = ({
  frame,
  visible,
  scale = 1,
  card3PushTiltZ,
  card3DipY,
}) => {
  const fronts = useMemo(
    () => HERO_TUTORIAL_META.map((m) => createTutorialFrontTexture(m.title, m.sub, m.bgA, m.bgB)),
    [],
  );
  const lockedTex = useMemo(() => createLockedHeroTexture(), []);
  const dimBgTex = useMemo(() => createDimLockedBgTexture(), []);

  useEffect(() => {
    return () => {
      fronts.forEach((t) => t.dispose());
      lockedTex.dispose();
      dimBgTex.dispose();
    };
  }, [fronts, lockedTex, dimBgTex]);

  if (!visible) return null;

  // Dim blurred background grid of locked thumbnails.
  const bgOpacity = clamp01((frame - 151) / 8) * 0.56;
  const cols = 4;
  const rows = 5;

  // 3 slamming hero tutorial cards (157f, 167f, 177f).
  const slams = [157, 167, 177];
  const cardW = 2.66;
  const cardH = 1.66;

  return (
    <group scale={[scale, scale, scale]}>
      {/* Background field of dim locked thumbnails */}
      <group position={[0, 0.1, -3.9]}>
        {Array.from({length: cols * rows}, (_, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const bx = (col - 1.5) * 1.48;
          const by = (2 - row) * 1.12;
          return (
            <mesh key={i} position={[bx, by, (i % 2) * -0.15]}>
              <planeGeometry args={[1.22, 0.80]} />
              <meshStandardMaterial
                color="#000000"
                emissive="#FFFFFF"
                emissiveMap={dimBgTex}
                emissiveIntensity={bgOpacity}
                roughness={1}
                metalness={0}
                transparent
                opacity={bgOpacity}
                side={THREE.FrontSide}
              />
            </mesh>
          );
        })}
      </group>

      {/* Slamming tutorial cards 1, 2, 3 */}
      {slams.map((hitF, idx) => {
        if (frame < hitF - 6) return null;
        const enterT = clamp01((frame - (hitF - 6)) / 6);
        // Hide cards 1 & 2 once the next card has slammed past them to keep framing clean.
        if (idx < 2 && frame >= slams[idx + 1] + 2) return null;

        const slamY = lerp(3.4, 0.50 + card3DipY * (idx === 2 ? 1 : 0), enterT * enterT);
        const zBase = idx === 2 ? 0.02 : -0.16;

        // Card 3 flips cleanly around Y between 194f and 202f into "Video unavailable".
        const isCard3 = idx === 2;
        const flipT = isCard3 ? easeInOutCubic(clamp01((frame - 194) / 8)) : 0;
        const rotY = flipT * Math.PI;
        const rotZ = isCard3 ? card3PushTiltZ : idx === 0 ? -0.05 : 0.04;

        // Back-face card uses exact thickness 0.04 with front at +0.025 and back at -0.025 (FrontSide only!).
        return (
          <group
            key={idx}
            position={[0, slamY, zBase]}
            rotation={[0.02, rotY, rotZ]}
          >
            {/* Thin dark backing box (depth 0.04) */}
            <mesh>
              <boxGeometry args={[cardW, cardH, 0.04]} />
              <meshStandardMaterial color="#15161B" roughness={0.62} metalness={0.22} />
            </mesh>
            {/* Front face (+0.025, FrontSide) */}
            <mesh position={[0, 0, 0.025]}>
              <planeGeometry args={[cardW - 0.04, cardH - 0.04]} />
              <meshStandardMaterial
                color="#000000"
                emissive="#FFFFFF"
                emissiveMap={fronts[idx]}
                emissiveIntensity={1.0}
                roughness={1}
                metalness={0}
                side={THREE.FrontSide}
              />
            </mesh>
            {/* Back face (-0.025, rotated 180deg Y, FrontSide) -> Locked card */}
            <mesh position={[0, 0, -0.025]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[cardW - 0.04, cardH - 0.04]} />
              <meshStandardMaterial
                color="#000000"
                emissive="#FFFFFF"
                emissiveMap={lockedTex}
                emissiveIntensity={1.0}
                roughness={1}
                metalness={0}
                side={THREE.FrontSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
