import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {loadFont} from '@remotion/google-fonts/Figtree';
import {HOOK_BEATS, HOOK_COLORS, HOOK_HANDLE, HOOK_SAFE_ZONE, STAGE_3D} from './hookTheme';
import {Caption, TopVignette} from './components/Caption';
import {ExpressionState, FlipperPoseName, MascotPose, MascotTrio} from './components/Mascot';
import {PromptBox} from './components/PromptBox';
import {
  CAROUSEL_RADIUS,
  GLOBE_CENTER_Y,
  GLOBE_DOT_RADIUS,
  Particles,
} from './components/Particles';
import {
  AnimeStudioCard,
  Beat3Cards,
  FlyingTiles,
  FlyingTileState,
  INSIGHTS_CARD_H,
  InsightsCard,
  StillsWall,
  StudioBackdrop,
  buildInsightsCurve,
  getStudioSlotLocalPos,
} from './components/SceneElements';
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
} from './utils/prng';

const {fontFamily} = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});

/**
 * Pure frame-driven 3D camera rig inside ThreeCanvas.
 * ZERO useFrame / THREE.Clock / requestAnimationFrame / Math.random().
 */
const DeterministicCameraRig: React.FC<{
  pos: [number, number, number];
  lookAt: [number, number, number];
  rollZ: number;
  fov: number;
}> = ({pos, lookAt, rollZ, fov}) => {
  const {camera} = useThree();
  camera.up.set(0, 1, 0);
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
  camera.rotateZ(rollZ);
  if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

/**
 * Clean top brand pill at y=132 (0–120px empty safe zone).
 */
const HookBrandPill: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const enter = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 210, mass: 0.9},
  });
  const burstFade = interpolate(frame, [212, 224], [1, 0.52], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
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
        opacity: enter * burstFade,
        transform: `translateY(${((1 - enter) * -10).toFixed(2)}px)`,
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
        <div
          style={{
            width: 9,
            height: 9,
            borderRadius: '50%',
            backgroundColor: HOOK_COLORS.amber,
          }}
        />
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
  );
};

/**
 * 9.5-second (285 frames @ 30fps) deterministic 3D Hook scene:
 *   Beat 1 (0–84f):   Tumble, Build & Carry Final Tile
 *   Beat 2 (84–153f): Rim Slam, Trio Lean & Graph Rocket Ride
 *   Beat 3 (153–212f): Squash Under Cards, Corner Tap & Defeated Slump
 *   Beat 4 (212–285f): Squash Burst, Dotted 3D Globe & Mystery Slot Drape
 *
 * Strictly: dpr={1}, shadows={false}, MeshStandardMaterial only,
 * ZERO useFrame / Math.random / THREE.Clock.
 */
const HookScene3D: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const insightsCurve = useMemo(() => buildInsightsCurve(), []);

  const beatIndex =
    frame < HOOK_BEATS.beat2Start
      ? 1
      : frame < HOOK_BEATS.beat3Start
        ? 2
        : frame < HOOK_BEATS.beat4Start
          ? 3
          : 4;

  // --- Camera Rig (smooth pushes, subtle tilt, Beat 4b close-up push-in) ---
  const b1Push = easeInOutCubic(clamp01(frame / 84));
  const b2Push = easeInOutCubic(clamp01((frame - 84) / 62));
  const b3EnterCam = easeInOutCubic(clamp01((frame - 150) / 14));
  const b4EnterCam = easeOutCubic(clamp01((frame - 216) / 16));
  const b4Closeup = easeInOutCubic(clamp01((frame - 256) / 16));

  let camX = lerp(-0.14, 0.0, b1Push);
  let camY = lerp(0.14, -0.02, b1Push);
  let camZ = lerp(STAGE_3D.baseCamZ + 0.35, STAGE_3D.baseCamZ - 0.10, b1Push);
  let lookX = 0;
  let lookY = lerp(-0.14, -0.10, b1Push);
  let rollZ = lerp(-0.022, 0.0, b1Push);
  const fov: number = STAGE_3D.cameraFov;

  if (frame >= 84) {
    // Keep camera framed cleanly so spline peak + hero head stay BELOW y=460px!
    camX = lerp(camX, 0.12, b2Push);
    camY = lerp(camY, 0.22, b2Push);
    camZ = lerp(camZ, 8.95, b2Push);
    lookX = lerp(lookX, 0.06, b2Push);
    lookY = lerp(lookY, 0.12, b2Push);
    rollZ = lerp(rollZ, -0.018, b2Push);
  }
  if (frame >= 150) {
    camX = lerp(camX, 0.0, b3EnterCam);
    camY = lerp(camY, 0.02, b3EnterCam);
    camZ = lerp(camZ, 8.85, b3EnterCam);
    lookX = lerp(lookX, 0.0, b3EnterCam);
    lookY = lerp(lookY, -0.18, b3EnterCam);
    rollZ = lerp(rollZ, 0.0, b3EnterCam);
  }
  if (frame >= 216) {
    camX = lerp(camX, 0.0, b4EnterCam);
    camY = lerp(camY, 0.16, b4EnterCam);
    camZ = lerp(camZ, 7.65, b4EnterCam);
    lookX = lerp(lookX, 0.0, b4EnterCam);
    lookY = lerp(lookY, -0.04, b4EnterCam);
    rollZ = lerp(rollZ, 0.0, b4EnterCam);
  }
  if (frame >= 256) {
    // Tight hero close-up framing dotted globe, empty dashed slot, AND flanking colored tool tiles!
    camY = lerp(camY, 0.24, b4Closeup);
    camZ = lerp(camZ, 8.75, b4Closeup);
    lookY = lerp(lookY, 0.02, b4Closeup);
  }

  // --- Shared Beat 4 UI retract/shatter (212–217f) ---
  const b4UiScale =
    frame >= 212 ? Math.max(0.001, 1 - easeInOutCubic(clamp01((frame - 212) / 5))) : 1;

  // --- Anchored Bottom Bar (Beat 1 prompt -> morphs at 5.05s / f151 -> Beat 3 search) ---
  const b1BarEnter = spring({
    frame: Math.max(0, frame - 2),
    fps,
    config: {damping: 16, stiffness: 195, mass: 0.9},
  });
  const b1BarExit = easeInOutCubic(clamp01((frame - 80) / 10));
  const b3BarEnter = spring({
    frame: Math.max(0, frame - 150),
    fps,
    config: {damping: 15, stiffness: 215, mass: 0.9},
  });

  // Reactive bar impact dips triggered at EXACT penguin slam frames!
  const barDipB1 = pressDip(frame, 36, 0.16) + impactSpring(frame, 36, 0.04);
  const barDipB3 =
    pressDip(frame, 157, 0.12) + pressDip(frame, 167, 0.13) + pressDip(frame, 177, 0.14);
  const barTiltRecoilZ =
    impactSpring(frame, 36, 0.04) +
    impactSpring(frame, 157, -0.025) +
    impactSpring(frame, 167, 0.025) +
    impactSpring(frame, 177, -0.028);

  const barMorphT = easeInOutCubic(clamp01((frame - HOOK_BEATS.promptMorphFrame) / 10));
  const promptFull = 'Make my anime short';
  const promptText = promptFull.slice(0, Math.floor(clamp01((frame - 8) / 38) * promptFull.length));
  const searchFull = 'how to make AI anime';
  const searchText = searchFull.slice(0, Math.floor(clamp01((frame - 154) / 26) * searchFull.length));
  const caretOn = Math.floor(frame / 8) % 2 === 0;
  const sendPulse = frame >= 60 && frame < 84 ? 0.5 + 0.5 * Math.sin(frame * 0.45) : 0;

  const isBeat3Bar = frame >= 149;
  const promptVisible = frame < 94 || (frame >= 149 && b4UiScale > 0.04);
  const promptY = isBeat3Bar
    ? lerp(-3.0, STAGE_3D.promptBaseY, b3BarEnter) - barDipB3
    : lerp(-2.9, STAGE_3D.promptBaseY, b1BarEnter) - barDipB1 - b1BarExit * 2.6;
  const promptRotX = isBeat3Bar
    ? lerp(0.22, -0.04, b3BarEnter) + barDipB3 * 0.35
    : lerp(0.22, -0.06, b1BarEnter) + barDipB1 * 0.35;
  const barRimY = promptY + STAGE_3D.promptHeight * 0.5 - 0.02;

  // --- Beat 1: Dense Curved Stills Wall + Anime Studio Card + 6 Parabolic/Carried Tiles ---
  const wallOpacity = 1 - easeInOutCubic(clamp01((frame - 78) / 10));
  const wallVisible = frame < 90;

  const studioEnter = spring({
    frame: Math.max(0, frame - 20),
    fps,
    config: {damping: 15, stiffness: 185, mass: 0.95},
  });
  const studioExit = easeInOutCubic(clamp01((frame - 80) / 8));
  const slotHitFrames = [42, 46, 50, 54, 58, 72];
  const studioImpactBump = sumImpacts(
    frame,
    slotHitFrames.map((f, i) => ({at: f, amp: i === 5 ? 0.055 : 0.032, decay: 0.28})),
  );
  const studioPos: [number, number, number] = [
    0,
    lerp(-2.5, 0.62, studioEnter) + studioImpactBump - studioExit * 3.0,
    -0.06,
  ];
  const studioVisible = frame >= 18 && frame < 90;
  const filledSlots = slotHitFrames.map((hf) => frame >= hf);

  // Flying parabolic tiles 0..4 (launched at 38,42,46,50,54 -> snap at 42,46,50,54,58) + carried tile 5 (58..72).
  const flyingTiles: FlyingTileState[] = [];
  for (let i = 0; i < 5; i++) {
    const startF = 38 + i * 4;
    const endF = startF + 4;
    if (frame >= startF && frame < endF) {
      const t = clamp01((frame - startF) / 4);
      const localSlot = getStudioSlotLocalPos(i);
      const targetX = studioPos[0] + localSlot[0];
      const targetY = studioPos[1] + localSlot[1];
      const fx = lerp(0.0, targetX, t);
      const fy = lerp(barRimY + 0.42, targetY, t) + Math.sin(t * Math.PI) * 0.48;
      const fz = lerp(0.32, 0.08, t);
      flyingTiles.push({
        idx: i,
        position: [fx, fy, fz],
        rotation: [0, (1 - t) * 0.45, Math.sin(t * Math.PI) * (i % 2 === 0 ? 0.25 : -0.25)],
        scale: lerp(0.86, 1.0, t),
        visible: true,
      });
    }
  }
  // Tile 5: Hero carries it overhead between raised flippers (58..68), slots it into cell 5 (68..72)!
  if (frame >= 58 && frame < 72) {
    const localSlot = getStudioSlotLocalPos(5);
    const targetX = studioPos[0] + localSlot[0];
    const targetY = studioPos[1] + localSlot[1];
    if (frame < 68) {
      const liftT = easeOutCubic(clamp01((frame - 58) / 8));
      flyingTiles.push({
        idx: 5,
        position: [0.0, barRimY + lerp(0.45, 0.88, liftT), 0.34],
        rotation: [-0.08, 0, Math.sin((frame - 58) * 0.35) * 0.06],
        scale: lerp(0.82, 0.96, liftT),
        visible: true,
      });
    } else {
      const snapT = easeInOutCubic(clamp01((frame - 68) / 4));
      flyingTiles.push({
        idx: 5,
        position: [lerp(0.0, targetX, snapT), lerp(barRimY + 0.88, targetY, snapT), lerp(0.34, 0.08, snapT)],
        rotation: [0, 0, lerp(0.05, 0, snapT)],
        scale: lerp(0.96, 1.0, snapT),
        visible: true,
      });
    }
  }

  // --- Beat 2: Insights Card + Trio Rim Slams + Spline Ride (strictly safe-zone clamped!) ---
  const insightsVisible = frame >= 83 && frame < 155;
  const insightsEnter = spring({
    frame: Math.max(0, frame - 84),
    fps,
    config: {damping: 14, stiffness: 175, mass: 0.95},
  });
  const insightsExit = easeInOutCubic(clamp01((frame - 145) / 8));
  const rimSlamDip =
    pressDip(frame, 92, 0.11) + pressDip(frame, 96, 0.12) + pressDip(frame, 100, 0.11);
  const rimSlamTiltZ =
    impactSpring(frame, 92, 0.055) +
    impactSpring(frame, 96, -0.028) +
    impactSpring(frame, 100, -0.055);
  // Anchor cardY at -0.52 so spline tip (local 1.44 -> world 0.92) + hero head stay BELOW y=460px!
  const insightsY = lerp(-3.6, -0.52, insightsEnter) - rimSlamDip - insightsExit * 3.8;
  const insightsTiltX = lerp(0.28, -0.05, insightsEnter);
  const insightsTiltY = lerp(0.18, -0.08, b2Push) - insightsExit * 0.45;
  const insightsTiltZ = rimSlamTiltZ - 0.02;
  const insightsProgress = clamp01((frame - 98) / 47); // climbs fast -> 2.4M around f145
  const curveDraw = easeInOutCubic(insightsProgress);

  const cardTopRimLocalY = INSIGHTS_CARD_H * 0.5 - 0.01;
  const cardEuler = new THREE.Euler(insightsTiltX, insightsTiltY, insightsTiltZ);
  const cardOrigin = new THREE.Vector3(0, insightsY, 0);

  const rimWorldPoint = (localX: number, extraY = 0, extraZ = 0.06) =>
    new THREE.Vector3(localX, cardTopRimLocalY + extraY, extraZ)
      .applyEuler(cardEuler)
      .add(cardOrigin);

  const tipWorldPt = insightsCurve
    .getPointAt(Math.max(0.001, Math.min(0.999, curveDraw)))
    .clone()
    .applyEuler(cardEuler)
    .add(cardOrigin);
  // Strict safe-zone clamp on spline-riding hero feet.
  const clampedRocketY = Math.min(tipWorldPt.y + 0.02, 0.90);
  const rocketFeetPos: [number, number, number] | null =
    frame >= 122 && frame < 149 ? [tipWorldPt.x, clampedRocketY, tipWorldPt.z + 0.06] : null;

  // --- Beat 3: Tutorial Cards Slam & Hero Lock Card ---
  const b3Visible = frame >= 151 && b4UiScale > 0.04;
  const card3PushTiltZ =
    frame >= 182 && frame < 194
      ? Math.sin(clamp01((frame - 182) / 12) * Math.PI) * -0.085
      : 0;
  const card3DipY =
    frame >= 177 && frame < 212 ? -pressDip(frame, 177, 0.14) : 0;

  // --- Mascot Trio Choreography (strictly frame-driven!) ---
  const blinkHero = blinkAtFrame(frame, [48, 76, 112, 198, 232, 250], 5);
  const blinkBuddy = blinkAtFrame(frame, [52, 116, 138], 5);

  const hiddenMascot: MascotPose = {
    position: [0, -10, 0],
    scale: 0.01,
    visible: false,
  };

  let heroPose: MascotPose = hiddenMascot;
  let leftBuddyPose: MascotPose = hiddenMascot;
  let rightBuddyPose: MascotPose = hiddenMascot;

  if (frame < 84) {
    // BEAT 1: Tumble slam (24–36), toss tiles (36–58), carry tile 6 (58–74), proud brace (74–84).
    const heroScale = 0.66;
    if (frame >= 24 && frame < 36) {
      const t = clamp01((frame - 24) / 12);
      const px = lerp(2.15, 0.0, t);
      const py = lerp(2.45, barRimY, t * t);
      const pz = lerp(0.38, 0.18, t);
      heroPose = {
        position: [px, py, pz],
        rotation: [lerp(-0.4, 0, t), lerp(-0.6, 0, t), lerp(Math.PI * 1.8, 0, t)],
        scale: heroScale,
        scaleX: 0.88,
        squashY: 1.16,
        scaleZ: 0.88,
        flipperPose: 'splay',
        expression: 'effort',
        shadowWorldPos: [0, barRimY + 0.015, 0.18],
        shadowOpacity: lerp(0.05, 0.35, t),
        shadowScale: lerp(0.4, 0.85, t),
        visible: true,
      };
    } else if (frame >= 36) {
      const sinceLand = frame - 36;
      // Big landing squash at f36 -> spring recover to normal!
      let sy = 1;
      let sx = 1;
      let expr: ExpressionState = 'normal';
      let fPose: FlipperPoseName = 'brace';
      let bodyTiltX = 0;
      let bob = 0;
      let lAdd: [number, number, number] = [0, 0, 0];
      let rAdd: [number, number, number] = [0, 0, 0];

      if (sinceLand < 6) {
        const st = sinceLand / 6;
        sy = lerp(0.60, 1.0, easeOutCubic(st));
        sx = lerp(1.35, 1.0, easeOutCubic(st));
        expr = 'effort';
        fPose = 'splay';
      } else if (frame < 58) {
        // Juggling/tossing 5 tiles upward on frames 38,42,46,50,54!
        const cyc = ((frame - 38) % 4) / 4;
        const thrust = Math.sin(cyc * Math.PI);
        fPose = 'toss';
        expr = 'effort';
        sy = 0.90 + thrust * 0.22;
        sx = 1 / Math.sqrt(sy);
        bob = thrust * 0.06;
        lAdd = [0, 0, thrust * 0.32];
        rAdd = [0, 0, -thrust * 0.32];
      } else if (frame < 74) {
        // Carrying 6th tile overhead between raised flippers!
        const carryPulse = Math.sin((frame - 58) * 0.35) * 0.05;
        fPose = 'cheer';
        expr = frame < 70 ? 'effort' : 'happy';
        sy = 0.96 + (frame >= 68 ? 0.14 : 0);
        sx = 1 / Math.sqrt(sy);
        bob = 0.03 + carryPulse;
        bodyTiltX = -0.08;
      } else {
        // Proud brace wedged cleanly in the seam!
        fPose = 'brace';
        expr = 'normal';
        bob = Math.abs(Math.sin((frame - 74) * 0.22)) * 0.02;
        sy = 0.98 + Math.sin((frame - 74) * 0.22) * 0.03;
        sx = 1 / Math.sqrt(sy);
      }

      heroPose = {
        position: [0.0, barRimY, 0.18],
        rotation: [0, 0, 0],
        scale: heroScale,
        scaleX: sx,
        squashY: sy,
        scaleZ: sx,
        bodyTiltX,
        bodyBobY: bob,
        flipperPose: fPose,
        leftFlipperRot: lAdd,
        rightFlipperRot: rAdd,
        expression: expr,
        blink: blinkHero,
        shadowWorldPos: [0, barRimY + 0.015, 0.18],
        shadowOpacity: 0.58,
        shadowScale: 1.05 * sx,
        visible: true,
      };
    }

    // 2 buddy penguin clones stretching flat as horizontal bookends (36–58), tucking out (58–66)!
    if (frame >= 36 && frame < 66) {
      const popIn = easeOutBack(clamp01((frame - 36) / 6));
      const tuckOut = easeInOutCubic(clamp01((frame - 58) / 8));
      const bScale = 0.54 * popIn * (1 - tuckOut); // ~0.82x of hero!
      const bSpread = lerp(1.06, 2.05, tuckOut);
      const squashedY = lerp(0.62, 0.72, Math.sin((frame - 36) * 0.15) * 0.5 + 0.5);
      const squashedX = 1.38;

      leftBuddyPose = {
        position: [-bSpread, barRimY, 0.16],
        rotation: [0, 0.28, -0.06],
        scale: bScale,
        scaleX: squashedX,
        squashY: squashedY,
        scaleZ: 1.05,
        flipperPose: 'brace',
        expression: frame < 50 ? 'effort' : 'normal',
        blink: blinkBuddy,
        shadowWorldPos: [-bSpread, barRimY + 0.015, 0.16],
        shadowOpacity: 0.45 * (1 - tuckOut),
        shadowScale: 0.9,
        visible: bScale > 0.05,
      };
      rightBuddyPose = {
        position: [bSpread, barRimY, 0.16],
        rotation: [0, -0.28, 0.06],
        scale: bScale,
        scaleX: squashedX,
        squashY: squashedY,
        scaleZ: 1.05,
        flipperPose: 'brace',
        expression: frame < 50 ? 'effort' : 'normal',
        blink: blinkBuddy,
        shadowWorldPos: [bSpread, barRimY + 0.015, 0.16],
        shadowOpacity: 0.45 * (1 - tuckOut),
        shadowScale: 0.9,
        visible: bScale > 0.05,
      };
    }
  } else if (frame < 153) {
    // BEAT 2: Trio rim slam (92, 96, 100), lean right (102–122), buddies cheer & hero rides spline (122–145), clean exit (145–153)!
    const exitT = easeInOutCubic(clamp01((frame - 145) / 8));
    const buddyBaseScale = 0.44 * (1 - exitT);
    const heroBaseScale = 0.49 * (1 - exitT);

    // Helper for each rim-slammer's drop/squash/lean/cheer!
    const buildRimPose = (
      localX: number,
      hitF: number,
      isHero: boolean,
      scaleVal: number,
    ): MascotPose => {
      const startDrop = hitF - 8;
      if (frame < startDrop) return hiddenMascot;
      const wp = rimWorldPoint(localX);
      if (frame < hitF) {
        const dt = clamp01((frame - startDrop) / 8);
        return {
          position: [wp.x, wp.y + lerp(2.6, 0, dt * dt), wp.z],
          rotation: [0, isHero ? 0 : -0.15, lerp(0.55, 0, dt)],
          scale: scaleVal,
          scaleX: 0.88,
          squashY: 1.15,
          flipperPose: 'splay',
          expression: 'effort',
          visible: true,
        };
      }
      const sinceHit = frame - hitF;
      let sy = 1;
      let sx = 1;
      let expr: ExpressionState = 'normal';
      let fPose: FlipperPoseName = 'brace';
      let tiltZ = 0;
      let lAdd: [number, number, number] = [0, 0, 0];
      let rAdd: [number, number, number] = [0, 0, 0];

      if (sinceHit < 6) {
        const st = sinceHit / 6;
        sy = lerp(0.58, 1.0, easeOutCubic(st));
        sx = lerp(1.38, 1.0, easeOutCubic(st));
        expr = 'effort';
        fPose = 'splay';
      } else if (frame < 122) {
        // Trio lean right in sync watching counter climb!
        const leanT = easeInOutCubic(clamp01((frame - 102) / 8));
        tiltZ = -0.22 * leanT;
        expr = 'normal';
        fPose = 'brace';
      } else {
        // Buddies cheer enthusiastically watching hero ride the glowing spline!
        const wave = Math.sin((frame - 122) * 0.55);
        expr = 'happy';
        fPose = 'cheer';
        tiltZ = -0.05;
        lAdd = [0, 0, wave * 0.30];
        rAdd = [0, 0, -wave * 0.30];
      }

      return {
        position: [wp.x, wp.y, wp.z],
        rotation: [0, -0.10, insightsTiltZ],
        scale: scaleVal,
        scaleX: sx,
        squashY: sy,
        scaleZ: sx,
        bodyTiltZ: tiltZ,
        flipperPose: fPose,
        leftFlipperRot: lAdd,
        rightFlipperRot: rAdd,
        expression: expr,
        blink: isHero ? blinkHero : blinkBuddy,
        shadowWorldPos: [wp.x, wp.y + 0.012, wp.z],
        shadowOpacity: 0.48 * (1 - exitT),
        shadowScale: 0.72,
        visible: scaleVal > 0.04,
      };
    };

    const leftX = frame >= 122 ? lerp(-0.78, -0.92, easeInOutCubic(clamp01((frame - 122) / 8))) : -0.78;
    const rightX = frame >= 122 ? lerp(0.74, -0.34, easeInOutCubic(clamp01((frame - 122) / 10))) : 0.74;

    leftBuddyPose = buildRimPose(leftX, 92, false, buddyBaseScale);
    rightBuddyPose = buildRimPose(rightX, 100, false, buddyBaseScale);

    if (frame < 122) {
      heroPose = buildRimPose(-0.02, 96, true, heroBaseScale);
    } else {
      // Hero hops cleanly onto the rising spline peak and rides up (strictly below y=460px)!
      const wave = Math.sin((frame - 122) * 0.58);
      heroPose = {
        position: [tipWorldPt.x, clampedRocketY, tipWorldPt.z + 0.06],
        rotation: [0, -0.18, -0.12 + Math.sin((frame - 122) * 0.25) * 0.08],
        scale: heroBaseScale,
        squashY: 1 + Math.sin((frame - 122) * 0.35) * 0.05,
        flipperPose: 'cheer',
        leftFlipperRot: [0, 0, wave * 0.24],
        rightFlipperRot: [0, 0, -wave * 0.24],
        leftFootRotX: 0.22 + wave * 0.16,
        rightFootRotX: 0.22 - wave * 0.16,
        expression: 'happy',
        visible: heroBaseScale > 0.04,
      };
    }
  } else if (frame < 212) {
    // BEAT 3: Squash under 3 card slams (157, 167, 177), corner push (182–194), brace & defeated slump (194–212)!
    const slamHits = [157, 167, 177];
    let sy = 1;
    let sx = 1;
    let expr: ExpressionState = 'normal';
    let fPose: FlipperPoseName = 'rest';
    let bodyTiltX = 0;
    let bodyYaw = 0;
    let bob = 0;
    let px = 0.0;

    // Check active pancake squash from any of the 3 card slams.
    let activeSquash = 0;
    for (const sh of slamHits) {
      const d = frame - sh;
      if (d >= 0 && d < 8) {
        const s = 1 - easeOutCubic(d / 8);
        if (s > activeSquash) activeSquash = s;
      }
    }

    if (frame < 182) {
      sy = lerp(1.0, 0.52, activeSquash);
      sx = lerp(1.0, 1.48, activeSquash);
      expr = activeSquash > 0.25 ? 'effort' : 'normal';
      fPose = activeSquash > 0.25 ? 'splay' : 'brace';
    } else if (frame < 194) {
      // Pop upright and reach right flipper up to push/tap card 3 bottom-right corner!
      const pt = clamp01((frame - 182) / 12);
      const reach = Math.sin(pt * Math.PI);
      px = lerp(0.0, 0.34, reach);
      sy = 1.0 + reach * 0.08;
      sx = 1 / Math.sqrt(sy);
      fPose = 'push';
      expr = 'normal';
      bodyYaw = -0.18 * reach;
      bob = reach * 0.04;
    } else if (frame < 201) {
      // Brace both flippers against the freshly flipped locked card bottom edge, blinking slowly.
      fPose = 'brace';
      expr = 'normal';
      sy = 0.94;
      sx = 1.04;
      bodyTiltX = 0.08;
    } else {
      // Drop flippers limp & slump forward ~22deg (defeated — — lids)!
      const slumpT = easeInOutCubic(clamp01((frame - 201) / 7));
      fPose = 'droop';
      expr = 'defeated';
      bodyTiltX = lerp(0.08, 0.38, slumpT); // ~22 deg forward slump!
      sy = lerp(0.94, 0.86, slumpT);
      sx = lerp(1.04, 1.09, slumpT);
      bob = lerp(0, -0.04, slumpT);
    }

    heroPose = {
      position: [px, barRimY, 0.22],
      rotation: [0, -0.06, 0],
      scale: 0.64 * b4UiScale,
      scaleX: sx,
      squashY: sy,
      scaleZ: sx,
      bodyTiltX,
      bodyYaw,
      bodyBobY: bob,
      flipperPose: fPose,
      expression: expr,
      blink: blinkHero,
      shadowWorldPos: [px, barRimY + 0.015, 0.22],
      shadowOpacity: 0.60 * b4UiScale,
      shadowScale: 1.02 * sx,
      visible: b4UiScale > 0.04,
    };
  } else {
    // BEAT 4:
    //   212–222: Ultra-wide pancake squash explosion (scaleY 0.45, scaleX 1.75, effort eyes)
    //   222–238: Pop onto north pole of matte graphite dotted globe (normal eyes glancing down)
    //   238–256: Track spinning 6-tile carousel happily (happy eyes)
    //   256–270: Hop/lean eagerly forward over top edge toward mystery dashed slot
    //   270–285: Drape both flippers over top-left & top-right corners (drape pose, feet dangling, — — lids!)
    if (frame < 222) {
      const sqT = easeInOutCubic(clamp01((frame - 212) / 5));
      const sy = lerp(0.92, 0.45, sqT);
      const sx = lerp(1.04, 1.75, sqT);
      heroPose = {
        position: [0, lerp(barRimY, -1.32, easeOutCubic(clamp01((frame - 212) / 4))), 0.16],
        rotation: [0, 0, 0],
        scale: 0.64,
        scaleX: sx,
        squashY: sy,
        scaleZ: 1.32,
        flipperPose: 'splay',
        expression: 'effort',
        shadowWorldPos: [0, -1.30, 0.16],
        shadowOpacity: 0.65,
        shadowScale: 1.35,
        visible: true,
      };
    } else if (frame < 256) {
      const popT = easeOutBack(clamp01((frame - 222) / 10));
      const poleY = GLOBE_CENTER_Y + GLOBE_DOT_RADIUS - 0.06;
      const py = lerp(-1.32, poleY, popT);
      const lookSpin = Math.sin((frame - 224) * 0.12) * 0.25;
      heroPose = {
        position: [0, py, 0.08],
        rotation: [0.14, lookSpin, 0],
        scale: 0.56,
        squashY: frame < 232 ? lerp(0.75, 1.0, clamp01((frame - 224) / 8)) : 1.0,
        bodyTiltX: 0.18, // glancing warmly down at orbiting tiles!
        flipperPose: frame < 238 ? 'brace' : 'cheer',
        leftFlipperRot: frame >= 238 ? [0, 0, Math.sin(frame * 0.25) * 0.16] : [0, 0, 0],
        rightFlipperRot: frame >= 238 ? [0, 0, -Math.sin(frame * 0.25) * 0.16] : [0, 0, 0],
        expression: frame < 238 ? 'normal' : 'happy',
        blink: blinkHero,
        shadowWorldPos: [0, poleY + 0.02, 0.08],
        shadowOpacity: 0.42 * popT,
        shadowScale: 0.78,
        visible: true,
      };
    } else {
      // 256–270: hop/lean forward toward front dashed mystery slot; 270–285: drape hold!
      const hopT = easeInOutCubic(clamp01((frame - 256) / 14));
      const drapeEase = easeInOutCubic(clamp01((frame - 268) / 8));
      const poleY = GLOBE_CENTER_Y + GLOBE_DOT_RADIUS - 0.06;
      // Front mystery slot center is at (0, GLOBE_CENTER_Y - 0.02, CAROUSEL_RADIUS);
      // Rest penguin right behind the upper rim with flippers draped cleanly down/forward over corners.
      const slotTopRimY = GLOBE_CENTER_Y + 0.34;
      const py = lerp(poleY, slotTopRimY, hopT) + Math.sin(hopT * Math.PI) * 0.24;
      const pz = lerp(0.08, CAROUSEL_RADIUS - 0.20, hopT);
      const dangleKick = Math.sin(frame * 0.22) * 0.16 * (1 - clamp01((frame - 278) / 6));

      heroPose = {
        position: [0, py, pz],
        rotation: [lerp(0.14, 0.10, hopT), 0, 0],
        scale: lerp(0.56, 0.60, hopT),
        squashY: lerp(1.0, 0.92, drapeEase),
        bodyTiltX: lerp(0.22, 0.30, drapeEase),
        flipperPose: drapeEase > 0.35 ? 'drape' : 'brace',
        leftFootRotX: 0.42 + dangleKick,
        rightFootRotX: 0.42 - dangleKick,
        expression: frame >= 271 ? 'defeated' : 'happy',
        visible: true,
      };
    }
  }

  return (
    <>
      <color attach="background" args={[HOOK_COLORS.bgMatte]} />
      <fog attach="fog" args={[HOOK_COLORS.fog, 9.8, 22.0]} />

      <DeterministicCameraRig
        pos={[camX, camY, camZ]}
        lookAt={[lookX, lookY, 0]}
        rollZ={rollZ}
        fov={fov}
      />

      {/* Exact 3-point matte clay studio lighting (no harsh white outline ring!) */}
      <hemisphereLight args={['#E6EEFF', '#282220', 0.9]} />
      {/* Warm front-left key light (intensity: 2.2) */}
      <directionalLight position={[-4.2, 5.2, 6.0]} intensity={2.2} color="#FFF3E0" />
      {/* Cool top-right rim light (intensity: 1.4) */}
      <directionalLight position={[4.8, 5.8, -2.5]} intensity={1.4} color="#BFD9FF" />

      {/* Subtle studio matte gradient dome */}
      <StudioBackdrop beatIndex={beatIndex} frame={frame} />

      {/* Beat 1: Dense curved wall of 28 varied anime cards */}
      <StillsWall frame={frame} opacity={wallOpacity} visible={wallVisible} />

      {/* Beat 1: Rising Anime Studio grid card with 6 empty -> filled slots */}
      <AnimeStudioCard
        position={studioPos}
        rotation={[0.02, 0, 0]}
        visible={studioVisible}
        filledSlots={filledSlots}
      />

      {/* Beat 1: Glowing tossed (0..4) & carried overhead (5) tiles */}
      {frame < 84 && <FlyingTiles tiles={flyingTiles} />}

      {/* Beat 2: Tilted glass Insights card + sleek blue spline + area fill */}
      <InsightsCard
        progress={insightsProgress}
        position={[0, insightsY, 0]}
        rotation={[insightsTiltX, insightsTiltY, insightsTiltZ]}
        visible={insightsVisible}
        curvePoints={insightsCurve}
      />

      {/* Beat 3: Dim locked background tiles + 3 slamming tutorial cards + flipped hero lock card */}
      <Beat3Cards
        frame={frame}
        visible={b3Visible}
        scale={b4UiScale}
        card3PushTiltZ={card3PushTiltZ}
        card3DipY={card3DipY}
      />

      {/* Single anchored bottom bar (y <= 1525), morphs cleanly at 5.05s */}
      <PromptBox
        morphT={barMorphT}
        promptText={promptText}
        searchText={searchText}
        caretOn={caretOn}
        position={[0, promptY, 0]}
        rotation={[promptRotX, 0, barTiltRecoilZ]}
        scale={isBeat3Bar ? b4UiScale : 1}
        visible={promptVisible}
        sendPulse={sendPulse}
      />

      {/* Matte Slate-Clay Penguin Trio (1 hero + 2 buddy clones) */}
      <MascotTrio
        hero={heroPose}
        leftBuddy={leftBuddyPose}
        rightBuddy={rightBuddyPose}
      />

      {/* Beat 2 shards + foot sparks, Beat 4a 1,100 micro-shard burst, Beat 4b dotted globe & 6-tile carousel */}
      <Particles frame={frame} rocketFeetWorldPos={rocketFeetPos} />
    </>
  );
};

export const HookComposition: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();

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
          position: [0, 0, STAGE_3D.baseCamZ],
        }}
        gl={{
          antialias: true,
          powerPreference: 'default',
          preserveDrawingBuffer: true,
        }}
      >
        <HookScene3D />
      </ThreeCanvas>

      {/* Smooth dark top-to-transparent vignette (y=0..460px) behind pill & caption */}
      <TopVignette />

      {/* Top safe margin (0–120px empty), centered @rishika_ai_studio pill at y=132 */}
      <HookBrandPill frame={frame} fps={fps} />

      {/* Strictly centered 1–3 word chunk captions at y=274 with crisp #2563EB selection box */}
      <Caption fontFamily={fontFamily} />

      {/* Bottom Instagram UI dead zone (y 1540–1920) kept completely clear */}
    </AbsoluteFill>
  );
};
