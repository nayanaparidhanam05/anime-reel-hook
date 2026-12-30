import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {HOOK_COLORS, STAGE_3D} from '../hookTheme';
import {clamp01} from '../utils/prng';

export interface PromptBoxProps {
  /** Smooth morph factor: 0 = prompt bar ("Make my anime short"), 1 = search bar ("how to make AI anime"). */
  morphT: number;
  promptText: string;
  searchText: string;
  caretOn: boolean;
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  visible?: boolean;
  sendPulse?: number;
}

function makeRoundedSlabShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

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
 * Single anchored bottom dark-glass rounded bar (y <= 1525px).
 * - ZERO duplicate @rishika_ai_studio text or ANIME PROMPT pill inside.
 * - ZERO Z-fighting: front face sits 0.018 units proud of flat un-beveled slab front.
 * - Morphs smoothly from "Make my anime short" (amber send arrow) into
 *   magnifying glass + "how to make AI anime" (subtle red ring).
 * - MeshStandardMaterial only.
 */
export const PromptBox: React.FC<PromptBoxProps> = ({
  morphT,
  promptText,
  searchText,
  caretOn,
  position,
  rotation,
  scale = 1,
  visible = true,
  sendPulse = 0,
}) => {
  const {slabGeo, frontGeo} = useMemo(() => {
    const w = STAGE_3D.promptWidth;
    const h = STAGE_3D.promptHeight;
    const d = STAGE_3D.promptDepth;
    const shape = makeRoundedSlabShape(w, h, 0.16);
    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: false,
      curveSegments: 14,
    });
    extruded.center();

    // Inset front face plane slightly so edges sit flush with the slab border.
    const plane = new THREE.PlaneGeometry(w - 0.04, h - 0.04);
    return {slabGeo: extruded, frontGeo: plane};
  }, []);

  const {canvas, tex} = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 286;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return {canvas: c, tex: t};
  }, []);

  useEffect(() => {
    return () => {
      slabGeo.dispose();
      frontGeo.dispose();
      tex.dispose();
    };
  }, [slabGeo, frontGeo, tex]);

  const m = clamp01(morphT);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Sleek dark-glass rounded bar background.
    drawRoundRect(ctx, 8, 8, W - 16, H - 16, 48);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#23252D');
    bgGrad.addColorStop(0.5, '#191A20');
    bgGrad.addColorStop(1, '#121318');
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Rim stroke transitions softly from glass white to subtle crimson red ring in search mode.
    const redR = Math.round(255 - (255 - 239) * m);
    const redG = Math.round(255 - (255 - 68) * m);
    const redB = Math.round(255 - (255 - 68) * m);
    const rimA = 0.16 + m * 0.34;
    ctx.lineWidth = 4;
    ctx.strokeStyle = `rgba(${redR}, ${redG}, ${redB}, ${rimA.toFixed(2)})`;
    ctx.stroke();

    // Soft top specular glass sheen line.
    const sheen = ctx.createLinearGradient(120, 0, W - 120, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(100, 12, W - 200, 3);

    // --- PROMPT MODE CONTENT (fades out as morphT -> 1) ---
    if (m < 0.99) {
      ctx.save();
      ctx.globalAlpha = 1 - m;

      ctx.font = '700 54px Figtree, Inter, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(promptText, 58, 114);

      const tw = ctx.measureText(promptText).width;
      if (caretOn && m < 0.5) {
        ctx.fillStyle = HOOK_COLORS.amber;
        drawRoundRect(ctx, 58 + tw + 10, 82, 6, 64, 3);
        ctx.fill();
      }

      // Subtle minimal bottom chip row.
      drawRoundRect(ctx, 58, 192, 54, 48, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.font = '600 32px Figtree, Inter, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillText('+', 75, 215);

      const chips = ['Chat', 'Scenes', 'Audio'];
      let cx = 132;
      chips.forEach((lbl, idx) => {
        ctx.font = '600 23px Figtree, Inter, sans-serif';
        const cw = ctx.measureText(lbl).width + 38;
        drawRoundRect(ctx, cx, 194, cw, 44, 22);
        ctx.fillStyle = idx === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
        ctx.fill();
        ctx.fillStyle = idx === 0 ? '#FFFFFF' : 'rgba(255,255,255,0.52)';
        ctx.fillText(lbl, cx + 19, 217);
        cx += cw + 12;
      });

      // Right amber send arrow button (#F59E0B).
      const btnScale = 1 + sendPulse * 0.08;
      ctx.save();
      ctx.translate(W - 88, 212);
      ctx.scale(btnScale, btnScale);
      drawRoundRect(ctx, -40, -34, 80, 68, 20);
      ctx.fillStyle = HOOK_COLORS.amber;
      ctx.fill();
      ctx.strokeStyle = '#141418';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -14);
      ctx.moveTo(-12, -2);
      ctx.lineTo(0, -14);
      ctx.lineTo(12, -2);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    // --- SEARCH MODE CONTENT (fades in as morphT -> 1) ---
    if (m > 0.01) {
      ctx.save();
      ctx.globalAlpha = m;

      // Clean pill-style inner search well centered vertically.
      drawRoundRect(ctx, 40, 68, W - 80, 150, 75);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Magnifying glass icon on left.
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(98, 138, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(112, 152);
      ctx.lineTo(128, 168);
      ctx.stroke();
      ctx.restore();

      // Typed search text.
      ctx.font = '700 49px Figtree, Inter, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(searchText, 158, 144);

      const sw = ctx.measureText(searchText).width;
      if (caretOn && m >= 0.5) {
        ctx.fillStyle = HOOK_COLORS.crimsonLock;
        drawRoundRect(ctx, 158 + sw + 10, 114, 6, 60, 3);
        ctx.fill();
      }

      // Subtle right red ring indicator dot/arrow.
      ctx.beginPath();
      ctx.arc(W - 102, 143, 30, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.58)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(W - 112, 143);
      ctx.lineTo(W - 92, 143);
      ctx.moveTo(W - 100, 134);
      ctx.lineTo(W - 91, 143);
      ctx.lineTo(W - 100, 152);
      ctx.stroke();

      ctx.restore();
    }

    tex.needsUpdate = true;
  }

  if (!visible) return null;

  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      {/* Dark matte slab body (bevelEnabled=false -> exact front Z = +promptDepth/2) */}
      <mesh geometry={slabGeo}>
        <meshStandardMaterial
          color="#17181E"
          roughness={0.58}
          metalness={0.22}
        />
      </mesh>
      {/* Crisp unshaded UI front face sitting +0.018 units clear of slab face (zero Z-fighting!) */}
      <mesh geometry={frontGeo} position={[0, 0, STAGE_3D.promptDepth * 0.5 + 0.018]}>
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
      {/* Top thin contact accent strip */}
      <mesh position={[0, STAGE_3D.promptHeight * 0.5 + 0.008, 0]}>
        <boxGeometry args={[STAGE_3D.promptWidth * 0.72, 0.012, 0.04]} />
        <meshStandardMaterial
          color={m > 0.5 ? HOOK_COLORS.crimsonLock : HOOK_COLORS.amber}
          emissive={m > 0.5 ? HOOK_COLORS.crimsonLock : HOOK_COLORS.amber}
          emissiveIntensity={0.65}
          roughness={0.4}
          metalness={0.1}
          transparent
          opacity={0.48}
        />
      </mesh>
    </group>
  );
};
