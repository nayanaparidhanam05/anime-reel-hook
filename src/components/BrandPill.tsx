import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, SAFE_ZONE, STUDIO_HANDLE} from '../theme';
import {secToFrame} from '../timeline';

interface BrandPillProps {
  fontFamily: string;
}

/**
 * Centered top studio pill at y = 135.
 * Auto-hides smoothly on 22.00-25.82s (Profile/Comment CTA beats).
 */
export const BrandPill: React.FC<BrandPillProps> = ({fontFamily}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: {damping: 16, stiffness: 200, mass: 0.9},
  });

  const hideStart = secToFrame(21.85);
  const hideEnd = secToFrame(22.15);
  const hideProgress = interpolate(frame, [hideStart, hideEnd], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const opacity = Math.max(0, Math.min(1, enter * (1 - hideProgress)));
  const translateY = (1 - enter) * -14 - hideProgress * 22;

  return (
    <div
      style={{
        position: 'absolute',
        top: SAFE_ZONE.brandPillTop,
        left: 0,
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity,
        transform: `translateY(${translateY.toFixed(2)}px)`,
        zIndex: 40,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 12,
          backgroundColor: COLORS.brandPillBg,
          border: `1px solid ${COLORS.brandPillBorder}`,
          borderRadius: 999,
          padding: '10px 26px',
        }}
      >
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            backgroundColor: COLORS.amber,
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily,
            fontWeight: 700,
            fontSize: 26,
            lineHeight: 1,
            letterSpacing: '-0.01em',
            color: COLORS.textOffWhite,
          }}
        >
          {STUDIO_HANDLE}
        </span>
      </div>
    </div>
  );
};
