/**
 * Optional stills list for Beat 1's dense curved 3D wall & tiles.
 * Drop images into `public/stills/` and list their filenames below.
 * Any missing slot renders rich varied anime-composition artwork (never identical black moons).
 */
export const STILL_FILES: string[] = [];

export const TOTAL_WALL_CARDS = 28;

export interface PlaceholderCardMeta {
  title: string;
  channel: string;
  views: string;
  tag: string;
  style:
    | 'sunset_city'
    | 'ocean_wave'
    | 'sakura_path'
    | 'neon_alley'
    | 'alpine_sky'
    | 'lantern_night'
    | 'mecha_grid'
    | 'cloud_train'
    | 'torii_dusk'
    | 'cyber_rooftop';
  palette: [string, string, string, string]; // [skyTop, skyMid, ground, accent]
}

export const PLACEHOLDER_CARDS: PlaceholderCardMeta[] = [
  {title: 'Shibuya After Rain', channel: 'Rishika Studio', views: '1.8M views', tag: '0:42', style: 'neon_alley', palette: ['#1E3A8A', '#7E22CE', '#0F172A', '#38BDF8']},
  {title: 'Cloud Train at Dusk', channel: 'Kaze Frames', views: '940K views', tag: '1:05', style: 'cloud_train', palette: ['#EA580C', '#FB923C', '#1F2937', '#FDE047']},
  {title: 'Sakura Shrine Walk', channel: 'Mori Anime', views: '2.1M views', tag: '0:38', style: 'sakura_path', palette: ['#F472B6', '#FBCFE8', '#3B0764', '#FDF2F8']},
  {title: 'Crimson Torii Gate', channel: 'Sora AI', views: '1.3M views', tag: '0:51', style: 'torii_dusk', palette: ['#991B1B', '#F97316', '#18181B', '#FEF08A']},
  {title: 'Pacific Break', channel: 'Wave Lab', views: '760K views', tag: '0:29', style: 'ocean_wave', palette: ['#0369A1', '#22D3EE', '#0C4A6E', '#F0F9FF']},
  {title: 'Mecha Hangar Bay', channel: 'Iron Ink', views: '1.5M views', tag: '1:12', style: 'mecha_grid', palette: ['#1E293B', '#334155', '#0B1120', '#F59E0B']},
  {title: 'Lantern River Night', channel: 'Yuki Art', views: '890K views', tag: '0:46', style: 'lantern_night', palette: ['#312E81', '#6366F1', '#0F172A', '#FBBF24']},
  {title: 'Alpine Wind Ridge', channel: 'Peak Cut', views: '620K views', tag: '0:33', style: 'alpine_sky', palette: ['#2563EB', '#93C5FD', '#1E3A5F', '#E0F2FE']},
  {title: 'Golden Sunset City', channel: 'Haru Reels', views: '2.6M views', tag: '0:58', style: 'sunset_city', palette: ['#C2410C', '#F59E0B', '#1C1917', '#FEF3C7']},
  {title: 'Cyber Rooftop Signal', channel: 'Neon Cut', views: '1.1M views', tag: '0:44', style: 'cyber_rooftop', palette: ['#0F766E', '#2DD4BF', '#090D16', '#F43F5E']},
  {title: 'Midnight Express', channel: 'Rail Studio', views: '980K views', tag: '0:37', style: 'cloud_train', palette: ['#4338CA', '#818CF8', '#0C0A1D', '#FDE68A']},
  {title: 'Emerald Tide', channel: 'Blue Drift', views: '540K views', tag: '0:24', style: 'ocean_wave', palette: ['#047857', '#34D399', '#064E3B', '#ECFDF5']},
  {title: 'Amber Alley Steam', channel: 'Ramen Reel', views: '1.7M views', tag: '0:49', style: 'sunset_city', palette: ['#B45309', '#FBBF24', '#1C1410', '#FFEDD5']},
  {title: 'Violet Sakura Rain', channel: 'Petal FX', views: '1.2M views', tag: '0:31', style: 'sakura_path', palette: ['#6D28D9', '#E879F9', '#1E1B4B', '#FAF5FF']},
  {title: 'Torii Snow Dawn', channel: 'Kitsune AI', views: '810K views', tag: '0:55', style: 'torii_dusk', palette: ['#1D4ED8', '#BFDBFE', '#1E293B', '#EF4444']},
  {title: 'Orbital Dock 09', channel: 'Aether AI', views: '1.4M views', tag: '1:08', style: 'mecha_grid', palette: ['#0F172A', '#1E40AF', '#020617', '#38BDF8']},
];
