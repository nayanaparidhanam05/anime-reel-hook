export const HOOK_VIDEO_CONFIG = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 285,
  durationInSeconds: 9.5,
} as const;

export const HOOK_COLORS = {
  bgMatte: '#121212',
  fog: '#121212',
  cardDark: '#1C1C20',
  cardElevated: '#23242A',
  cardBorder: 'rgba(255, 255, 255, 0.14)',
  amber: '#F59E0B',
  amberBright: '#FBBF24',
  figmaBlue: '#2563EB',
  splineBlue: '#3B82F6',
  cyanGlow: '#38BDF8',
  crimsonLock: '#EF4444',
  white: '#FFFFFF',
  mutedWord: '#8A8F98',
  pillBg: 'rgba(24, 24, 28, 0.86)',
  pillBorder: 'rgba(255, 255, 255, 0.16)',
  // Mascot bright low-poly teal palette (matches Blender MCP mascot.glb)
  penguinBody: '#2FB8C6',
  penguinBelly: '#FFF8EE',
  penguinAmber: '#F59E0B',
  penguinEyeWhite: '#FFFFFF',
  penguinEye: '#0D1018',
  // Particle / globe palette
  globeDark: '#23262D',
  metallicLight: '#D4DAE3',
  metallicMid: '#7B8494',
  metallicDark: '#393F4B',
} as const;

export const HOOK_SAFE_ZONE = {
  topEmptyEnd: 120,
  brandPillTop: 132,
  captionCenterY: 274,
  captionSideMargin: 44,
  vignetteHeight: 460,
  promptBottomMaxY: 1525,
  deadZoneStartY: 1540,
  /** Strict upper screen-Y floor for Beat 2 hero penguin head & spline tip. */
  beat2TopSafePx: 460,
} as const;

export const HOOK_HANDLE = '@rishika_ai_studio';

/**
 * Beat boundaries in frames at 30fps (9.5s / 285 frames):
 *   Beat 1: 0–84f    (0.00–2.80s) — Tumble, Build & Carry Final Tile
 *   Beat 2: 84–153f  (2.80–5.10s) — Rim Slam, Trio Lean & Graph Rocket Ride
 *   Beat 3: 153–212f (5.10–7.07s) — Squash Under Cards, Corner Tap & Defeated Slump
 *   Beat 4: 212–285f (7.07–9.50s) — Squash Burst, Dotted 3D Globe & Mystery Slot Drape
 */
export const HOOK_BEATS = {
  beat1Start: 0,
  beat1End: 84,
  beat2Start: 84,
  beat2End: 153,
  beat3Start: 153,
  beat3End: 212,
  beat4Start: 212,
  beat4End: 285,
  promptMorphFrame: 151, // ~5.05s
} as const;

/**
 * Exact Three.js camera projection math for 1080x1920, FOV=38deg, base camera z=9.0:
 *   visibleHeight at z=0 = 2 * 9 * tan(19deg) = 6.198 world units (309.8 px/unit)
 *   y=1525px maps to worldY = -1.824
 *   PromptBox centerY=-1.26, height=0.82 -> bottom = -1.67 (~1477px <= 1525px)
 *   PromptBox top rim = -0.85 (~1223px)
 */
export const STAGE_3D = {
  cameraFov: 38,
  baseCamZ: 9.0,
  promptBaseY: -1.26,
  promptWidth: 2.94,
  promptHeight: 0.82,
  promptDepth: 0.16,
  promptTopY: -1.26 + 0.82 * 0.5, // -0.85
} as const;
