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

## Cinematic shots

The tour uses four silent Blender sequences in `public/cinema`. Each has a landscape 1280 × 720 and a separately rendered portrait 576 × 1024 camera. Use 24 fps H.264 with fast start. Only the current orientation loads. The kinetic shot loops forward and back. Pointer position adjusts the pan and playback speed. The console holds on frame 56 until activation. The finale starts with 16 frames of button travel followed by 192 frames of concert footage. Its soundtrack cue is aligned to Blender frame 218.

The browser composites the clips over the interactive Three.js room. It stops drawing the room under fully opaque footage and keeps it available when a clip fails. The video elements use native inline playback. Reduced motion uses still frames. The GLB uses Meshopt compression and skips the crowd textures discarded by the real-time shader.

## Asset notes

public/arena.glb is a reduced geometry export from the indoor CORE-AVL-Studio.blend. public/path.json contains the sampled Blender positions, targets and horizontal field of view. Samples run at 24 Hz with the end point at 55 seconds. The renderer converts Z-up coordinates to Y-up. The live version uses instancing, GPU crowd motion and additive light shafts. Reflections, lighting and crowd details differ from Blender. The logo and soundtrack (blesksound-event-590789.mp3) were supplied for this project. The complete track loops from the first scroll with sound enabled. See CREDITS.md for character sources.

The interactive version replaces the exported PA, mixer and LED wall at load time. The desk uses a simulated display when muted and reads the master spectrum when sound is enabled. Its power switch triggers the show. Faders and encoders are visual details. The LED towers and kinetic diffusers use custom shaders. The stage uses a shared procedural noise texture for drifting mist and light shafts. The camera is adjusted around the towers and descends closer to the audience during the reveal.

## Verification

The headless Chrome checks use playwright-core and a locally installed Chrome. Run `node cinema-check.mjs` and `node cinema-check.mjs phone` to check the four shots and touch gestures. Start Vite on port 5173 before running node check.mjs, node mobile.mjs or node film-check.mjs. They save their screenshots to the ignored test-results directory. The checks exercise desktop and emulated phone layouts, chapter changes, sound controls, replay and video playback.
