import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, SAFE_ZONE, STUDIO_HANDLE} from '../theme';
import {
  frameToSec,
  getBeatAtTime,
  PROMPT_BAR_ENTER_SEC,
  secToFrame,
} from '../timeline';

interface PromptBarProps {
  fontFamily: string;
}

/**
 * Persistent lifted 3D Prompt Bar (x 69-1012, y 1245-1525, height 280px).
 * Positioned strictly above Instagram's bottom 380px dead zone (1540-1920).
 * No backdrop-filter or heavy full-screen drop-shadow.
 */
export const PromptBar: React.FC<PromptBarProps> = ({fontFamily}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nowSec = frameToSec(frame);
  const beat = getBeatAtTime(nowSec);

  const enterFrame = secToFrame(PROMPT_BAR_ENTER_SEC);
  const enterProgress = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: {damping: 18, stiffness: 170, mass: 1},
  });

  // Slide smoothly up from just inside the bar zone at 0.35s without black blink.
  const barVisible = nowSec >= PROMPT_BAR_ENTER_SEC ? 1 : 0;
  const slideY =
    barVisible === 0 ? 310 : interpolate(enterProgress, [0, 1], [310, 0]);
  const barOpacity =
    barVisible === 0 ? 0 : interpolate(enterProgress, [0, 0.25], [0, 1], {extrapolateRight: 'clamp'});

  // Compute displayed prompt text from timeline beat state.
  let displayText = '';
  let showCaret = false;
  let isPlaceholder = false;

  const {prompt} = beat;
  if (prompt.mode === 'static') {
    displayText = prompt.text;
  } else if (prompt.mode === 'typing') {
    const start = beat.startSec + (prompt.delaySec ?? 0);
    const dur = Math.max(0.15, prompt.typeDurationSec ?? 0.6);
    const progress = Math.max(0, Math.min(1, (nowSec - start) / dur));
    const charCount = Math.floor(progress * prompt.text.length);
    displayText = prompt.text.slice(0, charCount);
    showCaret = true;
  } else if (prompt.mode === 'blink') {
    displayText = 'Add a comment...';
    isPlaceholder = true;
    showCaret = true;
  } else if (prompt.mode === 'empty' || prompt.mode === 'clear') {
    displayText = 'Type a command...';
    isPlaceholder = true;
    showCaret = false;
  }

  // Deterministic caret blink (~2 Hz).
  const caretOn = Math.floor(frame / 10) % 2 === 0;

  // Send button pulse when active (e.g., ANIME beat).
  const sendScale = prompt.sendActive
    ? 0.94 + Math.sin(frame * 0.45) * 0.04
    : 1.0;

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE_ZONE.promptBarLeft,
        top: SAFE_ZONE.promptBarTop,
        width: SAFE_ZONE.promptBarWidth,
        height: SAFE_ZONE.promptBarHeight,
        opacity: barOpacity,
        transform: `translateY(${slideY.toFixed(2)}px) perspective(1200px) rotateX(5deg)`,
        transformOrigin: 'center bottom',
        zIndex: 30,
      }}
    >
      {/* Top 1px specular rim */}
      <div
        style={{
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          borderRadius: 32,
          background:
            'linear-gradient(180deg, #343530 0%, #2e2f2b 45%, #262723 100%)',
          border: `1px solid ${COLORS.promptBorder}`,
          borderTop: `1px solid ${COLORS.promptRimTop}`,
          padding: '28px 34px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Top row: studio label + subtle mode tag */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              fontFamily,
              fontWeight: 600,
              fontSize: 22,
              color: 'rgba(248, 250, 252, 0.56)',
              letterSpacing: '-0.01em',
            }}
          >
            {STUDIO_HANDLE}
          </span>
          <span
            style={{
              fontFamily,
              fontWeight: 700,
              fontSize: 16,
              letterSpacing: '0.08em',
              color: 'rgba(242, 159, 36, 0.85)',
              textTransform: 'uppercase',
            }}
          >
            PROMPT
          </span>
        </div>

        {/* Center row: large live-typed command text */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            minHeight: 74,
            overflow: 'hidden',
          }}
        >
          <span
            style={{
              fontFamily,
              fontWeight: isPlaceholder ? 500 : 700,
              fontSize: 48,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
              color: isPlaceholder ? 'rgba(255,255,255,0.28)' : COLORS.textPrimary,
              whiteSpace: 'nowrap',
            }}
          >
            {displayText}
          </span>
          {showCaret && (
            <span
              style={{
                display: 'inline-block',
                width: 4,
                height: 46,
                marginLeft: 6,
                borderRadius: 2,
                backgroundColor: COLORS.amber,
                opacity: caretOn ? 1 : 0.15,
              }}
            />
          )}
        </div>

        {/* Bottom row: + button left, amber send arrow right */}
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
              gap: 14,
            }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily,
                fontSize: 32,
                fontWeight: 500,
                color: COLORS.textOffWhite,
                lineHeight: 1,
              }}
            >
              +
            </div>
            <div
              style={{
                padding: '10px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.10)',
                fontFamily,
                fontSize: 20,
                fontWeight: 600,
                color: 'rgba(255,255,255,0.62)',
              }}
            >
              Anime Engine
            </div>
          </div>

          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 18,
              backgroundColor: COLORS.amber,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${sendScale.toFixed(3)})`,
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 19V5M12 5L6 11M12 5L18 11"
                stroke="#161614"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
