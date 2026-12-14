# Golden Hour Walk

An interactive 3D golden-hour park experience built with **Three.js**, **React Three Fiber**, **Drei**, and **React**. Explore a living sunlit park freely with a stylized young man and his playful spotted puppy—crossing an arched wooden footbridge over a flowing stream, strolling out onto a lakeside pier, and wandering across flower-filled meadows.

---

## Features

### Stylized Articulated 3D Characters
- **Young Man**: Sculpted multi-part stylized character wearing an orange baseball cap over teal hair, a golden-yellow hoodie with cream drawstrings, a sky-blue diamond-quilted crossbody sling bag with a smiley charm, cream waffle-woven shorts, lime striped crew socks, emerald-and-white retro sneakers, and a sky-blue retractable leash handle.
- **Spotted Puppy Companion**: Chunky stylized white puppy with royal-blue eye and flank spots, mismatched royal-blue and white perky pointed ears, a cobalt collar with a bone ID tag, hinged barking jaw, and an upright wagging tail.
- **Keyframed Skeletal-Style Animation (`AnimationClip` + `useAnimations`)**: Smooth crossfading between `Walk`, `Idle`, and one-shot `Bark` animations driven via Three.js `AnimationMixer` and Drei's `useAnimations`, plus autonomous owner glances and a real-time catenary retractable leash cord connecting hand to collar.

### Living Golden-Hour Park Environment
- **Free-Roam Whole Park**: Wander anywhere across the rolling meadow, gravel trail, arched wooden footbridge, and wooden lakeside pier with smooth shoreline, bridge-railing, and park-perimeter collision sliding.
- **Lake, Stream & Bridge**: A shimmering park lake with animated water ripples, floating lily pads and blossoms, shoreline cattails, and a rustic wooden dock feeds a flowing stream winding beneath a handcrafted arched cedar footbridge with warm glowing lanterns.
- **Flora, Wildlife & Atmosphere**: Custom golden-hour sky dome shader, drifting volumetric-style clouds, distant snow-dusted mountains, swaying oak/pine/birch trees, wind-animated instanced grass and wildflowers, fluttering butterflies, soaring birds, drifting leaves, and floating sunlit pollen motes.
- **Procedural Audio & PBR Textures**: 100% procedural CanvasTexture PBR maps and Web Audio API synthesis (playful double bark, gentle breeze, and distant bird chirps) with zero external asset dependencies.

---

## Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| **Move Anywhere in Park** | `W` `A` `S` `D` or `Arrow` keys, or hold the on-screen **4-Button Pad** | Drag the **Virtual Analog Joystick** (or switch to the **4-Button Pad**) |
| **Orbit Camera** | Left-click + drag | One-finger drag on the 3D scene |
| **Zoom Camera** | Mouse wheel | Pinch to zoom |
| **Pause / Resume Walk** | Click the man, press `Space`, or click **Walking / Idle** | Tap the man or **Walking / Idle** |
| **Make Puppy Bark** | Click the puppy or press **Bark** | Tap the puppy or **Bark** |
| **Switch Modes** | **Explore** (free-roam anywhere) or **Auto Trail** (guided loop) | Tap **Explore** or **Auto Trail** |
| **Camera Presets** | **Follow**, **Front**, **Side**, **Close-Up**, and **Reset** | Tap preset buttons in bottom dock |
| **Cinema Mode (Hide UI)** | Press `H` or click **Hide Controls** | Tap **Hide Controls** |

---

## Tech Stack

- **React 19** + **TypeScript** + **Vite**
- **Three.js** + **@react-three/fiber** + **@react-three/drei**
- **Tailwind CSS v4** + **Lucide React**
- **Web Audio API** (procedural bark & ambient park soundscape)

---

## Project Structure

```text
src/
├── App.tsx                             # Root layout, keyboard/joystick input aggregation & Canvas setup
├── components/
│   ├── ControlOverlay.tsx              # Collapsible bottom control dock & scene HUD
│   └── MovementControls.tsx            # 4-button directional pad (WASD/Arrows) & mobile analog joystick
├── scene/
│   ├── ParkScene.tsx                   # Lighting rig, RoomEnvironment IBL, fog & scene assembly
│   ├── CameraRig.tsx                   # Damped multi-preset camera + OrbitControls
│   ├── pathMath.ts                     # Terrain elevation, lake/stream carving, bridge/dock & collision math
│   ├── textures.ts                     # Procedural PBR CanvasTexture library
│   ├── characters/
│   │   ├── HumanCharacter.tsx          # Stylized young man rig & materials
│   │   ├── DogCharacter.tsx            # Stylized spotted puppy rig & bark feedback
│   │   ├── humanClips.ts               # Keyframe AnimationClips (Walk, Idle)
│   │   ├── dogClips.ts                 # Keyframe AnimationClips (Walk, Idle, Bark)
│   │   ├── Leash.tsx                   # Zero-GC catenary retractable leash mesh
│   │   └── WalkingPair.tsx             # Trail auto-walk & whole-park camera-relative steering
│   └── environment/
│       ├── SkyAndClouds.tsx            # Golden-hour sky dome shader & drifting clouds
│       ├── ParkTerrain.tsx             # Rolling meadow, gravel pathway & distant mountain range
│       ├── WaterAndBridge.tsx          # Animated lake, flowing stream, arched bridge, dock & lily pads
│       ├── ParkFoliage.tsx             # Composite trees, park benches, lamps & wind-swaying grass/flowers
│       └── AmbientWildlife.tsx         # Butterflies, soaring birds, floating leaves & pollen
├── types/
│   └── scene.ts                        # Shared TypeScript interfaces
└── utils/
    └── webgl.ts                        # Software WebGL detection & procedural Web Audio synthesizer
```

---

## Local Development

```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Build for production
npm run build
```
