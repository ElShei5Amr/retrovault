---
name: world-authentic-hud
description: >-
  Design and build diegetic, world-authentic game HUDs using bundled offline @fontsource
  display fonts, skeuomorphic world materials, and event-driven state updates. Use whenever
  building or styling a game's scoreboard, meters, callouts, or overlays.
---

# World-Authentic Diegetic & Skeuomorphic Game HUDs

## Hard Bans
- **Zero Tailwind / AI Dark-Mode Slop**: never use `rgba(15, 23, 42, 0.8)` dark-slate pills with `#38bdf8` cyan or `#a855f7` purple borders unless the world itself is literally a sci-fi hologram, and even then build real physical cockpit/monitor framing.
- **Zero System Fonts**: never use `Inter`, `Roboto`, `Arial`, `system-ui`, or generic `sans-serif` / `monospace` for game HUDs. Always import and apply the game's assigned `@fontsource/*` typeface so offline Android APK builds render authentic display typography.

## Per-World Typography & Physical Material Map
- **Spy-Lab Security Monitor (`Jetpack Joyride`)**: `@fontsource/bungee` + brushed steel bezel, scanline green/amber CRT monitor glass, LED hazard indicator lamps, and physical `A-M-R` mech blueprint slots.
- **Dystopian Telemetry (`Vector`)**: `@fontsource/orbitron` + stark razor-angled white/amber brutalist HUD bar with live momentum/stamina pulse waveform.
- **Playful Carved Wood Sign (`Angry Birds G`)**: `@fontsource/luckiest-guy` + nailed timber plank plaque, rope hangers, and extruded 3D floating score popups.
- **Japanese Calligraphy Scroll (`Fruit Ninja`)**: `@fontsource/permanent-marker` + sumi-e ink brush banner, carved wood X-strike plaques that glow fiery crimson when struck.
- **Anime Stadium Jumbotron (`Head Soccer`)**: `@fontsource/russo-one` + angled broadcast LED scoreboard, burning anime power-bar frame, and bold comic cut-in banners.
- **Extruded Sky Numbers & Toy Plaque (`Flappy Bird`)**: `@fontsource/bungee` + actual 3D extruded floating score digits in the 3D scene sky and riveted brass/gold game-over medal plaque.
- **Carved Ancient Ruins (`Temple Run`, `Zooma`)**: `@fontsource/cinzel` + chiseled mossy limestone & hammered gold relief tablets with inset gem counters.
- **2000s Office Sticky-Note & Clipboard (`Paper Toss`)**: `@fontsource/permanent-marker` + yellow lined Post-it note taped to a manila clipboard with paperclip & hand-drawn wind doodle.
- **1980 Arcade Cabinet Bezel (`Arcade Pac-Man`)**: `@fontsource/press-start-2p` + illuminated arcade marquee header (`1UP / HIGH SCORE`) & life tokens along the cabinet rail.
- **Dreamcast Metallic Speedometer (`Hamster Ball`)**: `@fontsource/luckiest-guy` + chrome analog/digital racing tach arc & countdown stopwatch dial.
- **Grimy Alley Stencil (`Vermints`)**: `@fontsource/black-ops-one` + spray-painted cardboard/tin-can stencil plaque with cheese-crumb icons.
- **Retro-Sci-Fi Tube Cockpit (`Snail Mail`)**: `@fontsource/orbitron` + curved dashboard canopy gauge with turbo pressure bar & parcel counter.
- **2000s Starship MFD (`Chicken Invaders`)**: `@fontsource/bungee` + beveled titanium cockpit frame with pulsing weapon-overheat thermal bar & drumstick counter.
- **Streetwear Graffiti & Clock Tower (`Icy Tower`)**: `@fontsource/bungee` + spray-tagged brick banner, ticking mechanical danger clock, and rainbow combo meter.
- **Rugged Miner's Brass Compass & Gem Bag (`Digging Jim`)**: `@fontsource/black-ops-one` + riveted copper/leather lantern gauge, compass ring, and faceted gem tally.
- **Nautical Parchment & Treasure Chest (`Raft Wars`)**: `@fontsource/luckiest-guy` + weathered map parchment with wax seal, wind vane, and wooden crate ammo dock.
