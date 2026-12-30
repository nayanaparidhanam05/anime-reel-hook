import React from 'react';
import * as THREE from 'three';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {loadFont} from '@remotion/google-fonts/Figtree';
import {HOOK_COLORS, HOOK_HANDLE, HOOK_SAFE_ZONE, STAGE_3D} from '../hookTheme';
import {Caption, TopVignette} from './Caption';
import {
  ExpressionState,
  FlipperPoseName,
  MascotPose,
  MascotTrio,
  computeFlipperTipWorld,
} from './Mascot';
import {PromptBox} from './PromptBox';
import {
  AnimeStudioCard,
  FlyingTiles,
  FlyingTileState,
  StillsWall,
  StudioBackdrop,
  getStudioSlotLocalPos,
} from './SceneElements';
import {
  blinkAtFrame,
  clamp01,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  impactSpring,
  lerp,
  pressDip,
  sumImpacts,
} from '../utils/prng';

const {fontFamily} = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});

export interface Beat1CameraState {
  pos: [number, number, number];
  lookAt: [number, number, number];
  rollZ: number;
  fov: number;
}

/**
 * Pure frame-driven Beat 1 camera state: slow ~8% push-in + impact shakes at frames 36 & 72.
 */
export function computeBeat1Camera(frame: number): Beat1CameraState {
  const t = easeInOutCubic(clamp01(frame / 84));
  const shakeX =
    impactSpring(frame, 36, 0.09, 0.34, 1.9) + impactSpring(frame, 72, 0.10, 0.34, 2.0);
  const shakeY =
    impactSpring(frame, 36, -0.075, 0.32, 1.7) + impactSpring(frame, 72, -0.09, 0.32, 1.8);
  const shakeRoll =
    impactSpring(frame, 36, 0.018, 0.32, 1.6) + impactSpring(frame, 72, -0.020, 0.32, 1.7);

  return {
    pos: [lerp(-0.10, 0.04, t) + shakeX, lerp(0.14, 0.02, t) + shakeY, lerp(9.45, 8.70, t)],
    lookAt: [shakeX * 0.35, lerp(-0.08, -0.04, t) + shakeY * 0.35, 0],
    rollZ: lerp(-0.016, 0.004, t) + shakeRoll,
    fov: STAGE_3D.cameraFov,
  };
}

/**
 * Reusable Beat 1 3D stage (frames 0–84), shared identically by `Hook` and `HookBeat1`.
 * ZERO useFrame / Math.random / THREE.Clock.
 */
export const Beat1StageContent: React.FC<{
  frame: number;
  fps: number;
  allowExit?: boolean;
}> = ({frame, fps, allowExit = false}) => {
  // Smooth exits only when transitioning into Beat 2 inside the full `Hook` composition.
  const exitT = allowExit ? easeInOutCubic(clamp01((frame - 80) / 8)) : 0;

  // --- Floating 3D-tilted Prompt Bar (rises 0–18f, dips on impacts 36, 72, 77) ---
  const barEnter = spring({
    frame: Math.max(0, frame - 2),
    fps,
    config: {damping: 14, stiffness: 185, mass: 0.9},
  });
  const barDip =
    pressDip(frame, 36, 0.22, 0.22, 0.72) +
    pressDip(frame, 72, 0.08, 0.26, 0.78) +
    pressDip(frame, 77, 0.09, 0.24, 0.74);
  const barFloatY = Math.sin(frame * 0.14) * 0.024;
  const barRotX = -0.065 + Math.sin(frame * 0.11) * 0.014 + barDip * 0.35;
  const barRotY = 0.042 + Math.cos(frame * 0.09) * 0.020;
  const barRotZ =
    Math.sin(frame * 0.08) * 0.008 +
    impactSpring(frame, 36, 0.032, 0.26, 0.85) +
    impactSpring(frame, 77, -0.018, 0.26, 0.85);

  const promptY = lerp(-2.9, STAGE_3D.promptBaseY, barEnter) + barFloatY - barDip - exitT * 2.6;
  const promptPos: [number, number, number] = [0, promptY, 0];
  const promptRot: [number, number, number] = [barRotX, barRotY, barRotZ];
  // Top rim coordinate aligned flush with contact surface of PromptBox (zero foot sink).
  const barRimY = promptY + STAGE_3D.promptHeight * 0.5 + 0.008;
  const shadowRot: [number, number, number] = [-Math.PI / 2 + barRotX, 0, barRotZ];

  const promptFull = 'Make my anime short';
  const promptText = promptFull.slice(0, Math.floor(clamp01((frame - 6) / 36) * promptFull.length));
  const caretOn = Math.floor(frame / 7) % 2 === 0;
  const sendPulse = frame >= 60 ? 0.5 + 0.5 * Math.sin(frame * 0.45) : 0;

  // --- Blurred & darkened (~35%) diagonally drifting wall of stills ---
  const wallOpacity = 1 - exitT;

  // --- Floating 3D-tilted Anime Studio Channel Card (rises 0–22f) ---
  const studioEnter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: {damping: 14, stiffness: 175, mass: 0.92},
  });
  // Exact slot landing frames: tiles thrown at 40,44,48,52,56 land at 44,48,52,56,60; tile 6 slammed at 72!
  const throwFrames = [40, 44, 48, 52, 56];
  const slotHitFrames = [44, 48, 52, 56, 60, 72];
  const slotBounces = slotHitFrames.map((hf, i) => {
    const d = frame - hf;
    if (d < 0 || d > 14) return 1.0;
    const amp = i === 5 ? 0.24 : 0.16;
    return 1.0 + Math.sin(d * 0.72) * Math.exp(-d * 0.28) * amp;
  });
  const studioBump = sumImpacts(
    frame,
    slotHitFrames.map((hf, i) => ({at: hf, amp: i === 5 ? 0.085 : 0.038, decay: 0.28})),
  );
  const studioFloatY = Math.sin(frame * 0.12 + 1.1) * 0.026;
  const studioPos: [number, number, number] = [
    0,
    lerp(-2.4, 0.72, studioEnter) + studioFloatY + studioBump - exitT * 3.0,
    -0.12,
  ];
  const studioRot: [number, number, number] = [
    0.055 + Math.cos(frame * 0.10) * 0.012,
    -0.055 + Math.sin(frame * 0.08) * 0.018,
    -0.012 + Math.cos(frame * 0.09) * 0.008 + impactSpring(frame, 72, 0.030, 0.26),
  ];
  const studioEuler = new THREE.Euler(studioRot[0], studioRot[1], studioRot[2]);
  const filledSlots = slotHitFrames.map((hf) => frame >= hf);

  const slotWorldPos = (slotIdx: number): [number, number, number] => {
    const sp = getStudioSlotLocalPos(slotIdx);
    const v = new THREE.Vector3(sp[0], sp[1], sp[2]).applyEuler(studioEuler);
    return [studioPos[0] + v.x, studioPos[1] + v.y, studioPos[2] + v.z];
  };

  // --- Hero Mascot Choreography (strictly Y-clamped ±35°, rolls on Z!) ---
  const heroScale = 0.64;
  const blinkHero = blinkAtFrame(frame, [46, 80], 4);
  const blinkBuddy = blinkAtFrame(frame, [18, 52, 68], 4);

  let heroPose: MascotPose = {
    position: [0, -10, 0],
    scale: 0.01,
    visible: false,
  };

  // Compute exact hero pose for current frame.
  if (frame >= 24 && frame < 28) {
    // 24–28: Anticipation appear clearly inside frame top-right, tucked coil ready to drop!
    const at = easeOutCubic((frame - 24) / 4);
    heroPose = {
      position: [lerp(1.48, 1.18, at), lerp(1.78, 2.02, at), 0.24],
      rotation: [0, -0.30, lerp(0.55, 0.24, at)], // Y kept within ±35°!
      scale: heroScale,
      squashY: lerp(0.95, 0.84, at),
      scaleX: lerp(1.04, 1.12, at),
      scaleZ: lerp(1.04, 1.10, at),
      flipperPose: 'splay',
      leftFlipperRot: [0, 0, THREE.MathUtils.degToRad(20)],
      rightFlipperRot: [0, 0, -THREE.MathUtils.degToRad(20)],
      expression: 'effort',
      shadowWorldPos: [lerp(1.48, 1.18, at), barRimY + 0.025, 0.14],
      shadowRotation: shadowRot,
      shadowOpacity: 0.08 * at,
      shadowScale: 0.45,
      visible: true,
    };
  } else if (frame >= 28 && frame < 36) {
    // 28–36: Drop in rolling on Z (face stays toward camera!), landing cleanly at frame 36!
    const dt = (frame - 28) / 8;
    const dropY = lerp(2.02, barRimY, dt * dt);
    const px = lerp(1.18, 0.0, easeOutCubic(dt));
    // Full Z roll finishing right at 0 at frame 36!
    const rollZ = (1 - dt) * Math.PI * 2;
    heroPose = {
      position: [px, dropY, 0.22],
      rotation: [0, lerp(-0.28, 0, dt), rollZ],
      scale: heroScale,
      squashY: lerp(1.18, 1.10, dt),
      scaleX: lerp(0.88, 0.92, dt),
      scaleZ: 0.92,
      flipperPose: 'cheer',
      expression: 'effort',
      shadowWorldPos: [px, barRimY + 0.025, 0.18],
      shadowRotation: shadowRot,
      shadowOpacity: lerp(0.10, 0.46, dt * dt),
      shadowScale: lerp(0.45, 0.92, dt * dt),
      visible: true,
    };
  } else if (frame >= 36 && frame < 40) {
    // 36–40: Impact squash (0.58) -> overshoot (1.16) -> settle!
    const d = frame - 36;
    let sy = 0.58;
    let sx = 1.38;
    let bob = 0;
    if (d === 1) {
      sy = 0.78; sx = 1.18;
    } else if (d === 2) {
      sy = 1.16; sx = 0.90; bob = 0.05;
    } else if (d === 3) {
      sy = 0.96; sx = 1.03; bob = 0.01;
    }
    heroPose = {
      position: [0, barRimY, 0.22],
      rotation: [0, 0, 0],
      scale: heroScale,
      squashY: sy,
      scaleX: sx,
      scaleZ: sx,
      bodyBobY: bob,
      flipperPose: 'splay',
      leftFlipperRot: [0, 0, THREE.MathUtils.degToRad(-25 * (d / 3))],
      rightFlipperRot: [0, 0, THREE.MathUtils.degToRad(25 * (d / 3))],
      expression: d <= 1 ? 'effort' : 'normal',
      blink: blinkHero,
      shadowWorldPos: [0, barRimY + 0.025, 0.20],
      shadowRotation: shadowRot,
      shadowOpacity: 0.58,
      shadowScale: 1.05 * sx,
      visible: true,
    };
  } else if (frame >= 40 && frame < 60) {
    // 36–60: Big readable flipper SWING DOWN then UP (60°–135°!) throwing tiles at 40,44,48,52,56!
    const idx = Math.min(4, Math.floor((frame - 40) / 4));
    const phase = ((frame - 40) % 4) / 4; // 0 = release UP, 0.25..0.5 = follow-through, 0.75 = dip DOWN windup!
    const activeSide: 'L' | 'R' = idx % 2 === 0 ? 'L' : 'R';

    // Explicit readable angles in degrees:
    // phase 0.00 (throw frame!): +128° UP release!
    // phase 0.25: +138° high follow-through
    // phase 0.50: +55° swing down
    // phase 0.75: +20° deep scoop wind-up before next launch!
    const degActive =
      phase < 0.25
        ? lerp(126, 138, phase / 0.25)
        : phase < 0.5
          ? lerp(138, 62, (phase - 0.25) / 0.25)
          : phase < 0.75
            ? lerp(62, 18, (phase - 0.5) / 0.25)
            : lerp(18, 126, (phase - 0.75) / 0.25);
    const degOther =
      phase < 0.25
        ? lerp(42, 22, phase / 0.25)
        : phase < 0.75
          ? lerp(22, 108, (phase - 0.25) / 0.5)
          : lerp(108, 42, (phase - 0.75) / 0.25);

    const lDeg = activeSide === 'L' ? degActive : degOther;
    const rDeg = activeSide === 'R' ? degActive : degOther;
    const isUp = degActive > 95;
    const leanZ = activeSide === 'L' ? -0.10 * (isUp ? 1 : -0.4) : 0.10 * (isUp ? 1 : -0.4);
    const sy = isUp ? 1.07 : 0.90;
    const sx = 1 / Math.sqrt(sy);

    heroPose = {
      position: [0, barRimY, 0.22],
      rotation: [0, activeSide === 'L' ? 0.16 : -0.16, 0], // well within ±35°!
      scale: heroScale,
      squashY: sy,
      scaleX: sx,
      scaleZ: sx,
      bodyTiltZ: leanZ,
      bodyBobY: isUp ? 0.04 : -0.02,
      leftFlipperRot: [-0.26, 0, THREE.MathUtils.degToRad(lDeg)],
      rightFlipperRot: [-0.26, 0, -THREE.MathUtils.degToRad(rDeg)],
      expression: isUp ? 'happy' : 'effort',
      shadowWorldPos: [0, barRimY + 0.025, 0.20],
      shadowRotation: shadowRot,
      shadowOpacity: 0.56,
      shadowScale: 1.0 * sx,
      visible: true,
    };
  } else if (frame >= 60 && frame < 72) {
    // 58–72: Hero scoops final tile 5, slides cleanly toward empty slot 5 while BOTH raised
    // flippers hold the tile overhead (clearly in front of card, never hiding slot 1!), slams in at 72!
    const pickT = clamp01((frame - 60) / 4);
    const carryX = lerp(0.0, 0.48, easeInOutCubic(clamp01((frame - 63) / 6)));
    const slamT = clamp01((frame - 69) / 3);
    const degBoth = frame < 64
      ? lerp(34, 134, easeOutCubic(pickT))
      : frame < 69
        ? 134 + Math.sin((frame - 64) * 1.1) * 3
        : lerp(134, 152, easeInOutCubic(slamT));
    const sy = frame < 64 ? lerp(0.86, 1.04, pickT) : frame < 69 ? 1.02 + Math.sin((frame - 64) * 0.9) * 0.03 : lerp(1.04, 1.14, slamT);
    const sx = 1 / Math.sqrt(sy);
    heroPose = {
      position: [carryX, barRimY, 0.24],
      rotation: [0, lerp(0, 0.14, clamp01((frame - 63) / 6)), 0],
      scale: heroScale,
      squashY: sy,
      scaleX: sx,
      scaleZ: sx,
      bodyTiltX: frame < 69 ? -0.06 : -0.14 * slamT,
      bodyBobY: frame < 69 ? 0.02 : 0.06 * slamT,
      leftFlipperRot: [-0.30, 0, THREE.MathUtils.degToRad(degBoth)],
      rightFlipperRot: [-0.30, 0, -THREE.MathUtils.degToRad(degBoth)],
      expression: frame < 69 ? 'effort' : 'happy',
      shadowWorldPos: [carryX, barRimY + 0.025, 0.20],
      shadowRotation: shadowRot,
      shadowOpacity: 0.56,
      shadowScale: 1.0 * sx,
      visible: true,
    };
  } else if (frame >= 72) {
    // 72–84: Celebratory hop back to center (72–77), land squash/overshoot (77–80), blink & alive settle (80–84)!
    const d = frame - 72;
    const hopX = lerp(0.48, 0.0, easeInOutCubic(clamp01(d / 5)));
    let hopY = 0;
    let sy = 1;
    let sx = 1;
    let expr: ExpressionState = 'happy';
    let fPose: FlipperPoseName = 'cheer';
    let lAdd: [number, number, number] = [0, 0, 0];
    let rAdd: [number, number, number] = [0, 0, 0];

    if (d < 5) {
      const ht = d / 5;
      hopY = Math.sin(ht * Math.PI) * 0.30;
      sy = 1.08 - Math.abs(ht - 0.5) * 0.08;
      sx = 1 / Math.sqrt(sy);
      expr = 'happy';
      fPose = 'cheer';
    } else if (d < 8) {
      const lt = d - 5;
      sy = lt === 0 ? 0.74 : lt === 1 ? 1.12 : 0.98;
      sx = 1 / Math.sqrt(sy);
      expr = 'happy';
      fPose = 'brace';
    } else {
      const wt = d - 8;
      expr = 'normal';
      fPose = 'brace';
      const wave = Math.sin(wt * 0.75);
      lAdd = [0, 0, THREE.MathUtils.degToRad(wave * 18)];
      rAdd = [0, 0, -THREE.MathUtils.degToRad(wave * 18)];
      sy = 1.0 + Math.sin(wt * 0.65) * 0.03;
      sx = 1 / Math.sqrt(sy);
    }

    heroPose = {
      position: [hopX, barRimY + hopY, 0.22],
      rotation: [0, Math.sin(d * 0.35) * 0.14, 0],
      scale: heroScale,
      squashY: sy,
      scaleX: sx,
      scaleZ: sx,
      bodyBobY: Math.abs(Math.sin(d * 0.5)) * 0.025,
      flipperPose: fPose,
      leftFlipperRot: lAdd,
      rightFlipperRot: rAdd,
      expression: expr,
      blink: blinkHero,
      shadowWorldPos: [hopX, barRimY + 0.025, 0.20],
      shadowRotation: shadowRot,
      shadowOpacity: Math.max(0.18, 0.56 - hopY * 1.1),
      shadowScale: Math.max(0.62, 1.02 * sx - hopY * 0.65),
      visible: true,
    };
  }

  // --- Buddies peek in EARLY (6–24f) BEFORE hero arrives, brace 36–62f, exit cleanly 62–72f ---
  const bScaleBase = 0.50;
  const peekIn = easeOutBack(clamp01((frame - 6) / 10));
  const buddyExit = easeInOutCubic(clamp01((frame - 62) / 10));
  const buddiesVisible = frame >= 6 && frame < 73 && exitT < 0.99;
  const buddyScale = bScaleBase * peekIn * (1 - buddyExit);

  const buddySquash =
    frame >= 36 && frame < 41
      ? lerp(0.66, 1.0, easeOutCubic((frame - 36) / 5))
      : 0.92 + Math.sin(frame * 0.35) * 0.05;
  const buddySpread = lerp(1.06, 1.98, buddyExit);
  // Keep peeking buddies strictly behind the rising bar (z=-0.08) so feet never clip over "Make"!
  const buddyZ = frame < 14 ? -0.08 : lerp(-0.08, 0.16, easeOutCubic(clamp01((frame - 14) / 4)));
  const buddyPeekY = frame < 14 ? lerp(-0.34, 0.0, clamp01((frame - 6) / 8)) : 0;
  const buddyWave = frame >= 38 ? Math.sin(frame * 0.85) * 24 : Math.sin(frame * 0.35) * 14;
  const buddyLookUp = frame >= 22 && frame < 36 ? -0.22 : 0;
  const buddyExpr: ExpressionState =
    frame >= 36 && frame < 42 ? 'effort' : frame >= 42 ? 'happy' : 'normal';

  const leftBuddyPose: MascotPose = buddiesVisible
    ? {
        position: [-buddySpread, barRimY + buddyPeekY, buddyZ],
        rotation: [0, 0.32, 0], // strictly ≤ ±35° toward center!
        scale: buddyScale,
        squashY: buddySquash,
        scaleX: 1 / Math.sqrt(Math.max(0.4, buddySquash)),
        scaleZ: 1 / Math.sqrt(Math.max(0.4, buddySquash)),
        bodyTiltX: buddyLookUp,
        leftFlipperRot: [-0.20, 0, THREE.MathUtils.degToRad(58 + buddyWave)],
        rightFlipperRot: [-0.20, 0, -THREE.MathUtils.degToRad(84 + buddyWave * 0.6)],
        expression: buddyExpr,
        blink: blinkBuddy,
        shadowWorldPos: [-buddySpread, barRimY + 0.025, buddyZ],
        shadowRotation: shadowRot,
        shadowOpacity: frame >= 16 ? 0.42 * (1 - buddyExit) : 0,
        shadowScale: 0.78,
        visible: buddyScale > 0.04,
      }
    : {position: [0, -10, 0], scale: 0.01, visible: false};

  const rightBuddyPose: MascotPose = buddiesVisible
    ? {
        position: [buddySpread, barRimY + buddyPeekY, buddyZ],
        rotation: [0, -0.32, 0],
        scale: buddyScale,
        squashY: buddySquash,
        scaleX: 1 / Math.sqrt(Math.max(0.4, buddySquash)),
        scaleZ: 1 / Math.sqrt(Math.max(0.4, buddySquash)),
        bodyTiltX: buddyLookUp,
        leftFlipperRot: [-0.20, 0, THREE.MathUtils.degToRad(84 + buddyWave * 0.6)],
        rightFlipperRot: [-0.20, 0, -THREE.MathUtils.degToRad(58 + buddyWave)],
        expression: buddyExpr,
        blink: blinkBuddy,
        shadowWorldPos: [buddySpread, barRimY + 0.025, buddyZ],
        shadowRotation: shadowRot,
        shadowOpacity: frame >= 16 ? 0.42 * (1 - buddyExit) : 0,
        shadowScale: 0.78,
        visible: buddyScale > 0.04,
      }
    : {position: [0, -10, 0], scale: 0.01, visible: false};

  // --- Exact Flipper-Tip Spawned Flying Tiles (40,44,48,52,56) + Dual-Flipper Held Final Tile (58–72) ---
  const flyingTiles: FlyingTileState[] = [];
  if (heroPose.visible) {
    // Tiles 0..4 leave DIRECTLY from the alternating active flipper tip on throwFrames!
    for (let i = 0; i < 5; i++) {
      const startF = throwFrames[i];
      const endF = slotHitFrames[i];
      const activeSide: 'L' | 'R' = i % 2 === 0 ? 'L' : 'R';

      if (frame >= startF && frame < endF) {
        // Compute exact flipper tip world coordinate right at launch frame!
        const launchTip = computeFlipperTipWorld(heroPose, activeSide);
        const t = clamp01((frame - startF) / (endF - startF));
        const target = slotWorldPos(i);
        // Smooth parabolic arc straight from flipper tip into slot!
        const fx = lerp(launchTip[0], target[0], easeOutCubic(t));
        const fy = lerp(launchTip[1], target[1], easeOutCubic(t)) + Math.sin(t * Math.PI) * 0.34;
        const fz = lerp(launchTip[2], target[2], t);
        flyingTiles.push({
          idx: i,
          position: [fx, fy, fz],
          rotation: [0, (1 - t) * (activeSide === 'L' ? -0.35 : 0.35), Math.sin(t * Math.PI) * (activeSide === 'L' ? -0.22 : 0.22)],
          scale: lerp(0.84, 1.0, t),
          visible: true,
        });
      }
    }

    // Tile 5: Held directly between BOTH exact raised flipper tips (58–69), slammed into slot 5 (69–72)!
    if (frame >= 58 && frame < 72) {
      const tipL = computeFlipperTipWorld(heroPose, 'L');
      const tipR = computeFlipperTipWorld(heroPose, 'R');
      const midX = (tipL[0] + tipR[0]) * 0.5;
      // Hold final tile squarely between BOTH raised flipper tips right over empty slot 5!
      const midY = (tipL[1] + tipR[1]) * 0.5 + 0.06;
      const midZ = Math.max(tipL[2], tipR[2]) + 0.20;
      const target = slotWorldPos(5);

      if (frame < 69) {
        flyingTiles.push({
          idx: 5,
          position: [midX, midY, midZ],
          rotation: [-0.04, 0, Math.sin((frame - 58) * 0.35) * 0.04],
          scale: 0.96,
          visible: true,
        });
      } else {
        const st = easeInOutCubic((frame - 69) / 3);
        flyingTiles.push({
          idx: 5,
          position: [lerp(midX, target[0], st), lerp(midY, target[1], st), lerp(midZ, target[2], st)],
          rotation: [lerp(-0.04, 0, st), 0, 0],
          scale: lerp(0.96, 1.0, st),
          visible: true,
        });
      }
    }
  }

  return (
    <>
      <StudioBackdrop beatIndex={1} frame={frame} />
      <StillsWall frame={frame} opacity={wallOpacity} visible={wallOpacity > 0.01} />
      <AnimeStudioCard
        position={studioPos}
        rotation={studioRot}
        visible={exitT < 0.99}
        filledSlots={filledSlots}
        slotBounces={slotBounces}
      />
      <FlyingTiles tiles={flyingTiles} />
      <PromptBox
        morphT={0}
        promptText={promptText}
        searchText=""
        caretOn={caretOn}
        position={promptPos}
        rotation={promptRot}
        visible={exitT < 0.99}
        sendPulse={sendPulse}
      />
      <MascotTrio
        hero={heroPose}
        leftBuddy={leftBuddyPose}
        rightBuddy={rightBuddyPose}
      />
    </>
  );
};

const Beat1CameraRig: React.FC<{cam: Beat1CameraState}> = ({cam}) => {
  const {camera} = useThree();
  camera.up.set(0, 1, 0);
  camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
  camera.lookAt(cam.lookAt[0], cam.lookAt[1], cam.lookAt[2]);
  camera.rotateZ(cam.rollZ);
  if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - cam.fov) > 0.01) {
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

/**
 * Standalone `HookBeat1` composition (1080x1920, 30fps, 84 frames) reusing Beat 1 components directly.
 */
export const HookBeat1Composition: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const cam = computeBeat1Camera(frame);
  const pillEnter = spring({frame, fps, config: {damping: 16, stiffness: 210, mass: 0.9}});

  return (
    <AbsoluteFill
      style={{
        backgroundColor: HOOK_COLORS.bgMatte,
        overflow: 'hidden',
        fontFamily,
      }}
    >
      <ThreeCanvas
        width={width}
        height={height}
        shadows={false}
        dpr={[1, 1]}
        camera={{
          fov: STAGE_3D.cameraFov,
          near: 0.1,
          far: 60,
          position: [0, 0, 9.45],
        }}
        gl={{
          antialias: true,
          powerPreference: 'default',
          preserveDrawingBuffer: true,
        }}
      >
        <color attach="background" args={[HOOK_COLORS.bgMatte]} />
        <fog attach="fog" args={[HOOK_COLORS.fog, 10.5, 23.0]} />
        <Beat1CameraRig cam={cam} />
        <hemisphereLight args={['#E6EEFF', '#282220', 0.95]} />
        <directionalLight position={[-4.2, 5.2, 6.2]} intensity={2.2} color="#FFF4E4" />
        <directionalLight position={[4.8, 5.8, -2.5]} intensity={1.35} color="#CFE2FF" />
        <Beat1StageContent frame={frame} fps={fps} allowExit={false} />
      </ThreeCanvas>

      <TopVignette />

      <div
        style={{
          position: 'absolute',
          top: HOOK_SAFE_ZONE.brandPillTop,
          left: 0,
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 45,
          opacity: pillEnter,
          transform: `translateY(${((1 - pillEnter) * -10).toFixed(2)}px)`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            backgroundColor: HOOK_COLORS.pillBg,
            border: `1px solid ${HOOK_COLORS.pillBorder}`,
            borderRadius: 999,
            padding: '8px 22px',
          }}
        >
          <div style={{width: 9, height: 9, borderRadius: '50%', backgroundColor: HOOK_COLORS.amber}} />
          <span
            style={{
              fontFamily,
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: '-0.01em',
              color: '#F8FAFC',
              lineHeight: 1,
            }}
          >
            {HOOK_HANDLE}
          </span>
        </div>
      </div>

      <Caption fontFamily={fontFamily} />
    </AbsoluteFill>
  );
};
