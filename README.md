# CIRCE — Interactive ASCII Visual Edit

An interactive visual *edit* that runs in the browser and is drawn **entirely with ASCII characters**, synchronized to **"Circe" by Zak Azoury** (2:12). The story unfolds across **8 chapters** that react to the audio, with custom ASCII transitions, line-by-line synced lyrics, and a 3D gothic crimson eye that follows your cursor.

**Live demo:** https://circes.vercel.app/

![CIRCE enter screen](public/assets/First.png)

---

## Features

- **Pure ASCII rendering:** a single character grid painted on one `<canvas>` through a glyph atlas, with no thousands of DOM nodes.
- **8 narrative chapters** that follow the lyrics, from the crimson goblet to the final ashes.
- **Audio-reactive:** real-time spectral analysis (bass, mids, treble, energy and beat) via the Web Audio API (`AnalyserNode`).
- **Synced lyrics** with keyword highlighting (*wine, fever, wild, lion, Circe…*) and a chromatic micro-glitch.
- **Interactive:** your cursor (or finger) bends the scene and steers the eye's gaze; a click triggers a pulse that fractures the frame.
- **Bring your own MP3:** use the "Load MP3" button or drag and drop a local `.mp3` file.
- **Calibrate Mode:** stamp the exact timing of each lyric line yourself and export the array, ready to paste into the code.
- **Lyrics reader and captions**, plus an end screen with replay.
- **Accessibility:** honors `prefers-reduced-motion` with a toned-down version of the effects.

## The 8 chapters

| # | Chapter | Scene (`SceneId`) | Time |
|---|---------|-------------------|------|
| I | The Goblet | `intro-wine` | 0:00 – 0:15 |
| II | The Dulling | `senses-dull` | 0:15 – 0:22.8 |
| III | Unmaking | `flesh-morph` | 0:22.8 – 0:38 |
| IV | Moon & Sun | `celestial-chorus` | 0:38 – 0:53.2 and 1:23.5 – 1:39.2 (the chorus returns) |
| V | The Uncaged | `wild-lion` | 0:53.2 – 1:08.4 |
| VI | Fever Eyes | `fever-eye` | 1:08.4 – 1:23.5 |
| VII | On All Fours | `savage-beasts` | 1:39.2 – 1:47 |
| VIII | Ashes | `ash-finale` | 1:47 – 2:12 |

## Controls

| Action | How |
|--------|-----|
| Start | **ENTER** button (browsers require a user gesture before playing audio) |
| Play / pause | `Space` |
| Mute | `M` |
| Open / close the lyrics reader | `L` (`Esc` to close) |
| Captions | `C` |
| Move the gaze / bend the scene | Move the cursor or drag your finger |
| Pulse / fracture | Click or tap |
| Switch chapters, seek and volume | Bottom control bar |

## Tech stack

- **React 19** + **TypeScript** (strict mode)
- **Vite 8** as the bundler
- **Tailwind CSS 4** for the UI
- **Motion** (Framer Motion) for UI, lyrics and screen animations
- **Zustand** for global player state
- **Canvas 2D** with a custom glyph atlas for the ASCII rendering
- **Web Audio API** for audio analysis
- **lucide-react** for icons
- Engine tests using Node's built-in test runner (`node:test`), run through `tsx`

## Getting started

Requirements: Node.js 20.19 or newer (22 recommended).

```bash
git clone https://github.com/Meliodas-96/Circe.git
cd Circe
npm install
npm run dev
```

Open http://localhost:3000 and press **ENTER**.

### Scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Type check (`tsc --noEmit`) |
| `npm test` | Engine tests (timeline, ASCII grid, story state machine) |

## Project structure

```
src/
├── components/   # AsciiCanvas, EnterScreen, LyricsOverlay, LyricsReader,
│                 # Controls, CalibrateMode, EndScreen
├── scenes/       # One class per chapter + SceneManager and shared types
├── hooks/        # useAsciiRenderer, useAudioAnalyser, useAnimationFrame, usePointer
├── store/        # usePlayerStore (Zustand)
├── data/         # timeline.ts: lyrics, timings and chapters
├── lib/          # asciiGrid, glyphAtlas, ramps, noise, storyStateMachine (+ tests)
├── App.tsx
└── main.tsx
public/
└── audio/        # circe.mp3 (default track)
docs/             # screenshots used in this README
```

## How it works

1. **`SceneManager`** picks the current chapter from the song's playback time and blends the outgoing scene into the incoming one using the transition style defined for each chapter.
2. Each **scene** (`src/scenes/*Scene.ts`) writes characters into an in-memory grid based on time, audio and pointer input.
3. **`useAsciiRenderer`** flushes that grid to the canvas through the **glyph atlas** at roughly 60 FPS, reusing objects to avoid per-frame garbage.
4. **`useAudioAnalyser`** connects the `<audio>` element to an `AnalyserNode` and feeds bass, mids, treble, energy and beat to the scenes.
5. The **lyrics** and UI live in React, while the render loop runs outside of it to avoid 60 Hz re-renders.

## Tuning the sync (Calibrate Mode)

If you swap the track version or want to fine-tune the timings:

1. Click **Calibrate** in the control bar.
2. With the song playing, press `Space` right as each lyric line begins.
3. `Ctrl/Cmd + Backspace` undoes the last stamp and `Esc` exits the mode.
4. When you finish, copy the generated array and paste it into [`src/data/timeline.ts`](src/data/timeline.ts).

Chapters (start, end and transition style) are edited in the same file, under `SCENE_CUES`.

## Using a different song

No code changes needed to play it: on the enter screen, click **Load MP3** or drag in an `.mp3` file. Note that the lyrics and timings are still those of "Circe", so you will need to adapt `timeline.ts` (lyrics, `duration` and chapters) for them to match.

## Deployment

This is a static SPA, so it deploys as-is on [Vercel](https://vercel.com): import the repository and keep the defaults (Framework: Vite, command `npm run build`, output `dist`). No environment variables are required.

## Credits and rights

- **Code and visuals:** [Meliodas-96](https://github.com/Meliodas-96).
- **"Circe" (music and lyrics):** © Zak Azoury. This is a non-commercial fan tribute and is not affiliated with the artist. All rights to the song belong to their respective owners; if you are a rights holder and want the audio removed, open an issue and it will be taken down.
- Inspired by a TikTok edit of a 3D gothic ASCII eye, used only as a style reference.
