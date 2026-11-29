import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STYLES, createStudio, validRoom, sceneObjectStyle, isOutOfBounds,
  snapPlacement, moveFurniture, detachFurniture, detachZone, normalizeLegacyRect,
} from '../src/studio-model.js';
import { assess, productPorts, complements, assessBundle } from '../src/studio-compatibility.js';

const room = { widthCm: 400, heightCm: 240, depthCm: 350 };
const desk = { id: 'desk', kind: 'desk', xCm: 100, yCm: 100, widthCm: 200, heightCm: 70, depthCm: 70 };

test('five room styles and editable physical room dimensions are represented', () => {
  assert.deepEqual(STYLES.map((s) => s.key), ['minimal', 'industrial', 'neon', 'warm', 'live']);
  assert.equal(validRoom(room), true);
  assert.equal(validRoom({ ...room, widthCm: 100 }), false);
  const studio = createStudio('Test', { key: 'compact', widthCm: 280, heightCm: 230, depthCm: 280 }, 'neon');
  assert.equal(studio.sceneStyle, 'neon');
  assert.deepEqual(studio.room, { widthCm: 280, heightCm: 230, depthCm: 280 });
});

test('physical scene geometry converts centimetres to percentages and detects out-of-bounds objects', () => {
  assert.deepEqual(sceneObjectStyle({ xCm: 50, yCm: 24, widthCm: 100, heightCm: 60 }, room), {
    left: '12.5%', top: '10%', width: '25%', height: '25%',
  });
  assert.equal(isOutOfBounds({ xCm: 350, yCm: 20, widthCm: 100, heightCm: 30 }, room), true);
  assert.equal(isOutOfBounds({ xCm: 50, yCm: 20, widthCm: 100, heightCm: 30 }, room), false);
  assert.deepEqual(normalizeLegacyRect({ xCm: 50, yCm: 20, widthCm: 100, heightCm: 50 }, room), {
    x: 125, y: 50, w: 250, h: 125,
  });
});

test('furniture snapping, linked movement and detaching preserve physical equipment dimensions', () => {
  const placed = snapPlacement({ xCm: 150, yCm: 74, widthCm: 80, heightCm: 30 }, [desk]);
  assert.equal(placed.anchorId, 'desk');
  assert.equal(placed.xCm, 150);
  assert.equal(placed.yCm, 70);
  const item = { id: 'item', placement: { ...placed, widthCm: 80, heightCm: 30 } };
  const moved = moveFurniture(desk, { ...desk, xCm: 120, yCm: 110 }, [item])[0];
  assert.equal(moved.placement.xCm, 170);
  assert.equal(moved.placement.yCm, 80);
  assert.equal(moved.placement.widthCm, 80);
  assert.equal(detachFurniture([item], 'desk')[0].placement.anchorId, null);
  const zoned = { ...item, placement: { ...item.placement, zoneId: 'zone-1' } };
  assert.equal(detachZone([zoned], 'zone-1')[0].placement.zoneId, null);
});

test('phantom, evidence and unknown compatibility cases are conservative', () => {
  const mic = { ports: { micOut: true, phantomRequired: true } };
  const iface = { ports: productPorts({ id: 'focusrite-scarlett-2i2-4th' }) };
  assert.equal(assess(mic, iface).status, 'compatible');
  assert.equal(assess(iface, mic).status, 'compatible');
  assert.equal(assess(mic, { ports: { micIn: true, phantom48: false } }).status, 'incompatible');
  assert.equal(assess(mic, { ports: { micIn: true } }).status, 'unknown');
  assert.equal(assess({ ports: {} }, iface).status, 'unknown');
  assert.equal(complements(mic, [{ id: 'focusrite-scarlett-2i2-4th' }]).length, 1);
});

test('line-level, headphone, bundle and digital/video paths use declared ports', () => {
  assert.equal(assess({ ports: { lineOut: ['TRS'] } }, { ports: { lineIn: ['XLR'], active: true } }).status, 'compatible');
  assert.equal(assess({ ports: { lineOut: ['TRS'] } }, { ports: { lineIn: ['XLR'], active: false } }).status, 'incompatible');
  assert.equal(assess({ ports: { headphoneOut: ['jack6'] } }, { ports: { headphoneIn: ['jack3'] } }).status, 'conditional');
  const hub = { ports: productPorts({ id: 'focusrite-scarlett-2i2-4th' }) };
  const mic = { ports: { micOut: true, phantomRequired: false } };
  assert.equal(assessBundle(hub, [mic, mic, mic]).micStatus, 'incompatible');
  assert.equal(assessBundle(hub, [mic, mic]).micStatus, 'compatible');
  assert.equal(assess({ ports: { digitalOut: ['ADAT'] } }, { ports: { digitalIn: ['ADAT'] } }).status, 'conditional');
  assert.equal(assess({ ports: { videoOut: ['HDMI'] } }, { ports: { videoIn: ['DISPLAYPORT'] } }).status, 'incompatible');
});
