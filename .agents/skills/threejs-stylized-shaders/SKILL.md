---
name: threejs-stylized-shaders
description: >-
  Author distinct 3D visual styles, custom GLSL shaders, PBR studio environments,
  mesh plane-slicing, and single-pass post-processing (bloom, tilt-shift DoF, cel outlines)
  in Three.js for desktop and Android mobile WebViews. Use whenever building a game's
  3D world, lighting, VFX, or post-processing pipeline.
---

# Three.js Stylized Shaders, Look-Dev & Post-Processing

## 1. Distinct Look-Dev Per Game (Never Reuse One Aesthetic)
Choose and commit to the game's exact material & lighting architecture:
- **PBR Vinyl / Toy / Marble / Chrome**: generate a studio IBL reflection map once via `PMREMGenerator.fromScene(new RoomEnvironment())` so metallic chrome, acrylic tubes, glossy painted pipes, glass mazes, and jade marbles reflect crisp specular highlights without external HDR downloads.
- **Cel-Shaded Anime / Cartoon 3D**: use `MeshToonMaterial` with a crisp `NearestFilter` 3-band or 4-band `DataTexture` gradient map + `OutlineEffect` (`three/examples/jsm/effects/OutlineEffect.js`) or inverted-hull `BackSide` ink meshes.
- **Cyberpunk Noir Rim-Lit 3D**: dark silhouette albedo paired with a custom Fresnel rim-light shader (`pow(1.0 - max(dot(normal, viewDir), 0.0), 2.5) * rimColor`), volumetric spotlight cones (`CylinderGeometry` with soft additive alpha fade), and wet specular ground reflections.
- **Claymation / Woodblock / Carved Stone**: use `simplex-noise` vertex/bump perturbation and procedural normal/roughness maps so surfaces feel hand-sculpted, chiseled, or gouache-painted rather than smooth plastic primitives.

## 2. Merged Single-Pass Post-Processing (`postprocessing` package)
Use `EffectComposer`, `RenderPass`, and a **single merged `EffectPass`** from `postprocessing` (or lightweight custom pass) so Android mobile GPUs maintain 60 FPS:
- **Tilt-Shift Miniature (`Flappy Bird`, `Angry Birds`, `Digging Jim`)**: subtle `TiltShiftEffect` or `VignetteEffect` + warm sunlight key/rim lights.
- **Neon / Space / Anime Energy (`Pac-Man`, `Vector`, `Chicken Invaders`, `Snail Mail`, `Head Soccer`)**: selective `BloomEffect` (`luminanceThreshold: 0.75`) where only emissive lasers, pellets, thrusters, and auras bloom.
- Cap pixel ratio at `Math.min(window.devicePixelRatio || 1, 1.75)`.

## 3. Signature 3D VFX Mechanics
- **Exact-Angle 3D Mesh Splitting (`Fruit Ninja`)**: align two hemisphere/cap sub-meshes to the 2D-to-3D slice plane normal `(nx, ny, 0)`, expose an inner planar cross-section cap painted with seeds/pulp textures, and impulse the two `cannon-es` / kinematic rigid bodies apart with angular spin.
- **Vertex-Animated Ocean & Impact Ripples (`Raft Wars`)**: displace subdivided water plane vertices in GLSL using multi-octave waves + radial `sin(dist * freq - time) * exp(-dist)` ring uniforms triggered at projectile splash coordinates.
- **GPU Lifecycle**: every `BufferGeometry`, `Material`, `Texture`, `RenderTarget`, `PMREMGenerator`, and `EffectComposer` created in `mount()` **must** be disposed in `destroy()`.
