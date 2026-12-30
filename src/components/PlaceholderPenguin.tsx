import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {COLORS, SAFE_ZONE} from '../theme';
import {frameToSec, PROMPT_BAR_ENTER_SEC} from '../timeline';

interface PenguinSpriteProps {
  x: number;
  size: number;
  phaseOffset?: number;
  flipX?: boolean;
  hopHeight?: number;
}

/**
 * Clean matte-clay silhouette placeholder penguin (Phase 2 Core Shell).
 * Replaced in Phase 5 with Blender 4.5 LTS Eevee RGBA PNG sequences (idle/hop/type/carry/cheer).
 */
const PenguinPlaceholder: React.FC<PenguinSpriteProps> = ({
  x,
  size,
  phaseOffset = 0,
  flipX = false,
  hopHeight = 0,
}) => {
  const frame = useCurrentFrame();
  const breath = Math.sin((frame + phaseOffset) * 0.14);
  const scaleY = 1 + breath * 0.025;
  const scaleX = 1 - breath * 0.018;
  const bob = Math.max(0, Math.sin((frame + phaseOffset) * 0.22)) * hopHeight;
  const blink = (frame + phaseOffset * 3) % 86 > 81;

  // Altitude-scaled radial-gradient contact shadow.
  const shadowScale = interpolate(bob, [0, 36], [1, 0.55], {
    extrapolateRight: 'clamp',
  });
  const shadowOpacity = interpolate(bob, [0, 36], [0.55, 0.18], {
    extrapolateRight: 'clamp',
  });

  const width = size;
  const height = size * 1.04;

  return (
    <div
      style={{
        position: 'absolute',
        left: x - width / 2,
        top: SAFE_ZONE.mascotFeetY - height,
        width,
        height: height + 10,
        pointerEvents: 'none',
      }}
    >
      {/* Altitude-scaled contact shadow resting directly on prompt bar rim */}
      <div
        style={{
          position: 'absolute',
          left: width * 0.14,
          bottom: 4,
          width: width * 0.72,
          height: Math.max(10, size * 0.14),
          background:
            'radial-gradient(ellipse at center, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.28) 55%, rgba(0,0,0,0) 76%)',
          transform: `scaleX(${shadowScale.toFixed(3)})`,
          opacity: shadowOpacity,
        }}
      />

      {/* Clay-styled placeholder SVG body */}
      <svg
        width={width}
        height={height}
        viewBox="0 0 120 125"
        style={{
          position: 'absolute',
          left: 0,
          bottom: 6 + bob,
          transform: `scaleX(${(flipX ? -scaleX : scaleX).toFixed(3)}) scaleY(${scaleY.toFixed(3)})`,
          transformOrigin: '50% 96%',
        }}
      >
        <defs>
          <radialGradient id={`clayBody-${phaseOffset}`} cx="38%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#565A62" />
            <stop offset="55%" stopColor={COLORS.penguinBody} />
            <stop offset="100%" stopColor="#23252A" />
          </radialGradient>
        </defs>

        {/* Orange stubby feet resting on y=120 */}
        <ellipse cx="44" cy="115" rx="14" ry="7" fill={COLORS.amber} />
        <ellipse cx="76" cy="115" rx="14" ry="7" fill={COLORS.amber} />

        {/* Flippers */}
        <ellipse
          cx="18"
          cy="74"
          rx="11"
          ry="24"
          transform="rotate(24 18 74)"
          fill="#2D3035"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.5"
        />
        <ellipse
          cx="102"
          cy="74"
          rx="11"
          ry="24"
          transform="rotate(-24 102 74)"
          fill="#2D3035"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.5"
        />

        {/* Chunky rounded egg body with cool-white upper rim */}
        <path
          d="M60 12 C88 12, 102 42, 102 76 C102 104, 86 116, 60 116 C34 116, 18 104, 18 76 C18 42, 32 12, 60 12 Z"
          fill={`url(#clayBody-${phaseOffset})`}
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
        />

        {/* Cream heart-shaped face mask + rounded belly */}
        <path
          d="M60 40 C69 27, 86 30, 86 48 C86 60, 79 65, 84 79 C89 95, 76 108, 60 108 C44 108, 31 95, 36 79 C41 65, 34 60, 34 48 C34 30, 51 27, 60 40 Z"
          fill={COLORS.penguinBelly}
        />

        {/* Glossy bead eyes */}
        {blink ? (
          <>
            <path
              d="M42 48 Q47 45 52 48"
              stroke={COLORS.penguinEye}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M68 48 Q73 45 78 48"
              stroke={COLORS.penguinEye}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
          </>
        ) : (
          <>
            <circle cx="47" cy="48" r="5.2" fill={COLORS.penguinEye} />
            <circle cx="45.2" cy="46.2" r="1.7" fill="#FFFFFF" />
            <circle cx="73" cy="48" r="5.2" fill={COLORS.penguinEye} />
            <circle cx="71.2" cy="46.2" r="1.7" fill="#FFFFFF" />
          </>
        )}

        {/* Rounded warm-orange beak */}
        <path
          d="M52 56 Q60 52 68 56 Q64 66 60 66 Q56 66 52 56 Z"
          fill={COLORS.amber}
        />
      </svg>
    </div>
  );
};

/**
 * Placeholder mascot row along the top rim of the persistent prompt bar (feet at y = 1240).
 */
export const PlaceholderMascotRow: React.FC = () => {
  const frame = useCurrentFrame();
  const nowSec = frameToSec(frame);

  // Sync entrance with prompt bar sliding up at 0.35s.
  const opacity = interpolate(nowSec, [PROMPT_BAR_ENTER_SEC, PROMPT_BAR_ENTER_SEC + 0.25], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  if (opacity <= 0.01) {
    return null;
  }

  return (
    <div style={{position: 'absolute', inset: 0, opacity, zIndex: 32, pointerEvents: 'none'}}>
      {/* Hero center-left clay penguin placeholder */}
      <PenguinPlaceholder x={210} size={86} phaseOffset={0} hopHeight={4} />
      {/* Secondary helper penguin */}
      <PenguinPlaceholder x={876} size={66} phaseOffset={19} flipX hopHeight={3} />
    </div>
  );
};
