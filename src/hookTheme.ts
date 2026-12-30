export const HOOK_VIDEO_CONFIG = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 240,
  durationInSeconds: 8.0,
} as const;

export const HOOK_COLORS = {
  bgMatte: '#121212',
  fog: '#121212',
  cardDark: '#1C1C1E',
  cardElevated: '#232428',
  amber: '#F29F24',
  amberBright: '#FFD166',
  figmaBlue: '#2563EB',
  cyanGlow: '#38BDF8',
  crimsonLock: '#EF4444',
  white: '#FFFFFF',
  mutedWord: '#6b6b6b',
  pillBg: 'rgba(28, 28, 30, 0.84)',
  pillBorder: 'rgba(255, 255, 255, 0.14)',
  metallicLight: '#C8CED6',
  metallicMid: '#6E7684',
  metallicDark: '#2F343D',
  cream: '#F5EFE6',
} as const;

export const HOOK_SAFE_ZONE = {
  topEmptyEnd: 120,
  brandPillTop: 135,
  captionCenterY: 275,
  captionSideMargin: 44,
  promptBottomMaxY: 1525,
  deadZoneStartY: 1540,
} as const;

export const HOOK_HANDLE = '@rishika_ai_studio';

/**
 * Beat boundaries in frames at 30fps (synced to src/words.json):
 *   Beat 1: 0.0–3.0s  (frames 0–90)
 *   Beat 2: 3.0–5.5s  (frames 90–165)
 *   Beat 3: 5.5–7.5s  (frames 165–225)
 *   Beat 4: 7.5–8.0s  (frames 225–240)
 */
export const HOOK_BEATS = {
  beat1Start: 0,
  beat1End: 90,
  beat2Start: 90,
  beat2End: 165,
  beat3Start: 165,
  beat3End: 225,
  beat4Start: 225,
  beat4End: 240,
} as const;

/**
 * Exact Three.js camera projection math for 1080x1920, FOV=38deg, base camera z=9.0:
 *   visibleHeight at z=0 = 2 * 9 * tan(19deg) = 6.198 world units (309.8 px/unit)
 *   y=1525px maps to worldY = -1.824
 * Setting PromptBox centerY=-1.28, height=0.86 puts bottom at -1.71 (~1490px <= 1525px).
 */
export const STAGE_3D = {
  cameraFov: 38,
  baseCamZ: 9.0,
  promptBaseY: -1.28,
  promptWidth: 2.94,
  promptHeight: 0.86,
  promptDepth: 0.16,
  promptTopY: -1.28 + 0.86 * 0.5, // -0.85 world units (~1223px)
} as const;
