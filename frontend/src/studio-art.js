import { MODUL_DESK } from './studio-model.js';

const studioAssets = '/assets/studio/';
const furnitureFiles = {
  [MODUL_DESK]: 'modul-desk.png',
  'gear4music-8u-rack-black': 'rack-front.png',
  'bludot-needwant-shelf': 'shelf-front.png',
  'km-omega-pro-18820': 'stand-front.png',
  'keyboard-stand-front': 'stand-front.png',
  'studio-chair': 'chair-front.png',
  'speaker-stand-front': 'speaker-stand-front.png',
  'guitar-stand-front': 'guitar-stand-front.png',
  'machine-table': 'sampler-table-front.png',
};

export const ROOM_IMAGES = Object.fromEntries(
  ['minimal', 'industrial', 'neon', 'live', 'warm'].map((style) => [
    style, studioAssets + (style === 'warm' ? 'blush-room.jpg' : 'room-' + style + '.jpg'),
  ]),
);

// Scene art is prepared as a frontal cutout before being added to the library.
export function frontFurnitureImage(asset, furniture) {
  const file = furnitureFiles[furniture.catalogKey];
  if (file) return studioAssets + file;
  if (asset?.imageKind === 'photo' && asset.imageStatus === 'verified' && asset.frontViewStatus === 'front' &&
      ['cleared', 'not_applicable'].includes(asset.rightsStatus)) return asset.imageUrl;
  return null;
}

export function frontGearImage(product) {
  if (product?.legacyKey === 'focusrite-scarlett-18i20-4th') return studioAssets + 'scarlett-front.png';
  return product?.sceneImage ?? null;
}

export const FURNITURE_FINISHES = [
  { key: 'white', fr: 'Blanc', en: 'White', shadow: '#94918b', light: '#fffdf7' },
  { key: 'beige', fr: 'Beige', en: 'Beige', shadow: '#6e5944', light: '#ebdac2' },
  { key: 'brown', fr: 'Brun', en: 'Brown', shadow: '#302017', light: '#9d6946' },
  { key: 'gray', fr: 'Gris', en: 'Gray', shadow: '#393c40', light: '#b9bdc2' },
  { key: 'black', fr: 'Noir', en: 'Black', shadow: '#111112', light: '#646368' },
  { key: 'wood', fr: 'Bois', en: 'Wood', shadow: '#56351b', light: '#d3a26a' },
];
