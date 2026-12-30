import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {loadFont} from '@remotion/google-fonts/Figtree';
import {HOOK_BEATS, HOOK_COLORS, HOOK_HANDLE, HOOK_SAFE_ZONE, STAGE_3D} from './hookTheme';
import {Caption} from './components/Caption';
import {Mascot} from './components/Mascot';
import {PromptBox} from './components/PromptBox';
import {Particles} from './components/Particles';
import {
  InsightsCard,
  StillsWall,
  StudioBackdrop,
  TutorialLockCards,
  WhipStreaks,
  buildInsightsCurve,
} from './components/SceneElements';
import {blinkAtFrame, clamp01, easeInOutCubic, easeOutBack, easeOutCubic, lerp} from './utils/prng';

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
 * Subtle mobile top brand pill at y=135 (respecting 0-120px empty top breathing room).
 */
const HookBrandPill: React.FC<{frame: number; fps: number}> = ({frame, fps}) => {
  const enter = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 200, mass: 0.9},
  });
  // Soft dim during final particle burst so center sphere owns the frame.
  const burstFade = interpolate(frame, [HOOK_BEATS.beat4Start, HOOK_BEATS.beat4Start + 10], [1, 0.35], {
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
        transform: `translateY(${((1 - enter) * -12).toFixed(2)}px)`,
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
          padding: '9px 24px',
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
            fontSize: 25,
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
 * 8-second (240 frames @ 30fps) 3D vertical motion-graphics Hook scene.
 * Strictly deterministic: every camera move, mascot joint, card flip, curve reveal,
 * and particle transform is computed purely from useCurrentFrame() and seeded PRNG.
 */
const HookScene3D: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const insightsCurve = useMemo(() => buildInsightsCurve(), []);

  // Determine beat index for lighting / mood nuance.
  const beatIndex =
    frame < HOOK_BEATS.beat2Start
      ? 1
      : frame < HOOK_BEATS.beat3Start
        ? 2
        : frame < HOOK_BEATS.beat4Start
          ? 3
          : 4;

  // --- Shared Beat 4 UI shatter/scale-out (frames 225..230) ---
  const uiImplode =
    frame >= HOOK_BEATS.beat4Start
      ? Math.max(0.001, 1 - easeInOutCubic(clamp01((frame - HOOK_BEATS.beat4Start) / 4.5)))
      : 1;

  // --- Camera Rig (smooth 3D pushes, tilted whip-pan, zero flat hard cuts) ---
  const beat1Push = easeInOutCubic(clamp01(frame / 90));
  const beat2Push = easeInOutCubic(clamp01((frame - 86) / 68));
  const whipT = easeInOutCubic(clamp01((frame - 160) / 14));
  const whipEnv = Math.sin(clamp01((frame - 160) / 14) * Math.PI); // peaks mid whip-pan
  const beat3Drift = easeInOutCubic(clamp01((frame - 172) / 52));
  const beat4Pull = easeOutCubic(clamp01((frame - 225) / 15));

  let camX = lerp(-0.22, 0.06, beat1Push);
  let camY = lerp(0.18, -0.04, beat1Push);
  let camZ = lerp(STAGE_3D.baseCamZ + 0.55, STAGE_3D.baseCamZ - 0.18, beat1Push);
  let lookX = lerp(-0.08, 0.0, beat1Push);
  let lookY = lerp(-0.18, -0.10, beat1Push);
  let rollZ = lerp(-0.032, 0.008, beat1Push);
  let fov: number = STAGE_3D.cameraFov;

  if (frame >= 86) {
    // Push smoothly into the rising Insights glass card.
    camX = lerp(camX, 0.18, beat2Push);
    camY = lerp(camY, 0.28, beat2Push);
    camZ = lerp(camZ, 7.65, beat2Push);
    lookX = lerp(lookX, 0.05, beat2Push);
    lookY = lerp(lookY, 0.16, beat2Push);
    rollZ = lerp(rollZ, -0.025, beat2Push);
    fov = lerp(fov, 36.5, beat2Push);
  }
  if (frame >= 160) {
    // Crisp tilted 3D whip-pan to search bar & flipping locked cards.
    const whipOffset = Math.sin(clamp01((frame - 160) / 14) * Math.PI) * 1.15;
    camX = lerp(camX, -0.08, whipT) + whipOffset;
    camY = lerp(camY, -0.08, whipT);
    camZ = lerp(camZ, STAGE_3D.baseCamZ - 0.08, whipT);
    lookX = lerp(lookX, 0.0, whipT);
    lookY = lerp(lookY, -0.22, whipT);
    rollZ = lerp(rollZ, 0.0, whipT) - whipEnv * 0.12;
    fov = lerp(fov, 38.5, whipT) + whipEnv * 5.0;
  }
  if (frame >= 172) {
    // Slow mournful subtle drift closer during disappointment beat.
    camZ = lerp(camZ, 8.35, beat3Drift);
    lookY = lerp(lookY, -0.32, beat3Drift);
  }
  if (frame >= 225) {
    // Dynamic pull-back to frame the gathering metallic/amber particle sphere.
    camX = lerp(camX, 0.0, beat4Pull);
    camY = lerp(camY, 0.08, beat4Pull);
    camZ = lerp(camZ, 7.45, beat4Pull);
    lookX = lerp(lookX, 0.0, beat4Pull);
    lookY = lerp(lookY, 0.05, beat4Pull);
    rollZ = lerp(rollZ, 0.04, beat4Pull);
    fov = lerp(fov, 39.0, beat4Pull);
  }

  // --- Beat 1: PromptBox slide-up + Penguin drop & spring dip ---
  const promptEnter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: {damping: 16, stiffness: 185, mass: 0.95},
  });
  // Beat 1 penguin lands cleanly on PromptBox top rim around frame 30.
  const dropFrame = 18;
  const landFrame = 28;
  const impactSpring =
    frame >= landFrame
      ? spring({
          frame: frame - landFrame,
          fps,
          config: {damping: 9, stiffness: 260, mass: 0.8},
        })
      : 0;
  // Exact downward spring dip when penguin hits the prompt bar!
  const impactDip =
    frame >= landFrame && frame < HOOK_BEATS.beat2Start
      ? Math.sin(clamp01((frame - landFrame) / 16) * Math.PI * 2.2) *
        Math.exp(-(frame - landFrame) * 0.19) *
        0.13
      : 0;

  // Beat 1->2 transition: PromptBox drops away cleanly while Insights rises.
  const b1Exit = easeInOutCubic(clamp01((frame - 86) / 12));
  // Beat 2->3 transition: SearchBar rises back cleanly into safe bottom spot.
  const b3BarEnter = spring({
    frame: Math.max(0, frame - 166),
    fps,
    config: {damping: 15, stiffness: 210, mass: 0.9},
  });

  const isSearchMode = frame >= 162;
  const promptVisible =
    frame < 98 || (frame >= 162 && uiImplode > 0.05);

  // Typed string per mode.
  const b1FullText = 'Make my anime short';
  const b1Chars = Math.floor(
    clamp01((frame - 16) / 48) * b1FullText.length,
  );
  const b3FullText = 'how to make AI anime';
  const b3Chars = Math.floor(
    clamp01((frame - 170) / 34) * b3FullText.length,
  );
  const typedText = isSearchMode
    ? b3FullText.slice(0, b3Chars)
    : b1FullText.slice(0, b1Chars);
  const caretOn = Math.floor(frame / 8) % 2 === 0;
  const sendPulse = !isSearchMode && frame > 66 ? 0.5 + 0.5 * Math.sin(frame * 0.45) : 0;

  const promptY = isSearchMode
    ? lerp(-3.1, STAGE_3D.promptBaseY, b3BarEnter)
    : lerp(-3.2, STAGE_3D.promptBaseY, promptEnter) - impactDip - b1Exit * 2.6;
  const promptRotX = isSearchMode
    ? lerp(0.28, -0.06, b3BarEnter)
    : lerp(0.26, -0.08, promptEnter) + impactDip * 0.6;
  const promptRotY = isSearchMode
    ? lerp(-0.22, 0.05, b3BarEnter)
    : lerp(0.14, 0.04, beat1Push);

  // --- Beat 1: Stills Wall ---
  const wallOpacity = 1 - easeInOutCubic(clamp01((frame - 84) / 14));
  const wallVisible = frame < 100;

  // --- Beat 2: Rising 3D Glass Insights Card + Thick Glowing Spline Curve ---
  const insightsVisible = frame >= 85 && frame < 174;
  const insightsEnter = spring({
    frame: Math.max(0, frame - 87),
    fps,
    config: {damping: 14, stiffness: 155, mass: 1.0},
  });
  const insightsExit = easeInOutCubic(clamp01((frame - 160) / 12));
  const insightsProgress = clamp01((frame - 94) / 56);
  const insightsY =
    lerp(-3.6, -0.10, insightsEnter) - insightsExit * 3.8;
  const insightsTiltX = lerp(0.32, -0.08, insightsEnter);
  const insightsTiltY = lerp(0.26, -0.14, beat2Push) - insightsExit * 0.65;
  const insightsCurveDraw = easeInOutCubic(clamp01(insightsProgress));
  const curveTipLocal = insightsCurve.getPointAt(
    Math.max(0.001, Math.min(0.999, insightsCurveDraw)),
  );
  // Compute approximate world position of the curve tip so penguin rides it cleanly!
  const cardEuler = new THREE.Euler(insightsTiltX, insightsTiltY, 0);
  const curveTipWorld = curveTipLocal
    .clone()
    .applyEuler(cardEuler)
    .add(new THREE.Vector3(0, insightsY, 0));

  // --- Beat 3: Tutorial Locked Cards ---
  const tutorialsVisible = frame >= 163 && uiImplode > 0.05;

  // --- Mascot Animation Rig (strictly frame-driven, zero drift) ---
  const blink = blinkAtFrame(frame, [46, 72, 118, 148, 196, 214], 5);

  let mPos: [number, number, number] = [0.68, STAGE_3D.promptTopY, 0.08];
  let mRot: [number, number, number] = [0, -0.18, 0];
  let mScale = 0.72;
  let squashY = 1;
  let stretchXZ = 1;
  let bodyTiltX = 0;
  let bodyTiltZ = 0;
  let bodyYaw = 0;
  let bodyBobY = 0;
  let lFlip: [number, number, number] = [0, 0, 0];
  let rFlip: [number, number, number] = [0, 0, 0];
  let lFootX = 0;
  let rFootX = 0;
  let beakTiltX = 0;
  let shadowPos: [number, number, number] | null = null;
  let shadowOpacity = 0;
  let shadowScale = 1;

  if (frame < 90) {
    // Beat 1: Drop onto the top edge of PromptBar with squash-and-stretch + blinking.
    const dropT = clamp01((frame - dropFrame) / (landFrame - dropFrame));
    const dropYOffset = frame < dropFrame ? 3.8 : lerp(3.8, 0, dropT * dropT);
    const barRimAtPenguin = promptY + STAGE_3D.promptHeight * 0.5 - 0.02;
    mPos = [0.66, barRimAtPenguin + dropYOffset, 0.06];
    mRot = [0, -0.22, 0];
    mScale = 0.74;

    if (frame < landFrame) {
      // Mid-air anticipation stretch!
      squashY = frame < dropFrame ? 1 : 1.18;
      stretchXZ = frame < dropFrame ? 1 : 0.88;
      lFlip = [0, 0, 0.85];
      rFlip = [0, 0, -0.85];
      shadowOpacity = lerp(0.05, 0.35, dropT);
      shadowScale = lerp(0.45, 0.9, dropT);
    } else {
      // Crisp landing squash-and-stretch ringdown!
      const sinceLand = frame - landFrame;
      const squashWave = Math.sin(sinceLand * 0.72) * Math.exp(-sinceLand * 0.16);
      squashY = 1 - 0.24 * Math.max(0, -squashWave) + 0.18 * (1 - impactSpring) * -1 + squashWave * 0.14;
      squashY = Math.max(0.72, Math.min(1.18, 1 - 0.28 * Math.exp(-sinceLand * 0.22) * Math.cos(sinceLand * 0.65)));
      stretchXZ = 1 / Math.sqrt(squashY);
      // Friendly wave & idle bob after landing.
      const wave = Math.sin(sinceLand * 0.24);
      bodyBobY = Math.abs(Math.sin(sinceLand * 0.14)) * 0.03;
      bodyTiltZ = Math.sin(sinceLand * 0.12) * 0.07;
      bodyYaw = Math.sin(sinceLand * 0.08) * 0.18;
      lFlip = [0, 0, 0.48 + wave * 0.42];
      rFlip = [0, 0, -0.18 - wave * 0.15];
      beakTiltX = Math.max(0, Math.sin(sinceLand * 0.18)) * 0.09;
      shadowOpacity = 0.62;
      shadowScale = 1.05 * stretchXZ;
    }
    shadowPos = [mPos[0], barRimAtPenguin + 0.015, mPos[2]];
  } else if (frame < 166) {
    // Beat 2: Penguin rides joyfully up the glowing spline curve waving both flippers!
    const localB2 = frame - 90;
    const excitedWave = Math.sin(localB2 * 0.55);
    mPos = [
      curveTipWorld.x - 0.06,
      curveTipWorld.y + 0.08,
      curveTipWorld.z + 0.10,
    ];
    mRot = [0.05, -0.25 + Math.sin(localB2 * 0.09) * 0.22, -0.14 + Math.sin(localB2 * 0.22) * 0.08];
    mScale = 0.58 * easeOutBack(clamp01(localB2 / 10));
    squashY = 1 + Math.sin(localB2 * 0.36) * 0.06;
    stretchXZ = 1 / Math.sqrt(squashY);
    bodyTiltX = -0.10;
    bodyTiltZ = Math.sin(localB2 * 0.28) * 0.12;
    lFlip = [0.22, 0, 1.15 + excitedWave * 0.48];
    rFlip = [0.22, 0, -1.15 + excitedWave * 0.48];
    lFootX = 0.24 + excitedWave * 0.18;
    rFootX = 0.24 - excitedWave * 0.18;
    beakTiltX = 0.12;
    shadowPos = null;
  } else {
    // Beat 3: Penguin slumps forward over the search bar, flippers drooping, disappointed.
    const localB3 = frame - 166;
    const slumpP = easeInOutCubic(clamp01((localB3 - 10) / 18));
    const sighBreath = Math.sin(localB3 * 0.12) * 0.025;
    const barRimY = promptY + STAGE_3D.promptHeight * 0.5 - 0.02;
    mPos = [0.64, barRimY, 0.08];
    mRot = [0, -0.18, 0];
    mScale = 0.72 * uiImplode;
    squashY = lerp(1.0, 0.88, slumpP) + sighBreath * 0.5;
    stretchXZ = lerp(1.0, 1.07, slumpP);
    bodyTiltX = lerp(0.06, 0.50, slumpP) + sighBreath;
    bodyTiltZ = lerp(0.0, -0.08, slumpP);
    bodyYaw = lerp(0.0, -0.16, slumpP);
    bodyBobY = lerp(0, -0.05, slumpP);
    // Flippers droop sadly forward and inward.
    lFlip = [lerp(0.1, 0.62, slumpP), 0, lerp(0.2, -0.22, slumpP)];
    rFlip = [lerp(0.1, 0.62, slumpP), 0, lerp(-0.2, 0.22, slumpP)];
    beakTiltX = lerp(0, -0.06, slumpP);
    shadowPos = [mPos[0], barRimY + 0.015, mPos[2]];
    shadowOpacity = 0.64 * uiImplode;
    shadowScale = 1.12;
  }

  return (
    <>
      <color attach="background" args={[HOOK_COLORS.bgMatte]} />
      <fog attach="fog" args={[HOOK_COLORS.fog, 8.8, 19.5]} />

      <DeterministicCameraRig
        pos={[camX, camY, camZ]}
        lookAt={[lookX, lookY, 0]}
        rollZ={rollZ}
        fov={fov}
      />

      {/* Crisp 3-point clay studio lighting (1024px shadows max for fast swangle render) */}
      <ambientLight intensity={0.46} color="#E6ECFA" />
      <hemisphereLight args={['#DDE7FF', '#241C16', 0.58]} />
      <directionalLight
        position={[4.2, 6.2, 5.5]}
        intensity={1.75}
        color="#FFF8EE"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0005}
      />
      {/* Warm amber rim light separating clay charcoal silhouette from #121212 bg */}
      <directionalLight position={[-4.5, 2.8, -3.5]} intensity={1.15} color={HOOK_COLORS.amber} />
      {/* Cool blue fill rim for modern glass card edge highlights */}
      <directionalLight position={[3.8, 1.2, -3.0]} intensity={0.85} color={HOOK_COLORS.cyanGlow} />

      {/* Subtle studio atmosphere backdrop (never dead flat black void) */}
      <StudioBackdrop beatIndex={beatIndex} frame={frame} />

      {/* Beat 1: Full-bleed tilted 3D wall of 12 stills (or styled placeholders) */}
      <StillsWall frame={frame} opacity={wallOpacity} visible={wallVisible} />

      {/* Beat 2: Rising dark 3D glass Insights card + thick glowing 3D spline curve */}
      <InsightsCard
        progress={insightsProgress}
        enterY={insightsY}
        tiltX={insightsTiltX}
        tiltY={insightsTiltY}
        visible={insightsVisible}
        curvePoints={insightsCurve}
      />

      {/* Beat 3: Flipping locked tutorial cards */}
      <TutorialLockCards
        frame={frame}
        startFrame={HOOK_BEATS.beat3Start}
        visible={tutorialsVisible}
        scale={uiImplode}
      />

      {/* Speed streaks during Beat 2 -> Beat 3 whip-pan */}
      <WhipStreaks intensity={whipEnv} />

      {/* Beat 1 PromptBar / Beat 3 SearchBar */}
      <PromptBox
        mode={isSearchMode ? 'search' : 'prompt'}
        typedText={typedText}
        caretOn={caretOn}
        position={[0, promptY, 0]}
        rotation={[promptRotX, promptRotY, 0]}
        scale={isSearchMode ? uiImplode : 1}
        visible={promptVisible}
        sendPulse={sendPulse}
      />

      {/* Original Blender-exported Matte Clay Penguin mascot */}
      <Mascot
        position={mPos}
        rotation={mRot}
        scale={mScale}
        squashY={squashY}
        stretchXZ={stretchXZ}
        bodyTiltX={bodyTiltX}
        bodyTiltZ={bodyTiltZ}
        bodyYaw={bodyYaw}
        bodyBobY={bodyBobY}
        leftFlipperRot={lFlip}
        rightFlipperRot={rFlip}
        leftFootRotX={lFootX}
        rightFootRotX={rFootX}
        beakTiltX={beakTiltX}
        blink={blink}
        shadowWorldPos={shadowPos}
        shadowOpacity={shadowOpacity}
        shadowScale={shadowScale}
        visible={frame >= dropFrame && uiImplode > 0.04}
      />

      {/* Beat 2 confetti streaks + Beat 4 1,600-particle burst-to-sphere morph */}
      <Particles frame={frame} />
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
      {/* Full-bleed deterministic 3D Three.js canvas */}
      <ThreeCanvas
        width={width}
        height={height}
        shadows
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

      {/* Top safe margin (0-120px empty), centered @rishika_ai_studio pill at y=135 */}
      <HookBrandPill frame={frame} fps={fps} />

      {/* Centered single-line caption at y=275 with Figtree 62px bold & blue Figma selection boxes */}
      <Caption fontFamily={fontFamily} />

      {/* Bottom 380px Instagram UI dead zone (y 1540-1920) intentionally kept completely empty */}
    </AbsoluteFill>
  );
};
