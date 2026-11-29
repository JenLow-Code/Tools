export const STYLES = [
  { key: 'minimal', label: 'Minimaliste', description: 'Clair, épuré et fonctionnel' },
  { key: 'industrial', label: 'Industriel', description: 'Bois, métal et matières brutes' },
  { key: 'neon', label: 'Néon', description: 'Lumières magenta, cyan et violet' },
  { key: 'warm', label: 'Chaleureux · Rose', description: 'Parquet, cadres et éclairage rose' },
  { key: 'live', label: 'Live', description: 'Répétition, instruments et performance' },
];

export const STATUS_OPTIONS = ['Available', 'In use', 'Lent out', 'Rented out', 'In repair', 'Sold', 'Lost', 'Retired'];
export const CONDITION_OPTIONS = ['New', 'Excellent', 'Good', 'Fair', 'Needs repair'];
export const FUNCTIONAL_ZONES = [
  { key: 'workstation', label: 'Poste de travail' },
  { key: 'listening', label: 'Écoute' },
  { key: 'recording', label: 'Enregistrement' },
  { key: 'storage', label: 'Rangement' },
  { key: 'instruments', label: 'Instruments' },
  { key: 'live', label: 'Live / répétition' },
];

export const CATEGORY_VISUALS = {
  monitoring: { widthCm: 21, heightCm: 35 },
  interfaces: { widthCm: 22, heightCm: 6 },
  consoles: { widthCm: 45, heightCm: 18 },
  microphones: { widthCm: 6, heightCm: 20 },
  midi: { widthCm: 60, heightCm: 12 },
  keyboards: { widthCm: 125, heightCm: 14 },
  samplers: { widthCm: 35, heightCm: 10 },
  instruments: { widthCm: 38, heightCm: 105 },
  computers: { widthCm: 35, heightCm: 28 },
  casques: { widthCm: 20, heightCm: 22 },
  other: { widthCm: 25, heightCm: 18 },
};

export function createId() {
  return globalThis.crypto?.randomUUID?.() ?? ('studio-' + Date.now() + '-' + Math.floor(Math.random() * 1e9));
}

export function createStudio(name, template = null, sceneStyle = 'minimal') {
  return {
    id: createId(),
    name: name.trim() || 'Mon studio',
    style: sceneStyle,
    sceneStyle,
    room: template ? {
      widthCm: Number(template.widthCm),
      heightCm: Number(template.heightCm),
      depthCm: Number(template.depthCm),
    } : null,
    roomTemplate: template?.key ?? null,
    archivedAt: null,
    locations: ['Bureau', 'Rack', 'Rangement'],
    furniture: [],
    decor: [],
    zones: [],
  };
}

export function validRoom(room) {
  return !!room &&
    Number.isFinite(room.widthCm) && room.widthCm >= 120 && room.widthCm <= 2000 &&
    Number.isFinite(room.heightCm) && room.heightCm >= 180 && room.heightCm <= 1000 &&
    Number.isFinite(room.depthCm) && room.depthCm >= 100 && room.depthCm <= 2000;
}

export function cmToPercent(value, total) {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) return 0;
  return (value / total) * 100;
}

export function sceneObjectStyle(object, room) {
  if (!validRoom(room)) return {};
  return {
    left: String(cmToPercent(object.xCm, room.widthCm)) + '%',
    top: String(cmToPercent(object.yCm, room.heightCm)) + '%',
    width: String(cmToPercent(object.widthCm, room.widthCm)) + '%',
    height: String(cmToPercent(object.heightCm, room.heightCm)) + '%',
  };
}

export function isOutOfBounds(object, room) {
  if (!validRoom(room) || !object) return false;
  return object.xCm < 0 || object.yCm < 0 ||
    object.xCm + object.widthCm > room.widthCm + 0.001 ||
    object.yCm + object.heightCm > room.heightCm + 0.001;
}

export function outOfBoundsObjects(studio) {
  if (!validRoom(studio?.room)) return [];
  const room = studio.room;
  const objects = [
    ...(studio.furniture ?? []).map((item) => ({ ...item, objectType: 'furniture' })),
    ...(studio.decor ?? []).filter((item) => item.surface === 'wall').map((item) => ({ ...item, objectType: 'decor' })),
    ...(studio.zones ?? []).map((item) => ({ ...item, objectType: 'zone' })),
    ...(studio.items ?? []).filter((item) => item.placement).map((item) => ({
      ...item.placement,
      id: item.id,
      name: item.name,
      objectType: 'equipment',
    })),
  ];
  return objects.filter((object) => isOutOfBounds(object, room));
}

export function itemVisualSize(item, product = null) {
  const widthCm = item?.widthCm ?? product?.dimensions?.widthCm;
  const heightCm = item?.heightCm ?? product?.dimensions?.heightCm;
  const depthCm = item?.depthCm ?? product?.dimensions?.depthCm;
  const status = item?.dimensionsStatus ?? product?.dimensionsStatus ?? 'unknown';
  if (Number.isFinite(widthCm) && Number.isFinite(heightCm)) {
    return { widthCm, heightCm, depthCm: Number.isFinite(depthCm) ? depthCm : null, status };
  }
  const category = String(item?.category ?? product?.category ?? 'other').toLowerCase();
  const fallback = CATEGORY_VISUALS[category] ?? CATEGORY_VISUALS.other;
  return { ...fallback, depthCm: null, status: 'unknown', isVisualEstimate: true };
}

export function detachFurniture(items, furnitureId) {
  return (items ?? []).map((item) => item.placement?.anchorId === furnitureId
    ? { ...item, placement: { ...item.placement, anchorId: null } }
    : item);
}

export function detachZone(items, zoneId) {
  return (items ?? []).map((item) => item.placement?.zoneId === zoneId
    ? { ...item, placement: { ...item.placement, zoneId: null } }
    : item);
}

export const MODUL_DESK = 'gear4music-3-tier-desk-black';

export function deskSurfaceY(furniture) {
  // The working surface is 76 cm high on the 96 cm Modul desk.
  const inset = furniture.catalogKey === MODUL_DESK ? 20 / 96 : 0;
  return furniture.yCm + furniture.heightCm * inset;
}

export function resizeFurniture(furniture, dimension, value) {
  if (!(value > 0 && furniture[dimension] > 0)) return furniture;
  const factor = value / furniture[dimension];
  const heightCm = furniture.heightCm * factor;
  return {
    ...furniture,
    widthCm: furniture.widthCm * factor,
    heightCm,
    depthCm: furniture.depthCm * factor,
    yCm: furniture.yCm + furniture.heightCm - heightCm,
    scaleStatus: 'user',
  };
}

export function moveFurniture(previous, next, items) {
  const dx = next.xCm - previous.xCm;
  const dy = next.yCm - previous.yCm;
  return (items ?? []).map((item) => {
    const placement = item.placement;
    if (!placement || placement.anchorId !== previous.id) return item;
    const widthCm = placement.widthCm;
    const heightCm = placement.heightCm;
    const relativeX = placement.xCm - previous.xCm;
    const xCm = next.xCm + relativeX;
    const yCm = deskSurfaceY(next) - heightCm;
    const fits = Number.isFinite(widthCm) && Number.isFinite(heightCm) &&
      widthCm <= next.widthCm && xCm >= next.xCm &&
      xCm + widthCm <= next.xCm + next.widthCm &&
      yCm >= 0;
    if (!fits) return { ...item, placement: { ...placement, anchorId: null, xCm: placement.xCm + dx, yCm: placement.yCm + dy } };
    return { ...item, placement: { ...placement, xCm, yCm } };
  });
}

export function snapPlacement(placement, furniture, zones = [], snapDistanceCm = 14) {
  let next = { ...placement, anchorId: null, zoneId: null };
  const centerX = next.xCm + next.widthCm / 2;
  const centerY = next.yCm + next.heightCm / 2;
  const containingZone = (zones ?? []).find((zone) =>
    centerX >= zone.xCm && centerX <= zone.xCm + zone.widthCm &&
    centerY >= zone.yCm && centerY <= zone.yCm + zone.heightCm
  );
  if (containingZone) next.zoneId = containingZone.id;

  const candidates = (furniture ?? [])
    .filter((f) => f.kind !== 'zone' && next.widthCm <= f.widthCm)
    .map((f) => {
      const proposedX = Math.max(f.xCm, Math.min(next.xCm, f.xCm + f.widthCm - next.widthCm));
      const proposedY = deskSurfaceY(f) - next.heightCm;
      const horizontalOverlap = next.xCm + next.widthCm > f.xCm && next.xCm < f.xCm + f.widthCm;
      return { f, proposedX, proposedY, distance: Math.abs(next.yCm - proposedY) + Math.abs(next.xCm - proposedX), horizontalOverlap };
    })
    .filter((candidate) => candidate.horizontalOverlap && candidate.proposedY >= 0 && candidate.distance <= snapDistanceCm * 2)
    .sort((a, b) => a.distance - b.distance);

  if (candidates.length) {
    const { f, proposedX, proposedY } = candidates[0];
    next = { ...next, xCm: proposedX, yCm: proposedY, anchorId: f.id };
  }
  return next;
}

export function normalizeLegacyRect(object, room) {
  const widthCm = object.widthCm ?? 30;
  const heightCm = object.heightCm ?? 30;
  const width = Math.max(20, Math.min(1000, Math.round(widthCm / (room?.widthCm ?? 400) * 1000)));
  const height = Math.max(20, Math.min(600, Math.round(heightCm / (room?.heightCm ?? 240) * 600)));
  const x = Math.max(0, Math.min(1000 - width, Math.round((object.xCm ?? 0) / (room?.widthCm ?? 400) * 1000)));
  const y = Math.max(0, Math.min(600 - height, Math.round((object.yCm ?? 0) / (room?.heightCm ?? 240) * 600)));
  return { x, y, w: width, h: height };
}
