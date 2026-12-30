import React from 'react';
import {Composition} from 'remotion';
import {HookComposition} from './HookComposition';
import {ReelComposition} from './ReelComposition';
import {HOOK_VIDEO_CONFIG} from './hookTheme';
import {VIDEO_CONFIG} from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Hook"
        component={HookComposition}
        durationInFrames={HOOK_VIDEO_CONFIG.durationInFrames}
        fps={HOOK_VIDEO_CONFIG.fps}
        width={HOOK_VIDEO_CONFIG.width}
        height={HOOK_VIDEO_CONFIG.height}
      />
      <Composition
        id="AnimeWorkflowReel"
        component={ReelComposition}
        durationInFrames={VIDEO_CONFIG.durationInFrames}
        fps={VIDEO_CONFIG.fps}
        width={VIDEO_CONFIG.width}
        height={VIDEO_CONFIG.height}
      />
    </>
  );
};
