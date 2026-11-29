# Mon Studio — photographic editor V1 (candidate)

This is a new isolated React Native / TypeScript component, not the deployed Vite application. It deliberately does not change the current authentication, shared Core, existing inventory, or production routing.

## Scope
A neutral front-view room canvas; approved real product photos only. Categories include keyboards, pianos, drums, speakers, amplifiers, guitars, mixers, racks and studio furniture. Drag a library photo to the canvas or tap to add; move, uniformly scale, rotate in plane, duplicate, remove from scene, reorder layers, zoom and pan. The model stores centimetres, uniform scale, rotation and layer order. Existing inventory must remain distinct from visual object instances. No perspective, 3D, simulated lighting, CSS equipment art or AI features.

## Integration requirements — not yet completed
- Create an Expo host using its compatible versions of React Native, TypeScript, @shopify/react-native-skia and react-native-gesture-handler; on web initialize CanvasKit before the component loads, serve matching WASM from the same origin, and validate iOS Safari. Existing Tools frontend uses React DOM 18/Vite; do not replace its package or entrypoint without integration tests.
- Inject a stable LayoutRepository backed by a new additive Core layout endpoint, scoped to verified Tools profile + studio ID, with optimistic concurrency, validation and migration tests. The editor has asynchronous load/save and preserves edits on failure, but the repository implementation and production endpoint are not provided in this candidate.
- Inject a catalogue containing only exact, front-facing, approved photos. Serve cropped, transparent PNG/WebP assets from a same-origin or CORS-enabled source; do not stretch padded square catalogue thumbnails. Keep manufacturer dimensions, source and rights metadata. The existing seven front-verified equipment records still need visual crop/transparency and rights validation; none of the current furniture entries has a cleared photo. Never mark these as cleared merely to populate the editor.
- Test actual Scarlett 2i2 and 18i20 with a real approved desk photo, all categories, mobile drag/drop, zoom, ratio, rotation, layers, persistence and profile isolation. This is not a completed release. Existing production data must not be deleted or migrated destructively.
- V2: room photo upload, automated background removal and assisted lighting/shadows remain out of scope.

## Source
src/model.ts — scene data, immutable operations, rotated hit testing.
src/PhotographicEditor.tsx — Skia rendering and Gesture Handler interactions.
test/model.test.mjs — model tests (fixture metadata only, no invented product images).
Run model tests: node --experimental-strip-types --test photographic-editor/test/model.test.mjs.
