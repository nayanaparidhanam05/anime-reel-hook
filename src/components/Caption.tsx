import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import wordsData from '../words.json';
import {HOOK_COLORS, HOOK_SAFE_ZONE} from '../hookTheme';

interface WordEntry {
  text: string;
  start: number;
  end: number;
  anchor?: boolean;
}

interface SegmentEntry {
  id: string;
  start: number;
  end: number;
  words: WordEntry[];
}

interface WordsManifest {
  fps: number;
  durationSec: number;
  durationInFrames: number;
  segments: SegmentEntry[];
}

const manifest = wordsData as WordsManifest;

function getSegmentAtTime(nowSec: number): SegmentEntry {
  for (const seg of manifest.segments) {
    if (nowSec >= seg.start && nowSec < seg.end) {
      return seg;
    }
  }
  return manifest.segments[manifest.segments.length - 1];
}

const FigmaSelectionBox: React.FC<{
  children: React.ReactNode;
  progress: number;
}> = ({children, progress}) => {
  const scale = interpolate(progress, [0, 1], [0.88, 1.0]);
  const handleScale = interpolate(progress, [0, 1], [0, 1]);
  const opacity = interpolate(progress, [0, 0.25], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const cornerStyle: React.CSSProperties = {
    position: 'absolute',
    width: 8,
    height: 8,
    backgroundColor: HOOK_COLORS.white,
    border: `1.5px solid ${HOOK_COLORS.figmaBlue}`,
    boxSizing: 'border-box',
    transform: `scale(${handleScale.toFixed(3)})`,
    transformOrigin: 'center center',
  };

  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        padding: '2px 14px 5px',
        margin: '0 4px',
        border: `2px solid ${HOOK_COLORS.figmaBlue}`,
        borderRadius: 2,
        backgroundColor: 'rgba(37, 99, 235, 0.16)',
        color: HOOK_COLORS.white,
        fontWeight: 800,
        lineHeight: 1.04,
        opacity,
        transform: `scale(${scale.toFixed(3)})`,
        transformOrigin: 'center center',
      }}
    >
      {children}
      <span style={{...cornerStyle, top: -5, left: -5}} />
      <span style={{...cornerStyle, top: -5, right: -5}} />
      <span style={{...cornerStyle, bottom: -5, left: -5}} />
      <span style={{...cornerStyle, bottom: -5, right: -5}} />
    </span>
  );
};

interface CaptionProps {
  fontFamily: string;
}

/**
 * Top-to-transparent dark vignette gradient behind brand pill & caption (y=0..460px)
 * so 3D cards and mascot never fight caption legibility.
 */
export const TopVignette: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: HOOK_SAFE_ZONE.vignetteHeight,
      background:
        'linear-gradient(to bottom, rgba(13, 13, 15, 0.94) 0%, rgba(13, 13, 15, 0.78) 46%, rgba(13, 13, 15, 0.36) 76%, rgba(13, 13, 15, 0) 100%)',
      pointerEvents: 'none',
      zIndex: 30,
    }}
  />
);

/**
 * Strictly centered 1-3 word chunk caption at y=274.
 * ZERO invisible trailing words reserving blank horizontal width.
 */
export const Caption: React.FC<CaptionProps> = ({fontFamily}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nowSec = frame / fps;
  const segment = getSegmentAtTime(nowSec);

  const segStartFrame = Math.round(segment.start * fps);
  const segLocalFrame = frame - segStartFrame;
  const lineSlideY = interpolate(segLocalFrame, [0, 5], [10, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lineFade = interpolate(segLocalFrame, [0, 4], [0.2, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Render ONLY words that have started (plus always word 0 so chunks enter centered cleanly).
  const visibleWords = segment.words.filter((w, idx) => idx === 0 || nowSec >= w.start);
  const activeIdx = visibleWords.length - 1;

  return (
    <div
      style={{
        position: 'absolute',
        top: HOOK_SAFE_ZONE.captionCenterY,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center',
        transform: `translateY(calc(-50% + ${lineSlideY.toFixed(2)}px))`,
        opacity: lineFade,
        pointerEvents: 'none',
        zIndex: 42,
        paddingLeft: HOOK_SAFE_ZONE.captionSideMargin,
        paddingRight: HOOK_SAFE_ZONE.captionSideMargin,
      }}
    >
      <div
        style={{
          fontFamily,
          fontSize: 66,
          lineHeight: 1.08,
          letterSpacing: '-0.025em',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          textShadow: '0 6px 24px rgba(0, 0, 0, 0.55)',
        }}
      >
        {visibleWords.map((word, idx) => {
          const wordStartFrame = Math.round(word.start * fps);
          const isActive = idx === activeIdx;
          const isAnchor = Boolean(word.anchor);

          const popIn = interpolate(frame - wordStartFrame, [0, 4], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const yOffset = isActive ? (1 - popIn) * 6 : 0;

          if (isAnchor) {
            const boxProgress = spring({
              frame: Math.max(0, frame - wordStartFrame),
              fps,
              config: {damping: 13, stiffness: 280, mass: 0.85},
            });
            return (
              <span
                key={`${segment.id}-${idx}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  transform: `translateY(${yOffset.toFixed(2)}px)`,
                }}
              >
                <FigmaSelectionBox progress={boxProgress}>
                  {word.text}
                </FigmaSelectionBox>
              </span>
            );
          }

          return (
            <span
              key={`${segment.id}-${idx}`}
              style={{
                display: 'inline-block',
                fontWeight: isActive ? 800 : 700,
                color: isActive ? HOOK_COLORS.white : HOOK_COLORS.mutedWord,
                opacity: isActive ? 1 : 0.82,
                transform: `translateY(${yOffset.toFixed(2)}px)`,
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
