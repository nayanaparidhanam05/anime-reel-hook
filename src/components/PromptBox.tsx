import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {HOOK_COLORS, STAGE_3D} from '../hookTheme';

export interface PromptBoxProps {
  mode: 'prompt' | 'search';
  typedText: string;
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
 * Sleek dark 3D beveled PromptBar / SearchBar slab (#1C1C1E, amber #F29F24 send button).
 * Rendered inside Three.js using a high-DPI CanvasTexture for razor-sharp Swangle perspective.
 * Bottom edge stays strictly above y=1525 in the Instagram 1080x1920 safe zone.
 */
export const PromptBox: React.FC<PromptBoxProps> = ({
  mode,
  typedText,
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
    const shape = makeRoundedSlabShape(w, h, 0.14);
    const extruded = new THREE.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 10,
    });
    extruded.center();

    // Exact front plane matching slab face.
    const plane = new THREE.PlaneGeometry(w - 0.02, h - 0.02);
    return {slabGeo: extruded, frontGeo: plane};
  }, []);

  const {canvas, tex} = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 304;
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

  // Repaint CanvasTexture deterministically for the current frame state.
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Rounded dark card background matching #1C1C1E with soft inner top specular sheen.
    drawRoundRect(ctx, 4, 4, W - 8, H - 8, 44);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, mode === 'search' ? '#242529' : '#262629');
    bgGrad.addColorStop(0.55, HOOK_COLORS.cardDark);
    bgGrad.addColorStop(1, '#161618');
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Crisp rim stroke.
    ctx.lineWidth = 3;
    ctx.strokeStyle =
      mode === 'search' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    // Top 2px specular rim highlight line.
    const rimGrad = ctx.createLinearGradient(120, 0, W - 120, 0);
    rimGrad.addColorStop(0, 'rgba(255,255,255,0)');
    rimGrad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    rimGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(100, 6, W - 200, 4);

    // Top meta label row.
    ctx.font = '700 22px Figtree, Inter, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.textBaseline = 'middle';
    ctx.fillText(mode === 'search' ? 'SEARCH TUTORIALS' : '@rishika_ai_studio', 54, 58);

    // Mode pill on top right.
    const badgeText = mode === 'search' ? 'SEARCH' : 'ANIME PROMPT';
    const badgeColor = mode === 'search' ? '#EF4444' : HOOK_COLORS.amber;
    ctx.font = '800 18px Figtree, Inter, sans-serif';
    const btw = ctx.measureText(badgeText).width;
    drawRoundRect(ctx, W - btw - 92, 40, btw + 40, 34, 17);
    ctx.fillStyle =
      mode === 'search' ? 'rgba(239, 68, 68, 0.16)' : 'rgba(242, 159, 36, 0.16)';
    ctx.fill();
    ctx.fillStyle = badgeColor;
    ctx.fillText(badgeText, W - btw - 72, 58);

    // Subtle divider line.
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(52, 92, W - 104, 2);

    // Search magnifying glass icon on left when in search mode.
    const textStartX = mode === 'search' ? 116 : 54;
    if (mode === 'search') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(74, 158, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(86, 170);
      ctx.lineTo(100, 184);
      ctx.stroke();
      ctx.restore();
    }

    // Live typed string.
    const displayStr = typedText;
    ctx.font = '700 50px Figtree, Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayStr, textStartX, 160);

    // Blinking amber caret.
    const strW = ctx.measureText(displayStr).width;
    if (caretOn) {
      ctx.fillStyle = mode === 'search' ? '#EF4444' : HOOK_COLORS.amber;
      drawRoundRect(ctx, textStartX + strW + 10, 128, 6, 62, 3);
      ctx.fill();
    }

    // Bottom action row.
    // Left chip.
    drawRoundRect(ctx, 54, 222, 62, 52, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.font = '600 34px Figtree, Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('+', 75, 247);

    drawRoundRect(ctx, 132, 226, mode === 'search' ? 236 : 210, 44, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.font = '600 22px Figtree, Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.fillText(mode === 'search' ? 'Filter: Working only' : 'Anime Engine v2', 154, 249);

    // Right amber send button (#F29F24).
    const btnScale = 1 + sendPulse * 0.08;
    ctx.save();
    ctx.translate(W - 92, 246);
    ctx.scale(btnScale, btnScale);
    drawRoundRect(ctx, -38, -32, 76, 64, 20);
    ctx.fillStyle = mode === 'search' ? '#3F3F46' : HOOK_COLORS.amber;
    ctx.fill();

    // Up arrow icon or search arrow.
    ctx.strokeStyle = mode === 'search' ? '#FFFFFF' : '#141416';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (mode === 'search') {
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.moveTo(4, -10);
      ctx.lineTo(14, 0);
      ctx.lineTo(4, 10);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -14);
      ctx.moveTo(-12, -2);
      ctx.lineTo(0, -14);
      ctx.lineTo(12, -2);
      ctx.stroke();
    }
    ctx.restore();

    tex.needsUpdate = true;
  }

  if (!visible) return null;

  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      {/* Extruded metallic dark matte body */}
      <mesh geometry={slabGeo} receiveShadow castShadow>
        <meshStandardMaterial
          color="#1C1C1E"
          roughness={0.52}
          metalness={0.28}
        />
      </mesh>
      {/* Crisp high-DPI front face */}
      <mesh geometry={frontGeo} position={[0, 0, STAGE_3D.promptDepth * 0.5 + 0.028]}>
        <meshBasicMaterial map={tex} transparent />
      </mesh>
      {/* Subtle amber rim glow strip along top back edge */}
      <mesh position={[0, STAGE_3D.promptHeight * 0.5 + 0.008, -0.02]}>
        <boxGeometry args={[STAGE_3D.promptWidth * 0.65, 0.012, 0.04]} />
        <meshBasicMaterial
          color={mode === 'search' ? HOOK_COLORS.crimsonLock : HOOK_COLORS.amber}
          transparent
          opacity={0.42}
        />
      </mesh>
    </group>
  );
};
