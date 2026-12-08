# RetroVault — Retro Art Direction & Engineering Rules

## Art direction

- **One distinct retro look per game.** Each game owns a specific era or medium and sticks to it. Never let two games share a look.

  | Game (id) | Title | Look |
  |---|---|---|
  | `jetpack-joyride` | Rocket Lab | 16-bit arcade sprites |
  | `flappy-bird` | Cave Flutter | 4-shade green handheld |
  | `fruit-ninja` | Inkblade | Woodblock print |
  | `angry-birds` | Pebble Siege | Cut-paper with hard shadows |
  | `pacman` | Byte Maze | Amber phosphor CRT |
  | `vector` | Freerun | Dusk silhouette over a dithered sky |
  | `head-soccer` | Noggin Cup | NES palette |
  | `paper-toss` | Crumple.exe | Desktop-OS window chrome |
  | `icy-tower` | Glacier Hop | Copper-raster bands |
  | `chicken-invaders` | Star Swarm | Vector-scope line art |
  | `digging-jim` | Mole Mine | 16-colour home micro, double-wide pixels |
  | `temple-run` | Ruin Rush | Super-scaler pseudo-3D |
  | `hamster-ball` | Marble Drift | Isometric pixel art |
  | `snail-mail` | Slime Courier | 2600 cartridge |
  | `varmintz` | Scamper | LCD handheld with ghost segments |
  | `zuma` | Bead Serpent | EGA DOS |
  | `raft-wars` | Scribble Seas | Notebook doodle |

- **No blur, ever.**
  - No bloom, depth-of-field, tilt-shift, `filter: blur` or `backdrop-filter`.
  - No soft drop shadows. Use hard offset shadows (`4px 4px 0 #000`) and flat dims.
- **2D first.** Games render with Canvas 2D through `src/engine/retro.ts` (`createStage`, bitmap font, sprites, dithering, particles, input helpers).
  - Pixel games use `pixel: true` low-res stages; they scale up with `image-rendering: pixelated`.
  - Line-art or paper styles use `pixel: false`.
  - Pseudo-3D (scalers, isometric) is fine when the look calls for it. Real WebGL 3D is not used.
- **Limited palettes.** Define each game's palette as constants at the top of its file and stay inside it. Avoid smooth gradients; use banding or Bayer dithering instead.
- **Text.**
  - In-game text uses the shared 5x7 bitmap font (`drawText` / `drawTextOutlined`).
  - Hub and shell chrome use the bundled Press Start 2P font, with a monospace stack for body copy.
- **Original identity.** Names, characters and art are original. Don't recreate the look, names or characters of commercial games.

## Engineering

- Keep the game contract unchanged:
  - `GameModule.mount(container, callbacks)` returns a `GameController` with `start`, `pause`, `resume`, `restart` and `destroy`.
  - Implement `sendDirection` for games with `supportsControlToggle` (the shell D-pad).
- Keep internal ids and storage keys stable. This includes catalog ids, `storage.getEquipped` / `setEquipped` keys (`jj_char`, `hs_char`, `vm_critter`, …) and unlock lists. Players' saves depend on them.
- Use `createFixedStepLoop` for simulation. Keep physics frame-rate independent.
- `destroy()` must stop the loop, unbind every listener and call `stage.destroy()`.
- Lay out HUD and on-canvas buttons so they avoid the shell's back/pause buttons in the top corners. For D-pad games, also avoid the D-pad zone at bottom-centre.
- Respect `storage.getSettings().reduceMotion` for screen shake. `Shake` does this automatically.
- The old Three.js engine lives in `legacy-3d/` for reference only. It is not compiled.
- Verify with `npm run build` (runs `tsc --noEmit` and `vite build`). Then run `npm run cap:sync` before building the Android APK.
