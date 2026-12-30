import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {COLORS, SAFE_ZONE} from '../theme';
import {frameToSec, getBeatAtTime, secToFrame} from '../timeline';

interface StageShellProps {
  fontFamily: string;
}

/**
 * Phase 2 Core Shell stage (x 99-983, y 430-1185, 884x755).
 * Displays a crisp dark `CLIP SLOT` frame during 0.00-5.50s and clean
 * tactile dark UI artifact cards for beats 3-23 to verify spacing & timing
 * before building full Phase 3 & Phase 4 visuals.
 */
export const StageShell: React.FC<StageShellProps> = ({fontFamily}) => {
  const frame = useCurrentFrame();
  const nowSec = frameToSec(frame);
  const beat = getBeatAtTime(nowSec);
  const localFrame = frame - secToFrame(beat.startSec);

  const isClipSlot = nowSec < 5.5;
  const enterY = interpolate(localFrame, [0, 6], [10, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Deterministic lightweight waveform bars for cold open bottom edge.
  const bars = Array.from({length: 28}, (_, i) => {
    const wave =
      Math.abs(Math.sin(frame * 0.22 + i * 0.45)) * 0.65 +
      Math.abs(Math.cos(frame * 0.13 + i * 0.9)) * 0.35;
    return 10 + wave * 34;
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE_ZONE.stageLeft,
        top: SAFE_ZONE.stageTop,
        width: SAFE_ZONE.stageWidth,
        height: SAFE_ZONE.stageHeight,
        zIndex: 20,
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          borderRadius: 34,
          backgroundColor: isClipSlot ? '#141518' : COLORS.surfaceDark,
          border: `1px solid ${COLORS.cardBorder}`,
          borderTop: `1px solid ${COLORS.cardBorderTop}`,
          overflow: 'hidden',
          position: 'relative',
          transform: `translateY(${enterY.toFixed(2)}px)`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: isClipSlot ? 0 : '40px 44px',
        }}
      >
        {isClipSlot ? (
          <>
            {/* Subtle corner registration guides inside dark CLIP SLOT */}
            <div
              style={{
                position: 'absolute',
                inset: 28,
                border: '1px dashed rgba(255,255,255,0.12)',
                borderRadius: 22,
                pointerEvents: 'none',
              }}
            />

            {/* Top tag */}
            <div
              style={{
                position: 'absolute',
                top: 44,
                left: 44,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(16,16,16,0.78)',
                border: `1px solid ${COLORS.cardBorder}`,
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: COLORS.amber,
                }}
              />
              <span
                style={{
                  fontFamily,
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: COLORS.textOffWhite,
                }}
              >
                {beat.stageTag}
              </span>
            </div>

            {/* Center CLIP SLOT label */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 18,
                padding: '0 60px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: 88,
                  height: 88,
                  borderRadius: 26,
                  backgroundColor: COLORS.surfaceElevated,
                  border: `1px solid ${COLORS.cardBorderTop}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M8 6.5L18 12L8 17.5V6.5Z"
                    fill={COLORS.amber}
                  />
                </svg>
              </div>
              <div
                style={{
                  fontFamily,
                  fontSize: 54,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  color: COLORS.textPrimary,
                }}
              >
                CLIP SLOT
              </div>
              <div
                style={{
                  fontFamily,
                  fontSize: 22,
                  fontWeight: 500,
                  color: COLORS.textDim,
                }}
              >
                Swap in <span style={{color: COLORS.textOffWhite}}>public/clip.mp4</span> (first 5.50 s, muted)
              </div>
            </div>

            {/* Animated waveform bars along the bottom edge */}
            <div
              style={{
                position: 'absolute',
                left: 44,
                right: 44,
                bottom: 34,
                height: 52,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              {bars.map((h, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: h,
                    borderRadius: 4,
                    backgroundColor:
                      i % 5 === 0
                        ? COLORS.amber
                        : 'rgba(255,255,255,0.22)',
                  }}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            {/* Top meta bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 18px',
                  borderRadius: 999,
                  backgroundColor: COLORS.amberDim,
                  border: `1px solid ${COLORS.amberBorder}`,
                }}
              >
                <span
                  style={{
                    fontFamily,
                    fontSize: 18,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: COLORS.amber,
                  }}
                >
                  {beat.stageTag}
                </span>
              </div>
              <span
                style={{
                  fontFamily,
                  fontSize: 20,
                  fontWeight: 600,
                  color: COLORS.textDim,
                }}
              >
                {beat.startSec.toFixed(2)}s – {beat.endSec.toFixed(2)}s
              </span>
            </div>

            {/* Bold center artifact slot placeholder */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 20,
              }}
            >
              <div
                style={{
                  fontFamily,
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  color: COLORS.textMuted,
                  textTransform: 'uppercase',
                }}
              >
                CORE SHELL · PHASE 2 STAGE
              </div>
              <div
                style={{
                  fontFamily,
                  fontSize: 56,
                  fontWeight: 800,
                  lineHeight: 1.08,
                  letterSpacing: '-0.025em',
                  color: COLORS.textPrimary,
                }}
              >
                {beat.stageTitle}
              </div>
              <div
                style={{
                  fontFamily,
                  fontSize: 26,
                  fontWeight: 500,
                  lineHeight: 1.4,
                  color: COLORS.textDim,
                  maxWidth: 720,
                }}
              >
                {beat.stageSummary}
              </div>
            </div>

            {/* Bottom tactile artifact progress bar */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily,
                  fontSize: 18,
                  fontWeight: 600,
                  color: COLORS.textMuted,
                }}
              >
                <span>BEAT {String(beat.index).padStart(2, '0')} / 23</span>
                <span>FRAME {frame} / 775</span>
              </div>
              <div
                style={{
                  height: 8,
                  width: '100%',
                  borderRadius: 999,
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${((frame / 775) * 100).toFixed(2)}%`,
                    backgroundColor: COLORS.amber,
                    borderRadius: 999,
                  }}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
