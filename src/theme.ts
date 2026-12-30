export const VIDEO_CONFIG = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInSeconds: 25.82,
  durationInFrames: 775, // Math.round(25.82 * 30) = 775
} as const;

export const COLORS = {
  void: '#101010',
  surfaceDark: '#1C1C1E',
  surfaceElevated: '#242426',
  cardBorder: 'rgba(255,255,255,0.12)',
  cardBorderTop: 'rgba(255,255,255,0.18)',
  brandPillBg: '#151923',
  brandPillBorder: 'rgba(255,255,255,0.14)',
  textPrimary: '#FFFFFF',
  textOffWhite: '#F8FAFC',
  textMuted: '#6b6b6b',
  textDim: '#9CA3AF',
  amber: '#F29F24',
  amberDim: 'rgba(242,159,36,0.18)',
  amberBorder: 'rgba(242,159,36,0.45)',
  figmaBlue: '#2563EB',
  crimson: '#EF4444',
  promptBg: '#2e2f2b',
  promptRimTop: 'rgba(255,255,255,0.22)',
  promptBorder: 'rgba(255,255,255,0.09)',
  penguinBody: '#3A3D42',
  penguinBelly: '#F5EFE6',
  penguinEye: '#0B0C0E',
  handleHandle: '#FFFFFF',
} as const;

/**
 * Instagram Reels 1080x1920 Safe-Zone Map.
 * Bottom 380px (y 1540-1920) is strictly reserved as dead zone.
 */
export const SAFE_ZONE = {
  topEmptyEnd: 120,
  brandPillTop: 135,
  captionCenterY: 285,
  captionSideMargin: 48,
  stageLeft: 99,
  stageTop: 430,
  stageWidth: 884, // 99 -> 983
  stageHeight: 755, // 430 -> 1185
  mascotFeetY: 1240,
  promptBarLeft: 69,
  promptBarTop: 1245,
  promptBarWidth: 943, // 69 -> 1012
  promptBarHeight: 280, // 1245 -> 1525
  deadZoneTop: 1540,
} as const;

export const STUDIO_HANDLE = '@rishika_ai_studio';

export const FIGMA_BOX_SPRING = {
  damping: 12,
  stiffness: 260,
  mass: 1,
} as const;
