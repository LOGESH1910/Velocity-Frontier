export interface PaintSwatch {
  id: string;
  name: string;
  hex: string;
}

export const SHOWCASE_PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'obsidian', name: 'Obsidian Carbon', hex: '#131A26' },
  { id: 'pearl', name: 'Pearl White', hex: '#F4F6FA' },
  { id: 'cyan', name: 'Electric Cyan', hex: '#00E5FF' },
  { id: 'turquoise', name: 'Ocean Turquoise', hex: '#0FB8B3' },
  { id: 'gold', name: 'Sunset Gold', hex: '#F5B942' },
  { id: 'orange', name: 'Racing Orange', hex: '#FF6A2B' },
  { id: 'violet', name: 'Neon Violet', hex: '#9D4EDD' },
  { id: 'emerald', name: 'Emerald Green', hex: '#10B981' },
  { id: 'silver', name: 'Liquid Silver', hex: '#C8D1DE' },
];
