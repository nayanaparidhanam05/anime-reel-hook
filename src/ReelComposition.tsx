import React from 'react';
import {AbsoluteFill} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Figtree';
import {COLORS} from './theme';
import {BrandPill} from './components/BrandPill';
import {CaptionBar} from './components/CaptionBar';
import {StageShell} from './components/StageShell';
import {PlaceholderMascotRow} from './components/PlaceholderPenguin';
import {PromptBar} from './components/PromptBar';

const {fontFamily} = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});

export const ReelComposition: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.void,
        overflow: 'hidden',
        fontFamily,
      }}
    >
      {/* Top Studio Brand Pill (y = 135, auto-hides on 22.00-25.82s) */}
      <BrandPill fontFamily={fontFamily} />

      {/* Centered Upper-Third Caption Bar (y = 285) + Blue Figma Selection Boxes */}
      <CaptionBar fontFamily={fontFamily} />

      {/* Main Stage (x 99-983, y 430-1185, 884x755) */}
      <StageShell fontFamily={fontFamily} />

      {/* Persistent Lifted 3D Prompt Bar (x 69-1012, y 1245-1525, 280px tall) */}
      <PromptBar fontFamily={fontFamily} />

      {/* Placeholder Clay Penguin Row (feet cleanly at y = 1240 on top of prompt bar rim) */}
      <PlaceholderMascotRow />

      {/* Bottom 380px Instagram UI dead zone (y 1540-1920) intentionally left completely empty */}
    </AbsoluteFill>
  );
};
