import { MODUL_DESK } from './studio-model.js';

const studioAssets = '/assets/studio/';
const furnitureCutouts = new Map([
  [MODUL_DESK, 'modul-desk.png'],
  ['gear4music-8u-rack-black', 'rack-front.png'],
  ['bludot-needwant-shelf', 'shelf-front.png'],
  ['km-omega-pro-18820', 'stand-front.png'],
]);

export const ROOM_IMAGES = Object.fromEntries(
  ['minimal', 'industrial', 'neon', 'live', 'warm'].map((style) => [
    style, studioAssets + (style === 'warm' ? 'blush-room.jpg' : 'room-' + style + '.jpg'),
  ]),
);

// Only model-specific, transparent photographic assets belong in the scene.
export function frontFurnitureImage(furniture) {
  const file = furnitureCutouts.get(furniture.catalogKey);
  return file ? studioAssets + file : null;
}

// Catalogue thumbnails may have an opaque backdrop. Scene art uses cutouts
// whose outer edges and transparent margins have been checked separately.
const gearCutouts = new Map([
  ['focusrite-scarlett-18i20-4th', studioAssets + 'scarlett-front.png'],
  ['focusrite-scarlett-2i2-4th', studioAssets + 'scarlett-2i2-front.png'],
  ['kali-lp6-v2', studioAssets + 'kali-lp6-v2-front.png'],
  ['kali-in8-v2', studioAssets + 'kali-in8-v2-front.png'],
  ['neumann-kh120-ii', studioAssets + 'neumann-kh120-ii-front.png'],
  ['motu-m4', '/assets/products/motu-m4.png'],
  ['sennheiser-hd490-pro', '/assets/products/sennheiser-hd490-pro.webp'],
]);

export function frontGearImage(product) {
  // The API exposes sceneImage only after the source has passed front-view review.
  // The dedicated directory contains prepared cutouts, separate from catalogue thumbnails.
  const sceneImage = product?.sceneImage;
  if (product?.sceneImageKind === 'photo' &&
      /^\/assets\/studio\/equipment\/[a-z0-9][a-z0-9-]*\.(png|webp)$/.test(sceneImage ?? '')) {
    return sceneImage;
  }
  return gearCutouts.get(product?.legacyKey) ?? frontGearLookalike(product);
}

export function frontGearLookalike(product) {
  const sceneImage = product?.sceneImage;
  if (product?.sceneImageKind === 'illustration' &&
      /^\/assets\/studio\/lookalikes\/[a-z0-9][a-z0-9-]*\.(png|webp)$/.test(sceneImage ?? '')) {
    return sceneImage;
  }
  return null;
}

export const FURNITURE_FINISHES = [
  { key: 'white', fr: 'Blanc', en: 'White', shadow: '#94918b', light: '#fffdf7' },
  { key: 'beige', fr: 'Beige', en: 'Beige', shadow: '#6e5944', light: '#ebdac2' },
  { key: 'brown', fr: 'Brun', en: 'Brown', shadow: '#302017', light: '#9d6946' },
  { key: 'gray', fr: 'Gris', en: 'Gray', shadow: '#393c40', light: '#b9bdc2' },
  { key: 'black', fr: 'Noir', en: 'Black', shadow: '#111112', light: '#646368' },
  { key: 'wood', fr: 'Bois', en: 'Wood', shadow: '#56351b', light: '#d3a26a' },
];
