# CORE AVL / Inside the arena

This is the interactive indoor Studio site. It uses React, TypeScript, Three.js, GSAP ScrollTrigger and the Web Audio API. Both sound choices lead directly into the interactive GLB after loading. The film player uses a separate Blender render.

## Deploy to Vercel

Import [amayIDA/coreAVL-webdemo](https://github.com/amayIDA/coreAVL-webdemo) into Vercel. Keep the root directory at `./` and deploy the `main` branch. The project needs no environment variables or backend services.

The [Vite configuration for Vercel](https://vercel.com/docs/frameworks/frontend/vite) is in `vercel.json`. It runs `npm ci`, builds with `npm run build`, and serves `dist`. The public directory includes the model, camera data, logo, soundtrack and web-optimized film. Keep these files in Git so the build can copy them to the site root.

## Local development

Use Node.js 22.12 or newer with npm.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Use the HTTP address printed by Vite. Opening index.html from the filesystem will block asset requests. Run npm run build to produce dist, then npm run preview to test the production files. Deploy the contents of dist at the root of a static host with byte-range support for MP4 playback.

## Controls

- Choose With sound or Continue silently. The red wave reveals from left to right as the venue loads. Reduced motion uses a still waveform.
- Scroll down or swipe up to begin. The menu can take you directly to a chapter.
- Scroll, swipe, use the arrows, or choose a tick on the right. Activated systems stay online when you scroll back.
- With sound enabled, music gain follows scroll position from 0% at the entrance to 15% at the desk. Activating the show raises gain to 30%. The header button changes your choice at any time. Silent mode skips loading the track until you opt in. The independent 55-second video is silent.
- Move over the suspended lights and particle field. Drag horizontally at the robots or LED towers. The left and right arrow keys adjust those installations as well.
- At the control desk press Activate show or select the red control on the desk. The remaining camera path plays automatically. Replay resets the room. Escape dismisses an overlay or returns home.

## Continuous camera

One Three.js scene combines the existing arena, audience and interactive exhibits with the backstage tunnel, show controller and three-ring stage from CORE-AVL-Show.blend. The four camera compositions are connected by a reversible cubic track in src/track.ts. The lens pass samples the depth buffer for focus falloff. Portrait layouts center the switch. The stage reveal takes 12 seconds, shortened to one second for reduced motion. Only the optional standalone film uses a video player.

## Asset notes

public/arena.glb uses Meshopt compression. public/production.bin stores gzip-compressed indexed Blender geometry grouped by material. Run Blender in background with CORE-AVL-Show.blend and the -P tools/export-set.py option to regenerate it. The backstage layout is authored in tools/backstage.py. The interactive console stays below the floor until the final approach, then the monitor bank and meters rise in sequence. The 616 winches use instanced geometry, and the LED panels share a procedural shader. The console meters use the audio spectrum or simulated levels when silent. The logo and soundtrack (blesksound-event-590789.mp3) were supplied for this project. See CREDITS.md for character sources.

## Verification

The headless Chrome checks use playwright-core and a locally installed Chrome. Run `node cinema-check.mjs` and `node cinema-check.mjs phone` to check the four shots and touch gestures. Start Vite on port 5173 before running node check.mjs, node mobile.mjs or node film-check.mjs. They save their screenshots to the ignored test-results directory. The checks exercise desktop and emulated phone layouts, chapter changes, sound controls, replay and video playback.
