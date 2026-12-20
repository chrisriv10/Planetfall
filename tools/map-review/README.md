# Map Inspector and visual survey

Run `npm run map:inspect` from the repository root to open the development inspector at http://127.0.0.1:5188/map-inspector/. If the checkout has no generated shared workspace, run `npm run build -w @planetfall/shared` first.

Choose a family, submode, map and landmark. Right-drag to look and use WASD to fly. Q/E move down/up and Shift boosts. Left-click a visible mesh to inspect it. H hides or restores the HUD. Use **Copy metadata** to attach a selected object to gallery feedback.

## Review the screenshots

Open `.map-review/index.html` in Chromium or Edge. The gallery loads independently of the game and provides map/submode filters, screenshot IDs, full-resolution zoom, keyboard navigation and contact sheets. Save feedback with or without a marker, arrow or rectangle. To send feedback in chat, give the screenshot ID and the desired change, for example “BR-003, revise the paving at the left entrance.”

The browser saves issues locally. **Export JSON** provides a portable backup and **Export Markdown** creates a report with relative links into the survey. Keep the report beside the gallery when sharing the referenced originals. Start `npm run map:survey -- --serve` and open http://127.0.0.1:5189/ to save composited annotated PNGs. File and HTTP tabs use separate browser storage. Export/import JSON to move notes between them.

## Capture and compare

- `npm run map:survey` captures newly assigned views and refreshes the gallery and contact sheets. It leaves existing baseline screenshots in place.
- `npm run map:survey -- BR-012` captures that ID with its baseline camera position, quaternion, up vector, FOV and scene scenario. The result goes under `.map-review/revisions/` and appears in that shot's **Compare revision** menu.
- Pass several IDs to capture a batch. Use `npm run map:survey -- --reframe PG-043` when the saved camera is obstructed and the catalog has an updated angle. The original stays in the gallery.
- Run `npm run map:survey -- --comparisons` to render paired contact sheets from the latest revisions. Add `--measure before ID ...` or `--measure after ID ...` after the npm separator to record draws, submitted geometry, resource counts and warmed render time at fixed cameras.
- Pass II uses the frozen `.map-review/manifest-pass-1.json` checkpoint. Capture updated IDs with `npm run map:survey -- --pass-2 ID ...`, then use `npm run map:survey -- --three-way` to update the three-revision sheets and gallery comparison. For an obstructed camera, keep the original and capture a Pass I retake before changing the scene. The sheets label the two angles and include the matching-angle retake when available.
- Use `npm run map:survey -- --measure pass-2 ID ...` for the third performance series without replacing either earlier measurement.
- Freeze the completed Pass II catalog as `.map-review/manifest-pass-2.json` before another capture. Run `npm run map:survey -- --pass-3 ID ...` to replay the exact Pass II cameras, including retakes, then `npm run map:survey -- --pass-3-comparisons` for the matching-angle sheets and gallery. Use `--measure pass-3 ID ...` for a separate performance series.
- Freeze the completed Pass III catalog as `.map-review/manifest-pass-3.json` before `--pass-4 ID ...`. Use `--pass-4-comparisons` for the original, Pass III and Pass IV sheets, and `--measure pass-4 ID ...` for the new performance series. Earlier camera angles are labeled.
- `.map-review/manifest.json` records shot IDs, source revision, view transforms, graphics, scene seed and sampled visible objects. Roll, pitch and yaw are represented by the Three.js Euler angles and quaternion. Coordinates use the vertical world axis of the active environment.
- Keep the entire `.map-review` folder to preserve images and metadata. Assign new IDs in `client/src/map-inspector/catalog.ts` without shifting published slots. Shared geometry is captured once and is visible under the matching submode filters.

## Review scope

The inspector runs without a game room and uses the game's renderers and shared authored geometry. Classic uses an illustrative six-player layout and stable synthetic planet IDs because live player IDs seed terrain dressing. Chaos adds the Fragile Worlds appearance. PlanetRun uses seed 42 and frozen obstacle timing. PlanetGun shows quiet objective and installation states, including closed and powered Zombies variants. PlanetRoyale freezes world dressing and reproduces camera history for detail-sector hysteresis. Match-driven players, loot, storm motion, physics simulation and HUD notifications are absent.

Collision drawing covers authored solid boxes, Planetfall surface spheres, PlanetRun tile footprints and Orbital Isle's deck and landform meshes. Dynamic player, vehicle and physics-query shapes are outside the inspector. Object outlines and IDs sample visible surfaces near the center of the view. Raycasting can select an individual GPU instance when the renderer preserves it. Merged geometry is identifiable at the mesh level. Scene locators describe hierarchy order and are version-specific. Exact source functions are recorded only where the renderer exposes a reliable source; other objects include the relevant module set.

The inspector entry is a Vite development page. The website and desktop-offline builds retain their existing explicit production entry lists.
