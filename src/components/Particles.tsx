import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {HOOK_BEATS, HOOK_COLORS} from '../hookTheme';
import {clamp01, createSeededRng, easeInOutCubic, easeOutCubic, lerp} from '../utils/prng';

const CONFETTI_COUNT = 220;
const BURST_PARTICLE_COUNT = 1600;

interface ParticlesProps {
  frame: number;
}

interface ConfettiSeed {
  startX: number;
  startY: number;
  startZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  delay: number;
  len: number;
  wid: number;
  colorHex: string;
}

interface BurstSeed {
  originX: number;
  originY: number;
  originZ: number;
  burstDirX: number;
  burstDirY: number;
  burstDirZ: number;
  burstSpeed: number;
  sphereX: number;
  sphereY: number;
  sphereZ: number;
  swirlAxis: number;
  swirlPhase: number;
  size: number;
  elong: number;
  colorHex: string;
  spinRate: number;
}

/**
 * 100% deterministic InstancedMesh particle systems (zero Math.random / useFrame):
 *  - Beat 2 (frames 90..165): 220 blue & amber 3D confetti strips streaking toward camera.
 *  - Beat 4 (frames 225..240): 1,600 crisp metallic & amber 3D shards bursting out of the UI
 *    and swirling into a rotating 3D Fibonacci sphere — ending mid-gather on frame 240.
 * Peak active instances on any single frame: 1,600 (strictly under the 1,800 swangle cap).
 */
export const Particles: React.FC<ParticlesProps> = ({frame}) => {
  const confettiRef = useRef<THREE.InstancedMesh>(null);
  const burstRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const confettiSeeds = useMemo<ConfettiSeed[]>(() => {
    const rng = createSeededRng(20261230);
    const palette = [
      HOOK_COLORS.figmaBlue,
      HOOK_COLORS.cyanGlow,
      HOOK_COLORS.amber,
      HOOK_COLORS.amberBright,
      '#FFFFFF',
    ];
    return Array.from({length: CONFETTI_COUNT}, (_, i) => {
      const ang = rng() * Math.PI * 2;
      const rad = 0.2 + rng() * 0.9;
      return {
        startX: Math.cos(ang) * rad * 1.1,
        startY: -0.35 + rng() * 1.1,
        startZ: -0.8 - rng() * 0.6,
        dirX: Math.cos(ang) * (1.2 + rng() * 2.2),
        dirY: Math.sin(ang) * (0.9 + rng() * 1.8) + 0.55,
        dirZ: 3.8 + rng() * 4.6,
        spinX: (rng() - 0.5) * 14,
        spinY: (rng() - 0.5) * 14,
        spinZ: (rng() - 0.5) * 14,
        delay: rng() * 34,
        len: 0.14 + rng() * 0.24,
        wid: 0.032 + rng() * 0.036,
        colorHex: palette[i % palette.length],
      };
    });
  }, []);

  const burstSeeds = useMemo<BurstSeed[]>(() => {
    const rng = createSeededRng(909042);
    const palette = [
      HOOK_COLORS.amber,
      HOOK_COLORS.amberBright,
      HOOK_COLORS.metallicLight,
      HOOK_COLORS.metallicMid,
      '#464C57',
      HOOK_COLORS.figmaBlue,
    ];
    // Golden-angle Fibonacci sphere coordinates for crisp balanced 3D orb gathering.
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    return Array.from({length: BURST_PARTICLE_COUNT}, (_, i) => {
      const t = (i + 0.5) / BURST_PARTICLE_COUNT;
      const yUnit = 1 - 2 * t;
      const rUnit = Math.sqrt(Math.max(0, 1 - yUnit * yUnit));
      const theta = goldenAngle * i;
      const sphereRadius = 1.05 + (rng() - 0.5) * 0.14;

      // Origin distributed across PromptBox + central card silhouette so UI visibly shatters.
      const zone = rng();
      let ox = 0;
      let oy = 0;
      let oz = 0;
      if (zone < 0.35) {
        // Search / Prompt bar band
        ox = (rng() - 0.5) * 2.9;
        oy = -1.28 + (rng() - 0.5) * 0.85;
        oz = (rng() - 0.5) * 0.25;
      } else if (zone < 0.72) {
        // Mid tutorial cards
        ox = (rng() - 0.5) * 2.6;
        oy = 0.25 + (rng() - 0.5) * 1.6;
        oz = -0.5 - rng() * 1.5;
      } else {
        // Mascot core silhouette
        ox = (rng() - 0.5) * 0.75;
        oy = -0.45 + (rng() - 0.5) * 0.9;
        oz = 0.1 + (rng() - 0.5) * 0.45;
      }

      const bLen = Math.hypot(ox, oy, oz) || 1;
      const randSpreadX = (rng() - 0.5) * 1.5;
      const randSpreadY = (rng() - 0.5) * 1.5;
      const randSpreadZ = (rng() - 0.5) * 1.8;

      const cPick = rng();
      const colorHex =
        cPick < 0.34
          ? HOOK_COLORS.amber
          : cPick < 0.48
            ? HOOK_COLORS.amberBright
            : cPick < 0.78
              ? HOOK_COLORS.metallicLight
              : cPick < 0.92
                ? HOOK_COLORS.metallicMid
                : palette[5];

      return {
        originX: ox,
        originY: oy,
        originZ: oz,
        burstDirX: ox / bLen + randSpreadX,
        burstDirY: oy / bLen + randSpreadY,
        burstDirZ: oz / bLen + randSpreadZ,
        burstSpeed: 1.0 + rng() * 1.9,
        sphereX: Math.cos(theta) * rUnit * sphereRadius,
        sphereY: yUnit * sphereRadius + 0.05,
        sphereZ: Math.sin(theta) * rUnit * sphereRadius,
        swirlAxis: (rng() - 0.5) * 0.6,
        swirlPhase: rng() * Math.PI * 2,
        size: 0.032 + rng() * 0.044,
        elong: 0.7 + rng() * 1.6,
        colorHex,
        spinRate: 4 + rng() * 10,
      };
    });
  }, []);

  const showConfetti = frame >= HOOK_BEATS.beat2Start + 4 && frame < HOOK_BEATS.beat3Start + 6;
  const showBurst = frame >= HOOK_BEATS.beat4Start - 1;

  // Initialize instance colors once after refs mount.
  useLayoutEffect(() => {
    const tmp = new THREE.Color();
    if (confettiRef.current) {
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        tmp.set(confettiSeeds[i].colorHex);
        confettiRef.current.setColorAt(i, tmp);
      }
      if (confettiRef.current.instanceColor) {
        confettiRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (burstRef.current) {
      for (let i = 0; i < BURST_PARTICLE_COUNT; i++) {
        tmp.set(burstSeeds[i].colorHex);
        burstRef.current.setColorAt(i, tmp);
      }
      if (burstRef.current.instanceColor) {
        burstRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [confettiSeeds, burstSeeds]);

  // Apply deterministic instance matrices inside useLayoutEffect so BOTH video renders
  // and single-frame `remotion still --frame=120/234` place every particle accurately.
  useLayoutEffect(() => {
    if (confettiRef.current && showConfetti) {
      const localF = frame - (HOOK_BEATS.beat2Start + 6);
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const s = confettiSeeds[i];
        const t = (localF - s.delay) / 36;
        if (t <= 0 || t >= 1.3) {
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          const p = easeOutCubic(Math.min(1, t));
          const px = s.startX + s.dirX * p;
          const py = s.startY + s.dirY * p - 0.55 * t * t;
          const pz = s.startZ + s.dirZ * t;
          const fadeScale = t > 1.0 ? Math.max(0, 1 - (t - 1.0) / 0.3) : Math.min(1, t * 5);
          dummy.position.set(px, py, pz);
          dummy.rotation.set(s.spinX * t, s.spinY * t, s.spinZ * t);
          dummy.scale.set(s.wid * fadeScale, s.len * fadeScale, 0.015 * fadeScale);
        }
        dummy.updateMatrix();
        confettiRef.current.setMatrixAt(i, dummy.matrix);
      }
      confettiRef.current.instanceMatrix.needsUpdate = true;
    }

    if (burstRef.current && showBurst) {
      const localF = Math.max(0, frame - HOOK_BEATS.beat4Start);
      const totalLen = HOOK_BEATS.beat4End - HOOK_BEATS.beat4Start; // 15 frames (7.5s -> 8.0s)
      // End cleanly MID-GATHER (~0.68 convergence at frame 240) so Scene 2 picks up seamlessly.
      const progress = clamp01(localF / totalLen);
      const burstAmt = easeOutCubic(clamp01(localF / 6));
      const gatherAmt = easeInOutCubic(clamp01((localF - 2) / 17.5));
      const sphereSpin = progress * 1.35 + 0.25;
      const cosR = Math.cos(sphereSpin);
      const sinR = Math.sin(sphereSpin);

      for (let i = 0; i < BURST_PARTICLE_COUNT; i++) {
        const s = burstSeeds[i];

        const bx = s.originX + s.burstDirX * burstAmt * s.burstSpeed * 0.95;
        const by = s.originY + s.burstDirY * burstAmt * s.burstSpeed * 0.95;
        const bz = s.originZ + s.burstDirZ * burstAmt * s.burstSpeed * 0.85;

        const sx = s.sphereX * cosR - s.sphereZ * sinR;
        const sz = s.sphereX * sinR + s.sphereZ * cosR;
        const sy = s.sphereY;

        const swirlEnv = Math.sin(clamp01(gatherAmt) * Math.PI);
        const swirlAng = s.swirlPhase + progress * 4.5;
        const swirlRad = 0.55 * swirlEnv;

        const x = lerp(bx, sx, gatherAmt) + Math.cos(swirlAng) * swirlRad;
        const y = lerp(by, sy, gatherAmt) + s.swirlAxis * swirlEnv;
        const z = lerp(bz, sz, gatherAmt) + Math.sin(swirlAng) * swirlRad;

        const scl = s.size * (0.45 + 0.85 * clamp01(localF / 3));
        dummy.position.set(x, y, z);
        dummy.rotation.set(
          s.spinRate * progress,
          s.spinRate * 0.7 * progress + s.swirlPhase,
          s.spinRate * 0.4 * progress,
        );
        dummy.scale.set(scl, scl * s.elong, scl * 0.65);
        dummy.updateMatrix();
        burstRef.current.setMatrixAt(i, dummy.matrix);
      }
      burstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [frame, showConfetti, showBurst, confettiSeeds, burstSeeds, dummy]);

  // Subtle amber core energy sphere emerging as particles gather in Beat 4.
  const coreProgress = showBurst
    ? clamp01((frame - HOOK_BEATS.beat4Start) / (HOOK_BEATS.beat4End - HOOK_BEATS.beat4Start))
    : 0;

  return (
    <group>
      {/* Beat 2 Confetti & Streak Strips */}
      <instancedMesh
        ref={confettiRef}
        args={[undefined, undefined, CONFETTI_COUNT]}
        visible={showConfetti}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.35}
          metalness={0.45}
          emissive="#1A2638"
          emissiveIntensity={0.45}
        />
      </instancedMesh>

      {/* Beat 4 Burst-to-Sphere 1,600 Metallic & Amber Particles */}
      <instancedMesh
        ref={burstRef}
        args={[undefined, undefined, BURST_PARTICLE_COUNT]}
        visible={showBurst}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          roughness={0.28}
          metalness={0.78}
        />
      </instancedMesh>

      {/* Subtle amber core glow inside the gathering particle sphere */}
      {showBurst && coreProgress > 0.05 && (
        <mesh position={[0, 0.05, 0]} scale={[coreProgress * 0.58, coreProgress * 0.58, coreProgress * 0.58]}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshBasicMaterial
            color={HOOK_COLORS.amber}
            transparent
            opacity={0.18 + coreProgress * 0.28}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
};
