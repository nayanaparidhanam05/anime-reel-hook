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
  const scale = interpolate(progress, [0, 1], [0.82, 1.0]);
  const handleScale = interpolate(progress, [0, 1], [0, 1]);
  const opacity = interpolate(progress, [0, 0.3], [0, 1], {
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
        padding: '2px 12px 4px',
        margin: '0 4px',
        border: `2px solid ${HOOK_COLORS.figmaBlue}`,
        borderRadius: 2,
        backgroundColor: 'rgba(37, 99, 235, 0.14)',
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
 * Single centered upper-third caption line at y=275, 62px bold Figtree.
 * Driven strictly by src/words.json and useCurrentFrame().
 * - Unspoken/earlier words: #6b6b6b
 * - Active word: #FFFFFF bold
 * - Anchor words: crisp 2px solid #2563EB Figma selection box + four 8x8px white corners (#FFFFFF text).
 */
export const Caption: React.FC<CaptionProps> = ({fontFamily}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nowSec = frame / fps;
  const segment = getSegmentAtTime(nowSec);

  const segStartFrame = Math.round(segment.start * fps);
  const segLocalFrame = frame - segStartFrame;
  const lineSlideY = interpolate(segLocalFrame, [0, 6], [10, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Determine the currently active word index.
  let activeIndex = 0;
  for (let i = 0; i < segment.words.length; i++) {
    if (nowSec >= segment.words[i].start) {
      activeIndex = i;
    }
  }

  // Fit long single-line sentences cleanly inside 1080px without wrapping.
  const totalChars = segment.words.reduce((sum, w) => sum + w.text.length + (w.anchor ? 2 : 1), 0);
  const fontSize = totalChars > 32 ? 54 : 62;
  const gapPx = totalChars > 32 ? 10 : 14;

  return (
    <div
      style={{
        position: 'absolute',
        top: HOOK_SAFE_ZONE.captionCenterY,
        left: HOOK_SAFE_ZONE.captionSideMargin,
        right: HOOK_SAFE_ZONE.captionSideMargin,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        transform: `translateY(calc(-50% + ${lineSlideY.toFixed(2)}px))`,
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div
        style={{
          fontFamily,
          fontSize,
          lineHeight: 1.08,
          letterSpacing: '-0.025em',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: gapPx,
        }}
      >
        {segment.words.map((word, idx) => {
          const wordStartFrame = Math.round(word.start * fps);
          const hasStarted = nowSec >= word.start;
          const isActive = idx === activeIndex && hasStarted;
          const isAnchor = Boolean(word.anchor);

          const popIn = interpolate(frame - wordStartFrame, [0, 5], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          // Word-by-word reveal: unspoken words stay dimmed/subtle after reveal starts,
          // hidden before their cue so words pop cleanly onto the line one by one.
          const opacity = !hasStarted && idx > 0 ? 0 : Math.max(0.5, popIn);
          const yOffset = isActive ? (1 - popIn) * 8 : 0;

          if (isAnchor) {
            const boxProgress = spring({
              frame: Math.max(0, frame - wordStartFrame),
              fps,
              config: {damping: 12, stiffness: 280, mass: 0.9},
            });
            return (
              <span
                key={`${segment.id}-${idx}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  opacity: hasStarted ? 1 : 0,
                  transform: `translateY(${yOffset.toFixed(2)}px)`,
                }}
              >
                <FigmaSelectionBox progress={hasStarted ? boxProgress : 0}>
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
                fontWeight: 700,
                color: isActive ? HOOK_COLORS.white : HOOK_COLORS.mutedWord,
                opacity,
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
