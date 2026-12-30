import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FIGMA_BOX_SPRING, SAFE_ZONE} from '../theme';
import {
  CaptionSegment,
  frameToSec,
  getBeatAtTime,
  secToFrame,
} from '../timeline';

interface CaptionBarProps {
  fontFamily: string;
}

interface WordToken {
  text: string;
  isBox: boolean;
  startSec: number;
  endSec: number;
  /** Keep tight spacing after opening quote or before closing quote/punctuation. */
  noSpaceBefore?: boolean;
  noSpaceAfter?: boolean;
}

function tokenizeBeat(
  segments: CaptionSegment[],
  beatStartSec: number,
  beatEndSec: number,
): WordToken[] {
  const expanded: {
    text: string;
    isBox: boolean;
    weight: number;
    noSpaceBefore?: boolean;
    noSpaceAfter?: boolean;
  }[] = [];

  for (const seg of segments) {
    if (seg.isBox) {
      expanded.push({
        text: seg.text,
        isBox: true,
        weight: seg.weight ?? Math.max(1.1, seg.text.split(' ').length * 0.65),
      });
    } else if (seg.text === '"') {
      expanded.push({
        text: '"',
        isBox: false,
        weight: seg.weight ?? 0.25,
        noSpaceAfter: true,
      });
    } else {
      const startsWithQuote = seg.text.startsWith('"');
      const words = seg.text.split(/\s+/).filter(Boolean);
      words.forEach((word, idx) => {
        expanded.push({
          text: word,
          isBox: false,
          weight: seg.weight ?? 1.0,
          noSpaceBefore: idx === 0 && startsWithQuote,
        });
      });
    }
  }

  const totalWeight = expanded.reduce((acc, t) => acc + t.weight, 0) || 1;
  // Spread word highlights across first ~78% of beat so final word stays crisp & legible.
  const activeSpan = Math.max(0.28, (beatEndSec - beatStartSec) * 0.78);

  let cursor = beatStartSec;
  return expanded.map((item) => {
    const dur = (item.weight / totalWeight) * activeSpan;
    const tok: WordToken = {
      text: item.text,
      isBox: item.isBox,
      startSec: cursor,
      endSec: cursor + dur,
      noSpaceBefore: item.noSpaceBefore,
      noSpaceAfter: item.noSpaceAfter,
    };
    cursor += dur;
    return tok;
  });
}

const FigmaSelectionBox: React.FC<{
  children: React.ReactNode;
  progress: number;
  isCurrent: boolean;
}> = ({children, progress, isCurrent}) => {
  const scale = interpolate(progress, [0, 1], [0.84, 1.0]);
  const handleScale = interpolate(progress, [0, 1], [0, 1]);
  const opacity = interpolate(progress, [0, 0.35], [0, 1], {
    extrapolateRight: 'clamp',
  });

  const cornerBase: React.CSSProperties = {
    position: 'absolute',
    width: 8,
    height: 8,
    backgroundColor: COLORS.handleHandle,
    border: `1.5px solid ${COLORS.figmaBlue}`,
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
        border: `2px solid ${COLORS.figmaBlue}`,
        borderRadius: 2,
        opacity,
        transform: `scale(${scale.toFixed(3)})`,
        transformOrigin: 'center center',
        color: isCurrent ? COLORS.textPrimary : '#B5B5B5',
        backgroundColor: 'rgba(37, 99, 235, 0.08)',
        lineHeight: 1.06,
      }}
    >
      {children}
      <span style={{...cornerBase, top: -5, left: -5}} />
      <span style={{...cornerBase, top: -5, right: -5}} />
      <span style={{...cornerBase, bottom: -5, left: -5}} />
      <span style={{...cornerBase, bottom: -5, right: -5}} />
    </span>
  );
};

export const CaptionBar: React.FC<CaptionBarProps> = ({fontFamily}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const nowSec = frameToSec(frame);
  const beat = getBeatAtTime(nowSec);
  const tokens = tokenizeBeat(beat.captionSegments, beat.startSec, beat.endSec);

  // Beat fade-out ONLY when explicitly requested (e.g. Beat 2 fades quietly by 2.8s).
  let lineOpacity = 1;
  if (
    beat.captionFadeStartSec !== undefined &&
    beat.captionFadeEndSec !== undefined
  ) {
    lineOpacity = interpolate(
      nowSec,
      [beat.captionFadeStartSec, beat.captionFadeEndSec],
      [1, 0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      },
    );
  }

  // Subtle line entrance slide without dipping to opacity: 0.
  const beatLocalFrame = frame - secToFrame(beat.startSec);
  const lineSlideY = interpolate(beatLocalFrame, [0, 5], [8, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Determine the currently active word index (last token whose startSec <= nowSec).
  let activeIndex = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (nowSec >= tokens[i].startSec) {
      activeIndex = i;
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: SAFE_ZONE.captionCenterY,
        left: SAFE_ZONE.captionSideMargin,
        right: SAFE_ZONE.captionSideMargin,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        transform: `translateY(calc(-50% + ${lineSlideY.toFixed(2)}px))`,
        opacity: lineOpacity,
        pointerEvents: 'none',
        zIndex: 35,
      }}
    >
      <div
        style={{
          fontFamily,
          fontSize: 62,
          lineHeight: 1.1,
          letterSpacing: '-0.025em',
          whiteSpace: 'nowrap',
          textAlign: 'center',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {tokens.map((tok, i) => {
          const isCurrent = i === activeIndex;
          const isEarlier = i < activeIndex;
          const isVisible = nowSec >= tok.startSec || i === 0;
          const tokStartFrame = secToFrame(tok.startSec);

          const focusIn = interpolate(
            frame - tokStartFrame,
            [0, 4],
            [0, 1],
            {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            },
          );

          const wordOpacity = !isVisible
            ? 0
            : isCurrent
              ? Math.max(0.45, focusIn)
              : isEarlier
                ? 1
                : 0;
          const wordTranslateY = isCurrent ? (1 - focusIn) * 7 : 0;

          const marginLeft =
            i === 0 || tok.noSpaceBefore || tokens[i - 1]?.noSpaceAfter
              ? 0
              : 14;

          if (tok.isBox) {
            const boxProgress = spring({
              frame: Math.max(0, frame - tokStartFrame),
              fps,
              config: FIGMA_BOX_SPRING,
            });
            return (
              <span
                key={`${beat.id}-${i}`}
                style={{
                  marginLeft,
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <FigmaSelectionBox
                  progress={isVisible ? boxProgress : 0}
                  isCurrent={isCurrent}
                >
                  {tok.text}
                </FigmaSelectionBox>
              </span>
            );
          }

          return (
            <span
              key={`${beat.id}-${i}`}
              style={{
                display: 'inline-block',
                marginLeft,
                fontWeight: isCurrent ? 800 : 700,
                color: isCurrent ? COLORS.textPrimary : COLORS.textMuted,
                opacity: wordOpacity,
                transform: `translateY(${wordTranslateY.toFixed(2)}px)`,
              }}
            >
              {tok.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
