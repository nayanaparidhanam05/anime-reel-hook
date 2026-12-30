/**
 * Optional stills list for Beat 1's tilted 3D wall.
 * Drop up to 12 images into `public/stills/` and list their filenames below.
 * Any missing slot automatically renders a styled anime-frame placeholder card.
 */
export const STILL_FILES: string[] = [
  // Example once you add images to public/stills/:
  // 'still-01.png',
  // 'still-02.png',
  // ...
];

export const TOTAL_WALL_CARDS = 12;

export interface PlaceholderCardMeta {
  title: string;
  tag: string;
  accent: string;
  bgTop: string;
  bgBottom: string;
  moonColor: string;
}

export const PLACEHOLDER_CARDS: PlaceholderCardMeta[] = [
  { title: 'SHIBUYA RAIN', tag: 'EP 01 · 0:04', accent: '#F29F24', bgTop: '#162447', bgBottom: '#0E1320', moonColor: '#FDE68A' },
  { title: 'ROOFTOP WIND', tag: 'EP 01 · 0:11', accent: '#38BDF8', bgTop: '#1B3A5C', bgBottom: '#101827', moonColor: '#E0F2FE' },
  { title: 'NEON ALLEY', tag: 'EP 02 · 0:07', accent: '#F43F5E', bgTop: '#2D1730', bgBottom: '#12101A', moonColor: '#FDA4AF' },
  { title: 'TRAIN AT DUSK', tag: 'EP 02 · 0:19', accent: '#FB923C', bgTop: '#3B232B', bgBottom: '#141118', moonColor: '#FED7AA' },
  { title: 'SKY TORII', tag: 'EP 03 · 0:03', accent: '#EF4444', bgTop: '#1E2A4A', bgBottom: '#0F1522', moonColor: '#FECACA' },
  { title: 'LANTERN WALK', tag: 'EP 03 · 0:15', accent: '#FBBF24', bgTop: '#2C221A', bgBottom: '#131110', moonColor: '#FEF3C7' },
  { title: 'SAKURA DRIFT', tag: 'EP 04 · 0:06', accent: '#F472B6', bgTop: '#2F1F3A', bgBottom: '#12101C', moonColor: '#FBCFE8' },
  { title: 'MECHA HANGAR', tag: 'EP 04 · 0:22', accent: '#2563EB', bgTop: '#142238', bgBottom: '#0D111A', moonColor: '#BFDBFE' },
  { title: 'MOON BRIDGE', tag: 'EP 05 · 0:09', accent: '#22D3EE', bgTop: '#122936', bgBottom: '#0B131A', moonColor: '#CFFAFE' },
  { title: 'RAMEN STEAM', tag: 'EP 05 · 0:18', accent: '#F59E0B', bgTop: '#312119', bgBottom: '#141010', moonColor: '#FDE68A' },
  { title: 'CLOUD CITADEL', tag: 'EP 06 · 0:05', accent: '#818CF8', bgTop: '#1E2144', bgBottom: '#0E1020', moonColor: '#E0E7FF' },
  { title: 'LAST FRAME', tag: 'EP 06 · 0:28', accent: '#F29F24', bgTop: '#2B201E', bgBottom: '#121212', moonColor: '#FEF08A' },
];
