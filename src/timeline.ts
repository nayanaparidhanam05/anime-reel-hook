import {VIDEO_CONFIG} from './theme';

export const ANCHOR_PHRASES = [
  'NO STUDIO.',
  'AI se bana hai!',
  'Lakho',
  'Aur tum?',
  'consume',
  'Software.',
  'free tool',
  'workflow',
  'ANIME',
] as const;

export type AnchorPhrase = (typeof ANCHOR_PHRASES)[number];

export interface CaptionSegment {
  text: string;
  /** True ONLY for the 9 reserved Figma blue selection-box anchor phrases. */
  isBox?: boolean;
  /** Exact anchor label when isBox is true. */
  anchorId?: AnchorPhrase;
  /** Optional relative weight for word highlight pacing inside the beat. */
  weight?: number;
}

export type PromptMode = 'hidden' | 'empty' | 'typing' | 'static' | 'blink' | 'clear';

export interface PromptBarState {
  mode: PromptMode;
  text: string;
  /** Optional seconds offset from beat start when typing begins. */
  delaySec?: number;
  /** Optional typing duration in seconds. */
  typeDurationSec?: number;
  /** Highlight amber send arrow as pressed/active. */
  sendActive?: boolean;
}

export interface TimelineBeat {
  id: string;
  index: number;
  startSec: number;
  endSec: number;
  captionSegments: CaptionSegment[];
  /** Optional time (in seconds) by which this caption fades quietly out. */
  captionFadeStartSec?: number;
  captionFadeEndSec?: number;
  /** Hide studio brand pill on Profile/Comment CTA beats (22.00-25.82s). */
  hideBrandPill?: boolean;
  stageTitle: string;
  stageTag: string;
  stageSummary: string;
  prompt: PromptBarState;
}

/**
 * Single centralized timeline source of truth (25.82s / 775 frames @ 30fps).
 * Edit startSec / endSec / captionSegments here to snap to real voiceover later.
 */
export const TIMELINE_BEATS: readonly TimelineBeat[] = [
  {
    id: 'cold-open-hook',
    index: 1,
    startSec: 0.0,
    endSec: 1.5,
    captionSegments: [
      {text: 'NO STUDIO.', isBox: true, anchorId: 'NO STUDIO.', weight: 1.3},
      {text: '100% AI.', weight: 1.0},
    ],
    stageTitle: 'CLIP SLOT',
    stageTag: '01 · COLD OPEN',
    stageSummary: '884×755 cinema frame · public/clip.mp4 muted (scale 1.12) + bottom waveform bars',
    prompt: {mode: 'empty', text: ''},
  },
  {
    id: 'cold-open-chips',
    index: 2,
    startSec: 1.5,
    endSec: 5.5,
    captionSegments: [
      {text: 'Zero drawing.', weight: 1.0},
      {text: 'Pure code.', weight: 1.0},
    ],
    captionFadeStartSec: 2.5,
    captionFadeEndSec: 2.8,
    stageTitle: 'CLIP SLOT',
    stageTag: '02 · LIVE PIPELINE',
    stageSummary: 'SCENE → MOTION → LIGHTING chips · mini-penguins hop at 4.2s · amber burst at 5.2s',
    prompt: {mode: 'typing', text: '/ai-anime', delaySec: 0.15, typeDurationSec: 0.9},
  },
  {
    id: 'studio-sheet-slam',
    index: 3,
    startSec: 5.5,
    endSec: 6.5,
    captionSegments: [{text: 'Koi studio nahi,'}],
    stageTitle: 'STUDIO PRODUCTION SHEET',
    stageTag: '03 · LOCKED',
    stageSummary: 'BUDGET: ₹50L+ · 40 CREW · 6 MONTHS slammed by crimson LOCKED badge',
    prompt: {mode: 'typing', text: '/no-studio', delaySec: 0.0, typeDurationSec: 0.45},
  },
  {
    id: 'studio-grid-pullback',
    index: 4,
    startSec: 6.5,
    endSec: 7.25,
    captionSegments: [{text: 'Koi badi team nahi...'}],
    stageTitle: 'LOCKED ORG-CHART WALL',
    stageTag: '04 · 3×3 GRID',
    stageSummary: 'Camera pulls back to tilted 3×3 grid of locked studio cards',
    prompt: {mode: 'static', text: '/no-studio'},
  },
  {
    id: 'studio-shatter',
    index: 5,
    startSec: 7.25,
    endSec: 8.5,
    captionSegments: [{text: 'Ye poora scene'}],
    stageTitle: 'PARTICLE SHATTER',
    stageTag: '05 · IMPLOSION',
    stageSummary: 'Locked studio wall shatters into dark-and-amber particles sweeping inward',
    prompt: {mode: 'clear', text: ''},
  },
  {
    id: 'fibonacci-sphere',
    index: 6,
    startSec: 8.5,
    endSec: 9.75,
    captionSegments: [{text: 'AI se bana hai!', isBox: true, anchorId: 'AI se bana hai!'}],
    stageTitle: 'AI SPHERE + ORBITING TILES',
    stageTag: '06 · CORE ENGINE',
    stageSummary: 'Dotted Fibonacci sphere + perched penguin + 5 beveled 3D icon tiles',
    prompt: {mode: 'typing', text: '/ai-anime', delaySec: 0.05, typeDurationSec: 0.55},
  },
  {
    id: 'anime-previews',
    index: 7,
    startSec: 9.75,
    endSec: 11.0,
    captionSegments: [{text: 'Log aise animated'}],
    stageTitle: '3 ANIME SHORT CARDS',
    stageTag: '07 · SHOWCASE',
    stageSummary: 'Orbiting tiles expand into 3 vertical anime-short preview cards',
    prompt: {mode: 'static', text: '/ai-anime'},
  },
  {
    id: 'anime-fan-stack',
    index: 8,
    startSec: 11.0,
    endSec: 11.5,
    captionSegments: [{text: 'Videos bana kar'}],
    stageTitle: '3D CARD DECK',
    stageTag: '08 · STACK',
    stageSummary: '3 vertical anime cards fan-stack tightly into a neat 3D deck',
    prompt: {mode: 'static', text: '/ai-anime'},
  },
  {
    id: 'insights-curve',
    index: 9,
    startSec: 11.5,
    endSec: 13.0,
    captionSegments: [
      {text: 'Lakho', isBox: true, anchorId: 'Lakho', weight: 1.2},
      {text: 'kama rahe hain.', weight: 1.0},
    ],
    stageTitle: 'INSIGHTS ANALYTICS',
    stageTag: '09 · GROWTH CURVE',
    stageSummary: 'Rising glowing blue/amber spline (no fake ₹ numbers) + penguin rocket sparks',
    prompt: {mode: 'static', text: '/ai-anime'},
  },
  {
    id: 'seesaw-intro',
    index: 10,
    startSec: 13.0,
    endSec: 13.75,
    captionSegments: [{text: 'Aur tum?', isBox: true, anchorId: 'Aur tum?'}],
    stageTitle: 'SCROLLING VS CREATING',
    stageTag: '10 · SEESAW',
    stageSummary: 'Physical balance beam: Scrolling phone left vs Creating studio right',
    prompt: {mode: 'clear', text: ''},
  },
  {
    id: 'seesaw-tilt-left',
    index: 11,
    startSec: 13.75,
    endSec: 15.0,
    captionSegments: [{text: 'Kab tak baithe-baithe'}],
    stageTitle: 'SCROLLING STACK',
    stageTag: '11 · OVERLOAD',
    stageSummary: 'Left Scrolling tray tilts down as dark vertical feed cards pile on',
    prompt: {mode: 'typing', text: 'scroll...', delaySec: 0.05, typeDurationSec: 0.65},
  },
  {
    id: 'seesaw-consume',
    index: 12,
    startSec: 15.0,
    endSec: 15.5,
    captionSegments: [
      {text: 'Sirf content', weight: 1.0},
      {text: 'consume', isBox: true, anchorId: 'consume', weight: 1.1},
    ],
    stageTitle: 'FEED PILE-UP',
    stageTag: '12 · CONSUME',
    stageSummary: 'Muted feed cards stack rapidly on the left end of the seesaw',
    prompt: {mode: 'static', text: 'scroll...'},
  },
  {
    id: 'seesaw-launch',
    index: 13,
    startSec: 15.5,
    endSec: 16.75,
    captionSegments: [{text: 'Karte rahoge?'}],
    stageTitle: 'CREATING SLAM',
    stageTag: '13 · FLIP',
    stageSummary: '4 penguins hop onto Creating side; seesaw slams and launches scroll pile off-screen',
    prompt: {mode: 'typing', text: '/start-creating', delaySec: 0.05, typeDurationSec: 0.6},
  },
  {
    id: 'canvas-strike',
    index: 14,
    startSec: 16.75,
    endSec: 17.5,
    captionSegments: [{text: 'Na drawing skills'}],
    stageTitle: 'DRAWING CANVAS UI',
    stageTag: '14 · CROSSED OUT',
    stageSummary: 'Layers panel, brush palette & stylus cursor struck with crimson diagonal slash',
    prompt: {mode: 'typing', text: '/anime', delaySec: 0.05, typeDurationSec: 0.4},
  },
  {
    id: 'checkout-modal',
    index: 15,
    startSec: 17.5,
    endSec: 18.5,
    captionSegments: [{text: 'Chahiye, na mehenga'}],
    stageTitle: 'PRO SUITE CHECKOUT',
    stageTag: '15 · LOCKED SUBSCRIPTION',
    stageSummary: 'Dark checkout modal slides in with 3D perspective tilt',
    prompt: {mode: 'static', text: '/anime'},
  },
  {
    id: 'checkout-dissolve',
    index: 16,
    startSec: 18.5,
    endSec: 19.25,
    captionSegments: [{text: 'Software.', isBox: true, anchorId: 'Software.'}],
    stageTitle: 'SOFTWARE DISSOLVE',
    stageTag: '16 · SHATTER',
    stageSummary: 'Checkout modal struck through and dissolves cleanly into particles',
    prompt: {mode: 'static', text: '/anime'},
  },
  {
    id: 'free-tool-blueprint',
    index: 17,
    startSec: 19.25,
    endSec: 20.25,
    captionSegments: [
      {text: 'Agar iska', weight: 1.0},
      {text: 'free tool', isBox: true, anchorId: 'free tool', weight: 1.15},
    ],
    stageTitle: '02 · FREE TOOL',
    stageTag: '17 · UNLOCKED',
    stageSummary: 'Sleek dark blueprint card snaps open with glowing amber unlocked padlock',
    prompt: {mode: 'typing', text: '/free-tool', delaySec: 0.05, typeDurationSec: 0.55},
  },
  {
    id: 'workflow-carry',
    index: 18,
    startSec: 20.25,
    endSec: 21.25,
    captionSegments: [
      {text: 'Aur complete', weight: 1.0},
      {text: 'workflow', isBox: true, anchorId: 'workflow', weight: 1.15},
    ],
    stageTitle: '3-STEP PIPELINE',
    stageTag: '18 · CARRY IN',
    stageSummary: '3 penguins carry 01 SCRIPT, 02 FREE TOOL, 03 FINAL REEL cards',
    prompt: {mode: 'typing', text: '/workflow', delaySec: 0.05, typeDurationSec: 0.55},
  },
  {
    id: 'workflow-merge',
    index: 19,
    startSec: 21.25,
    endSec: 22.0,
    captionSegments: [{text: 'Chahiye, to'}],
    stageTitle: 'COMPLETE ANIME GUIDE',
    stageTag: '19 · MERGED',
    stageSummary: '3 pipeline cards merge into one glowing package card with spring bounce',
    prompt: {mode: 'static', text: '/workflow'},
  },
  {
    id: 'ig-profile-card',
    index: 20,
    startSec: 22.0,
    endSec: 23.0,
    hideBrandPill: true,
    captionSegments: [{text: 'Rishika AI Studio'}],
    stageTitle: 'INSTAGRAM PROFILE CARD',
    stageTag: '20 · FOLLOW CTA',
    stageSummary: '@rishika_ai_studio 44px bold · penguin avatar · crisp blue Follow button',
    prompt: {mode: 'clear', text: ''},
  },
  {
    id: 'ig-follow-click',
    index: 21,
    startSec: 23.0,
    endSec: 23.5,
    hideBrandPill: true,
    captionSegments: [{text: 'Ko follow karo,'}],
    stageTitle: 'FOLLOWING ✓',
    stageTag: '21 · CLICK FLIP',
    stageSummary: 'Vector cursor glides onto Follow and clicks → dark Following ✓',
    prompt: {mode: 'clear', text: ''},
  },
  {
    id: 'ig-comment-bar',
    index: 22,
    startSec: 23.5,
    endSec: 24.5,
    hideBrandPill: true,
    captionSegments: [{text: 'Aur comment me'}],
    stageTitle: 'COMMENT BAR',
    stageTag: '22 · COMMENT CTA',
    stageSummary: 'Floating dark IG Comment Bar pops center-stage with blinking caret',
    prompt: {mode: 'blink', text: ''},
  },
  {
    id: 'ig-comment-anime-burst',
    index: 23,
    startSec: 24.5,
    endSec: 25.82,
    hideBrandPill: true,
    captionSegments: [
      {text: '"', weight: 0.25},
      {text: 'ANIME', isBox: true, anchorId: 'ANIME', weight: 1.4},
      {text: '" likh do!', weight: 1.0},
    ],
    stageTitle: 'ANIME GUIDE — SENT TO DM',
    stageTag: '23 · SEND & CHEER',
    stageSummary: 'Types ANIME · penguin hops on send arrow · DM preview pill + amber/blue burst',
    prompt: {mode: 'typing', text: 'ANIME', delaySec: 0.05, typeDurationSec: 0.45, sendActive: true},
  },
];

export const secToFrame = (sec: number): number => Math.round(sec * VIDEO_CONFIG.fps);

export const frameToSec = (frame: number): number => frame / VIDEO_CONFIG.fps;

export const getBeatAtTime = (sec: number): TimelineBeat => {
  const clamped = Math.max(0, Math.min(sec, VIDEO_CONFIG.durationInSeconds - 0.0001));
  for (const beat of TIMELINE_BEATS) {
    if (clamped >= beat.startSec && clamped < beat.endSec) {
      return beat;
    }
  }
  return TIMELINE_BEATS[TIMELINE_BEATS.length - 1];
};

/** Prompt bar slides up smoothly starting at 0.35s. */
export const PROMPT_BAR_ENTER_SEC = 0.35;

/** Helper: verify anchor box count matches spec (9 anchor words). */
export const TOTAL_ANCHOR_BOXES = TIMELINE_BEATS.reduce(
  (sum, b) => sum + b.captionSegments.filter((s) => s.isBox).length,
  0,
);
